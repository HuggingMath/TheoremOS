import type { ProofStep } from '../communityTypes';
import { currentPremiseCheck, premiseIssues } from '../shared';
import { reviewBranchSource, subproblemSource } from './gapChecks';
import { manuscriptRoutes } from './manuscriptModel';
import type { proofActivity, ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import type { TreeFilter } from './proofReviews';

type TreeNode = {
  id: string;
  parent?: string;
  title: string;
  step: ProofStep;
  gap?: ProofGap;
  condition?: string;
  stale?: boolean;
  children: TreeNode[];
};

function unanswered(node: TreeNode) {
  return !!node.gap && !node.gap.step.gapResolution && !node.gap.replies.length;
}

type Branch = { entries: ProofStep[] };

export function questionTree(
  branches: Branch[],
  graph: ReturnType<typeof proofDependencies>,
  activity: ReturnType<typeof proofActivity>,
  filter: TreeFilter,
) {
  const counts = { all: 0, disputed: 0, unanswered: 0 };
  const index = new Map<string, TreeNode>();
  const routes = manuscriptRoutes(branches).flatMap(route => {
    const nodes = new Map<string, TreeNode>();
    for (const step of route.steps) {
      if (step.subproblem || step.reviewBranch) {
        const gap = activity.gaps.get(step.id);
        if (!gap || !step.title) continue;
        const source = step.reviewBranch ? reviewBranchSource(step, graph.byId) : subproblemSource(step, graph.byId);
        nodes.set(step.id, {
          id: step.id,
          title: step.title,
          step,
          gap,
          condition: source?.condition,
          stale: source?.state === 'stale',
          children: [],
        });
      } else if (graph.affected.has(step.id)) {
        const note = currentPremiseCheck(step, premiseIssues(step, graph.byId));
        for (const reply of note?.replies ?? []) {
          if (reply.verdict !== 'concern' || !reply.body || !reply.condition || activity.subproblems.has(reply.id))
            continue;
          nodes.set(reply.id, { id: reply.id, step, title: reply.condition, condition: reply.condition, children: [] });
        }
      }
    }
    const roots: TreeNode[] = [];
    for (const node of nodes.values()) {
      index.set(node.id, node);
      counts.all++;
      if (node.condition) counts.disputed++;
      if (unanswered(node)) counts.unanswered++;
      const visited = new Set([node.step.id]);
      let ancestor = node.step.parentId;
      while (ancestor && !visited.has(ancestor)) {
        visited.add(ancestor);
        const parent = nodes.get(ancestor);
        if (parent) {
          node.parent = parent.id;
          parent.children.push(node);
          break;
        }
        ancestor = graph.byId.get(ancestor)?.parentId;
      }
      if (!node.parent) roots.push(node);
    }
    const rows: { node: TreeNode; depth: number }[] = [];
    const visit = (node: TreeNode, depth: number) => {
      const show = filter === 'all' || (filter === 'disputed' ? !!node.condition : unanswered(node));
      if (show) rows.push({ node, depth });
      for (const child of node.children) visit(child, depth + Number(show));
    };
    roots.forEach(node => visit(node, 0));
    return rows.length ? [{ id: route.id, title: route.title, rows }] : [];
  });
  return { counts, routes, index };
}

export function questionBranch(index: ReadonlyMap<string, TreeNode>, id: string) {
  const node = index.get(id);
  if (!node?.gap) return;
  const ancestors: TreeNode[] = [];
  const visited = new Set([id]);
  let parent = node.parent && index.get(node.parent);
  while (parent && !visited.has(parent.id)) {
    visited.add(parent.id);
    ancestors.push(parent);
    parent = parent.parent && index.get(parent.parent);
  }
  const groups: Record<'argument' | 'counterexample' | 'reference' | 'gap', ProofStep[]> = {
    argument: [],
    counterexample: [],
    reference: [],
    gap: [],
  };
  for (const reply of node.gap.replies) {
    const kind = reply.kind === 'step' || reply.kind === 'lemma' ? 'argument' : reply.kind;
    if (kind !== 'approach') groups[kind].push(reply);
  }
  return { ancestors: ancestors.reverse(), groups, children: node.children, gap: node.gap };
}

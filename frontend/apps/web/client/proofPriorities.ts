import type { AnnotationCheck, ProofReview, ProofStep } from '../communityTypes';
import { openObjection } from '../shared';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { reviewStatus } from './proofReviews';

type Priority = {
  step: ProofStep;
  root: ProofStep | undefined;
  open: ProofStep[];
  awaitingReply: ProofStep | undefined;
  objections: ProofReview[];
  rechecks: AnnotationCheck[];
  stale: string[];
  uses: ReturnType<ReturnType<typeof proofDependencies>['downstream']>;
  routes: number;
};

export function proofPriorities(
  branches: { entries: ProofStep[] }[],
  graph: ReturnType<typeof proofDependencies>,
  gaps: Map<string, ProofGap>,
  included?: ReadonlySet<string>,
) {
  const roots = new Map<string, ProofStep>();
  for (const { entries } of branches) {
    for (const step of entries) roots.set(step.id, entries[0]!);
  }
  const questions = new Map<string, ProofStep[]>();
  let unanswered = 0;
  let awaiting = 0;
  for (const gap of gaps.values()) {
    if (!gap.step.body || gap.step.gapResolution) continue;
    const parent = gap.step.parentId && graph.byId.get(gap.step.parentId);
    const key = !gap.step.check && parent && !parent.supersededBy && reviewStatus(parent) ? parent.id : gap.step.id;
    const group = questions.get(key) ?? [];
    group.push(gap.step);
    questions.set(key, group);
    if (gap.replies.length) awaiting++;
    else unanswered++;
  }
  const downstream = new Set<string>();
  const items: Priority[] = [];
  for (const step of graph.byId.values()) {
    if (!step.body || step.supersededBy || (included && !included.has(step.id))) continue;
    const open = questions.get(step.id) ?? [];
    if (!step.check && !open.length && !reviewStatus(step)) continue;
    const objections = (step.reviews ?? []).filter(openObjection);
    const adoption = step.adopts;
    const previous = adoption && graph.byId.get(adoption.stepId);
    const rechecks = (adoption?.checks ?? []).filter(
      check =>
        check.decision === 'upheld' &&
        previous?.body &&
        adoption?.annotationIds.includes(check.annotationId) &&
        previous.annotations?.some(note => note.id === check.annotationId && note.author.id === check.author.id),
    );
    const stale = (step.dependsOn ?? []).filter(id => {
      const cited = graph.byId.get(id);
      return !cited?.body || cited.supersededBy;
    });
    if (!step.check && !open.length && !objections.length && !rechecks.length && !stale.length) continue;
    const uses = graph.downstream([step.id], included);
    const root = roots.get(step.id);
    const routes = new Set(root ? [root.id] : []);
    for (const use of uses) {
      downstream.add(use.step.id);
      const route = roots.get(use.step.id);
      if (route) routes.add(route.id);
    }
    const awaitingReply = open.find(question => !gaps.get(question.id)?.replies.length);
    items.push({ step, root, open, awaitingReply, objections, rechecks, stale, uses, routes: routes.size });
  }
  items.sort((left, right) => right.uses.length - left.uses.length || right.routes - left.routes);
  return { items, downstream: downstream.size, unanswered, awaiting };
}

type RouteIssue = {
  item: Priority;
  origin: string;
  uses: Priority['uses'];
  direct: number;
};

export function routeObstacles(
  branches: { entries: ProofStep[] }[],
  graph: ReturnType<typeof proofDependencies>,
  gaps: Map<string, ProofGap>,
) {
  const numbers = new Map(Array.from(graph.byId.keys(), (id, index) => [id, index + 1] as const));
  const byStep = new Map<string, string>();
  const routes = branches.flatMap(({ entries }) => {
    const root = entries[0];
    const current = entries.find(step => step.kind === 'approach' && step.body && !step.supersededBy);
    if (!root || !current) return [];
    for (const entry of entries) if (entry.body && !entry.supersededBy) byStep.set(entry.id, root.id);
    const issues: RouteIssue[] = [];
    return [{ id: root.id, title: current.title, issues }];
  });
  const byRoot = new Map(routes.map(route => [route.id, route]));
  for (const item of proofPriorities(branches, graph, gaps, new Set(byStep.keys())).items) {
    const { step, root } = item;
    if (!root || !byRoot.has(root.id)) continue;
    if (step.kind === 'gap') {
      const parent = step.parentId && graph.byId.get(step.parentId);
      if (!parent || !parent.body || parent.supersededBy) continue;
    }
    const localUses = new Map<string, Priority['uses']>([[root.id, []]]);
    for (const use of item.uses) {
      const routeId = byStep.get(use.step.id)!;
      const group = localUses.get(routeId) ?? [];
      group.push(use);
      localUses.set(routeId, group);
    }
    for (const [routeId, uses] of localUses) {
      const direct = uses.filter(use => use.depth === 1).length;
      byRoot.get(routeId)!.issues.push({ item, origin: root.id, uses, direct });
    }
  }
  for (const route of routes) {
    route.issues.sort(
      (left, right) =>
        right.uses.length - left.uses.length || right.direct - left.direct || right.item.routes - left.item.routes,
    );
  }
  return { routes: routes.filter(route => route.issues.length), numbers };
}

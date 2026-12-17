import type { ProofStep } from '../communityTypes';
import { openObjection, revisionObjections } from '../shared';
import { gapCheckResults } from './gapChecks';
import type { LiteraturePaper } from './goldbachSources';
import { manuscriptPremise, manuscriptRoutes } from './manuscriptModel';
import type { paperIndex, ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { proofPriorities } from './proofPriorities';

export const evidenceFilters = [
  'all',
  'supported',
  'conditions',
  'counterexamples',
  'collaboration',
  'pending',
] as const;
export type EvidenceFilter = (typeof evidenceFilters)[number];

type Graph = ReturnType<typeof proofDependencies>;
type Citation = { paper: LiteraturePaper; steps: ProofStep[] };

export function routeEvidence(
  branches: { entries: ProofStep[] }[],
  graph: Graph,
  gaps: Map<string, ProofGap>,
  findPaper: ReturnType<typeof paperIndex>,
  id?: string,
) {
  const routes = manuscriptRoutes(branches).filter(route => route.steps.some(step => step.kind === 'approach'));
  const route = id ? routes.find(item => item.id === id) : routes[0];
  if (!route) return { routes };
  const roots = new Map<string, string>();
  for (const { entries } of branches) {
    for (const entry of entries) roots.set(entry.id, entries[0]!.id);
  }
  const local = new Set(route.steps.filter(step => step.kind !== 'gap').map(step => step.id));
  const included = new Set(local);
  for (const key of included) {
    for (const premise of graph.byId.get(key)?.dependsOn ?? []) {
      const step = graph.byId.get(premise);
      if (step?.body && !step.supersededBy && step.kind !== 'gap') included.add(premise);
    }
  }
  const questions = new Map<string, ProofGap[]>();
  for (const gap of gaps.values()) {
    const { parentId, body, supersededBy } = gap.step;
    if (!parentId || !included.has(parentId) || !body || supersededBy) continue;
    const list = questions.get(parentId) ?? [];
    list.push(gap);
    questions.set(parentId, list);
  }
  const checks = new Map(
    proofPriorities(branches, graph, gaps, included).items.map(item => [item.step.id, item.rechecks]),
  );
  const citations = new Map<string, Citation>();
  const rows = [...included].map(key => {
    const step = graph.byId.get(key)!;
    const paper = step.reference && findPaper(step.reference);
    if (paper) {
      const citation = citations.get(paper.id) ?? { paper, steps: [] };
      citation.steps.push(step);
      citations.set(paper.id, citation);
    }
    const reviews = step.reviews ?? [];
    const objections = reviews.filter(openObjection);
    const previous = step.respondsTo && graph.byId.get(step.respondsTo.stepId);
    const awaiting = previous?.body
      ? revisionObjections(step, previous).filter(review => !reviews.some(item => item.author.id === review.author.id))
      : [];
    const rechecks = checks.get(key) ?? [];
    const issues = (questions.get(key) ?? []).map(gap => ({ ...gap, results: gapCheckResults(gap) }));
    const collaboration = issues.some(gap => gap.step.check || gap.results.length);
    const open = issues.filter(gap => !gap.step.gapResolution);
    const premises = (step.dependsOn ?? []).map(premise => ({
      id: premise,
      state: manuscriptPremise(premise, graph),
      root: roots.get(premise),
    }));
    const supported = reviews.some(review => review.verdict === 'sound');
    const counterexamples =
      step.kind === 'counterexample' || objections.some(review => review.verdict === 'counterexample');
    const disputed = !!(objections.length || rechecks.length);
    const unresolved = !!(
      disputed ||
      open.length ||
      awaiting.length ||
      step.check ||
      premises.some(item => item.state !== 'current')
    );
    const conditions = !!(
      premises.length ||
      open.length ||
      awaiting.length ||
      rechecks.length ||
      objections.some(review => review.verdict === 'missing')
    );
    const pending = step.kind !== 'reference' && (!reviews.length || !!awaiting.length || !!step.check);
    return {
      step,
      root: roots.get(key)!,
      reviews,
      awaiting,
      rechecks,
      issues,
      open,
      premises,
      disputed,
      unresolved,
      filters: { all: true, supported, conditions, counterexamples, collaboration, pending },
    };
  });
  const blocked = new Set(rows.filter(row => row.unresolved).map(row => row.step.id));
  for (const { step } of graph.downstream([...blocked], included)) blocked.add(step.id);
  const priorities = rows.flatMap(row => {
    if (!row.open.length) return [];
    const uses = graph.downstream([row.step.id], included).filter(use => local.has(use.step.id));
    return row.open.map(gap => ({ gap, uses, row }));
  });
  priorities.sort(
    (left, right) =>
      right.uses.length - left.uses.length || Number(!!left.gap.replies.length) - Number(!!right.gap.replies.length),
  );
  return { routes, route, rows, blocked, citations: [...citations.values()], priorities };
}

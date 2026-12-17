import type { ProofStep } from '../communityTypes';
import { manuscriptRoutes } from './manuscriptModel';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';

export function gapCheckResults(gap: ProofGap) {
  return gap.replies.filter(
    reply =>
      reply.parentId === gap.step.id &&
      reply.checkId &&
      reply.body &&
      !reply.supersededBy &&
      (reply.kind === 'step' || reply.kind === 'lemma' || reply.kind === 'counterexample'),
  );
}

export function gapImpact(
  gap: ProofGap,
  branches: { entries: ProofStep[] }[],
  graph: ReturnType<typeof proofDependencies>,
) {
  const parent = gap.step.parentId && graph.byId.get(gap.step.parentId);
  if (!parent || !parent.body || parent.supersededBy || parent.kind === 'gap') return [];
  const current = new Set(
    [...graph.byId.values()]
      .filter(step => step.body && !step.supersededBy && step.kind !== 'gap')
      .map(step => step.id),
  );
  const affected = new Set([parent.id, ...graph.downstream([parent.id], current).map(use => use.step.id)]);
  return manuscriptRoutes(branches).flatMap(route => {
    if (!route.steps.some(step => step.kind === 'approach')) return [];
    const steps = route.steps.filter(step => affected.has(step.id));
    return steps.length ? [{ id: route.id, title: route.title, steps }] : [];
  });
}

import { checkMatrix, type ProofStep, type ReviewBranch } from '../communityTypes';
import { currentPremiseCheck, premiseIssues } from '../shared';
import { manuscriptRoutes } from './manuscriptModel';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';

export function directionName(direction: ReviewBranch['direction'], language: 'zh' | 'en') {
  const labels = {
    proof: { zh: '直接证明', en: 'Direct proof' },
    counterexample: { zh: '构造反例', en: 'Counterexample' },
    weaken: { zh: '寻找更弱充分条件', en: 'Weaker sufficient conditions' },
  };
  return labels[direction][language];
}

export function reviewBranchSource(step: ProofStep, byId: ReadonlyMap<string, ProofStep>) {
  if (!step.body || !step.reviewBranch || !step.parentId) return;
  const { checkId, condition, findingId } = step.reviewBranch;
  const parent = byId.get(step.parentId);
  if (!parent?.body) return;
  if (!parent.supersededBy && parent.check?.id === checkId) {
    const row = checkMatrix(parent, [...byId.values()]).rows[condition];
    const entry = row?.entries.find(({ result }) => result.id === findingId);
    if (row && entry && entry.opinion.verdict !== 'supports') {
      return { state: 'current', condition: row.subject, author: entry.result.author } as const;
    }
  }
  return { state: 'stale' } as const;
}

export function branchResponses(gap: ProofGap) {
  const replies = gap.replies.filter(
    reply => reply.kind !== 'gap' && reply.body && !reply.supersededBy && reply.parentId === gap.step.id,
  );
  const confirmed = replies.find(reply => reply.id === gap.step.gapResolution?.replyId);
  return { count: replies.length, confirmed, latest: replies.at(-1) };
}

export function subproblemSource(step: ProofStep, byId: ReadonlyMap<string, ProofStep>) {
  if (!step.body || !step.subproblem || !step.parentId) return;
  const { checkId, replyId, premiseId } = step.subproblem;
  const parent = byId.get(step.parentId);
  const note = parent?.premiseChecks?.find(item => item.id === checkId);
  const reply = note?.replies?.find(item => item.id === replyId && item.premiseId === premiseId);
  if (!parent?.body || !note?.body || !reply?.body || reply.verdict !== 'concern' || !reply.condition) return;
  if (parent.supersededBy || currentPremiseCheck(parent, premiseIssues(parent, byId)) !== note)
    return { state: 'stale' } as const;
  return { state: 'current', condition: reply.condition, author: reply.author } as const;
}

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

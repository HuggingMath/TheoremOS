import type { ProofReview, ProofStep, ResearchLemma } from '../communityTypes';
import { openObjection, revisionObjections } from '../shared';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { reviewStatus } from './proofReviews';

type Goal = Pick<ResearchLemma, 'id' | 'status'> & { research: Pick<ResearchLemma['research'], 'dependsOn'> };

export function lemmaProgress<GoalType extends Goal>(tasks: GoalType[]) {
  const active = tasks.filter(task => task.status === 'open' || task.status === 'solved');
  const byId = new Map(active.map(task => [task.id, task]));
  const uses = new Map<string, number>();
  for (const task of active) {
    for (const id of task.research.dependsOn) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const outstanding = (task: GoalType) => {
    const visited = new Set<string>();
    const missing: string[] = [];
    const queue = [...task.research.dependsOn];
    for (const id of queue) {
      if (visited.has(id)) continue;
      visited.add(id);
      const premise = byId.get(id);
      if (premise?.status === 'solved') queue.push(...premise.research.dependsOn);
      else missing.push(id);
    }
    return missing;
  };
  const entries = active.map(task => ({ task, missing: outstanding(task), uses: uses.get(task.id) ?? 0 }));
  const verified = entries.filter(entry => entry.task.status === 'solved');
  const open = entries.filter(entry => entry.task.status === 'open');
  open.sort((left, right) => left.missing.length - right.missing.length || right.uses - left.uses);
  return { verified, open };
}

type ReviewFocus = {
  step: ProofStep;
  review: ProofReview;
  number: number;
  uses: number;
  revision: boolean;
};

export function discussionFocus(graph: ReturnType<typeof proofDependencies>, pending: ProofGap[]) {
  const uses = new Map<string, number>();
  const numbers = new Map<string, number>();
  for (const step of graph.byId.values()) {
    numbers.set(step.id, numbers.size + 1);
    if (!step.body || step.supersededBy) continue;
    for (const id of step.dependsOn ?? []) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const objections: ReviewFocus[] = [];
  const revisions: ReviewFocus[] = [];
  for (const step of graph.byId.values()) {
    if (step.supersededBy || !reviewStatus(step)) continue;
    const reviews = step.reviews ?? [];
    const entry = { step, number: numbers.get(step.id)!, uses: uses.get(step.id) ?? 0 };
    for (const review of reviews) {
      if (openObjection(review)) objections.push({ ...entry, review, revision: false });
    }
    if (!step.respondsTo) continue;
    const prior = graph.byId.get(step.respondsTo.stepId);
    for (const review of revisionObjections(step, prior)) {
      if (reviews.some(item => item.author.id === review.author.id)) continue;
      revisions.push({ ...entry, review, revision: true });
    }
  }
  const date = ({ step, review, revision }: ReviewFocus) =>
    revision ? step.createdAt : (review.exchange?.at(-1) ?? review).createdAt;
  const rank = (left: ReviewFocus, right: ReviewFocus) =>
    right.uses - left.uses || date(right).localeCompare(date(left));
  const gap = pending.find(item => {
    const parent = item.step.parentId && graph.byId.get(item.step.parentId);
    return (
      item.step.body && !item.step.supersededBy && !item.replies.length && parent && parent.body && !parent.supersededBy
    );
  });
  return {
    focus: objections.sort(rank)[0],
    revision: revisions.sort(rank)[0],
    gap: gap && { step: gap.step, number: numbers.get(gap.step.id)! },
  };
}

import { openObjection } from '../shared';
import type { HistoryEntry } from './proofHistory';
import type { questionBranch } from './questionTree';

export type Branch = NonNullable<ReturnType<typeof questionBranch>>;

export function branchProgress(branch: Branch, events: HistoryEntry[], unread: ReadonlySet<HistoryEntry>) {
  const { gap, children } = branch;
  const replies = new Set(gap.replies.map(reply => reply.id));
  const questions = new Set(children.filter(child => child.gap).map(child => child.id));
  const updates = events.filter(event => {
    if (event.type === 'gapResolution') return event.step.id === gap.step.id;
    if (event.type === 'review') return replies.has(event.step.id);
    return event.type === 'contribution' && (replies.has(event.step.id) || questions.has(event.step.id));
  });
  const pending = updates.filter(event => unread.has(event));
  const objections = gap.replies.flatMap(step =>
    (step.reviews ?? []).filter(openObjection).map(review => ({
      step,
      review,
      text: review.exchange?.findLast(turn => turn.outcome === 'upheld')?.body ?? review.body,
    })),
  );
  const next =
    children.find(child => child.condition && !child.gap?.replies.length) ??
    children.find(child => child.condition) ??
    children.find(child => child.gap && !child.gap.step.gapResolution && !child.gap.replies.length);
  return { updates, pending, objections, next };
}

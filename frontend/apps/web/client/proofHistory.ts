import type {
  AnnotationCheck,
  AnnotationResponse,
  GapResolution,
  ProofAnnotation,
  ProofCheck,
  ProofExchange,
  ProofReview,
  ProofStep,
} from '../communityTypes';
import { proofRecords } from '../shared';
import { previousEditions } from './manuscriptComparison';

export type HistoryEntry = {
  key: string;
  step: ProofStep;
  root: ProofStep;
  previous?: ProofStep;
  record:
    | ProofStep
    | ProofReview
    | ProofCheck
    | ProofExchange
    | ProofAnnotation
    | AnnotationResponse
    | AnnotationCheck
    | GapResolution;
  review?: ProofReview;
  type: 'contribution' | 'review' | 'request' | 'annotation' | 'gapResolution';
};

export function proofHistory(steps: ProofStep[], branches: { entries: ProofStep[] }[], id?: string, oldest = false) {
  const roots = new Map<string, ProofStep>();
  const routes = branches.flatMap(({ entries }) => {
    const root = entries[0];
    if (!root || !entries.some(step => step.body)) return [];
    for (const step of entries) roots.set(step.id, root);
    const title = entries.find(step => step.kind === 'approach' && step.body && !step.supersededBy)?.title;
    return [{ root, title }];
  });
  const selected = id ? roots.get(id) : undefined;
  const versions = previousEditions(steps);
  const events: HistoryEntry[] = [];
  for (const step of steps) {
    const root = roots.get(step.id);
    if (!root || !step.body) continue;
    const previous = versions.get(step.id);
    for (const entry of proofRecords(step, step.reviews, step.check, step.annotations)) {
      events.push({ ...entry, step, root, previous: entry.type === 'contribution' ? previous : undefined });
    }
  }
  events.sort((left, right) => Date.parse(left.record.createdAt) - Date.parse(right.record.createdAt));
  if (!oldest) events.reverse();
  const groups = historyGroups(id ? events.filter(event => event.root === selected) : events);
  return { routes, selected, events, groups };
}

export function historyGroups(events: HistoryEntry[]) {
  return {
    all: events,
    discussion: events.filter(
      event =>
        event.type === 'review' ||
        event.type === 'annotation' ||
        event.type === 'gapResolution' ||
        (event.type === 'contribution' && event.step.kind === 'gap'),
    ),
    checks: events.filter(event => event.type === 'request' || (event.type === 'contribution' && event.step.checkId)),
    revisions: events.filter(event => event.type === 'contribution' && event.step.originalId),
  };
}

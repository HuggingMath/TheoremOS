import { diffArrays } from 'diff';
import type { ProofStep } from '../communityTypes';
import { proseSpans } from './explainText';

export function previousEditions(steps: Iterable<ProofStep>) {
  const earlier = new Map<string, ProofStep>();
  const latest = new Map<string, ProofStep>();
  const previous = new Map<string, ProofStep>();
  for (const step of steps) {
    if (step.originalId && step.body) {
      const explicit = step.previousId ?? step.adopts?.stepId ?? step.respondsTo?.stepId;
      const prior = explicit ? earlier.get(explicit) : latest.get(step.originalId);
      if (
        prior?.body &&
        (prior.originalId ?? prior.id) === step.originalId &&
        prior.author.id === step.author.id &&
        prior.kind === step.kind &&
        Date.parse(prior.createdAt) <= Date.parse(step.createdAt)
      ) {
        previous.set(step.id, prior);
      }
    }
    earlier.set(step.id, step);
    latest.set(step.originalId ?? step.id, step);
  }
  return previous;
}

function tokens(text: string) {
  return proseSpans(text).flatMap(span => {
    const raw = text.slice(span.start, span.end);
    if (span.kind !== 'text' || raw !== span.text) return [raw];
    return raw.match(/[\p{Script=Latin}\p{N}\p{M}_]+|\s+|./gsu) ?? [];
  });
}

type ComparableEdition = Pick<ProofStep, 'body' | 'dependsOn' | 'reference'>;
export function compareEditions(previous: ComparableEdition, revision: ComparableEdition) {
  const oldIds = previous.dependsOn ?? [];
  const newIds = revision.dependsOn ?? [];
  const unchanged = previous.body === revision.body;
  const changes = unchanged ? [] : diffArrays(tokens(previous.body), tokens(revision.body), { maxEditLength: 400 });
  const removed: { start: number; end: number }[] = [];
  const added: typeof removed = [];
  let before = 0;
  let after = 0;
  for (const change of changes ?? []) {
    const length = change.value.join('').length;
    if (change.removed) removed.push({ start: before, end: before + length });
    if (change.added) added.push({ start: after, end: after + length });
    if (!change.added) before += length;
    if (!change.removed) after += length;
  }
  return {
    unchanged,
    abbreviated: !changes,
    removed,
    added,
    removedPremises: oldIds.filter(id => !newIds.includes(id)),
    addedPremises: newIds.filter(id => !oldIds.includes(id)),
    referenceChanged: previous.reference !== revision.reference,
  };
}

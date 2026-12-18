import { diffArrays } from 'diff';
import { routeSteps, type TeamLemma } from '../communityTypes';
import { compareEditions } from './manuscriptComparison';
import { proseSpans } from './explainText';

export function locateProofQuote(original: string, current: string, quote: string) {
  if (!quote || original.indexOf(quote) < 0 || original.indexOf(quote) !== original.lastIndexOf(quote)) return;
  const start = current.indexOf(quote);
  if (start < 0 || start !== current.lastIndexOf(quote)) return;
  const end = start + quote.length;
  for (const span of proseSpans(current)) {
    if (span.kind === 'text' || start >= span.end || end <= span.start) continue;
    if (start > span.start || end < span.end) return;
  }
  return { start, end };
}

export function proofChanges(before: string, after: string) {
  const { added, removed, unchanged, abbreviated } = compareEditions({ body: before }, { body: after });
  const formulas = (text: string, marks: typeof added) =>
    proseSpans(text).filter(
      span =>
        (span.kind === 'math' || span.kind === 'display') &&
        marks.some(mark => span.start < mark.end && span.end > mark.start),
    ).length;
  return {
    added,
    removed,
    unchanged,
    abbreviated,
    oldMath: formulas(before, removed),
    newMath: formulas(after, added),
  };
}

type Passage = { step: number; text: string };
type RevisionRow = {
  before?: Passage;
  after?: Passage;
  changes: ReturnType<typeof proofChanges>;
};

export function comparePassages(original: string, continuation: string) {
  const earlier = routeSteps(original);
  const later = routeSteps(continuation);
  const sequence = diffArrays(earlier, later, { maxEditLength: 400 });
  const rows: RevisionRow[] = [];
  let oldIndex = 0;
  let newIndex = 0;
  const append = (takeOld: boolean, takeNew: boolean) => {
    const before = takeOld ? { text: earlier[oldIndex]!, step: ++oldIndex } : undefined;
    const after = takeNew ? { text: later[newIndex]!, step: ++newIndex } : undefined;
    rows.push({ before, after, changes: proofChanges(before?.text ?? '', after?.text ?? '') });
  };
  const flush = (removed: number, added: number) => {
    if (removed === added) {
      for (let index = 0; index < removed; index++) append(true, true);
    } else {
      for (let index = 0; index < removed; index++) append(true, false);
      for (let index = 0; index < added; index++) append(false, true);
    }
  };
  if (!sequence) {
    flush(earlier.length, 0);
    flush(0, later.length);
    return { rows, abbreviated: true };
  }
  let removed = 0;
  let added = 0;
  for (const part of sequence) {
    if (part.removed) removed += part.value.length;
    else if (part.added) added += part.value.length;
    else {
      flush(removed, added);
      removed = added = 0;
      for (let index = 0; index < part.value.length; index++) append(true, true);
    }
  }
  flush(removed, added);
  return { rows, abbreviated: rows.some(row => row.changes.abbreviated) };
}

export function dependentLemmas(lemmas: TeamLemma[], source: number) {
  const paths = new Map<number, number[]>([[source, [source]]]);
  const affected: { lemma: TeamLemma; path: number[]; recheck: boolean }[] = [];
  for (const lemma of lemmas) {
    const prior = lemma.dependsOn
      .flatMap(number => {
        const path = paths.get(number);
        return path ? [path] : [];
      })
      .sort((left, right) => left.length - right.length)[0];
    if (!prior) continue;
    const path = [...prior, lemma.number];
    paths.set(lemma.number, path);
    const recheck = !!lemma.versions.at(-1)?.reviews.at(-1)?.superseded;
    affected.push({ lemma, path, recheck });
  }
  return affected.sort((left, right) => left.path.length - right.path.length || left.lemma.number - right.lemma.number);
}

import { origin, type Origin } from './texProof';
import type { Question } from './stepQuestion';
import type { QuickTarget } from './quickTargets';

export const pickSample = '$a=x+y,\\quad b=x-y,\\quad (a-b)^2=3y^2$\n$(a-b)^2=3y^2$';
export type Range = { start: number; end: number };
export type PickMethod = 'cursor' | 'range' | 'multiple' | 'list';
export type Pick = {
  question?: Question;
  at: Origin;
  target?: QuickTarget;
  method: PickMethod;
  suggested?: QuickTarget;
  example: boolean;
  previouslyShown: boolean;
  first?: Origin;
  latest?: Origin;
  reason?: 'premise' | 'other-step' | 'unsupported' | 'changed-mind';
};

// Textareas normalize CRLF to LF. Locations and edits belong to the original
// file, whose offsets count both characters. Both sides use UTF-16 units.
export function displayOffset(source: string, offset: number) {
  return source.slice(0, offset).replace(/\r\n/gu, '\n').length;
}
function sourceOffset(source: string, offset: number) {
  for (const pair of source.matchAll(/\r\n/gu)) {
    if (pair.index >= offset) break;
    offset++;
  }
  return offset;
}

export function sourceSelection<T extends { at: Origin }>(source: string, targets: T[], range: Range) {
  if (!Number.isInteger(range.start) || !Number.isInteger(range.end) || range.start < 0 || range.end < range.start)
    return;
  let start = sourceOffset(source, range.start);
  let end = sourceOffset(source, range.end);
  if (end > source.length) return;
  if (start === end) {
    const hits = targets.filter(({ at }) => at.start <= start && start < at.end);
    if (!hits.length) return;
    return { at: origin(source, start, end), hits };
  }
  const raw = source.slice(start, end);
  const text = raw.trim();
  if (!text) return;
  start += raw.indexOf(text);
  end = start + text.length;
  const at = origin(source, start, end);
  const overlaps = targets.filter(t => t.at.start < end && start < t.at.end);
  if (overlaps.length !== 1) return { at, hits: overlaps };
  const only = overlaps[0]!.at;
  // An isolated fragment (even just '=') is enough. A selection including
  // separate prose or an unsupported neighbour must not silently shrink.
  const inside = start >= only.start && end <= only.end;
  const before = source.slice(start, only.start).trim();
  const after = source.slice(only.end, end).trim();
  const wrapped =
    start <= only.start &&
    end >= only.end &&
    ((['$', '$$'].includes(before) && before === after) ||
      (before === '\\(' && after === '\\)') ||
      (before === '\\[' && after === '\\]'));
  return { at, hits: inside || wrapped ? overlaps : [] };
}

export function recordOpening(pick: Pick, target: QuickTarget): Pick {
  return {
    ...pick,
    first: pick.first ?? target.at,
    latest: target.at,
    reason: pick.latest?.start === target.at.start ? pick.reason : undefined,
  };
}

// Deliberately export only the displayed positions and fixed choices. The
// manuscript, formula text, hash and reviewer identity are not receipt fields.
export function selectionReceipt(pick: Pick) {
  const position = (at?: Origin) => (at ? { line: at.line, column: at.column } : null);
  const suggested = pick.suggested?.at;
  let comparison: 'same' | 'different' | 'no-suggestion' | 'unsupported' = 'unsupported';
  if (pick.target) {
    if (!suggested) comparison = 'no-suggestion';
    else comparison = suggested.start === pick.at.start && suggested.end === pick.at.end ? 'same' : 'different';
  }
  return {
    version: 'theoremos.selection.1',
    source: pick.example ? 'example' : 'draft',
    order: pick.previouslyShown ? 'previously-shown' : 'selected-first',
    method: pick.method,
    selected: position(pick.at),
    comparison,
    suggested: position(suggested),
    firstOpened: position(pick.first),
    lastOpened: position(pick.latest),
    reason: pick.reason ?? null,
  };
}

import { describe, it, expect } from 'vitest';
import { quickTargets } from '../scripts/first-review/quickTargets';
import { groupSample } from '../scripts/first-review/paperGroup';
import { roleSample } from '../scripts/first-review/paperAnalysis';
import { gapExample } from '../scripts/first-review/gapExamples';
import {
  displayOffset,
  pickSample,
  recordOpening,
  selectionReceipt,
  sourceSelection,
  type Pick,
} from '../scripts/first-review/sourcePick';

const file = '\uFEFF% 🖋\r\n\r\n' + pickSample.replaceAll('\n', '\r\n') + '\r\n';
const display = file.replaceAll('\r\n', '\n');
const list = quickTargets(file);
const repeated = '(a-b)^2=3y^2';
const first = display.indexOf(repeated);
const last = display.lastIndexOf(repeated);
const choose = (start: number, end = start) => sourceSelection(file, list.targets, { start, end });
const row = list.targets[3]!;
const picked: Pick = {
  at: row.at,
  target: row,
  method: 'range',
  example: false,
  previouslyShown: false,
  suggested: list.guide!.suggested,
};

describe('select a source occurrence before seeing a suggestion', () => {
  it('finds different occurrences of the same text after an emoji and CRLF', () => {
    expect(choose(first, first + repeated.length)?.hits[0]?.at).toMatchObject({ line: 3, column: 26 });
    expect(choose(last, last + repeated.length)?.hits[0]).toBe(row);
    expect(row.at.line).toBe(4);
    expect(row.text).toBe(list.guide!.suggested.text);
    expect(displayOffset(file, row.at.start)).toBe(last);
  });
  it('uses the character at a caret and never the nearest equation', () => {
    expect(choose(last + repeated.indexOf('='))?.hits).toEqual([row]);
    expect(choose(last - 1)).toBeUndefined();
    expect(choose(last + repeated.length)).toBeUndefined();
    expect(choose(display.indexOf('quad'))).toBeUndefined();
  });
  it('enlarges a selected coefficient or equals sign only inside its own formula', () => {
    for (const part of ['3', '=', 'a-b']) {
      const start = display.lastIndexOf(part);
      expect(choose(start, start + part.length)?.hits).toEqual([row]);
    }
  });
  it('accepts exact math delimiters and whitespace but not surrounding prose', () => {
    expect(choose(last - 2, display.length)?.hits).toEqual([row]);
    for (const s of ['$x+x=2x$', '$$x+x=2x$$', '\\(x+x=2x\\)', '\\[x+x=2x\\]']) {
      const targets = quickTargets(s).targets;
      expect(sourceSelection(s, targets, { start: 0, end: s.length })?.hits).toHaveLength(1);
    }
    const s = 'If $x>0$ then $x^2=x$';
    expect(sourceSelection(s, quickTargets(s).targets, { start: 0, end: s.length })?.hits).toEqual([]);
  });
  it('lets authors narrow a multi-equation range by column', () => {
    const start = display.indexOf('b=x-y');
    const selection = choose(start, first + repeated.length);
    expect(selection?.hits.map(t => [t.at.line, t.at.column])).toEqual([
      [3, 14],
      [3, 26],
    ]);
    expect(choose(first, display.length)?.hits).toEqual(list.targets.slice(-2));
  });
  it('uses the correct formula even when the duplicates occupy the same line', () => {
    const s = '$x+x=2x$ $x+x=2x$';
    const targets = quickTargets(s).targets;
    const start = s.lastIndexOf('=');
    expect(sourceSelection(s, targets, { start, end: start + 1 })?.hits[0]?.at.column).toBe(11);
  });
  it('rejects an invalid or empty range', () => {
    for (const pair of [
      [-1, 2],
      [3, 2],
      [0.5, 1],
      [0, display.length + 1],
      [NaN, 5],
    ])
      expect(choose(pair[0]!, pair[1]!)).toBeUndefined();
    const start = display.indexOf('\n');
    expect(choose(start, start + 2)).toBeUndefined();
  });
  it('retains an unsupported hypothesis without treating the next equation as the goal', () => {
    const s = '$x>0$\n$x^2=x$';
    const sel = sourceSelection(s, quickTargets(s).targets, { start: 1, end: 4 })!;
    expect(sel.hits).toEqual([]);
    expect(selectionReceipt({ ...picked, target: undefined, at: sel.at }).comparison).toBe('unsupported');
  });
  it('keeps the undergraduate proof reader and the uppercase definition confirmation', () => {
    for (const source of [roleSample, gapExample]) {
      const targets = quickTargets(source).targets;
      const t = targets.at(-1)!;
      const selected = sourceSelection(source, targets, t.at)!.hits;
      expect(selected).toContain(t);
      if (source === roleSample && t.kind === 'identity') expect(t.definitions?.length).toBe(3);
      else expect(t.kind).toBe('proof');
    }
  });
  it('matches all exact coordinates under LF, CRLF, CR and mixed endings', () => {
    for (const s of [
      groupSample,
      groupSample.replaceAll('\n', '\r\n'),
      groupSample.replaceAll('\n', '\r'),
      groupSample.replace('\n', '\r\n'),
    ]) {
      const targets = quickTargets(s).targets;
      expect(targets.length).toBeGreaterThan(1);
      for (const t of targets) {
        const start = displayOffset(s, t.at.start),
          end = displayOffset(s, t.at.end);
        expect(sourceSelection(s, targets, { start, end })?.hits).toEqual([t]);
      }
    }
  });
  it('compares exact positions, and separates no suggestion from disagreement', () => {
    expect(selectionReceipt(picked).comparison).toBe('different');
    expect(selectionReceipt({ ...picked, suggested: row }).comparison).toBe('same');
    expect(selectionReceipt({ ...picked, suggested: undefined }).comparison).toBe('no-suggestion');
  });
  it('keeps the first choice as the author later opens another occurrence', () => {
    const mine = recordOpening(picked, row);
    const other = recordOpening(mine, picked.suggested!);
    expect(selectionReceipt(other)).toMatchObject({
      selected: { line: 4, column: 2 },
      firstOpened: { line: 4, column: 2 },
      lastOpened: { line: 3, column: 26 },
      comparison: 'different',
    });
    expect(selectionReceipt(recordOpening({ ...other, reason: 'premise' }, row)).reason).toBeNull();
    expect(picked.first).toBeUndefined();
  });
  it('distinguishes an exposed session and never exports formulas, comments or offsets', () => {
    const report = selectionReceipt({ ...picked, example: true, previouslyShown: true });
    expect(report).toMatchObject({ source: 'example', order: 'previously-shown', firstOpened: null, lastOpened: null });
    expect(JSON.stringify(report)).not.toMatch(/a-b|x-y|🖋|start|end|hash|text|formula/u);
  });
});

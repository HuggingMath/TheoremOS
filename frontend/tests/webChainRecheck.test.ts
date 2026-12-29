import { describe, it, expect } from 'vitest';
import { readTex } from '../scripts/first-review/texProof';
import { gapExample } from '../scripts/first-review/gapExamples';
import {
  recheckSample,
  recheckOptions,
  recheckStep,
  recheckFeedback,
  recheckReport,
  type RecheckInput,
  type RecheckOptions,
} from '../scripts/first-review/chainRecheck';
import { reviewChain, repairSample } from '../scripts/first-review/chainRepair';
const zh = (s: string) => s,
  en = (_: string, s: string) => s;
function setup(source = recheckSample, required: number[] = [], which = 0) {
  const r = readTex(source, which).reading!;
  return recheckOptions(reviewChain(r, required))!;
}
const endpoint = setup(recheckSample, [3]);
const earlier = setup(
  [
    '\\begin{lemma}[Lemma 3.2]\\label{lem:prior}',
    'If $u+v\\leq 5$ and $v\\geq 2$, then $u\\leq 3$.',
    '\\end{lemma}',
    repairSample,
  ].join('\n'),
);
const lemma = { kind: 'lemma', start: earlier.lemmas[0]!.at.start, mapping: { u: 'x', v: 'y' } } as const;
function run(input: RecheckInput, o: RecheckOptions = endpoint) {
  const result = recheckStep(o, input, zh),
    english = recheckStep(o, input, en);
  if (typeof result === 'string' || typeof english === 'string') throw Error('Unexpected invalid input');
  expect(english.record).toEqual(result.record);
  return result;
}
const typed = (text: string) => run({ kind: 'typed', text });
const local = setup(repairSample, [4]);
const clause = { kind: 'context', start: endpoint.standing[0]!.at.start } as const;
describe('reconsidering a counterexample', () => {
  it('finds a standing assumption outside earlier statements and scopes the verdict to it', () => {
    const v = run(clause);
    expect(endpoint.standing.map(c => c.text)).toEqual(['s > -1']);
    expect(v.record).toMatchObject({
      at: { line: 9, column: 11 },
      source: { line: 1, column: 33 },
      outcome: 'conditional',
      point: 'excluded',
      chain: 'complete',
      required: [{ line: 9, column: 11 }],
    });
    expect(v.replay.join(' ')).toContain('0 > 0');
    expect(v.replay.join(' ')).toContain('-1 > -1');
  });
  it('ignores comments, other statements and previous proof bodies', () => {
    const o = setup('% $s>2$\n' + gapExample + '\n' + recheckSample, [], 5);
    expect(o.standing.map(c => c.text)).toEqual(['s > -1']);
  });
  it('preserves a strict protected line and the baseline finding after reconsideration', () => {
    const o = setup(recheckSample, [3]);
    const before = recheckStep(o, { kind: 'omitted' }, zh);
    expect(run(clause, o).record.rows).toEqual(['valid', 'valid', 'valid']);
    expect(o.v.locked).toBe(true);
    expect(o.v.r.source).toBe(recheckSample);
    expect(recheckStep(o, { kind: 'omitted' }, zh)).toEqual(before);
  });
  it('checks an assumption even if the original point is excluded', () => {
    const source = recheckSample.replace('s\\geq -1', 's\\geq -2').replace('1+s>0', 's>0');
    const v = run({ kind: 'typed', text: 's >= 0' }, setup(source));
    expect(v.record.outcome).toBe('replacement');
    expect(v.finding.join(' ')).toContain('s = 0');
  });
  it('tests the original point when the added condition is consistent but insufficient', () => {
    expect(typed('s<=0').record).toMatchObject({
      outcome: 'stands',
      point: 'retained',
      after: 'refuted',
      chain: 'pending',
    });
  });
  it('keeps old coordinates fixed while assigning a new variable', () => {
    const d = typed('s+y>0');
    expect(d.record.point).toBe('retained');
    expect(d.replay.join(' ')).toContain('s = -1, y = 2');
  });
  it('pauses if new context makes the premises inconsistent', () => {
    expect(typed('s < -1').record).toMatchObject({
      outcome: 'conflict',
      goal: 'empty',
      chain: 'conflict',
      rows: [],
      after: null,
    });
  });
  it('retains the original statement verdict separately for a newly restricted goal', () => {
    const d = run({ kind: 'typed', text: 's>=-1' }, setup(gapExample, [], 4));
    expect(d.record).toMatchObject({ originalGoal: 'false', goal: 'valid', outcome: 'conditional' });
  });
  it('rejects an unrecognized condition or more than three variables', () => {
    for (const text of ['', 'x^2>0', 'x+y+z>0'])
      expect(typeof recheckStep(endpoint, { kind: 'typed', text }, zh)).toBe('string');
  });
  it('rejects a fabricated source location', () => {
    expect(typeof recheckStep(endpoint, { kind: 'context', start: endpoint.v.r.targets[0]!.start }, zh)).toBe('string');
  });
  it('skips rechecking when the goal follows or the premises conflict', () => {
    expect(setup(gapExample)).toBeUndefined();
    expect(setup(recheckSample.replace('s\\leq 1', 's<-1'))).toBeUndefined();
  });
});
describe('source-specific responses', () => {
  it('can retract an explicit citation gap with earlier evidence', () => {
    const v = run({ kind: 'lines', lines: [3] }, local);
    expect(v.record).toMatchObject({
      outcome: 'supported',
      point: 'excluded',
      chain: 'complete',
      evidence: [{ line: 6, column: 3 }],
    });
    expect(v.summary).toContain('全部勾选式');
  });
  it('rejects an empty selection, duplicate, already cited, current or later step', () => {
    for (const lines of [[], [3, 3], [1], [4], [5]])
      expect(typeof recheckStep(local, { kind: 'lines', lines }, zh)).toBe('string');
  });
  it('preserves an intentional omission when the full earlier context suffices', () => {
    expect(run({ kind: 'omitted' }, local).record.outcome).toBe('omitted');
  });
  it('keeps the mathematical finding for an unsupported omission', () => {
    expect(run({ kind: 'omitted' }).record.outcome).toBe('stands');
  });
  it('reports the next failure after the disputed step is cleared', () => {
    const v = run({ kind: 'lines', lines: [3] }, setup(repairSample.replace('gives $2x\\leq 6$', 'gives $2x<6$')));
    expect(v.record).toMatchObject({
      outcome: 'supported',
      chain: 'pending',
      next: { line: 15, column: 34 },
      rows: ['valid', 'refuted', 'blocked'],
    });
    expect(v.subsequent.join(' ')).toContain('6 < 6');
  });
  it('keeps downstream explicit citations local to their own step', () => {
    const v = run({ kind: 'typed', text: 'z>=2' }, local);
    expect(v.record).toMatchObject({ outcome: 'supported', rows: ['valid', 'valid', 'valid'] });
  });
  it('retains a location in a file with BOM and CRLF', () => {
    const v = run({ kind: 'lines', lines: [3] }, setup('\ufeff' + gapExample.replaceAll('\n', '\r\n'), [4], 2));
    expect(v.record.at).toEqual({ line: 38, column: 3 });
    expect(v.record.evidence).toEqual([{ line: 31, column: 3 }]);
  });
  it('recognizes an earlier numbered statement and checks the mapping', () => {
    const v = run(lemma, earlier);
    expect(v.record).toMatchObject({ lemma: 'ready', outcome: 'supported', chain: 'complete' });
    expect(v.evidence.join(' ')).toContain('u → x, v → y');
  });
  it('checks the hypotheses even when the target is true by other means', () => {
    const v = run({ ...lemma, mapping: { u: 'y', v: 'x' } }, earlier);
    expect(v.record).toMatchObject({
      lemma: 'missing',
      outcome: 'unavailable',
      originalGoal: 'valid',
      chain: 'pending',
    });
  });
  it('cannot cite a pointwise false source', () => {
    const source = earlier.v.r.source.replace('u\\leq 3', 'u\\leq 1');
    expect(run(lemma, setup(source)).record.lemma).toBe('sourceFalse');
  });
  it('does not promote a later lemma or the current theorem to an earlier fact', () => {
    const o = setup(repairSample + '\n' + earlier.v.r.source.split('\\begin{lemma}[A missing')[0]);
    expect(o.lemmas).toEqual([]);
    expect(typeof recheckStep(o, lemma, zh)).toBe('string');
  });
  it('checks an earlier lemma with and without the standing assumption', () => {
    const data = { kind: 'lemma', start: endpoint.lemmas[0]!.at.start, mapping: { u: 's' } } as const;
    expect(run(data).record.lemma).toBe('missing');
    expect(run({ ...data, also: clause.start }).record).toMatchObject({
      lemma: 'ready',
      outcome: 'conditional',
      chain: 'complete',
    });
    expect(typeof recheckStep(endpoint, { ...data, also: 12345 }, zh)).toBe('string');
  });
  it('separates mathematical details from the optional feedback', () => {
    const v = run(lemma, earlier),
      doc = recheckReport(v, zh),
      record = recheckFeedback(v, true, 'partly');
    expect(doc).toContain('Lemma 3.2');
    expect(doc).toContain('13/4');
    expect(record).not.toMatch(/prior|Lemma|13\/4|\\\\|≤|→|u\+v/u);
    expect(JSON.parse(record).feedback).toBe('partly');
  });
});

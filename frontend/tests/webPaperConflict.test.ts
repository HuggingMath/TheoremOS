import { describe, expect, it } from 'vitest';
import { conflictSample, conditionalLines, rejectedPoint } from '../scripts/first-review/paperConflict';
import {
  premiseSample,
  report,
  reviewManuscript,
  recheck,
  revised,
  type Responses,
} from '../scripts/first-review/paperAnalysis';
import { checkPoint, checkDenominator, replayPoint, valueAt } from '../scripts/first-review/paperPoint';
import { markable, type Mark } from '../scripts/first-review/paperMarks';
import { passage } from '../scripts/first-review/paperContext';
import { reviewStart, triage } from '../scripts/first-review/paperTriage';
import { peerContent } from '../scripts/first-review/paperPeer';
import { readRecord, preview } from '../scripts/first-review/paperContinuity';
import { quickTargets } from '../scripts/first-review/quickTargets';

const changed = premiseSample.replace('=4y', '=3y');
const fraction = (d: string) => '$\\frac{x}{' + d + '}=\\frac{x+1}{' + d + '}$';
const review = (source: string, independent = false, marks: Mark[] = []) =>
  reviewManuscript('identity', source, independent, marks);
const step = (source: string, independent = false, marks: Mark[] = []) =>
  review(source, independent, marks).findings.at(-1)!;
const conflict = (source: string) => step(source).premises!.find(p => p.state === 'conflict')!;

describe('what rules out the candidate', () => {
  it('keeps the original point separate from the conditional identity', () => {
    for (const independent of [false, true]) {
      const f = step(conflictSample, independent);
      expect(f.point).toEqual({ x: '2', y: '3' });
      expect(rejectedPoint(f)).toBe(true);
      expect(f.status).toBe('gap');
      expect(f.conditional).toEqual({ kind: 'identity', expression: '(y)^2 = y^2' });
      expect(triage(review(conflictSample, independent).findings).alerts).toEqual([]);
    }
    expect(conflict(conflictSample).message[0]).toContain('2 = 3');
    expect(conflict(conflictSample).source?.text).toBe('x=y');
  });
  it('uses an exact grouped sum, never a substring inside a different term', () => {
    expect(step('x+y=1\n(x+y)^2=1').conditional).toEqual({ kind: 'identity', expression: '(1)^2 = 1' });
    expect(conflict('x+y=1\n(x+y)^2=1').message[1]).toContain('5 = 1');
    expect(step('x+y=1\n(2x+y)^2=1').conditional).toBeUndefined();
  });
  it('keeps both premises of inconsistent demands on an omitted variable', () => {
    const p = conflict(changed);
    expect([p.related?.text, p.source?.text]).toEqual(['a=x+y', 'b=x-y']);
    expect(p.message[0]).toContain('x = -2');
    expect(p.message[1]).toContain('x = 7');
    expect(step(premiseSample).conditional?.kind).toBe('identity');
  });
  it('substitutes the new point back into both equalities and the original claim', () => {
    const f = step(changed);
    const result = f.conditional!;
    if (result.kind !== 'difference') throw Error('expected a comparison');
    expect(result.point).toEqual({ x: '2', y: '3', a: '5', b: '-1' });
    expect(checkPoint(result.point, markable(changed).slice(0, 2)).map(p => p.state)).toEqual(['checked', 'checked']);
    expect(result.comparison).toBe('36 ≠ 27');
    expect(conditionalLines(result).flat()).toContain('b = x-y = -1');
    expect(f.point).toEqual({ a: '2', b: '3', y: '4' });
  });
  it('responds to a changed coefficient and other names', () => {
    const source = 'p=u+v\nq=u-2v\n(p-q)^2=3v^2';
    expect(conflict(source).message[1]).toContain('u = 11');
    expect(step(source).conditional).toMatchObject({ point: { p: '5', q: '-4' }, comparison: '81 ≠ 27' });
  });
  it('prints rational comparisons without rounding', () => {
    const src = '0<x<1\nx=y\nx^2=y^2';
    expect(conflict(src).message[0]).toContain('1/2 = 3');
    expect(valueAt('x^2+2xy+y^2', { x: '-1/3', y: '3/2' })).toBe('49/36');
    expect(valueAt('x+y', { x: '1/3' })).toBeUndefined();
    expect(replayPoint('x^2=y^2', { x: '1/3', y: '-1/3' })).toBe('1/9 = 1/9');
  });
  it('shows the precise failed part of an inequality chain', () => {
    expect(conflict('0<x<y<3\nx=y').message[0]).toContain('3 < 3');
    const p = checkPoint({ x: '-1' }, markable('x,y,z>0'))[0]!;
    expect(p.state).toBe('conflict');
    expect(p.message[1]).toContain('x = -1');
  });
  it('locates the fraction and rechecks the denominator after changing x', () => {
    const src = fraction('x-2');
    expect(conflict(src).source).toEqual(step(src).at);
    expect(conflict(src).message[0]).toContain('x-2 = 0');
    expect(step(src, true).conditional).toMatchObject({ point: { x: '3' }, denominator: '1', comparison: '3 ≠ 4' });
    expect(step(src, true).status).toBe('gap');
  });
  it('keeps looking when a second possible denominator also vanishes', () => {
    expect(step(fraction('(x-2)(x-3)')).conditional).toMatchObject({
      point: { x: '4' },
      denominator: '2',
      comparison: '4 ≠ 5',
    });
  });
  it('keeps zero, unsupported and undefined real denominators open', () => {
    for (const d of ['0', 'z', '\\sqrt{x-3}+\\sqrt{1}', '\\sqrt{0}+\\sqrt{x-2}']) {
      expect(step(fraction(d), true).status).toBe('gap');
      expect(step(fraction(d)).conditional).toBeUndefined();
    }
    expect(checkDenominator('\\sqrt{x-3}+\\sqrt{1}', { x: '3/2' }).message[1]).toContain('-3/2, 1');
  });
  it('rechecks an original bound before using a replacement point', () => {
    const s = '$0<x<4$\n' + fraction('x-2');
    expect(step(s).conditional).toMatchObject({ point: { x: '1' }, denominator: '-1', comparison: '1 ≠ 2' });
    expect(step('$x=2$\n' + fraction('x-2')).conditional).toBeUndefined();
  });
  it('does not reuse a repeated assertion as its own justification', () => {
    const src = changed + '\n$(a-b)^2=3y^2$';
    const f = step(src);
    expect(f.reason[1]).toContain('L1 repeats');
    expect(f.conditional).toBeUndefined();
    const marks: Mark[] = [{ role: 'check', at: markable(src)[2]! }];
    expect(step(src, false, marks).conditional?.kind).toBe('difference');
  });
});

describe('scope, annotations and author records', () => {
  it('preserves an explicit given without silently turning it into a definition', () => {
    const at = markable(conflictSample)[0]!;
    const f = step(conflictSample, true, [{ role: 'given', at }]);
    expect(f.status).toBe('gap');
    expect(f.conditional?.kind).toBe('identity');
    expect(f.premises?.at(-1)?.message[1]).toContain('Author assumption');
    expect(step(conflictSample, true, [{ role: 'definition', at }]).status).toBe('supported');
    expect(step(conflictSample, true, [{ role: 'check', at }]).status).toBe('counterexample');
  });
  it('keeps inline ranges out of an unrestricted retry', () => {
    const at = markable(changed).at(-1)!;
    expect(step(changed, false, [{ role: 'check', at, range: '0<y<1' }]).conditional).toBeUndefined();
  });
  it('holds back when an earlier condition is unresolved or a section has ended', () => {
    expect(step('$x\\in\\mathbb{N}$\n' + changed).conditional).toBeUndefined();
    expect(step('$x=y$\\section{Fresh}\n$x^2=y^2$', true).status).toBe('counterexample');
    expect(step('$x=y$\\section{Fresh}\n$x^2=y^2$').conditional).toBeUndefined();
  });
  it('honors author-selected prose when reconsidering a point', () => {
    const s = 'Assume x is zero.\n' + conflictSample;
    const quote = passage(s, 0, 17)!;
    const target = step(s).at.start;
    for (const reading of ['x=0', '', 'x>0']) {
      const f = reviewManuscript('identity', s, true, [], undefined, [{ target, quote, reading }]).findings.at(-1)!;
      expect(f.conditional).toBeUndefined();
      expect(f.reason[0]).not.toContain('→');
      if (reading === 'x=0') expect(f.premises![0]!.message[0]).toContain('2 = 0');
    }
  });
  it('preserves source offsets and target selection after a BOM, emoji and CRLF', () => {
    const s = '\uFEFF% 🖋\r\n\r\n' + changed;
    const t = quickTargets(s).targets.at(-1)!;
    const a = review(s);
    const f = a.findings[reviewStart(a, t.at.start).selected]!;
    const p = conflict(s);
    for (const at of [p.related!, p.source!, f.at]) {
      expect(at.line).toBe(3);
      expect(s.slice(at.start, at.end)).toBe(at.text);
    }
    expect(f.conditional?.kind).toBe('difference');
  });
  it('regenerates the explanation for the revision, without changing the source', () => {
    const a = review(changed);
    const responses: Responses = { 2: { choice: 'revise', note: '', replacement: '(a-b)^2=4y^2' } };
    const next = revised(changed, a, responses)!;
    expect(next).toBe(premiseSample);
    expect(recheck('identity', next, a, responses, false).findings[2]!.conditional?.kind).toBe('identity');
    expect(a.findings[2]!.conditional?.kind).toBe('difference');
    const en = report('identity', changed, a, responses, (_, s) => s);
    expect(en).toContain('36 ≠ 27');
    expect(en).toContain('The expanded coefficients match');
  });
  it('recomputes an old saved finding rather than trusting its cached result', () => {
    const analysis = review(conflictSample);
    delete analysis.findings[1]!.conditional;
    const earlier = readRecord({
      kind: 'identity',
      source: conflictSample,
      independent: false,
      analysis,
      responses: {},
    });
    expect(preview(earlier, conflictSample).analysis.findings[1]!.conditional?.kind).toBe('identity');
  });
  it('keeps private comments out of a single-step review', () => {
    const source = '% PRIVATE\n' + changed + '\n$w+w=2w$';
    const analysis = review(source);
    const part = peerContent({ source, kind: 'identity', analysis, independent: false }, analysis.findings[2]!);
    expect(part.opinion.rejected).toBe(true);
    expect(part.opinion.conditional?.flat().join(' ')).toContain('36 ≠ 27');
    expect(JSON.stringify(part)).not.toMatch(/PRIVATE|w\+w/u);
  });
});

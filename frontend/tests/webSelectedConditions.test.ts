import { describe, it, expect } from 'vitest';
import { comparison, evaluate, leanComparison } from '../scripts/first-review/affine';
import { gapExample } from '../scripts/first-review/gapExamples';
import {
  conditionChoices,
  conditionsSample,
  linearClause,
  omissionDetails,
} from '../scripts/first-review/selectedConditions';
import { pairChoices, reviewPair, pairRecord, pairReport, type Pair } from '../scripts/first-review/stepPair';

const zh = (s: string) => s;
const en = (_: string, s: string) => s;
function select(source = conditionsSample, extra = ''): Pair {
  const rows = pairChoices(source);
  return {
    premise: rows[0]!,
    conclusion: rows.at(-1)!,
    selected: rows.slice(1, -1),
    extra,
    example: source === conditionsSample,
  };
}
function run(pair: Pair, t = zh as (s: string, en: string) => string) {
  const result = reviewPair(pair, t);
  if (typeof result === 'string') throw Error(result);
  return result;
}

describe('one source condition at a time', () => {
  it('uses original positions for the two bounds and checks both directions', () => {
    const pair = select(),
      result = run(pair);
    expect(conditionChoices(pairChoices(conditionsSample), pair)).toEqual(pair.selected!);
    expect(result.base.forward.status).toBe('false');
    expect(result.revised!.forward.status).toBe('valid');
    expect(result.revised!.converse.status).toBe('false');
    expect(result.omissions!.map(o => o.clause.at.line)).toEqual([2, 3]);
    expect(result.conditions).toEqual(['y ≥ z', 'z ≥ 2']);
  });
  it('rechecks every new witness against the retained rows and the removed row', () => {
    const result = run(select());
    for (const { after, term } of result.omissions!) {
      expect(after.forward.status).toBe('false');
      expect(after.converse.status).toBe('false');
      const p = after.forward.point!;
      expect(evaluate(comparison('x+y<=5')!, p)!.ok).toBe(true);
      expect(evaluate(comparison('x<=3')!, p)!.ok).toBe(false);
      for (const other of result.omissions!) expect(evaluate(other.term, p)!.ok).toBe(other.term !== term);
    }
    expect(omissionDetails(result, zh).every(o => o.tests[0]!.lines.at(-1)!.includes('撤去的条件'))).toBe(true);
  });
  it('reverses the checked implication when the two selected roles are reversed', () => {
    const p = select();
    const result = run({ ...p, premise: p.conclusion, conclusion: p.premise });
    expect(result.revised!.converse.status).toBe('valid');
    expect(result.omissions!.every(o => o.after.converse.status === 'false')).toBe(true);
  });
  it('keeps manually typed assumptions fixed in every deletion', () => {
    const p = select(conditionsSample, 'y>=2');
    const result = run(p);
    expect(result.omissions!.every(o => o.after.forward.status === 'valid')).toBe(true);
    expect(pairReport(p, result, zh)).toContain('手写条件 · y>=2');
  });
  it('handles two independent positions with the same formula', () => {
    const p = select('$x+y=6$\r\n$x-y=2$\r\n$x-y=2$\r\n$x=4$');
    const result = run(p);
    expect(result.base.forward.status).toBe('false');
    expect(result.omissions!.map(o => o.clause.at.line)).toEqual([2, 3]);
    for (const { after } of result.omissions!) {
      expect(after.forward.status).toBe('valid');
      expect(after.converse.status).toBe('valid');
    }
  });
  it('does not infer joint removability from two interchangeable inequalities', () => {
    const p = select('x+y<=5\ny>=2\n2y>=4\nx<=3');
    expect(run(p).omissions!.every(o => o.after.forward.status === 'valid')).toBe(true);
    expect(run({ ...p, selected: [] }).base.forward.status).toBe('false');
  });
  it('checks support for each direction of an equivalence', () => {
    const r = run(select('$x+y=6$ and $x-y=2$, then $x=4$.'));
    expect(r.revised!.forward.status).toBe('valid');
    expect(r.revised!.converse.status).toBe('valid');
    expect(r.omissions![0]!.after.forward.status).toBe('false');
    expect(r.omissions![0]!.after.converse.status).toBe('false');
  });
  it('only invalidates the converse for the same-sign square example', () => {
    const r = run(select('x=y\nx>=0\ny>=0\nx^2=y^2'));
    for (const trial of omissionDetails(r, zh)) expect(trial.tests.map(row => row.changed)).toEqual([false, true]);
  });
  it('distinguishes restored feasibility from lost support', () => {
    const p = select('x=1\nx>0\nx<=0\nx>=1');
    const result = run(p);
    expect(result.revised!.forward.status).toBe('empty');
    expect(result.omissions![1]!.after.forward.status).toBe('valid');
    expect(pairReport(p, result, zh)).toContain('前提有解');
  });
  it('evaluates coordinates appearing only in the removed condition', () => {
    const r = run(select('x=y\nz>0\nx>=0'));
    expect(r.omissions![0]!.after.forward.point!.z).toBeDefined();
  });
  it('excludes both slots, other scopes, starred lemmas and commented math', () => {
    const source = '$a=b$\n\\begin{lemma*}\n$x=y$ % $b=2$\n$y>=0$\n$x>=0$\n\\end{lemma*}\n$t=0$';
    const choices = pairChoices(source);
    const p = { ...select(), premise: choices[1]!, conclusion: choices[3]! };
    expect(conditionChoices(choices, p).map(c => c.text)).toEqual(['y>=0']);
    expect(typeof reviewPair({ ...p, selected: [choices[0]!] }, zh)).toBe('string');
  });
  it('refuses either slot as its own condition and a repeated reference to one occurrence', () => {
    const p = select();
    for (const selected of [[p.premise], [p.conclusion], [p.selected![0]!, p.selected![0]!]])
      expect(typeof reviewPair({ ...p, selected }, zh)).toBe('string');
  });
  it('enforces the combined six-row budget and variable budget', () => {
    const extra = 'x<9\nx<10\nx<11\nx<12';
    expect(run(select(conditionsSample, extra)).conditions).toHaveLength(6);
    expect(typeof reviewPair(select(conditionsSample, extra + '\nx<13'), zh)).toBe('string');
    expect(typeof reviewPair(select(conditionsSample, 'w>0'), zh)).toBe('string');
  });
  it('reads labelled aligned rows in the previous chapter without changing their original spans', () => {
    const choices = pairChoices(gapExample);
    const line = (n: number) => choices.find(c => c.at.line === n)!;
    const pair = { premise: line(29), conclusion: line(33), selected: [line(30), line(31)], extra: '', example: true };
    const r = run(pair);
    expect(r.revised!.forward.status).toBe('valid');
    expect(r.omissions!.map(o => o.after.forward.status)).toEqual(['false', 'false']);
    expect(pairReport(pair, r, zh)).toContain('L31:3 · z &\\geq 2. \\label{eq:base}');
    expect(leanComparison(r.omissions![0]!.term)).toEqual(leanComparison(comparison('y>=z')!));
    for (const c of choices) expect(gapExample.slice(c.at.start, c.at.end)).toBe(c.text);
  });
  it('uses the existing fraction parser on a single linear comparison', () => {
    expect(linearClause('\\frac{1+s}{2}\\geq 0')?.operator).toBe('≥');
    expect(linearClause('\\frac{1}{s}\\geq 0')).toBeUndefined();
  });
  it('refuses chained comparisons, unsupported macros, embedded labels and nonlinear assumptions', () => {
    for (const raw of [
      '0<x<1',
      'x\\label{a}y=1',
      'x&+y=2',
      'x>0\\label{a}\\label{b}',
      'x=y\\unknown',
      'x^2=y^2',
      'x\\neq y',
      'x=1 2',
    ])
      expect(linearClause(raw), raw).toBeUndefined();
    expect(typeof reviewPair(select('x=y\nx^2=y^2\nx>=0'), zh)).toBe('string');
  });
  it('preserves the old feedback format for comparisons without checked conditions', () => {
    const p = { ...select(), selected: [], extra: 'y>=z\nz>=2' };
    const receipt = pairRecord(p, run(p));
    expect(receipt.version).toBe('theoremos.pair.1');
    expect(receipt).not.toHaveProperty('removed');
  });
  it('includes only positions and states in the new optional feedback', () => {
    const p = select(conditionsSample, 'x<999'),
      result = run(p);
    const receipt = pairRecord(p, result, 'no');
    expect(receipt.version).toBe('theoremos.pair.2');
    expect(receipt.removed?.map(r => r.at)).toEqual([
      { line: 2, column: 2 },
      { line: 3, column: 2 },
    ]);
    expect(JSON.stringify(receipt)).not.toMatch(/999|ge z|x\+y|\\le/u);
  });
  it('renders both directions and each source location in the English download', () => {
    const p = select(),
      result = run(p, en);
    const report = pairReport(p, result, en);
    expect(report).toContain('Remove only L2:2');
    expect(report).toContain('Remove only L3:2');
    expect(report).toContain('Forward · Holds → Counterexample');
    expect(report).toContain('Converse · Counterexample → Counterexample');
  });
});

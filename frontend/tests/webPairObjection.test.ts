import { describe, it, expect } from 'vitest';
import { comparison, evaluate, pointText } from '../scripts/first-review/affine';
import {
  objectionReport,
  objectionRecord,
  objectionSample,
  reviewObjection,
  type Way,
} from '../scripts/first-review/pairObjection';
import { conditionsSample } from '../scripts/first-review/selectedConditions';
import { pairChoices, reviewPair, type Pair } from '../scripts/first-review/stepPair';
const zh = (s: string) => s;
const en = (_: string, s: string) => s;
function draft(source: string, selected: number[] = [], extra = '') {
  const rows = pairChoices(source);
  const pair: Pair = {
    premise: rows[0]!,
    conclusion: rows.at(-1)!,
    selected: selected.map(i => rows[i]!),
    extra,
    example: false,
  };
  return { pair, rows };
}
function run(source: string, add: number[], way: Way = 'forward', selected: number[] = [], extra = '') {
  const { pair, rows } = draft(source, selected, extra);
  const changes = add.map(i => rows[i]!);
  const result = reviewObjection(pair, way, changes, zh);
  const english = reviewObjection(pair, way, changes, en);
  if (typeof result === 'string' || typeof english === 'string') throw Error(String(result) + ' / ' + String(english));
  const initial = reviewPair(pair, zh);
  if (typeof initial === 'string') throw Error(initial);
  expect(result.fixed).toEqual((initial.revised ?? initial.base)[way].point);
  expect(objectionRecord(result)).toEqual(objectionRecord(english));
  expect(objectionReport(english, en)).toContain('Before · counterexample');
  return result;
}
describe('object to the displayed counterexample', () => {
  it('keeps a witness that satisfies the new restriction', () => {
    const r = run(objectionSample, [1], 'converse');
    expect(r.disposition).toBe('kept');
    expect(r.after.point).toEqual(r.fixed);
    expect(r.rows[0]!.reading).toContain('1 ≥ 0  成立');
  });
  it('rejects one witness yet refutes the same converse at another point', () => {
    const r = run(objectionSample, [2], 'converse');
    expect(r.disposition).toBe('excluded');
    expect(r.rows[0]!.fits).toBe(false);
    expect(pointText(r.fixed)).toBe('x = 1, y = -1');
    expect(pointText(r.after.point!)).toBe('x = -1, y = 1');
    const report = objectionReport(r, zh);
    expect(report).toContain('从 · L4:2');
    expect(report).toContain('推出 · L1:2');
    expect(report).toContain('另有反例');
  });
  it('checks both square branches after both restrictions are added', () => {
    const r = run(objectionSample, [1, 2], 'converse');
    expect(r.after.status).toBe('valid');
    expect(r.after.lines.join(' ')).toContain('都只能为 0');
    expect(objectionRecord(r).conflict).toEqual([{ line: 3, column: 2 }]);
  });
  it('preserves original coordinates when adding a free symbol', () => {
    const r = run(conditionsSample, [2]);
    expect(r.disposition).toBe('extended');
    expect(r.after.point).toMatchObject(r.fixed);
    expect(evaluate(comparison('z>=2')!, r.after.point!)?.ok).toBe(true);
  });
  it('checks a common value across individually feasible rows', () => {
    const r = run(conditionsSample, [1, 2]);
    expect(r.rows.every(row => row.fits)).toBe(true);
    expect(r.disposition).toBe('joint');
    expect(r.after.status).toBe('valid');
    expect(r.conflicts.map(row => row.clause.at.line)).toEqual([2, 3]);
  });
  it('does not implicate an unrelated row in a joint conflict', () => {
    const r = run('x+y<=5\ny>=z\nx>0\nz>=2\nx<=3', [1, 2, 3]);
    expect(r.conflicts.map(row => row.clause.at.line)).toEqual([2, 4]);
  });
  it('shares one extension even when the separate choices disagree', () => {
    const r = run('x+y<=5\nz>=y\nz<2\nx<=3', [1, 2]);
    expect(r.disposition).toBe('extended');
    for (const row of r.rows) expect(evaluate(row.term, r.after.point!)?.ok).toBe(true);
  });
  it('uses the actual revised witness instead of the pair-alone point', () => {
    const r = run(conditionsSample, [2], 'forward', [1]);
    expect(pointText(r.fixed)).toBe('x = 13/4, y = 3/2, z = 1');
    expect(r.after.status).toBe('valid');
    expect(r.rows[0]!.reading).toContain('1 ≥ 2  不成立');
    expect(objectionRecord(r).retained).toEqual([{ line: 2, column: 2 }]);
  });
  it('keeps typed bounds and applies additions to their own source positions', () => {
    const r = run(conditionsSample, [2], 'forward', [], 'y>=z');
    expect(r.after.status).toBe('valid');
    expect(r.rows[0]!.term.text).toBe('z ≥ 2');
    expect(objectionReport(r, zh)).toContain('手写 · y>=z');
    expect(objectionRecord(r).typed).toBe(1);
  });
  it('handles an infeasible premise separately', () => {
    const r = run('x=1\nx>0\nx<=0\nx>=1', [1, 2], 'converse');
    expect(r.after.status).toBe('empty');
    expect(r.outcome).toContain('前提无解');
  });
  it('retains distinct BOM and CRLF offsets even for identical expressions', () => {
    const r = run('\ufeff$x+y=6$\r\n$x-y=2$\r\n$x-y=2$\r\n$x=4$', [1, 2]);
    const record = objectionRecord(r);
    expect(record.premise).toEqual({ line: 1, column: 3 });
    expect(record.conflict.map(c => c.line)).toEqual([2, 3]);
  });
  it('distinguishes strict from weak comparison at a shared boundary', () => {
    const r = run('x=y\nx>=1\nx>1\nx^2=y^2', [1, 2], 'converse');
    expect(r.rows.map(row => row.fits)).toEqual([true, false]);
  });
  it('never adds either slot, a repeated position or a retained condition', () => {
    const { pair, rows } = draft(conditionsSample, [1]);
    for (const extra of [[pair.premise], [pair.conclusion], [rows[1]!], [rows[2]!, rows[2]!]])
      expect(reviewObjection(pair, 'forward', extra, zh)).toContain('每个位置只能用一次');
  });
  it('rejects rows across a boundary and unsupported source formulas', () => {
    const { pair } = draft(conditionsSample);
    const rows = pairChoices('$x=y$\n$xy=1$\n\\section{Next}\n$x>0$');
    expect(reviewObjection(pair, 'forward', [rows[2]!], zh)).toContain('同一段');
    expect(reviewObjection(pair, 'forward', [rows[1]!], zh)).toContain('人工核对');
  });
  it('enforces the total variable and condition limits before projection', () => {
    const { pair, rows } = draft('x=y\nz>=0\nw>=0\nx^2=y^2');
    expect(reviewObjection(pair, 'converse', rows.slice(1, 3), zh)).toContain('最多三个');
    const extra = 'x>=0\nx>=-1\nx>=-2\nx>=-3\nx>=-4\nx>=-5';
    expect(reviewObjection({ ...pair, extra }, 'converse', [rows[1]!], zh)).toContain('最多六条');
  });
  it('needs a current counterexample and at least one new condition', () => {
    const { pair, rows } = draft(objectionSample);
    expect(reviewObjection(pair, 'forward', [rows[1]!], zh)).toContain('当前没有反例');
    expect(reviewObjection(pair, 'converse', [], zh)).toContain('请勾选');
  });
  it('exports only positions and categories in feedback, independent of the report', () => {
    const r = run(conditionsSample, [1, 2]);
    const record = objectionRecord(r, 'partly');
    expect(record.feedback).toBe('partly');
    expect(objectionRecord(r).feedback).toBeNull();
    expect(JSON.stringify(record)).not.toMatch(/x\+y|7\/2|[≥≤]|point|values|text|clause/);
    expect(objectionReport(r, zh)).toContain('x = 7/2');
  });
});

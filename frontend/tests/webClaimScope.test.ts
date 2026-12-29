import { describe, it, expect } from 'vitest';
import { pointText } from '../scripts/first-review/affine';
import {
  hasScope,
  scopeSample,
  reviewScope,
  scopeReport,
  scopeRecord,
  sharedScopes,
  type Scope,
  type Scopes,
} from '../scripts/first-review/claimScope';
import { reviewObjection } from '../scripts/first-review/pairObjection';
import { pairChoices, reviewPair, type Pair } from '../scripts/first-review/stepPair';
import { conditionsSample } from '../scripts/first-review/selectedConditions';
const zh = (s: string) => s;
const en = (_: string, s: string) => s;
function setup(text: string, roles: Scope[], target: Scope = 'both', extra = '', typed: Scope = 'both') {
  const rows = pairChoices(text);
  const selected = rows.slice(1, -1);
  const pair: Pair = { premise: rows[0]!, conclusion: rows.at(-1)!, selected, extra, example: text === scopeSample };
  const scopes: Scopes = {
    target,
    typed,
    source: Object.fromEntries(selected.map((r, i) => [r.at.start, roles[i] ?? 'both'])),
  };
  return { pair, scopes, rows };
}
function run(...args: Parameters<typeof setup>) {
  const { pair, scopes } = setup(...args);
  const r = reviewScope(pair, scopes, zh),
    english = reviewScope(pair, scopes, en);
  if (typeof r === 'string' || typeof english === 'string') throw Error(String(r) + ' / ' + String(english));
  expect(scopeRecord(english)).toEqual(scopeRecord(r));
  expect(scopeReport(english, en)).toContain('Additional assumptions used');
  return r;
}
describe('author-selected claims and assumption scope', () => {
  it('checks only the implication in the source sentence', () => {
    const r = run(scopeSample, ['forward'], 'forward');
    expect(r.checks.map(c => c.way)).toEqual(['forward']);
    expect(r.checks[0]!.result.status).toBe('valid');
    expect(scopeReport(r, zh)).not.toContain('反推');
    expect(scopeReport(r, zh)).toContain('仅正推 · L2:17');
    expect(r.checks[0]!.removals[0]!.after.status).toBe('false');
  });
  it('reverses locations and excludes forward-only assumptions', () => {
    const r = run(scopeSample, ['forward'], 'converse');
    expect(r.checks).toHaveLength(1);
    const c = r.checks[0]!;
    expect(c.title).toContain('L2:31 ⇒ L2:5');
    expect(c.shared!.status).toBe('valid');
    expect(pointText(c.result.point!)).toBe('x = 4, y = 3');
    expect(c.omitted[0]).toContain('1 = 2  不成立');
    expect(c.removals).toEqual([]);
  });
  it('keeps the forward verdict when only the converse loses a row', () => {
    const r = run(scopeSample, ['forward']);
    expect(r.checks.map(c => c.result.status)).toEqual(['valid', 'false']);
    expect(r.note).toContain('共同前提');
    expect(scopeRecord(r).checks.map(c => c.ifShared)).toEqual([null, 'valid']);
  });
  it('allows a converse-only row and verifies the opposite counterexample', () => {
    const r = run(scopeSample, ['converse']);
    expect(r.checks.map(c => c.result.status)).toEqual(['false', 'valid']);
    expect(pointText(r.checks[0]!.result.point!)).toBe('x = 5, y = 1');
  });
  it('preserves the legacy shared default and its witnesses', () => {
    const { pair } = setup(conditionsSample, []);
    expect(hasScope(pair, sharedScopes)).toBe(false);
    const original = reviewPair(pair, zh);
    if (typeof original === 'string') throw Error(original);
    const r = run(conditionsSample, []);
    for (const c of r.checks) {
      expect(c.result.status).toBe(original.revised![c.way].status);
      expect(c.result.point).toEqual(original.revised![c.way].point);
      expect(c.shared).toBeUndefined();
    }
    expect(r.note).toBeUndefined();
  });
  it('does not pool incompatible assumptions across directions', () => {
    const r = run('x+y<=5\ny>=2\ny<=1\nx<=3', ['forward', 'converse']);
    expect(r.checks.map(c => c.result.status)).toEqual(['valid', 'valid']);
    expect(r.checks.map(c => c.shared!.status)).toEqual(['empty', 'empty']);
    expect(r.note).toBeDefined();
    expect(r.checks.map(c => c.removals.length)).toEqual([1, 1]);
  });
  it('keeps an infeasible converse separate from a valid implication', () => {
    const r = run('x=1\nx>0\nx<=0\nx>=1', ['forward', 'converse']);
    expect(r.checks.map(c => c.result.status)).toEqual(['valid', 'empty']);
  });
  it('checks the domain of the active direction before trying a shared comparison', () => {
    const r = run('x+y=6\nz>=0\nw>=1\nx=4', ['forward', 'converse']);
    for (const c of r.checks) {
      expect(c.result.status).toBe('false');
      expect(c.shared!.status).toBe('manual');
      expect(c.omitted[0]).toContain('反例未给出全部变量');
    }
    expect(r.checks[0]!.result.point!.w).toBeUndefined();
    expect(r.checks[1]!.result.point!.z).toBeUndefined();
  });
  it('keeps a checkable direction when another one needs manual review', () => {
    const r = run('x+y=6\nz>=0\nw>=1\nx=4', ['forward', 'forward']);
    expect(r.checks.map(c => c.result.status)).toEqual(['manual', 'false']);
  });
  it('supports the square branches with asymmetric sign assumptions', () => {
    const r = run('x=y\nx>=0\ny>=0\nx^2=y^2', ['forward', 'converse']);
    expect(r.checks.map(c => c.result.status)).toEqual(['valid', 'false']);
    expect(pointText(r.checks[1]!.result.point!)).toBe('x = -1, y = 1');
    expect(r.checks[1]!.shared!.status).toBe('valid');
  });
  it('distinguishes equal TeX at two source positions', () => {
    const r = run('\ufeff$x+y=6$\r\n$x-y=2$\r\n$x-y=2$\r\n$x=4$', ['forward', 'converse']);
    const record = scopeRecord(r);
    expect(record.premise).toEqual({ line: 1, column: 3 });
    expect(record.checks.map(c => c.removed[0]!.at.line)).toEqual([2, 3]);
    expect(r.checks.every(c => c.removals[0]!.after.status === 'false')).toBe(true);
  });
  it('scopes the typed block, keeping it during active source removals', () => {
    const r = run(conditionsSample, ['both', 'converse'], 'both', 'y>=2\nx>=0', 'forward');
    expect(r.checks[0]!.removals[0]!.after.status).toBe('valid');
    expect(r.checks[1]!.input.extra).toBe('');
    expect(scopeRecord(r).typed).toBe(2);
    expect(scopeRecord(r).typedScope).toBe('forward');
  });
  it('limits typed conditions even without a checked source row', () => {
    const r = run('x+y=6\nx=4', [], 'both', 'x-y=2', 'forward');
    expect(hasScope(r.pair, r.scopes)).toBe(true);
    expect(r.checks.map(c => c.result.status)).toEqual(['valid', 'false']);
  });
  it('allows a follow-up objection only on the filtered implication', () => {
    const { pair, scopes, rows } = setup('x=y\nx>=0\ny>=0\nx^2=y^2', ['forward', 'both']);
    pair.selected = [rows[1]!];
    const r = reviewScope(pair, scopes, zh);
    if (typeof r === 'string') throw Error(r);
    const c = r.checks[1]!;
    const objection = reviewObjection(c.input, c.way, [rows[2]!], zh);
    if (typeof objection === 'string') throw Error(objection);
    expect(objection.fixed).toEqual(c.result.point);
    expect(objection.previous).toEqual([]);
    expect(objection.after.status).toBe('false');
  });
  it('rejects repeated or out-of-passage rows before filtering', () => {
    const { pair, scopes, rows } = setup(scopeSample, ['converse'], 'forward');
    expect(reviewScope({ ...pair, selected: [rows[1]!, rows[1]!] }, scopes, zh)).toContain('每个位置只能用一次');
    expect(reviewScope({ ...pair, selected: [{ ...rows[1]!, scope: 99 }] }, scopes, zh)).toContain('同一段');
  });
  it('enforces six conditions across both directions', () => {
    const { pair, scopes } = setup(
      conditionsSample,
      ['forward', 'converse'],
      'both',
      'x>=0\nx>=1\nx>=2\nx>=3\nx>=4',
      'forward',
    );
    expect(reviewScope(pair, scopes, zh)).toContain('最多六条');
  });
  it('keeps only sites, intentions, verdicts and rating in feedback', () => {
    const r = run(scopeSample, ['forward'], 'both', 'x>=0', 'forward');
    const record = scopeRecord(r, 'partly');
    expect(record.feedback).toBe('partly');
    expect(scopeRecord(r).feedback).toBeNull();
    expect(JSON.stringify(record)).not.toMatch(/x\+y|x-y|x=4|x>=0|point|lines|text/);
    expect(record.conditions).toEqual([{ at: { line: 2, column: 17 }, scope: 'forward' }]);
  });
});

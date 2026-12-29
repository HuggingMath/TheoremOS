import { describe, it, expect } from 'vitest';
import { comparison, decide, decideOnEquality } from '../scripts/first-review/affine';
import { impactIndex, reviewImpact, impactSample, type Substitutions } from '../scripts/first-review/citationImpact';
import {
  choicesSample,
  choicesEarlier,
  canCompare,
  compareRepairs,
  choicesReport,
} from '../scripts/first-review/repairChoices';
import {
  initialRequirements,
  requirementContext,
  selectedCases,
  reviewRequirements,
  requirementReport,
  type Requirements,
} from '../scripts/first-review/repairRequirements';
import { lemmaSample } from '../scripts/first-review/lemmaSource';
import type { Translate } from '../scripts/first-review/frame';
const zh: Translate = s => s;
const en: Translate = (_, s) => s;
function inspect(
  source = choicesSample,
  baseline = choicesEarlier,
  t = zh,
  overrides: Substitutions = {},
  position = 0,
) {
  const index = impactIndex(source, baseline, t);
  if (typeof index === 'string') throw Error(index);
  const trace = reviewImpact(index, index.roots[0]!.key, overrides, t);
  const row = trace.entries.filter(canCompare)[position]!;
  const v = compareRepairs(index, row, overrides, t)!;
  const ctx = requirementContext(index, row)!;
  const run = (rules: Partial<Requirements> = {}) => {
    const review = reviewRequirements(v, ctx, { ...initialRequirements, ...rules }, t);
    if (typeof review === 'string') throw Error(review);
    return review;
  };
  return { ctx, index, row, v, run };
}
const example = inspect();
const { run, ctx } = example;
const methods = (items: ReturnType<typeof run>['ordered']) => items.map(x => x.plan.method);
const protect = { keepScope: true, citation: 'same' } as const;
const boundary = (i: number) => ctx.boundaries[i]!.id;
const multi = lemmaSample.replace('v \\ge 2', 'v>2');
const mapped = inspect(multi, '', zh, { [multi.indexOf('\\ref{lem:bound}')]: { u: 'x', v: 'y' } });
describe('requirements selected before checking a revision', () => {
  it('keeps author requirements opt-in and never upgrades unresolved uses', () => {
    const a = run();
    expect(methods(a.fits)).toEqual(['direct', 'split', 'swap', 'cascade']);
    expect(methods(a.pending)).toEqual(['restore', 'narrow']);
    expect(a.conflicts).toHaveLength(0);
    expect(a.minimum).toEqual([]);
  });
  it('keeps exactly the local citation in the strict branch while preserving the original range', () => {
    const a = run(protect);
    expect(methods(a.fits)).toEqual(['split']);
    expect(a.fits[0]!.plan.citation).toMatchObject({ key: '#lem:shift', split: true, at: { line: 21 } });
    expect(a.fits[0]!.checks[1]!.text).toContain('严格分支');
    expect(a.fits[0]!.plan.checks[0]!.text).toContain('L29');
  });
  it('does not count another use of the same lemma in place of the edited one', () => {
    const a = run({ citation: 'same' });
    expect(methods(a.conflicts)).toEqual(['direct', 'swap']);
    expect(a.conflicts[0]!.plan.source).toContain('\\ref{lem:shift}');
    expect(a.conflicts[1]!.plan.citation?.key).toBe('#lem:add');
  });
  it('can allow direct reasoning but forbid a substitute lemma', () => {
    const a = run({ citation: 'noSwap' });
    expect(methods(a.conflicts)).toEqual(['swap']);
    expect(methods(a.fits)).toContain('direct');
  });
  it('distinguishes excluded cases from unresolved uses in subsequent statements', () => {
    const a = run({ keepLater: true });
    expect(methods(a.pending)).toEqual(['restore', 'narrow']);
    expect(methods(a.conflicts)).toEqual(['cascade']);
    expect(a.conflicts[0]!.checks[0]!.text).toContain('z');
  });
  it('does not optimize away a conflict or an outstanding obligation', () => {
    const a = run({ ...protect, fewest: true });
    expect(a.minimum).toEqual(['单独证明端点']);
    expect(a.fits[0]!.cost).toBe(2);
    expect(a.conflicts.filter(x => x.pending)).toHaveLength(2);
  });
  it('lists ties for fewest lines without removing other matches', () => {
    const a = run({ keepScope: true, fewest: true });
    expect(a.minimum).toEqual(['从题设直接推导', '改引前文引理']);
    expect(methods(a.fits)).toEqual(['direct', 'swap', 'split']);
    expect(a.fits.map(x => x.cost)).toEqual([1, 1, 2]);
  });
  it('reports a dead end and lists only single conflicts with no other outstanding checks', () => {
    const a = run({ ...protect, allowExtra: false });
    expect(a.counts).toBe('符合 0 · 待复核 0 · 冲突 6');
    expect(a.alternatives.map(x => x.name)).toEqual(['从题设直接推导', '单独证明端点', '改引前文引理', '连同后文收紧']);
    expect(a.alternatives[1]!.rule).toBe('不新增证明行');
    expect(run(protect).fits).toHaveLength(1);
  });
  it('reports all conflicts for each edit', () => {
    const a = run({ keepScope: true, keepLater: true, boundaries: [boundary(0), boundary(1)] });
    expect(a.conflicts.find(x => x.plan.method === 'cascade')!.conflicts).toHaveLength(4);
  });
  it('does not suggest a manuscript when the competing hypotheses are inconsistent', () => {
    const a = inspect(impactSample.replace('y\\geq -1', 'y\\leq -1'), '').run(protect);
    expect(a.ordered).toEqual([]);
    expect(a.v.limitations.length).toBeGreaterThan(0);
    expect(a.alternatives).toEqual([]);
  });
  it('keeps a false goal marked for review', () => {
    const a = inspect(choicesSample.replace('then $1+y\\geq 0', 'then $1+y>0')).run({ keepScope: true });
    expect(a.fits).toHaveLength(0);
    expect(a.pending.some(x => x.plan.claimFails)).toBe(true);
  });
});
describe('equality cases are attached to a specific statement', () => {
  it('separates the proposition and corollary boundaries', () => {
    expect(ctx.boundaries.map(x => x.term.text)).toEqual(['y = -1', 'z = -1']);
    expect(methods(run({ boundaries: [boundary(0)] }).conflicts)).toEqual(['restore', 'narrow', 'cascade']);
    expect(methods(run({ boundaries: [boundary(1)] }).conflicts)).toEqual(['cascade']);
  });
  it('distinguishes losing an interval from losing an endpoint', () => {
    const a = run({ custom: 'y=-1/2' });
    expect(a.counts).toBe('符合 4 · 待复核 1 · 冲突 1');
    expect(methods(a.pending)).toEqual(['narrow']);
    expect(a.conflicts[0]!.checks[0]!.text).toContain('y = -1/2');
    expect(methods(run({ custom: 'y=0' }).conflicts)).toEqual([]);
  });
  it('deduplicates the selected equality and an equivalent spelling', () => {
    expect(run({ custom: ' y = -1 ', boundaries: [boundary(0)] }).cases).toHaveLength(1);
  });
  it('checks the full original domain for an identity', () => {
    expect(methods(run({ custom: 'y=y' }).conflicts)).toEqual(methods(run({ keepScope: true }).conflicts));
  });
  it.each(['y=-2', 'z=-1', 'v=1', 'y>0', 'y*y=0', 'y=0=1', 'y=y+1'])(
    'rejects invalid or infeasible local case %s',
    custom => {
      expect(() => run({ custom })).toThrow();
    },
  );
  it('checks the full hyperplane even when the first witness meets the new bound', () => {
    const a = mapped.run({ custom: 'x=1' });
    expect(a.cases[0]!.witness).toContain('y = 7/2');
    expect(a.conflicts[0]!.checks[0]!.text).toContain('x = 1, y = 2, z = 2');
    expect(methods(a.conflicts)).toEqual(['narrow']);
    expect(mapped.run({ custom: 'y=3' }).conflicts).toHaveLength(0);
  });
  it('handles a multivariable equality and a strict replacement', () => {
    const a = mapped.run({ custom: 'x+y=5' });
    expect(a.conflicts[0]!.checks[0]!.text).toContain('x = 3, y = 2, z = 2');
  });
  it('keeps the manuscript limit and checks an extra equality separately', () => {
    const q = (s: string) => comparison(s)!;
    const given = Array(8).fill(q('x ≥ 0'));
    expect(decideOnEquality(given, q('x=1'), q('x>0')).status).toBe('valid');
    expect(() => decide([...given, q('x=1')], [q('x>0')])).toThrow('scope');
    expect(() => decideOnEquality(given, q('x>1'))).toThrow('scope');
    expect(() => decideOnEquality(given, q('y=1'), q('z+w>1'))).toThrow('scope');
  });
  it('respects reversed upper limits', () => {
    const s = impactSample
      .replace('u>-1', 'u<1')
      .replaceAll('\\geq -1', '\\leq 1')
      .replaceAll('1+', '1-')
      .replace('x\\geq 0', 'x\\leq 0');
    const a = inspect(s, '').run({ custom: 'y=1' });
    expect(a.conflicts[0]!.checks[0]!.text).toContain('y = 1');
    expect(methods(a.fits)).toContain('split');
  });
  it('rejects stale locations and boundaries when changing the selected use', () => {
    const other = inspect(choicesSample.replace('x\\geq 0', 'x\\geq -1'));
    expect(requirementContext(other.index, example.row)).toBeUndefined();
    expect(typeof selectedCases(other.ctx, { ...initialRequirements, boundaries: [boundary(0)] }, zh)).toBe('string');
    expect(typeof reviewRequirements(example.v, other.ctx, initialRequirements, zh)).toBe('string');
  });
  it('recalculates citation positions for a shifted source', () => {
    const a = inspect('\uFEFF% note\r\n' + choicesSample.replaceAll('\n', '\r\n')).run(protect);
    expect(a.fits[0]!.plan.citation!.at.line).toBe(22);
    expect(a.fits[0]!.plan.source).toContain('\r\nFor $y = -1$');
  });
  it('includes requirements, counterexamples and the original comparison in the report', () => {
    const a = run({ custom: 'y=-1/2' });
    const report = requirementReport(a, zh);
    expect(report).toContain('本段原题设 · y ≥ -1');
    expect(report).toContain('y = -1/2 不满足试改条件 y ≥ 0');
    expect(report.endsWith(choicesReport(example.v, zh))).toBe(true);
  });
  it('uses the same mathematical criteria in both languages', () => {
    const a = inspect(choicesSample, choicesEarlier, en).run(protect);
    expect(methods(a.fits)).toEqual(['split']);
    expect(requirementReport(a, en)).toContain('The strict case uses Lemma 2.1');
    expect(a.fits[0]!.plan.source).toEqual(run(protect).fits[0]!.plan.source);
  });
});

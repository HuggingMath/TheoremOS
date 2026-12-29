import { describe, it, expect } from 'vitest';
import { comparison } from '../scripts/first-review/affine';
import { pairChoices } from '../scripts/first-review/stepPair';
import { conclusionSample, citationContext, preferredCitation, lemmaSample } from '../scripts/first-review/lemmaSource';
import {
  checkLemma,
  lemmaReport,
  lemmaRecord,
  applicationHeading,
  type LemmaSelection,
} from '../scripts/first-review/lemmaApplication';
import { actionLines, proofSections, shortestProof } from '../scripts/first-review/lemmaConclusions';
const zh = (s: string) => s,
  en = (_: string, s: string) => s;
function setup(source = conclusionSample, excerpt = '', mapping: Record<string, string> = { s: 't' }) {
  const choices = pairChoices(source);
  const ctx = citationContext(source, choices, choices[preferredCitation(source, choices)]!);
  const assumptions = [...ctx.parent, ...ctx.local].map(c => c.at.start);
  const input: LemmaSelection = { assumptions, excerpt, mapping, conclusion: 0 };
  return { ctx, input };
}
function run(v = setup(), index: number | null = 0) {
  const input = { ...v.input, conclusion: index ?? undefined };
  const r = checkLemma(v.ctx, input, zh),
    english = checkLemma(v.ctx, input, en);
  if (typeof r === 'string' || typeof english === 'string') throw Error(String(r));
  expect(lemmaRecord(r)).toEqual(lemmaRecord(english));
  return r;
}
function pair(statement: string, draft = '$t=0$\nBy Lemma 2, $t<=1$.') {
  return setup(draft, 'Lemma 2. ' + statement);
}
const top = 'If $s>=0$ and $s<=1$, then $0 <= s <= 1$.';
const right = conclusionSample.replaceAll('1+t', '1-t').replace('t\\geq -1', 't\\leq 1');
describe('selecting one conclusion without weakening the citation', () => {
  it('explains the lower bound with a positive denominator and leaves the upper bound open', () => {
    const r = run();
    expect(r.status).toBe('missing');
    expect(r.conditions.map(c => c.status)).toEqual(['met', 'missing']);
    expect(r.conditions[1]!.lines).toContain('t = 2');
    expect(r.focus!.local.groups).toEqual([[0]]);
    expect(r.focus!.source.groups).toEqual([[0]]);
    expect(r.focus!.line.lines).toEqual(['t ≥ -1  ⇒  1+t ≥ 0', '两边除以正数 2  ⇒  (1+t)/2 ≥ 0']);
    expect(r.link.status).toBe('valid');
  });
  it('requires just the upper bound for the second weight', () => {
    const r = run(setup(right), 1);
    expect(r.focus!.source.groups).toEqual([[1]]);
    expect(r.focus!.local.groups).toEqual([[0]]);
    expect(r.focus!.line.lines[0]).toContain('1-t ≥ 0');
    expect(r.conditions.map(c => c.status)).toEqual(['missing', 'met']);
  });
  it('tests the chosen result and the actual line independently', () => {
    const r = run(setup(), 1);
    expect([r.focus!.local.status, r.focus!.line.status, r.link.status]).toEqual(['false', 'valid', 'false']);
    expect(r.focus!.local.lines).toContain('t = 2');
    expect(r.link.lines).toContain('t = -2');
    expect(actionLines(r, 'derive', zh).join(' ')).toContain('(1+t)/2');
    expect(actionLines(r, 'derive', zh).join(' ')).not.toContain('(1-t)/2');
  });
  it('keeps every hypothesis if the author chooses to cite the whole statement', () => {
    const both = setup(conclusionSample.replace('If $t', 'If $t\\leq 1$ and $t'));
    expect(run(both, 0).status).toBe('ready');
    expect(run(both, 1).status).toBe('mismatch');
    expect(applicationHeading(run(both, 1), zh)).toContain('所选结论');
    expect(run(both, null).status).toBe('ready');
  });
  it.each(['$0 <= s <= 1$', '$0 \\le s \\le 1$', '$0 <= s ∧ s <= 1$', '$0 \\le s \\land s \\le 1$'])(
    'identifies results with one source span in %s',
    value => {
      const v = pair(top.replace('$0 <= s <= 1$', value));
      const a = run(v, 0),
        b = run(v, 1);
      expect(a.lemma.results[0]!.at.start).toBe(b.lemma.results[1]!.at.start);
      expect([a.status, b.status]).toEqual(['mismatch', 'ready']);
      expect(lemmaRecord(b).current.conclusion?.ordinal).toBe(2);
    },
  );
  it('permits the combined conclusion only when chosen', () => {
    const v = setup('$x>=0$\n$y>=0$\nBy Lemma 2, $x+y>=0$.', 'Lemma 2. If $u>=0$ and $v>=0$, then $u>=0 ∧ v>=0$.', {
      u: 'x',
      v: 'y',
    });
    expect([run(v, 0).status, run(v, 1).status, run(v, null).status]).toEqual(['mismatch', 'mismatch', 'ready']);
  });
  it('checks a third result even after identification of variables', () => {
    const r = run(
      setup('$t>=0$\nBy Lemma 2, $t=t$.', 'Lemma 2. If $u>=v$ and $v>=0$, then $u>=0$ and $v>=0$ and $u>=v$.', {
        u: 't',
        v: 't',
      }),
      2,
    );
    expect(r.focus!.source.groups).toEqual([[0]]);
    expect(r.focus!.local.groups).toEqual([[]]);
    expect(r.focus!.line.groups).toEqual([[]]);
    expect(r.status).toBe('ready');
  });
  it('finds a shorter proof than greedy deletion in source order', () => {
    const result = shortestProof(
      ['x+y<=3', 'y>=1', 'x<=2'].map(x => comparison(x)!),
      comparison('x<=2')!,
      zh,
    );
    expect(result.groups).toEqual([[2]]);
  });
  it('lists all ties including duplicates by position', () => {
    const r = run(pair('If $s<=0$ and $s<=1$, then $s<=1$ and $s<=2$.', '$t<=0$\n$t<=0$\n$t<=1$\nBy Lemma 2, $t<=1$.'));
    expect(r.focus!.source.groups).toEqual([[0], [1]]);
    expect(r.focus!.local.groups).toEqual([[0], [1], [2]]);
    expect(proofSections(r, zh)[0]!.lines[2]).toContain('方案 3');
    expect(lemmaRecord(r).current.conclusion?.local.groups).toEqual([[1], [2], [3]]);
  });
  it('enumerates all four shortest pairs and respects strict bounds', () => {
    const r = shortestProof(
      ['x<=1', 'x<1', 'y<=2', 'y<2'].map(s => comparison(s)!),
      comparison('x+y<=3')!,
      zh,
    );
    expect(r.groups).toEqual([
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
    ]);
    const open = shortestProof(
      ['x<=1', 'x<1', 'y<=2', 'y<2'].map(s => comparison(s)!),
      comparison('x+y<3')!,
      zh,
    );
    expect(open.groups).toEqual([
      [0, 3],
      [1, 2],
      [1, 3],
    ]);
  });
  it('returns no groups for conflicting assumptions even if one subset would imply the line', () => {
    const r = run(pair(top, '$t=0$\n$t>1$\nBy Lemma 2, $t<=1$.'), 1);
    expect(r.status).toBe('empty');
    expect(r.focus!.local.groups).toEqual([]);
    expect(r.focus!.line.status).toBe('empty');
    expect(actionLines(r, 'derive', zh).join(' ')).toContain('请先核实');
  });
  it('preserves an inconsistent source and allows an independent local proof', () => {
    const r = run(pair(top.replace('s>=0', 's>1')), 1);
    expect(r.status).toBe('sourceEmpty');
    expect(r.focus!.source.groups).toEqual([]);
    expect(r.focus!.line.status).toBe('valid');
  });
  it('flags a false sibling even when the selected result is true', () => {
    const r = run(pair('If $s>=0$ and $s<=1$, then $s>0$ and $s<=1$.'), 1);
    expect(r.status).toBe('sourceFalse');
    expect(r.focus!.source.status).toBe('valid');
    expect(actionLines(r, 'keep', zh).join(' ')).toContain('整条引理');
  });
  it('does not use a stronger strict condition from a weaker bound', () => {
    const r = run(pair('If $s<1$, then $s<1$ and $s<=1$.', '$t<=1$\nBy Lemma 2, $t<=1$.'));
    expect([r.status, r.focus!.local.status, r.focus!.line.status]).toEqual(['missing', 'false', 'valid']);
  });
  it('displays a counterexample when the local proof really fails', () => {
    const v = setup();
    v.input.assumptions = [];
    const r = run(v);
    expect(r.focus!.line.groups).toEqual([]);
    expect(actionLines(r, 'derive', en).join(' ')).not.toContain('Draft derivation');
  });
  it('records intention with pending requirements without changing the verdict', () => {
    const r = run();
    for (const a of ['keep', 'supply', 'derive'] as const) {
      const j = lemmaRecord(r, undefined, 'yes', a);
      expect(j.current.conclusion?.action).toBe(a);
      expect(j.current.status).toBe('missing');
    }
    expect(actionLines(r, 'keep', zh).join(' ')).toContain('t ≤ 1');
    expect(actionLines(r, 'supply', zh).join(' ')).toContain('补证');
    expect(lemmaRecord(r).current.conclusion?.action).toBeNull();
  });
  it('keeps separate current and previous plans while excluding manuscript content from feedback', () => {
    const a = run(),
      b = run(setup(), 1);
    const j = lemmaRecord(b, a, 'partly', 'supply', 'derive');
    expect(j.version).toBe('theoremos.lemma.2');
    expect(j.current.conclusion?.ordinal).toBe(2);
    expect(j.previous?.conclusion?.action).toBe('derive');
    expect(JSON.stringify(j)).not.toMatch(/lem:weights|Transport|1\+s|t ≥|point|quote|→|\\ref|L6:5/);
    const report = lemmaReport(b, a, zh, 'supply', 'derive');
    expect(report).toContain('所选结论 1');
    expect(report).toContain('所选结论 2');
    expect(report).toContain('改写为直接推导');
    expect(report).toContain('补充依据');
  });
  it('rejects an invalid index before substitution', () => {
    const { ctx, input } = setup();
    for (const conclusion of [-1, 2, 0.5, NaN, Infinity])
      expect(checkLemma(ctx, { ...input, conclusion }, zh)).toContain('重新选择');
  });
  it('retains version one until either check singles out a conclusion', () => {
    const old = run(setup(lemmaSample, '', { u: 'x', v: 'y' }), null);
    expect(lemmaRecord(old).version).toBe('theoremos.lemma.1');
    expect(lemmaReport(old, undefined, zh)).not.toContain('所选结论');
    const all = run(setup(), null);
    expect(lemmaRecord(all).version).toBe('theoremos.lemma.1');
    expect(lemmaRecord(all, run()).version).toBe('theoremos.lemma.2');
  });
});

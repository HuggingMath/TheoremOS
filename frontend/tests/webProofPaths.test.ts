import { describe, it, expect } from 'vitest';
import { pairChoices } from '../scripts/first-review/stepPair';
import {
  pathSample,
  lemmaSample,
  conclusionSample,
  preferredCitation,
  citationContext,
} from '../scripts/first-review/lemmaSource';
import { checkLemma, lemmaReport, lemmaRecord, type LemmaSelection } from '../scripts/first-review/lemmaApplication';
import { actionLines } from '../scripts/first-review/lemmaConclusions';
import { pathChange, pathRecord, setPreference, type PathChoice } from '../scripts/first-review/proofPaths';
import { decide, comparison } from '../scripts/first-review/affine';
const zh = (s: string) => s,
  en = (_: string, s: string) => s;
function setup(source = pathSample, excerpt = '', mapping: Record<string, string> = { s: 't' }) {
  const choices = pairChoices(source);
  const ctx = citationContext(source, choices, choices[preferredCitation(source, choices)]!);
  const assumptions = [...ctx.parent, ...ctx.local].map(c => c.at.start);
  const input: LemmaSelection = { assumptions, mapping, excerpt, conclusion: 0, path: {} };
  return { ctx, input, at: (...ids: number[]) => ids.map(i => assumptions[i]!) };
}
function run(v = setup(), path: PathChoice = {}) {
  const input = { ...v.input, path };
  const r = checkLemma(v.ctx, input, zh),
    english = checkLemma(v.ctx, input, en);
  if (typeof r === 'string' || typeof english === 'string' || !r.path || !english.path) throw Error(String(r));
  expect(lemmaRecord(r)).toEqual(lemmaRecord(english));
  return { ...r, path: r.path };
}
function external(terms: string[], target = 't<=1') {
  return setup(
    [...terms.map(s => '$' + s + '$'), 'By Lemma 5, $' + target + '$.'].join('\n'),
    'Lemma 5. If $s<=0$, then $s<=1$ and $s<=2$.',
  );
}
describe('proof path choices', () => {
  it('lists every shortest group with positions in the selected draft', () => {
    const r = run();
    expect(r.status).toBe('ready');
    expect(pathRecord(r.path)).toEqual({
      status: 'valid',
      manual: false,
      prefer: [],
      avoid: [],
      groups: [[1], [2]],
      chosen: 1,
      relations: ['current', 'stronger'],
    });
    expect(r.path.options[1]!.comparison!.lines.join(' ')).toContain('t = -1/2');
  });
  it('uses the exact selected option for the derivation and the draft rewrite', () => {
    const v = setup(),
      r = run(v, { use: v.at(1) });
    expect(r.path.options[0]!.comparison?.relation).toBe('weaker');
    expect(r.path.derivation).toEqual(['方案 2 · L5:16 t ≤ -1', 't ≤ -1  ⇒  t ≤ 1']);
    expect(actionLines(r, 'derive', zh).slice(1)).toEqual(r.path.derivation);
    expect(lemmaReport(r, undefined, zh, 'derive')).not.toContain('方案 1 的推导');
  });
  it('respects soft priorities and resolves tied scores in source order', () => {
    const v = setup();
    expect(run(v, { prefer: v.at(1) }).path.index).toBe(1);
    expect(run(v, { prefer: v.at(1, 0) }).path.index).toBe(0);
    expect(run(v, { prefer: v.at(2) }).path.summary.join(' ')).toContain('本方案未用的优先条件');
  });
  it('allows a manual override of a preference and keeps the preference visible', () => {
    const v = setup(),
      r = run(v, { prefer: v.at(1), use: v.at(0) });
    expect(r.path.manual).toBe(true);
    expect(r.path.index).toBe(0);
    expect(r.path.prefer).toEqual([1]);
  });
  it('searches for a longer proof when every one-term path is avoided', () => {
    const v = setup(),
      r = run(v, { avoid: v.at(0, 1) });
    expect(r.path.options.map(o => o.group)).toEqual([[2, 3]]);
    expect(r.path.derivation.join(' ')).toContain('−y ≤ -1');
    expect(r.status).toBe('ready');
    expect(r.conditions[0]!.used[0]!.at.start).toBe(v.at(0)[0]);
    expect(actionLines(r, 'derive', zh).join(' ')).not.toMatch(/L5:|t ≤ 0/);
  });
  it('returns a witness and blocks the direct rewrite when too much is excluded', () => {
    const v = setup(),
      r = run(v, { avoid: v.at(0, 1, 2) });
    expect([r.status, r.local.status, r.path.status]).toEqual(['ready', 'valid', 'false']);
    expect(r.path.derivation).toContain('t = 2, y = 2');
    expect(pathRecord(r.path).chosen).toBeNull();
    expect(actionLines(r, 'derive', zh).join('')).not.toContain('改写参考');
  });
  it('retains a citation gap after an independent proof', () => {
    const r = run(setup(conclusionSample));
    expect([r.status, r.path.status]).toEqual(['missing', 'valid']);
    expect(actionLines(r, 'keep', zh).join(' ')).toContain('t ≤ 1');
  });
  it('blocks conflicts before applying exclusions', () => {
    const v = external(['t<=0', 't>1']);
    const r = run(v, { avoid: v.at(1) });
    expect(r.path.status).toBe('empty');
    expect(r.path.options).toHaveLength(0);
    expect(r.status).toBe('empty');
  });
  it('distinguishes two source occurrences of the same formula', () => {
    const v = external(['t<=0', 't<=0']);
    const r = run(v, { use: v.at(1) });
    expect(r.path.options[0]!.comparison?.relation).toBe('equivalent');
    expect(r.path.derivation[0]).toContain('L2:2');
  });
  it('recognizes equivalent scaled inequalities', () => {
    const r = run(external(['t<=0', '2t<=0']));
    expect(r.path.options[1]!.comparison?.relation).toBe('equivalent');
  });
  it('distinguishes strict and closed bounds by the endpoint', () => {
    const r = run(external(['t<0', 't<=0']));
    const c = r.path.options[1]!.comparison!;
    expect(c.relation).toBe('weaker');
    expect(c.lines.join(' ')).toContain('t = 0');
  });
  it('checks both directions for two incomparable groups with the same goal', () => {
    const v = external(['x<=0', 'y<=0', 'x+y<=1', 'x+y>=0'], 'x+y<=1');
    const r = run(v, { avoid: v.at(2) });
    expect(r.path.options[0]!.group).toEqual([0, 1]);
    const w = external(['x<=-1', 'x+y<=0', 'x-y<=0'], 'x<=0');
    const a = run(w),
      b = run(w, { avoid: w.at(0) });
    const change = pathChange(a, b, zh)!;
    expect(change.title).toContain('互不蕴含');
    expect(change.lines.filter(s => s.includes('⇏'))).toHaveLength(2);
  });
  it('recognizes a weaker single bound implied by a sum and a difference', () => {
    const w = external(['x<=0', 'x+y<=0', 'x-y<=0'], 'x<=0');
    const a = run(w),
      b = run(w, { avoid: w.at(0) });
    expect(pathChange(a, b, zh)!.title).toContain('弱于');
  });
  it('compares all members of tied two-condition proofs and scores multiple priorities', () => {
    const v = external(['x<=0', 'x<=-1', 'y<=0', 'y<=-1'], 'x+y<=1');
    const r = run(v, { prefer: v.at(1, 2) });
    expect(r.path.options.map(x => x.group)).toEqual([
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
    ]);
    expect(pathRecord(r.path).relations).toEqual(['weaker', 'incomparable', 'current', 'stronger']);
    expect(r.path.index).toBe(2);
    expect(r.path.derivation[0]).toContain('L2:2');
  });
  it('allows an empty proof for a tautology even when all terms are avoided', () => {
    const v = external(['t<=0'], 't=t');
    const r = run(v, { avoid: v.at(0) });
    expect(r.path.options[0]!.group).toEqual([]);
    expect(r.path.derivation[0]).toContain('无需前提');
  });
  it('supports single-result and combined citations', () => {
    const v = setup(lemmaSample, '', { u: 'x', v: 'y' });
    delete v.input.conclusion;
    const a = run(v),
      w = setup();
    delete w.input.conclusion;
    const b = run(w);
    expect(a.path.status).toBe('valid');
    expect(b.path.status).toBe('valid');
    expect(a.focus).toBeUndefined();
    expect(actionLines(a, 'derive', zh)).toContain(a.path.derivation[0]);
  });
  it('targets the actual line when a different result was selected', () => {
    const v = setup();
    v.input.conclusion = 1;
    const r = run(v, { use: v.at(1) });
    expect(r.status).toBe('mismatch');
    expect(r.focus!.local.goal.text).toBe('t ≤ 2');
    expect(r.path.goal.text).toBe('t ≤ 1');
    expect(r.path.derivation.at(-1)).toContain('t ≤ 1');
  });
  it('rejects stale, repeated and overlapping preferences', () => {
    const { ctx, input, at } = setup();
    for (const path of [{ avoid: [-1] }, { prefer: at(0, 0) }, { prefer: at(0), avoid: at(0) }])
      expect(checkLemma(ctx, { ...input, path }, zh)).toContain('偏好');
  });
  it('rejects a choice that is excluded, not sufficient or longer than the current shortest paths', () => {
    const { ctx, input, at } = setup();
    for (const path of [
      { use: at(0), avoid: at(0) },
      { use: at(3) },
      { use: at(2, 3) },
      { use: [] },
      { use: at(1, 1) },
    ])
      expect(checkLemma(ctx, { ...input, path }, zh)).toContain('方案');
  });
  it('clears a manual selection when preference changes', () => {
    const v = setup(),
      at = v.at(1)[0]!;
    const w = setPreference({ prefer: [at], use: [at] }, at, 'avoid');
    expect(w).toEqual({ prefer: [], avoid: [at] });
    expect(setPreference(w, at, 'normal')).toEqual({ prefer: [], avoid: [] });
  });
  it('records old and new positions, manual choice and action but no manuscript text', () => {
    const v = setup(),
      a = run(v),
      b = run(v, { use: v.at(1) });
    const j = lemmaRecord(b, a, 'yes', 'derive', 'keep');
    expect(j.version).toBe('theoremos.lemma.3');
    expect(j.current.path?.chosen).toBe(2);
    expect(j.previous?.path?.chosen).toBe(1);
    expect(j.previous?.action).toBe('keep');
    expect(JSON.stringify(j)).not.toMatch(/lem:upper|t ≤|t\+y|point|quote|\\ref|L5:16|-1\/2/);
    expect(lemmaReport(b, a, zh, 'derive', 'keep')).toContain('本次的条件强于上次');
  });
  it('keeps old report schemas when paths are not enabled', () => {
    const v = setup();
    delete v.input.path;
    const r = checkLemma(v.ctx, v.input, zh);
    if (typeof r === 'string') throw Error(r);
    expect(lemmaRecord(r).version).toBe('theoremos.lemma.2');
    expect(lemmaReport(r, undefined, zh)).not.toContain('本行的证明路径');
  });
  it('matches an independent mask enumeration for all exclusions in the sample', () => {
    const v = setup();
    const r = run(v);
    const indices = [0, 1, 2, 3];
    const groups = Array.from({ length: 16 }, (_, mask) => indices.filter(i => mask & (1 << i)));
    for (const avoid of groups) {
      const check = run(v, { avoid: v.at(...avoid) });
      const proofs = groups.filter(
        g =>
          !g.some(i => avoid.includes(i)) &&
          decide(
            g.map(i => r.given[i]!),
            [comparison('t<=1')!],
          ).status === 'valid',
      );
      const size = Math.min(...proofs.map(g => g.length));
      expect(check.path.options.map(x => x.group)).toEqual(proofs.filter(g => g.length === size));
    }
  });
});

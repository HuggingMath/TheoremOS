import { describe, it, expect } from 'vitest';
import { pairChoices } from '../scripts/first-review/stepPair';
import {
  lemmaSample,
  endpointLemmaSample,
  citationContext,
  preferredCitation,
  readLemma,
  lemmaCatalog,
} from '../scripts/first-review/lemmaSource';
import { checkLemma, lemmaRecord, lemmaReport, type LemmaSelection } from '../scripts/first-review/lemmaApplication';
import { locationText, readManuscript } from '../scripts/first-review/texProof';
import { gapExample } from '../scripts/first-review/gapExamples';

const zh = (s: string) => s,
  en = (_: string, s: string) => s;
const external = '$x+y \\le 5$\n$y \\ge 2$\n由引理 3.2 可得 $x \\le 3$。';
const strict = 'Lemma 3.2. If $u+v \\le 5$ and $v>2$, then $u \\le 3$.';
const mapping = { u: 'x', v: 'y' };
function context(source: string, index?: number) {
  const choices = pairChoices(source);
  const goal = choices[index ?? preferredCitation(source, choices)] ?? choices.at(-1)!;
  return citationContext(source, choices, goal);
}
function setup(source = lemmaSample, excerpt = '', renaming: Record<string, string> = mapping) {
  const ctx = context(source);
  const assumptions = [...ctx.parent, ...ctx.local].map(c => c.at.start);
  const input: LemmaSelection = { assumptions, excerpt, mapping: renaming };
  return { ctx, input };
}
function run({ ctx, input }: ReturnType<typeof setup>) {
  const r = checkLemma(ctx, input, zh),
    english = checkLemma(ctx, input, en);
  if (typeof r === 'string' || typeof english === 'string') throw Error(String(r));
  expect(lemmaRecord(english)).toEqual(lemmaRecord(r));
  return r;
}
describe('cited lemma applications', () => {
  it('locates an earlier label and imports just the parent statement hypotheses', () => {
    const { ctx, input } = setup();
    expect(ctx.goal.at.line).toBe(8);
    expect(ctx.refs[0]!.key).toBe('lem:bound');
    expect(ctx.parent.map(s => locationText(s.at))).toEqual(['L5:5', 'L5:18', 'L5:32']);
    expect(ctx.local).toHaveLength(0);
    const r = run({ ctx, input });
    expect(r.status).toBe('ready');
    expect(r.conditions.map(c => c.status)).toEqual(['met', 'met']);
    expect(r.conditions[1]!.used.map(c => c.text)).toEqual(['y \\ge z', 'z \\ge 2']);
    expect(lemmaReport(r, undefined, zh)).toContain('两式相同。');
  });
  it('distinguishes the strict endpoint in the second built-in example', () => {
    const r = run(setup(endpointLemmaSample));
    expect(r.lemma.match).toBe('number');
    expect(r.status).toBe('missing');
    expect(r.conditions[1]!.lines.join(' ')).toContain('2 > 2');
    expect(r.local.status).toBe('valid');
  });
  it('checks each hypothesis against local premises only', () => {
    const v = setup();
    v.input.assumptions.pop();
    const r = run(v);
    expect(r.status).toBe('missing');
    expect(r.conditions.map(c => c.status)).toEqual(['met', 'missing']);
    expect(r.conditions[1]!.lines.join('\n')).toContain('3/2 ≥ 2');
    expect(r.local.status).toBe('false');
  });
  it('checks an explicit printed number from a pasted statement and preserves the endpoint', () => {
    const r = run(setup(external, strict));
    expect(r.goal.at.line).toBe(3);
    expect(r.lemma.match).toBe('number');
    expect(r.lemma.external).toBe(true);
    expect([r.source.status, r.local.status, r.link.status, r.status]).toEqual(['valid', 'valid', 'valid', 'missing']);
    expect(r.conditions[1]!.lines.join(' ')).toContain('2 > 2');
  });
  it('reads a printed one-line statement in the draft without treating its formulas as assumptions', () => {
    const r = run(setup(strict + '\n' + external));
    expect(r.selected.map(c => c.at.line)).toEqual([2, 3]);
    expect(r.lemma.match).toBe('number');
    expect(r.lemma.external).toBe(false);
    expect(r.status).toBe('missing');
  });
  it('does not infer the printed number from environment order', () => {
    const s = lemmaSample.replace('Lemma~\\ref{lem:bound}', '引理 3.2');
    expect(run(setup(s)).status).toBe('ready');
    expect(lemmaCatalog(context(s.replace('[Lemma 3.2]', '')), '').issue?.[0]).toContain('未找到');
  });
  it('preserves Unicode offsets, CRLF, masked comments and dotted keys', () => {
    const s = ('\ufeff% 🖋 \\label{lem:bound}\n' + lemmaSample)
      .replaceAll('\n', '\r\n')
      .replaceAll('lem:bound', 'lem:bound.part');
    const r = run(setup(s));
    expect(locationText(r.goal.at)).toBe('L9:33');
    expect(s.slice(r.ref!.at.start, r.ref!.at.end)).toBe('\\ref{lem:bound.part}');
    expect(r.lemma.quote).toBe(s.slice(r.lemma.at.start, r.lemma.at.end));
  });
  it('blocks ambiguous identifiers and multiple citations', () => {
    for (const s of [
      lemmaSample.replace('\\begin{theorem}', '\\begin{theorem}\\label{lem:bound}'),
      lemmaSample.replace('By Lemma', 'By \\ref{other} and Lemma'),
    ])
      expect(lemmaCatalog(context(s), '').issue).toBeDefined();
    expect(lemmaCatalog(context(external), strict + '\n' + strict).issue?.[0]).toContain('重复');
    expect(lemmaCatalog(context(external), strict.replace('3.2', '3.20')).issue?.[0]).toContain('未找到');
  });
  it('prevents self-reference and references to later statements', () => {
    const later = external + '\n' + strict;
    expect(lemmaCatalog(context(later), '').issue?.[0]).toContain('后文');
    const self = lemmaSample
      .replace('\\begin{theorem}', '\\begin{theorem}\\label{self}')
      .replace('\\ref{lem:bound}', '\\ref{self}');
    expect(lemmaCatalog(context(self), '').issue?.[0]).toContain('当前命题');
  });
  it('substitutes symbols simultaneously, including swaps and identification', () => {
    const r = run(setup(external, strict.replaceAll('u', 'y').replaceAll('v', 'x'), { x: 'y', y: 'x' }));
    expect(r.conditions[0]!.term.text).toBe('x+y ≤ 5');
    const same = run(setup('$x=2$\nBy Lemma 3.2, $x<=3$.', strict.replace('>2', '>=2'), { u: 'x', v: 'x' }));
    expect(same.status).toBe('ready');
  });
  it('checks the cited conclusion even when the target is locally true', () => {
    const r = run(
      setup(lemmaSample.replace('By Lemma~\\ref{lem:bound}, $x \\le 3$', 'By Lemma~\\ref{lem:bound}, $y \\ge 2$')),
    );
    expect([r.local.status, r.link.status, r.status]).toEqual(['valid', 'false', 'mismatch']);
    expect(r.conditions.every(c => c.status === 'met')).toBe(true);
  });
  it('does not promote a false original lemma after a special substitution', () => {
    const r = run(setup('$x=2$\nBy Lemma 3.2, $x<=2$.', 'Lemma 3.2. If $u<=3$, then $u<=2$.', { u: 'x' }));
    expect([r.source.status, r.local.status, r.status]).toEqual(['false', 'valid', 'sourceFalse']);
  });
  it('separates inconsistent lemma hypotheses, local conflicts and incompatibility', () => {
    const one = { u: 'x' };
    const v = 'Lemma 3.2. If $u>2$, then $u>1$.';
    const a = run(setup('$x=2$\nBy Lemma 3.2, $x>1$.', v, one));
    expect(a.conditions[0]!.status).toBe('conflict');
    expect(a.status).toBe('conflict');
    expect(run(setup('$x>2$\n$x=2$\nBy Lemma 3.2, $x>1$.', v, one)).status).toBe('empty');
    expect(run(setup('$x=2$\nBy Lemma 3.2, $x>1$.', v.replace('then', 'and $u<=2$, then'), one)).status).toBe(
      'sourceEmpty',
    );
  });
  it('checks joint feasibility when every single condition is feasible', () => {
    const r = run(setup('$x+y=1$\nBy Lemma 3.2, $x+y>=2$.', 'Lemma 3.2. If $u>=1$ and $v>=1$, then $u+v>=2$.'));
    expect(r.conditions.map(c => c.status)).toEqual(['missing', 'missing']);
    expect(r.status).toBe('conflict');
  });
  it('allows a weaker target and rational substitutions in the statement', () => {
    const r = run(setup('$x<=3$\nBy Lemma 3.2, $x<=4$.', 'Lemma 3.2. If $u<=3$, then $\\frac{u}{2}<=2$.', { u: 'x' }));
    expect(r.status).toBe('ready');
  });
  it('does not use unselected proof steps or a later premise', () => {
    const s = lemmaSample.replace('By Lemma', '$x=1$. By Lemma');
    const v = setup(s);
    v.input.assumptions = v.ctx.parent.map(c => c.at.start).slice(0, 2);
    expect(run(v).status).toBe('missing');
    v.input.assumptions.push(s.lastIndexOf('2x'));
    expect(checkLemma(v.ctx, v.input, zh)).toContain('不符');
  });
  it('requires a manual choice when there is no citation anchor', () => {
    const v = setup(external.replace('由引理 3.2 可得 ', ''), strict);
    expect(checkLemma(v.ctx, v.input, zh)).toContain('请选择');
    v.input.manual = 0;
    expect(run(v).lemma.match).toBe('manual');
  });
  it('rejects unparsed restrictions, nonlinear terms and unsupported contexts', () => {
    for (const statement of [
      strict.replace('If', 'For positive integers, if'),
      strict.replace('u+v', 'u*v'),
      strict.replace('then', 'or'),
      strict.replace('If', '\\input{other} If'),
      strict.replace('v>2', 'v\\in\\mathbb{Z}'),
    ])
      expect(Array.isArray(readLemma(context(external), statement))).toBe(true);
  });
  it('keeps formulas and explicit mappings out of the feedback record', () => {
    const a = run(setup()),
      b = run(setup(lemmaSample, '', { u: 'y', v: 'x' }));
    const record = lemmaRecord(a, b, 'partly');
    expect(record.mappingChanged).toBe(true);
    expect(record.previous?.link).toBe('false');
    expect(JSON.stringify(record)).not.toMatch(/lem:bound|u\+v|x\+y|point|quote|→|\\ref/);
    expect(lemmaReport(a, b, en)).toContain('Previous check');
    expect(lemmaRecord(b).feedback).toBeNull();
  });
  it('bounds selection size and rejects missing or malformed variable names', () => {
    const v = setup();
    for (const m of [{ u: 'x', v: 'xy' }, { u: 'x' }, { u: 'x', v: 'y', w: 'z' }])
      expect(typeof checkLemma(v.ctx, { ...v.input, mapping: m as Record<string, string> }, zh)).toBe('string');
    const large = setup('$x>0$\n'.repeat(7) + external, strict);
    expect(checkLemma(large.ctx, large.input, zh)).toContain('八条');
    const wide = setup(lemmaSample, '', { u: 'x', v: 't' });
    expect(checkLemma(wide.ctx, wide.input, zh)).toContain('三个');
  });
  it('keeps the legacy paired proof reader available', () => {
    const doc = readManuscript(gapExample);
    expect(doc.passages.filter(p => p.reading)).toHaveLength(5);
  });
});

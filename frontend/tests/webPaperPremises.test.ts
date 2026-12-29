import { describe, expect, it } from 'vitest';
import {
  analyze,
  reviewManuscript as review,
  initialDecision,
  revised,
  recheck,
  report,
  premiseSample,
  roleSample,
  variant,
} from '../scripts/first-review/paperAnalysis';
import { orderSample } from '../scripts/first-review/paperMesh';
import { groupedDefinitions, markable, remapResponses, type Mark } from '../scripts/first-review/paperMarks';
import { triage } from '../scripts/first-review/paperTriage';
import { type Analysis } from '../scripts/first-review/paperTex';

const math = (s: string, marks: Mark[] = [], confirm = true) => review('identity', s, confirm, marks);
const last = (s: string) => math(s).findings.at(-1)!;
const group = (s: string): Mark[] => groupedDefinitions(markable(s), s)[0]!.map(at => ({ at, role: 'definition' }));
const text = (a: Analysis) => a.findings.map(f => f.premises?.map(p => p.message[1]).join(' '));
const en = (_: string, t: string) => t;
const changed = premiseSample.replace('=4y', '=3y');

describe('premises of an algebraic witness', () => {
  it('keeps the initial numerical discrepancy out of the priority list for both versions', () => {
    for (const source of [premiseSample, changed]) {
      expect(triage(analyze('identity', source, true).findings).alerts).toHaveLength(3);
      for (const confirm of [true, false]) {
        const a = math(source, [], confirm);
        expect(triage(a.findings).alerts).toEqual([]);
        const f = a.findings.at(-1)!;
        expect(f.status).toBe('gap');
        expect(f.point).toEqual({ a: '2', b: '3', y: '4' });
        expect(text(a).at(-1)).toContain('x = -2');
        expect(text(a).at(-1)).toContain('x = 7');
        expect(f.premises?.filter(p => p.source).map(p => p.source!.text)).toEqual(['a=x+y', 'b=x-y']);
        expect(report('identity', source, a, {}, en, confirm)).not.toContain(' · Counterexample');
      }
    }
  });
  it('uses exact arithmetic for a different symbol and a rational coordinate', () => {
    const s = '0<v<1\np=u+v\nq=u-v\n(q-p)^2=4v^2';
    const a = math(s);
    // At the midpoint the two sides coincide. The witness search then tries v = 1/4.
    expect(a.findings.at(-1)!.point).toEqual({ p: '2', q: '3', v: '1/4' });
    expect(text(a).at(-1)).toContain('u = 7/4');
    expect(text(a).at(-1)).toContain('u = 13/4');
  });
  it('requires both definitions before deciding and handles individual marks', () => {
    for (const s of [premiseSample, changed]) {
      const marks = group(s);
      expect(math(s, marks.slice(0, 1)).findings.at(-1)?.status).toBe('gap');
      expect(math(s, marks.slice(1)).findings.at(-1)?.status).toBe('gap');
      const after = math(s, marks).findings[0]!;
      expect(after.status).toBe(s === changed ? 'counterexample' : 'supported');
      if (s === changed) {
        expect(after.reason[1]).toContain('36 ≠ 27');
        expect(math(s, marks, false).findings[0]?.status).toBe('gap');
      }
    }
  });
  it('checks linked inequalities and only earlier premises in the same proof', () => {
    expect(last('x>y\nx=y').status).toBe('gap');
    expect(last('x<y\nx=y').status).toBe('counterexample');
    expect(last('0<x<1\nx^2=x').premises?.at(-1)?.state).toBe('checked');
    expect(last('x\\in\\mathbb{N}\nx^2=x').status).toBe('gap');
    expect(last('$x>y$ \\end{proof} $x=y$').status).toBe('counterexample');
    expect(math('x=y\nx>y').findings[0]?.status).toBe('counterexample');
    expect(last('x=y\nx^2=y^2').status).toBe('gap');
    expect(last('x=y\nx^2=y^2').premises?.at(-1)?.state).toBe('conflict');
    const source = 'x=y\nx^2=y^2';
    expect(math(source, [{ role: 'check', at: markable(source)[0]! }]).findings.at(-1)!.status).toBe('counterexample');
  });
  it('checks an earlier relation even if neither side is a new name', () => {
    for (const s of ['x+y=1\n(x+y)^2=1', 'x^2=y^2\nx^4=y^4']) {
      const result = math(s);
      expect(triage(result.findings).alerts).toEqual([]);
      expect(result.findings.at(-1)?.premises?.at(-1)?.state).toBe('conflict');
      const checked = math(s, [{ role: 'check', at: markable(s)[0]! }]);
      expect(triage(checked.findings).alerts).toEqual([0, 1]);
    }
    expect(last('z^2=1\nx^2=y^2').status).toBe('counterexample');
  });
  it('withholds differences for undefined or unresolved denominators', () => {
    const fraction = (d: string) => '\\frac{x}{' + d + '}=\\frac{x+1}{' + d + '}';
    for (const d of ['x-2', '0', 'z', '\\sqrt{x-3}+\\sqrt{1}', '\\sqrt{0}+\\sqrt{x-2}'])
      expect(last(fraction(d)).status, d).toBe('gap');
    for (const d of ['x+1', '-3', '\\sqrt{0}+\\sqrt{x}']) expect(last(fraction(d)).status, d).toBe('counterexample');
    expect(last(fraction('x-2')).premises?.[0]?.state).toBe('conflict');
    expect(last(fraction('\\sqrt{x-3}+\\sqrt{1}')).premises?.[0]?.state).toBe('conflict');
  });
  it('ties checks and decisions to source positions through an edited TeX passage', () => {
    const s = '\ufeff% 🖋\r\n' + roleSample.replaceAll('\n', '\r\n');
    const a = math(s, group(s));
    const row = a.findings[2]!;
    expect(row.premises?.filter(p => p.state === 'checked')).toHaveLength(2);
    const responses = {
      2: { choice: 'revise' as const, note: 'verify', replacement: row.at.text.replace('=3', '=4') },
    };
    const next = revised(s, a, responses)!;
    const b = recheck('identity', next, a, responses, true);
    expect(b.findings.at(-1)?.status).toBe('supported');
    for (const [analysis, source] of [
      [a, s],
      [b, next],
    ] as const)
      for (const f of analysis.findings)
        for (const p of f.premises!)
          if (p.source) expect(source.slice(p.source.start, p.source.end)).toBe(p.source.text);
    expect(report('identity', s, a, responses, en, true)).toContain('Premises for this step');
  });
});

describe('numerical-analysis assumptions in a manuscript', () => {
  const both = variant('mesh');
  it('distinguishes unknown, fixed and common-mesh quantifiers on the very same formula', () => {
    const unknown = review('mesh', both),
      fixed = review('mesh', both, false, [], 'fixed'),
      uniform = review('mesh', both, false, [], 'uniform');
    expect(unknown.findings[2]?.status).toBe('gap');
    expect(fixed.findings[2]?.reason[1]).toContain('1/48');
    expect(uniform.findings[2]).toMatchObject({ status: 'supported', lemma: 'uniform_iff' });
    expect(text(uniform)[2]).toContain('One mesh');
    expect(uniform.findings[2]?.premises?.some(p => p.source?.formula === 'M>0')).toBe(true);
    expect(report('mesh', both, uniform, {}, en)).toContain('Guarantee · One mesh');
    const response = { 2: { ...initialDecision(fixed.findings[2]!), choice: 'revise' as const, note: 'revisit' } };
    const reset = remapResponses(fixed, uniform, response)!;
    expect(reset[2]).toMatchObject({ note: 'revisit', choice: undefined, replacement: uniform.findings[2]!.at.text });
    expect(remapResponses(uniform, fixed, reset)?.[2]?.replacement).toBe(fixed.findings[2]!.replacement);
    const custom = { 2: { ...response[2], replacement: 'custom edit' } };
    expect(remapResponses(fixed, uniform, custom)?.[2]).toMatchObject({
      choice: undefined,
      replacement: 'custom edit',
    });
    const corrected = recheck('mesh', revised(both, fixed, response)!, fixed, response, false);
    expect(corrected.findings[2]).toMatchObject({ status: 'supported', direction: 'fixed' });
  });
  it('explains an upstream missing condition even on a later conclusion', () => {
    for (const scope of ['fixed', 'uniform', 'unknown'] as const) {
      const result = review('mesh', both.replace('$M>0$,', ''), false, [], scope);
      expect(result.findings[2]?.status).toBe('gap');
      expect(result.findings[2]?.missing).toContain('M>0');
      expect(result.findings[2]?.blockedBy?.[0]).toEqual(result.findings[1]?.at);
      expect(result.findings.at(-1)?.status).toBe('supported');
    }
  });
  it('classifies each slot in all six permutations and rechecks both downstream steps', () => {
    for (const order of ['N,0,1', '0,1,N', 'N,1,0', '0,N,1', '1,N,0', '1,0,N']) {
      const source = orderSample.replace('q,0,1,N', 'q,' + order);
      const original = review('mesh', source, false, [], 'fixed');
      const row = original.findings[3]!;
      const slots = row.premises?.slice(0, 4).map(p => p.state);
      expect(slots).toEqual(
        ['q', ...order.split(',')].map((v, i) => (v === ['q', 'N', '0', '1'][i] ? 'checked' : 'conflict')),
      );
      if (order === 'N,0,1') {
        expect(row.status).toBe('supported');
        continue;
      }
      expect(original.findings.at(-1)?.blockedBy).toContainEqual(row.at);
      const decisions = { 3: { ...initialDecision(row), choice: 'revise' as const } };
      const updated = recheck('mesh', revised(source, original, decisions)!, original, decisions, false);
      expect(updated.findings.every(f => f.status === 'supported')).toBe(true);
      expect(updated.findings[3]?.premises?.slice(0, 4).every(p => p.state === 'checked')).toBe(true);
    }
  });
  it('links the recurrence back to its assumed boundary', () => {
    const a = review('columns', variant('columns'));
    expect(triage(a.findings).alerts).toEqual([2]);
    expect(text(a)[2]).toContain('equation (23)');
  });
});

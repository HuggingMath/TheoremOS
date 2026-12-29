import { describe, expect, it } from 'vitest';
import {
  analyze,
  initialDecision,
  report,
  revised,
  samplePaper,
  variant,
  type Responses,
} from '../scripts/first-review/paperAnalysis';
import { compareChain } from '../scripts/first-review/columnAlgebra';
import { latex } from '../scripts/first-review/paperTex';

import { orderSample } from '../scripts/first-review/paperMesh';

const columns = samplePaper('columns');
const mesh = samplePaper('mesh');
const english = (_: string, s: string) => s;

describe('paper review', () => {
  it('retains exact CRLF spans for align, inline and display math while excluding comments', () => {
    const source =
      '😀 % $a=0$\r\n\\(j\\ge 1\\)\r\n\\begin{align*}\r\na_{l,j+1}&=1+j+a_{l-1,j+1}\\\\\r\nb&=2\\end{align*}';
    const { spans } = latex(source);
    expect(spans.map(s => s.formula)).toEqual(['j≥1', 'a_{l,j+1}=1+j+a_{l-1,j+1}', 'b=2']);
    expect(spans.map(s => s.line)).toEqual([2, 4, 5]);
    for (const s of spans) expect(source.slice(s.start, s.end)).toBe(s.text);
    expect(latex('\\[a=0$').issue).toBeDefined();
    expect(latex('$a=0$\\[').spans).toHaveLength(0);
    expect(latex('$x$ '.repeat(130)).issue).toBeDefined();
    expect(latex('x'.repeat(32001)).issue).toBeDefined();
  });
  it('reads the scope change from the first induction to the second', () => {
    const result = analyze('columns', columns);
    expect(result.findings.map(f => f.status)).toEqual(Array(4).fill('supported'));
    expect(result.findings[2]?.uses.at(-1)?.formula).toBe('l≥j+2');
    expect(result.findings[3]?.uses.at(-1)?.formula).toBe('l≥j+1');
    expect(result.findings[3]?.uses[0]?.text).toContain('j+1,j+1');
  });
  it('flags the lower bound rather than the valid diagonal and invalidates the dependent claim', () => {
    const source = variant('columns').replaceAll('\n', '\r\n');
    const result = analyze('columns', source);
    const gap = result.findings[2]!;
    expect(gap.at.text).toBe('l\\geq j+1');
    expect(result.findings.map(f => f.status)).toEqual(['supported', 'supported', 'gap', 'gap']);
    const decision = initialDecision(gap);
    const restored = revised(source, result, { 2: { ...decision, choice: 'revise' } })!;
    expect(restored).toBe(columns.replaceAll('\n', '\r\n'));
    expect(analyze('columns', restored).findings.every(f => f.status === 'supported')).toBe(true);
  });
  it('checks intermediate equalities and supplies a concrete witness for a sign error', () => {
    const source = columns.replace('-a_{l-2', '+a_{l-2');
    expect(analyze('columns', source).findings[2]?.reason[1]).toContain('j = 1, l = 3 · 4 ≠ 6');
    const swapped = columns.replace('-j(l-j-1)', '-j(l-j+1)');
    expect(analyze('columns', swapped).findings[2]?.title[1]).toBe('Equality 2');
    expect(analyze('columns', columns.replace('1+j+a_{l-1,j+1}', 'a_{l-1,j+1}+(j+1)')).findings[2]?.status).toBe(
      'supported',
    );
    expect(compareChain('a_{l,j+1}=a_{l-1,j+1}+j+1+9007199254740993-9007199254740992', false)?.witness).toBeTruthy();
  });
  it('leaves unknown indices, circular justifications and incomplete induction hypotheses open', () => {
    expect(analyze('columns', columns.replace('a_{l-2,j}', 'a_{l-3,j}')).findings[2]?.status).toBe('unread');
    expect(analyze('columns', columns.replace('a_{l-1,j+1}', 'a_{l,j+1}')).findings[2]?.status).toBe('unread');
    expect(analyze('columns', columns.replace('$i\\geq j$', '')).findings[2]?.status).toBe('gap');
    expect(compareChain('a_{l,j+1}=j*j*j', true)).toBeUndefined();
    expect(compareChain('a_{l,j+1}=1+j+((a_{l-1,j+1})', false)).toBeUndefined();
  });
  it('accepts the exact error and both implications in the quadratic case', () => {
    const result = analyze('mesh', mesh);
    expect(result.findings.map(f => f.status)).toEqual(Array(5).fill('supported'));
    expect(result.findings.at(-1)?.uses[0]?.formula).toContain('E_N(q)=');
    expect(result.findings[2]?.uses[0]?.formula).toContain('|E_N(f)|');
  });
  it('distinguishes the converse from a missing positivity assumption', () => {
    const source = variant('mesh');
    const wrong = analyze('mesh', source).findings[2]!;
    expect(wrong.status).toBe('counterexample');
    expect(wrong.reason[1]).toContain('1/48');
    const missing = analyze('mesh', source.replace('$M>0$,', ''));
    expect(missing.findings[1]?.reason[1]).toContain('M>0');
    expect(missing.findings[2]?.status).toBe('gap');
    expect(missing.findings.at(-1)?.status).toBe('supported');
  });
  it('rechecks the two dependent formulas when the parameter order is restored', () => {
    const a = analyze('mesh', orderSample);
    expect(a.findings.slice(3).map(f => f.status)).toEqual(['counterexample', 'gap', 'gap']);
    expect(a.findings[3]?.reason[0]).toContain('1/6');
    const corrected = revised(orderSample, a, { 3: { ...initialDecision(a.findings[3]!), choice: 'revise' } })!;
    expect(corrected).toEqual(orderSample.replace('(q,0,1,N)', '(q,N,0,1)'));
    expect(analyze('mesh', corrected).findings.map(f => f.status)).toEqual(Array(6).fill('supported'));
  });
  it('checks the sign convention before reusing the exact-error formula', () => {
    const changed = mesh.replace('T_N(f)-\\int_a^b f(x)\\,dx', '\\int_a^b f(x)\\,dx-T_N(f)');
    const result = analyze('mesh', changed);
    expect(result.findings[0]?.reason[1]).toContain('−1/6');
    expect(result.findings[3]?.status).toBe('gap');
    expect(result.findings[4]?.status).toBe('gap');
  });
  it('keeps disagreements and comments as decisions and rechecks only actual edits', () => {
    const source = variant('mesh');
    const a = analyze('mesh', source);
    const responses: Responses = {
      0: { ...initialDecision(a.findings[0]!), choice: 'agree' },
      1: { ...initialDecision(a.findings[1]!), choice: 'dispute', note: 'Check endpoints.' },
    };
    expect(revised(source, a, responses)).toBe(source);
    responses[2] = { ...initialDecision(a.findings[2]!), choice: 'revise' };
    const updated = revised(source, a, responses)!;
    expect(updated).toBe(mesh);
    expect(analyze('mesh', updated).findings.every(f => f.status === 'supported')).toBe(true);
    const md = report('mesh', source, a, responses, english);
    for (const needle of ['Check endpoints.', 'Disagree', 'Counterexample', 'Rechecked revision', 'uniform_iff'])
      expect(md).toContain(needle);
    expect(revised(source, a, { ...responses, 2: { ...responses[2]!, replacement: ' ' } })).toBeUndefined();
    expect(revised('prefix' + source, a, responses)).toBeUndefined();
  });
  it('applies independent revisions by original offsets with no changes elsewhere', () => {
    const result = analyze('columns', columns);
    const updated = revised(columns, result, {
      0: { choice: 'revise', note: '', replacement: 'a_{i,1}=i' },
      1: { choice: 'revise', note: '', replacement: 'a_{j+1,j+1}=j+1' },
    });
    expect(updated).toBe(columns.replace('=1\\cdot(i-1+1)', '').replace('=(j+1)\\cdot 1', ''));
  });
});

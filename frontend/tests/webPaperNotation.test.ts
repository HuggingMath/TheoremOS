import { describe, expect, it } from 'vitest';
import { analyze, cyclicSample, initialDecision, report, revised } from '../scripts/first-review/paperAnalysis';
import { triage } from '../scripts/first-review/paperTriage';

const inspect = (source: string, confirmed = true) => analyze('identity', source, confirmed);
const last = (source: string) => inspect(source).findings.at(-1)!;

describe('reading mathematical notation in the original excerpt', () => {
  it('substitutes three earlier definitions and rotates the declared triple simultaneously', () => {
    const a = inspect(cyclicSample);
    expect(a.conditions.map(s => s.text)).toEqual(['p=x+y+z', 'q=xy+yz+zx', 'r=xyz']);
    const eq = a.findings.at(-1)!;
    expect(eq.status).toBe('supported');
    expect(eq.interpretation?.formula).toContain('x*(y-z)^{2}(y+z-3x)^{2}');
    expect(eq.uses.map(s => s.line)).toEqual([1, 2, 2, 2]);
    expect(last(cyclicSample.replace('$x,y,z>0$.', '')).status).toBe('unread');
  });
  it('keeps a CRLF source, evidence and revision anchored to the original despite expansion', () => {
    const source = ('😀 % $p=x$\n' + cyclicSample.replace('-25p', '-24p')).replaceAll('\n', '\r\n');
    const a = inspect(source);
    const eq = a.findings[1]!;
    expect(eq.reason[1]).toContain('2250 ≠ 306');
    expect(eq.at.line).toBe(5);
    for (const s of [eq.at, ...eq.uses]) expect(source.slice(s.start, s.end)).toEqual(s.text);
    const decisions = {
      1: { ...initialDecision(eq), choice: 'revise' as const, replacement: eq.at.text.replace('24p', '25p') },
    };
    expect(revised(source, a, decisions)).toBe(source.replace('-24p', '-25p'));
    const md = report('identity', source, a, decisions, (_, en) => en, true);
    expect(md).toContain('Cyclic order');
    expect(md).toContain('L3 · r = xyz');
    expect(triage(inspect(source, false).findings).alerts).toEqual([]);
  });
  it('accepts multi-line and chained definitions without interpreting a plain equality as a binding', () => {
    const s = '设 $a:=x+y,\\; b=a^2,\nc=b+x$。$c=(x+y)^2+x$';
    const a = inspect(s);
    expect(a.conditions.map(d => d.line)).toEqual([1, 1, 2]);
    expect(a.findings[0]?.status).toBe('supported');
    expect(a.findings[0]?.uses.map(u => s.slice(u.start, u.end))).toEqual(['a:=x+y', 'b=a^2', 'c=b+x']);
    expect(last('x=y').status).toBe('counterexample');
    expect(last('a:=x+y\na^2=x^2+y^2').status).toBe('counterexample');
    expect(last('a:=x+y\na:=x-y\na=x-y').status).toBe('unread');
    expect(last('p:=p+1\np=p').status).toBe('unread');
    expect(last('p:=q+1\nq:=p+1\np=q+1').status).toBe('unread');
    expect(last('Let $p=x+y$.\\end{proof} $p=x+y$').uses).toEqual([]);
  });
  it('requires evidence for implicit multiplication and refuses a declared function', () => {
    expect(last('t(t+1)=t^2+t').status).toBe('supported');
    expect(last('t(t+1)=t+1').status).toBe('unread');
    expect(last('t\\geq 1\nt(t+1)=t+1').uses[0]?.line).toBe(1);
    expect(last('f(x)=x^2\nf(x)+f^2=0').status).toBe('unread');
    expect(last('x,y,z>0\nx(y-z)+y(z-x)+z(x-y)=0').status).toBe('supported');
  });
  it('checks only the trailing equality of an externally named chain', () => {
    const a = 'x,y,z>0\np:=x+y+z\nq:=xy+yz+zx\n4D=\\sum_{\\mathrm{cyc}}(x-y)^2=2(p^2-3q)';
    expect(last(a).status).toBe('gap');
    expect(last(a).reason[1]).toContain('first equality');
    expect(last(a.replace('3q', '2q')).title[1]).toBe('Equality 2');
    expect(last(a.replace('3q', '2q')).reason[1]).toContain('6 ≠ 58');
    expect(last('x,y,z>0\n\\sum_{cyc}x+y=2x+2y+2z').status).toBe('unread');
  });
  it('finds an exact interior point, with its original bounds attached', () => {
    const input = '$0<q<1$\n$(2+q)^3-26q=(q-1)^2(q+8)$';
    const row = last(input);
    expect(row.status).toBe('counterexample');
    expect(row.reason[1]).toContain('q = 1/2 · 21/8 ≠ 17/8');
    expect(row.uses.map(u => input.slice(u.start, u.end))).toEqual(['0<q<1']);
    expect(inspect(input, false).findings.at(-1)?.status).toBe('gap');
    expect(last('1>x>0\n2x=1').reason[1]).toContain('x = 1/4 · 1/2 ≠ 1');
    expect(last('-2<x<-1\nx^2=x').reason[1]).toContain('x = -3/2 · 9/4 ≠ -3/2');
  });
  it('intersects simple bounds and scales mixed-degree multivariate evaluations exactly', () => {
    const input = 'x>0\nx\\leq 1\ny\\geq 5\nx^2+xy=2y';
    const row = last(input);
    expect(row.reason[1]).toContain('x = 1/2 · y = 6 · 13/4 ≠ 12');
    expect(row.uses.map(u => u.line)).toEqual([1, 2, 3]);
    expect(last('x<0\nx=x^2').reason[1]).toContain('x = -1 · -1 ≠ 1');
    expect(last('x>3\nx>5\nx=x^2').reason[1]).toContain('x = 6 · 6 ≠ 36');
  });
  it('leaves a singleton or contradictory interval open and resets bounds between proofs', () => {
    expect(last('1≤x≤1\nx=1').status).toBe('gap');
    expect(last('x>5\nx<0\nx=1').status).toBe('gap');
    expect(last('$0<x<1$\\end{proof} $x=1$').reason[1]).toContain('x = 2');
    expect(last('$x=1$ $0<x<1$').uses).toEqual([]);
  });
  it('expands bounded integer sums without consuming variable or ambiguous bounds', () => {
    expect(last('\\sum_{i=1}^{3}i^2=14').status).toBe('supported');
    expect(last('\\sum_{i=1}^{3}(x+i)=3x+6').status).toBe('supported');
    expect(last('\\sum_{i=2}^{3}i^2=14').reason[1]).toContain('13 ≠ 14');
    for (const s of [
      '\\sum_{i=1}^10i=55',
      '\\sum_{i=1}^{30}i=465',
      '\\sum_{i=1}^{n}i=1',
      '\\sum_{i=1}^3i+1=7',
      '\\sum_{i=1}^3f(i)=0',
    ])
      expect(last(s).status).toBe('unread');
  });
});

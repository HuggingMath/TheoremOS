import { describe, it, expect } from 'vitest';
import { chainLean, chainSample, signRule, suggestMiddle, traceChain } from '../scripts/first-review/paperChain';
import { report, reviewManuscript, recheck, revised, type Decision } from '../scripts/first-review/paperAnalysis';
import { readRecord } from '../scripts/first-review/paperContinuity';
import { markable } from '../scripts/first-review/paperMarks';
import { readPolynomial } from '../scripts/first-review/paperIdentity';

const clean = chainSample.replace('x+y-x-y', 'x+y-x+y');
const review = (s: string, independent = true) => reviewManuscript('identity', s, independent);
const trace = (s: string, independent = true) => traceChain(review(s, independent).findings.at(-1)!);
const suggestion = (s: string) => suggestMiddle(trace(s)!, s);
const en = (_: string, b: string) => b;

describe('adjacent polynomial equalities', () => {
  it('isolates an interior sign even when both endpoints and both outer steps agree', () => {
    const chain = trace(chainSample)!;
    expect(chain.links.map(l => l?.equal)).toEqual([true, false, false, true]);
    expect(chain.links.map(l => l?.evidence)).toEqual(['24 = 24', '24 ≠ 0', '0 ≠ 24', '24 = 24']);
    expect(chain.endpoints?.equal).toBe(true);
    expect(chain.middle).toBe(2);
    expect(chain.sides.map(s => s.line)).toEqual([2, 3, 4, 5, 6]);
    const edit = suggestion(chainSample)!;
    expect(edit).toMatchObject({ before: '-', after: '+', at: { line: 4 } });
    expect(signRule(chain, edit.at.start)).toBe('-(x-y) = -x+y');
    expect(chainSample.slice(edit.at.start, edit.at.end)).toBe('-');
    expect(trace(clean)?.links.every(l => l?.equal)).toBe(true);
  });
  it('keeps the rest of the source unchanged, including the other occurrence and CRLF', () => {
    const source = ('\uFEFF% 🖋\n' + chainSample + '\n' + chainSample + '\n').replaceAll('\n', '\r\n');
    const analysis = review(source);
    const edit = suggestion(source)!;
    const expected = source.slice(0, edit.at.start) + '+' + source.slice(edit.at.end);
    expect(edit.at.line).toBe(12);
    const responses = { 1: { choice: 'revise', replacement: edit.replacement, note: 'keep this route' } as Decision };
    const copy = revised(source, analysis, responses)!;
    expect(copy).toBe(expected);
    expect(recheck('identity', copy, analysis, responses, true).findings.map(f => f.status)).toEqual([
      'counterexample',
      'supported',
    ]);
    const record = JSON.parse(JSON.stringify({ kind: 'identity', source, analysis, responses, independent: true }));
    expect(readRecord(record).updated).toBe(expected);
    expect(suggestMiddle(trace(source)!, source.replaceAll('2x', '3x'))).toBeUndefined();
  });
  it('keeps substitutions and local bounds when checking a one-digit edit', () => {
    const s = 'Let $a=x+y$ and $b=x-y$.\n$(a-b)^2=(2y)^2=3y^2=4y^2$';
    expect(suggestion(s)).toMatchObject({ before: '3', after: '4' });
    expect(trace(s)?.links.map(l => l?.equal)).toEqual([true, false, false]);
    const bounded = '$1 < x < 2$\n$x+x=3x=2x$';
    expect(trace(bounded)?.point).toBe('x = 3/2');
  });
  it('does not silently skip a missing label or mistake a sum index for a link', () => {
    const labeled = 'x,y,z>0\np:=x+y+z\nq:=xy+yz+zx\n4D=\\sum_{\\mathrm{cyc}}(x-y)^2=2(p^2-3q)';
    const z = trace(labeled)!;
    expect(z.links.map(l => l?.equal)).toEqual([undefined, true]);
    expect(z.endpoints).toBeUndefined();
    expect(chainLean(z)).toBeUndefined();
    const sum = String.raw`$\sum_{i=1}^{2}i=1+2=3$`;
    expect(trace(sum)?.links.map(l => l?.equal)).toEqual([true, true]);
  });
  it('keeps unresolved and contradictory premises out of suggested edits and proof downloads', () => {
    const a = '$x+x=3x=2x$';
    const unconfirmed = trace(a, false)!;
    expect(unconfirmed.middle).toBeUndefined();
    expect(unconfirmed.point).toBeUndefined();
    expect(chainLean(unconfirmed)).toBeUndefined();
    const source = 'For this argument x is zero.\n' + a;
    const [span] = markable(source);
    const quote = { line: 1, start: 0, end: source.indexOf('\n'), text: source.split('\n')[0]!, formula: '' };
    const f = reviewManuscript('identity', source, true, [], 'unknown', [
      { quote, target: span!.start, reading: 'x=0' },
    ]).findings[0]!;
    expect(f.status).toBe('gap');
    expect(traceChain(f)?.middle).toBeUndefined();
    expect(traceChain(f)?.point).toBeUndefined();
  });
  it('offers no single edit when several repairs work or the endpoints differ', () => {
    expect(suggestion('$0=x+x=0$')).toBeDefined();
    expect(suggestion('$x=x+x+x=x$')).toBeUndefined();
    expect(suggestion('$x+y=x-y=x$')).toBeUndefined();
    expect(suggestion('$x+x=3x=4x=2x$')).toBeUndefined();
    expect(suggestion('$2x=2x=x+x$')).toBeUndefined();
  });
  it('accepts a local coefficient edit and excludes the endpoints, unsupported grammar and ordinary two-sided checks', () => {
    expect(suggestion('$2x=3x=x+x$')?.replacement).toBe('2x=2x=x+x');
    expect(trace('$x+y=y+x$')).toBeUndefined();
    expect(trace('$f(x)=x^2=g(x)$')).toBeUndefined();
    expect(trace(String.raw`$\frac{x}{y}=\frac{2x}{y}=\frac{x}{y}$`)).toBeUndefined();
    expect(trace('$x=2x % =y\n=x$')).toBeUndefined();
  });
  it('can change one digit of a larger coefficient without searching the exponent', () => {
    expect(suggestion('$25x=24x=20x+5x$')?.replacement).toBe('25x=25x=20x+5x');
    expect(suggestion('$x^3=x^2=x^3$')).toBeUndefined();
  });
  it('renders a Lean file with proofs for individual links and endpoints, never manuscript prose', () => {
    const a = chainLean(trace('untrusted prose\n' + chainSample)!)!;
    expect(a.match(/^theorem /gm)).toHaveLength(5);
    expect(a).toContain('theorem step_2 : ¬');
    expect(a).toContain('theorem step_3 : ¬');
    expect(a).toContain('theorem endpoints : ∀');
    expect(a).not.toMatch(/untrusted|sorry|admit/u);
    expect(chainLean(trace(clean)!)).not.toContain('¬');
    expect(readPolynomial('-x^2+2xy')?.lean).toBe('-v_x ^ 2 + 2 * v_x * v_y');
    expect(readPolynomial('2x;#eval')).toBeUndefined();
  });
  it('replays an interior rational point, including signs, and distinguishes further failures separately', () => {
    const s = '$-2<x<-1$\n$x+x=3x=2x$';
    const chain = trace(s)!;
    expect(chain.point).toBe('x = -3/2');
    expect(chainLean(chain)).toContain('have wrong := h (-3/2)');
    const other = trace('$x=3x=3x+(x-2)=x$')!;
    expect(other.links[1]).toMatchObject({ equal: false, evidence: '6 = 6' });
    expect(chainLean(other)).toContain('have wrong := h 3');
  });
  it('reports both the original and the rechecked chain on the normal report path', () => {
    const analysis = review(chainSample);
    const note = report(
      'identity',
      chainSample,
      analysis,
      { 0: { choice: 'revise', note: '', replacement: suggestion(chainSample)!.replacement } },
      en,
      true,
    );
    expect(note).toContain('L4 · Equality 2 · Mismatch');
    expect(note).toContain('L4 · Equality 2 · Identity');
    expect(note.match(/Endpoints · Identity/gu)).toHaveLength(2);
  });
});

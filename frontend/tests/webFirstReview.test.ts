import { describe, expect, it } from 'vitest';
import {
  readPolygon,
  reverseView,
  makeStrip,
  enumerate,
  matchOpposite,
  exponents,
} from '../scripts/first-review/polygon';
import { checkStep, example } from '../scripts/first-review/step';

function polygon(raw: string) {
  const p = readPolygon(raw);
  if ('error' in p) throw Error(p.error);
  return p;
}
describe('public example and endpoint convention', () => {
  it('distinguishes an optional paired zero from a recurrence coefficient', () => {
    const p = polygon('\\mathcal{P}(2,3,3,1,3,0)');
    expect(p).toMatchObject({ padded: true, previous: 43n, value: 162n, denominator: 113n });
    expect(p.rows.map(r => r.value)).toEqual([3n, 10n, 33n, 43n, 162n]);
    expect(makeStrip(p.digits)).toMatchObject({ end: 14, stationary: 11 });
    expect(polygon('2，3，3，1，3').digits).toEqual(p.digits);
    for (const text of ['1,2,0', '2,0,3', '0', '-2,3', '3,1', '1,0,2,0', '2,', 'P(2,3', '100', '32,33'])
      expect(readPolygon(text)).toHaveProperty('error');
  });
  it('matches all three diagonal polynomials under vertex relabeling, without matching the opposite inner face', () => {
    const p = polygon('2,3,3,1,3');
    const { opposite, literal } = reverseView(p);
    expect(literal).toMatchObject({ value: 143n, denominator: 113n });
    expect(opposite).toMatchObject({ digits: [2, 1, 3, 3, 3], value: 162n, denominator: 119n });
    const a = enumerate(p)!,
      b = enumerate(opposite)!;
    expect(a.results.map(r => [r.total, r.distinct, r.max])).toEqual([162, 26244, 26244, 6966].map(n => [n, n, 1]));
    expect(b.results[3]!.total).toBe(7938);
    expect(matchOpposite(a, b)).toBe(true);
    expect(matchOpposite(a, enumerate(polygon('3,1,3,3,2'))!)).toBe(false);
  }, 15000);
  it('compares every normalized strip up to eight flips, including the one-flip and even-length cases', () => {
    let cases = 0;
    function visit(prefix: number[], left: number) {
      if (left > 0) {
        for (let a = 1; a <= left; a++) visit([...prefix, a], left - a);
        return;
      }
      if (prefix.length > 1 && prefix.at(-1) === 1) return;
      const p = polygon(prefix.join(','));
      const e = enumerate(p)!;
      const other = reverseView(p).opposite;
      expect(e.results.every(r => r.agrees && r.max === 1)).toBe(true);
      expect(matchOpposite(e, enumerate(other)!)).toBe(true);
      cases++;
    }
    for (let n = 1; n <= 8; n++) visit([], n);
    expect(cases).toBe(128);
  }, 15000);
  it('preserves signed exponents and bounds work on large inputs', () => {
    expect(exponents(-1n + (3n << 8n) - (5n << 16n), 3)).toEqual([-1, 3, -5]);
    expect(enumerate(polygon('17'))).toBeUndefined();
    expect(enumerate(polygon('1,1,1,1,1,1,1,1,1,1,1,2'))).toBeUndefined();
    expect(polygon('1,1,1,1,1,1,1,1,1,1,1,2').value).toBe(610n);
  });
});

describe('first author step', () => {
  it('identifies a witness for two upper bounds and displays every premise', () => {
    const r = checkStep(example.given, example.goal);
    expect(r.witness?.values).toEqual([3, 0]);
    expect(r.witness?.rows.map(s => s.holds)).toEqual([true, true, true, false]);
    expect(r.witness?.proof).toContain('∃ x a : ℝ');
    expect(checkStep(example.given.replace('≤', '='), example.goal)).toMatchObject({ tested: 3, witness: undefined });
  });
  it('retains the conditions and recognizes integer exponents and LaTeX', () => {
    expect(checkStep('$t^{2}=9$', 't=3').witness?.values).toEqual([-3]);
    expect(checkStep('t²=9\nt \\ge 0', 't=3')).toMatchObject({ tested: 1, witness: undefined });
    expect(checkStep('\\Delta t \\geq 0', 'Δt > 0').witness?.values).toEqual([0]);
    expect(checkStep('a ≥ 0\na < 0', 'a=1')).toMatchObject({ tested: 0, witness: undefined });
    expect(checkStep('v^2=2', 'v=1')).toMatchObject({ tested: 0, witness: undefined });
  });
  it('rejects a missing or unsupported assumption without dropping it', () => {
    for (const s of [
      'x≥0\nxy ≤ 2',
      'x≥0\nx+y+z>1',
      'x≥0\nif p',
      'x>0\n2/3 < x',
      '',
      'x≥0\n3x=2z+2y',
      'x ≤ 1\n|x| < 1.5',
    ])
      expect(checkStep(s, 'x=0')).toHaveProperty('error');
  });
});

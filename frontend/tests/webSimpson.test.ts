import { describe, expect, it } from 'vitest';
import { appendix, applyChanges, meshClaims, meshDeclarations, reviewFixed } from '../scripts/first-review/fixedMesh';
import { meshSample } from '../scripts/first-review/paperMesh';
import {
  meshAt,
  simpsonClaims,
  simpsonDraft,
  simpsonReport,
  simpsonSource,
  reviewSimpson,
} from '../scripts/first-review/simpson';

const declaration = (s: string) => meshDeclarations(s)[0]!;
const even = simpsonClaims(simpsonSource)[0]!;
const all = simpsonClaims(simpsonSource.replace('an even number', 'any number'))[0]!;
const review = (s: string) => reviewSimpson(even, declaration(s));
const fixed = simpsonDraft.replace('(hN :', '(hEven : Even N) (hN :');

describe('Simpson panel coverage', () => {
  it('locates the condition in its own problem and the division in the declaration', () => {
    expect(even.at.line).toBe(2);
    expect(simpsonSource.slice(even.at.start, even.at.end)).toBe(even.at.text);
    expect(even.even).toBe(true);
    expect(declaration(simpsonDraft).simpson).toMatchObject({
      status: 'missing',
      bound: { line: 3 },
      range: { line: 6, text: 'Finset.range (N / 2)' },
    });
  });
  it('repairs one binder in a copy and compares the new header', () => {
    const { edits, agreement } = review(simpsonDraft);
    expect(agreement).toBe('different');
    expect(edits).toHaveLength(1);
    const copy = applyChanges(simpsonDraft, edits);
    expect(copy).toBe(fixed);
    expect(review(copy)).toEqual({ agreement: 'same', edits: [] });
    expect(() => applyChanges(simpsonDraft.replace('(N : ℕ)', '(n : ℕ)'), edits)).toThrow();
  });
  it('distinguishes agreement about odd counts from the validity of the formula', () => {
    expect(all.even).toBe(false);
    expect(reviewSimpson(all, declaration(simpsonDraft))).toEqual({ agreement: 'same', edits: [] });
    expect(reviewSimpson(all, declaration(fixed))).toEqual({ agreement: 'different', edits: [] });
    expect(meshAt(3)).toEqual({ pairs: 1, stop: '2/3', value: '-629/3645', target: '2/1215', equal: false });
    expect(meshAt(4)).toEqual({ pairs: 2, stop: '1', value: '1/1920', target: '1/1920', equal: true });
  });
  it('compares exact rational values and the uncovered endpoint throughout the displayed range', () => {
    for (let n = 2; n <= 12; n++) {
      const p = meshAt(n);
      expect(p.equal).toBe(n % 2 === 0);
      expect(p.stop).toBe(n % 2 === 0 ? '1' : n - 1 + '/' + n);
      expect(p.value === p.target).toBe(p.equal);
    }
    for (const n of [0, 1, 3.5, 13, NaN]) expect(() => meshAt(n)).toThrow();
  });
  it('accepts both sum notations, alternative parity hypotheses and a renamed index', () => {
    const other = fixed
      .replaceAll('ℝ', 'Real')
      .replaceAll('ℕ', 'Nat')
      .replace('∑ j ∈ Finset.range (N / 2),', 'Finset.sum (Finset.range (N / 2)) (fun j =>')
      .replace('(q (2', 'q (2');
    for (const p of ['Even N', '2 ∣ N', 'N % 2 = 0']) {
      const s = other.replace('Even N', p).replace(/\bN\b/gu, 'n');
      expect(review(s)).toEqual({ agreement: 'same', edits: [] });
    }
  });
  it('checks Chinese text, multiline binders, CRLF, BOM and comments without shifting the copy', () => {
    const cn = simpsonSource.replace('For an even number $N\\ge 2$ of subintervals,', '设 $N\\ge 2$ 为偶数，');
    expect(simpsonClaims(cn)[0]?.even).toBe(true);
    const src = ('\uFEFF-- 🖋\n' + simpsonDraft.replace('(N : ℕ) (hN', '(N /- ℕ -/ : ℕ)\n    (hN')).replaceAll(
      '\n',
      '\r\n',
    );
    expect(declaration(src).simpson?.bound?.line).toBe(5);
    expect(applyChanges(src, review(src).edits)).toBe(src.replace(': ℕ)', ': ℕ) (hEven : Even N)'));
  });
  it('ignores evenness in comments, adjacent declarations and the proof', () => {
    const src =
      simpsonDraft.replace('(hN', '/- (hX : Even N) -/ (hN').replace('by sorry', 'by\n  -- Even N\n  sorry') +
      '\ntheorem other (N : ℕ) (h : Even N) : True := by trivial';
    expect(review(src).edits).toHaveLength(1);
    expect(meshDeclarations(src)[1]?.simpson).toBeUndefined();
    expect(simpsonClaims('% ' + simpsonSource.split('\n').slice(1).join(' '))).toHaveLength(0);
  });
  it('avoids a binder collision on the same theorem', () => {
    const s = simpsonDraft.replace('hN :', 'hEven :');
    expect(applyChanges(s, review(s).edits)).toContain("(hEven' : Even N) (hEven : 2 ≤ N)");
  });
  it('defers when another assumption might rule out the proposed odd count', () => {
    for (const extra of ['(k : ℕ) (eq : N = k + k)', '(h : Odd N)', '(p : Even N → False)', '(h : N ≠ 3)']) {
      const s = simpsonDraft.replace('(hN', extra + ' (hN');
      expect(review(s)).toEqual({ agreement: 'unknown', edits: [] });
    }
  });
  it('defers when the chosen formula, range, goal or index differs', () => {
    for (const change of [
      ['2 ≤ N', '1 ≤ N'],
      ['x ^ 4', 'x ^ 3'],
      ['(N / 2)', '(N / 3)'],
      ['(N : ℝ)', '(n : ℝ)'],
      ['15', '12'],
      ['h / 3', 'h / 4'],
    ]) {
      const s = simpsonDraft.replace(change[0]!, change[1]!);
      expect(review(s)).toEqual({ agreement: 'unknown', edits: [] });
    }
    for (const source of [
      simpsonSource.replace('^4', '^3'),
      simpsonSource.replace('2h', '3h'),
      simpsonSource.replace(' and ', ' unless '),
      simpsonSource.replace('an even', 'an odd'),
    ])
      expect(simpsonClaims(source)).toHaveLength(0);
  });
  it('retains distinct source constraints across several exercises', () => {
    const two = simpsonSource + '\n' + simpsonSource.replace('an even number', 'any number');
    expect(simpsonClaims(two).map(c => c.even)).toEqual([true, false]);
    expect(simpsonClaims(meshSample)).toEqual([]);
    expect(meshClaims(simpsonSource).claims).toEqual([]);
  });
  it('preserves the other declarations and combines independent decisions in a fenced appendix', () => {
    const later =
      'theorem trap (N : ℕ) (ε : ℝ) : let h := 1 / (N : ℝ)\n  let q := fun x => x ^ 2\n  let err := trapezoidal_error q 0 1 N\n  |err| ≤ ε ↔ h ≤ Real.sqrt (6 * ε) := by sorry';
    const lean = simpsonDraft + '\n' + later;
    const fence = '\x60\x60\x60';
    const pair = appendix(simpsonSource + '\n' + meshSample + '\n' + fence + 'lean\n' + lean + '\n' + fence)!;
    const ds = meshDeclarations(pair.lean);
    const c = meshClaims(pair.source).claims[1]!;
    expect(ds[1]?.call?.args).toEqual(['q', '0', '1', 'N']);
    const edits = reviewSimpson(even, ds[0]!).edits;
    expect(applyChanges(pair.lean, edits)).toBe(fixed + '\n' + later + '\n');
    const other = reviewFixed(c, ds[1]!);
    expect(other.edits).toHaveLength(3);
    expect(applyChanges(pair.lean, [...other.edits, ...edits])).toBe(
      (fixed + '\n' + later + '\n').replace('q 0 1 N', 'q N 0 1'),
    );
  });
  it('reports the original and changed hypothesis and the placeholder separately', () => {
    const report = simpsonReport(even, declaration(simpsonDraft), (_cn, en) => en, declaration(fixed));
    expect(report).toContain('N = 3 is allowed');
    expect(report).toContain('Evenness ensures');
    expect(report).toContain('-629/3645 ≠ 2/1215');
    expect(report.match(/placeholder/gu)).toHaveLength(2);
  });
});

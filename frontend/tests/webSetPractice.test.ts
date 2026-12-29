import { describe, expect, it } from 'vitest';
import { checkLine, lessons, mySource, proofAt, setSource } from '../scripts/first-review/sets';
import { compareDiagonals, readPolygon, reverseView } from '../scripts/first-review/polygon';
import { checkPaths } from '../scripts/first-review/setChecks';

const second = lessons[1]!;

describe('set exercises and alternative Lean paths', () => {
  it('distinguishes an accepted detour from a type error and preserves the actual route on undo', () => {
    const route = ['ext x', 'apply hn'];
    const union = proofAt(second, route).move!;
    expect(union.goal).toBe('x ∈ B ∨ x ∈ A');
    expect(checkLine(union, 'left').kind).toBe('advance');
    const b = proofAt(second, [...route, 'left']);
    expect(b.move?.goal).toBe('x ∈ B');
    expect(checkLine(b.move!, 'exact ha').kind).toBe('reject');
    const a = proofAt(second, [...route, 'right']);
    expect(a.move?.goal).toBe('x ∈ A');
    expect(checkLine(a.move!, 'exact   ha')).toEqual({ kind: 'advance', line: 'exact ha' });
    expect(a.text).not.toContain('    left');
    expect(a.text.match(/rintro/g)).toHaveLength(1);
    expect(proofAt(lessons[0]!, [...route, 'left']).move?.goal).toBe('x ∈ A');
  });

  it('exports an alternate proof and keeps unrecognized work in an unfinished draft', () => {
    const route = ['ext x', 'apply hn', 'right', 'assumption', 'cases h'];
    expect(proofAt(second, route).move).toBeUndefined();
    const source = mySource(second, route);
    expect(source).toContain('apply hn\n    right\n    assumption\n  · intro h\n    cases h');
    expect(source).not.toContain('exact hn (Or.inr ha)');
    const start = second.moves[0]!;
    for (const input of ['constructor', 'by_cases h : A = B', 'sorry', 'constructor\next x', 'toString', '__proto__']) {
      expect(checkLine(start, input).kind).toBe('unverified');
    }
    expect(mySource(second, [], 'apply le_antisymm')).toContain('  apply le_antisymm\n');
    expect(() => proofAt(second, ['rfl'])).toThrow();
    expect(() => proofAt(second, ['grind', 'ext x'])).toThrow();
  });

  it('keeps all four reference proofs and checks every supported combination', () => {
    for (const lesson of lessons) {
      const opening = lesson.moves[0]!;
      expect(checkLine(opening, 'simp').kind).toBe('reject');
      expect(proofAt(lesson, ['grind']).move).toBeUndefined();
      expect(proofAt(lesson, ['ext x; grind']).move).toBeUndefined();
      const normal = proofAt(
        lesson,
        lesson.moves.map(m => m.line),
      );
      expect(normal.move).toBeUndefined();
      expect(setSource()).toContain(normal.text);
      const inclusions = proofAt(lesson, ['apply Set.Subset.antisymm', ...lesson.inclusions.map(move => move.line)]);
      expect(inclusions.move).toBeUndefined();
      expect(inclusions.text).toContain('  · intro x hx');
      expect(inclusions.text).not.toContain('  ext x');
    }
    const { source, summary } = checkPaths();
    expect(Object.values(summary.counts)).toEqual([62, 62, 146, 146]);
    expect(source.match(/^#print axioms /gm)).toHaveLength(416);
    expect(source).not.toMatch(/\b(sorry|admit)\b/);
  });
});

it('matches the opposite endpoint and reports distinct terms, omitting the face', () => {
  const p = readPolygon('2,3,2');
  if ('error' in p) throw Error(p.error);
  const { opposite } = reverseView(p);
  const report = compareDiagonals(p, opposite)!;
  expect(report.original).toEqual([2, 3, 2]);
  expect(report.opposite).toEqual([1, 3, 3]);
  expect(report.coordinates.map(c => c.label)).toEqual(['D', 'E(B,A)', 'E(A,B)']);
  expect(report.terms).toBe(Number(p.value + 2n * p.value * p.value));
  expect(report.labels[0]).toBe(p.size + 2);
  expect(report.labels.at(-1)).toBe(0);
  expect(compareDiagonals(p, p)).toBeUndefined();
});

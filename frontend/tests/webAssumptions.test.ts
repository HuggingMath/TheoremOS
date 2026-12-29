import { describe, expect, it } from 'vitest';
import { comparison, decide, evaluate, pointText, variables } from '../scripts/first-review/affine';
import {
  certificate,
  check,
  declarations,
  formulaProblem,
  leanExample,
  leanProblem,
  replay,
  report,
  sumExample,
  weightExample,
} from '../scripts/first-review/assumptions';
const run = (raw: string) => {
  const p = formulaProblem(raw)!;
  return check(p.given, p.goals, p.names);
};
const lean = (raw: string) => {
  const input = declarations(raw);
  return leanProblem(input.lean, input.entries[0]!);
};
const location = (text: string) => {
  const { verdict, given, goals } = run(text);
  if (verdict.status === 'empty') throw Error('inconsistent');
  const point = verdict.point;
  expect(given.every(l => evaluate(l, point)?.ok)).toBe(true);
  expect(goals.every(l => evaluate(l, point)?.ok)).toBe(verdict.status === 'valid');
  return pointText(point);
};

describe('Real affine hypotheses', () => {
  it('rejects the first witness but finds an interior point, then verifies the exact threshold', () => {
    const base = run(weightExample);
    const weak = run(weightExample.replace('⇒', 's > -2\n⇒'));
    if (base.verdict.status !== 'false' || weak.verdict.status !== 'false') throw Error('missing witness');
    expect(pointText(base.verdict.point)).toBe('s = -2');
    expect(replay(base.verdict.point, weak.given, weak.goals).excluded.map(l => l.text)).toEqual(['s > -2']);
    expect(pointText(weak.verdict.point)).toBe('s = -3/2');
    expect(evaluate(weak.goals[0]!, weak.verdict.point)).toEqual({ ok: false, values: '-1/4 ≥ 0' });
    expect(weak.cuts.map(c => c.text)).toEqual(['s ≥ -1']);
    expect(decide([...weak.given, ...weak.cuts], weak.goals).status).toBe('valid');
  });
  it('rechecks redundant premises jointly and gives a deletion-minimal set', () => {
    const r = run(sumExample);
    expect(r.kept.map(h => h.text)).toEqual(['y ≥ 0', 'x + y ≤ 3']);
    expect(run('x≤1 ∧ 2x≤2 ∧ x≤5 ⇒ x≤1').kept).toHaveLength(1);
    for (const h of r.kept)
      expect(
        decide(
          r.kept.filter(line => line !== h),
          r.goals,
        ).status,
      ).toBe('false');
    expect(run('x+y≤3 ⇒ x≤3').cuts.map(c => c.text)).toEqual(['y ≥ 0']);
  });
  it('exhibits an arithmetic contradiction for each possible violation', () => {
    const r = run(sumExample);
    expect(r.derivation[0]?.sum).toBe('0 < 0');
    expect(r.derivation[0]?.terms).toHaveLength(3);
    expect(run('x = 1 ⇒ x = 1').derivation).toHaveLength(2);
    expect(run('x ≥ 2 ∧ x ≤ 1 ⇒ x < 0').derivation[0]?.sum).toBe('0 ≤ -1');
  });
  it('finds exact coordinates inside a very narrow open interval', () => {
    expect(location('0 < x ∧ x < 1/999999999 ⇒ x ≤ 0')).toBe('x = 1/1999999998');
    expect(location('x + y = 6 ∧ x - y = 2 ⇒ x=4 ∧ y=2')).toBe('x = 4, y = 2');
  });
  it('distinguishes open endpoints, equalities and a strict projected cut', () => {
    expect(run('x+y ≤ 3 ⇒ x < 3').cuts.map(c => c.text)).toEqual(['y > 0']);
    expect(run('x+y < 3 ⇒ x < 3').cuts.map(c => c.text)).toEqual(['y ≥ 0']);
    expect(run('x ≥ 0 ∧ x ≤ 0 ⇒ x=0').verdict.status).toBe('valid');
    expect(run('x > 0 ⇒ x=0').cuts).toEqual([]);
    expect(run('x+y≤3 ∧ x+y<3 ⇒ x<3 ∧ x≤3').cuts.map(c => c.text)).toContain('y ≥ 0');
  });
  it('checks a contradiction before the target and isolates the conflict', () => {
    const r = run('x<y ∧ y≤z ∧ z≤x ∧ x≥-9 ⇒ 3x=2');
    expect(r.verdict.status).toBe('empty');
    expect(r.kept.map(h => h.text)).toEqual(['x<y', 'y≤z', 'z≤x']);
    expect(certificate(r)).toContain('→ False');
    expect(r.cuts).toEqual([]);
  });
  it('projects a three-dimensional feasible region and combines two failing half spaces', () => {
    const r = run('x+y≤3 ∧ y≥z ⇒ x<3 ∧ 2x≤6');
    expect(r.cuts.map(c => c.text)).toEqual(['y > 0', 'z > 0']);
    expect(location('x+y≤3 ∧ y≥z ∧ z>0 ⇒ x < 3')).toContain('z =');
    expect(run('x≥0 ⇒ 2x=2').cuts).toHaveLength(0);
  });
  it('handles ordinary formula notation, rational coefficients, TeX comparisons and constants', () => {
    expect(run('2x + y <= 5\ny >= 1 => x <= 2').verdict.status).toBe('valid');
    expect(run('x \\le 2 \\Rightarrow (x+1)/2 \\le 3/2').verdict.status).toBe('valid');
    expect(run('x/(-2) ≤ 1 ⇒ x ≥ -2').verdict.status).toBe('valid');
    expect(run('⇒ x = x').kept).toEqual([]);
    expect(run('1<0 ⇒ x≤0').verdict.status).toBe('empty');
  });
  it('rejects unsupported premises instead of silently weakening the claim', () => {
    for (const s of [
      'x^2≥0',
      'x*y<2',
      'x/0>1',
      'x/y>0',
      'x<y<z',
      'x>0 ∧',
      '1/2x≤2',
      '1 2x≤2',
      'f(x)>0',
      'x≠1',
      'x>0 -- x',
      'x > 0\nunknown',
      'x ≤ a+b+c',
    ])
      expect(formulaProblem(s + ' ⇒ x>0')).toBeUndefined();
    expect(formulaProblem('x≥0\n'.repeat(9) + '⇒x≥1')).toBeUndefined();
    expect(formulaProblem('x≥0 ⇒ x<1 ∧ x<2 ∧ x<3 ∧ x<4')).toBeUndefined();
    expect(variables([comparison('2*(x+y)≥3*z')!])).toEqual(['x', 'y', 'z']);
  });
  it('exports the current claim and the point it actually used', () => {
    const p = formulaProblem(weightExample)!;
    const r = run(weightExample.replace('⇒', 's>-2\n⇒'));
    expect(certificate(r)).toContain('have bad := ok (-3/2)');
    expect(certificate(r)).toContain('theorem selected : ¬');
    expect(report(p, r, [], (_, en) => en)).toContain('-1/4 ≥ 0');
    expect(certificate(run(sumExample))).toContain('theorem feasible : ∃');
  });
});

describe('Read named declarations conservatively', () => {
  it('uses a pasted theorem with all its explicit hypotheses and ignores the proof', () => {
    const p = lean(leanExample.replace('sorry', '\n  -- x > 100\n  sorry'))!;
    expect(p.name).toBe('upper_sum');
    expect(p.given.map(h => h.text)).toEqual(['x ≤ 2', 'y ≤ 3']);
    expect(decide(p.given, p.goals).status).toBe('valid');
    expect(decide(p.given.slice(1), p.goals).status).toBe('false');
  });
  it('declines new or implicit variables, unsupported binders and extra conclusions', () => {
    for (const s of [
      leanExample.replace('x y', 'x'),
      leanExample.replace('hx', 'hy'),
      leanExample.replace('x ≤ 2', 'x ≠ 0'),
      leanExample.replace('x + y', 'x * y'),
      leanExample.replace('ℝ', 'ℕ'),
      leanExample.replace('≤ 5', '≤ 5 ∨ True'),
    ])
      expect(lean(s)).toBeUndefined();
  });
  const type =
    'lemma step (c τ dx : ℝ) (hτ : 0 < τ) (hdx : 0 < dx) :\n  let s := c * τ / dx\n  (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔\n  c * τ ≤ dx := by sorry\n';
  it('changes only the signed displacement, preserving BOM, CRLF, comments and neighbours', () => {
    const raw = '\uFEFFimport Mathlib\n\n' + type.replace('c * τ ≤', 'c /- c * τ ≤ dx -/ * τ ≤') + '\n' + leanExample;
    const s = raw.replaceAll('\n', '\r\n');
    const p = lean(s)!;
    expect(p.transport?.copy).toBe(s.replace('c /- c * τ ≤ dx -/ * τ ≤', '|c /- c * τ ≤ dx -/ * τ| ≤'));
    const corrected = lean(p.transport!.copy!)!;
    expect(corrected.transport?.closed).toBe(true);
    expect(decide(corrected.given, corrected.goals).status).toBe('valid');
  });
  it('does not infer the bridge from a title or after adding a speed restriction', () => {
    expect(lean(type.replace('(hτ :', '(hc : 0 ≤ c) (hτ :'))).toBeUndefined();
    expect(lean(type.replace('1 - s', '1 + s'))).toBeUndefined();
    expect(lean(type.replace('c * τ ≤ dx', 'c ≤ dx'))).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { appendix, applyChanges, meshDeclarations } from '../scripts/first-review/fixedMesh';
import {
  boundaryClaims,
  boundaryDraft,
  boundaryReport,
  boundarySource,
  direct,
  flags,
  initialConditions,
  reviewBoundary,
  trialProof,
  witness,
  type Conditions,
} from '../scripts/first-review/boundary';

const claims = boundaryClaims(boundarySource);
const decls = meshDeclarations(boundaryDraft);
const divide = claims[0]!;
const draft = decls[0]!;
const check = (s: string) => reviewBoundary(divide, meshDeclarations(s)[0]!);
const strict = boundaryDraft.replace('h ≤ 1 / L', 'h < 1 / L');
const full = strict.replace('h ≤ 2 / lam', 'h < 2 / lam').replace('0 < dt', '0 ≤ dt');

describe('Step bounds in a fixed draft', () => {
  it('keeps source and statement offsets separate for three problems', () => {
    expect(claims.map(c => [c.kind, c.closed, c.at.line])).toEqual([
      ['divide', false, 1],
      ['euler', false, 3],
      ['heat', true, 5],
    ]);
    expect(decls.map(d => d.boundary?.text)).toEqual(['h ≤ 1 / L', 'h ≤ 2 / lam', '0 < dt']);
    for (const [i, c] of claims.entries()) {
      expect(boundarySource.slice(c.at.start, c.at.end)).toBe(c.at.text);
      const step = decls[i]!.boundary!;
      expect(boundaryDraft.split('\n')[step.line - 1]).toContain(step.text);
      expect(reviewBoundary(c, decls[i]!).agreement).toBe('different');
    }
  });
  it('edits just the chosen inequality and rechecks the proposed type', () => {
    const edits = claims.map((c, i) => reviewBoundary(c, decls[i]!).edits);
    expect(edits.map(e => e.length)).toEqual([1, 1, 1]);
    expect(applyChanges(boundaryDraft, edits[0]!)).toBe(strict);
    const revised = applyChanges(boundaryDraft, edits.flat());
    expect(revised).toBe(full);
    expect(applyChanges(boundaryDraft, edits.slice(1).flat())).toBe(full.replace('h < 1 / L', 'h ≤ 1 / L'));
    meshDeclarations(revised).forEach((d, i) =>
      expect(reviewBoundary(claims[i]!, d)).toEqual({ agreement: 'same', edits: [] }),
    );
  });
  it('supports a labelled formula, math islands, Chinese punctuation, CRLF and a BOM', () => {
    const s =
      '\uFEFFT21. $L>0,h>0,h<1/L,u,v\\ge0,u\\le v+hLu \\Rightarrow u\\le v/(1-hL)$.\r\n\r\n设 λ>0，h>0 ⇒ (|1−λh|<1 ⇔ h<2/λ)。';
    expect(boundaryClaims(s).map(c => [c.kind, c.at.line])).toEqual([
      ['divide', 1],
      ['euler', 3],
    ]);
  });
  it('keeps comments, proof text, variable boundaries, and original bytes intact', () => {
    const s =
      '\uFEFF' +
      boundaryDraft
        .replace('check_divide', 'renamed')
        .replaceAll('ℝ', 'Real')
        .replace('h ≤ 1', 'h /- h < 1 / L -/ <= 1')
        .replace('by sorry', 'by\n  -- h ≤ 1 / L\n  sorry')
        .replaceAll('\n', '\r\n');
    expect(applyChanges(s, check(s).edits)).toBe(s.replace('<= 1', '< 1'));
    expect(check(s.replace('L h u v', 'Lh u v')).agreement).toBe('unknown');
  });
  it('never treats a new hypothesis, an altered conclusion or a different theorem as the reference', () => {
    for (const s of [
      boundaryDraft.replace('(hu :', '(hs : h * L ≠ 1) (hu :'),
      boundaryDraft.replace('1 - h', '1 + h'),
      boundaryDraft.replace('h * L * u', 'h * L * v'),
    ])
      expect(check(s)).toEqual({ agreement: 'unknown', edits: [] });
    expect(reviewBoundary(divide, decls[2]!)).toEqual({ agreement: 'unknown', edits: [] });
    expect(meshDeclarations(boundaryDraft.replace('0 < κ', '0 ≤ κ'))[2]!.boundary).toBeUndefined();
  });
  it('reads the whole assertion and ignores commented, qualified and broken sources', () => {
    const first = divide.at.text;
    for (const s of [
      '% ' + first,
      first + ' if u = 0',
      'except when ' + first,
      '$' + first,
      first.replace('v+hLu', 'v−hLu').replace('v + hLu', 'v − hLu'),
    ])
      expect(boundaryClaims(s)).toEqual([]);
  });
  it('does not introduce a false boundary or shrink a valid generalization', () => {
    const changed = boundaryClaims(
      boundarySource.replace('h < 1/L', 'h ≤ 1/L').replace('h < 2/λ', 'h ≤ 2/λ').replace('Δt ≥ 0', 'Δt > 0'),
    );
    expect(changed).toHaveLength(3);
    changed.forEach((c, i) => {
      expect(reviewBoundary(c, decls[i]!)).toEqual({ agreement: 'same', edits: [] });
      expect(reviewBoundary(c, meshDeclarations(full)[i]!)).toEqual({ agreement: 'different', edits: [] });
    });
  });
  it('extracts a single fenced draft without treating code as source', () => {
    const s = boundarySource + '\n\x60\x60\x60lean\n' + boundaryDraft + '\x60\x60\x60';
    const pair = appendix(s)!;
    expect(pair.lean).toBe(boundaryDraft);
    expect(boundaryClaims(pair.source)).toEqual(claims);
  });
  it('records source agreement, mathematical failure, copy and independent experiment separately', () => {
    const report = boundaryReport(divide, draft, (_, en) => en, direct, meshDeclarations(strict)[0]);
    for (const s of [
      'Differs from manuscript',
      'Fails at equality',
      'Revised copy',
      'Matches manuscript',
      'hL < 1, u ≤ v + hLu',
      'classify',
    ])
      expect(report).toContain(s);
    expect(boundaryReport(divide, decls[1]!, zh => zh, direct)).not.toContain('classify');
  });
});

describe('Which signs are needed for division?', () => {
  it('allows either positive sign with a strict reciprocal but not simultaneous removal', () => {
    const strict = initialConditions(false);
    expect(witness({ ...strict, positiveH: false })).toBeUndefined();
    expect(witness({ ...strict, positiveL: false })).toBeUndefined();
    expect(witness({ ...strict, positiveL: false, positiveH: false })).toEqual([-1, -2, 1, 0]);
    expect(witness(direct)).toBeUndefined();
    expect(witness({ ...direct, prior: false })).toEqual([1, 0.5, 1, 0]);
  });
  it('exports the chosen mathematical statement or its negation, independent of the draft', () => {
    const valid = trialProof(direct);
    expect(valid).toContain('h * L < 1 → u ≤ v + h * L * u →');
    expect(valid).toContain('.product false false false false true');
    expect(valid).not.toMatch(/¬|sorry|0 ≤ u|0 ≤ v|0 < h|0 < L/u);
    const negative = trialProof(initialConditions(true));
    expect(negative).toContain('selected : ¬ (∀');
    expect(negative).toContain('.closed true true true true true');
  });
  it('checks every witness against all retained premises and the negation of the Lean conclusion', () => {
    const counts = { strict: 0, closed: 0, product: 0 };
    for (const bound of ['strict', 'closed', 'product'] as const) {
      for (let mask = 0; mask < 32; mask++) {
        const c: Conditions = { ...direct, bound };
        flags.forEach((flag, i) => (c[flag] = !!(mask & (1 << i))));
        const bad = witness(c);
        if (!bad) {
          counts[bound]++;
          continue;
        }
        const [L, h, u, v] = bad;
        const denominator = 1 - h * L;
        expect({ strict: h < 1 / L, closed: h <= 1 / L, product: h * L < 1 }[bound]).toBe(true);
        expect(!c.positiveL || L > 0).toBe(true);
        expect(!c.positiveH || h > 0).toBe(true);
        expect(!c.nonnegativeU || u >= 0).toBe(true);
        expect(!c.nonnegativeV || v >= 0).toBe(true);
        expect(!c.prior || u <= v + h * L * u).toBe(true);
        expect(u).toBeGreaterThan(denominator === 0 ? 0 : v / denominator);
      }
    }
    expect(counts).toEqual({ strict: 12, closed: 0, product: 16 });
  });
});

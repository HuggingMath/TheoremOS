import { describe, expect, it } from 'vitest';
import { meshSample } from '../scripts/first-review/paperMesh';
import { appendix, applyChanges, meshClaims, meshDeclarations, reviewFixed } from '../scripts/first-review/fixedMesh';

const [general, square] = meshClaims(meshSample).claims;
const quadratic = [
  'theorem counts (N : ℕ) (ε : ℝ) :',
  '  let h := 1 / (N : ℝ)',
  '  let q : ℝ → ℝ := fun x => x ^ 2',
  '  let err := trapezoidal_error q 0 1 N',
  '  err = h ^ 2 / 6 ∧ (|err| ≤ ε ↔ h ≤ Real.sqrt (6 * ε)) := by sorry',
].join('\n');
const statement = [
  'lemma estimate (a b M ε : ℝ) (N : ℕ) (f : ℝ → ℝ) :',
  '  let h := (b - a) / (N : ℝ)',
  '  let err := trapezoidal_error (b := b) (f := f) (a := a) N',
  '  h ≤ Real.sqrt (12 * ε / ((b - a) * M)) ↔ |err| ≤ ε := by sorry',
].join('\n');
const english = String.raw`The error is at most $\varepsilon$ provided $h\le\sqrt{12\varepsilon/((b-a)M)}$.`;
const compare = (lean: string, claim = general!) => reviewFixed(claim, meshDeclarations(lean)[0]!);

describe('frozen source and Lean statements', () => {
  it('recognizes the directions and positions of the two TeX claims', () => {
    expect([general?.direction, square?.direction]).toEqual(['sufficient', 'equivalent']);
    expect(meshSample.slice(square!.at.start, square!.at.end)).toBe(square?.at.text);
    expect(meshClaims(meshSample.replace('Longrightarrow', 'Longleftarrow')).claims[0]?.direction).toBe('converse');
  });
  it('separates fidelity to the original from validity of the converse', () => {
    const a = meshClaims(english).claims[0]!;
    const b = meshClaims(english.replace('provided', 'if and only if')).claims[0]!;
    expect(compare(statement, a)).toMatchObject({ order: 'same', direction: 'different' });
    expect(compare(statement, b)).toMatchObject({ order: 'same', direction: 'same', edits: [] });
    expect(meshClaims(english.replace('provided', 'only if')).claims[0]?.direction).toBe('converse');
    expect(meshClaims(english.replace('provided', 'unless')).claims).toHaveLength(0);
    expect(meshClaims(english.replace('12', '13')).claims).toHaveLength(0);
  });
  it('quotes the full English claim and skips unrelated bounds', () => {
    const passage = 'Setup.\n' + english.replace('is at', 'is\nat');
    const [first] = meshClaims(passage).claims;
    expect(first!.at).toMatchObject({ line: 2, text: passage.slice(7, -1) });
    expect(meshClaims(english.replace('error', 'cost')).claims).toHaveLength(0);
  });
  it('extracts a single appendix without stripping newlines or blank lines', () => {
    const fence = '\x60\x60\x60';
    const lean = statement.replaceAll('\n', '\r\n') + '\r\n\r\n';
    const input = english + '\r\n' + fence + 'lean4\r\n' + lean + fence + '\r\n';
    expect(appendix(input)).toEqual({ source: english + '\r\n', lean });
    expect(appendix(input + input)).toBeUndefined();
    expect(appendix(input.split(lean)[0]!)).toBeUndefined();
  });
  it('resolves a named step hypothesis in its own theorem only', () => {
    const head = 'theorem guarantee (a b M ε : ℝ) (N : ℕ) (f : ℝ → ℝ)';
    const condition = ' (hstep : (b - a) / (N : ℝ) ≤\n Real.sqrt (12 * ε / ((b - a) * M)))';
    const end = ' : |trapezoidal_error f N a b| ≤ ε := by sorry';
    const [first, last] = meshDeclarations(head + end + '\n' + head + condition + end);
    expect(first!.relation).toBeUndefined();
    expect(last!.relation).toMatchObject({ line: 2, direction: 'sufficient' });
    expect(last!.relation?.text).toContain('|trapezoidal_error f N a b| ≤ ε');
    expect(compare(head + condition.replace('12', '24') + end).direction).toBe('unknown');
  });
  it('recognizes real and natural type names, an explicit err type and ASCII arrows', () => {
    const typed = statement.replaceAll('ℝ', 'Real').replace('let err', 'let err : Real').replace('↔', '<->');
    expect(applyChanges(typed, compare(typed).edits)).toBe(typed.replace('<->', '->'));
  });
  it('keeps the decision tied to the precise statement under duplicate names', () => {
    const src = ['namespace A', statement, 'end A', '', 'namespace B', statement, 'end B'].join('\n');
    const entries = meshDeclarations(src);
    expect(entries.map(d => d.heading.qualifiedName)).toEqual(['A.estimate', 'B.estimate']);
    const patch = reviewFixed(general!, entries[1]!).edits;
    const i = src.lastIndexOf('↔');
    expect(applyChanges(src, patch)).toBe(src.slice(0, i) + '→' + src.slice(i + 1));
  });
  it('keeps comments, a BOM, CRLF and unrelated declarations byte for byte', () => {
    const text =
      '\uFEFF-- 😀\r\n' +
      [quadratic, statement, 'lemma untouched : True := by trivial', '']
        .join('\n')
        .replaceAll('\n', '\r\n')
        .replace('q 0 1 N', 'q 0 /- 0 /- 1 -/ N -/ 1 N');
    const ds = meshDeclarations(text);
    const a = reviewFixed(square!, ds[0]!);
    const b = reviewFixed(general!, ds[1]!);
    expect(ds[0]!.call?.line).toBe(5);
    expect(a).toMatchObject({ order: 'different', direction: 'same' });
    expect(applyChanges(text, b.edits)).toBe(text.replace('↔ |err|', '→ |err|'));
    const clean = applyChanges(text, [...b.edits, ...a.edits]);
    expect(clean).toBe(text.replace('q 0 /-', 'q N /-').replace('-/ 1 N', '-/ 0 1').replace('↔ |err|', '→ |err|'));
    expect(compare(clean, square!).edits).toEqual([]);
  });
  it('does not infer evidence from the proof, strings or comments', () => {
    const ghost =
      'theorem ghost : True := by\n  -- trapezoidal_error q 0 1 N\n  let s := "trapezoidal_error f N a b"\n  trivial';
    expect(compare(ghost)).toMatchObject({ order: 'unknown', direction: 'unknown', edits: [] });
    const inProof = statement.replace('by sorry', 'by\n  have h := trapezoidal_error q N 0 1\n  sorry');
    expect(compare(inProof).edits).toHaveLength(1);
  });
  it('accepts named arguments in different orders and rejects repeated names', () => {
    expect(compare(statement).order).toBe('same');
    expect(compare(statement.replace('(a := a)', '(b := a)'))).toMatchObject({ order: 'unknown', edits: [] });
  });
  it('requires a recognizable pairing before suggesting a change', () => {
    expect(compare(quadratic)).toMatchObject({ direction: 'unknown', order: 'unknown', edits: [] });
    expect(compare(quadratic.replace('x ^ 2', 'x ^ 4'), square!).edits).toEqual([]);
    expect(compare(statement.replace('12 *', '13 *')).edits).toEqual([]);
    expect(compare(statement.replace(' (b := b)', ' (b := (b+1))')).edits).toEqual([]);
    expect(compare(statement.replace('↔', '→')).edits).toEqual([]);
  });
  it('preserves comments containing the same operator', () => {
    const src = statement.replace('↔', '/- ↔ -/ ↔');
    expect(applyChanges(src, compare(src).edits)).toBe(src.replace('-/ ↔', '-/ →'));
  });
  it('rejects stale and overlapping changes', () => {
    const edits = compare(statement).edits;
    expect(() => applyChanges(statement.replace('↔', '→'), edits)).toThrow();
    expect(() => applyChanges(statement, [...edits, ...edits])).toThrow();
  });
});

import { describe, it, expect } from 'vitest';
import { evaluate, pointText } from '../scripts/first-review/affine';
import {
  affected,
  auditArgument,
  citationDraft,
  endpointDraft,
  parseArgument,
  reviseStep,
  suggestion,
} from '../scripts/first-review/argument';
import { argumentCertificate, argumentReport, substitutions, summary } from '../scripts/first-review/argumentEvidence';

function review(source: string) {
  const parsed = parseArgument(source);
  if ('error' in parsed) throw Error(JSON.stringify(parsed));
  return auditArgument(parsed);
}
const original = review(endpointDraft);
const gap = review(citationDraft);
const zh = (cn: string) => cn;

describe('Proof by cited lines', () => {
  it('retains a correct conclusion while the endpoint refutes its intermediate claim', () => {
    expect(original.theorem.verdict.status).toBe('valid');
    expect(original.first?.step.line).toBe(4);
    const r = original.first!.evidence!;
    if (r.verdict.status !== 'false') throw Error();
    expect(pointText(r.verdict.point)).toBe('s = -1');
    const point = r.verdict.point;
    expect(r.given.every(h => evaluate(h, point)!.ok)).toBe(true);
    expect(r.cuts.map(c => c.text)).toEqual(['s > -1']);
    expect(substitutions(original, r, original.first).map(v => v.values)).toEqual([
      '-1 ≥ -1',
      '-1 ≤ 1',
      '2 ≥ 0',
      '0 > 0',
    ]);
  });
  it('suspends exactly the affected branch, including indirect references', () => {
    expect(original.rows.map(r => r.status)).toEqual(['valid', 'refuted', 'blocked', 'valid', 'blocked']);
    expect(affected(original.rows, 4)).toEqual([5, 7]);
    expect(original.rows.at(-1)?.blocked).toEqual([5]);
    expect(original.rows[2]?.evidence).toBeUndefined();
  });
  it('changes only the comparison and composes verified lines in the submitted order', () => {
    const improved = suggestion(original, original.first!)!.result;
    expect(improved.draft.source).toBe(endpointDraft.replace('s > 0', 's ≥ 0'));
    expect(improved.first).toBeUndefined();
    expect(argumentCertificate(original)).toContain('namespace Line4\n\ntheorem selected : ¬');
    expect(argumentCertificate(original)).not.toMatch(/manuscript|namespace Line5/u);
    const lean = argumentCertificate(improved);
    expect(lean).toContain('have _h5 := Line5.selected v_s _h4');
    expect(lean).toContain('exact Line7.selected v_s _h5 _h6');
    expect(lean).not.toMatch(/\b(sorry|admit|axiom|unsafe)\b/u);
  });
  it('distinguishes a citation witness from a counterexample to the theorem', () => {
    expect(gap.first!.status).toBe('gap');
    expect(gap.first!.extra?.verdict.status).toBe('valid');
    const points = substitutions(gap, gap.first!.evidence!, gap.first);
    expect(points.map(p => [p.missing, p.ok])).toEqual([
      [true, false],
      [false, true],
      [false, false],
    ]);
    expect(gap.first!.missing).toEqual([1]);
    const fixed = suggestion(gap, gap.first!)!.result;
    expect(fixed.first).toBeUndefined();
    expect(fixed.draft.source).toBe(citationDraft.replace('[2]', '[2,1]'));
    expect(argumentCertificate(fixed)).toContain('Line3.selected v_x v_y _h1 _h2');
  });
  it('chooses the fewest additional references, preferring earlier lines', () => {
    const a = review('x≤1\ny≤2\nx+y≤3\n2x+2y≤6\nz≤0\n→ x+y+z≤3 [5]\n⇒ 2x+2y+2z≤6 [6]');
    expect(a.first!.missing).toEqual([3]);
    const b = review('x≤1\ny≤2\nz≤0\n→ x+y+z≤3 [3]\n⇒ x+y+z≤4 [4]');
    expect(b.first!.missing).toEqual([1, 2]);
    expect(suggestion(b, b.first!)!.result.first).toBeUndefined();
  });
  it('allows adding a citation to a verified lemma without adding a premise', () => {
    const a = review('x≤1\ny≤2\nz≤0\n→ x+y≤3 [1,2]\n→ x+y+z≤3 [3]\n⇒ x+y+z≤4 [5]');
    expect(a.first!.missing).toEqual([4]);
  });
  it('handles a missing citation on the final line but locks the conclusion', () => {
    const a = review('x≤1\ny≤2\n→ x≤2 [1]\n⇒ x+y≤4 [3]');
    expect(a.first!.missing).toEqual([2]);
    expect(reviseStep(a.draft, a.first!.step, 'x+y≤5 [3,2]')).toBeUndefined();
    expect(reviseStep(a.draft, a.first!.step, 'x+y≤4 ∧ y≤2 [3,2]')).toBeUndefined();
    expect(suggestion(a, a.first!)!.result.first).toBeUndefined();
  });
  it('preserves a BOM, blank lines, indentation, trailing spaces and mixed endings', () => {
    const s = '\ufeffx <= 1\r\n\r\n  ->  x < 1   [1]  \r=> x <= 1 [3]\n';
    const a = review(s);
    expect(a.first!.step.line).toBe(3);
    expect(suggestion(a, a.first!)!.result.draft.source).toBe(s.replace('x < 1', 'x ≤ 1'));
  });
  it('shows the next issue after a local repair and never assumes a false step', () => {
    const a = review('x≤1\n→ x<1 [1]\n→ x<1 [2]\n⇒ x≤2 [3]');
    const b = suggestion(a, a.first!)!.result;
    expect(b.first?.step.line).toBe(3);
    expect(b.first?.status).toBe('refuted');
    expect(suggestion(b, b.first!)!.result.first).toBeUndefined();
  });
  it('checks every earlier verified claim when a local witness violates a premise', () => {
    const a = review('x≥0\nx≤3\n→ x<1 [2]\n⇒ x≤3 [2]');
    const ev = a.first!.evidence!;
    expect(ev.given).toHaveLength(2);
    expect(ev.verdict.status).toBe('false');
    expect(substitutions(a, ev, a.first).map(v => v.ok)).toEqual([true, true, false]);
    expect(suggestion(a, a.first!)).toBeUndefined();
    expect(a.rows.at(-1)?.status).toBe('valid');
  });
  it('does not treat an irrelevant false claim as a complete proof', () => {
    const a = review('x=1\n→ 0=1\n⇒ x=1 [1]');
    expect(a.first?.step.line).toBe(2);
    expect(argumentCertificate(a)).not.toContain('theorem manuscript');
    expect(reviseStep(a.draft, a.first!.step, 'x=1 [1]')?.first).toBeUndefined();
    expect(reviseStep(a.draft, a.first!.step, 'x=x\n→ x=x')).toBeUndefined();
  });
  it('detects a false theorem even when the last line is pending', () => {
    const a = review('x≥0\n→ x>0\n⇒ x>0');
    expect(a.theorem.verdict.status).toBe('false');
    expect(a.rows.at(-1)?.status).toBe('blocked');
    const b = suggestion(a, a.first!)!.result;
    expect(b.first!.step.final).toBe(true);
    expect(suggestion(b, b.first!)).toBeUndefined();
  });
  it('stops on incompatible premises', () => {
    const a = review('x≥0\nx<0\n→ x=1\n⇒ x=0');
    expect(a.theorem.verdict.status).toBe('empty');
    expect(a.rows).toHaveLength(0);
    expect(argumentCertificate(a)).not.toContain('manuscript');
    expect(summary(a, zh)).toContain('冲突');
  });
  it('supports real identities without premises and exact fractions', () => {
    const a = review('-> x/2 + x/2 = x\n=> 2x = x+x [1]');
    expect(a.first).toBeUndefined();
    expect(a.theorem.verdict.status).toBe('valid');
  });
  it('rejects duplicate, unknown, self, future and blank line references', () => {
    for (const ref of ['1,1', '2', '4', '3', '9', '01', '0', '1,', '']) {
      expect(parseArgument('x=1\n\n→ x=1 [' + ref + ']\n⇒ x=1')).toEqual({ error: 'reference', line: 3 });
    }
  });
  it('never skips malformed steps or unsupported mathematics', () => {
    for (const s of [
      '→ x*y≥0',
      '→ x/0<1',
      '→ x+z+y+a=2',
      '→ (x) =',
      '→ x=0 ∧ x=1',
      '→ x=1 [a]',
      '→ x<2\nx<3',
      '⇒ x<3',
      'x=1',
    ])
      expect(parseArgument('x=1\n' + s + '\n⇒ x=1')).toHaveProperty('error');
    expect(parseArgument('x=1\n'.repeat(8) + '→ x=1\n⇒ x=1')).toHaveProperty('error', 'size');
    expect(parseArgument('→ x=x\n⇒ x=x ∧ x=x ∧ x=x ∧ x=x')).toHaveProperty('error', 'size');
  });
  it('reports exact sources, rejected assignments and dependencies', () => {
    const md = argumentReport(endpointDraft, original, zh);
    expect(md).toContain('0 > 0');
    expect(md).toContain('0 ≥ 0 ∧ 1 ≥ 0');
    expect(md).toContain('L5, L7');
    const revised = argumentReport(endpointDraft, suggestion(original, original.first!)!.result, zh);
    expect(revised).toContain('1 + s > 0');
    expect(revised).toContain('1 + s ≥ 0');
  });
});

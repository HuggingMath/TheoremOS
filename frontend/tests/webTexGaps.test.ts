import { describe, expect, it } from 'vitest';
import { pointText } from '../scripts/first-review/affine';
import { parseArgument } from '../scripts/first-review/argument';
import { gapExample } from '../scripts/first-review/gapExamples';
import { readTex, proposeTex, siteOf, locationText } from '../scripts/first-review/texProof';
import { explainOmission, expandOmission, reasoning, explanationText } from '../scripts/first-review/texGaps';
import { texReport, texCertificate } from '../scripts/first-review/texEvidence';

const raw = String.raw;
const passage = (
  statement: string,
  proof = 'Clearly, the result follows.',
) => raw`\begin{theorem}${statement}\end{theorem}
\begin{proof}${proof}\end{proof}`;
function check(s = gapExample, which = 0) {
  const { reading: r, issue } = readTex(s, which);
  if (!r) throw Error(JSON.stringify(issue));
  const row = r.audit.rows[0]!;
  const note = explainOmission(r, row);
  return { r, row, note, edit: expandOmission(r, row, note) };
}
const chain = 'If $x+y<=5$, $y>=z$ and $z>=2$, then $x<=3$.';

describe('LaTeX omission cues', () => {
  it('locates a prose-only proof and checks an actual weighted sum', () => {
    const { r, row, note, edit } = check();
    expect(row.step.final).toBe(true);
    expect(row.step.refs).toEqual([1, 2]);
    expect(locationText(edit!.point)).toBe('L15:1');
    expect(note?.proofs[0]!.bounds[0]!.parts.map(t => t.factor)).toEqual(['1', '3']);
    expect(reasoning(r, note!, cn => cn)).toContain('2x ≤ 6');
    expect(edit?.change.after).toContain('2x+3y-3y \\leq 9-3');
    expect(edit?.next.audit.rows.map(v => v.step.refs)).toEqual([[1, 2], [3]]);
    expect(edit?.next.audit.first).toBeUndefined();
    expect(check(edit!.next.source).note).toBeUndefined();
    expect(texCertificate(edit!.next)).toContain('Line4.selected v_x v_y _h3');
    expect(texReport(r, (_, en) => en)).toContain(edit!.change.after);
  });
  it('uses one sufficient premise per weight and leaves a concise proof alone', () => {
    const { r, note, edit } = check(gapExample, 1);
    expect(note?.direct).toBe(true);
    expect(note?.proofs.map(p => p.ids)).toEqual([[1], [2]]);
    expect(edit).toBeUndefined();
    expect(texReport(r, cn => cn)).toContain('可直接推出');
    expect(texCertificate(r)).toContain('theorem manuscript');
  });
  it('requires the missing premise before expanding, and preserves dependencies', () => {
    const { r, row, edit, note } = check(gapExample, 2);
    expect(row.status).toBe('gap');
    expect(row.missing).toEqual([3]);
    expect([note, edit]).toEqual([undefined, undefined]);
    const fixed = proposeTex(r, row)!;
    expect(fixed.point.line).toBe(36);
    const preview = check(fixed.next.source, 2).edit!;
    expect(preview.change.after).toContain('x+y-y+z-z \\leq 5-2');
    expect(preview.next.audit.rows.map(v => v.step.refs)).toEqual([[1, 2, 3], [4], [5], [6]]);
    expect(siteOf(preview.next, 5).label).toBe('eq:upper');
    expect(preview.next.audit.first).toBeUndefined();
  });
  it('distinguishes a refuted step from a false theorem', () => {
    for (const which of [3, 4]) {
      const { r, row, note, edit } = check(gapExample, which);
      expect(row.status).toBe('refuted');
      expect(r.audit.theorem.verdict.status).toBe(which === 3 ? 'valid' : 'false');
      const v = row.evidence!.verdict;
      expect(v.status === 'false' && pointText(v.point)).toBe(which === 3 ? 's = -1' : 's = -2');
      expect([note, edit]).toEqual([undefined, undefined]);
      expect(texCertificate(r)).not.toContain('theorem manuscript');
      expect(!!proposeTex(r, row)).toBe(which === 3);
    }
  });
  it('uses the smallest sufficient subset, even when greedy removal would keep two', () => {
    const { row, note } = check(passage('If $x+y<=3$, $y>=0$ and $x<=2$, then $x<=3$.'));
    expect(row.evidence?.kept).toHaveLength(2);
    expect(note?.proofs[0]!.ids).toEqual([3]);
    expect(note?.direct).toBe(true);
  });
  it('respects an explicit sufficient pair instead of a shorter uncited proof', () => {
    const source = gapExample
      .replace('Then $x\\leq 3$.', 'Also $x<2$. Then $x\\leq 3$.')
      .replace(
        'By a standard argument, the result follows.',
        'Clearly, the result follows from \\eqref{eq:mix} and \\eqref{eq:lower}.',
      );
    const { note, edit } = check(source);
    expect(note?.proofs[0]!.ids).toEqual([1, 2]);
    expect(edit?.next.audit.rows[0]!.step.refs).toEqual([1, 2]);
  });
  it('checks the references in a closing sentence, including a missing reference', () => {
    const s = gapExample.replace(
      'By a standard argument, the result follows.',
      'Clearly, the result follows from \\eqref{eq:mix}.',
    );
    const { r, row } = check(s);
    expect(row.status).toBe('gap');
    expect(proposeTex(r, row)?.next.audit.first).toBeUndefined();
    expect(readTex(s.replace('from \\eqref{eq:mix}', 'from \\eqref{unknown}')).issue?.reason).toBe('citation');
  });
  it('preserves a strict inequality after canceling variables', () => {
    const { edit } = check(passage('If $x+y<4$ and $y>=1$, then $x<3$.', 'Clearly, $x<3$.'));
    expect(edit?.change.after).toContain('x+y-y < 4-1');
    expect(edit?.next.audit.rows[1]!.step.refs).toEqual([3]);
  });
  it('clears rational denominators before weighting and adding', () => {
    const { edit, note } = check(passage('If $x/2+y/2<=3$ and $y>=1$, then $x<=5$.'));
    expect(note?.proofs[0]!.bounds[0]!.sum).toBe('2x ≤ 10');
    expect(edit?.next.audit.first).toBeUndefined();
    expect(edit).toBeDefined();
  });
  it('cancels opposite copies of the same equation before combining', () => {
    const { note, edit } = check(passage('If $x+y=6$ and $x-y=2$, then $x=4$.'));
    expect(note?.proofs[0]!.bounds.map(b => b.sum)).toEqual(['2x = 8']);
    expect(edit?.change.after).toContain('x+y+x-y = 6+2');
    const difference = check(passage('If $x+y=6$ and $x-y=2$, then $y=2$.', 'Clearly, $y=2$.'));
    expect(difference.edit?.change.after).toContain('x+y-x+y = 6-2');
    expect(difference.edit?.next.audit.first).toBeUndefined();
  });
  it('keeps both directions when a squeeze supplies the equality', () => {
    const { note, edit } = check(passage('If $x>=4$ and $x<=4$, then $x=4$.'));
    expect(note?.proofs[0]!.bounds.map(b => b.sum)).toEqual(['x ≤ 4', '−x ≤ -4']);
    expect(explanationText(note!, cn => cn)).toContain('分别核对');
    expect(explanationText(note!, (_, en) => en)).toContain('separately');
    expect(edit).toBeUndefined();
  });
  it('handles Chinese and preserves comment, BOM, indentation and mixed endings', () => {
    const s = '\ufeff% Clearly, $x<1$.\r\n' + passage(chain, '\r\n  显然可得结论。 % tail\n');
    const { edit } = check(s);
    expect(edit?.change.before).toBe('显然可得结论。');
    expect(edit?.change.after).toContain('结论得证。');
    expect(edit?.next.source).toEqual(s.replace('显然可得结论。', edit!.change.after));
    expect(check(passage(chain, '由标准论证可得$x<=3$。')).edit?.next.source).toContain('由此式可得$x<=3$');
  });
  it('keeps interior comments when a cue spans multiple lines', () => {
    const { edit, note } = check(passage(chain, 'Clearly, % source\n the result follows.'));
    expect(note?.direct).toBe(false);
    expect(edit).toBeUndefined();
  });
  it('detects a cue between formulas and keeps later steps', () => {
    const r = readTex(passage(chain, '$x+y<=5$. By a standard argument, we have $x<=3$. Thus $x<=3$.')).reading!;
    const p = expandOmission(r, r.audit.rows[1]!)!;
    expect(p.next.audit.rows).toHaveLength(5);
    expect(p.next.audit.first).toBeUndefined();
    expect(p.next.source).toContain('$x<=3$. Thus $x<=3$.');
  });
  it('skips cues in comments and rejects unsupported text-only arguments', () => {
    for (const body of [
      'Proof omitted.',
      '% Clearly, the result follows.\n',
      'Clearly, the proof is wrong.',
      'Clearly, the result follows by Theorem A.',
      'Clearly, the result follows from @.',
      '显然不成立。',
      'Clearly, the result follows if x is positive.',
    ])
      expect(readTex(passage(chain, body)).issue).toBeDefined();
    expect(check(passage(chain, '% Clearly,\n$x<=3$.')).note).toBeUndefined();
    expect(parseArgument('x≤1\n⇒ x≤2')).toHaveProperty('error', 'incomplete');
  });
  it('halts at inconsistent premises, blocked links and unsupported formulas', () => {
    const conflict = readTex(passage('If $x<0$ and $x>=0$, then $x=1$.')).reading!;
    expect(conflict.audit.rows).toHaveLength(0);
    expect(readTex(passage(chain, 'Clearly, $xy<=3$.')).issue).toBeDefined();
    const blocked = readTex(passage(chain, '$x<3$. Clearly, $x<=3$.')).reading!;
    expect(blocked.audit.rows[1]?.status).toBe('blocked');
    expect(explainOmission(blocked, blocked.audit.rows[1]!)).toBeUndefined();
  });
  it('never writes past the comparison limit', () => {
    const { note, edit } = check(
      passage('If $x+y<=3$, $y>=0$, $y<=4$, $y<=5$, $y<=6$, $y<=7$, $y<=8$ and $y<=9$, then $x<=3$.'),
    );
    expect(note?.proofs[0]!.ids).toEqual([1, 2]);
    expect(edit).toBeUndefined();
  });
  it('checks cancellation in both directions, including strict bounds and negative constants', () => {
    for (const sign of [1, -1])
      for (const scale of [1, 2, 5])
        for (const start of [-2, 0, 1])
          for (const weak of [true, false]) {
            const lhs = sign === 1 ? 'x+' + scale + 'y' : 'x-' + scale + 'y';
            const cmp = weak ? '\\leq ' : '<';
            const condition = sign === 1 ? 'y\\geq ' : 'y\\leq ';
            const statement =
              'If $' +
              lhs +
              cmp +
              '7$ and $' +
              condition +
              start +
              '$, then $x' +
              cmp +
              (7 - sign * scale * start) +
              '$.';
            const { edit, note } = check(passage(statement));
            expect(note?.proofs[0]?.bounds[0]?.strict).toBe(!weak);
            expect(edit?.next.audit.rows.map(v => v.status)).toEqual(['valid', 'valid']);
          }
  });
  it('shows a proof without rewriting citations outside the cue', () => {
    const s = gapExample.replace(
      'By a standard argument, the result follows.',
      'Clearly, $x\\leq 3$ by \\eqref{eq:mix} and \\eqref{eq:lower}.',
    );
    const { note, edit } = check(s);
    expect(note?.direct).toBe(false);
    expect(edit).toBeUndefined();
  });
  it('requires each expanded line to leave a valid continuation', () => {
    const s = passage(chain, 'Clearly, $x<=3$. Thus $x<3$.');
    const { r, note, edit } = check(s);
    expect(r.audit.first?.status).toBe('refuted');
    expect(note?.direct).toBe(false);
    expect(edit).toBeUndefined();
  });
  it('accepts a tautology without adding a spurious citation', () => {
    const { note, row } = check(passage('$x=x$.', '显然可得结论。'));
    expect(row.step.refs).toEqual([]);
    expect(note?.direct).toBe(true);
    expect(note?.proofs[0]!.ids).toEqual([]);
  });
});

import { describe, it, expect } from 'vitest';
import { exampleTex } from '../scripts/first-review/texExamples';
import { readTex, proposeTex, locationText, siteOf } from '../scripts/first-review/texProof';
import { texCertificate, texReport } from '../scripts/first-review/texEvidence';
import { pointText } from '../scripts/first-review/affine';

const proof = (statement: string, body: string) =>
  '\\begin{theorem}' + statement + '\\end{theorem}\n\\begin{proof}' + body + '\\end{proof}';
function checked(source: string, which = 0) {
  const { reading, issue } = readTex(source, which);
  if (!reading) throw Error(JSON.stringify(issue));
  return reading;
}
function fix(source: string, which = 0) {
  const r = checked(source, which);
  return proposeTex(r, r.audit.first!)!;
}
const base = checked(exampleTex);
const gap = checked(exampleTex, 1);
const revised = fix(exampleTex).next;

describe('LaTeX proof review', () => {
  it('pairs separate theorem and lemma proofs with their original environments', () => {
    const doc = readTex(exampleTex);
    expect(doc.blocks.map(b => [b.kind, b.line])).toEqual([
      ['theorem', 7],
      ['lemma', 28],
      ['lemma', 44],
    ]);
    expect(base.audit.theorem.verdict.status).toBe('valid');
    expect(base.audit.rows.map(r => r.status)).toEqual(['valid', 'refuted', 'blocked', 'valid', 'blocked']);
    expect(base.audit.rows.at(-1)?.step.refs).toEqual([5, 6]);
    expect(siteOf(base, 4).line).toBe(21);
    expect(base.targets).toHaveLength(2);
  });
  it('maps a strict step to one original token with an endpoint witness', () => {
    const verdict = base.audit.first!.evidence!.verdict;
    if (verdict.status !== 'false') throw Error('Missing witness');
    expect(pointText(verdict.point)).toBe('s = -1');
    const p = fix(exampleTex);
    expect(locationText(p.point)).toBe('L21:8');
    expect(p.change.before).toBe('>');
    expect(p.next.source).toBe(exampleTex.replace('1+s &>', '1+s &\\geq'));
    expect(p.next.audit.first).toBeUndefined();
    expect(checked(p.next.source, 1).audit.first!.status).toBe('gap');
  });
  it('locates a missing citation in prose separately from the formula it supports', () => {
    expect(gap.audit.first?.missing).toEqual([1]);
    const p = fix(exampleTex, 1);
    expect(siteOf(gap, 3).line).toBe(39);
    expect(locationText(p.point)).toBe('L37:16');
    expect(p.next.source).toBe(exampleTex.replace('By \\ref{eq:sum}', 'By \\ref{eq:sum}, \\ref{eq:positive}'));
    expect(p.next.audit.first).toBeUndefined();
  });
  it('retains eqref style inside an alignment annotation', () => {
    const input = exampleTex
      .replace('By \\ref{eq:sum}, we have', '')
      .replace('  x\\leq 3.', '  x\\leq 3 \\quad\\text{by \\eqref{eq:sum}}.');
    const p = fix(input, 1);
    expect(p.change.after).toBe(', \\eqref{eq:positive}');
    expect(p.next.audit.first).toBeUndefined();
  });
  it('rechecks nested aligned environments after cumulative edits', () => {
    const second = fix(revised.source, 1);
    const third = fix(second.next.source, 2);
    expect(third.point.line).toBe(50);
    expect(third.next.source).toBe(second.next.source.replace('x &< 1', 'x &\\leq 1'));
    for (const i of [0, 1, 2]) expect(checked(third.next.source, i).audit.first).toBeUndefined();
  });
  it('preserves comments, BOM, blank lines and mixed endings', () => {
    const raw =
      '\ufeff% \\begin{proof} \\label{eq:l}\r\n' +
      exampleTex.replaceAll('\n', '\r\n').replace('  1+s &>', '%  1+s &> 0\n  1+s &>');
    const edit = fix(raw);
    expect(edit.point.line).toBe(23);
    expect(edit.next.source).toBe(raw.replace('\n  1+s &>', '\n  1+s &\\geq'));
  });
  it('keeps the character after a TeX command separate from its name', () => {
    const s = proof('If $x\\leq y$, then $2x\\leq 2y$.', '$x<y$. Thus $2x\\leq 2y$.');
    expect(fix(s).next.source).toBe(s.replace('x<y', 'x\\leq y'));
  });
  it('reads one-line implications and chained premises, with exact fractions', () => {
    const s = proof('$-1\\le s\\le 1 \\implies \\frac{1+s}{2}\\ge 0$', '$1+s\\ge0$.');
    const r = checked(s);
    expect(r.audit.draft.premises).toHaveLength(2);
    expect(r.audit.first).toBeUndefined();
  });
  it('uses the last formula at the end, and exposes an insufficient closing argument', () => {
    const a = checked(proof('If $x\\le1$, then $x\\le 2$.', '$x=x$.'));
    expect(a.implicitEnd).toBe(true);
    expect(a.audit.first?.step.final).toBe(true);
    expect(a.audit.first?.status).toBe('gap');
    expect(proposeTex(a, a.audit.first!)).toBeUndefined();
  });
  it('does not silently supply unlabeled assumptions or missing external references', () => {
    const raw = exampleTex.replace('\\label{eq:positive}', '');
    expect(checked(raw, 1).audit.first?.status).toBe('gap');
    expect(fix(raw, 1)).toBeUndefined();
    expect(readTex(exampleTex.replace('\\ref{eq:sum}', '\\ref{unknown}'), 1).issue?.reason).toBe('citation');
  });
  it('rejects forward, circular and duplicate names', () => {
    for (const name of ['eq:l', 'eq:b'])
      expect(readTex(exampleTex.replace('\\eqref{eq:lower}', '\\eqref{' + name + '}')).issue?.reason).toBe('order');
    expect(readTex(exampleTex.replace('eq:positive', 'eq:lower')).issue?.reason).toBe('label');
    expect(
      readTex(exampleTex.replace('\\begin{align}', '\\begin{align*}').replace('\\end{align}', '\\end{align*}')).issue
        ?.reason,
    ).toBe('label');
  });
  it('declines to check an exercise sheet, partial pair or ambiguous statement automatically', () => {
    for (const s of [
      '\\[x<2\\]',
      exampleTex.slice(0, exampleTex.indexOf('\\end{proof}')),
      proof('$x>2$. $x>1$.', '$x>1$.'),
      proof('$x=x$', 'Proof omitted.'),
    ])
      expect(readTex(s).issue).toBeDefined();
  });
  it('blocks unsupported mathematics, branches and unpaired math delimiters', () => {
    for (const body of [
      '$x^2>0$',
      '$x/y>0$',
      'If $x>0$ then $x=x$.',
      '\\(x=1$',
      '\\begin{align}x=1\\end{gather}',
      '\\input{proof}',
      '$x=1\\lor y=2$',
    ])
      expect(readTex(proof('$x=x$', body)).issue).toBeDefined();
  });
  it('checks contradictory assumptions before any step', () => {
    const a = checked(proof('If $x<0$ and $x>0$, then $x=0$.', '$x=0$.'));
    expect(a.audit.theorem.verdict.status).toBe('empty');
    expect(a.audit.rows).toHaveLength(0);
    expect(texCertificate(a)).not.toContain('theorem manuscript');
  });
  it('never includes arbitrary raw LaTeX in Lean, and links decisions to physical lines', () => {
    const s = exampleTex.replace('Transport weights', 'something not in Lean');
    const code = texCertificate(checked(s));
    expect(code).not.toContain('something not in Lean');
    expect(code).toContain('-- Line4 = L21:');
    expect(code).not.toContain('theorem manuscript');
    expect(texCertificate(revised)).toContain('Line7.selected v_s _h5 _h6');
    const md = texReport(base, cn => cn);
    expect(md).toContain('L21:8');
    expect(md).toContain('0 ≥ 0 ∧ 1 ≥ 0');
    expect(texReport(gap, cn => cn)).toContain('L37:16');
  });
  it('associates an inline trailing reference with the preceding inference', () => {
    const input = exampleTex
      .replace('By \\ref{eq:sum}, we have', '')
      .replace('\\end{equation}\nMultiplying', '\\end{equation} by \\ref{eq:sum}.\nMultiplying')
      .replace('Multiplying \\eqref{eq:bound}', 'Multiplying');
    const r = checked(input, 1);
    expect(r.audit.first?.step.line).toBe(3);
    expect(r.audit.first?.missing).toEqual([1]);
    expect(proposeTex(r, r.audit.first!)!.next.audit.first).toBeUndefined();
  });
  it('treats a trailing row break in aligned as punctuation and preserves the proof', () => {
    const r = checked(exampleTex.replace('2x &\\leq 2.', '2x &\\leq 2.\\\\'), 2);
    expect(r.audit.first?.status).toBe('refuted');
    expect(r.audit.rows).toHaveLength(3);
  });
  it('refuses incomplete conditional statements and identifies a theorem counterexample', () => {
    expect(readTex(proof('If $x=1$', '$x=1$')).issue?.reason).toBe('goal');
    const r = checked(proof('If $x\\geq 0$, then $x>0$.', '$x>0$.'));
    const p = proposeTex(r, r.audit.first!)!;
    expect(p.next.audit.theorem.verdict.status).toBe('false');
    expect(p.next.audit.first?.step.final).toBe(true);
    expect(proposeTex(p.next, p.next.audit.first!)).toBeUndefined();
  });
});

import { describe, it, expect } from 'vitest';
import { gapExample } from '../scripts/first-review/gapExamples';
import { readTex } from '../scripts/first-review/texProof';
import {
  repairSample,
  reviewChain,
  revisedSource,
  chainReport,
  chainFeedback,
  chainView,
} from '../scripts/first-review/chainRepair';
const zh = (s: string) => s;
const en = (_: string, s: string) => s;
const read = (source: string, which = 0) => readTex(source, which).reading!;
const sample = read(repairSample);
const endpoint = read(gapExample, 3);
const addition = ' together with \\eqref{eq:base}';
const unused = read(String.raw`\begin{lemma}
If $x\leq 0$ and $y\leq 1$, then $x\leq 2$.
\end{lemma}
\begin{proof}
First $y\leq 2$.
Hence $x\leq 2$.
\end{proof}`);
const conflict = read(String.raw`\begin{lemma}
If $x\leq 0$ and $x>0$, then $x\leq 1$.
\end{lemma}
\begin{proof}
Thus $x\leq 1$.
\end{proof}`);
const alternative = read(String.raw`\begin{lemma}
\begin{align}
 x+y &\leq 5, \label{sum}\\
 y &\geq 3. \label{base}
\end{align}
Then $x\leq 3$.
\end{lemma}
\begin{proof}
By \eqref{base},
\begin{equation}\label{middle}
y\geq 2.
\end{equation}
By \eqref{sum}, $x\leq 3$.
\end{proof}`);
const branches = read(String.raw`\begin{lemma}
If $x\leq 0$ and $y=1$, then $x\leq 0$.
\end{lemma}
\begin{proof}
First $x+y\leq 1$.
Then $y\geq 1$.
Hence $x\leq 0$.
\end{proof}`);
const exclusive = read(String.raw`\begin{lemma}
\begin{equation}\label{a}x\leq 0\end{equation}
Then $x\leq 3$.
\end{lemma}
\begin{proof}
By \eqref{a}, $x\leq 1$.
By \eqref{a}, $x\leq 2$.
Therefore $x\leq 3$.
\end{proof}`);

describe('reviewing a chain in place', () => {
  it('distinguishes a valid theorem from the first unjustified line', () => {
    const v = reviewChain(sample, [4]);
    expect(v.r.audit.theorem.verdict.status).toBe('valid');
    expect(v.r.audit.rows.map(row => row.status)).toEqual(['gap', 'blocked', 'blocked']);
    expect(chainFeedback(v, true, null).original.first).toEqual({ line: 13, column: 3 });
    expect(chainView(v, zh).original.reason.join(' ')).toContain('x = 13/4, y = 3/2, z = 1');
  });
  it('keeps the expression, comments, labels, surrounding proofs, BOM and CRLF', () => {
    const original = '\ufeff' + gapExample.replaceAll('\n', '\r\n');
    const v = reviewChain(read(original, 2), [4]);
    expect(revisedSource(v)).toBe(original.replace('and \\eqref{eq:order}', 'and \\eqref{eq:order}' + addition));
    expect(v.r.source).toBe(original);
    expect(v.patch?.proposal.point.line).toBe(36);
  });
  it('traces two required lines through one closing implication in source order', () => {
    const v = reviewChain(sample, [5, 4]);
    expect(v.required).toEqual([4, 5]);
    expect(v.patch?.trace.links).toEqual([
      { line: 4, from: [1, 2, 3] },
      { line: 5, from: [4] },
      { line: 6, from: [5] },
    ]);
    expect(reviewChain(read(revisedSource(v)!), [4, 5]).original).toEqual(v.patch?.trace);
  });
  it('uses the target as the anchor for an implicit closing implication', () => {
    const report = chainReport(reviewChain(sample, []), zh);
    expect(report).toContain('收尾 → L8:7 2x ≤ 6');
    expect(report).toContain('从末式核对目标 L15:34');
  });
  it('identifies a second failure after the first repair without offering a finished copy', () => {
    const v = reviewChain(read(repairSample.replace('gives $2x\\leq 6$', 'gives $2x<6$')), [4]);
    expect(v.patch?.trace.status).toBe('pending');
    expect(v.patch?.proposal.next.audit.first?.step.line).toBe(5);
    expect(revisedSource(v)).toBeUndefined();
    expect(chainReport(v, zh)).toContain('首处缺口 · L15:34 · 有反例');
  });
  it('does not invent a label', () => {
    const v = reviewChain(read(repairSample.replace('\\label{eq:base}', '')), [4]);
    expect(v.patch).toBeUndefined();
    expect(chainView(v, zh).change.join('')).toContain('手动核对');
  });
  it('checks a protected strict endpoint without weakening it', () => {
    const v = reviewChain(endpoint, [3]);
    expect(v.locked).toBe(true);
    expect(revisedSource(v)).toBeUndefined();
    expect(chainReport(v, zh)).toContain('s = -1');
  });
  it('relaxes a single unprotected strict inequality and rechecks the later line', () => {
    const v = reviewChain(endpoint, [4]);
    expect(v.patch?.trace.status).toBe('complete');
    expect(revisedSource(v)).toBe(gapExample.replace('1+s>0', '1+s\\geq0'));
    expect(chainFeedback(v, false, null).edit).toBe('comparison');
  });
  it('refuses to relax an inequality when even the weak bound fails', () => {
    const v = reviewChain(read(gapExample.replace('1+s>0', '1+s>1'), 3), []);
    expect(v.patch).toBeUndefined();
  });
  it('checks only the chosen passage in a document containing other open problems', () => {
    const v = reviewChain(read(gapExample, 2), [4]);
    expect(read(revisedSource(v)!, 3).audit.first?.status).toBe('refuted');
    expect(chainFeedback(v, false, null).passage).toBe(3);
  });
  it('excludes inconsistent premises before attempting any route', () => {
    const v = reviewChain(conflict, [3]);
    expect(v.original.status).toBe('conflict');
    expect(v.patch).toBeUndefined();
    expect(chainView(v, zh).original.rows).toEqual([]);
  });
  it('preserves all goals and reports a counterexample to the statement', () => {
    const v = reviewChain(read(gapExample, 4), []);
    expect(chainFeedback(v, false, null).targets).toHaveLength(2);
    expect(chainView(v, en).direct.join(' ')).toContain('s = -2');
    expect(revisedSource(v)).toBeUndefined();
  });
  it('checks multiple goals without inventing a written step', () => {
    const v = reviewChain(read(gapExample, 1), []);
    expect(v.original.links).toEqual([{ line: 3, from: [1, 2] }]);
    expect(chainView(v, zh).direct.filter(s => s.includes('←'))).toHaveLength(2);
  });
});
describe('required proof dependencies', () => {
  it('does not confuse implicit availability with actual use', () => {
    expect(reviewChain(unused, [3]).original.status).toBe('unused');
    expect(reviewChain(unused, []).original.status).toBe('complete');
  });
  it('can use a longer irreducible support when the shortest one bypasses both checkpoints', () => {
    expect(reviewChain(branches, []).original.links[0]?.from).toEqual([1]);
    expect(reviewChain(branches, [3, 4]).original.links.find(l => l.line === 5)?.from).toEqual([3, 4]);
  });
  it('does not merge incompatible derivations of one target', () => {
    expect(reviewChain(exclusive, [2]).original.status).toBe('complete');
    expect(reviewChain(exclusive, [3]).original.status).toBe('complete');
    expect(reviewChain(exclusive, [2, 3]).original.status).toBe('unused');
  });
  it('chooses a different sufficient citation to preserve the marked proof step', () => {
    expect(reviewChain(alternative, []).patch?.proposal.change.after).toBe(', \\eqref{base}');
    const v = reviewChain(alternative, [3]);
    expect(v.patch?.proposal.change.after).toBe(', \\eqref{middle}');
    expect(v.patch?.trace.links.find(l => l.line === 4)?.from).toEqual([1, 3]);
    expect(chainView(v, zh).original.reason[0]).toContain('L11:1');
  });
  it('refuses the copy if the edit leaves a checked line unused', () => {
    const changed = alternative.source.replace('y\\geq 2.', 'y\\geq 1.');
    const v = reviewChain(read(changed), [3]);
    expect(v.patch?.trace.status).toBe('unused');
    expect(revisedSource(v)).toBeUndefined();
  });
  it('rejects stale ids, duplicate choices and synthetic closing steps', () => {
    for (const ids of [[1], [4, 4], [6], [99]]) expect(() => reviewChain(sample, ids)).toThrow('Invalid checkpoint');
  });
  it('keeps text, labels and source identifiers out of the feedback file', () => {
    const v = reviewChain(sample, [4]);
    const record = chainFeedback(v, true, 'partly');
    expect(record.required).toEqual([{ line: 13, column: 3 }]);
    expect(record.feedback).toBe('partly');
    expect(JSON.stringify(record)).not.toMatch(/eq:|Clearly|≤|\\\\|13\/4|Doubling/u);
  });
  it('keeps a separate direct proof from the original assumptions in both languages', () => {
    const v = reviewChain(alternative, [3]);
    expect(chainView(v, zh).direct[0]).toContain('L4:2');
    expect(chainView(v, en).direct[0]).not.toContain('L11:1');
    expect(chainReport(v, en)).toContain('This derivation uses all selected steps.');
  });
});

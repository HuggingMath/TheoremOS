import { describe, expect, it } from 'vitest';
import {
  impactOriginal,
  impactSample,
  impactShift,
  impactReport,
  impactIndex,
  reviewImpact,
  type Substitutions,
} from '../scripts/first-review/citationImpact';
import { lemmaSample, endpointLemmaSample } from '../scripts/first-review/lemmaSource';
const zh = (s: string) => s,
  en = (_: string, s: string) => s;
function run(
  source = impactSample,
  old = impactOriginal,
  key = '#lem:shift',
  changes: Substitutions = {},
  t = zh as (cn: string, en: string) => string,
) {
  const index = impactIndex(source, old, t);
  if (typeof index === 'string') throw Error(index);
  return reviewImpact(index, key, changes, t);
}
const states = (v: ReturnType<typeof run>) => v.entries.map(r => r.status);
const prefix = impactOriginal.slice(0, impactOriginal.indexOf('\\begin{theorem}'));
const ref = '\\ref{lem:shift}';
const numbered = impactSample
  .replaceAll('Lemma~' + ref, 'Lemma 2.1')
  .replace('Proposition~\\ref{prop:edge}', 'Proposition 4.1');
const changed = lemmaSample.replace('v \\ge 2', 'v>2');
const cited = (s: string) => s.indexOf('\\ref{lem:bound}');
const substitution = { u: 'x', v: 'y' };

describe('impact of a change to a cited statement', () => {
  it('keeps separate results for two direct uses and an indirect use', () => {
    const v = run();
    expect(v.counts).toEqual({ direct: 2, indirect: 1, needsReview: 2, unmatched: 0 });
    expect(states(v)).toEqual(['ready', 'missing', 'upstream']);
    expect(v.entries.map(e => e.prior?.status)).toEqual(['ready', 'ready', 'ready']);
    expect(v.entries[2]?.heading).toBe('Lemma 2.1 → Proposition 4.1 → Corollary 4.3');
  });
  it('preserves a true proposition while exposing a missing strict endpoint', () => {
    const r = run().entries[1]!;
    expect(r.lines.join(' ')).toContain('y = -1');
    expect(r.lines.join(' ')).toContain('-1 > -1');
    expect(r.claimFails).toBe(false);
    expect(r.claim).toContain('成立');
  });
  it('moves the missing hypothesis to the corollary when the proposition is strengthened', () => {
    const v = run(impactShift);
    expect(states(v)).toEqual(['ready', 'ready', 'missing']);
    expect(v.entries[2]?.lines.join(' ')).toContain('z = -1');
    expect(v.counts.needsReview).toBe(1);
  });
  it('recovers the original checks by restoring both conditions', () => {
    const v = run(impactOriginal, impactShift);
    expect(states(v)).toEqual(['ready', 'ready', 'ready']);
    expect(v.entries[2]?.prior?.status).toBe('missing');
  });
  it('can start a second trace from an intermediate statement', () => {
    const v = run(impactShift, impactOriginal, '#prop:edge');
    expect(states(v)).toEqual(['missing']);
    expect(v.entries[0]?.direct).toBe(true);
    expect(v.entries[0]?.u.at.line).toBe(24);
  });
  it('recomputes the statement separately from a valid application', () => {
    const v = run(impactSample.replace('then $\\frac{1+x}{2}\\geq 0', 'then $\\frac{1+x}{2}\\geq 2'));
    expect(v.entries[0]?.status).toBe('ready');
    expect(v.entries[0]?.claimFails).toBe(true);
    expect(v.counts.needsReview).toBe(3);
  });
  it('exposes a weakened conclusion, a conflict and an invalid source', () => {
    expect(run(impactSample.replace('1+u\\geq 0', '1+u\\geq -1')).entries[0]?.status).toBe('mismatch');
    expect(run(impactSample.replace('y\\geq -1', 'y\\leq -1')).entries[1]?.status).toBe('conflict');
    expect(states(run(impactSample.replace('1+u\\geq 0', '1+u>1')))).toEqual([
      'sourceFalse',
      'sourceFalse',
      'upstream',
    ]);
  });
  it('handles contradictory hypotheses at the source and at the citation', () => {
    expect(run(impactSample.replace('If $u>-1$', 'If $u>-1$ and $u<-2$')).entries[0]?.status).toBe('sourceEmpty');
    expect(run(impactSample.replace('If $y\\geq -1$', 'If $y\\geq -1$ and $y<-2$')).entries[1]?.status).toBe('empty');
  });
  it('shows the route with a broken branch even in a diamond', () => {
    const s =
      impactSample.replace('By Proposition~', 'By Lemma~' + ref + ', $1+z\\geq 0$.\nBy Proposition~') +
      '\n\\begin{theorem}[T]\\label{t} If $w>0$, then $1+w\\geq 0$.\\end{theorem}\n\\begin{proof}By \\ref{cor:half}, $\\frac{1+w}{2}\\geq 0$.\\end{proof}';
    const end = run(s).entries.at(-1)!;
    expect(end.status).toBe('upstream');
    expect(end.heading).toContain('Corollary 4.3 → T');
  });
  it('finishes a cycle and flags a forward use', () => {
    const loop = impactSample
      .replace('Lemma~' + ref + ', $1+x', '\\ref{cor:half}, $1+x')
      .replace('Proposition~\\ref{prop:edge}', '\\ref{thm:inside}');
    expect(states(run(loop, '', '#cor:half'))).toEqual(['forward', 'missing']);
    expect(run(impactSample.replace(ref, '\\ref{thm:inside}'), '', '#thm:inside').entries[0]?.status).toBe('forward');
  });
});
describe('citation identity and location', () => {
  it('includes the exact missing condition and citation in the opening summary', () => {
    const v = run();
    expect(v.attention[0]?.text).toContain('L17:10 · Proposition 4.1 · 仅凭题设缺少条件 · y > -1');
    expect(v.attention[1]?.at.line).toBe(24);
    expect(run(impactShift).attention[0]?.text).toContain('z > -1');
  });
  it('recognizes a label at the end of a statement', () => {
    const s = impactSample.replace('\\label{lem:shift}', '').replace('\\end{lemma}', '\\label{lem:shift}\\end{lemma}');
    expect(states(run(s))).toEqual(['ready', 'missing', 'upstream']);
  });
  it('checks the current draft without a baseline', () => {
    const v = run(impactSample, '');
    expect(v.before).toBeUndefined();
    expect(v.entries.every(r => !r.prior)).toBe(true);
  });
  it('recomputes UTF-16 offsets after comments, a BOM, CJK and Windows line endings', () => {
    const s = '\uFEFF% 论文 📓 ' + ref + '\r\n' + impactSample.replaceAll('\n', '\r\n');
    const v = run(s);
    expect(v.entries.map(r => r.u.at.line)).toEqual([10, 18, 25]);
    const { at, goal } = v.entries[1]!.u;
    expect(s.slice(at.start, at.end)).toBe(ref);
    expect(s.slice(goal!.at.start, goal!.at.end)).toBe('1+y\\geq 0');
    expect(v.entries[1]?.prior?.u.at.line).toBe(17);
  });
  it('tracks explicit printed numbers in either language and keeps kinds distinct', () => {
    const v = run(numbered.replaceAll('Lemma 2.1', '引理 2.1').replaceAll('Proposition 4.1', '命题 4.1'));
    expect(states(v)).toEqual(['ready', 'missing', 'upstream']);
    expect(run(numbered.replaceAll('Theorem 3.2', 'Theorem 2.1')).counts.direct).toBe(2);
  });
  it('traces by a printed number without a label', () => {
    const v = run(numbered.replace('\\label{lem:shift}', ''), '', 'lemma 2.1');
    expect(v.counts.direct).toBe(2);
  });
  it('supports starred environments and references after a formula', () => {
    const s = impactSample
      .replaceAll('{theorem}', '{theorem*}')
      .replace('By Lemma~' + ref + ', $1+x\\geq 0$', '$1+x\\geq 0$ by \\autoref{lem:shift}');
    expect(states(run(s))).toEqual(['ready', 'missing', 'upstream']);
  });
  it('rejects repeated labels and malformed proof boundaries', () => {
    for (const s of [
      prefix + impactSample,
      impactSample.replace('\\end{proof}', ''),
      impactSample.replace('\\begin{proof}', 'extra text \\begin{proof}'),
      impactSample + '\\input{other}',
    ])
      expect(typeof impactIndex(s, '', zh)).toBe('string');
  });
  it('finds missing sources and marks dependent citations for review', () => {
    const v = run(impactSample.slice(impactSample.indexOf('\\begin{theorem}')));
    expect(states(v)).toEqual(['absent', 'absent', 'upstream']);
    expect(v.root.now).toBeUndefined();
  });
  it('keeps earlier uses that disappeared from the trace', () => {
    const v = run(impactSample.replace('By Lemma~' + ref + ', $1+y', 'Adding one gives $1+y'));
    expect(v.counts).toMatchObject({ direct: 1, indirect: 0, unmatched: 2 });
    expect(v.earlier[1]).toContain('Corollary 4.3');
  });
  it('does not merge repeated identical citations after movement', () => {
    const s = impactSample.replace('Hence $\\frac{1+x}', 'By ' + ref + ', $1+x\\geq 0$. Hence $\\frac{1+x}');
    const v = run(s);
    expect(v.counts.direct).toBe(3);
    expect(v.counts.unmatched).toBe(1);
    expect(v.entries[0]?.prior).toBeUndefined();
  });
  it('leaves a joint reference and a multi-formula sentence for review', () => {
    const joint = impactSample.replace(ref, '\\cref{lem:shift,prop:edge}');
    expect(run(joint).entries[0]?.status).toBe('manual');
    expect(run(impactSample.replace('$1+x\\geq 0$.', '$1+x\\geq 0$ and $x>0$.')).entries[0]?.status).toBe('manual');
  });
  it('declines to guess at unsupported semantics and conditionals', () => {
    for (const replacement of [
      'If $x\\geq 0$, $1+x\\geq 0$',
      '$x^2>0$',
      'the conclusion follows',
      'not $1+x\\geq 0$',
    ]) {
      expect(run(impactSample.replace('$1+x\\geq 0$', replacement)).entries[0]?.status).toBe('manual');
    }
    expect(run(impactSample.replace('If $x', 'If positive $x')).entries[0]?.status).toBe('manual');
  });
  it('ignores a label attached to a local equation and text outside the proof', () => {
    const s =
      impactSample.replace('Hence $', 'Using \\ref{eq:x}, $').replace('$1+x\\geq 0$.', '$1+x\\geq 0$. \\label{eq:x}') +
      '\nSee ' +
      ref +
      '.';
    const idx = impactIndex(s, '', zh);
    if (typeof idx === 'string') throw Error(idx);
    expect(idx.roots.map(r => r.key)).toEqual(['#lem:shift', '#prop:edge']);
    expect(idx.current.uses.length).toBe(3);
  });
});
describe('mapping and evidence', () => {
  it('requires a mapping when x and y cannot be distinguished by a name', () => {
    const v = run(lemmaSample, '', '#lem:bound');
    expect(states(v)).toEqual(['mapping']);
    expect(run(endpointLemmaSample, '', '#lem:bound').entries[0]?.substitution?.names).toEqual(['u', 'v']);
  });
  it('applies a shared substitution to uniquely paired uses, even after a move', () => {
    const moved = '% new draft\n' + changed;
    const r = run(moved, lemmaSample, '#lem:bound', { [cited(moved)]: substitution }).entries[0]!;
    expect(r.status).toBe('missing');
    expect(r.prior?.status).toBe('ready');
    expect(r.lines.join(' ')).toContain('v → y');
  });
  it('re-evaluates a swapped choice and drops an unknown local symbol', () => {
    const v = (u: string, v: string) => run(lemmaSample, '', '#lem:bound', { [cited(lemmaSample)]: { u, v } });
    expect(states(v('x', 'y'))).toEqual(['ready']);
    expect(states(v('y', 'x'))).toEqual(['missing']);
    expect(states(v('a', 'y'))).toEqual(['mapping']);
  });
  it('gives different substitutions their own scope on each citation', () => {
    const next = lemmaSample.replace('Hence $2x', 'By \\ref{lem:bound}, $x \\le 3$. Hence $2x');
    const v = run(next, '', '#lem:bound', { [cited(next)]: substitution });
    expect(states(v)).toEqual(['ready', 'mapping']);
  });
  it('keeps bilingual reports consistent and includes only selected statements', () => {
    const v = run(impactSample, impactOriginal, '#lem:shift', {}, en),
      report = impactReport(v, en);
    expect(states(v)).toEqual(states(run()));
    expect(report).toContain('y = -1');
    expect(report).toContain('L24:16');
    expect(report).not.toMatch(/[\u4e00-\u9fff]/u);
    expect(report).not.toContain('\\begin{theorem}');
  });
});

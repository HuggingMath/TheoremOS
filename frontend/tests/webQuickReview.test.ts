import { describe, it, expect } from 'vitest';
import { quickTargets, asDefinitions } from '../scripts/first-review/quickTargets';
import { practiceKey, practiceSource, stepOptions } from '../scripts/first-review/adoptionProof';
import { readManuscript, readTex } from '../scripts/first-review/texProof';
import { reviewManuscript, samplePaper, variant, roleSample } from '../scripts/first-review/paperAnalysis';
import { reviewStart } from '../scripts/first-review/paperTriage';
import { gapExample } from '../scripts/first-review/gapExamples';
import { chainSample } from '../scripts/first-review/paperChain';
import { orderSample } from '../scripts/first-review/paperMesh';
import { maxSource } from '../scripts/first-review/paperTex';

const steps = (text: string) => quickTargets(text).targets;

describe('check a source passage without a study code', () => {
  it('keeps the raw locations and the order of both implications in an exercise sheet', () => {
    const input = '\uFEFF% note 🖋\r\n' + samplePaper('mesh').replaceAll('\n', '\r\n');
    const list = steps(input);
    expect(list.map(t => t.at.line)).toEqual([6, 9, 10, 14, 15]);
    for (const t of list) {
      expect(t.kind).toBe('mesh');
      expect(input.slice(t.at.start, t.at.end)).toBe(t.text);
      expect(t).not.toHaveProperty('status');
      expect(t).not.toHaveProperty('reason');
    }
    const check = reviewManuscript('mesh', input);
    expect(list.map(t => check.findings[reviewStart(check, t.at.start).selected]?.lemma)).toEqual([
      'trapezoidal_error',
      'estimate',
      'sufficient',
      'quadratic_iff',
      'quadratic_iff',
    ]);
  });
  it('leaves the scope of a converse open, even when the last equation is valid', () => {
    const input = variant('mesh');
    const t = steps(input).find(s => s.at.line === 9)!;
    const lookup = (scope: 'fixed' | 'uniform' | 'unknown') =>
      reviewManuscript('mesh', input, false, [], scope).findings.find(f => f.at.start === t.at.start)!;
    expect(lookup('unknown').status).toBe('gap');
    expect(lookup('fixed').lemma).toBe('fixed_counterexample');
    expect(lookup('uniform').lemma).toBe('uniform_iff');
    expect(t.text).toContain('Longleftrightarrow');
  });
  it('passes the original panel order to the existing reader', () => {
    const t = steps(orderSample).find(s => s.text.includes('mathtt'))!;
    expect(t.text.endsWith('(q,0,1,N)')).toBe(true);
    const item = reviewManuscript('mesh', orderSample).findings.find(f => f.at.start === t.at.start)!;
    expect(item.arguments).toEqual(['q', '0', '1', 'N']);
    expect(item.status).toBe('counterexample');
  });
  it('retains missing conditions instead of loading the example assumptions', () => {
    const standalone = steps(samplePaper('mesh'))[2]!.text;
    expect(steps(standalone)[0]?.kind).toBe('mesh');
    expect(reviewManuscript('mesh', standalone).findings[0]?.missing?.length).toBeGreaterThan(0);
  });
  it('keeps a recurrence linked to the line containing its disputed bound', () => {
    const text = variant('columns');
    const q = steps(text);
    expect(q.map(t => t.at.line)).toEqual([2, 4, 6, 8, 12]);
    expect(q.every(t => t.kind === 'columns')).toBe(true);
    const check = reviewManuscript('columns', text);
    expect(reviewStart(check, q[3]!.at.start).rangeIssue?.at.start).toBe(q[1]!.at.start);
  });
  it('keeps the order of a mixed sheet and ignores comments', () => {
    const text = '% $x+x=3x$\n' + samplePaper('mesh') + '\n$x+x=2x$';
    expect(steps(text).map(t => t.kind)).toEqual(['mesh', 'mesh', 'mesh', 'mesh', 'mesh', 'identity']);
  });
  it('distinguishes repeated formulas on the same physical line', () => {
    const list = steps('$x+x=2x$ $x+x=2x$');
    expect(list.map(s => s.at.column)).toEqual([2, 11]);
    const a = reviewManuscript('identity', '$x+x=2x$ $x+x=2x$');
    expect(list.map(t => reviewStart(a, t.at.start).selected)).toEqual([0, 1]);
  });
  it('preserves the full equality chain including a bad intermediate link', () => {
    const [target] = steps(chainSample);
    expect(target?.kind).toBe('identity');
    expect(target?.text).toContain('x+y-x-y');
    expect(target?.text).toContain('4xy');
  });
  it('requires the author to confirm the symbols before using them as definitions', () => {
    const t = steps(roleSample)[0]!;
    if (t.kind !== 'identity' || !t.definitions) throw Error('Expected definitions');
    expect(t.definitions.map(s => s.text)).toEqual(['A=1', 'B=-2pu', 'C=u^{2}']);
    const initial = reviewManuscript('identity', roleSample);
    const bySource = reviewManuscript('identity', roleSample, false, asDefinitions(t.definitions));
    expect(initial.findings.find(f => f.at.start === t.at.start)?.status).toBe('unread');
    expect(bySource.findings.find(f => f.at.start === t.at.start)?.point).toEqual({ p: '3/2', u: '3' });
    expect(steps(roleSample.replace('=3(1', '=4(1'))[0]?.at.start).toBe(t.at.start);
  });
  it('does not apply unused assignments or use definitions from a different line', () => {
    expect(steps('$A=x,\\quad B=y,\\quad A^2=x^2$')).toHaveLength(0);
    expect(steps('$A=x,\\quad B=y$\n$AB=xy$')).toHaveLength(0);
  });
  it('keeps the linear target tied to its passage and source position', () => {
    const q = steps(gapExample);
    expect(q.every(s => s.kind === 'proof')).toBe(true);
    const t = q.find(s => s.text === '1+s>0')!;
    expect(t).toMatchObject({ which: 3, step: 3, at: { line: 47, column: 11 } });
    expect(readManuscript(gapExample).passages[3]!.reading!.audit.first?.step.line).toBe(3);
    expect(q).toHaveLength(readManuscript(gapExample).passages.flatMap(p => stepOptions(p.reading!)).length);
  });
  it('keeps the practice identity after a whitespace, comment or proof edit', () => {
    const x = readTex(gapExample).reading!;
    const edited = gapExample.replace('Suppose', '% note\nSuppose  ').replace('By a standard argument', 'Obviously');
    const y = readTex(edited).reading!;
    expect(practiceKey(x)).toBe(practiceKey(y));
    expect(practiceSource(edited, y)).toBe(true);
  });
  it('keeps pending sections beside the other readable proofs', () => {
    const doc = quickTargets(gapExample.replace('1+s>0', 's^2=1'));
    expect(doc.manual).toHaveLength(1);
    expect(doc.targets.length).toBeGreaterThan(0);
    expect(doc.targets.every(s => s.kind === 'proof' && s.which !== 3)).toBe(true);
  });
  it.each([
    '% $x+x=2x$',
    '\\\\% $x+x=2x$',
    '$x+x=2x',
    '\\newcommand{\\ex}{$x+x=2x$}',
    '\\begin{verbatim}$x+x=2x$\\end{verbatim}',
    '\\begin{lemma}$x+x=2x$\\end{lemma}',
    '\\begin{proof}$x+x=2x$\\end{proof}',
    '\\begin{lemma}$x^2=2x$\\end{lemma}\\begin{proof}$x^2=2x$\\end{proof}',
    'An unsupported $\\sin(x)=x$.',
    '$x+x=2x$\0',
  ])('does not reinterpret unsupported input %s', input => expect(steps(input)).toHaveLength(0));
  it('keeps both manuscript and formula count limits', () => {
    expect(quickTargets(' '.repeat(maxSource) + '$x+x=2x$').manual[0]?.reason).toBe('size');
    const crowded = quickTargets('$x+x=2x$ '.repeat(121));
    expect(crowded.targets).toHaveLength(0);
    expect(crowded.issue).toBeDefined();
  });
});

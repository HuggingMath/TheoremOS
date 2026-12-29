import { describe, it, expect } from 'vitest';
import { practiceSource } from '../scripts/first-review/adoptionProof';
import { gapExample } from '../scripts/first-review/gapExamples';
import { reviewManuscript } from '../scripts/first-review/paperAnalysis';
import { planGroup } from '../scripts/first-review/paperGroup';
import { meshSample, orderSample } from '../scripts/first-review/paperMesh';
import { quickTargets, type QuickTarget } from '../scripts/first-review/quickTargets';
import { pickSample, selectionReceipt, type Pick } from '../scripts/first-review/sourcePick';
import {
  answerFor,
  questionFor,
  questionRecord,
  questionReport,
  questionSample,
  type Asked,
  type Question,
} from '../scripts/first-review/stepQuestion';
import { readManuscript } from '../scripts/first-review/texProof';

const zh = (s: string) => s;
const en = (_: string, s: string) => s;
const ask = (target: QuickTarget, question: Question = 'direction'): Asked => ({
  target,
  question,
  previouslyShown: false,
  example: true,
  method: 'list',
});
function proof(source: string, line: number) {
  const target = quickTargets(source).targets.find(t => t.at.line === line)!;
  if (target.kind !== 'proof') throw Error('expected proof');
  const reading = readManuscript(source).passages[target.which]!.reading!;
  const row = reading.audit.rows.find(r => r.step.line === target.step);
  const context = { kind: 'proof' as const, reading, row };
  const asked = ask(target);
  return { asked, context, show: (q: Question) => answerFor(asked, context, q, zh)! };
}
const sample = proof(questionSample, 10);
const second = quickTargets(pickSample).targets.at(-1)!;
const pick: Pick = {
  ...ask(second, 'calculation'),
  at: second.at,
  suggested: quickTargets(pickSample).guide!.suggested,
};
const original = reviewManuscript('identity', pickSample);
function fromMesh(
  source: string,
  line: number,
  scope: 'fixed' | 'uniform' | 'unknown' = 'unknown',
  q: Question = 'direction',
) {
  const target = quickTargets(source).targets.find(t => t.at.line === line)!;
  const context = { source, kind: 'mesh' as const, analysis: reviewManuscript('mesh', source, false, [], scope) };
  return answerFor(ask(target), context, q, zh)!;
}

describe('question anchored to the original occurrence', () => {
  it('keeps the example in practice even after paste', () => {
    expect(practiceSource(questionSample, sample.context.reading)).toBe(true);
  });
  it('requires an explicit question and the original occurrence, even for identical formulas', () => {
    expect(second.text).toBe(pick.suggested!.text);
    expect(questionFor(pick, second)?.question).toBe('calculation');
    expect(questionFor(pick, pick.suggested!)).toBeUndefined();
    expect(questionFor({ ...pick, question: undefined }, second)).toBeUndefined();
    expect(questionFor({ ...pick, target: undefined }, second)).toBeUndefined();
  });
  it('does not use another proof or a different step as the selected one', () => {
    const { asked, context } = proof(gapExample, 38);
    expect(answerFor(asked, { ...context, row: context.reading.audit.rows[1] }, 'direction', zh)).toBeUndefined();
    expect(answerFor(asked, sample.context, 'direction', zh)).toBeUndefined();
  });
  it('checks the two converse obligations independently with exact witnesses', () => {
    const a = sample.show('direction');
    expect(a.status).toBe('evidence');
    expect(a.lines.filter(l => l.startsWith('反向'))).toHaveLength(2);
    expect(a.lines.join(' ')).toContain('21/2 ≤ 9 · 不满足');
    expect(a.lines.join(' ')).toContain('0 ≥ 1 · 不满足');
    expect(a.lines[0]).toContain('2x+3y ≤ 9 ∧ y ≥ 1 ⇒ x ≤ 3');
  });
  it('also recognizes an equivalence with a conjunctive conclusion', () => {
    expect(proof(gapExample, 23).show('direction').summary).toContain('可以推出每条');
  });
  it('keeps the reverse direction separate from a false forward step', () => {
    const a = proof(gapExample, 55).show('direction');
    expect(a.summary).toContain('可以推出每条');
    expect(a.lines.join(' ')).toContain('推导失败');
  });
  it('can recover more than three premises one at a time', () => {
    const source = String.raw`\begin{lemma}
If $x>0$, $x>-1$, $x>-2$ and $x>-3$, then $x>1$.
\end{lemma}
\begin{proof}
Clearly, the result follows.
\end{proof}`;
    const a = proof(source, 5).show('direction');
    expect(a.lines.filter(l => l.startsWith('反向'))).toHaveLength(4);
    expect(a.summary).toContain('可以推出每条');
  });
  it('distinguishes a citation gap from an invalid step', () => {
    const missing = proof(gapExample, 38);
    expect(missing.show('premises').lines).toContain('补引 · L31:3 z ≥ 2');
    expect(missing.show('calculation').lines.join(' ')).toContain('只用所引各行');
    expect(missing.show('direction').lines[0]).not.toContain('z ≥ 2');
  });
  it('holds blocked steps and inconsistent hypotheses for review', () => {
    expect(proof(gapExample, 40).show('direction').status).toBe('pending');
    const source = questionSample.replace('2x+3y', 'y').replace('9,', '0,');
    const target = quickTargets(source).targets[0]!;
    expect(proof(source, target.at.line).show('direction').status).toBe('pending');
  });
  it('shows the proof of the selected step without reusing the converse', () => {
    const a = sample.show('calculation');
    expect(a.lines.join(' ')).toContain('2x ≤ 6');
    expect(a.lines.join(' ')).not.toContain('9/4');
    expect(sample.show('notation').status).toBe('manual');
  });
  it('distinguishes a fixed function from a single mesh for the entire class', () => {
    expect(fromMesh(meshSample, 9).status).toBe('pending');
    expect(fromMesh(meshSample, 9, 'fixed').lines.join(' ')).toContain('1/48');
    expect(fromMesh(meshSample, 9, 'uniform').lines.join(' ')).toContain('Mx²/2');
    expect(fromMesh(meshSample, 14).lines.join(' ')).toContain('√(6ε)');
  });
  it('distinguishes opposite answers in the feedback even when the question and the location match', () => {
    const target = quickTargets(meshSample).targets.find(t => t.at.line === 9)!;
    for (const scope of ['unknown', 'fixed', 'uniform'] as const) {
      const answer = fromMesh(meshSample, 9, scope);
      const receipt = questionRecord(ask(target), 'direction', answer);
      expect(receipt.scope).toBe(scope);
      expect(JSON.stringify(receipt)).not.toContain('E_N');
    }
    expect(fromMesh(meshSample, 14).scope).toBeUndefined();
  });
  it('holds a converse when the earlier mesh assumptions are missing', () => {
    expect(fromMesh(meshSample.replace('M>0', 'M=0'), 9, 'fixed').status).toBe('pending');
  });
  it('reports the actual panel count and both endpoints without correcting the invocation', () => {
    const a = fromMesh(orderSample, 13, 'unknown', 'notation');
    expect(a.lines).toEqual(['函数 · q', '分段数 · 0，原题为 N', '左端点 · 1，原题为 0', '右端点 · N，原题为 1']);
  });
  it('uses confirmed definitions and recomputed evidence at the same position', () => {
    const context = { source: pickSample, kind: 'identity' as const, analysis: original };
    const asked = questionFor(pick, second)!;
    expect(answerFor(asked, { ...context, source: pickSample.slice(0, -4) }, 'calculation', zh)).toBeUndefined();
    const before = answerFor(asked, context, 'notation', zh)!;
    expect(before.status).toBe('pending');
    expect(before.lines[0]).toContain('建议');
    const plan = planGroup({ ...context, independent: false, responses: {} }, original.findings.at(-1)!.at, {});
    if (Array.isArray(plan)) throw Error(plan[1]);
    const after = { ...context, analysis: plan.analysis };
    expect(answerFor(asked, after, 'notation', zh)!.lines).toContain('L1:14 · b=x-y · 定义');
    expect(answerFor(asked, after, 'calculation', zh)!.lines.join(' ')).toContain('36 ≠ 27');
    expect(answerFor(asked, after, 'premises', zh)!.lines[0]).toContain('L1:2');
    expect(answerFor(asked, after, 'direction', zh)!.status).toBe('manual');
    expect(answerFor(asked, context, 'calculation', zh)!.status).toBe('pending');
  });
  it('keeps a failed trial point out of a counterexample answer', () => {
    const source = '$x=y$\n$x^2=y^2$';
    const target = quickTargets(source).targets.at(-1)!;
    const a = answerFor(
      ask(target),
      { kind: 'identity', source, analysis: reviewManuscript('identity', source) },
      'premises',
      zh,
    )!;
    expect(a.status).toBe('pending');
    expect(a.lines.join(' ')).toContain('冲突 · L1:2');
  });
  it('keeps position records compatible and feedback free of source and verdict text', () => {
    const { asked, context } = sample;
    const answer = answerFor(asked, context, 'premises', en)!;
    const raw = questionRecord(asked, 'premises', answer, 'partly');
    expect(raw).toEqual({
      version: 'theoremos.question.1',
      kind: 'proof',
      selected: { line: 10, column: 1 },
      source: 'example',
      method: 'list',
      order: 'selected-first',
      initial: 'direction',
      question: 'premises',
      status: 'evidence',
      feedback: 'partly',
    });
    expect(questionRecord(asked, 'premises', answer).feedback).toBeNull();
    expect(selectionReceipt(pick)).not.toHaveProperty('question');
    const report = questionReport(asked, questionSample, 'premises', answer, en);
    expect(report).toContain('By a standard argument');
    expect(report).toContain('Are the premises');
    expect(report).not.toContain('partly');
  });
});

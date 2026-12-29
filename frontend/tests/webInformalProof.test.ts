import { describe, expect, it } from 'vitest';
import {
  freshWork,
  linesOf,
  workRequest,
  withRevision,
  type Notebook,
  type ResponseNote,
} from '../apps/web/client/derivationNotebook';
import { diagnoseProof, leanOutcome } from '../apps/web/client/informalProof';
import { diagnosisReport } from '../apps/web/client/proofDiagnosisReport';
import type { WebPrecheck } from '../apps/web/shared';

function draft(text: string, premiseCount = 1) {
  return {
    ...freshWork({ scope: 'solve:test', problem: 'Check the original argument', title: 'test', initial: text }),
    premiseCount,
    end: linesOf(text).length - 1,
  };
}
function reply(work: Notebook, uses: string[], gap?: number): ResponseNote {
  const r = workRequest(work, 'review', 'en', '');
  const answer = uses
    .map((u, i) =>
      [
        '@step(' + (i + 1) + ',' + (i === gap ? 'gap' : 'sound') + ')',
        '@basis reason',
        '@conditions condition',
        '@next action',
        '@uses ' + u,
      ].join('\n'),
    )
    .join('\n');
  return {
    kind: 'review',
    model: 'fixture',
    time: 42,
    answer,
    question: '',
    selected: r.selected,
    reviewPrefix: r.reviewPrefix,
    wholeReview: true,
    problem: work.problem,
    premiseCount: work.premiseCount,
    citations: work.sources,
  };
}
const heat =
  '已知 $\\Delta t \\ge 0$。\r\n已知 $2\\Delta t \\le 1$。\r\n\r\n  由第 1 步得 $\\Delta t > 0$。  \r\n由第 3 步得 $2Δt > 0$。\r\n由第 2 步得 $1-2Δt ≥ 0$。\r\n由第 4、5 步得更新保持单位区间。';
describe('informal proof diagnosis', () => {
  it('uses the full author-confirmed problem relation in trials, Lean statements and exported evidence', async () => {
    const original = { ...draft('已知 $x^2=9$。\n由第 1 步得 $x=3$。'), problem: 'x ≥ -1' };
    const before = diagnoseProof(original);
    expect(before.steps[1]?.arithmetic?.witness?.x).toBe(-3);
    const marked = { ...original, problemGiven: true as const };
    const after = diagnoseProof(marked);
    const check = after.steps[1]?.arithmetic;
    expect(after.first).toBeUndefined();
    expect(check?.tested).toBe(1);
    expect(check?.trial.assumption).toContain('x ≥ -1');
    expect(check?.lean).toContain('(hProblem : x ≥ -1)');
    expect(check?.lean).toContain('(x - (3)) * (x - (-3)) = 0 := by nlinarith');
    const noRoot = diagnoseProof({ ...marked, problem: 'x > 10' }).steps[1]?.arithmetic;
    expect(noRoot?.tested).toBe(0);
    expect(noRoot?.lean).not.toContain('hsplit');
    const report = await diagnosisReport(after, {}, 'zh');
    expect(report.markdown).toContain('作者确认的额外题设');
    expect(JSON.parse(report.json).manuscriptSha256).not.toBe(
      JSON.parse((await diagnosisReport(before, {}, 'zh')).json).manuscriptSha256,
    );
    const weak = diagnoseProof({ ...marked, problem: 'x ≥ -3' }).steps[1]?.arithmetic;
    expect(weak?.witness?.x).toBe(-3);
    expect(weak?.lean).toContain('x ≥ -3 ∧ ¬ (x = 3)');
    for (const problem of ['x > 0 or x = -3', 'z > 0', 'Show that x=3'])
      expect(diagnoseProof({ ...marked, problem }).steps[1]?.arithmetic).toBeUndefined();
  });
  it('includes the role of the problem field in whole-review prompts, revisions and saved review matching', () => {
    const original = { ...draft('t²-4t=0\nt=4'), problem: 't > 0' };
    const answer = reply(original, ['-', '1']);
    const marked: Notebook = { ...original, problemGiven: true, responses: [answer] };
    expect(diagnoseProof(marked).model).toBeUndefined();
    expect(diagnoseProof(marked).first).toBeUndefined();
    const current = { ...marked, responses: [{ ...answer, problemGiven: true as const }] };
    expect(diagnoseProof(current).model?.aligned).toBe(true);
    const query = workRequest(marked, 'review', 'zh', '');
    expect(query.body.source).toContain('Additional given');
    expect(query.body.question).toContain('joint hypotheses');
    expect(withRevision(marked, original, 3).versions[0]?.problemGiven).toBe(true);
    expect(diagnoseProof({ ...marked, problem: 't ≥ 0' }).first).toBe(2);
  });
  it('locates a lost boundary in the exact manuscript and propagates only along cited steps', () => {
    const r = diagnoseProof(draft(heat, 2));
    expect(r.first).toBe(3);
    expect(r.steps[2]).toMatchObject({
      sourceLine: 4,
      quote: '  由第 1 步得 $\\Delta t > 0$。  ',
      uses: [1],
      arithmetic: { premises: [1, 2], variable: 'Δt', witness: { x: 0, lhs: '0', rhs: '0' } },
    });
    expect(r.steps[2]?.arithmetic?.lean).toContain('∃ x : ℝ, x ≥ 0 ∧ 2 * x ≤ 1 ∧ ¬ (x > 0)');
    expect(r.steps.slice(3).map(s => s.impact)).toEqual(['dependent', 'separate', 'dependent']);
    expect(r.steps[3]?.arithmetic?.tested).toBe(0);
    expect(r.steps[4]?.arithmetic?.premises).toEqual([1, 2]);
    expect(r.steps[5]?.arithmetic).toBeUndefined();
    const control = diagnoseProof(draft(heat.replaceAll('> 0', '≥ 0'), 2));
    expect(control.first).toBeUndefined();
    expect(control.steps[2]?.arithmetic?.lean).toContain('(h2 : 2 * x ≤ 1) : x ≥ 0');
  });
  it('keeps a local counterexample even when the model misses it and a later argument recovers the theorem', () => {
    const w = draft('Assume \\(n \\geq 0\\).\nFrom step 1, $n+1=n$.\nFrom step 1, $n+n=2n$.');
    w.responses = [reply(w, ['-', '1', '2'])];
    const r = diagnoseProof(w);
    expect(r.first).toBe(2);
    expect(r.steps[1]).toMatchObject({
      ai: { verdict: 'sound' },
      arithmetic: { witness: { x: 0, lhs: '1', rhs: '0' } },
    });
    expect(r.steps[2]).toMatchObject({ dependencySource: 'author', uses: [1], impact: 'separate', ai: { uses: [2] } });
    expect(r.steps[2]?.arithmetic?.lean).not.toContain('x + 1');
  });
  it('keeps uncertain dependencies unresolved and drops stale or unaligned opinions', () => {
    const w = draft('Take a group G.\nAssume it is cyclic.\nChoose g.\nApply a lemma.\nFinish.');
    const a = reply(w, ['-', '1', '?', '3', '2'], 1);
    w.responses = [a];
    expect(
      diagnoseProof(w)
        .steps.slice(2)
        .map(s => s.impact),
    ).toEqual(['unclear', 'unclear', 'dependent']);
    for (const change of [
      { problem: 'changed' },
      { text: w.text + ' ' },
      { premiseCount: 0 },
      { sources: [{ book: 'b', section: 1, quote: 'new', label: 'S1' }] },
    ]) {
      expect(diagnoseProof({ ...w, ...change }).model).toBeUndefined();
    }
    const bad = diagnoseProof({ ...w, responses: [{ ...a, answer: a.answer.slice(0, -4) }, a] });
    expect(bad.model?.aligned).toBe(false);
    expect(bad.steps.every(step => !step.ai)).toBe(true);
  });
  it('requires a full relation, all givens, prior references and a single consistent variable', () => {
    for (const text of [
      't ≥ 0\nx>0',
      'x ≥ 0\nFrom step 2, x>0',
      'x ≥ 0\nFrom steps 1,1, x>0',
      'x > 0\nIt is false that $x=3$.',
      'x ≥ 0\nx=0 -- sorry',
      'x=2\nx+y=2',
      'x>0\n$x=1$ or $x=2$',
      'x>0\nx^200=0',
      'Let x be arbitrary.\nx>0',
    ]) {
      expect(diagnoseProof(draft(text)).steps[1]?.arithmetic, text).toBeUndefined();
    }
    const w = draft('x^2=4\nx ≥ 0\nFrom step 1, x=2.', 2);
    expect(diagnoseProof(w).first).toBeUndefined();
    const square = diagnoseProof(draft('x^2=4\nx=2'));
    expect(square.steps[1]?.arithmetic?.witness?.x).toBe(-2);
    expect(diagnoseProof(draft('x²=4\nAn extra restriction\nx=2')).steps[2]?.arithmetic).toBeUndefined();
  });
  it('locates a missing or circular reference even in prose without an arithmetic projection', async () => {
    const r = diagnoseProof(
      draft(
        'Let G be a group.\nFrom step 2, G is cyclic.\nFrom step 2, G is abelian.\nFrom step 7, the result follows.',
      ),
    );
    expect(r.first).toBe(2);
    expect(r.steps[2]?.impact).toBe('dependent');
    expect(r.steps.every(s => !s.arithmetic)).toBe(true);
    const report = await diagnosisReport(r, {}, 'en');
    expect(report.markdown).toContain('This step cites itself');
    expect(report.markdown).toContain('Step 7 is unavailable');
  });
  it('uses completed Mathlib prechecks for a single closed target only', () => {
    const ok: WebPrecheck = { environment: 'mathlib', status: 'complete', targets: 1, sorries: 0, diagnostics: [] };
    expect(leanOutcome(ok)).toBe('checked');
    for (const invalid of [
      { targets: 2 },
      { environment: 'standard' },
      { sorries: 1 },
      { status: 'ready' },
      { status: 'timeout' },
      { status: 'busy' },
      { status: 'errors' },
      { diagnostics: [{ severity: 'error' }] },
    ])
      expect(leanOutcome({ ...ok, ...invalid } as WebPrecheck)).not.toBe('checked');
  });
  it('binds both exports to the submitted problem, exact text, sources and given lines', async () => {
    const w = draft(heat, 2);
    const report = diagnoseProof(w);
    const output = await diagnosisReport(report, { 3: 'checked', 5: 'timeout' }, 'zh');
    const json = JSON.parse(output.json);
    expect(json.manuscript.text).toBe(heat);
    expect(json.steps.map((s: { leanStatus: string }) => s.leanStatus)).toEqual([
      'not_applicable',
      'not_applicable',
      'checked',
      'not_run',
      'timeout',
      'not_applicable',
    ]);
    expect(output.markdown).toContain(json.manuscriptSha256);
    expect(output.markdown).toContain('原文第 4 行');
    expect(output.markdown).toContain('Lean 已核对局部反例');
    const other = await diagnosisReport(diagnoseProof({ ...w, text: heat.trim() + '\n' }), {}, 'en');
    expect(JSON.parse(other.json).manuscriptSha256).not.toBe(json.manuscriptSha256);
    expect(other.markdown).toContain('Not submitted to Lean');
  });
});

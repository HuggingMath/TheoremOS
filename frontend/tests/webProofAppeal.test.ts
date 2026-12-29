import { describe, expect, it } from 'vitest';
import {
  freshWork,
  linesOf,
  workRequest,
  type Notebook,
  type ResponseNote,
} from '../apps/web/client/derivationNotebook';
import { diagnoseProof } from '../apps/web/client/informalProof';
import { diagnosisReport } from '../apps/web/client/proofDiagnosisReport';
import { evidenceChoices, parseReassessment, prepareAppeal } from '../apps/web/client/proofAppeal';

function notebook(text: string, problem = 'Check this argument', premiseCount = 1): Notebook {
  return {
    ...freshWork({ scope: 'solve:test', title: 'Appeal', problem, initial: text }),
    premiseCount,
    confirmed: true,
    end: linesOf(text).length - 1,
  };
}
function strict() {
  const w = notebook(
    'Let f be strictly increasing.\na < b\n\nFrom step 2, f(a) < f(b).\nFrom step 3, the images differ.\nAn independent gap.',
    'Check the sign',
    2,
  );
  const r = workRequest(w, 'review', 'en', '');
  const answer = ['-', '-', '2', '3', '1']
    .map((uses, i) =>
      [
        '@step(' + (i + 1) + ',' + (i === 2 || i === 4 ? 'gap' : 'sound') + ')',
        '@basis initial reason',
        '@conditions original conditions',
        '@next check',
        '@uses ' + uses,
      ].join('\n'),
    )
    .join('\n');
  w.responses = [
    {
      kind: 'review',
      wholeReview: true,
      time: 18,
      model: 'fixture',
      question: '',
      answer,
      reviewPrefix: w.text,
      premiseCount: 2,
      problem: w.problem,
      citations: [],
      selected: r.selected,
    },
  ];
  return w;
}
function challenge(w: Notebook, step: number, reference: string, decision = 'withdrawn') {
  const { note, body } = prepareAppeal(
    w,
    diagnoseProof(w),
    { step, reference, reason: 'check the first premise' },
    'en',
  )!;
  note.model = 'second reader';
  note.answer = [
    '@recheck(' + step + ',' + decision + ')',
    '@source ' + reference,
    '@basis strict increase',
    '@conditions original hypothesis',
    '@next keep this inference',
  ].join('\n');
  return { note, body };
}
function withNote(w: Notebook, note: ResponseNote) {
  return { ...w, responses: [note, ...w.responses] };
}

describe('reconsidering an inference in its original manuscript', () => {
  it('withdraws a missed assumption, refreshes downstream impact and preserves a separate gap', () => {
    const w = strict();
    expect(diagnoseProof(w).steps[3]?.impact).toBe('dependent');
    const { note, body } = challenge(w, 3, 'step:1');
    expect(body.history).toEqual([]);
    expect(body.source).not.toContain('images differ');
    expect(body.source).toContain('strictly increasing');
    expect(body.appeal.prior).toContain('initial reason');
    const r = diagnoseProof(withNote(w, note));
    expect(r.steps[2]).toMatchObject({
      issue: false,
      sourceLine: 4,
      ai: { verdict: 'gap' },
      uses: [2, 1],
      appeals: [{ decision: 'withdrawn', quote: 'Let f be strictly increasing.' }],
    });
    expect(r.first).toBe(5);
    expect(r.steps[3]?.impact).toBeUndefined();
    expect(r.steps.filter(s => s.released).map(s => s.step)).toEqual([4]);
    expect(r.model?.name).toBe('fixture');
  });
  it('keeps the original objection when the author introduces a new restriction', () => {
    const w = strict();
    const { note } = challenge(w, 3, 'additional');
    expect(diagnoseProof(withNote(w, note)).steps[2]).toMatchObject({
      issue: true,
      appeals: [{ constraint: 'additional', decision: 'uncertain', opinion: { decision: 'withdrawn' } }],
    });
  });
  it('retests the witness locally and resists a withdrawal contradicted by the cited bound', () => {
    const w = notebook(
      '已知 $\\Delta t \\ge 0$。\n已知 $2\\Delta t \\le 1$。\n由第 1 步得 $\\Delta t > 0$。\n由第 3 步得 $2\\Delta t > 0$。',
      'Heat',
      2,
    );
    const original = diagnoseProof(w);
    const { note } = prepareAppeal(
      w,
      original,
      { step: 3, reason: '上界排除了零吗？', reference: 'step:2', local: true },
      'zh',
    )!;
    const r = diagnoseProof(withNote(w, note));
    expect(r.steps[2]?.appeals[0]).toMatchObject({
      decision: 'upheld',
      constraint: 'witness',
      calculation: 'Δt = 0 → 0 ≤ 1',
    });
    expect(r.steps[2]?.arithmetic?.lean).toBe(original.steps[2]?.arithmetic?.lean);
    expect(r.steps[3]?.impact).toBe('dependent');
    const ai = challenge(w, 3, 'step:2');
    expect(diagnoseProof(withNote(w, ai.note)).steps[2]?.appeals[0]).toMatchObject({
      decision: 'upheld',
      opinion: { decision: 'withdrawn' },
    });
    const unclear = challenge(w, 3, 'problem');
    expect(diagnoseProof(withNote(w, unclear.note)).steps[2]?.appeals[0]?.decision).toBe('uncertain');
  });
  it('keeps a witness excluded by an additional original premise open for a full recheck', () => {
    const w = notebook('x²=4\nx=2', 'x≥0');
    const { note } = prepareAppeal(
      w,
      diagnoseProof(w),
      { step: 2, reason: 'x is nonnegative', reference: 'problem', local: true },
      'en',
    )!;
    expect(diagnoseProof(withNote(w, note)).steps[1]?.appeals[0]).toMatchObject({
      decision: 'uncertain',
      constraint: 'excluded',
      calculation: 'x = -2 → ¬(-2 ≥ 0)',
    });
  });
  it('preserves an earlier exclusion when the same witness satisfies another cited premise', async () => {
    const w = notebook('x²=4\nx=2', 'x≥0');
    const local = (work: Notebook, reference: string) =>
      prepareAppeal(work, diagnoseProof(work), { step: 2, reason: 'Retest', reference, local: true }, 'en')!.note;
    const a = withNote(w, local(w, 'step:1'));
    const b = withNote(a, local(a, 'problem'));
    const report = diagnoseProof(withNote(b, local(b, 'step:1')));
    const history = report.steps[1]!.appeals;
    expect(history.map(item => item.decision)).toEqual(['uncertain', 'uncertain', 'upheld']);
    expect(history[0]?.constraint).toBe('earlier-exclusion');
    const output = await diagnosisReport(report, {}, 'en');
    expect(output.markdown).toContain('Witness excluded by cited condition');
    expect(output.markdown).not.toContain('Candidate counterexample');
  });
  it('accepts only available sources and complete decisions bound to the exact step and quote', () => {
    const w = strict();
    w.sources = [{ book: 'b', section: 2, label: 'Lemma', quote: 'Strict increase implies injectivity.' }];
    w.responses[0]!.citations = w.sources;
    expect(evidenceChoices(w, 3).map(s => s.reference)).toEqual(['problem', 'step:1', 'step:2', 'S1', 'additional']);
    for (const reference of ['step:3', 'step:5', 'S2', '-']) {
      expect(prepareAppeal(w, diagnoseProof(w), { step: 3, reference, reason: 'Check' }, 'en')).toBeUndefined();
    }
    const { note } = challenge(w, 3, 'S1');
    for (const change of [
      { selected: 'invented' },
      { time: 1, answer: note.answer.slice(0, -24) },
      { answer: note.answer.replace('S1', 'S2') },
      { answer: note.answer.replace('3,', '5,') },
      { answer: note.answer + '\nextra' },
      { appeal: { ...note.appeal!, reviewTime: 50 } },
    ]) {
      expect(diagnoseProof(withNote(w, { ...note, ...change })).steps[2]?.appeals).toEqual([]);
    }
    expect(parseReassessment(note)?.decision).toBe('withdrawn');
    const current = withNote(w, note);
    for (const patch of [{ text: w.text + ' ' }, { problem: 'Changed' }, { premiseCount: 1 }, { sources: [] }]) {
      expect(diagnoseProof({ ...current, ...patch }).steps[2]?.appeals).toEqual([]);
    }
    const fresh = withNote(current, { ...w.responses[0]!, time: 52 });
    expect(diagnoseProof(fresh).steps[2]?.appeals).toEqual([]);
  });
  it('stores consecutive objections, exports both decisions and keeps the same manuscript digest', async () => {
    const w = strict();
    const old = await diagnosisReport(diagnoseProof(w), {}, 'zh');
    const once = withNote(w, challenge(w, 3, 'step:1', 'uncertain').note);
    const again = withNote(once, challenge(once, 3, 'step:1').note);
    const report = await diagnosisReport(diagnoseProof(JSON.parse(JSON.stringify(again))), {}, 'zh');
    const json = JSON.parse(report.json);
    expect(json.manuscriptSha256).toBe(JSON.parse(old.json).manuscriptSha256);
    expect(json.steps[2].appeals.map((s: { decision: string }) => s.decision)).toEqual(['withdrawn', 'uncertain']);
    expect(json.steps[2].leanStatus).toBe('not_applicable');
    expect(report.markdown).toContain('撤回原意见');
    expect(report.markdown).toContain('已解除关联复查的步骤 · 4');
    expect(report.markdown).toContain('仍待核对');
    expect(report.markdown).toContain('initial reason');
    expect(report.markdown).toContain('check the first premise');
  });
});

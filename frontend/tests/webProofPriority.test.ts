import { describe, expect, it } from 'vitest';
import {
  freshWork,
  linesOf,
  lineReviews,
  numberedLines,
  type Notebook,
  type ResponseNote,
} from '../apps/web/client/derivationNotebook';
import { diagnoseProof, prioritizeProof } from '../apps/web/client/informalProof';
import { diagnosisReport } from '../apps/web/client/proofDiagnosisReport';
import { prepareAppeal } from '../apps/web/client/proofAppeal';

function review(text: string, assessments: [string, string, string?][], problem = '', problemGiven = false): Notebook {
  const work: Notebook = {
    ...freshWork({ scope: 'solve:claim', title: 'Check', problem, initial: text }),
    confirmed: true,
    start: 0,
    end: linesOf(text).length - 1,
    premiseCount: 1,
    problemGiven: problemGiven || undefined,
  };
  const answer = assessments
    .map(([value, uses, next], index) =>
      [
        '@step(' + (index + 1) + ',' + value + ')',
        '@basis basis ' + (index + 1),
        '@conditions check the domain',
        '@next ' + (next ?? 'check the original'),
        '@uses ' + uses,
      ].join('\n'),
    )
    .join('\n');
  const note: ResponseNote = {
    kind: 'review',
    answer,
    model: 'test',
    time: 1,
    selected: numberedLines(text),
    problem,
    question: '',
    citations: [],
    reviewPrefix: text,
    wholeReview: true,
    premiseCount: 1,
    problemGiven: work.problemGiven,
  };
  work.responses = [note];
  return work;
}
const citation = '[citation] Cite the original bound.';
const old = '已知 $s^2-s-6=0$。\n\n由第 1 步得 $s=3$。\n由第 2 步得 $s>0$。';
const withGap = () =>
  review(
    old,
    [
      ['sound', '-'],
      ['gap', '1'],
      ['sound', '2'],
    ],
    's ≥ -1',
    true,
  );

describe('proof review order', () => {
  it('keeps steps and source lines intact but puts an independent counterexample first', async () => {
    const work = review(
      'x≥0\nFrom step 8, x≥0.\n\nFrom step 1, x>0.\nFrom step 3, 2x>0.\nFrom step 1, x+1≥1.\nSource unclear.\nExplain the notation.',
      [
        ['sound', '-'],
        ['uncertain', '?'],
        ['incorrect', '1'],
        ['sound', '3'],
        ['sound', '1'],
        ['uncertain', '1'],
        ['sound', '1', citation],
      ],
    );
    const d = diagnoseProof(work);
    expect(d.first).toBe(2);
    expect(d.order).toEqual([3, 2, 6, 7]);
    expect(d.steps.map(s => s.category)).toEqual([
      undefined,
      'condition',
      'math',
      undefined,
      undefined,
      'uncertain',
      'citation',
    ]);
    expect(d.steps[3]?.impact).toBe('dependent');
    expect(d.steps[4]?.impact).toBe('separate');
    const out = await diagnosisReport(d, { 3: 'checked' }, 'zh');
    const report = JSON.parse(out.json);
    expect(report.reviewOrder).toEqual(d.order);
    expect(report.steps[2]).toMatchObject({ reason: 'witness', sourceLine: 4, issue: true });
    expect(report.steps[6].guidance[1]).toBe('Cite the original bound.');
    expect(out.markdown.indexOf('核对数学推断')).toBeLessThan(out.markdown.indexOf('补齐条件或依据'));
    expect(out.markdown).toContain('第 3 步 · 原文第 4 行');
  });
  it('limits an old gap to a missing citation only with complete verified givens and a witness without the extra given', async () => {
    const d = diagnoseProof(withGap());
    expect(d.steps[1]).toMatchObject({ category: 'condition', issue: true });
    expect(d.steps[2]?.impact).toBe('dependent');
    for (const result of ['busy', 'timeout', 'unconfirmed'] as const)
      expect(prioritizeProof(d, { 2: result }).steps[1]?.issue).toBe(true);
    const safe = prioritizeProof(d, { 2: 'checked' });
    expect(safe.first).toBeUndefined();
    expect(safe.steps[1]).toMatchObject({
      reason: 'verifiedCitation',
      category: 'citation',
      issue: false,
      ai: { verdict: 'gap' },
      arithmetic: { withoutProblem: -2 },
    });
    expect(safe.steps[2]?.released).toBe(true);
    expect(safe.steps[2]?.impact).toBeUndefined();
    const out = await diagnosisReport(d, { 2: 'checked' }, 'en');
    expect(out.markdown).toContain('Consider citing the additional given s ≥ -1');
    expect(out.markdown).toContain('s = -2');
    expect(out.markdown).toContain('Initial AI review');
    expect(JSON.parse(out.json).first).toBeNull();
    expect(prioritizeProof(safe, {}).steps[1]?.issue).toBe(true);
  });
  it('keeps conflicting evidence visible and rejects a writing-only label when conditions are unsettled', () => {
    for (const w of [
      review(
        old,
        [
          ['gap', '-'],
          ['gap', '1'],
          ['sound', '2'],
        ],
        's ≥ -1',
        true,
      ),
      review(
        old,
        [
          ['sound', '-'],
          ['incorrect', '1', citation],
          ['sound', '2'],
        ],
        's ≥ -1',
        true,
      ),
      review(
        'x=3\nFrom step 1, x=3.',
        [
          ['sound', '-'],
          ['gap', '1', citation],
        ],
        'x>0',
        true,
      ),
      review(
        'x²=9\nFrom step 1, x=3.',
        [
          ['sound', '-'],
          ['gap', '1'],
        ],
        'x>10',
        true,
      ),
    ])
      expect(diagnoseProof(w, { 2: 'checked' }).steps[1]).toMatchObject({
        category: 'uncertain',
        reason: 'conflict',
        issue: true,
      });
  });
  it('a claimed editorial correction cannot cancel a counterexample or a broken reference', () => {
    const w = review('x≥0\nFrom step 1, x>0.\nFrom step 9, x≥0.', [
      ['sound', '-'],
      ['sound', '1', citation],
      ['sound', '?', citation],
    ]);
    const d = diagnoseProof(w);
    expect(d.steps[1]).toMatchObject({ reason: 'conflict', issue: true });
    expect(d.steps[2]).toMatchObject({ reason: 'reference', issue: true });
    expect(prioritizeProof(d, { 2: 'checked' }).steps[1]?.reason).toBe('witness');
    const weak = review(
      old,
      [
        ['sound', '-'],
        ['gap', '1', citation],
        ['sound', '2'],
      ],
      's ≥ -2',
      true,
    );
    expect(diagnoseProof(weak, { 2: 'checked' }).steps[1]?.category).toBe('math');
  });
  it('distinguishes a possible missing assumption, an excluded witness and a withdrawn objection', () => {
    const w = review(
      'x²=9\nx=3',
      [
        ['sound', '-'],
        ['sound', '1'],
      ],
      'x ≥ -1',
    );
    const before = diagnoseProof(w);
    expect(before.steps[1]?.reason).toBe('scope');
    const { note } = prepareAppeal(
      w,
      before,
      { step: 2, reference: 'problem', reason: 'Check the bound', local: true },
      'en',
    )!;
    expect(diagnoseProof({ ...w, responses: [note, ...w.responses] }, { 2: 'checked' }).steps[1]?.reason).toBe(
      'excluded',
    );
    const gap = review('Given P\nUse P', [
      ['sound', '-'],
      ['gap', '1'],
    ]);
    const challenge = prepareAppeal(
      gap,
      diagnoseProof(gap),
      { step: 2, reference: 'step:1', reason: 'Already given' },
      'en',
    )!;
    gap.responses.unshift({
      ...challenge.note,
      answer: '@recheck(2,withdrawn)\n@source step:1\n@basis given\n@conditions present\n@next keep',
      model: 'test',
      time: 2,
    });
    expect(diagnoseProof(gap).order).toEqual([]);
  });
  it('a timed-out check is pending, not a mathematical defect, and invalid mapping is disclosed', async () => {
    const w = review('x>0\nx≥0', [
      ['sound', '-'],
      ['sound', '1'],
    ]);
    expect(diagnoseProof(w, { 2: 'timeout' }).steps[1]).toMatchObject({
      reason: 'check',
      category: 'uncertain',
      issue: false,
    });
    w.responses[0]!.answer += '\ntruncated';
    const out = await diagnosisReport(diagnoseProof(w), {}, 'zh');
    expect(out.markdown).toContain('回答未能完整定位');
    expect(out.markdown).not.toContain('当前检查未指出缺口');
  });
  it('tolerates a literal verdict prefix while rejecting ambiguous verdicts and bad dependencies', () => {
    const work = review('Premise\nClaim', [
      ['verdict sound', '-', citation],
      ['verdict incorrect', '1', citation],
    ]);
    const note = work.responses[0]!;
    expect(lineReviews(note)?.[0]?.citation).toBeUndefined();
    expect(lineReviews(note)?.[0]?.next).toBe('Cite the original bound.');
    expect(lineReviews(note)?.[1]?.verdict).toBe('incorrect');
    expect(diagnoseProof(work).steps[1]?.category).toBe('math');
    for (const bad of ['sound,incorrect', 'verdict gap?', 'not incorrect'])
      expect(lineReviews({ ...note, answer: note.answer.replace('verdict incorrect', bad) })).toBeUndefined();
    expect(lineReviews({ ...note, answer: note.answer.replace('@uses 1', '@uses 2') })).toBeUndefined();
  });
  it('prioritizes a missing prerequisite over its consequences and drops stale advice', () => {
    const w = review('A\nB\nC\nD', [
      ['sound', '-'],
      ['gap', '1'],
      ['incorrect', '2'],
      ['sound', '1', citation],
    ]);
    expect(diagnoseProof(w).order).toEqual([2, 3, 4]);
    expect(diagnoseProof({ ...w, text: 'A\nB\nC\nchanged' }).order).toEqual([]);
  });
});

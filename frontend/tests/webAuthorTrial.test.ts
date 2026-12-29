import { describe, expect, it } from 'vitest';
import {
  allocation,
  codes,
  collectTrials,
  trialSummary,
  trialReceipt,
  type TrialReceipt,
  type Paper,
} from '../scripts/author-study/comparison';
import { summary, initial, type Response } from '../scripts/author-study/records';
import { ReviewClock } from '../scripts/author-study/ReviewTimer';
import { issueOrder, readProof } from '../scripts/author-study/proofReport';
import { sourceHash } from '../apps/web/client/researchProblemDraft';
import { diagnoseProof } from '../apps/web/client/informalProof';
import { freshWork } from '../apps/web/client/derivationNotebook';
import { diagnosisReport } from '../apps/web/client/proofDiagnosisReport';

const version = 'compare-v1-0123456789abcdef';
const keyed: Record<Paper, [number, number]> = { A: [3, 1], B: [3, 2], C: [0, 0], D: [0, 1], E: [3, 1] };
function sample(code: string): TrialReceipt {
  return {
    schema: 'theoremos.author-comparison.v1',
    code,
    consent: true,
    version,
    answers: allocation(code).map(({ paper, assisted }) => ({
      paper,
      assisted,
      step: keyed[paper][0],
      reason: keyed[paper][1],
      downstream: paper === 'A' ? '4' : null,
      quit: false,
      located: 2,
      seconds: assisted ? 3 : 5,
    })),
  };
}
const score = (rows: unknown[]) => trialSummary(collectTrials(rows, version));
describe('offline comparison', () => {
  it('balances topic, correctness, position and assistance within the planned rotation', () => {
    const placements = new Set<string>();
    for (const code of codes) {
      const plan = allocation(code);
      expect(new Set(plan.map(a => a.paper)).size).toBe(4);
      expect(plan.filter(a => a.assisted)).toHaveLength(2);
      expect(plan.filter(a => a.assisted && ['A', 'B'].includes(a.paper))).toHaveLength(1);
      plan.forEach((a, i) => placements.add([a.paper, i, a.assisted].join('-')));
    }
    expect(placements.size).toBe(32);
  });
  it('scores a single paired difference per reader and enforces the full cohort gate', () => {
    const rows = codes.map(sample);
    expect(score([])).toMatchObject({ delta: null, outcome: 'inconclusive' });
    expect(score(rows.slice(1))).toMatchObject({ delta: 4, outcome: 'inconclusive' });
    expect(score(rows)).toMatchObject({
      delta: 4,
      outcome: 'supportive',
      assisted: { correct: 16, located: 16 },
      independent: { correct: 16 },
    });
    for (const row of rows) for (const item of row.answers) item.seconds = 4;
    expect(score(rows)).toMatchObject({ delta: 0, outcome: 'null' });
    for (const row of rows.slice(0, 3)) row.answers[0]!.seconds = 400;
    expect(score(rows).delta).toBe(0);
  });
  it('a correct location with a wrong dependency or unexplained answer still counts against quality', () => {
    const rows = codes.map(sample);
    const a = rows[0]!.answers[0]!;
    a.downstream = '5';
    expect(score(rows)).toMatchObject({ outcome: 'adverse', assisted: { located: 16, correct: 15 } });
    a.downstream = '4';
    a.reason = 3;
    expect(score(rows).assisted.unsure).toBe(1);
    const c = rows[0]!.answers.find(r => r.paper === 'C')!;
    c.step = 2;
    expect(score(rows).assisted.wrongEdit).toBe(1);
  });
  it('rejects wrong versions, impossible durations, permuted items and text in a response', () => {
    const row = sample('C01');
    const a = row.answers[0]!;
    for (const patch of [
      { seconds: 1 },
      { step: 6 },
      { step: null },
      { downstream: null },
      { assisted: false },
      { reason: 4 },
      { paper: 'B' },
      { note: 'draft' },
    ]) {
      expect(trialReceipt.safeParse({ ...row, answers: [{ ...a, ...patch }, ...row.answers.slice(1)] }).success).toBe(
        false,
      );
    }
    expect(
      collectTrials(
        [
          { ...row, version: 'compare-v1-aaaaaaaaaaaaaaaa' },
          { ...row, consent: false },
          { ...row, code: 'C09' },
          { ...row, answers: [] },
          null,
        ],
        version,
      ).invalid,
    ).toBe(5);
  });
  it('keeps practice, conflicts, repeats and exits outside paired results', () => {
    const row = sample('C01');
    const conflict = sample('C01');
    conflict.answers[1]!.seconds = 6;
    const early = sample('C02');
    early.answers = early.answers.slice(0, 1);
    Object.assign(early.answers[0]!, { quit: true, step: null, located: null, reason: null, downstream: null });
    const result = collectTrials([row, row, conflict, sample('demo'), early, sample('C03')], version);
    expect(result).toMatchObject({ duplicates: 1, practice: 1, conflicts: ['C01'], invalid: 0 });
    expect(trialSummary(result)).toMatchObject({ complete: 1, quit: 1, outcome: 'inconclusive' });
  });
  it('keeps an unreported wait distinct from zero and counts exact explanations separately', () => {
    const item: Response = {
      schema: 'theorem-os.author-response.v1',
      slot: 'T1',
      consent: true,
      deliveredAt: '2020-01-01T00:00:00.000Z',
      focus: 'step',
      assisted: false,
      finding: 'clear',
      location: 'na',
      decision: 'keep',
      minutes: 2,
      falseMinutes: 0,
      waitMinutes: null,
      willing: 'maybe',
      shared: false,
    };
    const a = initial(item);
    expect(summary([a])).toMatchObject({ medianWait: null, waitCount: 0 });
    const b = initial({ ...item, slot: 'L1', waitMinutes: 0, falseMinutes: 1, location: 'exact' });
    expect(summary([a, b])).toMatchObject({ medianWait: 0, waitCount: 1, medianFalse: 0.5, exact: 1 });
  });
  it('keeps false alarm time inside active review across breaks and repeated resume events', () => {
    const c = new ReviewClock();
    c.resume(0);
    c.mark(true, 1500);
    c.pause(4000);
    c.pause(4100);
    expect(c.read(8000)).toMatchObject({ running: false, seconds: 4, falseSeconds: 2.5 });
    c.resume(9000);
    c.resume(9800);
    c.mark(false, 11000);
    c.pause(12250);
    expect(c.read(13000)).toMatchObject({ seconds: 7.25, falseSeconds: 4.5 });
  });
});

describe('whole-draft report in the author trial', () => {
  async function example() {
    const w = {
      ...freshWork({
        title: 'Draft',
        scope: 'solve:claim',
        initial: 'x ≥ 0\n\nFrom step 8, x ≥ 0.\nFrom step 1, x > 0.',
        problem: 'Check',
      }),
      premiseCount: 1,
    };
    return JSON.parse((await diagnosisReport(diagnoseProof(w), {}, 'zh')).json);
  }
  it('opens current exports with their review order and earlier reports in original order', async () => {
    const raw = await example();
    const current = await readProof(raw);
    expect(issueOrder(current)).toEqual([3, 2]);
    expect(current.steps[2]?.sourceLine).toBe(4);
    const old = {
      ...raw,
      reviewOrder: undefined,
      steps: raw.steps.map((s: object) => ({ ...s, category: undefined, guidance: undefined })),
    };
    expect(issueOrder(await readProof(old))).toEqual([2, 3]);
  });
  it('refuses mismatched source text, blank-line offsets, references, missing findings and repeated step numbers', async () => {
    const raw = await example();
    for (const patch of [
      { manuscriptSha256: await sourceHash('other') },
      { first: 3 },
      { reviewOrder: [2, 2] },
      { reviewOrder: [2] },
      { reviewOrder: [3, 4] },
    ])
      await expect(readProof({ ...raw, ...patch })).rejects.toThrow();
    for (const patch of [{ sourceLine: 3 }, { step: 2 }, { quote: 'wrong' }, { uses: [3] }])
      await expect(
        readProof({ ...raw, steps: [...raw.steps.slice(0, 2), { ...raw.steps[2], ...patch }] }),
      ).rejects.toThrow();
  });
});

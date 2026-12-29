import { describe, expect, it } from 'vitest';
import {
  combine,
  initial,
  notebook,
  packageReport,
  recordSchema,
  repeated,
  response,
  slots,
  summary,
  windowMs,
  type Response,
} from '../scripts/author-study/records';

const start = Date.UTC(2020, 0, 10, 4, 12);
const at = (ms: number) => new Date(start + ms).toISOString();
const author: Response = {
  schema: 'theorem-os.author-response.v1',
  slot: 'T1',
  consent: true,
  deliveredAt: at(0),
  focus: 'step',
  assisted: false,
  finding: 'new',
  location: 'bypassed',
  decision: 'planned',
  minutes: 3,
  falseMinutes: 1,
  waitMinutes: null,
  willing: 'yes',
  shared: false,
};
function finished(slot: Response['slot'], submittedAt: string | null) {
  const row = initial({ ...author, slot });
  return recordSchema.parse({
    ...row,
    follow: { ...row.follow, activity: submittedAt ? 'new' : 'none', submittedAt, checkedAt: at(windowMs) },
  });
}

describe('author pilot records', () => {
  it('reads old packages and displays first-submission diagnostics without exporting proof text in feedback', () => {
    const report = {
      schema: 'theorem-os.draft-verification.v1',
      originalSha256: 'a'.repeat(64),
      draftSha256: 'b'.repeat(64),
      proofCheck: 'checked',
      targets: [{ name: 'powZero', header: 'n ^ 0 = 1' }],
      review: { summary: '', questions: [], issues: [] },
      history: [],
    };
    expect(packageReport.parse(report).declarations).toEqual([]);
    const row = {
      name: 'powZero',
      sourceLine: 'have h : n + 1 = n := Nat.pow_zero n',
      proof: {
        status: 'failed',
        line: 3,
        deps: [],
        error: { line: 4, column: 25, kind: 'mismatch', types: { actual: 'n ^ 0 = 1', expected: 'n + 1 = n' } },
      },
    };
    expect(packageReport.parse({ ...report, declarations: [row] }).declarations).toEqual([row]);
    expect(response.safeParse({ ...author, sourceLine: row.sourceLine }).success).toBe(false);
  });
  it('keeps rehearsal, identifiers, invalid dates and impossible durations out of the cohort', () => {
    expect(() => initial({ ...author, slot: 'demo' })).toThrow();
    for (const patch of [
      { consent: false },
      { slot: 'T5' },
      { minutes: 0 },
      { falseMinutes: 4 },
      { waitMinutes: -1 },
      { note: 'private draft' },
      { deliveredAt: '2020-02-31T00:00:00.000Z' },
      { deliveredAt: new Date(Date.now() + 60000).toISOString() },
    ])
      expect(response.safeParse({ ...author, ...patch }).success).toBe(false);
  });
  it('keeps intention and self reports distinct from observed changes and reuse', () => {
    const a = initial(author);
    expect(summary([a])).toMatchObject({
      gate: 'pending',
      willing: 1,
      reported: 0,
      compared: 0,
      bypassed: 1,
      returns: 0,
      median: 3,
    });
    expect(summary([initial({ ...author, decision: 'proof' })])).toMatchObject({ reported: 1, compared: 0 });
    const update = (patch: object) => recordSchema.parse({ ...a, follow: { ...a.follow, ...patch } });
    expect(() => update({ compared: true })).toThrow();
    expect(summary([update({ adoption: 'wording', compared: true })])).toMatchObject({ reported: 1, compared: 1 });
    for (const activity of ['same', 'prompted', 'reported', 'pending', 'none'])
      expect(repeated(update({ activity }))).toBe(false);
    expect(() => update({ activity: 'new' })).toThrow();
    expect(() => update({ activity: 'reported', checkedAt: at(windowMs) })).toThrow();
    expect(() => update({ checkedAt: at(windowMs - 1) })).toThrow();
    expect(() => update({ submittedAt: at(1), activity: 'same' })).toThrow();
  });
  it('uses the exact delivery time, including the final instant of the 14-day window', () => {
    for (const delta of [0, -1]) expect(() => finished('L1', at(delta))).toThrow();
    expect(repeated(finished('T1', at(windowMs)))).toBe(true);
    expect(repeated(finished('T1', at(windowMs + 1)))).toBe(false);
    expect(summary([])).toMatchObject({ size: 0, median: null, gate: 'pending' });
  });
  it('requires both cohorts and full follow-up for the pilot decision', () => {
    const trial = (ids: string[]) => slots.map(s => finished(s, ids.includes(s) ? at(60000) : null));
    const pass = trial(['T1', 'L1', 'L2']);
    expect(summary(pass)).toMatchObject({ gate: 'met', tex: 1, lean: 2, returns: 3, complete: 8 });
    expect(summary(pass.slice(0, 7)).gate).toBe('pending');
    expect(summary([...pass.slice(0, 7), initial({ ...author, slot: 'L4' })]).gate).toBe('pending');
    expect(summary(trial(['T1', 'T2', 'T3'])).gate).toBe('below');
    expect(summary(trial(['T1', 'L1'])).gate).toBe('below');
  });
  it('merges duplicates idempotently, preserves follow-up and rejects ambiguous backups', () => {
    const item = finished('L1', at(1));
    const replay = initial(item.first);
    expect(combine([item], [replay, item])).toEqual([item]);
    expect(combine([], [replay, item])).toEqual([item]);
    expect(() => combine([item], [initial({ ...item.first, decision: 'proof' })])).toThrow('L1');
    expect(() => notebook.parse({ schema: 'theorem-os.author-study.v1', entries: [item, item] })).toThrow();
  });
});

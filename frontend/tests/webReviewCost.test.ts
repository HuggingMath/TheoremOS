import { describe, expect, it } from 'vitest';
import { Stopwatch, collect, receipt, statistics } from '../scripts/review-cost/records';

const version = 'review-cost-v1-1234567890abcdef';
const record = {
  code: 'P01',
  version,
  before: { choice: 'keep', seconds: 12 },
  after: { choice: 'unknown', seconds: 17 },
};
describe('two-part review timing', () => {
  it('counts only active intervals and ignores repeated visibility events', () => {
    const timer = new Stopwatch();
    timer.resume(0);
    timer.resume(150);
    timer.pause(1250);
    timer.pause(3000);
    expect(timer.seconds(65000)).toBe(1.25);
    timer.resume(65000);
    expect(timer.seconds(65750)).toBe(2);
  });
  it('isolates practice, malformed records and other material versions', () => {
    const data = [
      null,
      { ...record, code: 'demo' },
      { ...record, name: 'sample' },
      { ...record, code: 'P11' },
      { ...record, version: 'review-cost-v1-abcdef1234567890' },
      { ...record, after: { choice: 'keep', seconds: 0 } },
      { ...record, after: null },
    ];
    const result = collect(data, version);
    expect(result).toMatchObject({ skipped: 1, invalid: 6, rows: [] });
    expect(statistics(result.rows)).toMatchObject({ complete: 0, total: null, before: null, after: null });
  });
  it('excludes both versions of a conflicting slot regardless of order', () => {
    const edited = { ...record, after: { choice: 'keep', seconds: 18 } };
    expect(collect([record, record], version)).toMatchObject({ duplicates: 1, rows: [record] });
    for (const inputs of [
      [edited, record],
      [record, edited],
    ])
      expect(collect(inputs, version)).toMatchObject({ conflicts: ['P01'], rows: [] });
  });
  it('counts quits at either stage separately and keeps unresolved judgments', () => {
    const quit = { choice: 'quit', seconds: 22 };
    expect(receipt.safeParse({ ...record, before: quit }).success).toBe(false);
    const { rows } = collect(
      [record, { ...record, code: 'P02', before: quit, after: null }, { ...record, code: 'P03', after: quit }],
      version,
    );
    expect(statistics(rows)).toEqual({ complete: 1, quit: 2, undecided: 1, before: 12, after: 17, total: 29 });
  });
  it('takes the median of paired totals', () => {
    const rows = [
      [10, 20],
      [15, 7],
      [4, 18],
    ].map(([first, last], i) =>
      receipt.parse({
        ...record,
        code: 'P0' + (i + 1),
        before: { choice: 'keep', seconds: first },
        after: { choice: 'edit', seconds: last },
      }),
    );
    expect(statistics(rows)).toMatchObject({ complete: 3, before: 10, after: 18, total: 22 });
  });
});

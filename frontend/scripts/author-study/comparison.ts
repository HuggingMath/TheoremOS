import { z } from 'zod';
import { median } from '../review-cost/records';

export const tasks = ['A', 'B', 'C', 'D'] as const;
export type Task = (typeof tasks)[number];
export type Paper = Task | 'E';
export type Material = {
  paper: Paper;
  problem: string;
  given: number;
  lines: string[];
  reasons: string[];
  comments?: string[];
};
export type Packet = { version: string; code: string; materials: Material[] };
export const codes = Array.from({ length: 8 }, (_, i) => 'C0' + (i + 1));
const orders: Task[][] = [
  ['A', 'B', 'D', 'C'],
  ['B', 'C', 'A', 'D'],
  ['C', 'D', 'B', 'A'],
  ['D', 'A', 'C', 'B'],
];
export function allocation(code: string): { paper: Paper; assisted: boolean }[] {
  if (code === 'demo') return [{ paper: 'E', assisted: true }];
  const index = codes.indexOf(code);
  if (index < 0) throw Error('Unknown code');
  const row = Math.floor(index / 2);
  const reports = row % 2 === 0 ? 'AC' : 'AD';
  return orders[row]!.map(paper => ({ paper, assisted: reports.includes(paper) === (index % 2 === 0) }));
}
const seconds = z
  .number()
  .finite()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER / 4000);
const attempt = z
  .object({
    paper: z.enum([...tasks, 'E']),
    assisted: z.boolean(),
    step: z.number().int().min(-1).nullable(),
    located: seconds.positive().nullable(),
    seconds,
    reason: z.number().int().min(0).max(3).nullable(),
    downstream: z.enum(['4', '5', 'both', 'none', 'unsure']).nullable(),
    quit: z.boolean(),
  })
  .strict();
export type Attempt = z.infer<typeof attempt>;
const lengths = { A: 5, B: 3, C: 2, D: 3, E: 3 };
export const trialReceipt = z
  .object({
    schema: z.literal('theoremos.author-comparison.v1'),
    version: z.string().regex(/^compare-v1-[0-9a-f]{16}$/),
    code: z.string().regex(/^(?:C0[1-8]|demo)$/),
    consent: z.literal(true),
    answers: z.array(attempt).min(1).max(4),
  })
  .strict()
  .refine(record => {
    if (!codes.includes(record.code) && record.code !== 'demo') return false;
    const plan = allocation(record.code);
    const last = record.answers.at(-1);
    if (record.answers.length > plan.length || (!last?.quit && record.answers.length !== plan.length)) return false;
    return record.answers.every((item, i) => {
      const expected = plan[i]!;
      if (item.paper !== expected.paper || item.assisted !== expected.assisted) return false;
      if ((item.step === null) !== (item.located === null)) return false;
      const given = item.paper === 'B' || item.paper === 'D' ? 2 : 1;
      if (item.step !== null && (item.step > lengths[item.paper] || (item.step > 0 && item.step <= given)))
        return false;
      if (item.located !== null && item.located > item.seconds) return false;
      if (item.quit) return item === last && item.reason === null && item.downstream === null;
      return item.step !== null && item.reason !== null && (item.paper === 'A') === (item.downstream !== null);
    });
  });
export type TrialReceipt = z.infer<typeof trialReceipt>;
export function collectTrials(values: unknown[], version: string) {
  const seen = new Map<string, TrialReceipt>();
  const conflicts = new Set<string>();
  let practice = 0,
    invalid = 0,
    duplicates = 0;
  for (const value of values) {
    const result = trialReceipt.safeParse(value);
    if (!result.success || result.data.version !== version) {
      invalid++;
      continue;
    }
    const item = result.data;
    if (item.code === 'demo') {
      practice++;
      continue;
    }
    const prior = seen.get(item.code);
    if (!prior) seen.set(item.code, item);
    else if (JSON.stringify(item) === JSON.stringify(prior)) duplicates++;
    else conflicts.add(item.code);
  }
  const rows = codes.flatMap(code => (seen.has(code) && !conflicts.has(code) ? [seen.get(code)!] : []));
  return { rows, practice, invalid, duplicates, conflicts: [...conflicts].sort() };
}
// Answer keys live only in the organizer's bundle.
const key = {
  A: { step: 3, reason: 1 },
  B: { step: 3, reason: 2 },
  C: { step: 0, reason: 0 },
  D: { step: 0, reason: 1 },
};
function describe(items: Attempt[]) {
  let located = 0,
    correct = 0,
    wrongEdit = 0,
    unsure = 0;
  for (const a of items) {
    if (a.paper === 'E' || a.quit) throw Error('Only completed trial items can be scored');
    const target = key[a.paper];
    if (a.step === target.step) {
      located++;
      if (a.reason === target.reason && (a.paper !== 'A' || a.downstream === '4')) correct++;
    }
    if (target.step === 0 && a.step !== null && a.step > 0) wrongEdit++;
    if (a.step === -1 || a.reason === 3 || a.downstream === 'unsure') unsure++;
  }
  return {
    count: items.length,
    located,
    correct,
    wrongEdit,
    unsure,
    seconds: median(items.map(a => a.seconds)),
    locateSeconds: median(items.map(a => a.located!)),
  };
}
export function trialSummary(batch: ReturnType<typeof collectTrials>) {
  const completed = batch.rows.filter(r => !r.answers.at(-1)!.quit);
  const times = completed.map(r => {
    const total = (assisted: boolean) =>
      r.answers.filter(a => a.assisted === assisted).reduce((s, a) => s + Math.round(1000 * a.seconds), 0);
    const independent = total(false),
      assisted = total(true);
    return {
      code: r.code,
      independent: independent / 1000,
      assisted: assisted / 1000,
      delta: (independent - assisted) / 1000,
    };
  });
  const items = completed.flatMap(r => r.answers);
  function both(rows: Attempt[]) {
    return { independent: describe(rows.filter(a => !a.assisted)), assisted: describe(rows.filter(a => a.assisted)) };
  }
  const { independent, assisted } = both(items);
  const delta = median(times.map(t => t.delta));
  const harm =
    assisted.located < independent.located ||
    assisted.correct < independent.correct ||
    assisted.wrongEdit > independent.wrongEdit ||
    assisted.unsure > independent.unsure;
  let outcome: 'inconclusive' | 'adverse' | 'supportive' | 'null' = 'inconclusive';
  if (completed.length === codes.length && delta !== null)
    outcome = harm ? 'adverse' : delta > 0 ? 'supportive' : 'null';
  return {
    complete: completed.length,
    quit: batch.rows.length - completed.length,
    outcome,
    delta,
    independent,
    assisted,
    times,
    byTask: tasks.map(paper => ({ paper, ...both(items.filter(a => a.paper === paper)) })),
  };
}

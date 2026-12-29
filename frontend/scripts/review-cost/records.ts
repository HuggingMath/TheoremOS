import { z } from 'zod';

export const choices = {
  keep: '保留原推理',
  edit: '需要改稿',
  unknown: '暂不能判断',
  quit: '放弃本次核查',
};
const reading = z
  .object({
    choice: z.enum(['keep', 'edit', 'unknown', 'quit']),
    seconds: z
      .number()
      .positive()
      .finite()
      .max(Number.MAX_SAFE_INTEGER / 1000),
  })
  .strict();
export type Reading = z.infer<typeof reading>;
export const receipt = z
  .object({
    version: z.string().regex(/^review-cost-v1-[a-f0-9]{16}$/),
    code: z.string().regex(/^(demo|P0[1-9]|P10)$/),
    before: reading,
    after: reading.nullable(),
  })
  .strict()
  .refine(r => (r.before.choice === 'quit') === (r.after === null));
export type Receipt = z.infer<typeof receipt>;

// An earlier submission and a conflicting revision both require manual reconciliation.
export function collect(inputs: unknown[], version: string) {
  const seen = new Map<string, Receipt>();
  const conflict = new Set<string>();
  let skipped = 0,
    invalid = 0,
    duplicates = 0;
  for (const input of inputs) {
    const parsed = receipt.safeParse(input);
    if (!parsed.success || parsed.data.version !== version) {
      invalid++;
      continue;
    }
    const row = parsed.data;
    if (row.code === 'demo') {
      skipped++;
      continue;
    }
    const old = seen.get(row.code);
    if (!old) seen.set(row.code, row);
    else if (JSON.stringify(old) === JSON.stringify(row)) duplicates++;
    else conflict.add(row.code);
  }
  const rows = [...seen.values()].filter(row => !conflict.has(row.code)).sort((a, b) => a.code.localeCompare(b.code));
  return { rows, skipped, invalid, duplicates, conflicts: [...conflict].sort() };
}

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = values.sort((a, b) => a - b);
  const i = Math.floor(sorted.length / 2);
  return (sorted[i]! + sorted[sorted.length - i - 1]!) / 2;
}
export function statistics(rows: Receipt[]) {
  const complete = rows.flatMap(r =>
    r.after && r.after.choice !== 'quit' ? [{ before: r.before, after: r.after }] : [],
  );
  return {
    complete: complete.length,
    quit: rows.length - complete.length,
    undecided: complete.filter(r => r.after.choice === 'unknown').length,
    before: median(complete.map(r => r.before.seconds)),
    after: median(complete.map(r => r.after.seconds)),
    total: median(complete.map(r => r.before.seconds + r.after.seconds)),
  };
}

export class Stopwatch {
  private started?: number;
  private elapsed = 0;
  resume(now: number) {
    this.started ??= now;
  }
  pause(now: number) {
    if (this.started === undefined) return;
    this.elapsed += Math.max(0, now - this.started);
    this.started = undefined;
  }
  seconds(now: number) {
    return Math.round(this.elapsed + (this.started === undefined ? 0 : Math.max(0, now - this.started))) / 1000;
  }
}

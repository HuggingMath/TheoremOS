import { z } from 'zod';
import { median } from '../review-cost/records';
import { impactProofSchema } from '../../src/math/formalizationImpactProtocol';

export const slots = ['T1', 'T2', 'T3', 'T4', 'L1', 'L2', 'L3', 'L4'] as const;
export const windowMs = 14 * 24 * 60 * 60 * 1000;
const elapsed = z.number().finite().min(0);
const timestamp = z
  .string()
  .datetime()
  .refine(value => {
    const date = new Date(value);
    return Number.isFinite(+date) && date.toISOString() === value && +date <= Date.now();
  });
export const edits = ['assumption', 'conclusion', 'proof', 'wording'] as const;
export const response = z
  .object({
    schema: z.literal('theorem-os.author-response.v1'),
    slot: z.enum([...slots, 'demo']),
    consent: z.literal(true),
    deliveredAt: timestamp,
    focus: z.enum(['hypothesis', 'direction', 'arguments', 'step', 'other']),
    assisted: z.boolean(),
    finding: z.enum(['new', 'known', 'clear', 'false', 'uncertain']),
    location: z.enum(['exact', 'partial', 'bypassed', 'missed', 'na']),
    decision: z.enum([...edits, 'planned', 'keep', 'declined', 'pending']),
    minutes: elapsed.positive(),
    falseMinutes: elapsed,
    waitMinutes: elapsed.nullable(),
    willing: z.enum(['yes', 'maybe', 'no']),
    shared: z.boolean(),
  })
  .strict()
  .refine(r => r.falseMinutes <= r.minutes);
export type Response = z.infer<typeof response>;
export const followup = z
  .object({
    adoption: z.enum(['unknown', 'none', ...edits]),
    compared: z.boolean(),
    shared: z.boolean(),
    activity: z.enum(['pending', 'none', 'same', 'prompted', 'reported', 'new']),
    submittedAt: timestamp.nullable(),
    checkedAt: timestamp.nullable(),
  })
  .strict();
export type Followup = z.infer<typeof followup>;
export const recordSchema = z
  .object({ first: response, follow: followup })
  .strict()
  .refine(({ first, follow }) => {
    if (first.slot === 'demo') return false;
    const start = Date.parse(first.deliveredAt);
    if (follow.compared && !isEdit(follow.adoption)) return false;
    if (
      follow.checkedAt &&
      (Date.parse(follow.checkedAt) < start + windowMs ||
        follow.activity === 'reported' ||
        follow.activity === 'pending')
    )
      return false;
    if (follow.activity === 'new') return !!follow.submittedAt && Date.parse(follow.submittedAt) > start;
    return !follow.submittedAt;
  });
export type RecordRow = z.infer<typeof recordSchema>;
export const notebook = z
  .object({
    schema: z.literal('theorem-os.author-study.v1'),
    entries: z.array(recordSchema).max(slots.length),
  })
  .strict()
  .refine(book => new Set(book.entries.map(x => x.first.slot)).size === book.entries.length);

export function isEdit(decision: string) {
  return edits.some(value => value === decision);
}
export function initial(first: Response): RecordRow {
  const follow: Followup = {
    adoption: 'unknown',
    compared: false,
    shared: false,
    activity: 'pending',
    submittedAt: null,
    checkedAt: null,
  };
  return recordSchema.parse({ first, follow });
}

// A duplicate receipt cannot erase later observations. Conflicting codes need an explicit correction.
export function combine(rows: RecordRow[], incoming: RecordRow[]) {
  const result = new Map(rows.map(r => [r.first.slot, r]));
  for (const row of incoming) {
    const old = result.get(row.first.slot);
    if (!old) {
      result.set(row.first.slot, row);
      continue;
    }
    if (JSON.stringify(old) === JSON.stringify(row) || JSON.stringify(initial(old.first)) === JSON.stringify(row))
      continue;
    if (JSON.stringify(old) === JSON.stringify(initial(row.first))) {
      result.set(row.first.slot, row);
      continue;
    }
    throw new Error(row.first.slot);
  }
  return [...result.values()];
}
export function deadline(row: RecordRow) {
  return Date.parse(row.first.deliveredAt) + windowMs;
}
export function repeated(row: RecordRow) {
  const t = row.follow.submittedAt;
  return (
    row.follow.activity === 'new' &&
    t !== null &&
    Date.parse(t) > Date.parse(row.first.deliveredAt) &&
    Date.parse(t) <= deadline(row)
  );
}
export function reportedEdit(row: RecordRow) {
  return isEdit(row.follow.adoption === 'unknown' ? row.first.decision : row.follow.adoption);
}
export function summary(rows: RecordRow[]) {
  const count = (fn: (row: RecordRow) => boolean) => rows.filter(fn).length;
  const tex = count(r => repeated(r) && r.first.slot.startsWith('T'));
  const lean = count(r => repeated(r) && r.first.slot.startsWith('L'));
  const complete = count(r => !!r.follow.checkedAt && r.follow.activity !== 'pending');
  const waits = rows.flatMap(r => (r.first.waitMinutes === null ? [] : [r.first.waitMinutes]));
  return {
    size: rows.length,
    complete,
    tex,
    lean,
    returns: tex + lean,
    median: median(rows.map(r => r.first.minutes)),
    waitCount: waits.length,
    medianWait: median(waits),
    exact: count(r => r.first.location === 'exact'),
    medianFalse: median(rows.map(r => r.first.falseMinutes)),
    willing: count(r => r.first.willing === 'yes'),
    newFindings: count(r => r.first.finding === 'new'),
    falseMinutes: rows.reduce((sum, r) => sum + r.first.falseMinutes, 0),
    bypassed: count(r => r.first.location === 'bypassed'),
    reported: count(reportedEdit),
    compared: count(r => r.follow.compared),
    shared: count(r => r.first.shared || r.follow.shared),
    gate: complete < slots.length ? 'pending' : tex + lean >= 3 && tex > 0 && lean > 0 ? 'met' : 'below',
  } as const;
}

// Read only display fields from a local draft package. None of this object enters a response.
const excerpt = z.object({ originalFragment: z.string(), leanFragment: z.string(), explanation: z.string() });
export const packageReport = z.object({
  schema: z.literal('theorem-os.draft-verification.v1'),
  originalSha256: z.string().regex(/^[0-9a-f]{64}$/),
  draftSha256: z.string().regex(/^[0-9a-f]{64}$/),
  review: z.object({ summary: z.string(), issues: z.array(excerpt), questions: z.array(z.string()) }),
  proofCheck: z.enum(['checked', 'not_run', 'timed_out', 'unavailable']),
  declarations: z
    .array(
      z.object({
        name: z.string(),
        proof: impactProofSchema.optional(),
        sourceLine: z.string().max(131072).optional(),
      }),
    )
    .max(256)
    .default([]),
  targets: z
    .array(z.object({ name: z.string(), header: z.string(), proof: z.object({ status: z.string() }).optional() }))
    .min(1),
  history: z.array(
    z.object({
      changes: z.array(z.object({ name: z.string(), before: z.string(), after: z.string() })),
      observed: z.array(z.object({ name: z.string(), before: z.string(), after: z.string() })).default([]),
    }),
  ),
});

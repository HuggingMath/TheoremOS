import { z } from 'zod';
import { median } from '../review-cost/records';

export const codes = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08'] as const;
export const practice = (code: string) => code === 'demo' || code === 'demo2';
export const coefficient = (code: string) => (['demo', 'R01', 'R04', 'R06', 'R07'].includes(code) ? 4 : 3);
export const version = 'paper-trial-22-v1';
const nonnegative = z.number().int().min(0).safe();
const point = z.object({ ms: nonnegative, changes: nonnegative }).strict();
const verdict = z.enum(['keep', 'edit', 'unsure']);
const own = z.enum(['agree', 'dispute', 'unsure']);
const second = z.union([z.enum(['unavailable', 'end', 'opened', 'repeat', 'unsupported', 'checked']), own]);
const fields = z
  .object({
    version: z.literal(version),
    code: z.enum([...codes, 'demo', 'demo2']),
    activeMs: nonnegative,
    changes: nonnegative,
    hint: point.nullable(),
    repair: point.nullable(),
    inEffect: z.boolean(),
    first: z.object({ ms: nonnegative, verdict }).strict().nullable(),
    second,
    repeats: nonnegative,
    unsupported: nonnegative,
    evidence: z.enum(['valid', 'conflict', 'unknown']),
    outsideHelp: z.enum(['yes', 'no', 'unknown']),
    ownSource: z.enum(['yes', 'no', 'unknown']).nullable(),
  })
  .strict();

export type TrialRecord = z.infer<typeof fields>;
export type Code = TrialRecord['code'];
export type Verdict = z.infer<typeof verdict>;
export type Second = TrialRecord['second'];
export type Progress = Pick<TrialRecord, 'changes' | 'hint' | 'repair' | 'inEffect'>;
export const startProgress: Progress = { changes: 0, hint: null, repair: null, inEffect: false };
export const secondJudgment = (action: Second) => own.safeParse(action).success;

// One applied change can set several definitions. Later undo must not erase the first successful attempt.
export function changed(previous: Progress, inEffect: boolean, time: number): Progress {
  const changes = previous.changes + 1;
  const repair = previous.repair ?? (inEffect ? { ms: time, changes } : null);
  return { ...previous, changes, repair, inEffect };
}

export const trialRecord = fields.refine(row => {
  const { first, second, repair, hint, changes, inEffect, activeMs } = row;
  if (Boolean(first) !== (second !== 'unavailable') || secondJudgment(second) !== (row.ownSource !== null))
    return false;
  if (['unavailable', 'end', 'opened'].includes(second) && (row.repeats || row.unsupported)) return false;
  if ((second === 'repeat' && !row.repeats) || (second === 'unsupported' && !row.unsupported)) return false;
  const end = first?.ms ?? activeMs;
  if (end > activeMs || (inEffect && !repair)) return false;
  if (repair && (repair.changes === 0 || (!inEffect && changes === repair.changes))) return false;
  for (const mark of [repair, hint]) if (mark && (mark.ms > end || mark.changes > changes)) return false;
  if (hint && repair) return hint.changes < repair.changes ? hint.ms <= repair.ms : hint.ms >= repair.ms;
  return true;
});

export const correct = (r: TrialRecord) => r.first?.verdict === (coefficient(r.code) === 4 ? 'keep' : 'edit');
export const beforeHint = (r: TrialRecord) => !!r.repair && (!r.hint || r.hint.changes >= r.repair.changes);
export const independent = (r: TrialRecord) =>
  r.outsideHelp === 'no' && !r.hint && r.inEffect && correct(r) && r.evidence === 'conflict';
export const continued = (r: TrialRecord) =>
  r.outsideHelp === 'no' && r.ownSource === 'yes' && (r.second === 'agree' || r.second === 'dispute');

// Multiple exports for a single code are counted only when all validated versions agree.
export function collect(inputs: unknown[]) {
  const byCode = new Map<Code, TrialRecord>();
  const conflicts = new Set<Code>();
  let invalid = 0,
    demos = 0,
    duplicates = 0;
  for (const input of inputs) {
    const parsed = trialRecord.safeParse(input);
    if (!parsed.success) {
      invalid++;
      continue;
    }
    const record = parsed.data;
    if (practice(record.code)) {
      demos++;
      continue;
    }
    const previous = byCode.get(record.code);
    if (!previous) byCode.set(record.code, record);
    else if (JSON.stringify(previous) === JSON.stringify(record)) duplicates++;
    else conflicts.add(record.code);
  }
  const rows = codes.flatMap(code => (!conflicts.has(code) && byCode.has(code) ? [byCode.get(code)!] : []));
  const missing = codes.filter(code => !byCode.has(code));
  return { rows, missing, conflicts: codes.filter(code => conflicts.has(code)), invalid, demos, duplicates };
}

export function statistics(rows: TrialRecord[]) {
  const decided = rows.filter(r => r.first);
  const fixed = rows.filter(r => r.repair);
  const alone = rows.filter(independent);
  const answered = decided.filter(r => secondJudgment(r.second));
  const variants = [4, 3].map(k => {
    const group = rows.filter(r => coefficient(r.code) === k);
    return {
      k,
      total: group.length,
      correct: group.filter(correct).length,
      wrong: group.filter(r => r.first && r.first.verdict !== 'unsure' && !correct(r)).length,
      independent: group.filter(independent).length,
    };
  });
  return {
    total: rows.length,
    decided: decided.length,
    unsure: decided.filter(r => r.first!.verdict === 'unsure').length,
    conflictsRecognized: rows.filter(r => r.evidence === 'conflict').length,
    noHelp: rows.filter(r => beforeHint(r) && r.outsideHelp === 'no').length,
    fixed: fixed.length,
    stillFixed: decided.filter(r => r.inEffect).length,
    hint: rows.filter(r => r.hint).length,
    helped: rows.filter(r => r.outsideHelp === 'yes').length,
    unknownHelp: rows.filter(r => r.outsideHelp === 'unknown').length,
    changes: median(fixed.map(r => r.repair!.changes)),
    repairMs: median(fixed.map(r => r.repair!.ms)),
    decisionMs: median(decided.map(r => r.first!.ms)),
    correct: decided.filter(correct).length,
    independent: alone.length,
    continued: rows.filter(continued).length,
    independentContinued: alone.filter(continued).length,
    opened: decided.filter(r => r.second !== 'end').length,
    checked: answered.length + rows.filter(r => r.second === 'checked').length,
    repeated: rows.filter(r => r.repeats > 0).length,
    unsupported: rows.filter(r => r.unsupported > 0).length,
    variants,
  };
}

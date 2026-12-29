import { z } from 'zod';
import { median } from '../review-cost/records';
import { observation } from './fieldRecords';
import { audiences } from './texAuthor';

export const codes = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08'] as const;
export const adoptionVersion = 'theoremos.adoption.1';
const identity = {
  version: z.literal(adoptionVersion),
  code: z.enum([...codes, 'demo']),
  session: z.string().uuid(),
};
const answer = z.enum(['yes', 'no', 'unknown']);
const choice = z.enum(['keep', 'edit', 'unsure']);
const ms = z.number().int().safe().nonnegative();
const instant = ms.positive().max(8640000000000000 - observation);
const visit = z
  .object({
    ...identity,
    type: z.literal('visit'),
    activity: z.enum(['first', 'same', 'new', 'requested']),
    before: choice,
    usualMs: ms.positive().max(5999999999).nullable(),
    audience: z.enum(audiences),
    started: instant,
    ended: instant,
    activeMs: ms,
    decisionMs: ms.nullable(),
    status: z.enum(['valid', 'gap', 'refuted', 'blocked', 'premises', 'unread']),
    offer: z.enum(['wording', 'comparison', 'citation', 'none']),
    action: z.enum(['accept', 'manual', 'decline', 'intentional', 'none']),
    after: choice.nullable(),
    fits: answer,
    explains: answer,
    assisted: answer,
    willing: answer,
  })
  .strict();
export type Visit = z.infer<typeof visit>;
export const isEdit = (v: Visit) => v.action === 'accept' || v.action === 'manual';
export const isEvaluated = (v: Visit) => v.status === 'valid' || v.status === 'gap' || v.status === 'refuted';
export const tookPosition = (v: Visit) => isEvaluated(v) && (v.after === 'keep' || v.after === 'edit');

// An exit keeps the action already taken, but it supplies no final judgment.
export const visitRecord = visit.refine(v => {
  if (v.ended < v.started || v.activeMs > v.ended - v.started + 1000) return false;
  if (v.decisionMs !== null && v.decisionMs > v.activeMs) return false;
  if (v.action !== 'none' && v.decisionMs === null) return false;
  if (v.after === null && [v.fits, v.explains, v.assisted, v.willing].some(a => a !== 'unknown')) return false;
  if (v.offer === 'citation' && v.status !== 'gap') return false;
  if (v.offer === 'comparison' && v.status !== 'refuted') return false;
  if (v.offer === 'wording' && v.status !== 'valid') return false;
  if (v.action === 'intentional') return v.status === 'valid';
  return v.offer !== 'none' || v.action === 'none';
});
export const followRecord = z
  .object({
    ...identity,
    type: z.literal('follow'),
    observed: instant,
    match: z.enum(['copy', 'original', 'retained', 'reverted', 'changed', 'missing', 'ambiguous', 'unchanged']),
    compiled: answer,
    kept: answer,
    repeated: answer,
  })
  .strict();
export type Follow = z.infer<typeof followRecord>;
export type Feedback = Visit | Follow;
export const feedback = z.union([visitRecord, followRecord]);

export function compatible(first: Visit, later: Follow) {
  if (first.code !== later.code || first.session !== later.session || later.observed <= first.ended) return false;
  if (first.after === null || !isEvaluated(first)) return false;
  if (first.action !== 'intentional' && later.repeated !== 'unknown') return false;
  if (!isEdit(first) && (later.kept !== 'unknown' || ['original', 'retained', 'reverted'].includes(later.match)))
    return false;
  return !(isEdit(first) && later.match === 'unchanged');
}

// Each session has at most one original visit and one follow-up. The two files
// can arrive in either order. Conflicting files cannot be resolved by arrival order.
export function collectAdoption(inputs: unknown[], now = Date.now()) {
  const visits = new Map<string, Visit>();
  const later = new Map<string, Follow>();
  const conflicts = new Set<string>();
  const owners = new Map<string, string>();
  let duplicates = 0,
    invalid = 0,
    practice = 0;
  for (const input of inputs) {
    const parsed = feedback.safeParse(input);
    if (!parsed.success) {
      invalid++;
      continue;
    }
    const item = parsed.data;
    if (item.code === 'demo') {
      practice++;
      continue;
    }
    if ((item.type === 'visit' ? item.ended : item.observed) > now) {
      invalid++;
      continue;
    }
    const previous = owners.get(item.session);
    if (previous && previous !== item.code) {
      conflicts.add(previous);
      conflicts.add(item.code);
    }
    owners.set(item.session, item.code);
    const existing = item.type === 'visit' ? visits.get(item.session) : later.get(item.session);
    if (existing) {
      if (JSON.stringify(existing) === JSON.stringify(item)) duplicates++;
      else conflicts.add(item.code);
    } else if (item.type === 'visit') visits.set(item.session, item);
    else later.set(item.session, item);
  }
  let orphan = 0,
    late = 0;
  for (const item of later.values()) {
    const v = visits.get(item.session);
    if (!v) orphan++;
    else if (!compatible(v, item)) conflicts.add(item.code);
    else if (item.observed > v.ended + observation) late++;
  }
  const groups = [];
  const missing: string[] = [];
  for (const code of codes) {
    const all = [...visits.values()].filter(v => v.code === code);
    const initial = all.filter(v => v.activity === 'first');
    if (initial.length > 1) conflicts.add(code);
    if (conflicts.has(code)) continue;
    const first = initial[0];
    if (!first) {
      missing.push(code);
      orphan += all.length;
      continue;
    }
    const deadline = first.ended + observation;
    const next = later.get(first.session);
    const follow = next && next.observed <= deadline ? next : undefined;
    const returns = all.filter(v => v.activity !== 'first');
    const inWindow = returns.filter(v => v.started > first.ended && v.ended <= deadline);
    late += returns.length - inWindow.length;
    const voluntary = inWindow.some(v => v.activity === 'new' && tookPosition(v) && v.assisted === 'no');
    groups.push({ code, first, follow, voluntary, mature: now >= deadline });
  }
  return { groups, duplicates, invalid, practice, late, conflicts: [...conflicts].sort(), missing, orphan };
}
export type Cohort = ReturnType<typeof collectAdoption>;

export function adoptionCounts(data: Cohort) {
  const visits = data.groups.map(g => g.first);
  const completed = visits.filter(v => v.after !== null);
  const offered = visits.filter(v => v.offer !== 'none');
  const timed = visits.filter(v => tookPosition(v) && v.assisted === 'no');
  const paired = timed.flatMap(v => (v.usualMs === null ? [] : [v.activeMs - v.usualMs]));
  const edited = data.groups.filter(g => isEdit(g.first) && g.first.after !== null);
  const omissions = data.groups.filter(g => g.first.action === 'intentional' && g.first.after !== null);
  const eligible = data.groups.filter(g => tookPosition(g.first));
  const mature = eligible.filter(g => g.mature);
  return {
    first: visits.length,
    stopped: visits.length - completed.length,
    unsupported: visits.filter(v => !isEvaluated(v)).length,
    decided: eligible.length,
    explained: timed.filter(v => v.explains === 'yes' && v.fits === 'yes').length,
    completed: completed.length,
    misread: completed.filter(v => v.fits === 'no').length,
    willing: completed.filter(v => v.willing === 'yes').length,
    offered: offered.length,
    accepted: offered.filter(v => v.action === 'accept').length,
    manual: offered.filter(v => v.action === 'manual').length,
    declined: offered.filter(v => v.action === 'decline').length,
    marked: visits.filter(v => v.action === 'intentional').length,
    edited: edited.length,
    tracked: edited.filter(g => g.follow).length,
    retained: edited.filter(g => g.follow?.match === 'retained').length,
    rewritten: edited.filter(g => g.follow?.match === 'changed').length,
    unlocated: edited.filter(g => g.follow?.match === 'missing' || g.follow?.match === 'ambiguous').length,
    reported: edited.filter(g => g.follow?.kept === 'yes').length,
    answered: edited.filter(g => g.follow && g.follow.kept !== 'unknown').length,
    compiled: edited.filter(g => g.follow?.compiled === 'yes' && g.follow.match === 'retained').length,
    reverted: edited.filter(g => g.follow?.match === 'reverted').length,
    copies: edited.filter(g => ['original', 'copy'].includes(g.follow?.match ?? '')).length,
    omitted: omissions.length,
    bothered: omissions.filter(g => g.follow?.repeated === 'yes').length,
    asked: omissions.filter(g => g.follow && g.follow.repeated !== 'unknown').length,
    timed: timed.length,
    medianMs: median(timed.map(v => v.activeMs)),
    difference: median([...paired]),
    paired: paired.length,
    returned: eligible.filter(g => g.voluntary).length,
    mature: mature.length,
    observed: mature.filter(g => g.voluntary).length,
  };
}

import { z } from 'zod';
import { median } from '../review-cost/records';
import type { Decision } from './paperAnalysis';
import type { Analysis } from './paperTex';
import type { PeerReply } from './paperPeer';

export const fieldVersion = 'theoremos.field.1';
export const targetedVersion = 'theoremos.field.2';
export const fieldCodes = ['F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F07', 'F08'] as const;
export const observation = 14 * 24 * 3600000;
const duration = z.number().int().safe().nonnegative();
const instant = duration.positive().max(8640000000000000 - observation);
const finding = z.enum(['supported', 'gap', 'unread', 'counterexample', 'missing']);
const position = z.enum(['first', 'other', 'missing']);
const verdict = z.enum(['keep', 'edit', 'unsure']);
const peer = z
  .object({
    first: z.enum(['holds', 'fails', 'unsure']),
    verdict: z.enum(['agree', 'dispute', 'condition', 'open']),
    firstMs: duration.nullable(),
    totalMs: duration.nullable(),
  })
  .strict()
  .refine(p => (p.firstMs === null ? p.totalMs === null : p.totalMs !== null && p.firstMs <= p.totalMs));

// Only these fields can leave the author workspace in a field receipt.
const receipt = z
  .object({
    version: z.literal(fieldVersion),
    code: z.enum([...fieldCodes, 'demo']),
    session: z.string().uuid(),
    started: instant,
    ended: instant,
    activeMs: duration,
    setupMs: duration,
    activity: z.enum(['first', 'same', 'new', 'requested']),
    kind: z.enum(['identity', 'mesh', 'columns']),
    baselineMs: duration.positive().nullable(),
    before: verdict,
    after: verdict,
    initial: position,
    located: z.boolean(),
    status: finding,
    quoted: z.boolean(),
    action: z.enum(['none', 'agree', 'dispute', 'draft', 'rechecked']),
    replyCount: duration,
    peer: peer.nullable(),
    result: z.enum(['explained', 'located', 'missed', 'false', 'unsupported', 'stopped']),
    assisted: z.enum(['yes', 'no', 'unknown']),
    own: z.boolean(),
  })
  .strict();
const targeted = receipt.extend({
  version: z.literal(targetedVersion),
  opening: z.enum(['review', 'unread', 'premise', 'missing']),
});
export type FieldSnapshot = Pick<FieldReceipt, 'status' | 'quoted' | 'action' | 'peer' | 'replyCount'>;
export const fieldReceipt = z.discriminatedUnion('version', [receipt, targeted]).refine(r => {
  if (
    r.version === targetedVersion &&
    (r.initial === 'missing') !== (r.opening === 'premise' || r.opening === 'missing')
  )
    return false;
  if (r.ended < r.started || r.setupMs > r.activeMs || r.activeMs > r.ended - r.started + 1000) return false;
  if (r.peer && !r.replyCount) return false;
  if (r.status === 'missing' && (r.action !== 'none' || r.peer || r.quoted)) return false;
  if ((r.status === 'missing' || r.status === 'unread') && r.result === 'explained') return false;
  if (r.result === 'stopped' && r.after !== 'unsure') return false;
  return true;
});

export type FieldReceipt = z.infer<typeof fieldReceipt>;

export function targetSnapshot(
  analysis: Analysis,
  target: number,
  responses: Record<number, Decision>,
  replies: PeerReply[],
  revision?: Analysis,
): FieldSnapshot {
  const index = analysis.findings.findIndex(f => f.at.start === target);
  const item = analysis.findings[index];
  const response = responses[index];
  const first = replies.find(p => p.start === target);
  let action: FieldSnapshot['action'] = 'none';
  if (response?.choice === 'revise') action = revision && !revision.issue ? 'rechecked' : 'draft';
  else if (response?.choice) action = response.choice;
  return {
    status: item?.status ?? 'missing',
    action,
    quoted: !!item?.premises?.some(p => p.reading !== undefined),
    replyCount: replies.length,
    peer: first
      ? {
          first: first.first,
          verdict: first.verdict,
          firstMs: first.timing?.firstMs ?? null,
          totalMs: first.timing?.totalMs ?? null,
        }
      : null,
  };
}

// A session can be exported repeatedly. If its content or code varies, quarantine
// every affected code rather than choosing whichever file was loaded first.
export function collectField(input: unknown[], now = Date.now()) {
  const sessions = new Map<string, FieldReceipt>();
  const conflicts = new Set<string>();
  let invalid = 0,
    practice = 0,
    duplicates = 0;
  for (const raw of input) {
    const parsed = fieldReceipt.safeParse(raw);
    if (!parsed.success || parsed.data.ended > now) {
      invalid++;
      continue;
    }
    const r = parsed.data;
    if (r.code === 'demo') {
      practice++;
      continue;
    }
    const old = sessions.get(r.session);
    if (!old) sessions.set(r.session, r);
    else if (JSON.stringify(old) === JSON.stringify(r)) duplicates++;
    else {
      conflicts.add(old.code);
      conflicts.add(r.code);
    }
  }
  const missing: string[] = [],
    orphan: string[] = [];
  const groups = [];
  for (const code of fieldCodes) {
    if (conflicts.has(code)) continue;
    const rows = [...sessions.values()]
      .filter(r => r.code === code)
      .sort((a, b) => a.started - b.started || a.session.localeCompare(b.session));
    const firsts = rows.filter(r => r.activity === 'first');
    if (firsts.length > 1) {
      conflicts.add(code);
      continue;
    }
    const first = firsts[0];
    if (!first) {
      (rows.length ? orphan : missing).push(code);
      continue;
    }
    const deadline = first.ended + observation;
    const later = rows.filter(r => r !== first);
    const follow = later.filter(r => r.started > first.ended && r.ended <= deadline);
    const voluntary = follow.some(r => r.activity === 'new' && independentDecision(r));
    groups.push({
      code,
      first,
      deadline,
      voluntary,
      mature: now >= deadline,
      follow,
      other: later.length - follow.length,
    });
  }
  return { groups, invalid, practice, duplicates, missing, orphan, conflicts: [...conflicts].sort() };
}
function independentDecision(r: FieldReceipt) {
  return (
    r.own &&
    r.assisted === 'no' &&
    r.after !== 'unsure' &&
    r.result !== 'stopped' &&
    r.result !== 'unsupported' &&
    r.status !== 'missing' &&
    r.status !== 'unread' &&
    r.action !== 'none' &&
    r.action !== 'draft'
  );
}
export function fieldMetrics(data: ReturnType<typeof collectField>) {
  const first = data.groups.map(g => g.first);
  const own = first.filter(r => r.own);
  const openings = own.flatMap(r => (r.version === targetedVersion ? [r.opening] : []));
  const completed = own.filter(r => r.result !== 'stopped');
  const comparable = completed.filter(r => r.baselineMs !== null && !r.replyCount && independentDecision(r));
  const timed = completed.flatMap(r =>
    r.replyCount === 1 && r.peer?.totalMs != null ? [r.activeMs + r.peer.totalMs] : [],
  );
  const eligible = data.groups.filter(g => independentDecision(g.first));
  const mature = eligible.filter(g => g.mature);
  return {
    total: first.length,
    own: own.length,
    first: own.filter(r => r.initial === 'first').length,
    targeted: openings.length,
    review: openings.filter(k => k === 'review').length,
    unread: openings.filter(k => k === 'unread').length,
    premise: openings.filter(k => k === 'premise').length,
    unlisted: openings.filter(k => k === 'missing').length,
    located: own.filter(r => r.located).length,
    clearAfter: own.filter(r => r.result === 'explained' && r.located && r.assisted === 'no').length,
    explained: own.filter(r => r.result === 'explained').length,
    missed: own.filter(r => r.result === 'missed').length,
    falseAlarm: own.filter(r => r.result === 'false').length,
    stopped: own.length - completed.length,
    unsupported: own.filter(r => r.result === 'unsupported').length,
    edited: own.filter(r => r.action === 'rechecked').length,
    quoted: own.filter(r => r.quoted).length,
    time: median(completed.map(r => r.activeMs)),
    nTime: completed.length,
    pairs: timed.length,
    pairTime: median(timed),
    peers: completed.filter(r => r.peer).length,
    missingContext: completed.filter(r => r.peer?.verdict === 'condition').length,
    comparable: comparable.length,
    difference: median(comparable.map(r => r.activeMs - r.baselineMs!)),
    eligible: eligible.length,
    observed: eligible.filter(g => g.voluntary).length,
    mature: mature.length,
    returned: mature.filter(g => g.voluntary).length,
  };
}

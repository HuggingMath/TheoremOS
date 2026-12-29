import { describe, expect, it } from 'vitest';
import {
  collectField,
  fieldMetrics,
  fieldReceipt,
  fieldVersion,
  observation,
  targetSnapshot,
  type FieldReceipt,
} from '../scripts/first-review/fieldRecords';
import { reviewManuscript, samplePaper, variant } from '../scripts/first-review/paperAnalysis';
import { parseReply, reviewId, restoreReplies, type PeerReply } from '../scripts/first-review/paperPeer';
import { passage } from '../scripts/first-review/paperContext';
const start = Date.UTC(2026, 0, 1),
  end = start + 120000,
  deadline = end + observation;
const first: FieldReceipt = {
  version: fieldVersion,
  code: 'F01',
  session: crypto.randomUUID(),
  started: start,
  ended: end,
  activeMs: 90000,
  setupMs: 20000,
  activity: 'first',
  kind: 'identity',
  own: true,
  baselineMs: 120000,
  before: 'unsure',
  after: 'keep',
  initial: 'first',
  located: true,
  status: 'gap',
  quoted: true,
  action: 'dispute',
  replyCount: 0,
  peer: null,
  result: 'explained',
  assisted: 'no',
};
function returning(overrides: Partial<Omit<FieldReceipt, 'version'>> = {}): FieldReceipt {
  return {
    ...first,
    session: crypto.randomUUID(),
    activity: 'new',
    started: deadline - 120000,
    ended: deadline,
    ...overrides,
  };
}
const stats = (r: unknown[], now = deadline) => fieldMetrics(collectField(r, now));
const pair: FieldReceipt = {
  ...first,
  replyCount: 1,
  peer: { first: 'unsure', verdict: 'condition', firstMs: 20000, totalMs: 70000 },
};

describe('a one-way step in the author manuscript', () => {
  const draft = samplePaper('mesh');
  const inspect = (s: string) => reviewManuscript('mesh', s).findings[2]!;
  it('supports the sufficient direction without a scope prompt while retaining endpoint review', () => {
    const direct = inspect(draft);
    expect(direct).toMatchObject({ status: 'supported', lemma: 'sufficient', direction: 'unknown' });
    expect(direct.premises?.some(p => p.message[1].includes('Unspecified'))).toBe(false);
    expect(direct.premises?.some(p => p.message[1].includes('one-sided'))).toBe(true);
    expect(direct.uses.some(span => span.formula.includes('Mh'))).toBe(true);
  });
  it('reads the order of the sides as well as the direction of the arrow', () => {
    const at = inspect(draft).at;
    const [bound, error] = at.text.split('\\Longrightarrow');
    const swap = (arrow: string) => draft.slice(0, at.start) + error + ' ' + arrow + ' ' + bound + draft.slice(at.end);
    expect(inspect(swap('←')).lemma).toBe('sufficient');
    expect(inspect(swap('→')).status).toBe('gap');
    expect(inspect(variant('mesh')).status).toBe('gap');
  });
  it('requires the actual estimate and its positive bound', () => {
    const missing = inspect(draft.replace('$M>0$,', ''));
    expect(missing.status).toBe('gap');
    expect(missing.missing).toContain('M>0');
  });
});

describe('first draft and follow-ups', () => {
  it('keeps the same author once even with several voluntary new visits and repeated exports', () => {
    const other = returning();
    const r = collectField([other, first, returning(), other, first], deadline);
    expect(r.duplicates).toBe(2);
    expect(fieldMetrics(r)).toMatchObject({ total: 1, eligible: 1, observed: 1, returned: 1, mature: 1 });
  });
  it('separates observation in progress from windows that have ended', () => {
    const next = returning({ started: end + 1, ended: end + 120001 });
    expect(stats([first, next], deadline - 1)).toMatchObject({ observed: 1, mature: 0, returned: 0 });
    expect(stats([first, next])).toMatchObject({ observed: 1, mature: 1, returned: 1 });
  });
  it('uses the first completion as origin and a closed right boundary', () => {
    expect(stats([first, returning()]).returned).toBe(1);
    for (const row of [returning({ started: end }), returning({ ended: deadline + 1 })])
      expect(stats([first, row], deadline + 1).returned).toBe(0);
  });
  it('separates rechecks, invitations, assisted attempts and non-decisions', () => {
    for (const changes of [
      { activity: 'same' },
      { activity: 'requested' },
      { assisted: 'yes' },
      { assisted: 'unknown' },
      { own: false },
      { action: 'none' },
      { action: 'draft' },
      { after: 'unsure' },
      { result: 'unsupported' },
      { result: 'stopped', after: 'unsure' },
    ] as const) {
      const other = returning(changes);
      expect(fieldReceipt.safeParse(other).success).toBe(true);
      expect(stats([first, other]).returned).toBe(0);
    }
  });
  it('retains unsuccessful starts in the denominator for reach, not in the independent return cohort', () => {
    const r = stats([{ ...first, after: 'unsure', result: 'stopped' }, returning()]);
    expect(r).toMatchObject({ total: 1, own: 1, stopped: 1, time: null, eligible: 0, returned: 0 });
  });
  it('keeps exercises and orphan follow-ups out until the correct entry arrives', () => {
    const next = returning();
    const batch = collectField([next, { ...first, code: 'demo' }, null], deadline);
    expect(batch).toMatchObject({ practice: 1, orphan: ['F01'], invalid: 1, groups: [] });
    expect(batch.missing).toHaveLength(7);
    expect(stats([next, first]).returned).toBe(1);
  });
  it('quarantines conflicts independently of file order and ignores future dates', () => {
    const conflict = { ...first, after: 'edit' };
    for (const pair of [
      [first, conflict],
      [conflict, first],
      [first, { ...first, session: crypto.randomUUID() }],
    ])
      expect(collectField(pair, deadline)).toMatchObject({ conflicts: ['F01'], groups: [] });
    expect(collectField([first, { ...first, code: 'F02' }], deadline).conflicts).toEqual(['F01', 'F02']);
    expect(collectField([first, returning()], deadline - 1).invalid).toBe(1);
  });
  it('prevents imported private text or impossible time combinations from entering the desk', () => {
    for (const patch of [
      { note: 'PRIVATE' },
      { activeMs: 130000 },
      { setupMs: 90001 },
      { baselineMs: 0 },
      { peer: { ...pair.peer, reason: 'PRIVATE' }, replyCount: 1 },
      { peer: pair.peer },
      { peer: { ...pair.peer, totalMs: null }, replyCount: 1 },
      { peer: { ...pair.peer, totalMs: 10 }, replyCount: 1 },
      { status: 'missing' },
    ])
      expect(fieldReceipt.safeParse({ ...first, ...patch }).success).toBe(false);
  });
  it('uses paired differences for comparable solo work and excludes missing times from combined effort', () => {
    const unmeasured = {
      ...pair,
      code: 'F02',
      session: crypto.randomUUID(),
      peer: { ...pair.peer, firstMs: null, totalMs: null },
    };
    const solo = { ...first, code: 'F03', session: crypto.randomUUID() };
    const multiple = { ...pair, code: 'F04', session: crypto.randomUUID(), replyCount: 2 };
    const different = { ...first, code: 'F05', session: crypto.randomUUID(), replyCount: 1 };
    expect(stats([pair, unmeasured, solo, multiple, different])).toMatchObject({
      total: 5,
      peers: 3,
      pairs: 1,
      pairTime: 160000,
      comparable: 1,
      difference: -30000,
      missingContext: 3,
    });
  });
});

describe('only the preselected formula', () => {
  const source = 'Here x is zero.\n$x+x=3x$\n$y+y=4y$';
  const base = reviewManuscript('identity', source, true);
  const target = base.findings[0]!.at.start;
  const quote = passage(source, 0, source.indexOf('\n'))!;
  const analysis = reviewManuscript('identity', source, true, [], undefined, [{ quote, reading: 'x=0', target }]);
  const input = { kind: 'identity' as const, analysis, source, independent: true };
  const response = { choice: 'revise' as const, replacement: 'y+y=2y', note: 'PRIVATE' };
  const reply: PeerReply = {
    format: 'theoremos.peer-reply.1',
    review: 'a'.repeat(64),
    id: crypto.randomUUID(),
    line: 2,
    start: target,
    first: 'holds',
    firstNote: 'PRIVATE',
    reason: 'PRIVATE',
    verdict: 'agree',
    authorShown: false,
  };
  it('leaves text, notes, positions and reviewer identifiers in the local record', () => {
    const step = targetSnapshot(analysis, target, { 1: response }, [reply]);
    expect(step).toEqual({
      status: 'gap',
      quoted: true,
      action: 'none',
      peer: { first: 'holds', verdict: 'agree', firstMs: null, totalMs: null },
      replyCount: 1,
    });
    expect(JSON.stringify(step)).not.toMatch(/PRIVATE|x=0|y\+y|Here|review|start|line/);
  });
  it('distinguishes a replacement draft from a successful reanalysis and ignores unrelated replies', () => {
    const y = analysis.findings[1]!.at.start;
    expect(targetSnapshot(analysis, y, { 1: response }, [reply])).toMatchObject({
      status: 'counterexample',
      action: 'draft',
      quoted: false,
      peer: null,
      replyCount: 1,
    });
    expect(
      targetSnapshot(analysis, y, { 1: response }, [], reviewManuscript('identity', source.replace('4y', '2y'), true))
        .action,
    ).toBe('rechecked');
    expect(targetSnapshot(analysis, -1, {}, []).status).toBe('missing');
  });
  it('preserves old replies and requires coherent optional peer timing', async () => {
    expect(parseReply(reply)).toEqual(reply);
    for (const timing of [null, { firstMs: 20, totalMs: 19 }, { firstMs: -1, totalMs: 2 }, { totalMs: 44 }])
      expect(() => parseReply({ ...reply, timing })).toThrow();
    const timed = {
      ...reply,
      review: await reviewId(input, analysis.findings[0]!),
      timing: { firstMs: 120, totalMs: 400 },
    };
    expect(await restoreReplies(input, [timed, timed])).toEqual([timed]);
    expect(await restoreReplies({ ...input, analysis: base }, [timed])).toEqual([]);
    expect(targetSnapshot(analysis, target, {}, [timed]).peer).toMatchObject(timed.timing);
  });
});

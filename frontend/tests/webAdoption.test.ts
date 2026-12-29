import { describe, it, expect } from 'vitest';
import {
  collectAdoption,
  adoptionCounts,
  adoptionVersion,
  visitRecord,
  feedback,
  compatible,
  type Visit,
  type Follow,
} from '../scripts/first-review/adoptionRecords';
import {
  classify,
  compareDraft,
  makeTicket,
  localTicket,
  practiceSource,
  stepOptions,
  decisionAction,
} from '../scripts/first-review/adoptionProof';
import { gapExample } from '../scripts/first-review/gapExamples';
import { readTex, readManuscript, proposeTex } from '../scripts/first-review/texProof';
import { authorDecision } from '../scripts/first-review/texAuthor';
import { observation } from '../scripts/first-review/fieldRecords';

const first: Visit = {
  version: adoptionVersion,
  type: 'visit',
  code: 'A01',
  session: '11111111-1111-4111-a111-111111111111',
  activity: 'first',
  before: 'keep',
  usualMs: 20000,
  audience: 'graduate',
  started: 1000,
  ended: 15000,
  activeMs: 10000,
  decisionMs: 4000,
  status: 'refuted',
  offer: 'comparison',
  action: 'accept',
  after: 'edit',
  fits: 'yes',
  explains: 'yes',
  assisted: 'no',
  willing: 'yes',
};
const follow: Follow = {
  version: adoptionVersion,
  type: 'follow',
  code: first.code,
  session: first.session,
  observed: first.ended + 1000,
  match: 'retained',
  kept: 'yes',
  compiled: 'yes',
  repeated: 'unknown',
};
const other = { ...first, session: '22222222-2222-4222-8222-222222222222', started: 20000, ended: 35000 };
const endpoint = readTex(gapExample, 3).reading!;
const patch = proposeTex(endpoint, endpoint.audit.first!)!;
const revised = patch.next.source;
const decision = authorDecision('accept', 'comparison', 3, 3, patch.point, 'graduate');
const trial = { visit: first, original: gapExample, which: 3, version: { source: revised, decision } };
const otherChange = (text: string) => text.replace('A weighted bound', 'A new weighted bound');
const at = first.ended + observation;
const counts = (...rows: unknown[]) => adoptionCounts(collectAdoption(rows, at));

describe('one chosen inference', () => {
  it('lists original text before any evaluation or proposed edits', () => {
    const options = stepOptions(endpoint);
    expect(options[0]!.text).toBe('1+s>0');
    expect(options[0]!.at.column).toBe(11);
    expect(options[0]!.at.line).toBe(47);
    expect(options[0]!.step).toBe(3);
    expect(JSON.stringify(options)).not.toMatch(/refuted|verdict|offer|blocked/);
  });
  it('classifies the actual offer, including a valid step with no expansion', () => {
    const found = readManuscript(gapExample).passages.map(p =>
      classify(p.reading, p.reading!.audit.rows[0]!.step.line),
    );
    expect(found).toEqual([
      { status: 'valid', offer: 'wording' },
      { status: 'valid', offer: 'none' },
      { status: 'gap', offer: 'citation' },
      { status: 'refuted', offer: 'comparison' },
      { status: 'refuted', offer: 'none' },
    ]);
    expect(classify(endpoint, 4)).toEqual({ status: 'blocked', offer: 'none' });
    expect(classify(undefined, 0)).toEqual({ status: 'unread', offer: 'none' });
  });
  it('keeps individual built-in proofs in practice even if retyped', () => {
    const fragment = gapExample.slice(endpoint.block.start, endpoint.block.end + 11).replaceAll('\n', '\r\n');
    expect(practiceSource(fragment, readTex(fragment).reading)).toBe(true);
    expect(practiceSource(revised, patch.next)).toBe(true);
    const own = fragment.replace('Endpoint', 'My own bound');
    expect(practiceSource(own, readTex(own).reading)).toBe(false);
  });
  it('restoring or undoing a choice does not register an acceptance', () => {
    expect(decisionAction({ ...decision, action: 'restore' })).toBe('none');
    expect(decisionAction()).toBe('none');
    expect(decisionAction(decision)).toBe('accept');
  });
});

describe('private later-draft comparison', () => {
  it('does not count the download, line endings, white space or a comment as a later revision', async () => {
    const key = await makeTicket(trial);
    for (const s of [
      revised,
      revised.replaceAll('\n', '\r\n'),
      '\n% new\n' + revised + '\n',
      revised.replace('Clearly,', 'Clearly,   '),
    ])
      expect(await compareDraft(key, s)).toBe('copy');
    expect(await compareDraft(key, gapExample)).toBe('original');
  });
  it('distinguishes retention, reversion and a different proof after unrelated edits', async () => {
    const key = await makeTicket(trial);
    expect(await compareDraft(key, otherChange(revised))).toBe('retained');
    expect(await compareDraft(key, otherChange(gapExample))).toBe('reverted');
    expect(await compareDraft(key, otherChange(revised).replace('Clearly, $1+s', 'Obviously, $1+s'))).toBe('changed');
  });
  it('matches after moving the proof and rejects a changed or ambiguous statement', async () => {
    const key = await makeTicket(trial);
    const fragment = revised.slice(patch.next.block.start, patch.next.block.end + 11);
    expect(await compareDraft(key, fragment)).toBe('retained');
    expect(await compareDraft(key, fragment.replace('Endpoint', 'Other'))).toBe('missing');
    expect(await compareDraft(key, fragment + '\n' + fragment)).toBe('ambiguous');
    expect(await compareDraft(key, fragment.replace('1+s\\geq0', 's^2>0'))).toBe('missing');
  });
  it('handles a non-edit and keeps local identifiers out of the return file', async () => {
    const key = await makeTicket({ ...trial, visit: { ...first, action: 'decline' }, version: undefined });
    expect(await compareDraft(key, otherChange(gapExample))).toBe('unchanged');
    expect(feedback.safeParse(key).success).toBe(false);
    expect(feedback.safeParse({ ...first, statement: key.statement }).success).toBe(false);
    expect(feedback.safeParse({ ...follow, formula: '1+s>0' }).success).toBe(false);
    expect(JSON.stringify(key)).not.toMatch(/eq:mix|Clearly|Endpoint|revision\.tex/);
    expect(localTicket.safeParse({ ...key, before: 'a' }).success).toBe(false);
  });
  it('cannot compare an exit or a mismatched decision', async () => {
    await expect(makeTicket({ ...trial, visit: { ...first, after: null } })).rejects.toThrow();
    await expect(makeTicket({ ...trial, version: undefined })).rejects.toThrow();
  });
});

describe('adoption receipts and summary', () => {
  it('keeps a visit and follow-up independent of arrival order', () => {
    expect(collectAdoption([follow, first], at)).toEqual(collectAdoption([first, follow], at));
    expect(counts(first, follow)).toMatchObject({
      first: 1,
      offered: 1,
      accepted: 1,
      edited: 1,
      retained: 1,
      compiled: 1,
      medianMs: 10000,
      difference: -10000,
    });
  });
  it('excludes practice, out-of-schema, future, and duplicate receipts', () => {
    expect(
      collectAdoption(
        [first, first, { ...first, code: 'demo' }, { ...other, ended: at + 1 }, { ...first, line: 47 }, null],
        at,
      ),
    ).toMatchObject({ duplicates: 1, practice: 1, invalid: 3 });
  });
  it('quarantines conflicting follow-ups and reused sessions', () => {
    expect(collectAdoption([first, follow, { ...follow, kept: 'no' }], at).conflicts).toEqual(['A01']);
    expect(collectAdoption([first, { ...follow, code: 'A02' }], at).conflicts).toEqual(['A01', 'A02']);
    expect(collectAdoption([first, other], at).groups).toHaveLength(0);
  });
  it('does not infer a negative outcome from missing data', () => {
    expect(collectAdoption([follow], at).orphan).toBe(1);
    expect(counts(first)).toMatchObject({ tracked: 0, edited: 1, reverted: 0, returned: 0, willing: 1 });
    expect(counts()).toMatchObject({ timed: 0, medianMs: null, paired: 0, difference: null });
  });
  it('uses a closed upper limit and strict lower limit for follow-ups', () => {
    expect(counts(first, { ...follow, observed: at })).toMatchObject({ tracked: 1, retained: 1 });
    expect(collectAdoption([first, { ...follow, observed: at + 1 }], at + 2).late).toBe(1);
    expect(compatible(first, { ...follow, observed: first.ended })).toBe(false);
    expect(compatible(first, { ...follow, match: 'unchanged' })).toBe(false);
  });
  it('counts a second question only for an independent new decision within 14 days', () => {
    const again = { ...other, activity: 'new' };
    expect(counts(first, again)).toMatchObject({ decided: 1, returned: 1, mature: 1, observed: 1 });
    expect(adoptionCounts(collectAdoption([first, again], at - 1))).toMatchObject({
      returned: 1,
      mature: 0,
      observed: 0,
    });
    for (const update of [
      { activity: 'same' },
      { activity: 'requested' },
      { assisted: 'yes' },
      { after: 'unsure' },
      { started: first.ended },
    ])
      expect(counts(first, { ...again, ...update }).returned).toBe(0);
  });
  it('separates declines, manual edits, unchanged files and independent decisions', () => {
    const manual = { ...other, code: 'A02', action: 'manual' };
    const decline = { ...first, action: 'decline' };
    expect(counts(decline, manual)).toMatchObject({ first: 2, declined: 1, accepted: 0, manual: 1, edited: 1 });
    expect(compatible({ ...first, action: 'decline' }, follow)).toBe(false);
    expect(counts(first, { ...follow, match: 'copy' })).toMatchObject({ copies: 1, retained: 0 });
    expect(counts(first, { ...follow, match: 'changed' })).toMatchObject({ rewritten: 1, retained: 0, reported: 1 });
  });
  it('separates intentional omissions and reported interruptions from edit retention', () => {
    const mark = { ...first, status: 'valid', offer: 'none', action: 'intentional', after: 'keep' };
    expect(counts(mark, { ...follow, match: 'unchanged', kept: 'unknown', repeated: 'yes' })).toMatchObject({
      marked: 1,
      offered: 0,
      asked: 1,
      bothered: 1,
      retained: 0,
    });
    expect(compatible(first, { ...follow, repeated: 'no' })).toBe(false);
  });
  it('keeps stopped, unread and unassisted cases in the correct denominators', () => {
    const stopped = {
      ...first,
      after: null,
      fits: 'unknown',
      assisted: 'unknown',
      explains: 'unknown',
      willing: 'unknown',
    };
    const unread = { ...other, code: 'A02', action: 'none', status: 'unread', offer: 'none', decisionMs: null };
    expect(counts(stopped, unread)).toMatchObject({
      first: 2,
      stopped: 1,
      unsupported: 1,
      edited: 0,
      accepted: 1,
      decided: 0,
      timed: 0,
    });
  });
  it('rejects impossible timing, action and status pairs', () => {
    for (const change of [
      { activeMs: 20000 },
      { decisionMs: 11000 },
      { decisionMs: null },
      { action: 'intentional' },
      { status: 'gap' },
      { offer: 'none' },
      { after: null },
      { usualMs: 0 },
    ])
      expect(visitRecord.safeParse({ ...first, ...change }).success).toBe(false);
  });
});

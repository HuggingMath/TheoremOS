import { describe, it, expect } from 'vitest';
import { reviewManuscript, samplePaper } from '../scripts/first-review/paperAnalysis';
import { markable } from '../scripts/first-review/paperMarks';
import { reviewStart } from '../scripts/first-review/paperTriage';
import {
  collectField,
  fieldMetrics,
  fieldReceipt,
  fieldVersion,
  targetedVersion,
  type FieldReceipt,
} from '../scripts/first-review/fieldRecords';
import {
  contactSummary,
  invitationDefaults,
  inviteFile,
  inviteVersion,
  shortReply,
} from '../scripts/first-review/fieldContact';

const pair = '$x+x=3x$\n$y+y=4y$';
describe('preselected source in the manuscript pilot', () => {
  it('opens the selected step without crediting automatic ordering for the match', () => {
    const a = reviewManuscript('identity', pair);
    expect(reviewStart(a).selected).toBe(1);
    expect(reviewStart(a, 1)).toMatchObject({ selected: 0, automatic: 1, initial: 'other', opening: 'review' });
  });
  it('resolves repeated formulas on the same line by position, including offset zero', () => {
    const same = pair.replace('x+x=3x', 'y+y=4y').replace('\n', ' ');
    const r = reviewManuscript('identity', same, true);
    const second = same.lastIndexOf('y+y');
    expect(reviewStart(r, same.indexOf('y+y')).selected).toBe(0);
    expect(reviewStart(r, second).selected).toBe(1);
    expect(reviewStart(reviewManuscript('identity', 'x+x=2x\ny+y=3y'), 0).selected).toBe(0);
  });
  it('reports a premise explicitly and moves to the same source after an author mark', () => {
    const draft = 'Let $a=x+y$, $b=x-y$.\n$(a-b)^2=3y^2$';
    const [at] = markable(draft);
    const first = reviewManuscript('identity', draft);
    expect(reviewStart(first, at!.start)).toMatchObject({
      opening: 'premise',
      premise: at,
      selected: -1,
      initial: 'missing',
    });
    const edited = reviewManuscript('identity', draft, false, [{ role: 'check', at: at! }]);
    const opening = reviewStart(edited, at!.start);
    expect(edited.findings[opening.selected]!.at).toEqual(at);
  });
  it('does not substitute another opinion for a missing or unread step', () => {
    const a = reviewManuscript('identity', '$\\sin x$\n$x+x=3x$');
    expect(reviewStart(a, 1)).toMatchObject({ selected: 0, opening: 'unread' });
    expect(reviewStart(a, -1)).toMatchObject({ selected: -1, opening: 'missing' });
    expect(reviewStart(reviewManuscript('identity', '$x+'), -1).selected).toBe(-1);
  });
  it('points to the bound blocking a recurrence without counting that bound as the selected step', () => {
    const sample = samplePaper('columns');
    const source = sample.replace('l\\geq j+2', 'l\\geq j+1');
    const r = reviewManuscript('columns', source);
    const at = source.indexOf('a_{l,j+1}=1');
    const hit = reviewStart(r, at);
    expect(hit).toMatchObject({ selected: -1, initial: 'missing', opening: 'missing' });
    expect(hit.rangeIssue?.at.start).toBe(source.indexOf('l\\geq j+1'));
    expect(hit.rangeIssue?.uses[0]?.start).toBe(at);
    expect(reviewStart(r, -1).rangeIssue).toBeUndefined();
    expect(reviewStart(reviewManuscript('columns', sample), at).opening).toBe('review');
  });
  it('keeps the quadratic statement selected when the general scope changes', () => {
    const source = samplePaper('mesh');
    for (const scope of ['unknown', 'fixed', 'uniform'] as const) {
      const a = reviewManuscript('mesh', source, false, [], scope);
      const route = reviewStart(a, source.indexOf('|E_N(q)|'));
      expect(a.findings[route.selected]?.lemma).toBe('quadratic_iff');
      expect(route.automatic).toBe(2);
    }
  });
});
const row: FieldReceipt = {
  version: targetedVersion,
  code: 'F01',
  session: crypto.randomUUID(),
  started: 1000,
  ended: 40000,
  activeMs: 31000,
  setupMs: 6000,
  kind: 'identity',
  activity: 'first',
  own: true,
  baselineMs: null,
  before: 'unsure',
  after: 'edit',
  initial: 'other',
  opening: 'review',
  located: true,
  status: 'gap',
  quoted: false,
  action: 'dispute',
  replyCount: 0,
  peer: null,
  result: 'explained',
  assisted: 'no',
};

describe('first impression, engagement and replies', () => {
  it('preserves legacy receipts without inventing an opening outcome', () => {
    const { opening, ...other } = row;
    const old = { ...other, version: fieldVersion, code: 'F02', initial: 'first', session: crypto.randomUUID() };
    const result = fieldMetrics(collectField([row, old]));
    expect(result).toMatchObject({ total: 2, first: 1, review: 1, targeted: 1 });
    expect(fieldReceipt.safeParse({ ...old, opening }).success).toBe(false);
    expect(fieldReceipt.safeParse(other).success).toBe(false);
  });
  it('checks initial position against the opening, even if the final status changed', () => {
    for (const opening of ['missing', 'premise']) {
      expect(fieldReceipt.safeParse({ ...row, opening }).success).toBe(false);
      expect(fieldReceipt.safeParse({ ...row, initial: 'missing', opening }).success).toBe(true);
    }
    expect(fieldReceipt.safeParse({ ...row, initial: 'missing' }).success).toBe(false);
    expect(fieldReceipt.safeParse({ ...row, source: 'private' }).success).toBe(false);
  });
  it('accounts for an explicit reason even when the same author later reviews a step', () => {
    const log = { F01: 'effort', F02: 'sent', F03: 'time', F04: 'reply' } as const;
    const batch = collectField([row, row]);
    expect(contactSummary(log, batch)).toMatchObject({
      invited: ['F01', 'F02', 'F03', 'F04'],
      explicit: ['F01', 'F03', 'F04'],
      withReceipt: ['F01'],
      waiting: ['F02'],
    });
    expect(contactSummary(log, batch).factors).toContainEqual({ reason: 'effort', codes: ['F01'], alsoFirst: ['F01'] });
    expect(fieldMetrics(batch).total).toBe(1);
    expect(fieldMetrics(collectField([log])).total).toBe(0);
  });
  it('keeps conflicts, orphans, demos and unlogged receipts distinct from silence', () => {
    const batch = collectField([
      row,
      { ...row, after: 'keep' },
      { ...row, code: 'F02', activity: 'same', session: crypto.randomUUID() },
      { ...row, code: 'F03', session: crypto.randomUUID() },
      { ...row, code: 'demo' },
    ]);
    expect(contactSummary({ F01: 'sent', F02: 'sent', F04: 'sent' }, batch)).toMatchObject({
      waiting: ['F04'],
      untracked: ['F03'],
      withReceipt: [],
      factors: [],
    });
  });
  it('prefills only recognized invitation filenames', () => {
    expect(invitationDefaults('/incoming/TheoremOS-F02-mesh.html')).toEqual({ id: 'F02', kind: 'mesh' });
    for (const name of ['TheoremOS-F09-mesh.html', 'TheoremOS-F02-mesh.html.old', 'FieldReview.html']) {
      expect(invitationDefaults(name)).toEqual({ id: '', kind: 'identity' });
    }
  });
  it('only accepts predefined codes, reasons and fields', () => {
    const record = { version: inviteVersion, entries: { F02: 'access', F03: 'cost', F04: 'account' } };
    expect(inviteFile.parse(record)).toEqual(record);
    for (const entries of [{ F01: 'my proof' }, { F09: 'access' }, { demo: 'sent' }, { F01: { email: 'PRIVATE' } }])
      expect(inviteFile.safeParse({ ...record, entries }).success).toBe(false);
    expect(inviteFile.safeParse({ ...record, manuscript: 'PRIVATE' }).success).toBe(false);
  });
  it('provides short replies in both languages with at most one study code', () => {
    expect(shortReply('F01', 'time', s => s)).toBe('F01 · 这段时间没空试用。');
    expect(shortReply('demo', 'access', (_, s) => s)).toBe('I could not open the page.');
    expect(shortReply(undefined, 'topic', s => s)).not.toContain('·');
  });
});

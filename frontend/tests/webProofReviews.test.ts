import { describe, expect, it } from 'vitest';
import type { ProofReview, ProofStep } from '../apps/web/communityTypes';
import { proofAtlas } from '../apps/web/client/atlasModel';
import { branchProgress } from '../apps/web/client/branchProgress';
import { bulletinBookmark, bulletinBookmarkKey } from '../apps/web/client/bulletinBookmark';
import { bulletinReturn, premiseChanges, savedApproaches } from '../apps/web/client/bulletinReturnModel';
import {
  archivedComparison,
  archivedEvidence,
  compareBulletins,
  comparisonSections,
} from '../apps/web/client/bulletinComparison';
import { bulletinMarkdown, bulletinVersion, compileBulletin } from '../apps/web/client/bulletinModel';
import { routeEvidence } from '../apps/web/client/consensusModel';
import { gapCheckResults, gapImpact, subproblemSource } from '../apps/web/client/gapChecks';
import { goldbachBranches } from '../apps/web/client/goldbachSources';
import { proseOffset, proseSpans } from '../apps/web/client/explainText';
import { inboxGroups, loadInbox } from '../apps/web/client/inboxModel';
import { compareEditions, previousEditions } from '../apps/web/client/manuscriptComparison';
import {
  compileManuscript,
  manuscriptPremise,
  manuscriptRoutes,
  manuscriptTrace,
} from '../apps/web/client/manuscriptModel';
import { paperIndex, proofActivity } from '../apps/web/client/paperDiscussions';
import { bulletinSource, proofInboxRoutes, proofQuote, proofStamps, reviewCursor } from '../apps/web/shared';
import { approachTitle, collectBranches, proofDependencies } from '../apps/web/client/proofGraph';
import { questionBranch, questionTree } from '../apps/web/client/questionTree';
import { proofHistory } from '../apps/web/client/proofHistory';
import { compileReport, reportMarkdown } from '../apps/web/client/proofReportModel';
import { noteCitation, noteIndex, noteMarkdown, proofNote } from '../apps/web/client/proofNotesModel';
import { proofPriorities, routeObstacles } from '../apps/web/client/proofPriorities';
import { discussionFocus, lemmaProgress } from '../apps/web/client/researchProgress';
import {
  markEntries,
  parseReading,
  pendingImport,
  routeUpdates,
  trackRoute,
  trackingKey,
} from '../apps/web/client/proofTracking';
import {
  atlasLink,
  comparisonLink,
  bulletinEditionLink,
  bulletinLink,
  consensusLink,
  editionLink,
  manuscriptLink,
  reportLimit,
  reportLink,
  reviewFilters,
  reviewLink,
  reviewOverview,
  reviewRoute,
  treeLink,
  reviewStatus,
  timelineLink,
} from '../apps/web/client/proofReviews';

describe('bulletin reading bookmarks', () => {
  const base = '#research-open-goldbach';
  const root = 's1234567890abcdef';
  const first = { id: '1010101010101010', createdAt: '2026-12-01T14:00:00Z' };
  const latest = { id: '2020202020202020', createdAt: '2026-12-12T14:00:00Z' };
  const editions = [latest, first];
  const period = '30' as const;

  it('keeps local bookmarks independent across approaches, problems, accounts and guests', () => {
    const key = bulletinBookmarkKey('goldbach', root, true, 'Lin');
    expect(key).not.toBe(bulletinBookmarkKey('goldbach', root, true, 'Qin'));
    expect(key).not.toBe(bulletinBookmarkKey('goldbach', root, false));
    expect(key).not.toBe(bulletinBookmarkKey('twin-primes', root, true, 'Lin'));
    expect(key).not.toBe(bulletinBookmarkKey('goldbach', 's0000000000000000', true, 'Lin'));
    expect(bulletinBookmarkKey('goldbach', root, true)).toBe('');
  });

  it('uses the current period for the original and comparison and never invents a fixed live citation', () => {
    const live = bulletinBookmark(base, root, { period }, editions, first.id, '3333333333333333');
    expect(live.current).toBeUndefined();
    expect(live.original).toBe(bulletinEditionLink(base, root, period, first.id));
    expect(live.compare).toBe(bulletinEditionLink(base, root, period, undefined, first.id));
    const fixed = bulletinBookmark(base, root, { period, archive: latest.id }, editions, first.id);
    expect(reviewRoute(fixed.compare!.split('@')[1])?.bulletin).toMatchObject({
      period,
      archive: latest.id,
      from: first.id,
    });
  });

  it('avoids stale, backwards, self and redundant comparisons', () => {
    const oldView = { period, archive: first.id };
    expect(bulletinBookmark(base, root, oldView, editions, latest.id).compare).toBeUndefined();
    expect(bulletinBookmark(base, root, oldView, editions, first.id).compare).toBeUndefined();
    expect(bulletinBookmark(base, root, { period }, editions, first.id, first.id).compare).toBeUndefined();
    expect(
      bulletinBookmark(base, root, { period, from: first.id }, editions, first.id, latest.id).compare,
    ).toBeUndefined();
    const withdrawn = bulletinBookmark(base, root, { period }, [latest], first.id, latest.id);
    expect(withdrawn.original).toBeUndefined();
    expect(withdrawn.compare).toBeUndefined();
  });
});

function step(kind: ProofStep['kind'], ...verdicts: ProofReview['verdict'][]): ProofStep {
  const entry = {
    author: { id: 'a', name: 'Author' },
    body: 'An argument',
    createdAt: '2026-12-16',
    mine: false,
    canWithdraw: false,
  };
  return {
    ...entry,
    id: kind,
    kind,
    helpful: 0,
    endorsed: false,
    reviews: verdicts.map((verdict, index) => ({
      ...entry,
      verdict,
      author: { id: String(index), name: `Reader ${index}` },
    })),
  };
}

describe('approach directory', () => {
  it('keeps the original number and uses only a published current title across revisions', () => {
    const root = { ...step('approach'), title: 'Old title', supersededBy: 'new' };
    const reply = { ...step('gap'), title: 'A different question', parentId: root.id };
    const revision = { ...step('approach'), title: 'Revised title', id: 'new', originalId: root.id };
    const [branch] = collectBranches([root, reply, revision]);
    expect(branch!.entries[0]?.id).toBe(root.id);
    expect(approachTitle(branch!.entries)).toBe('Revised title');
    expect(approachTitle([root, reply, { ...revision, body: '' }])).toBeUndefined();
  });
});

describe('research questions from a disputed premise', () => {
  const route = step('approach');
  const premise = step('lemma', 'missing');
  const issue = {
    id: premise.id,
    direct: true,
    state: 'disputed' as const,
    objections: [premise.reviews[0]!.createdAt],
  };
  const reply = {
    ...step('step'),
    id: 'peer',
    premiseId: premise.id,
    condition: 'Uniform in X?',
    verdict: 'concern' as const,
  };
  const note = { ...step('step'), id: 'note', issues: [issue], replies: [reply] };
  const parent = { ...step('step'), parentId: route.id, dependsOn: [premise.id], premiseChecks: [note] };
  const question = {
    ...step('gap'),
    parentId: parent.id,
    title: 'Uniformity',
    subproblem: { checkId: note.id, replyId: reply.id, premiseId: premise.id },
  };
  const records = [route, premise, parent, question];
  const tree = (items: ProofStep[], filter: 'all' | 'unanswered' | 'disputed' = 'all') =>
    questionTree(collectBranches(items), proofDependencies(items), proofActivity(items, paperIndex([])), filter);

  it('represents a concern once across promotion, withdrawal and stale sources', () => {
    const early = tree([route, premise, parent]);
    expect(early.counts).toEqual({ all: 1, disputed: 1, unanswered: 0 });
    expect(early.routes[0]?.rows[0]?.node.id).toBe(reply.id);
    expect(tree(records).counts).toEqual({ all: 1, disputed: 1, unanswered: 1 });
    const removed = { ...question, body: '' };
    expect(tree([route, premise, parent, removed]).routes[0]?.rows[0]?.node.id).toBe(reply.id);
    const stale = [route, { ...premise, reviews: [] }, parent, question];
    expect(tree(stale, 'disputed').routes).toEqual([]);
    expect(tree(stale).routes[0]?.rows[0]?.node).toMatchObject({ id: question.id, stale: true });
    const gone = [
      { ...route, body: '', title: 'hidden' },
      premise,
      { ...parent, body: '', premiseChecks: [] },
      question,
    ];
    const remaining = tree(gone);
    expect(remaining.routes[0]?.title).toBeUndefined();
    expect(remaining.routes[0]?.rows[0]?.node.title).toBe(question.title);
    expect(JSON.stringify(remaining)).not.toContain(reply.condition);
  });

  it('follows discussion ancestry through replies without using citations or hiding children of filtered questions', () => {
    const answer = { ...parent, id: 'answer', parentId: question.id, premiseChecks: [] };
    const concern = { ...reply, id: 'deeper', condition: 'Absolute constant?' };
    const next = { ...parent, id: 'next', parentId: answer.id, premiseChecks: [{ ...note, replies: [concern] }] };
    const nested = {
      ...question,
      id: 'nested',
      parentId: next.id,
      subproblem: { ...question.subproblem, replyId: concern.id },
    };
    const other = { ...route, id: 'other', dependsOn: [answer.id] };
    const confirmed = { ...question, gapResolution: { ...step('step'), id: 'decision', replyId: answer.id } };
    const items = [route, premise, parent, confirmed, answer, next, nested, other];
    const all = tree(items);
    expect(all.routes).toHaveLength(1);
    expect(all.counts).toEqual({ all: 2, disputed: 2, unanswered: 1 });
    expect(all.routes[0]?.rows.map(({ node, depth }) => [node.id, depth])).toEqual([
      [question.id, 0],
      [nested.id, 1],
    ]);
    expect(tree(items, 'unanswered').routes[0]?.rows).toMatchObject([
      { depth: 0, node: { id: nested.id, parent: question.id } },
    ]);
    expect(tree(items, 'disputed').routes[0]?.rows).toHaveLength(2);
  });

  it('preserves the full line of questions across filters, without treating citations as parentage', () => {
    const first = { ...parent, id: 'answer', parentId: question.id, premiseChecks: [] };
    const second = {
      ...question,
      id: 'second',
      parentId: first.id,
      subproblem: { ...question.subproblem, replyId: 'other' },
    };
    const response = { ...first, id: 'reply', parentId: second.id, dependsOn: [route.id] };
    const last = {
      ...question,
      id: 'last',
      parentId: response.id,
      subproblem: { ...question.subproblem, replyId: 'last-peer' },
    };
    const entries = [...records, first, second, response, last];
    const narrowed = tree(entries, 'unanswered');
    expect(narrowed.routes[0]?.rows.map(row => row.node.id)).toEqual([last.id]);
    expect(questionBranch(narrowed.index, last.id)?.ancestors.map(item => item.id)).toEqual([question.id, second.id]);
    expect(questionBranch(narrowed.index, question.id)?.children.map(item => item.id)).toEqual([second.id]);
    const withdrawn = tree(
      entries.map(item => (item === second ? { ...second, body: '', title: 'no longer public' } : item)),
    );
    expect(questionBranch(withdrawn.index, second.id)).toBeUndefined();
    expect(questionBranch(withdrawn.index, last.id)?.ancestors.map(item => item.id)).toEqual([question.id]);
    expect(questionBranch(tree(records.slice(0, -1)).index, reply.id)).toBeUndefined();
  });

  it('separates current direct evidence by kind and excludes replaced, nested and withdrawn replies', () => {
    const argument = { ...step('step'), id: 'proof', parentId: question.id, supersededBy: 'rev' };
    const revised = { ...argument, originalId: argument.id, id: 'rev', supersededBy: undefined };
    const lemma = { ...step('lemma'), id: 'claim', parentId: question.id };
    const refutation = { ...step('counterexample'), parentId: question.id };
    const paper = { ...step('reference'), parentId: question.id, reference: 'Section 3' };
    const open = { ...step('gap'), id: 'missing', parentId: question.id };
    const withdrawn = { ...paper, id: 'withdrawn', body: '' };
    const nested = { ...paper, id: 'nested', parentId: revised.id };
    const entries = [...records, argument, revised, lemma, refutation, paper, open, withdrawn, nested];
    expect(questionBranch(tree(entries).index, question.id)?.groups).toEqual({
      argument: [revised, lemma],
      counterexample: [refutation],
      reference: [paper],
      gap: [open],
    });
  });

  it('marks only visible branch updates without consuming sibling, annotation or nested discussion updates', () => {
    const answer = {
      ...step('step', 'missing'),
      id: 'answer',
      parentId: question.id,
      annotations: [{ ...step('step'), id: 'note', intent: 'question' as const, start: 0, end: 2, quote: 'An' }],
    };
    const nested = {
      ...question,
      id: 'nested',
      parentId: answer.id,
      subproblem: { ...question.subproblem, replyId: 'child' },
    };
    const followUp = { ...step('step'), id: 'followUp', parentId: nested.id };
    const sister = { ...step('lemma'), id: 'sister', parentId: route.id };
    const old = { ...step('step'), id: 'old', parentId: question.id, supersededBy: answer.id };
    const gone = { ...step('reference'), parentId: question.id, body: '' };
    const confirmed = { ...question, gapResolution: { ...step('step'), id: 'decision', replyId: answer.id } };
    const items = [route, premise, parent, confirmed, old, answer, nested, followUp, sister, gone];
    const branch = questionBranch(tree(items).index, question.id)!;
    const events = proofHistory(items, collectBranches(items)).events;
    const reading = trackRoute(new Map(), route.id, [], true);
    const report = branchProgress(branch, events, routeUpdates(reading, events).unread);
    expect(report.pending.map(event => event.key).sort()).toEqual(['answer', 'answer:0', 'decision', 'nested']);
    expect(report.objections).toHaveLength(1);
    const next = routeUpdates(markEntries(reading, report.pending), events);
    expect(branchProgress(branch, events, next.unread)).toMatchObject({ pending: [], objections: [{ step: answer }] });
    expect([...next.unread].map(event => event.key)).toEqual(
      expect.arrayContaining(['sister', 'followUp', 'note', 'old']),
    );
    expect(branchProgress(branch, events, new Set()).updates).toEqual(report.updates);
  });

  it('keeps the last upheld condition, drops resolved objections and prioritizes an unanswered child across filters', () => {
    const first = step('step', 'missing', 'counterexample');
    const answer = {
      ...first,
      id: 'answer',
      parentId: question.id,
      reviews: [
        {
          ...first.reviews[0]!,
          exchange: [
            { ...first, id: 'upheld', outcome: 'upheld' as const, body: 'Need a uniform bound' },
            { ...first, id: 'response', outcome: 'response' as const },
          ],
        },
        { ...first.reviews[1]!, exchange: [{ ...first, id: 'end', outcome: 'resolved' as const }] },
      ],
    };
    const child = {
      ...question,
      id: 'child',
      parentId: answer.id,
      subproblem: { ...question.subproblem, replyId: 'other' },
    };
    const items = [...records, answer, child];
    const branch = questionBranch(tree(items, 'disputed').index, question.id)!;
    expect(branchProgress(branch, [], new Set())).toMatchObject({
      objections: [{ text: 'Need a uniform bound' }],
      next: { id: 'child' },
    });
    const removed = [...records, answer, { ...child, body: '' }];
    expect(branchProgress(questionBranch(tree(removed).index, question.id)!, [], new Set()).next).toBeUndefined();
  });

  it('preserves question filters and stable anchors in links and rejects malformed targets', () => {
    const id = 's123456789abcdef0';
    expect(reviewRoute(treeLink('#research-open-goldbach', 'unanswered', id).split('@')[1])).toMatchObject({
      tree: 'unanswered',
      id,
    });
    expect(reviewRoute('tree-disputed')).toMatchObject({ tree: 'disputed' });
    expect(reviewRoute('tree-s123')).toBeUndefined();
    expect(reviewRoute('tree-resolved')).toBeUndefined();
  });

  it('links the live question to the concern and counts only current direct replies without closing the dispute', () => {
    const first = { ...step('step'), id: 'answer', parentId: question.id, supersededBy: 'update' };
    const update = { ...first, originalId: first.id, id: 'update', supersededBy: undefined };
    const gone = { ...step('reference'), parentId: question.id, body: '' };
    const followUp = { ...step('counterexample'), parentId: update.id };
    const entries = [...records, first, update, gone, followUp];
    const activity = proofActivity(entries, paperIndex([]));
    const linked = activity.subproblems.get(reply.id);
    expect(linked).toBe(activity.gaps.get(question.id));
    expect(linked?.replies).toEqual([update]);
    expect(activity.confirmed).toHaveLength(0);
    const confirmed = { ...question, gapResolution: { ...step('step'), id: 'decision', replyId: update.id } };
    expect(
      premiseChanges(
        entries.map(item => (item === question ? confirmed : item)),
        route.id,
      )[0],
    ).toMatchObject({ questionId: question.id, concerns: [reply] });
    const withdrawn = records.map(item => (item === question ? { ...question, body: '' } : item));
    expect(proofActivity(withdrawn, paperIndex([])).subproblems.size).toBe(0);
    expect(premiseChanges(withdrawn, route.id)[0]?.questionId).toBeUndefined();
  });

  it('keeps the independent question but hides stale, mismatched and withdrawn source text', () => {
    const read = (argument: ProofStep, cited = premise) =>
      subproblemSource(question, proofDependencies([route, cited, argument, question]).byId);
    expect(read(parent)).toMatchObject({ state: 'current', condition: reply.condition });
    expect(read({ ...parent, supersededBy: 'new' })).toEqual({ state: 'stale' });
    expect(read(parent, { ...premise, reviews: [] })).toEqual({ state: 'stale' });
    expect(read({ ...parent, premiseChecks: [{ ...note, id: 'other' }] })).toBeUndefined();
    expect(read({ ...parent, premiseChecks: [{ ...note, replies: [] }] })).toBeUndefined();
    expect(read({ ...parent, body: '' })).toBeUndefined();
    const entries = [route, premise, { ...parent, premiseChecks: [] }, question];
    expect(proofActivity(entries, paperIndex([])).gaps.get(question.id)?.step).toBe(question);
    expect(premiseChanges(entries, route.id)[0]?.questionId).toBeUndefined();
  });
});

describe('bookmarked approaches on the problem page', () => {
  const root = 's1234567890abcdef';
  const base = '#research-open-goldbach';
  const saved = '1010101010101010';
  const approach = { ...step('approach'), id: root, title: 'A uniform estimate' };
  const bookmark = { root, saved, title: approach.title };
  const findPaper = paperIndex(goldbachBranches);
  const edition = { id: saved, createdAt: '2026-12-16T00:00:00Z', steps: [approach] };

  it('recovers only the current reader’s visible approaches and keeps the original id across revisions', () => {
    const revised = { ...approach, originalId: root, id: 's1111111111111111', title: 'Revised estimate' };
    const other = { ...approach, id: 's2222222222222222' };
    const records = new Map([
      [bulletinBookmarkKey('goldbach', root, true, 'Lin'), saved],
      [bulletinBookmarkKey('goldbach', other.id, true, 'Lin'), 'invalid'],
      [bulletinBookmarkKey('goldbach', other.id, false), saved],
    ]);
    const read = (key: string) => records.get(key) ?? null;
    const steps = [{ ...approach, supersededBy: revised.id }, other, revised];
    expect(savedApproaches(steps, 'goldbach', true, 'Lin', read)).toEqual([{ ...bookmark, title: revised.title }]);
    expect(savedApproaches(steps, 'goldbach', true, 'Qin', read)).toEqual([]);
    expect(savedApproaches(steps, 'goldbach', true, undefined, read)).toEqual([]);
    expect(savedApproaches(steps, 'goldbach', false, undefined, read).map(item => item.root)).toEqual([other.id]);
    expect(savedApproaches([{ ...approach, body: '' }], 'goldbach', true, 'Lin', read)).toEqual([]);
  });

  it('uses the entire interval for a live comparison and distinguishes a resolved gap from a new one', () => {
    const gap = { ...step('gap'), id: 's0000000000000001', parentId: root };
    const resolved = { ...gap, gapResolution: { ...step('step'), replyId: 's0000000000000002' } };
    const reply = { ...step('step'), id: resolved.gapResolution.replyId, parentId: gap.id };
    const recent = { ...step('lemma'), parentId: root, createdAt: '2027-03-01T00:00:00Z' };
    const opened = { ...gap, id: 's0000000000000003' };
    const result = bulletinReturn(
      bookmark,
      { ...edition, steps: [approach, gap] },
      [approach, resolved, reply, opened, recent],
      findPaper,
      base,
      'en',
    )!;
    expect(result.original).toBe(bulletinEditionLink(base, root, 'all', saved));
    expect(result.compare).toBe(bulletinEditionLink(base, root, 'all', undefined, saved));
    expect(result.changes?.confirmed[0]?.decision?.replyId).toBe(reply.id);
    expect(result.changes?.opened.map(item => item.id)).toContain(opened.id);
    expect(result.changes?.additions.some(item => item.id === recent.id)).toBe(true);
    expect(result.changes?.additions.some(item => item.id === reply.id)).toBe(true);
  });

  it('ignores votes and unrelated routes, and refuses a missing or mismatched archive', () => {
    const steps = [
      { ...approach, helpful: 5, endorsed: true },
      { ...approach, id: 'sffffffffffffffff' },
    ];
    const original = bulletinSource([approach], root)!;
    const current = bulletinReturn(bookmark, { ...edition, steps: original }, steps, findPaper, base, 'zh');
    expect(current).toEqual({ original: bulletinEditionLink(base, root, 'all', saved) });
    expect(bulletinReturn(bookmark, { ...edition, id: 'other' }, steps, findPaper, base, 'zh')).toBeUndefined();
    expect(bulletinReturn(bookmark, { ...edition, steps: [] }, steps, findPaper, base, 'zh')).toBeUndefined();
    expect(bulletinReturn(bookmark, edition, [], findPaper, base, 'zh')).toBeUndefined();
  });
});

describe('premises behind bookmarked arguments', () => {
  const route = { ...step('approach'), id: 'route' };
  const outside = { ...step('approach'), id: 'outside' };
  const premise = { ...step('lemma'), parentId: outside.id };
  const challenged = { ...premise, reviews: step('lemma', 'missing').reviews! };
  const use = { ...step('step'), parentId: route.id, dependsOn: [premise.id] };

  it('traces a shared premise across branches once per current argument, with the reader’s work first', () => {
    const left = { ...use, id: 'left', parentId: outside.id };
    const right = { ...left, id: 'right' };
    const conclusion = { ...use, id: 'result', dependsOn: [left.id, right.id], mine: true };
    const reply = { ...step('step'), id: 'reply', parentId: use.id };
    const other = { ...use, id: 'other', parentId: outside.id };
    const steps = [route, outside, premise, left, right, use, conclusion, reply, other];
    const archived = bulletinSource(steps, route.id);
    const live = steps.map(item => (item === premise ? challenged : item));
    const rows = premiseChanges(live, route.id, archived);
    expect(rows.map(row => row.step.id)).toEqual(['result', 'step']);
    expect(rows[0]?.causes).toEqual([
      { id: premise.id, state: 'disputed', since: 'changed', reviewer: '0', direct: false },
    ]);
    expect(rows[1]?.causes[0]?.direct).toBe(true);
    const both = { ...conclusion, dependsOn: [left.id, right.id, premise.id] };
    expect(premiseChanges([...live.slice(0, 6), both], route.id)[0]?.causes).toMatchObject([{ direct: true }]);
  });

  it('distinguishes an outstanding objection from a new or rewritten one and drops resolved challenges', () => {
    const archived = bulletinSource([route, outside, challenged, use], route.id)!;
    const read = (reviews: ProofReview[]) =>
      premiseChanges([route, outside, { ...premise, reviews }, use], route.id, archived);
    expect(read(challenged.reviews)[0]?.causes[0]?.since).toBe('existing');
    const earlier = challenged.reviews[0]!;
    expect(read([{ ...earlier, reviewId: 'replacement' }])[0]?.causes[0]?.since).toBe('changed');
    expect(read(step('lemma', 'missing', 'counterexample').reviews!)[0]?.causes[0]).toMatchObject({
      since: 'changed',
      reviewer: '1',
    });
    const resolved = { ...step('step'), outcome: 'resolved' as const };
    expect(read([{ ...earlier, exchange: [resolved] }])).toEqual([]);
    expect(read([{ ...earlier, verdict: 'resolved' }])).toEqual([]);
    expect(read([])).toEqual([]);
  });

  it('keeps the cited revision pinned, skips obsolete conclusions and clears after recitation', () => {
    const edited = { ...premise, id: 'edited', originalId: premise.id };
    const cited = { ...premise, supersededBy: edited.id };
    const snapshot = bulletinSource([outside, premise, route, use], route.id)!;
    const rootRevision = { ...route, id: 'new-route', originalId: route.id };
    const live = [outside, cited, { ...route, supersededBy: rootRevision.id }, use, edited, rootRevision];
    expect(premiseChanges(live, route.id, snapshot)[0]?.causes).toEqual([
      { id: premise.id, state: 'outdated', latest: edited.id, since: 'changed', direct: true },
    ]);
    const updated = { ...use, id: 'updated', originalId: use.id, dependsOn: [edited.id] };
    const fixed = live.map(item => (item === use ? { ...use, supersededBy: updated.id } : item));
    expect(premiseChanges([...fixed, updated], route.id, snapshot)).toEqual([]);
  });

  it('keeps an indirect challenge visible through a pinned intermediate and does not count the latest version twice', () => {
    const old = { ...use, id: 'old', parentId: outside.id, supersededBy: 'latest' };
    const latest = { ...use, id: 'latest', parentId: outside.id, originalId: old.id, dependsOn: [] };
    const dependent = { ...use, dependsOn: [old.id] };
    const rows = premiseChanges([outside, challenged, old, route, dependent, latest], route.id, [route, dependent]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.causes).toMatchObject([
      { id: 'old', state: 'outdated', since: 'current', direct: true },
      { id: premise.id, state: 'disputed', since: 'current', direct: false },
    ]);
  });

  it('separates an author explanation from peer approval and flags a later objection again', () => {
    const earlier = { ...challenged.reviews[0]!, reviewId: 'first' };
    const issue = { id: premise.id, state: 'disputed' as const, direct: true, objections: ['first'] };
    const check = { ...step('step'), id: 'author-note', issues: [issue] };
    const checked = { ...use, mine: true, premiseChecks: [check] };
    const read = (review: ProofReview) =>
      premiseChanges([route, outside, { ...premise, reviews: [review] }, checked], route.id);
    expect(read(earlier)[0]?.checked).toBe(check);
    expect(read(earlier)[0]?.causes[0]?.state).toBe('disputed');
    expect(read({ ...earlier, reviewId: 'replacement' })[0]?.checked).toBeUndefined();
    expect(
      read({ ...earlier, exchange: [{ ...step('step'), id: 'later', outcome: 'upheld' }] })[0]?.checked,
    ).toBeUndefined();
    expect(read({ ...earlier, verdict: 'resolved' })).toHaveLength(0);
  });

  it('prioritizes a current peer concern without losing the note, counting agreement or reviving stale responses', () => {
    const issue = {
      id: premise.id,
      state: 'disputed' as const,
      direct: true,
      objections: [challenged.reviews[0]!.createdAt],
    };
    const note = { ...step('step'), id: 'explanation', issues: [issue] };
    const concern = {
      ...step('step'),
      id: 'concern',
      premiseId: premise.id,
      verdict: 'concern' as const,
      condition: 'A fixed exponent',
    };
    const agree = { ...step('step'), id: 'agreement', premiseId: premise.id, verdict: 'agree' as const };
    const mine = { ...use, id: 'mine', mine: true };
    const read = (replies: (typeof concern | typeof agree)[], source = challenged) =>
      premiseChanges([route, outside, source, mine, { ...use, premiseChecks: [{ ...note, replies }] }], route.id);
    expect(read([agree, concern])[0]).toMatchObject({
      step: { id: use.id },
      checked: { id: note.id },
      concerns: [concern],
    });
    expect(read([agree]).map(row => row.step.id)).toEqual([mine.id, use.id]);
    expect(read([agree])[1]?.concerns).toEqual([]);
    const changed = { ...challenged, reviews: [{ ...challenged.reviews[0]!, reviewId: 'new' }] };
    expect(read([concern], changed).every(row => !row.checked && !row.concerns.length)).toBe(true);
  });

  it('shows only current public evidence without an archive and distinguishes missing from withdrawn', () => {
    const withdrawn = { ...challenged, body: '', title: 'private text', supersededBy: 'replacement' };
    const rows = premiseChanges([outside, withdrawn, route, use], route.id);
    expect(rows[0]?.causes).toEqual([{ id: premise.id, state: 'withdrawn', since: 'current', direct: true }]);
    expect(JSON.stringify(rows)).not.toContain('private text');
    expect(premiseChanges([route, use], route.id, [route, premise, use])[0]?.causes[0]).toMatchObject({
      state: 'unavailable',
      since: 'current',
    });
    expect(premiseChanges([outside, withdrawn, route, { ...use, body: '' }], route.id)).toEqual([]);
    expect(premiseChanges([outside, challenged, route, use], outside.id)).toEqual([]);
  });
});

describe('research evidence by approach', () => {
  const root = { ...step('approach'), id: 's123456789abcdef0' };
  const other = { ...step('approach'), id: 's123456789abcdef1' };
  const findPaper = paperIndex(goldbachBranches);
  const evidence = (entries: ProofStep[], external: ProofStep[] = [], id = root.id) => {
    const all = [...entries, ...external];
    return routeEvidence(
      [{ entries }, { entries: external }],
      proofDependencies(all),
      proofActivity(all, findPaper).gaps,
      findPaper,
      id,
    );
  };

  it('preserves the root across revisions, rejects unrelated ids and never redirects a withdrawn route', () => {
    expect(reviewRoute(consensusLink('#research-open-goldbach', root.id).split('@')[1])).toMatchObject({
      consensus: true,
      id: root.id,
    });
    expect(reviewRoute('consensus-s1234')).toBeUndefined();
    const revised = { ...root, id: 'new', originalId: root.id, title: 'Revised route' };
    const earlier = { ...root, supersededBy: revised.id };
    expect(evidence([earlier, revised]).route?.title).toBe(revised.title);
    expect(evidence([earlier, revised], [other], revised.id).route).toBeUndefined();
    expect(evidence([{ ...root, body: '' }, step('lemma')], [other]).route).toBeUndefined();
  });

  it('separates a bibliographic match from reviewer support and keeps opposing reviews visible', () => {
    const reference = 'https://doi.org/10.4064/aa-27-1-353-370';
    const lemma = { ...step('lemma'), reference };
    const argument = { ...step('step', 'sound', 'counterexample'), reference: 'doi:10.4064/aa-27-1-353-370' };
    const data = evidence([root, lemma, argument, { ...step('reference'), reference: 'Uncatalogued note' }]);
    expect(data.citations).toHaveLength(1);
    expect(data.citations?.[0]?.steps).toEqual([lemma, argument]);
    expect(data.rows?.find(row => row.step === lemma)?.filters).toMatchObject({ supported: false, pending: true });
    expect(data.rows?.find(row => row.step === argument)).toMatchObject({
      disputed: true,
      filters: { supported: true, counterexamples: true },
    });
    const resolved = {
      ...argument,
      reviews: [
        argument.reviews![0]!,
        { ...argument.reviews![1]!, exchange: [{ ...step('step'), outcome: 'resolved' as const }] },
      ],
    };
    expect(evidence([root, resolved]).rows?.at(-1)?.filters.counterexamples).toBe(false);
  });

  it('counts a shared premise once, ranks by local downstream uses and distinguishes replies from confirmations', () => {
    const premise = { ...step('lemma'), id: 'external' };
    const gap = { ...step('gap'), parentId: premise.id };
    const reply = { ...step('step'), id: 'answer', parentId: gap.id };
    const local = { ...step('lemma', 'sound'), dependsOn: [premise.id] };
    const argument = { ...step('step'), dependsOn: [local.id, premise.id] };
    const localGap = { ...step('gap'), id: 'second', parentId: local.id };
    const entries = [root, local, argument, localGap];
    const data = evidence(entries, [other, premise, gap, reply]);
    expect(data.rows?.filter(row => row.step.id === premise.id)).toHaveLength(1);
    expect(data.priorities?.map(item => [item.gap.step.id, item.uses.length])).toEqual([
      [gap.id, 2],
      [localGap.id, 1],
    ]);
    expect(data.blocked?.has(argument.id)).toBe(true);
    const confirmed = { ...gap, gapResolution: { ...step('step'), id: 'confirmation', replyId: reply.id } };
    const after = evidence(entries, [other, premise, confirmed, reply]);
    expect(after.priorities?.map(item => item.gap.step.id)).toEqual([localGap.id]);
    expect(after.rows?.find(row => row.step === premise)?.issues).toHaveLength(1);
  });

  it('keeps independent results on shared premises across requests without confirming a gap', () => {
    const premise = step('lemma');
    const gap = { ...step('gap'), parentId: premise.id };
    const local = { ...root, dependsOn: [premise.id] };
    const check = {
      id: 'current',
      author: gap.author,
      createdAt: gap.createdAt,
      body: 'Check the exponent.',
      participants: [other.author],
      canClaim: false,
      claimed: false,
      canClose: true,
    };
    const active = { ...gap, check };
    const ordinary = { ...step('step'), id: 'ordinary', parentId: gap.id };
    const earlier = { ...step('lemma'), id: 'prior', parentId: gap.id, checkId: 'previous' };
    const current = { ...step('counterexample'), parentId: gap.id, checkId: check.id };
    const read = (question: ProofStep, ...replies: ProofStep[]) =>
      evidence([local], [other, premise, question, ordinary, ...replies]);
    expect(read(gap).rows?.at(-1)?.filters.collaboration).toBe(false);
    expect(read(active).rows?.at(-1)?.filters.collaboration).toBe(true);
    const live = read(active, earlier, current);
    expect(live.priorities?.[0]?.gap.results).toEqual([earlier, current]);
    expect(live.blocked?.has(local.id)).toBe(true);
    const closed = read(gap, earlier, current);
    expect(closed.priorities?.[0]?.gap.results).toEqual([earlier, current]);
    expect(closed.rows?.at(-1)?.filters.collaboration).toBe(true);
    const confirmed = read({ ...gap, gapResolution: { ...step('step'), replyId: earlier.id } }, earlier, current);
    expect(confirmed.priorities).toHaveLength(0);
    expect(confirmed.rows?.at(-1)?.issues[0]?.results).toEqual([earlier, current]);
  });

  it('only links current, direct check results, even after a revision or withdrawal', () => {
    const question = step('gap');
    const reply = { ...step('step'), parentId: question.id, checkId: 'closed' };
    const revised = { ...reply, id: 'new', originalId: reply.id };
    const replies = [
      { ...reply, supersededBy: revised.id },
      revised,
      { ...reply, id: 'withdrawn', body: '' },
      { ...reply, id: 'other', parentId: 'another-gap' },
      { ...step('reference'), checkId: 'closed', parentId: question.id },
      { ...reply, id: 'ordinary', checkId: undefined },
    ];
    expect(gapCheckResults({ step: question, replies })).toEqual([revised]);
  });

  it('counts each dependent step once and stops at withdrawn or superseded premises', () => {
    const premise = step('lemma');
    const question = { ...step('gap'), parentId: premise.id };
    const middle = { ...step('step'), dependsOn: [premise.id] };
    const branch = { ...other, dependsOn: [middle.id] };
    const end = { ...step('step'), id: 'end', dependsOn: [branch.id, middle.id] };
    const read = (parent: ProofStep, link: ProofStep) => {
      const branches = [{ entries: [root, parent, question, link] }, { entries: [branch, end] }];
      const graph = proofDependencies(branches.flatMap(item => item.entries));
      return gapImpact({ step: question, replies: [] }, branches, graph).map(route => route.steps.map(item => item.id));
    };
    expect(read(premise, middle)).toEqual([
      [premise.id, middle.id],
      [branch.id, end.id],
    ]);
    expect(read(premise, { ...middle, body: '' })).toEqual([[premise.id]]);
    expect(read(premise, { ...middle, supersededBy: 'new' })).toEqual([[premise.id]]);
    expect(read({ ...premise, supersededBy: 'new' }, middle)).toEqual([]);
    expect(read({ ...premise, body: '' }, middle)).toEqual([]);
  });

  it('retains older objections and open gaps across a UTC period while excluding superseded and withdrawn arguments', () => {
    const base = '#research-open-goldbach';
    const premise = {
      ...step('lemma', 'missing'),
      createdAt: '2026-12-01',
      reviews: step('lemma', 'missing').reviews!.map(review => ({ ...review, createdAt: '2026-12-01' })),
    };
    const gap = { ...step('gap'), parentId: premise.id, createdAt: '2026-12-01' };
    const reply = { ...step('step'), checkId: 'closed', parentId: gap.id, createdAt: '2026-12-23T00:20:00Z' };
    const local = { ...root, createdAt: '2026-12-16T23:59:59Z', dependsOn: [premise.id] };
    const boundary = { ...step('reference'), createdAt: '2026-12-17T00:00:00Z' };
    const entries = [
      local,
      boundary,
      { ...reply, id: 'gone', body: '', createdAt: '2027-01-01' },
      { ...reply, id: 'older', supersededBy: reply.id },
    ];
    const data = evidence(entries, [other, premise, gap, reply]);
    const bulletin = compileBulletin(data, '7', base, 'zh')!;
    expect(bulletin.start).toBe('2026-12-17');
    expect(bulletin.sections.map(section => section.entries.map(entry => entry.id))).toEqual([
      [reply.id, boundary.id],
      [premise.id],
      [gap.id],
    ]);
    expect(bulletin.sections[2].entries[0]?.affected).toEqual([local.id]);
    expect(compileBulletin(data, '30', base, 'zh')?.sections[0].entries).toHaveLength(4);
    expect(compileBulletin(evidence(entries, [], other.id), 'all', base, 'en')).toBeUndefined();
  });

  it('makes citations stable across viewers, changes them on confirmation, and exports literal author text', async () => {
    const base = '#research-open-goldbach';
    const page = 'https://example.org/community.html?lang=zh';
    const gap = { ...step('gap'), parentId: root.id };
    const reply = { ...step('step'), checkId: 'past', parentId: gap.id, body: '~~~[text](https://example.org)' };
    const read = (question: ProofStep, entry: ProofStep = reply) =>
      compileBulletin(evidence([root, question, entry]), 'all', base, 'zh')!;
    const initial = read(gap);
    const version = await bulletinVersion(initial);
    expect(await bulletinVersion(read(gap, { ...reply, mine: true, endorsed: true, helpful: 3 }))).toBe(version);
    const confirmed = read({ ...gap, gapResolution: { ...step('step'), id: 'confirmed', replyId: reply.id } });
    expect(await bulletinVersion(confirmed)).not.toBe(version);
    expect(confirmed.sections[2].entries).toHaveLength(0);
    expect(confirmed.sections[0].entries.filter(entry => entry.id === reply.id)).toHaveLength(1);
    const href = bulletinLink(base, root.id, 'all', version);
    expect(reviewRoute(href.split('@')[1])).toMatchObject({ id: root.id, bulletin: { period: 'all', version } });
    expect(reviewRoute('bulletin-90-' + root.id)).toBeUndefined();
    expect(reviewRoute('bulletin-7-' + root.id + '-vabcd')).toBeUndefined();
    const markdown = bulletinMarkdown(initial, '哥德巴赫猜想', 'zh', page, version);
    expect(markdown).toContain(page + href);
    expect(markdown).toContain('~~~~');
    expect(markdown).toContain(reply.body);
    expect(markdown).toContain(page + base + '@gap-' + gap.id);
  });

  it('replays archived sources and distinguishes actual decisions from disappearances and ordinary replies', () => {
    const base = '#research-open-goldbach';
    const previous = { ...root, reviews: step('approach', 'missing', 'counterexample').reviews };
    const gap = { ...step('gap'), parentId: root.id };
    const older = { ...gap, id: 'other' };
    const first = { id: '1234567890abcdef', createdAt: '2026-12-18', steps: [previous, gap, older] };
    const before = archivedEvidence(first, root.id, findPaper);
    const response = { ...step('step'), parentId: gap.id };
    const revised = {
      ...root,
      reviews: [{ ...previous.reviews![0]!, exchange: [{ ...step('step'), outcome: 'resolved' as const }] }],
    };
    const added = { ...gap, id: 'new' };
    const next = evidence([
      revised,
      gap,
      response,
      added,
      { ...older, gapResolution: { ...step('step'), id: 'confirmation', replyId: 'answer' } },
    ]);
    const changes = compareBulletins(before, next, '7', base, 'zh')!;
    expect(changes.confirmed.map(entry => entry.id)).toEqual([root.id, older.id]);
    expect(changes.absent).toHaveLength(1);
    expect(changes.ongoing.map(entry => entry.id)).toEqual([gap.id]);
    expect(changes.opened.map(entry => entry.id)).toEqual([added.id]);
    expect(changes.additions.some(entry => entry.id === response.id)).toBe(true);
    expect(compareBulletins(before, evidence([other], [], other.id), 'all', base, 'zh')).toBeUndefined();
    const link = bulletinEditionLink(base, root.id, '7', 'abcdef1234567890', first.id);
    expect(reviewRoute(link.split('@')[1])?.bulletin).toMatchObject({ archive: 'abcdef1234567890', from: first.id });
    expect(reviewRoute(bulletinEditionLink(base, root.id, '7', first.id, first.id).split('@')[1])).toBeUndefined();
    expect(compileBulletin(before, 'all', base, 'en')?.sections[2].entries).toHaveLength(2);
  });

  it('shares both ordered archives and preserves decision evidence outside the progress window', () => {
    const base = '#research-open-goldbach';
    const page = 'https://example.org/community.html?lang=zh';
    const from = { id: '1234567890abcdef', createdAt: '2026-12-01T08:00:00Z' };
    const to = { id: 'abcdef1234567890', createdAt: '2026-12-20T08:00:00Z' };
    const question = { ...step('gap'), parentId: root.id, body: 'Does the estimate depend on $N$?' };
    const answer = {
      ...step('step'),
      id: 'answer',
      parentId: question.id,
      body: 'Uniform for $N \\ge 4$ only.',
      reference: 'Estimate (3.1)',
      author: { id: 'reader', name: 'A. Reader' },
      createdAt: '2026-12-01T12:00:00Z',
    };
    const decision = {
      ...step('step'),
      id: 'confirmed',
      replyId: answer.id,
      body: '~~~ Original constants are uniform.',
      createdAt: '2026-12-02T00:00:00Z',
    };
    const next = { ...step('lemma'), createdAt: to.createdAt };
    const changes = compareBulletins(
      evidence([root, question, answer]),
      evidence([root, { ...question, gapResolution: decision }, answer, next]),
      '7',
      base,
      'zh',
    )!;
    const record = archivedComparison(base, root.id, '7', from, to, 'zh')!;
    const citation = record.citation('哥德巴赫猜想', '条件估计', page);
    const url = new URL(citation.split('\n').at(-1)!);
    expect(url.searchParams.get('lang')).toBe('zh');
    expect(reviewRoute(url.hash.split('@')[1])).toMatchObject({
      id: root.id,
      bulletin: { archive: to.id, from: from.id, period: '7' },
    });
    const markdown = record.markdown('哥德巴赫猜想', '条件估计', page, comparisonSections(changes, 'zh'));
    expect(markdown).toContain(citation);
    expect(markdown).toContain(page + record.earlier + '>');
    expect(markdown).toContain(page + record.later + '>');
    expect(markdown).toContain('已释疑或确认回应 · 1');
    expect(markdown).toContain(question.body);
    expect(markdown).toContain(decision.createdAt);
    expect(markdown).toContain(decision.body);
    expect(markdown).toContain('~~~~');
    expect(markdown).toContain(page + base + '@answer');
    expect(markdown).toContain(answer.body);
    expect(markdown).toContain(answer.reference);
    expect(markdown.indexOf(question.body)).toBeLessThan(markdown.indexOf(answer.body));
    expect(markdown.indexOf(answer.body)).toBeLessThan(markdown.indexOf(decision.body));
    expect(archivedComparison(base, root.id, '7', to, from, 'en')).toBeUndefined();
    expect(archivedComparison(base, root.id, '7', to, to, 'en')).toBeUndefined();
  });

  it('cites the specific reply preserved in the later edition and never substitutes a different or withdrawn reply', () => {
    const base = '#research-open-goldbach';
    const from = { id: '1234567890abcdef', createdAt: '2026-12-16' };
    const to = { id: 'abcdef1234567890', createdAt: '2026-12-18' };
    const gap = { ...step('gap'), parentId: root.id };
    const otherReply = { ...step('step'), id: 'older', parentId: gap.id, body: 'A different estimate' };
    const exact = {
      ...otherReply,
      id: 'selected',
      body: '~~~\nOnly for $N>5$.',
      author: { id: 'reader', name: 'M. Reader' },
    };
    const resolved = {
      ...gap,
      gapResolution: {
        ...step('step'),
        id: 'confirmation',
        replyId: exact.id,
        body: 'Conditional on the stated estimate.',
      },
    };
    const compare = (reply: ProofStep) =>
      compareBulletins(
        evidence([root, gap, otherReply]),
        evidence([root, resolved, otherReply, reply]),
        'all',
        base,
        'en',
      )!;
    const sections = comparisonSections(compare(exact), 'en');
    const section = sections.find(group => group.key === 'confirmed')!;
    const entry = section.entries[0]!;
    expect(entry.decision?.response?.body).toBe(exact.body);
    const record = archivedComparison(base, root.id, 'all', from, to, 'en')!;
    const page = 'https://example.org/community.html';
    const cite = record.citation('Goldbach', 'Bound', page, { label: section.label, entry });
    expect(cite).toContain('Response: M. Reader');
    expect(cite).toContain(record.itemHref(entry.anchor));
    for (const unavailable of [
      { ...exact, body: '' },
      { ...exact, supersededBy: 'new' },
      { ...exact, parentId: root.id },
    ]) {
      const missing = compare(unavailable);
      expect(missing.confirmed[0]?.decision?.response).toBeUndefined();
      expect(record.markdown('Goldbach', 'Bound', page, comparisonSections(missing, 'en'))).toContain(
        'The reply text is unavailable in this edition.',
      );
    }
  });

  it('attributes only the response immediately preceding a decision in the same reviewer thread', () => {
    const disputed = { ...root, reviews: step('approach', 'missing', 'counterexample').reviews! };
    const response = {
      ...step('step'),
      id: 'response',
      body: 'Bounded away from zero.',
      reference: 'Eq. (4)',
      outcome: 'response' as const,
    };
    const reviewed = {
      ...disputed,
      reviews: disputed.reviews.map((review, index) => {
        const decision = {
          ...step('step'),
          id: 'decision' + index,
          author: review.author,
          outcome: 'resolved' as const,
        };
        return { ...review, exchange: index === 0 ? [response, decision] : [decision] };
      }),
    };
    const changes = compareBulletins(evidence([disputed]), evidence([reviewed]), '7', '#research-open-goldbach', 'en')!;
    expect(changes.confirmed).toHaveLength(2);
    expect(changes.confirmed.find(entry => entry.author.id === '0')?.decision?.response).toMatchObject({
      body: response.body,
      reference: response.reference,
    });
    expect(changes.confirmed.find(entry => entry.author.id === '1')?.decision?.response).toBeUndefined();
  });

  it('keeps separate reviewer citations across languages, ordering changes and the Markdown export', () => {
    const base = '#research-open-goldbach';
    const page = 'https://example.org/community.html?lang=zh';
    const from = { id: '1234567890abcdef', createdAt: '2026-12-01T08:00:00Z' };
    const to = { id: 'abcdef1234567890', createdAt: '2026-12-20T08:00:00Z' };
    const disputed = { ...root, reviews: step('approach', 'missing', 'counterexample').reviews };
    const prior = evidence([disputed]);
    const changes = compareBulletins(prior, prior, 'all', base, 'zh')!;
    const sections = comparisonSections(changes, 'zh');
    const section = sections.find(item => item.key === 'ongoing')!;
    const [first, second] = section.entries;
    expect(first!.id).toBe(second!.id);
    expect(first!.anchor).not.toBe(second!.anchor);
    const record = archivedComparison(base, root.id, 'all', from, to, 'zh')!;
    const citation = record.citation('哥德巴赫猜想', '条件估计', page, { label: section.label, entry: second! });
    expect(citation).toContain(second!.author.name);
    const url = new URL(citation.split('\n').at(-1)!);
    const view = reviewRoute(url.hash.split('@')[1])!.bulletin!;
    expect(view).toMatchObject({ period: 'all', from: from.id, archive: to.id, item: second!.anchor });
    const reordered = comparisonSections({ ...changes, ongoing: [...changes.ongoing].reverse() }, 'en');
    expect(reordered.flatMap(group => group.entries).find(entry => entry.anchor === view.item)?.href).toBe(
      second!.href,
    );
    const markdown = record.markdown('哥德巴赫猜想', '条件估计', page, sections);
    expect(markdown).toContain(url.href + '>');
    expect(markdown).toContain(page + record.itemHref(first!.anchor) + '>');
    expect(reviewRoute(url.hash.split('@')[1]!.replace('-a' + to.id, ''))).toBeUndefined();
    expect(reviewRoute(url.hash.split('@')[1]!.replace('-from-' + from.id, ''))).toBeUndefined();
  });

  it('flags stale dependencies without substituting a newer text or exposing withdrawn content', () => {
    const old = { ...step('lemma'), id: 'old', supersededBy: 'new' };
    const invisible = { ...step('step'), id: 'gone', body: '' };
    const current = { ...step('lemma'), id: 'new', originalId: old.id };
    const local = { ...step('step'), dependsOn: [old.id, invisible.id] };
    const data = evidence([root, local], [other, old, invisible, current]);
    expect(data.rows?.map(row => row.step.id)).toEqual([root.id, local.id]);
    expect(data.rows?.at(-1)?.premises.map(item => item.state)).toEqual(['outdated', 'unavailable']);
    expect(data.blocked?.has(local.id)).toBe(true);
  });
});

describe('collaborative research reports', () => {
  const base = '#research-open-goldbach';
  const page = 'https://example.org/community.html?lang=zh';
  const problem = {
    id: 'goldbach',
    title: { zh: '哥德巴赫猜想', en: 'Goldbach' },
    known: { zh: '已知界', en: 'Known bounds' },
    gap: { zh: '尚待证明', en: 'Open' },
    source: { title: 'Source', url: 'https://example.org/' },
  };
  const root = { ...step('approach'), id: 's0000000000000001' };
  const other = { ...step('approach'), id: 's0000000000000002' };
  const first = { ...step('lemma', 'missing'), id: 's0000000000000003', body: 'Assume $N \\ge 4$.' };
  const next = {
    ...step('step'),
    id: 's0000000000000004',
    body: 'The next argument',
    dependsOn: [first.id],
    author: { id: 'b', name: 'Bea' },
  };
  const picks = [
    { rootId: other.id, sectionId: next.id },
    { rootId: root.id, sectionId: first.id },
  ];
  const build = (original: ProofStep) => {
    const branches = [{ entries: [root, original] }, { entries: [other, next] }];
    const graph = proofDependencies([root, original, other, next]);
    return compileReport(picks, pick => proofNote(pick.rootId, pick.sectionId, branches, graph, new Map(), 'zh', base));
  };

  it('preserves the edition addressed by a proposal even when its selection becomes empty', () => {
    const target = { reportId: 'r0123456789abcdef', editionId: 'v0123456789abcdef' };
    const route = (items?: typeof picks) => reviewRoute(editionLink(base, target, items).split('@')[1])?.report;
    expect(route()).toEqual({ target, editing: false, picks: [] });
    expect(route([])).toEqual({ target, editing: true, picks: [] });
    expect(route(picks)).toEqual({ target, editing: true, picks });
    expect(route([...picks, picks[0]!])).toBeUndefined();
    expect(reviewRoute('edition-' + target.reportId)).toBeUndefined();
  });

  it('exports an edition-specific discussion without mixing in another edition', () => {
    const author = first.author;
    const feedback = { author, createdAt: 'now', id: 'f1', kind: 'objection' as const, body: 'Which exponent?' };
    const edition = { author, createdAt: 'now', id: 'v1', picks, body: 'Initial draft', feedback: [feedback] };
    const other = { ...edition, id: 'v2', body: 'Later revision', feedback: [] };
    const report = { title: 'Test report', id: 'r1', editor: author, editions: [edition, other] };
    const href = editionLink(base, { reportId: report.id, editionId: edition.id });
    const text = reportMarkdown(build(first), problem, 'en', page, 'now', { report, edition, href })!;
    expect(text).toContain(page + href);
    expect(text).toContain(feedback.body);
    expect(text).not.toContain(other.body);
  });

  it('round-trips the curated order and rejects partial, repeated and oversized links', () => {
    for (const editing of [true, false]) {
      const href = reportLink(base, picks, editing);
      expect(reviewRoute(href.split('@')[1])?.report).toEqual({ editing, picks });
    }
    expect(reviewRoute('report')?.report).toEqual({ editing: true, picks: [] });
    expect(reviewRoute('report-' + root.id)).toBeUndefined();
    expect(reviewRoute(reportLink(base, [...picks, picks[0]!]).split('@')[1])).toBeUndefined();
    const many = Array.from({ length: reportLimit + 1 }, (_, index) => ({
      rootId: root.id,
      sectionId: 's' + String(index).padStart(16, '0'),
    }));
    expect(reviewRoute(reportLink(base, many).split('@')[1])).toBeUndefined();
  });

  it('credits selected authors in reading order without counting an inherited objection twice', () => {
    const data = build(first);
    expect(data.authors.map(author => author.name)).toEqual(['Bea', 'Author']);
    expect(data.contributors.map(person => person.author.id)).toEqual(['b', 'a', '0']);
    expect(data.pending).toHaveLength(1);
    expect(data.contributors[1]?.roles).toEqual(new Set(['前提作者', '本版作者']));
    const text = reportMarkdown(data, problem, 'zh', page, '2026-12-17T09:30:00Z')!;
    expect(text).toContain(page + reportLink(base, picks));
    expect(text.indexOf(next.body)).toBeLessThan(text.indexOf(first.body));
    expect(text).toContain(first.body);
    expect(text).toContain(problem.gap.zh);
    expect(text).toContain('2026-12-17T09:30:00Z');
  });

  it('retains older text but blocks an incomplete export after withdrawal', () => {
    const older = build({ ...first, supersededBy: 's0000000000000005' });
    expect(reportMarkdown(older, problem, 'en', page, 'now')).toContain('Earlier version cited');
    const withdrawn = build({ ...first, body: '' });
    expect(withdrawn.sections[0]?.note?.section).toBe(next);
    expect(withdrawn.sections[1]?.note).toBeUndefined();
    expect(reportMarkdown(withdrawn, problem, 'en', page, 'now')).toBeUndefined();
  });
});

describe('versioned research notes', () => {
  const base = '#research-open-goldbach';
  const page = 'https://example.org/community.html?lang=zh';
  const root = { ...step('approach'), id: 's0000000000000001', title: 'Route A' };
  const lemma = { ...step('lemma'), id: 's0000000000000002', parentId: root.id, body: 'Assume $N \\ge 4$.' };
  const build = (entries: ProofStep[], id = lemma.id, other: ProofStep[] = []) => {
    const steps = [...entries, ...other];
    return proofNote(
      root.id,
      id,
      [{ entries }, { entries: other }],
      proofDependencies(steps),
      proofActivity(steps, paperIndex([])).gaps,
      'en',
      base,
    );
  };

  it('keeps an earlier citation fixed while the index follows the latest visible version', () => {
    const latest = { ...lemma, id: 's0000000000000003', originalId: lemma.id, body: 'Assume $N > 6$.' };
    const original = { ...lemma, supersededBy: latest.id };
    const entries = [root, original, latest, step('reference'), step('gap'), step('counterexample')];
    expect(noteIndex([{ entries }], 'zh')[0]?.steps.map(item => item.id)).toEqual([latest.id, 'counterexample']);
    const note = build(entries)!;
    expect(note.section.body).toBe(lemma.body);
    expect(note.latest).toBe(latest);
    expect(reviewRoute(note.href.split('@')[1])).toMatchObject({ notes: true, id: root.id, sectionId: lemma.id });
    expect(reviewRoute('notes')).toMatchObject({ notes: true });
    expect(reviewRoute('notes-' + root.id)).toBeUndefined();
    expect(noteCitation(note, 'Goldbach', page)).toBe(noteCitation(build([root, lemma])!, 'Goldbach', page));
    expect(build(entries, root.id)).toBeUndefined();
    expect(build([root], lemma.id, [step('approach'), lemma])).toBeUndefined();
    expect(build([root, { ...original, body: '' }, latest])).toBeUndefined();
  });

  it('follows exact cross-route premises only once, with distinct authors and withdrawn dependencies', () => {
    const hidden = { ...step('step'), body: '', reference: 'invisible', id: 'hidden' };
    const premise = {
      ...step('lemma', 'missing'),
      id: 'p',
      dependsOn: ['hidden'],
      author: { id: 'b', name: 'Author' },
    };
    const other = { ...step('approach'), id: 'r', dependsOn: [premise.id] };
    const note = build([root, { ...lemma, dependsOn: ['p', 'r'] }], lemma.id, [other, hidden, premise])!;
    expect(note.premises.map(item => item.state)).toEqual(['disputed', 'affected', 'unavailable']);
    expect(note.premises[0]?.href).toBe(manuscriptLink(base, other.id, premise.id));
    expect(note.pending.map(item => item.on)).toEqual(['p']);
    expect(note.contributors.map(item => item.author.id)).toEqual(['a', 'b', '0']);
    expect([...note.contributors[0]!.roles]).toEqual(['Author', 'Premise author']);
    expect(noteMarkdown(note, 'Goldbach', 'en', page, 'now')).not.toContain('invisible');
  });

  it('keeps replied gaps open until the specific answer is confirmed and snapshots the reason', () => {
    const gap = { ...step('gap'), parentId: lemma.id, body: 'Which assumption?' };
    const reply = { ...step('step'), parentId: gap.id, body: 'This estimate needs uniformity.' };
    const decision = { ...step('step'), id: 'confirmed', replyId: reply.id, body: 'This answers my question.' };
    const confirmed = { ...gap, gapResolution: decision };
    expect(build([root, lemma, gap, reply])?.pending).toHaveLength(1);
    expect(build([root, lemma, confirmed, { ...reply, body: '' }])?.recorded).toHaveLength(0);
    const note = build([root, lemma, confirmed, reply])!;
    expect(note.pending).toHaveLength(0);
    expect(note.recorded).toHaveLength(1);
    const md = noteMarkdown(note, 'Goldbach', 'en', page, '2026-12-17T12:00:00Z');
    expect(md).toContain(reply.body);
    expect(md).toContain(decision.body);
    expect(md).toContain('2026-12-17T12:00:00Z');
    expect(md).not.toContain('## Open issues');
  });

  it('distinguishes adoption from a successful recheck and retains the raw TeX and multiline source', () => {
    const annotation = { ...step('step'), id: 'note', start: 0, end: 3, intent: 'question' as const };
    const prior = { ...lemma, annotations: [annotation], supersededBy: 'new' };
    const check = { ...step('step'), decision: 'upheld' as const, annotationId: annotation.id, body: 'Still open' };
    const revised = {
      ...lemma,
      id: 'new',
      originalId: lemma.id,
      adopts: { stepId: prior.id, annotationIds: [annotation.id], checks: [check] },
      reference: '~~~\n# [untrusted](file:example)\n~~~',
    };
    const entries = [root, prior, revised];
    const note = proofNote(root.id, revised.id, [{ entries }], proofDependencies(entries), new Map(), 'zh', base)!;
    expect(note.pending[0]?.label).toContain('仍有异议');
    const md = noteMarkdown(note, '哥德巴赫猜想', 'zh', page, 'now');
    expect(md).toContain('候选引理');
    expect(md).toContain(lemma.body);
    expect(md).toContain('~~~~\n' + revised.reference + '\n~~~~');
    expect(md).toContain(check.body);
    const resolved = {
      ...revised,
      adopts: { ...revised.adopts, checks: [{ ...check, decision: 'resolved' as const }] },
    };
    expect(build([root, prior, resolved], resolved.id)?.pending).toHaveLength(0);
  });
});

describe('collaborative manuscripts', () => {
  it('keeps revisions attached to their actual predecessor, never skipping a withdrawn edition', () => {
    const first = step('lemma');
    const second = { ...first, id: 'second', originalId: first.id };
    const third = { ...second, id: 'third', previousId: second.id };
    const chain = [first, second, third];
    expect(previousEditions(chain).get(second.id)).toBe(first);
    expect(previousEditions(chain).get(third.id)).toBe(second);
    expect(previousEditions([first, third, second]).has(third.id)).toBe(false);
    const other = { ...second, originalId: 'other' };
    expect(previousEditions([first, other, third]).has(third.id)).toBe(false);
    const impostor = { ...second, author: { ...second.author, id: 'other' } };
    expect(previousEditions([first, impostor, third]).has(third.id)).toBe(false);
    second.body = '';
    expect(previousEditions(chain).has(third.id)).toBe(false);
    expect(proofHistory(chain, [{ entries: chain }]).groups.revisions[0]?.previous).toBeUndefined();
    const legacy = { ...third, previousId: undefined, adopts: { stepId: first.id, annotationIds: ['note'] } };
    expect(previousEditions([first, second, legacy]).get(legacy.id)).toBe(first);
  });

  it('compares exact source ranges, including repeated formulas, changed premises and long rewrites', () => {
    const previous = { ...step('lemma'), body: '📐 设 $N$，取 $N$。 even', dependsOn: ['old', 'same'] };
    const current = {
      ...previous,
      body: '📐 设 $N$，取 $N+1$。 odd',
      dependsOn: ['same', 'new'],
      reference: 'Lemma 2',
    };
    const result = compareEditions(previous, current);
    expect(result.removed.map(range => proofQuote(previous.body, range))).toEqual(['$N$', 'even']);
    expect(result.added.map(range => proofQuote(current.body, range))).toEqual(['$N+1$', 'odd']);
    expect(result.removed[0]!.start).toBe(previous.body.lastIndexOf('$N$'));
    expect(result).toMatchObject({ removedPremises: ['old'], addedPremises: ['new'], referenceChanged: true });
    const unchanged = compareEditions(previous, { ...current, body: previous.body });
    expect(unchanged).toMatchObject({ unchanged: true, added: [], removed: [] });
    const long = compareEditions(previous, { ...current, body: '整数'.repeat(3900) });
    expect(long).toMatchObject({ abbreviated: true, added: [], removed: [] });
  });

  it('turns an adopted annotation into a personal follow-up and a version-specific discussion event', () => {
    const note = {
      ...step('step'),
      id: 'n123456789abcdef0',
      start: 0,
      end: 2,
      intent: 'question' as const,
      mine: true,
    };
    const root = { ...step('approach'), id: 's0123456789abcdef', annotations: [note] };
    const revision = {
      ...step('approach'),
      id: 's123456789abcdef0',
      originalId: root.id,
      adopts: { stepId: root.id, annotationIds: [note.id] },
    };
    const reading = new Map([[root.id, new Set([root, revision].flatMap(proofStamps))]]);
    const pending = proofInboxRoutes('goldbach', [root, revision], reading)[0]!;
    expect(pending.objections).toMatchObject([{ stepId: revision.id, annotationId: note.id, kind: 'revision' }]);
    const check = {
      ...step('step'),
      id: 'v123456789abcdef0',
      annotationId: note.id,
      decision: 'upheld' as const,
      createdAt: '2026-12-17',
    };
    const checked = { ...revision, adopts: { ...revision.adopts, checks: [check] } };
    const entries = [root, checked];
    const route = proofInboxRoutes('goldbach', entries, reading)[0]!;
    expect(route).toMatchObject({
      unread: 1,
      objections: [],
      latestUnread: { stepId: checked.id, kind: 'annotationUpheld', annotationId: note.id },
    });
    const history = proofHistory(entries, [{ entries }]);
    expect(history.groups.discussion[0]?.key).toBe(check.id);
    expect(routeUpdates(markEntries(reading, history.groups.discussion), history.events).unread.size).toBe(0);
    expect(reviewStatus(checked)).toBe('pending');
    const link = comparisonLink('#research-open-goldbach', root.id, checked.id, note.id);
    expect(reviewRoute(link.split('@')[1])).toMatchObject({
      compare: true,
      sectionId: checked.id,
      annotationId: note.id,
    });
    expect(reviewRoute(`manuscript-${root.id}-compare`)).toBeUndefined();
    expect(
      proofInboxRoutes('goldbach', [root, { ...revision, supersededBy: 'later' }], reading)[0]!.objections,
    ).toEqual([]);
  });

  it('anchors repeated Chinese text and whole formulas without counting rendered KaTeX or trailing punctuation', () => {
    const body = '📐 偶数 $N$，取偶数 $N$。\n\n下一段';
    const spans = proseSpans(body);
    const middle = spans[2]!;
    const formula = spans[3]!;
    const start = proseOffset(middle, middle.text.indexOf('偶数'), 'start');
    const end = proseOffset(formula, 1, 'end');
    expect(start).toBe(body.lastIndexOf('偶数'));
    expect(proofQuote(body, { start, end })).toBe('偶数 $N$');
    expect(proofQuote(body, { start: proseOffset(formula, 2, 'start'), end })).toBe('$N$');
    expect(proofQuote(body, { start, end: body.length })).toBeUndefined();
    expect(proofQuote(body, { start: 0, end: 1 })).toBeUndefined();
    const code = proseSpans('`let x` **text** $$x^2$$');
    expect(code.map(span => span.kind)).toEqual(['code', 'text', 'strong', 'text', 'display']);
  });

  it('tracks an author response separately from the annotation and retains its version link', () => {
    const root = { ...step('approach'), id: 's0123456789abcdef' };
    const note = { ...step('step'), id: 'n123456789abcdef0', start: 0, end: 2, intent: 'question' as const };
    const before = { ...root, annotations: [note] };
    const response = {
      id: 'a123456789abcdef0',
      author: root.author,
      annotationId: note.id,
      createdAt: '2026-12-17',
      body: 'This bound is conditional.',
    };
    const entries = [{ ...root, annotations: [{ ...note, response }] }];
    const reading = new Map([[root.id, new Set(proofStamps(before))]]);
    const [route] = proofInboxRoutes('goldbach', entries, reading);
    expect(route).toMatchObject({
      unread: 1,
      objections: [],
      latestUnread: { kind: 'annotationResponse', annotationId: note.id, stepId: root.id, excerpt: response.body },
    });
    const history = proofHistory(entries, [{ entries }]);
    expect(history.groups.discussion.map(event => event.key)).toEqual([response.id, note.id]);
    expect(routeUpdates(reading, history.events).unread.size).toBe(1);
    expect(routeUpdates(markEntries(reading, history.groups.discussion), history.events).unread.size).toBe(0);
    expect(proofInboxRoutes('goldbach', [before], reading)[0]!.unread).toBe(0);
  });

  it('links an annotation from unread discussions to its exact edition without turning it into an objection', () => {
    const root = { ...step('approach'), id: 's0123456789abcdef' };
    const note = { ...step('step'), id: 'n123456789abcdef0', start: 0, end: 2, intent: 'question' as const };
    const entry = { ...step('lemma'), id: 's123456789abcdef0', parentId: root.id, annotations: [note] };
    const entries = [root, entry];
    const seen = new Set([...proofStamps(root), ...proofStamps({ ...entry, annotations: undefined })]);
    const reading = new Map([[root.id, seen]]);
    const [route] = proofInboxRoutes('goldbach', entries, reading);
    expect(route).toMatchObject({
      unread: 1,
      objections: [],
      latestUnread: { kind: 'annotation', annotationId: note.id },
    });
    const history = proofHistory(entries, [{ entries }]);
    expect(history.groups.discussion.map(event => event.key)).toEqual([note.id]);
    expect(routeUpdates(markEntries(reading, history.groups.discussion), history.events).unread.size).toBe(0);
    const hash = manuscriptLink('#research-open-goldbach', root.id, entry.id, note.id);
    expect(reviewRoute(hash.split('@')[1])).toMatchObject({ id: root.id, sectionId: entry.id, annotationId: note.id });
    expect(reviewRoute(`manuscript-${root.id}-note-${note.id}`)).toBeUndefined();
    expect(reviewStatus(entry)).toBe('pending');
  });

  it('restores the cited edition only inside its own approach and omits withdrawn text', () => {
    const root = { ...step('approach'), id: 's0123456789abcdef' };
    const old = { ...step('lemma'), id: 's123456789abcdef0', parentId: root.id, supersededBy: 'v2' };
    const latest = { ...step('lemma'), id: 'v2', originalId: old.id, body: 'Revised' };
    const gap = { ...step('gap'), parentId: old.id };
    const entries = [root, old, latest, gap];
    const resolve = (id: string, route = root.id) =>
      manuscriptTrace(route, id, [{ entries }], proofDependencies(entries));
    const hash = manuscriptLink('#research-open-goldbach', root.id, old.id);
    expect(reviewRoute(hash.split('@')[1])).toEqual({
      filter: 'all',
      manuscript: true,
      id: root.id,
      sectionId: old.id,
    });
    expect(reviewRoute(`manuscript-at-${old.id}`)).toBeUndefined();
    expect(reviewRoute(`manuscript-${root.id}-at-s123`)).toBeUndefined();
    expect(resolve(old.id)?.section).toBe(old);
    expect(resolve(old.id)?.notes[0]?.step).toBe(gap);
    expect(resolve(latest.id)?.notes).toEqual([]);
    expect(resolve(old.id, latest.id)).toBeUndefined();
    expect(resolve(gap.id)).toBeUndefined();
    old.body = '';
    expect(resolve(old.id)).toBeUndefined();
  });

  it('follows explicit premises across approaches once and gives a shortest route to the objection', () => {
    const outside = { ...step('approach', 'missing'), id: 'external' };
    const root = step('approach');
    const left = { ...step('lemma'), dependsOn: [outside.id] };
    const right = { ...step('step'), id: 'right', dependsOn: [outside.id] };
    const result = { ...step('step'), parentId: root.id, dependsOn: [left.id, right.id] };
    const entries = [root, left, right, result];
    const trace = () =>
      manuscriptTrace(
        root.id,
        result.id,
        [{ entries }, { entries: [outside] }],
        proofDependencies([outside, ...entries]),
      );
    expect(trace()?.premises.map(item => item.id)).toEqual([left.id, right.id, outside.id]);
    expect(trace()?.path).toEqual([result.id, left.id, outside.id]);
    expect(trace()?.roots.get(outside.id)).toBe(outside.id);
    expect(trace()?.premises.at(-1)?.notes[0]?.review).toBe(outside.reviews![0]);
    result.dependsOn.push(outside.id);
    expect(trace()?.path).toEqual([result.id, outside.id]);
    outside.body = '';
    expect(trace()?.premises.at(-1)).toMatchObject({ state: 'unavailable', step: undefined, notes: [] });
  });

  it('omits superseded citations and never follows a cycle or substitutes a revised premise', () => {
    const old = { ...step('approach'), supersededBy: 'latest', dependsOn: ['step'] };
    const current = { ...step('approach'), id: 'latest', originalId: old.id };
    const argument = { ...step('step'), dependsOn: [old.id, 'missing'] };
    const stale = { ...step('lemma'), dependsOn: [old.id], supersededBy: 'replacement' };
    const replacement = { ...step('lemma'), id: 'replacement', originalId: stale.id, dependsOn: [current.id] };
    const entries = [old, current, argument, stale, replacement];
    const read = (id: string) => manuscriptTrace(old.id, id, [{ entries }], proofDependencies(entries));
    expect(read(argument.id)?.premises.map(item => item.state)).toEqual(['outdated', 'unavailable']);
    expect(read(old.id)?.citedBy).toEqual([argument]);
    expect(read(current.id)?.citedBy).toEqual([replacement]);
  });

  it('keeps a share link tied to the first post, including after withdrawal or restoration', () => {
    const base = '#research-open-goldbach';
    const id = 's0123456789abcdef';
    const root = { ...step('approach'), id, body: '', title: 'Withdrawn', supersededBy: 'new' };
    const reply = { ...step('lemma'), parentId: id };
    const revision = { ...step('approach'), title: 'Revised', originalId: id, id: 'new' };
    const entries = [root, reply, revision];
    const routes = () => manuscriptRoutes([{ entries }, { entries: [root] }]);
    expect(routes()).toEqual([{ id, title: 'Revised', steps: [revision, reply] }]);
    expect(reviewRoute(manuscriptLink(base, id).split('@')[1])).toEqual({ filter: 'all', manuscript: true, id });
    expect(reviewRoute('manuscript')).toMatchObject({ manuscript: true });
    expect(reviewRoute('manuscript-s123')).toBeUndefined();
    expect(reviewRoute(`manuscript-${id}-all`)).toBeUndefined();
    revision.body = '';
    expect(routes()).toEqual([{ id, title: undefined, steps: [reply] }]);
    expect(manuscriptRoutes([{ entries: [] }, { entries: [root] }])).toEqual([]);
    const restored = { ...root, body: 'Original', title: 'Restored', supersededBy: undefined };
    expect(manuscriptRoutes([{ entries: [restored, reply, revision] }])[0]?.steps).toEqual([restored, reply]);
  });

  it('keeps the version actually cited even across approaches and propagates premise warnings', () => {
    const prior = { ...step('approach'), supersededBy: 'new' };
    const revision = { ...step('approach'), id: 'new', originalId: prior.id };
    const use = { ...step('lemma'), dependsOn: [prior.id] };
    const withdrawn = { ...step('step'), body: '' };
    const graph = proofDependencies([prior, revision, use, withdrawn, step('counterexample', 'missing')]);
    expect(manuscriptPremise(use.dependsOn[0]!, graph)).toBe('outdated');
    expect(manuscriptPremise(revision.id, graph)).toBe('current');
    expect(manuscriptPremise(use.id, graph)).toBe('affected');
    expect(manuscriptPremise(withdrawn.id, graph)).toBe('unavailable');
    expect(manuscriptPremise('unknown', graph)).toBe('unavailable');
    expect(manuscriptPremise('counterexample', graph)).toBe('disputed');
  });

  it('does not attribute superseded objections to a revision or count a resolved objection as support', () => {
    const prior = { ...step('approach', 'missing', 'counterexample'), supersededBy: 'v2' };
    const review = prior.reviews![0]!;
    const revision: ProofStep = {
      ...step('approach'),
      id: 'v2',
      originalId: prior.id,
      respondsTo: { stepId: prior.id, objections: [{ authorId: review.author.id, after: reviewCursor(review) }] },
    };
    const entries = [prior, revision];
    const read = () => compileManuscript(manuscriptRoutes([{ entries }])[0]!.steps, proofDependencies(entries));
    expect(read().annotations).toEqual([{ step: revision, review, quote: review, recheck: true }]);
    revision.reviews = [{ ...review, verdict: 'resolved', rechecked: true }];
    expect(read().annotations).toEqual([]);
    expect(reviewStatus(revision)).toBe('pending');
    revision.reviews = [];
    prior.reviews = [];
    expect(read().annotations).toEqual([]);
  });

  it('separates gaps even with replies and numbers citations in reading order without mixing editions', () => {
    const doi = 'https://doi.org/10.4064/aa-27-1-353-370';
    const root = { ...step('approach'), reference: doi };
    const gap = { ...step('gap'), parentId: root.id, reference: 'arXiv:2301.12345v2' };
    const reply = {
      ...step('step'),
      author: { id: 'b', name: 'Author' },
      parentId: gap.id,
      reference: 'arXiv:2301.12345v1',
    };
    const repeat = { ...step('reference'), reference: 'doi:10.4064/AA-27-1-353-370' };
    const entries = [root, gap, reply, repeat];
    const book = compileManuscript(entries, proofDependencies(entries));
    expect(proofActivity(entries, paperIndex([])).gaps.get(gap.id)?.replies).toEqual([reply]);
    expect(book.sections).toEqual([root, reply, repeat]);
    expect(book.annotations).toEqual([{ step: gap, quote: gap }]);
    expect(book.authors).toEqual([root.author, reply.author]);
    expect(book.references).toEqual([doi, reply.reference, gap.reference]);
    expect(book.citations.get(repeat.reference)).toBe(1);
  });
});

describe('research overview', () => {
  it('counts actual uses once per approach and ranks the local obstacle above an indirect one', () => {
    const first = { ...step('approach'), title: 'First' };
    const source = { ...step('lemma', 'missing'), parentId: first.id };
    const left = { ...step('step'), id: 'left', parentId: source.id, dependsOn: [source.id] };
    const right = { ...left, id: 'right' };
    const next = { ...step('approach', 'counterexample'), id: 'second', dependsOn: [left.id, right.id] };
    const result = { ...step('step'), parentId: next.id, dependsOn: [next.id] };
    const final = { ...result, id: 'final', dependsOn: [next.id, source.id] };
    const unrelated = { ...step('approach'), id: 'unrelated' };
    const reply = { ...step('step'), id: 'reply', parentId: source.id };
    const branches = [
      { entries: [first, source, left, right, reply] },
      { entries: [next, result, final] },
      { entries: [unrelated] },
    ];
    const entries = branches.flatMap(branch => branch.entries);
    const { routes, numbers } = routeObstacles(branches, proofDependencies(entries), new Map());
    expect(routes.map(route => route.id)).toEqual([first.id, next.id]);
    expect(routes[0]!.issues[0]!.uses.map(use => use.step.id)).toEqual([left.id, right.id]);
    expect(routes[1]!.issues[0]).toMatchObject({ origin: first.id, direct: 1, item: { routes: 2 } });
    expect(routes[1]!.issues[0]!.uses.map(use => use.step.id).sort()).toEqual(['final', 'second', 'step']);
    expect(numbers.get(next.id)).toBe(6);
    final.dependsOn = [next.id];
    const local = { ...next, dependsOn: [] };
    result.dependsOn = [next.id, left.id];
    const updated = [{ entries: branches[0]!.entries }, { entries: [local, result, final] }];
    const graph = proofDependencies(updated.flatMap(branch => branch.entries));
    expect(routeObstacles(updated, graph, new Map()).routes[1]!.issues[0]!.origin).toBe(next.id);
  });

  it('stops at replaced editions and keeps a citation warning on the citing route only', () => {
    const source = step('approach', 'missing');
    const old = { ...step('lemma'), parentId: source.id, dependsOn: [source.id], supersededBy: 'latest' };
    const gap = { ...step('gap'), parentId: old.id };
    const latest = { ...step('lemma'), originalId: old.id, id: 'latest', parentId: source.id };
    const citing = { ...step('approach'), id: 'second', dependsOn: [old.id] };
    const branches = [{ entries: [source, old, gap, latest] }, { entries: [citing] }];
    const entries = branches.flatMap(branch => branch.entries);
    const read = () =>
      routeObstacles(branches, proofDependencies(entries), proofActivity(entries, paperIndex([])).gaps).routes;
    expect(read()[0]!.issues).toMatchObject([{ origin: source.id, uses: [], item: { routes: 1 } }]);
    expect(read()[1]!.issues).toMatchObject([{ origin: citing.id, item: { stale: [old.id] } }]);
    citing.dependsOn = [latest.id];
    expect(read().map(route => route.id)).toEqual([source.id]);
    old.body = '';
    source.body = '';
    expect(read()).toEqual([]);
  });

  it('shows a live annotation disagreement only on the edition that adopted it without changing its review status', () => {
    const note = { ...step('step'), id: 'note', start: 0, end: 2, intent: 'suggestion' as const };
    const first = { ...step('approach'), supersededBy: 'revision', annotations: [note] };
    const check = { ...step('step'), id: 'check', annotationId: note.id, decision: 'upheld' as const };
    const revision: ProofStep = {
      ...step('approach'),
      title: 'New title',
      originalId: first.id,
      id: 'revision',
      adopts: { stepId: first.id, annotationIds: [note.id], checks: [check] },
    };
    const entries = [first, revision];
    const read = () => routeObstacles([{ entries }], proofDependencies(entries), new Map()).routes;
    expect(read()[0]).toMatchObject({ id: first.id, title: revision.title, issues: [{ item: { rechecks: [check] } }] });
    expect(reviewStatus(revision)).toBe('pending');
    revision.adopts!.checks = [{ ...check, decision: 'resolved' }];
    expect(read()).toEqual([]);
    revision.adopts!.checks = [check];
    first.annotations = [];
    expect(read()).toEqual([]);
  });

  it('preserves unproved premises behind verified reductions and surfaces shared open inputs first', () => {
    const goal = (id: string, status: 'open' | 'solved' | 'withdrawn', ...dependsOn: string[]) => ({
      id,
      status,
      research: { dependsOn },
    });
    const progress = lemmaProgress([
      goal('A', 'open'),
      goal('B', 'open'),
      goal('C', 'solved', 'B', 'X'),
      goal('D', 'open', 'C', 'B'),
      goal('X', 'withdrawn'),
    ]);
    expect(progress.open.map(item => item.task.id)).toEqual(['B', 'A', 'D']);
    expect(progress.open[2]!.missing).toEqual(['B', 'X']);
    expect(progress.verified).toMatchObject([{ task: { id: 'C' }, missing: ['B', 'X'] }]);
  });

  it('separates requests for reassessment from current objections and ignores withdrawn or superseded replies', () => {
    const old = { ...step('approach', 'counterexample'), supersededBy: 'new' };
    const previous = old.reviews![0]!;
    const revision: ProofStep = {
      ...step('approach'),
      originalId: old.id,
      id: 'new',
      respondsTo: { stepId: old.id, objections: [{ authorId: previous.author.id, after: reviewCursor(previous) }] },
    };
    const argument = step('lemma', 'missing');
    const question = { ...step('gap'), parentId: old.id };
    const entries = [old, revision, argument, question];
    const summary = () => discussionFocus(proofDependencies(entries), [{ step: question, replies: [] }]);
    expect(summary().focus?.step).toBe(argument);
    expect(summary().revision?.number).toBe(2);
    expect(summary().gap).toBeUndefined();
    question.parentId = revision.id;
    argument.body = '';
    expect(summary().focus).toBeUndefined();
    expect(summary().gap?.number).toBe(4);
    revision.reviews = [{ ...previous, verdict: 'resolved', rechecked: true }];
    expect(summary().revision).toBeUndefined();
    expect(summary().focus).toBeUndefined();
    revision.reviews = [];
    old.reviews = [];
    expect(summary().revision).toBeUndefined();
  });

  it('ranks open objections by current direct uses, then by the last exchange', () => {
    const first = step('lemma', 'missing', 'sound');
    const second = step('step', 'missing');
    const response = { ...second.reviews![0]!, id: 'response', outcome: 'response' as const, createdAt: '2026-12-17' };
    second.reviews![0]!.exchange = [response];
    const use = { ...step('approach'), dependsOn: [first.id] };
    const summary = () => discussionFocus(proofDependencies([first, second, use]), []).focus;
    expect(summary()).toMatchObject({ number: 1, uses: 1 });
    use.body = '';
    expect(summary()).toMatchObject({ number: 2, uses: 0 });
    second.reviews![0]!.exchange!.push({ ...response, id: 'closed', outcome: 'resolved' });
    expect(summary()?.step).toBe(first);
  });
});

describe('research inbox', () => {
  it('counts the revision once while leaving the selected reviewer a task even after reading it', () => {
    const root = { ...step('approach', 'missing', 'counterexample'), supersededBy: 'v2' };
    const first = root.reviews![0]!;
    first.mine = true;
    const revision: ProofStep = {
      ...step('approach'),
      id: 'v2',
      originalId: root.id,
      createdAt: '2026-12-17',
      respondsTo: { stepId: root.id, objections: [{ authorId: first.author.id, after: reviewCursor(first) }] },
    };
    const entries = [root, revision];
    const reading = new Map([[root.id, new Set(proofStamps(root))]]);
    const inbox = () => proofInboxRoutes('goldbach', entries, reading)[0]!;
    const history = proofHistory(entries, [{ entries }]);
    expect(history.groups.revisions).toHaveLength(1);
    expect(inbox()).toMatchObject({ unread: 1, objections: [{ kind: 'revision', reviewerId: first.author.id }] });
    reading.set(root.id, new Set(entries.flatMap(proofStamps)));
    expect(inbox().unread).toBe(0);
    expect(inbox().objections).toHaveLength(1);
    first.mine = false;
    root.reviews![1]!.mine = true;
    expect(inbox().objections).toEqual([]);
    first.mine = true;
    revision.reviews = [{ ...first, verdict: 'resolved', rechecked: true, createdAt: '2026-12-18' }];
    expect(inbox()).toMatchObject({ unread: 1, objections: [], latest: { kind: 'resolved' } });
    expect(reviewStatus(root)).toBe('disputed');
    expect(reviewStatus(revision)).toBe('pending');
    expect(proofPriorities([{ entries }], proofDependencies(entries), new Map()).items).toHaveLength(0);
  });

  it('tracks each signer turn once and keeps resolution distinct from mathematical support', () => {
    const root = { ...step('approach', 'missing'), mine: true, id: `s${'1'.repeat(16)}` };
    const review = root.reviews![0]!;
    review.author.id = 'b'.repeat(24);
    expect(reviewCursor(review)).toBe(review.createdAt);
    const entries = [root];
    const history = () => proofHistory(entries, [{ entries }]);
    const reading = trackRoute(new Map(), root.id, history().events, true);
    const response = {
      id: 'e1',
      outcome: 'response' as const,
      author: root.author,
      body: 'Fixed',
      createdAt: '2026-12-17',
    };
    review.exchange = [response];
    expect(reviewStatus(root)).toBe('disputed');
    expect(proofInboxRoutes('goldbach', entries, reading)[0]).toMatchObject({ unread: 1, objections: [] });
    const read = markEntries(reading, history().events);
    review.exchange.push({
      ...response,
      id: 'e2',
      author: review.author,
      outcome: 'resolved',
      createdAt: '2026-12-18',
    });
    expect(reviewStatus(root)).toBe('pending');
    expect(proofPriorities([{ entries }], proofDependencies(entries), new Map()).items).toHaveLength(0);
    expect(history().groups.discussion.map(event => event.key)).toEqual(['e2', 'e1', `${root.id}:${review.author.id}`]);
    expect(routeUpdates(read, history().events).unread.size).toBe(1);
    const stamps = proofStamps(root);
    expect(stamps).toHaveLength(4);
    expect(new Set(stamps)).toEqual(markEntries(read, history().events).get(root.id));
    const update = proofInboxRoutes('goldbach', entries, read)[0]!.latestUnread!;
    expect(update).toMatchObject({ kind: 'resolved', reviewerId: review.author.id });
    const link = reviewLink('', 'all', root.id, update.reviewerId);
    expect(reviewRoute(link.slice(1))).toEqual({ filter: 'all', id: root.id, reviewerId: review.author.id });
    expect(reviewRoute(`reviews-by-${review.author.id}`)).toBeUndefined();
  });

  it('agrees with timeline counts through a withdrawn root, nested replies, review edits and revisions', () => {
    const root = { ...step('approach'), body: '' };
    const child = { ...step('lemma', 'missing'), parentId: root.id, supersededBy: 'new', mine: true };
    const revised = { ...step('lemma', 'counterexample'), originalId: child.id, id: 'new', mine: true };
    const reply = { ...step('gap'), parentId: revised.id, createdAt: '2026-12-17' };
    const entries = [root, child, revised, reply];
    const history = proofHistory(entries, [{ entries }]);
    const read = trackRoute(new Map(), root.id, history.events, true);
    revised.reviews![0]!.createdAt = '2026-12-18';
    const [route] = proofInboxRoutes('goldbach', entries, read);
    expect(route?.unread).toBe(routeUpdates(read, history.events).unread.size);
    expect(route).toMatchObject({ number: 1, unread: 1, objections: [{ stepId: 'new', number: 3 }] });
    expect(route?.title).toBeUndefined();
  });

  it('sorts each filter by its relevant activity without dropping read objections or grouping by route ID alone', () => {
    const root = { ...step('approach', 'missing'), mine: true };
    const later = { ...step('gap'), parentId: root.id, createdAt: '2026-12-19' };
    const first = proofInboxRoutes(
      'goldbach',
      [root, later],
      new Map([[root.id, new Set([`${later.id}@${later.createdAt}`])]]),
    );
    const second = proofInboxRoutes(
      'twin-primes',
      [{ ...root, createdAt: '2026-12-17', mine: false }],
      new Map([[root.id, new Set<string>()]]),
    );
    const routes = [...second, ...first];
    expect(inboxGroups(routes, 'all').map(([id]) => id)).toEqual(['goldbach', 'twin-primes']);
    expect(inboxGroups(routes, 'unread').map(([id]) => id)).toEqual(['twin-primes', 'goldbach']);
    expect(inboxGroups(routes, 'reviews').map(([id]) => id)).toEqual(['goldbach']);
  });

  it('uses a single account request and excludes missing catalog entries', async () => {
    const calls: string[] = [];
    const result = await loadInbox(
      async <Result>(path: string) => {
        calls.push(path);
        return [{ problemId: 'retired' }] as Result;
      },
      new Set(['goldbach']),
      true,
      '',
    );
    expect(calls).toEqual(['/api/community/research/inbox']);
    expect(result).toEqual({ routes: [], failed: false });
  });
});

describe('research timeline', () => {
  it('orders signed events by publication time and keeps a challenge attached to the cited version', () => {
    const initial = { ...step('approach', 'missing'), supersededBy: 'third' };
    initial.reviews![0]!.createdAt = '2026-12-17';
    const second = {
      ...step('approach'),
      id: 'second',
      originalId: initial.id,
      supersededBy: 'third',
      createdAt: '2026-12-18',
    };
    const third = { ...step('approach'), id: 'third', originalId: initial.id, createdAt: '2026-12-19' };
    const result = { ...step('lemma'), checkId: 'closed', parentId: third.id, createdAt: '2026-12-20' };
    const entries = [initial, second, third, result];
    const history = proofHistory(entries, [{ entries }], third.id);
    expect(history.groups.all.map(event => event.step.id)).toEqual([
      'lemma',
      'third',
      'second',
      'approach',
      'approach',
    ]);
    expect(history.groups.discussion[0]?.step).toBe(initial);
    expect(history.groups.revisions.map(event => event.previous?.id)).toEqual(['second', 'approach']);
    expect(history.groups.checks.map(event => event.step)).toEqual([result]);
  });

  it('keeps surviving replies under a withdrawn root and never substitutes other routes for an unavailable one', () => {
    const root = { ...step('approach', 'missing'), body: '' };
    const gap = { ...step('gap'), parentId: root.id };
    const reply = { ...step('step'), parentId: gap.id };
    const other = { ...step('approach'), id: 'other' };
    const branches = [{ entries: [root, gap, reply] }, { entries: [other] }];
    const steps = [root, gap, reply, other];
    const history = proofHistory(steps, branches, gap.id, true);
    expect(history.selected).toBe(root);
    expect(history.groups.all.map(event => event.step)).toEqual([gap, reply]);
    expect(proofHistory(steps, branches, 'missing').groups.all).toEqual([]);
  });

  it('round-trips a filtered route with its reading direction and rejects ambiguous links', () => {
    const id = 's0123456789abcdef';
    const timeline = { category: 'checks', oldest: true } as const;
    expect(reviewRoute(timelineLink('#research-open-goldbach', timeline, id).split('@')[1])).toEqual({
      filter: 'all',
      timeline,
      id,
    });
    expect(reviewRoute('timeline-oldest-checks')).toBeUndefined();
    expect(reviewRoute('timeline-s123')).toBeUndefined();
  });
});

describe('following a research approach', () => {
  it('starts with the entire selected approach read, then tracks changes across versions and nested replies', () => {
    const root = step('approach', 'missing');
    const gap = { ...step('gap'), parentId: root.id };
    const other = { ...step('approach'), id: 'other' };
    const branches = [{ entries: [root, gap] }, { entries: [other] }];
    const history = proofHistory([root, gap, other], branches, gap.id);
    const reading = trackRoute(new Map(), history.selected!.id, history.events, true);
    expect(routeUpdates(reading, history.events).unread.size).toBe(0);
    const edited = { ...root, reviews: [{ ...root.reviews![0]!, createdAt: '2026-12-17' }] };
    const revised = { ...step('approach'), id: 'v2', originalId: root.id };
    const argument = { ...step('step'), parentId: gap.id, checkId: 'closed' };
    const entries = [edited, gap, revised, argument];
    const latest = proofHistory([...entries, other], [{ entries }, { entries: [other] }], other.id);
    const updates = routeUpdates(reading, latest.events);
    expect(updates.counts).toEqual(new Map([[root.id, 3]]));
    expect([...updates.unread].map(event => event.key).sort()).toEqual(['approach:0', 'step', 'v2']);
    expect(routeUpdates(reading, latest.groups.all).unread.size).toBe(0);
    expect(routeUpdates(reading, []).counts.size).toBe(0);
  });

  it('marks only the displayed page of a category and preserves unread work on other approaches', () => {
    const first = step('approach');
    const second = { ...first, id: 'second' };
    const gaps = Array.from({ length: 17 }, (_, index) => ({ ...step('gap'), id: `gap${index}` }));
    const left = [first, ...gaps, { ...step('step'), checkId: 'closed' }];
    const right = [second, step('lemma')];
    const history = proofHistory([...left, ...right], [{ entries: left }, { entries: right }], first.id);
    const reading = trackRoute(trackRoute(new Map(), first.id, [], true), second.id, [], true);
    const marked = markEntries(reading, history.groups.discussion.slice(0, 15));
    expect(routeUpdates(marked, history.events).counts).toEqual(
      new Map([
        [first.id, 4],
        [second.id, 2],
      ]),
    );
    const remaining = trackRoute(marked, first.id, history.events, false);
    expect(routeUpdates(remaining, history.events).counts).toEqual(new Map([[second.id, 2]]));
    expect(routeUpdates(reading, history.events).unread.size).toBe(21);
  });

  it('isolates accounts and problems and ignores malformed browser records', () => {
    const keys = [
      trackingKey('goldbach', true, 'alice'),
      trackingKey('goldbach', true, 'bob'),
      trackingKey('goldbach', false, 'alice'),
      trackingKey('riemann', true, 'alice'),
    ];
    expect(new Set(keys).size).toBe(4);
    expect(trackingKey('goldbach', true)).toBe('');
    expect(parseReading('broken').size).toBe(0);
    expect(parseReading('{"root":["event@time"],"bad":[false]}')).toEqual(new Map([['root', new Set(['event@time'])]]));
  });

  it('imports only local routes missing from the account and keeps new replies unread', () => {
    const root = step('approach');
    const other = { ...root, id: 'other' };
    const gap = step('gap');
    const history = proofHistory([root, gap, other], [{ entries: [root, gap] }, { entries: [other] }], other.id);
    const local = parseReading('{"approach":["approach@2026-12-16","obsolete"],"other":[],"gone":[]}');
    const account = parseReading('{"other":[]}');
    expect(pendingImport(local, account, history.events)).toEqual({ ids: [root.id], seen: ['approach@2026-12-16'] });
  });

  it('keeps unread filters through navigation and reloads', () => {
    const id = 's0123456789abcdef';
    const timeline = { category: 'discussion', oldest: true, unread: true } as const;
    const link = timelineLink('#research-open-goldbach', timeline, id);
    expect(reviewRoute(link.split('@')[1])).toEqual({ filter: 'all', timeline, id });
    expect(reviewRoute('timeline-checks-unread')).toBeUndefined();
  });
});

describe('public proof review map', () => {
  it('keeps open checks reachable after an objection is withdrawn or a gap receives an argument', () => {
    const root = step('approach', 'sound');
    const check = {
      id: 'check',
      author: root.author,
      createdAt: root.createdAt,
      body: 'Check the endpoint.',
      participants: [],
      canClaim: true,
      canClose: false,
      claimed: false,
    };
    const gap = { ...step('gap'), parentId: root.id, check };
    const result = { ...step('lemma'), parentId: gap.id, checkId: check.id };
    const entries = [{ ...root, check: { ...check, id: 'other' } }, gap, result];
    const gaps = new Map([[gap.id, { step: gap, replies: [result] }]]);
    const priorities = proofPriorities([{ entries }], proofDependencies(entries), gaps);
    expect(priorities.items.map(item => item.step.id)).toEqual([root.id, gap.id]);
    expect(priorities.unanswered).toBe(0);
  });

  it('groups challenges with their open gaps, ranks by reach and counts overlapping uses only once', () => {
    const first = step('approach', 'missing');
    const second = step('lemma', 'sound', 'counterexample');
    const question = { ...step('gap'), parentId: second.id };
    const answered = { ...step('gap'), id: 'answered', parentId: first.id };
    const next = { ...step('step'), dependsOn: [second.id] };
    const last = { ...step('approach'), id: 'last', dependsOn: [first.id, second.id, next.id] };
    const graph = proofDependencies([first, second, question, answered, next, last]);
    const result = proofPriorities(
      [{ entries: [first, second, question, answered, next] }, { entries: [last] }],
      graph,
      new Map([
        [question.id, { step: question, replies: [] }],
        [answered.id, { step: answered, replies: [next] }],
      ]),
    );
    expect(result.items.map(item => item.step.id)).toEqual([second.id, first.id]);
    expect(result.items[0]?.open).toEqual([question]);
    expect(result.items[0]?.objections.map(item => item.verdict)).toEqual(['counterexample']);
    expect(result.items[0]?.routes).toBe(2);
    expect(result.downstream).toBe(2);
    expect(result.unanswered).toBe(1);
  });

  it('preserves gaps on an old edition and flags its citations without blaming the revision', () => {
    const old = { ...step('approach', 'missing'), supersededBy: 'latest' };
    const question = { ...step('gap'), parentId: old.id };
    const cited = { ...step('step'), dependsOn: [old.id] };
    const latest = { ...step('approach'), originalId: old.id, id: 'latest' };
    const entries = [old, question, cited, latest];
    const result = proofPriorities(
      [{ entries }],
      proofDependencies(entries),
      new Map([[question.id, { step: question, replies: [] }]]),
    );
    expect(result.items.map(item => item.step.id)).toEqual([question.id, cited.id]);
    expect(result.items[1]?.stale).toEqual([old.id]);
    expect(result.downstream).toBe(0);
    expect(proofPriorities([{ entries: [latest] }], proofDependencies([latest]), new Map()).items).toEqual([]);
  });

  it('keeps a replied gap open until its author confirms and restores it on reopening', () => {
    const root = step('approach');
    const gap: ProofStep = { ...step('gap'), parentId: root.id, mine: true };
    const first = { ...step('lemma'), parentId: gap.id };
    const second = { ...step('step'), parentId: gap.id, body: 'A second reply.' };
    const entries = [root, gap, first, second];
    const branches = [{ entries }];
    const reading = new Map([[root.id, new Set(entries.flatMap(proofStamps))]]);
    const inbox = () => proofInboxRoutes('goldbach', entries, reading)[0]!;
    const activity = () => proofActivity(entries, paperIndex([]));
    const obstacles = () => routeObstacles(branches, proofDependencies(entries), activity().gaps).routes;
    expect(activity().responded.map(item => item.step.id)).toEqual([gap.id]);
    expect(obstacles()[0]!.issues[0]!.item.open).toEqual([gap]);
    expect(inbox()).toMatchObject({
      unread: 0,
      objections: [{ kind: 'gapFollowUp', stepId: gap.id, excerpt: second.body }],
    });
    gap.gapResolution = {
      id: 'g0123456789abcdef',
      author: gap.author,
      replyId: first.id,
      createdAt: '2026-12-17',
      body: 'The threshold is explicit.',
    };
    expect(activity().confirmed[0]!.replies).toEqual([first, second]);
    expect(activity().responded).toEqual([]);
    expect(obstacles()).toEqual([]);
    expect(proofAtlas(entries, branches, activity().gaps).nodes.get(gap.id)?.status).toBe('confirmed');
    expect(inbox()).toMatchObject({
      unread: 1,
      objections: [],
      latestUnread: { kind: 'gapResolution', stepId: gap.id },
    });
    const history = proofHistory(entries, branches);
    expect(history.groups.discussion[0]?.key).toBe(gap.gapResolution.id);
    expect(routeUpdates(markEntries(reading, history.groups.discussion), history.events).unread.size).toBe(0);
    expect(reviewStatus(first)).toBe('pending');
    delete gap.gapResolution;
    expect(inbox().unread).toBe(0);
    expect(obstacles()).toHaveLength(1);
    first.body = '';
    second.body = '';
    expect(activity().pending.map(item => item.step.id)).toEqual([gap.id]);
    expect(inbox().objections).toEqual([]);
  });

  it('keeps cited historical premises and distinguishes unconfirmed replies from uses', () => {
    const old = { ...step('approach', 'missing'), supersededBy: 'new' };
    const latest = { ...step('approach'), id: 'new', originalId: old.id };
    const claim = { ...step('approach', 'missing'), id: 'other', dependsOn: [old.id] };
    const gap = { ...step('gap'), parentId: old.id };
    const reply = { ...step('step'), parentId: gap.id };
    const open = { ...step('gap'), id: 'open', parentId: claim.id };
    const atlas = proofAtlas(
      [old, claim, gap, reply, latest, open],
      [{ entries: [old, gap, reply, latest] }, { entries: [claim, open] }],
      new Map([
        [gap.id, { step: gap, replies: [reply] }],
        [open.id, { step: open, replies: [] }],
      ]),
    );
    expect(atlas.edges).toHaveLength(1);
    expect(atlas.targets.bridges.map(node => node.step.id)).toEqual([old.id]);
    expect(atlas.nodes.get(old.id)?.status).toBe('historical');
    expect(atlas.targets.disputed.map(node => node.step.id)).toEqual([claim.id]);
    expect(atlas.targets.gaps.map(node => node.step.id).sort()).toEqual([gap.id, open.id].sort());
    expect(atlas.nodes.get(gap.id)?.status).toBe('answered');
    expect(new Set(atlas.targets.all.map(node => `${node.left}:${node.top}`)).size).toBe(6);
  });

  it('preserves the atlas selection and rejects unknown filters', () => {
    const id = 's0123456789abcdef';
    for (const focus of ['all', 'bridges', 'disputed', 'gaps', 'bottlenecks'] as const) {
      const hash = atlasLink('#research-open-goldbach', focus, id);
      expect(reviewRoute(hash.split('@')[1])).toEqual({ filter: 'all', atlas: focus, id });
    }
    expect(reviewRoute('atlas-verified')).toBeUndefined();
    expect(reviewRoute('atlas-gaps-s1234')).toBeUndefined();
  });

  it('traces cross-route uses once without turning discussion replies into logical dependencies', () => {
    const source = step('lemma', 'missing');
    const reply = { ...step('step'), parentId: source.id };
    const left = { ...step('step'), id: 'left', dependsOn: [source.id] };
    const right = { ...step('approach'), id: 'right', dependsOn: [source.id] };
    const result = { ...step('step', 'sound'), id: 'result', dependsOn: [left.id, right.id] };
    const graph = proofDependencies([source, reply, left, right, result]);
    expect(graph.affected).toEqual(new Set(['left', 'right', 'result']));
    expect(graph.downstream([source.id])).toEqual([
      { step: left, depth: 1 },
      { step: right, depth: 1 },
      { step: result, depth: 2 },
    ]);
    expect(proofDependencies([{ ...source, reviews: [] }, reply, left, right, result]).affected.size).toBe(0);
  });

  it('keeps old citations pinned and flags revoked premises without transferring them to the new version', () => {
    const old = { ...step('lemma'), supersededBy: 'new' };
    const citing = { ...step('step'), dependsOn: [old.id] };
    const latest = { ...step('lemma'), id: 'new', originalId: old.id };
    const graph = proofDependencies([old, citing, latest]);
    expect(graph.affected.has(citing.id)).toBe(true);
    expect(graph.downstream([latest.id])).toEqual([]);
    expect(graph.downstream([old.id])).toEqual([{ step: citing, depth: 1 }]);
    expect(proofDependencies([{ ...old, body: '' }, citing, latest]).affected.has(citing.id)).toBe(true);
  });

  it('counts steps rather than votes and never lets support hide an objection', () => {
    const root = step('approach', 'sound', 'missing', 'sound');
    const lemma = step('lemma', 'sound', 'sound');
    const example = step('counterexample', 'counterexample');
    const map = reviewOverview([{ entries: [root, step('gap'), lemma, step('reference'), example, step('step')] }]);
    expect(map.counts).toEqual({ all: 4, disputed: 2, supported: 1, pending: 1 });
    expect(map.routes[0]!.nodes.map(node => node.status)).toEqual(['disputed', 'supported', 'disputed', 'pending']);
  });

  it('retains a surviving argument under a withdrawn root and omits empty routes', () => {
    const root = { ...step('approach', 'missing'), body: '' };
    const child = { ...step('step'), parentId: root.id };
    const map = reviewOverview([{ entries: [root, child] }, { entries: [step('reference'), step('gap')] }]);
    expect(map.counts).toEqual({ all: 1, disputed: 0, supported: 0, pending: 1 });
    expect(map.routes).toEqual([{ root, nodes: [{ step: child, status: 'pending' }] }]);
  });

  it('preserves the selection and filter in links and rejects malformed selectors', () => {
    const id = 's0123456789abcdef';
    for (const filter of reviewFilters) {
      const selector = reviewLink('#research-open-goldbach', filter, id).split('@')[1];
      expect(reviewRoute(selector)).toEqual({ filter, id });
    }
    expect(reviewRoute('reviews-solved')).toBeUndefined();
    expect(reviewRoute('reviews-pending-s123')).toBeUndefined();
  });

  it('counts a revised argument once and does not transfer prior challenges to the latest version', () => {
    const first = { ...step('approach', 'missing'), supersededBy: 'new' };
    const latest = { ...step('approach'), id: 'new', originalId: first.id };
    const map = reviewOverview([{ entries: [first, latest] }]);
    expect(map.counts).toEqual({ all: 1, pending: 1, supported: 0, disputed: 0 });
    expect(map.routes[0]?.nodes[0]?.step.id).toBe('new');
  });
});

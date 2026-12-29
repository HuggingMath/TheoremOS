import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { handleCommunityRequest, WebCommunity } from '../apps/web/community';
import { checkMatrix } from '../apps/web/client/checkMatrix';
import {
  comparedLemma,
  comparisonHash,
  forLemma,
  questionTrail,
  reviewContext,
  timelineRoute,
} from '../apps/web/client/questionTrail';
import { deskFilter, nextCollaboration } from '../apps/web/client/collaborationFeed';
import { branchResponses, reviewBranchSource } from '../apps/web/client/gapChecks';
import { paperIndex, proofActivity } from '../apps/web/client/paperDiscussions';
import { proofDependencies } from '../apps/web/client/proofGraph';
import { questionTree } from '../apps/web/client/questionTree';
import { researchStandings } from '../apps/web/client/researchStandings';
import { impactNetwork } from '../apps/web/client/lemmaImpact';
import { WebStorage } from '../apps/web/storage';

function example() {
  const storage = new WebStorage(fs.mkdtempSync(path.join(os.tmpdir(), 'research-offer-')));
  const community = new WebCommunity(storage);
  const host = { key: '1'.repeat(64), account: true };
  const guest = { key: '2'.repeat(64), account: true };
  const other = { key: '3'.repeat(64), account: true };
  community.setProfile(host, { handle: 'Alice' });
  community.setProfile(guest, { handle: 'Bruno' });
  community.setProfile(other, { handle: 'Chen' });
  const target = community.changeProof(host, 'goldbach', {
    action: 'approach',
    title: 'Integral estimates',
    body: 'Bound the error term.',
  }).steps[0]!;
  const evidence = community.changeProof(guest, 'goldbach', {
    action: 'reply',
    parentId: target.id,
    kind: 'lemma',
    body: 'A uniform estimate.',
  }).steps[1]!;
  const offer = {
    problemId: 'goldbach',
    stepId: target.id,
    evidenceId: evidence.id,
    recipientId: evidence.author.id,
    message: 'Could we compare the estimates?',
  };
  const request = { name: 'Estimates', research: true, offer };
  const { id } = community.createGroup(host, request);
  return { community, storage, host, guest, other, request, id };
}

describe('research collaboration invitations', () => {
  it('keeps the invitation private and requires matching consent before opening shared notes', () => {
    const { community, storage, host, guest, other, id } = example();
    expect(community.studyGroups(other).groups).toEqual([]);
    expect(community.studyGroups(guest).groups[0]?.offer).toMatchObject({
      status: 'pending',
      number: 1,
      recipient: 'Bruno',
    });
    expect(() => community.studyGroup(guest, id)).toThrow();
    expect(() => community.changeGroup(host, id, { action: 'respond', accept: true })).toThrow();
    const terms = 'Only the uniform bound.';
    community.changeGroup(guest, id, { action: 'proposeTerms', terms });
    const restored = new WebCommunity(storage);
    expect(restored.studyGroups(host).groups[0]?.offer?.terms).toBe(terms);
    expect(() => restored.changeGroup(host, id, { action: 'acceptTerms', terms: 'Something else' })).toThrow();
    expect(() => restored.changeGroup(guest, id, { action: 'respond', accept: true })).toThrow();
    restored.changeGroup(host, id, { action: 'acceptTerms', terms });
    const result = restored.changeGroup(guest, id, {
      action: 'question',
      title: 'Uniformity',
      body: 'Compare constants.',
    });
    expect(restored.studyGroup(host, id, 'questionId' in result ? result.questionId : undefined).question?.body).toBe(
      'Compare constants.',
    );
    expect(() => restored.studyGroup(other, id)).toThrow();
    expect(() => restored.changeGroup(host, id, { action: 'invite', handle: 'Chen' })).toThrow();
  });
  it('rejects duplicates, mismatched evidence and outdated checks, and respects cancellation', () => {
    const { community, host, guest, other, id, request } = example();
    expect(() => community.createGroup(host, request)).toThrow();
    expect(() =>
      community.createGroup(other, { ...request, offer: { ...request.offer, evidenceId: request.offer.stepId } }),
    ).toThrow();
    expect(() =>
      community.createGroup(other, { ...request, offer: { ...request.offer, checkId: 'c' + 'a'.repeat(16) } }),
    ).toThrow();
    community.changeGroup(host, id, { action: 'respond', accept: false });
    expect(community.studyGroups(guest).groups).toEqual([]);
    expect(() => community.changeGroup(guest, id, { action: 'respond', accept: true })).toThrow();
  });
  it('keeps withdrawn contributions closed to new agreements', () => {
    const { community, host, guest, id, request } = example();
    community.changeProof(host, 'goldbach', { action: 'withdraw', id: request.offer.stepId });
    expect(() => community.changeGroup(guest, id, { action: 'respond', accept: true })).toThrow();
    community.changeGroup(guest, id, { action: 'respond', accept: false });
    expect(community.studyGroups(guest).groups).toEqual([]);
  });
  it('supports direct acceptance or decline and leaves ordinary group membership unchanged', () => {
    const { community, host, guest, other, id, request } = example();
    community.changeGroup(guest, id, { action: 'respond', accept: false });
    expect(community.studyGroups(host).groups[0]?.offer?.status).toBe('declined');
    expect(() => community.createGroup(host, request)).toThrow();
    const second = example();
    second.community.changeGroup(second.guest, second.id, { action: 'respond', accept: true });
    expect(second.community.studyGroup(second.host, second.id).members).toHaveLength(2);
    const ordinary = community.createGroup(host, { name: 'Seminar', research: true });
    community.changeGroup(host, ordinary.id, { action: 'invite', handle: 'Chen' });
    community.changeGroup(other, ordinary.id, { action: 'respond', accept: true });
    expect(community.studyGroup(other, ordinary.id).members).toHaveLength(2);
  });
});

function collaboration() {
  const fixture = example();
  const { community, host, guest, id } = fixture;
  community.changeGroup(guest, id, { action: 'respond', accept: true });
  const result = community.changeGroup(host, id, { action: 'question', title: 'Private title', body: 'Private notes' });
  if (!('questionId' in result)) throw Error('Expected a research question');
  const questionId = result.questionId;
  const write = (actor: typeof host, generation: number, change: Record<string, unknown>) =>
    community.changeGroup(actor, id, { action: 'manuscript', questionId, generation, change });
  const draft = () => community.studyGroup(guest, id, questionId).question?.manuscript;
  return { ...fixture, write, questionId, draft };
}

describe('cross-problem lemma citations', () => {
  function bridge() {
    const { community, guest, other, request } = example();
    const destination = 'falconer-plane';
    const source = community.publicProof('goldbach').steps[1]!;
    const lemmaUse = {
      problemId: 'goldbach',
      stepId: source.id,
      conditions: [
        { assumption: 'Bounded mass', basis: 'Probability measure', checked: true },
        { assumption: 'Uniform exponent', basis: 'Missing at the endpoint', checked: false },
      ],
    };
    const publish = (value: unknown) =>
      community
        .changeProof(other, destination, {
          action: 'approach',
          title: 'Transfer',
          body: 'Conditional estimate',
          lemmaUse: value,
        })
        .steps.at(-1)!;
    return { community, guest, other, request, destination, source, lemmaUse, publish };
  }
  function disputedCondition() {
    const { community, guest, other, destination, lemmaUse, publish } = bridge();
    const host = { key: '1'.repeat(64), account: true };
    const original = publish(lemmaUse);
    const act = (actor: typeof host, data: Record<string, unknown>) =>
      community.changeProof(actor, destination, data).steps.at(-1)!;
    const checkId = act(other, { action: 'requestCheck', id: original.id, body: 'Check both hypotheses.' }).check!.id;
    const opinions = [
      { verdict: 'supports', reason: 'Mass one' },
      { verdict: 'objects', reason: 'The constant depends on the scale.' },
    ];
    act(guest, { action: 'claimCheck', id: original.id, checkId });
    const finding = act(guest, {
      action: 'reply',
      parentId: original.id,
      kind: 'step',
      checkId,
      body: 'Review',
      checkOpinions: opinions,
    });
    const create = (patch: Record<string, unknown> = {}) =>
      act(host, {
        action: 'createReviewBranch',
        id: original.id,
        checkId,
        condition: 1,
        direction: 'proof',
        findingId: finding.id,
        title: 'Uniform constants',
        body: 'Can the estimate be uniform?',
        ...patch,
      });
    const read = () => {
      const steps = community.publicProof(destination).steps;
      const graph = proofDependencies(steps);
      const activity = proofActivity(steps, paperIndex([]));
      const tree = questionTree([{ entries: steps }], graph, activity, 'all');
      const branches = activity.reviewBranches.get(original.id) ?? [];
      return { tree, branches, byId: graph.byId };
    };
    return { act, host, guest, other, original, finding, checkId, create, read, opinions };
  }
  it('only branches from a live objection or missing proof, once per direction and condition', () => {
    const { create, act, host, original, finding, checkId, read } = disputedCondition();
    for (const patch of [
      { condition: 0 },
      { condition: 2 },
      { condition: -1 },
      { condition: 1.5 },
      { findingId: original.id },
      { direction: 'other' },
      { extra: true },
    ])
      expect(() => create(patch)).toThrow();
    const proof = create();
    expect(proof).toMatchObject({
      parentId: original.id,
      kind: 'gap',
      reviewBranch: { checkId, condition: 1, direction: 'proof', findingId: finding.id },
    });
    expect(proof.subproblem).toBeUndefined();
    expect(() => create()).toThrow();
    create({ direction: 'counterexample' });
    create({ direction: 'weaken' });
    const { tree, branches, byId } = read();
    expect(branches).toHaveLength(3);
    expect(tree.counts).toEqual({ all: 3, disputed: 3, unanswered: 3 });
    expect(reviewBranchSource(proof, byId)).toMatchObject({
      state: 'current',
      condition: 'Uniform exponent',
      author: finding.author,
    });
    act(host, { action: 'withdraw', id: proof.id });
    expect(read().byId.get(proof.id)?.reviewBranch).toBeUndefined();
    expect(read().branches).toHaveLength(2);
    expect(create().id).not.toBe(proof.id);
  });
  it('keeps the question but detaches superseded findings, withdrawn reviews and expired rounds', () => {
    const { create, act, guest, other, original, finding, checkId, read, opinions } = disputedCondition();
    const question = create();
    const revised = act(guest, {
      action: 'revise',
      id: finding.id,
      body: 'Not resolved',
      summary: 'Needs endpoint proof',
      checkOpinions: [opinions[0], { verdict: 'open', reason: 'Endpoint is missing' }],
    });
    expect(() => create({ direction: 'weaken' })).toThrow();
    expect(read().tree.index.get(question.id)?.stale).toBe(true);
    const weaker = create({ direction: 'weaken', findingId: revised.id });
    act(guest, { action: 'withdraw', id: revised.id });
    expect(reviewBranchSource(weaker, read().byId)?.state).toBe('stale');
    expect(() => create({ direction: 'counterexample', findingId: revised.id })).toThrow();
    act(other, { action: 'closeCheck', id: original.id, checkId });
    act(other, { action: 'requestCheck', id: original.id, body: 'New round' });
    expect(() => create({ direction: 'counterexample' })).toThrow();
    expect(read().tree.counts).toEqual({ all: 2, disputed: 0, unanswered: 2 });
    expect(read().byId.get(question.id)?.title).toBe(question.title);
  });
  it('links only current direct replies and clears the questioner confirmation on revision', () => {
    const { create, act, host, guest, other, read } = disputedCondition();
    const question = create();
    const status = () => branchResponses(read().branches[0]!);
    act(guest, { action: 'reply', kind: 'gap', parentId: question.id, body: 'A related gap' });
    expect(status().count).toBe(0);
    expect(read().tree.counts.unanswered).toBe(1);
    const answer = act(guest, { action: 'reply', kind: 'step', parentId: question.id, body: 'A uniform estimate.' });
    act(other, { action: 'reply', kind: 'step', parentId: answer.id, body: 'A nested comment.' });
    const resolve = { action: 'resolveGap', id: question.id, replyId: answer.id, body: 'Covers the bounded case.' };
    expect(() => act(other, resolve)).toThrow();
    act(host, resolve);
    expect(status().confirmed?.id).toBe(answer.id);
    const later = act(other, { action: 'reply', kind: 'reference', parentId: question.id, body: 'Related estimate' });
    expect(status()).toMatchObject({ count: 2, confirmed: { id: answer.id }, latest: { id: later.id } });
    const revision = act(guest, {
      action: 'revise',
      id: answer.id,
      summary: 'Fix constant',
      body: 'A different bound.',
    });
    expect(status().confirmed).toBeUndefined();
    expect(status().latest?.id).toBe(revision.id);
    act(guest, { action: 'withdraw', id: revision.id });
    act(guest, { action: 'withdraw', id: answer.id });
    expect(status().count).toBe(1);
  });
  function branchRevision() {
    const context = disputedCondition();
    const { act, other, guest, host, original, create } = context;
    const proof = create();
    const weaker = create({ direction: 'weaken', title: 'Alternative estimate' });
    const reply = act(guest, {
      action: 'reply',
      kind: 'lemma',
      parentId: proof.id,
      body: 'Uniform bound at fixed exponent.',
    });
    const suggestion = act(host, {
      action: 'reply',
      kind: 'step',
      parentId: weaker.id,
      body: 'Restrict to a subsequence.',
    });
    act(host, { action: 'resolveGap', id: proof.id, replyId: reply.id, body: 'Covers the regular case.' });
    const revise = (branchCitations: string[], id = original.id, actor = other) =>
      act(actor, {
        action: 'revise',
        id,
        branchCitations,
        body: 'A new argument for ' + id,
        summary: 'Apply the uniform estimate.',
      });
    return { ...context, proof, weaker, reply, suggestion, revise };
  }
  it('credits distinct branch replies across successive editions without adding proof premises or changing confirmation', () => {
    const { reply, proof, suggestion, revise, read, original } = branchRevision();
    const second = revise([suggestion.id, reply.id]);
    expect(second.branchCitations).toEqual([suggestion.id, reply.id]);
    expect(second.dependsOn).toBeUndefined();
    const third = revise([reply.id], second.id);
    const { byId } = read();
    expect(byId.get(third.id)?.previousId).toBe(second.id);
    expect(byId.get(second.id)?.branchCitations).toEqual([suggestion.id, reply.id]);
    expect(byId.get(original.id)?.branchCitations).toBeUndefined();
    expect(byId.get(proof.id)?.gapResolution?.replyId).toBe(reply.id);
    expect(byId.get(reply.id)?.author.name).toBe('Bruno');
  });
  it('rejects unrelated, nested, duplicate and forged branch citations and non-author revisions', () => {
    const { act, guest, other, reply, original, proof, finding, revise } = branchRevision();
    const nested = act(guest, { action: 'reply', kind: 'step', parentId: reply.id, body: 'Nested discussion' });
    const unrelated = act(other, { action: 'approach', title: 'Other approach', body: 'Other argument.' });
    const gap = act(guest, { action: 'reply', kind: 'gap', parentId: proof.id, body: 'Another question' });
    for (const ids of [
      [reply.id, reply.id],
      [nested.id],
      [proof.id],
      [original.id],
      [finding.id],
      [gap.id],
      ['s0000000000000000'],
      [],
      Array(13).fill(reply.id),
    ])
      expect(() => revise(ids)).toThrow();
    expect(() => revise([reply.id], unrelated.id)).toThrow();
    expect(() => revise([reply.id], original.id, guest)).toThrow();
    expect(() =>
      act(guest, { action: 'reply', kind: 'step', parentId: proof.id, body: 'Attempt', branchCitations: [reply.id] }),
    ).toThrow();
  });
  it('pins the cited edition and requires fresh selection after a response changes', () => {
    const { act, guest, other, host, reply, proof, suggestion, weaker, revise, read } = branchRevision();
    const second = revise([reply.id]);
    const update = act(guest, {
      action: 'revise',
      id: reply.id,
      body: 'Updated bound.',
      summary: 'Different constant.',
    });
    expect(() => revise([reply.id], second.id)).toThrow();
    const third = revise([update.id], second.id);
    expect(read().byId.get(second.id)?.branchCitations).toEqual([reply.id]);
    expect(read().byId.get(proof.id)?.gapResolution).toBeUndefined();
    act(host, { action: 'withdraw', id: weaker.id });
    expect(() => revise([suggestion.id], third.id)).toThrow();
    act(guest, { action: 'withdraw', id: update.id });
    expect(() => revise([update.id], third.id)).toThrow();
    expect(read().byId.get(third.id)?.branchCitations).toEqual([update.id]);
    expect(read().byId.get(update.id)?.author.name).toBe('');
    act(other, { action: 'withdraw', id: third.id });
    expect(read().byId.get(third.id)?.branchCitations).toBeUndefined();
  });
  it('prevents creating new branches from an obsolete argument', () => {
    const { act, other, create, original, read } = disputedCondition();
    const existing = create();
    act(other, { action: 'revise', id: original.id, body: 'Changed assumptions.', summary: 'New scope' });
    expect(() => create({ direction: 'counterexample' })).toThrow();
    expect(reviewBranchSource(existing, read().byId)?.state).toBe('stale');
  });
  it('compares signed opinions per condition, using only the latest live opinion per reviewer', () => {
    const { community, guest, other, destination, lemmaUse, publish } = bridge();
    const host = { key: '1'.repeat(64), account: true };
    const linked = publish(lemmaUse);
    const checkId = community.changeProof(other, destination, {
      action: 'requestCheck',
      id: linked.id,
      body: 'Verify both conditions.',
    }).steps[0]!.check!.id;
    const claim = (actor: typeof guest) =>
      community.changeProof(actor, destination, { action: 'claimCheck', id: linked.id, checkId });
    const answer = (actor: typeof guest, second: string) => {
      claim(actor);
      return community
        .changeProof(actor, destination, {
          action: 'reply',
          parentId: linked.id,
          kind: 'step',
          checkId,
          body: 'Estimate',
          checkOpinions: [
            { verdict: 'supports', reason: 'Mass one' },
            { verdict: second, reason: 'Endpoint' },
          ],
        })
        .steps.at(-1)!;
    };
    const view = () => {
      const steps = community.publicProof(destination).steps;
      return checkMatrix(steps[0]!, steps);
    };
    expect(() => claim(other)).toThrow();
    answer(guest, 'open');
    expect(view().rows.map(row => row.state)).toEqual(['single', 'open']);
    answer(guest, 'objects');
    expect(view().authors).toHaveLength(1);
    const peer = answer(host, 'supports');
    expect(view().rows.map(row => row.state)).toEqual(['agree', 'split']);
    const revision = community
      .changeProof(host, destination, {
        action: 'revise',
        id: peer.id,
        body: peer.body,
        summary: 'Endpoint remains open',
        checkOpinions: [peer.checkOpinions![0], { verdict: 'open', reason: 'Missing endpoint' }],
      })
      .steps.at(-1)!;
    expect(view().rows.map(row => row.state)).toEqual(['agree', 'concern']);
    const withdrawn = community.changeProof(host, destination, { action: 'withdraw', id: revision.id }).steps.at(-1)!;
    expect(withdrawn.checkOpinions).toBeUndefined();
    expect(view().rows.map(row => row.state)).toEqual(['agree', 'split']);
    community.changeProof(host, destination, { action: 'withdraw', id: peer.id });
    expect(view().authors).toHaveLength(1);
    community.changeProof(other, destination, { action: 'closeCheck', id: linked.id, checkId });
    community.changeProof(other, destination, { action: 'requestCheck', id: linked.id, body: 'Another round' });
    expect(view().authors).toHaveLength(0);
  });
  it('rejects invented, incomplete and expired judgements and keeps plain arguments unclassified', () => {
    const { community, guest, other, destination, lemmaUse, publish } = bridge();
    const linked = publish(lemmaUse);
    const checkId = community.changeProof(other, destination, { action: 'requestCheck', id: linked.id, body: 'Check.' })
      .steps[0]!.check!.id;
    const note = { verdict: 'supports', reason: 'Normalisation' };
    const reply = { action: 'reply', kind: 'step', parentId: linked.id, body: 'Independent argument', checkId };
    const submit = (change: object) => community.changeProof(guest, destination, { ...reply, ...change });
    expect(() => submit({ checkOpinions: [note, note] })).toThrow();
    community.changeProof(guest, destination, { action: 'claimCheck', id: linked.id, checkId });
    expect(() => submit({ checkId: undefined, checkOpinions: [note, note] })).toThrow();
    for (const invalid of [
      [note],
      [note, note, note],
      [note, { ...note, reason: ' ' }],
      [note, { ...note, verdict: 'verified' }],
      [note, { ...note, author: 'Alice' }],
    ])
      expect(() => submit({ checkOpinions: invalid })).toThrow();
    const { steps } = submit({});
    const view = checkMatrix(steps[0]!, steps);
    expect(view.results).toHaveLength(1);
    expect(view.rows.map(row => row.state)).toEqual(['empty', 'empty']);
    community.changeProof(other, destination, { action: 'closeCheck', id: linked.id, checkId });
    expect(() =>
      community.changeProof(guest, destination, {
        action: 'revise',
        id: steps.at(-1)!.id,
        body: 'Edited',
        summary: 'Edit',
        checkOpinions: [note, note],
      }),
    ).toThrow();
  });
  it('groups indirect and direct impacts per account, with independent read receipts per version', () => {
    const { community, guest, other, destination, source, lemmaUse, publish } = bridge();
    const linked = publish(lemmaUse);
    const dependent = community
      .changeProof(other, destination, {
        action: 'reply',
        kind: 'step',
        parentId: linked.id,
        dependsOn: [linked.id],
        body: 'An indirect consequence',
      })
      .steps.at(-1)!;
    expect(community.lemmaAlerts(other)).toEqual([]);
    const host = { key: '1'.repeat(64), account: true };
    community.changeProof(host, destination, {
      action: 'review',
      id: dependent.id,
      verdict: 'missing',
      body: 'Check the endpoint',
    });
    const revise = (id: string, body: string) =>
      community.changeProof(guest, 'goldbach', { action: 'revise', id, body, summary: 'Clarify' }).steps.at(-1)!;
    const edited = revise(source.id, 'Revised assumption');
    const notices = community.lemmaAlerts(other);
    expect(notices).toHaveLength(1);
    const notice = notices[0]!;
    expect(notice).toMatchObject({
      read: false,
      source: { status: 'revised', latestId: edited.id },
      targets: [
        { role: 'author', distance: 1 },
        { role: 'author', distance: 2, direct: { stepId: linked.id } },
      ],
    });
    expect(community.lemmaAlerts(guest)).toEqual([]);
    community.lemmaAlerts(other, { action: 'read', id: notice.id });
    expect(community.lemmaAlerts(other)[0]?.read).toBe(true);
    expect(community.lemmaAlerts(host)[0]).toMatchObject({
      read: false,
      targets: [{ role: 'reviewer', stepId: dependent.id }],
    });
    revise(edited.id, 'Another revision');
    expect(community.lemmaAlerts(other)[0]?.read).toBe(false);
    expect(() => community.lemmaAlerts(other, { action: 'read', id: notice.id })).toThrow();
    community.changeProof(other, destination, {
      action: 'revise',
      id: linked.id,
      body: 'Independent bound',
      lemmaUse: null,
      summary: 'New proof',
    });
    expect(community.lemmaAlerts(other)).toEqual([]);
  });
  it('redacts withdrawn material and only opens a check once on a currently affected step', async () => {
    const { community, guest, other, destination, source, lemmaUse, publish } = bridge();
    const linked = publish(lemmaUse);
    community.changeProof(guest, 'goldbach', { action: 'withdraw', id: source.id });
    const route = '/api/community/research/lemma-alerts';
    const get = await handleCommunityRequest(community, {
      actor: other,
      path: route,
      method: 'GET',
      writable: false,
      body: async () => ({}),
    });
    const notice = community.lemmaAlerts(other)[0]!;
    expect(get.body).toEqual([notice]);
    expect(notice.source.status).toBe('withdrawn');
    expect(JSON.stringify(notice)).not.toContain(source.author.name);
    expect(JSON.stringify(notice)).not.toContain(source.body);
    const input = {
      action: 'requestCheck',
      id: notice.id,
      problemId: destination,
      stepId: linked.id,
      body: 'Review the assumption.',
    };
    const action = { path: route, method: 'POST' as const, writable: true, actor: other, body: async () => input };
    await expect(handleCommunityRequest(community, { ...action, viaToken: true })).rejects.toThrow();
    await expect(handleCommunityRequest(community, { ...action, writable: false })).rejects.toThrow();
    expect(() => community.lemmaAlerts({ ...other, account: false })).toThrow();
    expect(() => community.lemmaAlerts(guest, input)).toThrow();
    expect(() => community.lemmaAlerts(other, { ...input, stepId: source.id })).toThrow();
    expect(community.lemmaAlerts(other)[0]?.read).toBe(false);
    const sent = await handleCommunityRequest(community, action);
    expect(sent.body).toMatchObject([{ read: true, targets: [{ checkers: [] }] }]);
    const check = community.publicProof(destination).steps[0]!.check!;
    expect(check.body).toBe(input.body);
    await expect(handleCommunityRequest(community, action)).rejects.toThrow();
    community.changeProof(guest, destination, { action: 'claimCheck', id: linked.id, checkId: check.id });
    expect(community.lemmaAlerts(guest)[0]?.targets[0]?.role).toBe('checker');
    community.changeProof(guest, destination, { action: 'leaveCheck', id: linked.id, checkId: check.id });
    expect(community.lemmaAlerts(guest)).toEqual([]);
  });
  it('maps exact citations, public checkers and converging dependencies without counting replies', async () => {
    const { community, guest, other, destination, source, lemmaUse, publish } = bridge();
    const linked = publish(lemmaUse);
    const reply = (dependsOn: string[], kind = 'step') =>
      community
        .changeProof(guest, destination, { action: 'reply', kind, parentId: linked.id, body: 'Follow-on', dependsOn })
        .steps.at(-1)!;
    const unrelated = reply([]);
    const left = reply([linked.id], 'lemma');
    const right = reply([linked.id]);
    const join = reply([left.id, right.id]);
    const cross = community.changeProof(other, 'hodge', {
      action: 'approach',
      title: 'Transfer again',
      body: 'Transport',
      lemmaUse: { ...lemmaUse, problemId: destination, stepId: left.id },
    }).steps[0]!;
    const check = community.changeProof(other, destination, {
      action: 'requestCheck',
      id: linked.id,
      body: 'Please verify.',
    }).steps[0]!.check!;
    community.changeProof(guest, destination, { action: 'claimCheck', id: linked.id, checkId: check.id });
    const response = await handleCommunityRequest(community, {
      method: 'GET',
      path: '/api/community/research/lemma-impact',
      body: async () => ({}),
      writable: false,
    });
    expect(response.status).toBe(200);
    const rows = community.lemmaImpact();
    expect(response.body).toEqual(rows);
    expect(rows.some(row => row.stepId === unrelated.id)).toBe(false);
    expect(rows.find(row => row.stepId === linked.id)).toMatchObject({
      checkers: [source.author],
      citation: { checked: 1, total: 2, pending: 'Uniform exponent' },
    });
    const graph = impactNetwork(rows);
    const origin = graph.origins.find(row => row.stepId === source.id)!;
    const view = graph.trace(origin);
    expect(view).toMatchObject({ direct: 1, problems: 2 });
    expect(view.targets.map(item => item.stepId).sort()).toEqual(
      [linked, left, right, join, cross].map(step => step.id).sort(),
    );
    expect(view.pathTo(view.targets.find(item => item.stepId === cross.id)!).map(item => item.stepId)).toEqual([
      source.id,
      linked.id,
      left.id,
      cross.id,
    ]);
    community.changeProof(guest, destination, { action: 'leaveCheck', id: linked.id, checkId: check.id });
    expect(community.lemmaImpact().find(row => row.stepId === linked.id)?.checkers).toEqual([]);
  });
  it('keeps a revised source pinned, redacts withdrawals and drops superseded citations', () => {
    const { community, guest, other, destination, source, lemmaUse, publish } = bridge();
    const linked = publish(lemmaUse);
    const revised = community
      .changeProof(guest, 'goldbach', { action: 'revise', id: source.id, body: 'New estimate', summary: 'Bound' })
      .steps.at(-1)!;
    const origin = () => impactNetwork(community.lemmaImpact()).origins[0];
    expect(origin()).toMatchObject({ status: 'revised', stepId: source.id, latestId: revised.id });
    community.changeProof(guest, 'goldbach', { action: 'withdraw', id: source.id });
    expect(origin()).toMatchObject({ status: 'withdrawn', excerpt: '', authors: [] });
    expect(JSON.stringify(community.lemmaImpact())).not.toContain(source.author.name);
    community.changeProof(other, destination, {
      action: 'revise',
      id: linked.id,
      body: 'Repair',
      summary: 'Independent',
      lemmaUse: null,
    });
    expect(community.lemmaImpact()).toEqual([]);
  });
  it('attributes the exact public version and requires renewed checks when a lemma changes', async () => {
    const { community, guest, other, destination, source, lemmaUse, publish } = bridge();
    const index = await handleCommunityRequest(community, {
      path: '/api/community/research/lemmas',
      method: 'GET',
      body: async () => ({}),
      writable: false,
    });
    expect(index.body).toEqual([{ problemId: 'goldbach', count: 1 }]);
    const linked = publish(lemmaUse);
    expect(linked.lemmaUse).toEqual(lemmaUse);
    expect(linked.lemmaOrigin).toMatchObject({ status: 'current', number: 2, author: source.author, mine: false });
    const revision = community
      .changeProof(guest, 'goldbach', {
        action: 'revise',
        id: source.id,
        body: 'A sharper estimate',
        summary: 'Sharpen exponent',
      })
      .steps.at(-1)!;
    const read = () => community.publicProof(destination).steps[0]!;
    expect(read().lemmaUse?.stepId).toBe(source.id);
    expect(read().lemmaOrigin).toMatchObject({ status: 'revised', latestId: revision.id });
    expect(() => publish(lemmaUse)).toThrow();
    expect(() =>
      community.changeProof(other, destination, {
        action: 'revise',
        id: linked.id,
        body: 'Use new bound',
        summary: 'stale',
      }),
    ).toThrow();
    const fixed = community
      .changeProof(other, destination, {
        action: 'revise',
        id: linked.id,
        body: linked.body,
        summary: 'Use latest version',
        lemmaUse: { ...lemmaUse, stepId: revision.id },
      })
      .steps.at(-1)!;
    expect(fixed.lemmaOrigin?.status).toBe('current');
    community.changeProof(guest, 'goldbach', { action: 'withdraw', id: revision.id });
    expect(community.publicProof(destination).steps.at(-1)?.lemmaOrigin).toEqual({ status: 'withdrawn' });
    expect(() => publish({ ...lemmaUse, stepId: revision.id })).toThrow();
  });
  it('rejects empty conditions, fake attribution, non-lemmas and same-problem citations', () => {
    const { community, other, request, lemmaUse, publish } = bridge();
    for (const change of [
      { conditions: [] },
      { conditions: [{ assumption: 'mass', basis: ' ', checked: true }] },
      { author: 'Eve' },
      { stepId: request.offer.stepId },
      { problemId: '../private' },
      { conditions: Array(7).fill(lemmaUse.conditions[0]) },
    ])
      expect(() => publish({ ...lemmaUse, ...change })).toThrow();
    expect(() =>
      community.changeProof(other, 'goldbach', {
        action: 'reply',
        kind: 'step',
        parentId: request.offer.stepId,
        body: 'Same problem',
        lemmaUse,
      }),
    ).toThrow();
  });
  it('supports revising only the checklist, dropping a citation and withdrawing the citing step', () => {
    const { community, other, destination, lemmaUse, publish } = bridge();
    const linked = publish(lemmaUse);
    const update = (id: string, value: unknown) =>
      community
        .changeProof(other, destination, {
          action: 'revise',
          id,
          body: linked.body,
          summary: 'Conditions',
          lemmaUse: value,
        })
        .steps.at(-1)!;
    expect(() => update(linked.id, lemmaUse)).toThrow();
    const checked = update(linked.id, {
      ...lemmaUse,
      conditions: lemmaUse.conditions.map(item => ({ ...item, checked: true })),
    });
    expect(checked.lemmaUse?.conditions.every(item => item.checked)).toBe(true);
    expect(update(checked.id, null).lemmaUse).toBeUndefined();
    const active = publish(lemmaUse);
    const item = community.changeProof(other, destination, { action: 'withdraw', id: active.id }).steps.at(-1)!;
    expect(item.lemmaUse).toBeUndefined();
    expect(item.lemmaOrigin).toBeUndefined();
  });
});
describe('cross-problem peer evidence', () => {
  const problemId = 'falconer-plane';
  function scenario() {
    const { community, host, guest, other, request } = example();
    const source = community.changeProof(other, problemId, {
      action: 'approach',
      title: 'Pinned distances',
      body: 'A dyadic estimate.',
    }).steps[0]!;
    community.changeProof(guest, problemId, {
      action: 'review',
      id: source.id,
      body: 'The energy integral needs an endpoint condition.',
      verdict: 'missing',
    });
    const search = {
      problemId: 'goldbach',
      stepId: request.offer.stepId,
      expertise: 'Energy integral',
      related: [problemId],
      problems: ['goldbach', problemId],
    };
    const gap = community
      .changeProof(host, 'goldbach', {
        action: 'reply',
        kind: 'gap',
        body: 'Can we control the energy integral?',
        parentId: search.stepId,
      })
      .steps.at(-1)!;
    search.stepId = gap.id;
    const invite = {
      ...request,
      offer: { ...request.offer, stepId: gap.id, evidenceId: source.id, cross: { problemId, review: true } },
    };
    return { community, host, guest, other, search, invite, source, gap };
  }
  it('cites only the matched review and allows a private invitation to its author', async () => {
    const { community, host, guest, search, invite, source } = scenario();
    const read = (viaToken = false) =>
      handleCommunityRequest(community, {
        actor: host,
        path: '/api/community/research/peers',
        method: 'POST',
        body: async () => search,
        writable: false,
        viaToken,
      });
    const { body } = await read();
    expect(body).toMatchObject([
      {
        id: invite.offer.recipientId,
        name: 'Bruno',
        problemId,
        stepId: source.id,
        reason: 'expertise',
        kind: 'review',
        term: 'Energy integral',
      },
    ]);
    expect(JSON.stringify(body)).not.toMatch(/private|owner|recipientId|supporters|Alice|Chen/iu);
    await expect(read(true)).rejects.toThrow();
    expect(community.crossPeers(guest, search)).toEqual([]);
    expect(
      community.crossPeers(host, { ...search, expertise: '', related: [problemId] }).map(item => item.reason),
    ).toEqual(['field', 'field']);
    expect(community.crossPeers(host, { ...search, expertise: 'estimate', problems: ['goldbach'] })).toEqual([]);
    expect(() =>
      community.createGroup(host, { ...invite, offer: { ...invite.offer, cross: { problemId, review: false } } }),
    ).toThrow();
    const { id } = community.createGroup(host, invite);
    expect(community.crossPeers(host, search)).toEqual([]);
    community.changeGroup(guest, id, { action: 'respond', accept: true });
    expect(community.studyGroup(guest, id).offer?.source).toMatchObject({ problemId, stepId: source.id, review: true });
  });
  it('rechecks a withdrawn review before accepting while preserving the right to decline', () => {
    const { community, host, guest, search, invite, source } = scenario();
    const { id } = community.createGroup(host, invite);
    community.changeProof(guest, problemId, {
      action: 'withdrawReview',
      id: source.id,
      authorId: invite.offer.recipientId,
    });
    expect(community.crossPeers(undefined, search)).toEqual([]);
    expect(() => community.changeGroup(guest, id, { action: 'respond', accept: true })).toThrow();
    community.changeGroup(guest, id, { action: 'respond', accept: false });
  });
  it('rejects obsolete arguments and excludes reviewers already checking this step', () => {
    const { community, host, other, guest, search, invite, gap, source } = scenario();
    const checkId = community
      .changeProof(host, 'goldbach', { action: 'requestCheck', id: gap.id, body: 'Check the endpoint.' })
      .steps.at(-1)!.check!.id;
    community.changeProof(guest, 'goldbach', { action: 'claimCheck', id: gap.id, checkId });
    expect(community.crossPeers(host, search)).toEqual([]);
    expect(() => community.createGroup(host, { ...invite, offer: { ...invite.offer, checkId } })).toThrow();
    const offer = { ...invite.offer, checkId, recipientId: source.author.id, cross: { problemId, review: false } };
    expect(community.crossPeers(host, { ...search, expertise: 'dyadic' })).toMatchObject([{ id: source.author.id }]);
    community.changeProof(other, problemId, {
      action: 'revise',
      id: source.id,
      body: 'New argument.',
      summary: 'Replace estimate',
    });
    expect(community.crossPeers(host, { ...search, expertise: 'dyadic' })).toEqual([]);
    expect(() => community.createGroup(host, { ...invite, offer })).toThrow();
  });
});
describe('public researcher pages', () => {
  it('ranks catalog problems before applying ties and uses the service cutoff for each kind of credit', () => {
    const { community, host, guest, other, request } = example();
    const first = request.offer.stepId;
    const extra = { action: 'approach', title: 'New direction', body: 'Consider the limiting case.' };
    community.changeProof(guest, 'unknown-catalog-id', extra);
    const second = community.changeProof(host, 'twin-primes', extra).steps[0]!;
    const gap = community
      .changeProof(other, 'twin-primes', {
        action: 'reply',
        kind: 'gap',
        parentId: second.id,
        body: 'Needs uniformity.',
      })
      .steps.at(-1)!;
    const data = community.researchContributors(guest);
    const since = second.createdAt;
    const alice = data.members.find(member => member.name === 'Alice')!;
    const older = alice.credits.find(item => item.problemId === 'goldbach')!;
    older.createdAt = new Date(Date.parse(since) - 1).toISOString();
    const all = researchStandings(data, 'arguments', 'all');
    expect(all).toMatchObject([
      { name: 'Alice', rank: 1, problems: 2 },
      { name: 'Bruno', rank: 2, problems: 1, mine: true, ahead: { rank: 1, problems: 2 } },
      { name: 'Chen', rank: 2, problems: 1, entries: [{ href: '#research-open-twin-primes@gap-' + gap.id }] },
    ]);
    expect(all[0]?.entries.map(entry => entry.href)).toContain('#research-open-goldbach@' + first);
    const recent = researchStandings({ ...data, since }, 'arguments', 'week');
    expect(recent[0]).toMatchObject({
      name: 'Alice',
      problems: 1,
      entries: [{ href: '#research-open-twin-primes@' + second.id }],
    });
    expect(recent.every(row => row.rank === 1 && !row.ahead)).toBe(true);
    expect(researchStandings(data, 'verified', 'all')).toEqual([]);
    alice.credits.push({
      kind: 'verified',
      problemId: 'goldbach',
      taskId: 'L104',
      title: 'Join the ranges',
      createdAt: since,
    });
    expect(researchStandings(data, 'verified', 'week')).toMatchObject([
      { name: 'Alice', problems: 1, entries: [{ href: '#research-open-goldbach@lemma-l104' }] },
    ]);
  });
  it('connects both sides of an independent check only after a result is published', () => {
    const { community, host, other, request } = example();
    const parentId = request.offer.stepId;
    const target = community.changeProof(host, 'goldbach', {
      action: 'requestCheck',
      id: parentId,
      body: 'Check the uniformity of the estimate.',
    }).steps[0]!;
    const checkId = target.check!.id;
    const records = () => community.researchProfile(target.author.id).records;
    community.changeProof(other, 'goldbach', { action: 'claimCheck', id: parentId, checkId });
    expect(records()[0]?.colleagues).toEqual([]);
    const result = community
      .changeProof(other, 'goldbach', {
        action: 'reply',
        kind: 'step',
        parentId,
        checkId,
        body: 'The constant is independent of the endpoint.',
      })
      .steps.at(-1)!;
    const reviews = () => researchStandings(community.researchContributors(), 'reviews', 'week');
    expect(reviews()).toMatchObject([
      { name: 'Chen', problems: 1, entries: [{ item: { kind: 'check', stepId: result.id } }] },
    ]);
    expect(records()).toHaveLength(1);
    expect(records()[0]?.colleagues).toEqual([{ id: result.author.id, name: 'Chen', role: 'reviewer' }]);
    expect(community.researchProfile(result.author.id).records).toMatchObject([
      { kind: 'check', colleagues: [{ id: target.author.id, name: 'Alice', role: 'reviewed' }] },
    ]);
    community.changeProof(other, 'goldbach', { action: 'withdraw', id: result.id });
    expect(reviews()).toEqual([]);
    expect(records()[0]?.colleagues).toEqual([]);
  });
  it('credits both signers without leaking private editions or the collaboration agreement', async () => {
    const { community, host, guest, write, request, questionId } = collaboration();
    const guestId = request.offer.recipientId;
    const hostId = community.publicProof('goldbach').steps[0]!.author.id;
    write(host, 0, { kind: 'edit', body: 'Unpublished version' });
    write(guest, 1, { kind: 'edit', body: 'Public uniform estimate' });
    write(host, 2, { kind: 'sign', contribution: 'Uniform constant' });
    write(guest, 3, { kind: 'sign', contribution: 'Endpoint lemma' });
    expect(community.researchProfile(guestId).records.map(item => item.kind)).toEqual(['lemma']);
    write(guest, 4, { kind: 'publish' });
    const ranks = researchStandings(community.researchContributors(guest), 'arguments', 'week');
    expect(ranks).toMatchObject([
      { name: 'Alice', problems: 1, rank: 1, entries: [{ item: { kind: 'joint' } }] },
      { name: 'Bruno', problems: 1, rank: 1, entries: [{ item: { kind: 'joint' } }] },
    ]);
    expect(JSON.stringify(ranks.map(row => row.entries.map(entry => entry.item)))).not.toContain('Unpublished');
    const profile = community.researchProfile(guestId);
    const joint = profile.records.find(item => item.kind === 'joint')!;
    expect(joint).toMatchObject({
      contribution: 'Endpoint lemma',
      excerpt: 'Public uniform estimate',
      colleagues: [{ id: hostId, name: 'Alice', role: 'coauthor' }],
    });
    expect(community.researchProfile(hostId).records.find(item => item.kind === 'joint')?.contribution).toBe(
      'Uniform constant',
    );
    const route = await handleCommunityRequest(community, {
      method: 'GET',
      path: '/api/community/members/' + guestId + '/research',
      body: async () => ({}),
      writable: false,
    });
    expect(route.body).toEqual(profile);
    const payload = JSON.stringify(route.body);
    for (const value of [
      questionId,
      host.key,
      guest.key,
      'Unpublished',
      'Private',
      request.offer.message,
      'supporters',
      'rating',
      'solved',
    ])
      expect(payload).not.toContain(value);
    community.changeProof(guest, 'goldbach', { action: 'withdraw', id: joint.stepId });
    expect(community.researchProfile(guestId).records.some(item => item.kind === 'joint')).toBe(false);
    expect(community.researchProfile(hostId).records.some(item => item.kind === 'joint')).toBe(false);
  });
  it('links a reviewer across problems by stable identity and removes superseded or withdrawn evidence', () => {
    const { community, host, other, request, guest } = example();
    const reviewerId = request.offer.recipientId;
    const problem = 'falconer-plane';
    const source = community.changeProof(other, problem, {
      action: 'approach',
      title: 'Mass distribution',
      body: 'A pinned distance estimate.',
    }).steps[0]!;
    community.changeProof(guest, problem, {
      action: 'review',
      id: source.id,
      body: 'Specify the exponent.',
      verdict: 'missing',
    });
    community.setProfile(guest, { handle: 'BrunoNow' });
    const current = community.researchProfile(reviewerId);
    expect(current.name).toBe('BrunoNow');
    const reviews = () => researchStandings(community.researchContributors(), 'reviews', 'all');
    expect(reviews()).toMatchObject([
      { name: 'BrunoNow', entries: [{ href: `#research-open-${problem}@reviews-${source.id}-by-${reviewerId}` }] },
    ]);
    expect(new Set(current.records.map(item => item.problemId))).toEqual(new Set(['goldbach', problem]));
    expect(current.records.find(item => item.kind === 'review')).toMatchObject({
      stepId: source.id,
      excerpt: 'Specify the exponent.',
      colleagues: [{ name: 'Chen', role: 'reviewed' }],
    });
    expect(community.researchProfile(source.author.id).records[0]?.colleagues).toMatchObject([
      { name: 'BrunoNow', role: 'reviewer' },
    ]);
    community.changeProof(guest, problem, { action: 'withdrawReview', id: source.id, authorId: reviewerId });
    expect(reviews()).toEqual([]);
    expect(community.researchProfile(reviewerId).records).toHaveLength(1);
    const update = community
      .changeProof(host, 'goldbach', {
        action: 'revise',
        id: request.offer.stepId,
        summary: 'Sharpened',
        body: 'A sharper estimate.',
      })
      .steps.at(-1)!;
    expect(community.researchProfile(update.author.id).records.map(item => item.stepId)).toEqual([update.id]);
    expect(() => community.researchProfile('0'.repeat(24))).toThrow();
  });
});
describe('joint research manuscript', () => {
  function workbench() {
    const pair = collaboration();
    const { community, id, questionId, host, guest } = pair;
    const board = () => community.studyGroup(host, id, questionId).question?.board;
    const lemma = (actor: typeof host, change: Record<string, unknown>) =>
      community.changeGroup(actor, id, { action: 'lemma', questionId, generation: board()?.generation ?? 0, change });
    const owner = community.studyGroup(host, id).members.find(member => member.mine)!.id;
    const add = (dependsOn: number[] = []) =>
      lemma(host, { kind: 'add', title: 'Private bound', statement: 'Private statement', dependsOn, assignee: owner });
    const submit = (number: number, body = 'Private proof') => lemma(host, { kind: 'submit', number, body });
    const confirm = (number: number) =>
      lemma(guest, { kind: 'review', number, verdict: 'confirmed', body: 'Private check' });
    return { ...pair, board, lemma, add, submit, confirm };
  }
  it('pins an earlier proof comparison after a later submission and keeps reviews attached to their version', () => {
    const { community, guest, host, id, questionId, add, submit, lemma } = workbench();
    add();
    submit(1);
    lemma(guest, { kind: 'review', number: 1, verdict: 'changes', body: 'Missing hypothesis' });
    submit(1, 'Second argument');
    const base = '#research-' + id + '-' + questionId;
    const range = { section: 1, from: 1, to: 2 };
    const link = comparisonHash(base, range);
    submit(1, 'Third argument');
    const question = community.studyGroup(host, id, questionId).question!;
    expect(timelineRoute(link)).toEqual({ base, timeline: range });
    expect(timelineRoute(base + '@timeline')).toEqual({ base, timeline: true });
    expect(timelineRoute(link + '-v3')).toBeUndefined();
    const source = comparedLemma(question, range)!;
    expect(source.versions[range.to - 1]?.body).toBe('Second argument');
    expect(reviewContext(question, source, 1).reviews[0]?.body).toBe('Missing hypothesis');
    expect(reviewContext(question, source, 2).reviews).toEqual([]);
    expect(comparedLemma(question, { ...range, to: 4 })).toBeUndefined();
    expect(comparedLemma(question, { ...range, from: 2 })).toBeUndefined();
    expect(comparedLemma(question, { ...range, section: 2 })).toBeUndefined();
  });
  it('links every proof version and review to its source and traces only the cited lemma into a joint edition', () => {
    const { community, guest, host, id, questionId, add, submit, confirm, lemma, write } = workbench();
    add();
    add();
    submit(1);
    lemma(guest, { kind: 'review', number: 1, verdict: 'changes', body: 'Missing case' });
    submit(1, 'Second proof');
    confirm(1);
    write(host, 0, { kind: 'edit', body: 'Using the second proof', sources: [{ number: 1, version: 2 }] });
    const events = questionTrail(community.studyGroup(guest, id, questionId).question!);
    expect(events.map(event => event.kind)).toEqual(['question', 'proof', 'changes', 'proof', 'confirmed', 'edition']);
    expect(events.filter(event => forLemma(event, 1)).map(event => event.version)).toEqual([1, 1, 2, 2, 1]);
    expect(events.filter(event => forLemma(event, 2))).toEqual([]);
    expect(events[2]).toMatchObject({ author: { name: 'Bruno' }, body: 'Missing case', target: 'lemma-1' });
    expect(events.at(-1)?.target).toBe('manuscript-1');
  });
  it('prioritizes unread review requests and retains pending work after reading it on the home page', () => {
    const { community, guest, host, add, submit, confirm, id, questionId } = workbench();
    add();
    add();
    submit(1);
    submit(2);
    community.changeGroup(host, id, { action: 'note', kind: 'gap', questionId, body: 'New discussion' });
    const feed = (ids: string[] = []) => community.collaborationDesk(guest, ids).items;
    const first = nextCollaboration(feed())!;
    expect(first.kind).toBe('review');
    const second = nextCollaboration(feed([first.id]))!;
    expect(second.kind).toBe('review');
    expect(second.id).not.toBe(first.id);
    expect(nextCollaboration(feed([second.id]))).toMatchObject({ kind: 'review', read: true });
    confirm(1);
    confirm(2);
    const note = nextCollaboration(feed())!;
    expect(note.kind).toBe('progress');
    expect(nextCollaboration(feed([note.id]))).toBeUndefined();
    expect(deskFilter('#research-teamdesk@unread')).toBe('unread');
    expect(deskFilter('#research-teamdesk@review')).toBe('review');
    expect(deskFilter('#research-teamdesk')).toBe('all');
    expect(deskFilter('#research-teamdesk@unknown')).toBeUndefined();
  });
  it('keeps read receipts private and current while routing paired review, corrections and new proof versions', () => {
    const { community, storage, host, guest, other, add, submit, confirm, lemma, id } = workbench();
    const items = (actor: typeof host) => community.collaborationDesk(actor).items;
    add();
    expect(items(host)).toMatchObject([{ kind: 'prove', version: 0 }]);
    submit(1);
    const alert = items(guest)[0]!;
    expect(alert).toMatchObject({ kind: 'review', target: 'lemma', number: 1, version: 1, read: false });
    expect(community.collaborationDesk(other, [alert.id]).items).toEqual([]);
    expect(items(guest)[0]?.read).toBe(false);
    community.collaborationDesk(guest, [alert.id]);
    expect(new WebCommunity(storage).collaborationDesk(guest).items).toMatchObject([{ kind: 'review', read: true }]);
    lemma(guest, { kind: 'review', number: 1, verdict: 'changes', body: 'Private correction' });
    expect(items(host)).toMatchObject([{ kind: 'changes', read: false }]);
    expect(items(guest)).toEqual([]);
    submit(1, 'Corrected argument');
    expect(community.collaborationDesk(guest, [alert.id]).items).toMatchObject([
      { kind: 'review', version: 2, read: false },
    ]);
    confirm(1);
    expect(items(host)).toMatchObject([{ kind: 'confirmed', author: 'Bruno' }]);
    community.changeGroup(guest, id, { action: 'leave' });
    expect(items(guest)).toEqual([]);
    expect(items(host)).toEqual([]);
  });
  it('routes discussion and manuscript events without sending source texts, grades or signatures to the feed', () => {
    const { community, host, guest, other, write, questionId, id } = workbench();
    const list = (actor: typeof host) => community.collaborationDesk(actor).items;
    community.changeGroup(guest, id, { action: 'note', kind: 'gap', questionId, body: 'Hidden comment' });
    write(guest, 0, { kind: 'edit', body: 'Hidden manuscript' });
    const entry = list(host).find(item => item.target === 'manuscript')!;
    expect(entry).toMatchObject({ kind: 'sign', number: 1, author: 'Bruno' });
    expect(list(host)).toContainEqual(expect.objectContaining({ target: 'progress', number: 1 }));
    expect(list(guest)).toEqual([]);
    expect(JSON.stringify(list(host))).not.toContain('Hidden');
    write(host, 1, { kind: 'sign', contribution: 'Hidden attribution' });
    expect(list(host).some(item => item.kind === 'sign')).toBe(false);
    expect(list(guest)).toMatchObject([{ kind: 'sign', author: 'Alice' }]);
    write(guest, 2, { kind: 'sign', contribution: 'Second author' });
    const publication = list(host).find(item => item.kind === 'publish')!;
    community.collaborationDesk(host, [publication.id]);
    expect(list(guest)[0]?.read).toBe(false);
    write(host, 3, { kind: 'publish' });
    expect(list(host)).toMatchObject([{ kind: 'published', read: false }]);
    expect(list(other)).toEqual([]);
  });
  it('reopens reviewed dependencies and flags the manuscript when a premise changes', () => {
    const { community, host, guest, add, submit, confirm, write } = workbench();
    add();
    submit(1);
    confirm(1);
    add([1]);
    submit(2);
    confirm(2);
    write(host, 0, { kind: 'edit', body: 'Estimate', sources: [{ number: 2, version: 1 }] });
    submit(1, 'New premise');
    const desk = () => community.collaborationDesk(guest).items;
    expect(desk().some(item => item.kind === 'sources')).toBe(true);
    expect(desk().some(item => item.kind === 'recheck')).toBe(false);
    confirm(1);
    expect(desk()).toContainEqual(expect.objectContaining({ kind: 'recheck', number: 2 }));
    confirm(2);
    expect(desk().some(item => item.kind === 'sources')).toBe(false);
    expect(desk().some(item => item.kind === 'sign')).toBe(true);
  });
  it('requires independent review and lets the pair discuss only their private lemma proofs', () => {
    const { community, id, questionId, host, guest, other, add, submit, lemma, write, board } = workbench();
    add();
    submit(1);
    expect(() => lemma(host, { kind: 'review', number: 1, verdict: 'confirmed', body: 'Self' })).toThrow();
    expect(() => lemma(other, { kind: 'assign', number: 1, assignee: null })).toThrow();
    expect(() => lemma(host, { kind: 'assign', number: 1, assignee: null })).toThrow();
    expect(() => write(guest, 0, { kind: 'edit', body: 'Text', sources: [{ number: 1, version: 1 }] })).toThrow();
    const comment = (actor: typeof host, generation: number, change: Record<string, unknown>) =>
      community.changeGroup(actor, id, {
        action: 'paper',
        questionId,
        generation,
        boardGeneration: board()?.generation,
        change,
      });
    const ask = {
      kind: 'ask',
      target: 'lemma',
      section: 1,
      version: 1,
      start: 0,
      end: 7,
      quote: 'Private',
      body: 'Which hypothesis?',
    };
    expect(() => comment(host, 0, ask)).toThrow();
    expect(() => comment(guest, 0, { ...ask, target: 'proof' })).toThrow();
    expect(() => comment(host, 0, { kind: 'edit', section: 0, body: 'Group paper' })).toThrow();
    comment(guest, 0, ask);
    comment(host, 1, { kind: 'answer', number: 1, body: 'A local hypothesis.' });
    comment(guest, 2, { kind: 'resolve', number: 1, body: 'Understood.' });
    expect(community.studyGroup(guest, id, questionId).question?.paper?.threads?.[0]?.replies).toHaveLength(2);
    community.changeGroup(guest, id, { action: 'leave' });
    expect(() => add()).toThrow();
  });
  it('invalidates a signed draft through a changed premise but not an unrelated lemma', () => {
    const { host, guest, add, submit, confirm, write, draft } = workbench();
    add();
    submit(1);
    confirm(1);
    add([1]);
    submit(2);
    confirm(2);
    write(host, 0, { kind: 'edit', body: 'Estimate', sources: [{ number: 2, version: 1 }] });
    write(guest, 1, { kind: 'sign', contribution: 'Review' });
    add();
    submit(3);
    confirm(3);
    expect(draft()?.signatures).toHaveLength(1);
    submit(1, 'Stronger bound');
    expect(draft()).toMatchObject({ generation: 3, signatures: [] });
    expect(() => write(host, 3, { kind: 'sign', contribution: 'Proof' })).toThrow();
    confirm(1);
    confirm(2);
    write(host, 3, { kind: 'sign', contribution: 'Proof' });
  });
  it('pins precise reviewed versions without leaking the private board on publication', () => {
    const { host, guest, add, submit, confirm, write, draft, community } = workbench();
    add();
    submit(1);
    confirm(1);
    const edit = (version: number) => ({ kind: 'edit', body: 'Final estimate', sources: [{ number: 1, version }] });
    expect(() => write(host, 0, { ...edit(1), sources: [...edit(1).sources, ...edit(1).sources] })).toThrow();
    write(host, 0, edit(1));
    write(host, 1, { kind: 'sign', contribution: 'Proof' });
    write(guest, 2, { kind: 'sign', contribution: 'Review' });
    submit(1, 'Private revised proof');
    confirm(1);
    expect(() => write(host, 3, { kind: 'publish' })).toThrow();
    expect(() => write(guest, 4, edit(1))).toThrow();
    expect(() => write(guest, 4, { kind: 'sign', contribution: 'Review' })).toThrow();
    write(guest, 4, edit(2));
    expect(draft()?.editions.map(item => item.sources?.[0]?.version)).toEqual([1, 2]);
    write(host, 5, { kind: 'sign', contribution: 'Proof' });
    write(guest, 6, { kind: 'sign', contribution: 'Review' });
    write(guest, 7, { kind: 'publish' });
    expect(() => submit(1, 'Too late')).toThrow();
    const step = community.publicProof('goldbach').steps.at(-1)!;
    expect(step.body).toBe('Final estimate');
    expect(JSON.stringify(step)).not.toContain('Private');
    expect(step).not.toHaveProperty('sources');
  });
  it('preserves private editions and invalidates signatures when the text changes', () => {
    const { community, host, guest, other, write, draft, id, questionId } = collaboration();
    expect(() => write(other, 0, { kind: 'edit', body: 'uninvited' })).toThrow();
    write(host, 0, { kind: 'edit', body: 'First version' });
    expect(() => write(guest, 0, { kind: 'edit', body: 'stale version' })).toThrow();
    write(host, 1, { kind: 'sign', contribution: 'Estimate' });
    expect(() => write(host, 2, { kind: 'sign', contribution: 'Second signature' })).toThrow();
    expect(() => write(guest, 2, { kind: 'publish' })).toThrow();
    write(guest, 2, { kind: 'edit', body: 'Sharper bound' });
    expect(draft()?.signatures).toEqual([]);
    expect(draft()?.editions.map(edition => edition.editor.name)).toEqual(['Alice', 'Bruno']);
    expect(() => write(host, 2, { kind: 'sign', contribution: 'Stale' })).toThrow();
    expect(() => community.studyGroup(other, id, questionId)).toThrow();
    expect(community.publicProof('goldbach').steps).toHaveLength(2);
    community.changeGroup(guest, id, { action: 'leave' });
    expect(() => write(host, 3, { kind: 'sign', contribution: 'Solo' })).toThrow();
  });
  it('allows revocation, requires two approvals and publishes only the signed edition once', () => {
    const { community, host, guest, other, write, id, questionId, storage, request } = collaboration();
    write(host, 0, { kind: 'edit', body: 'Private draft' });
    write(guest, 1, { kind: 'edit', body: 'Public bound' });
    write(guest, 2, { kind: 'sign', contribution: 'Endpoints' });
    write(host, 3, { kind: 'sign', contribution: 'Constants' });
    write(guest, 4, { kind: 'unsign' });
    expect(() => write(host, 4, { kind: 'publish' })).toThrow();
    expect(() => write(host, 5, { kind: 'publish' })).toThrow();
    write(guest, 5, { kind: 'sign', contribution: 'Endpoint lemma' });
    write(guest, 6, { kind: 'publish' });
    expect(() => write(host, 6, { kind: 'publish' })).toThrow();
    expect(() => write(host, 7, { kind: 'edit', body: 'Unauthorized replacement' })).toThrow();
    const restored = new WebCommunity(storage);
    const proof = restored.publicProof('goldbach', guest);
    expect(proof.steps).toHaveLength(3);
    const published = proof.steps.at(-1)!;
    expect(published).toMatchObject({
      body: 'Public bound',
      parentId: request.offer.stepId,
      author: { name: 'Alice' },
      joint: { coauthor: { name: 'Bruno' }, contributions: ['Constants', 'Endpoint lemma'] },
      mine: true,
      canReview: false,
    });
    expect(restored.publicProof('goldbach', other).steps.at(-1)?.canReview).toBe(true);
    expect(restored.studyGroup(host, id, questionId).question?.manuscript?.publication).toBe(published.id);
    expect(JSON.stringify(proof)).not.toContain('Private');
    expect(JSON.stringify(proof)).not.toContain(questionId);
    expect(() =>
      restored.changeProof(host, 'goldbach', {
        action: 'revise',
        id: published.id,
        body: 'Replacement',
        summary: 'Edit',
      }),
    ).toThrow();
    expect(() =>
      restored.changeProof(guest, 'goldbach', {
        action: 'review',
        id: published.id,
        verdict: 'sound',
        body: 'Self review',
      }),
    ).toThrow();
    const withdrawn = restored.changeProof(guest, 'goldbach', { action: 'withdraw', id: published.id });
    expect(withdrawn.steps.at(-1)?.joint).toBeUndefined();
  });
  it('cannot publish into a withdrawn source or a regular group', () => {
    const { community, host, guest, request, write } = collaboration();
    write(host, 0, { kind: 'edit', body: 'Joint result' });
    write(guest, 1, { kind: 'sign', contribution: 'Lemma' });
    write(host, 2, { kind: 'sign', contribution: 'Proof' });
    community.changeProof(host, 'goldbach', { action: 'withdraw', id: request.offer.stepId });
    expect(() => write(host, 3, { kind: 'publish' })).toThrow();
    const regular = community.createGroup(host, { name: 'Seminar', research: true });
    const result = community.changeGroup(host, regular.id, { action: 'question', title: 'Problem', body: 'Private' });
    if (!('questionId' in result)) throw Error('No question');
    expect(() =>
      community.changeGroup(host, regular.id, {
        questionId: result.questionId,
        action: 'manuscript',
        generation: 0,
        change: { kind: 'edit', body: 'Draft' },
      }),
    ).toThrow();
  });
});

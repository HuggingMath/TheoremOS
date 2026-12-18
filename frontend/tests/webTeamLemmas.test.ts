import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { handleCommunityRequest, WebCommunity } from '../apps/web/community';
import { WebStorage } from '../apps/web/storage';
import { proofAuthors, routeClarification, routeRoundLimit } from '../apps/web/communityTypes';
import { proofLineage } from '../apps/web/client/proofLineage';
import { derivationPlan, pairNotes, stagePassages } from '../apps/web/client/derivationPlan';
import { deskImpact, deskLink, deskTarget, matches } from '../apps/web/client/collaborationFeed';
import { atlasFocus, atlasMatches, atlasTrail, progressAtlas } from '../apps/web/client/progressAtlas';
import { gapSelection, teamGaps } from '../apps/web/client/teamGaps';
import { lemmaPartners } from '../apps/web/client/partnerEvidence';
import { consensusFocus, groupConsensus, reviewHandoff } from '../apps/web/client/teamConsensus';
import { reviewContext } from '../apps/web/client/questionTrail';
import {
  connectionIndex,
  networkRoute,
  publicConnections,
  teamConnections,
} from '../apps/web/client/collaborationLinks';
import { paperSections, paperLatex, paperProse } from '../apps/web/client/teamPaperExport';
import { comparePassages, proofChanges, dependentLemmas, locateProofQuote } from '../apps/web/client/proofDelta';

function team() {
  const storage = new WebStorage(fs.mkdtempSync(path.join(os.tmpdir(), 'team-lemmas-')));
  const service = new WebCommunity(storage);
  const account = (index: number, handle: string) => {
    const actor = { key: String(index).repeat(64), account: true };
    service.setProfile(actor, { handle });
    return actor;
  };
  const host = account(1, 'Alice'),
    author = account(2, 'Bruno'),
    reviewer = account(3, 'Chen'),
    outside = account(4, 'Daria');
  const { id } = service.createGroup(host, { name: 'Seminar', research: true });
  for (const [handle, actor] of [
    ['Bruno', author],
    ['Chen', reviewer],
  ] as const) {
    service.changeGroup(host, id, { action: 'invite', handle });
    service.changeGroup(actor, id, { action: 'respond', accept: true });
  }
  const result = service.changeGroup(host, id, { action: 'question', title: 'Estimates', body: 'Uniform bound' });
  if (!('questionId' in result)) throw Error('Expected a question');
  const questionId = result.questionId;
  const members = service.studyGroup(host, id).members;
  const authorId = members.find(person => person.name === 'Bruno')!.id;
  const reviewerId = members.find(person => person.name === 'Chen')!.id;
  const board = () => service.studyGroup(host, id, questionId).question?.board;
  const act = (actor: typeof host, change: Record<string, unknown>, generation = board()?.generation ?? 0) =>
    service.changeGroup(actor, id, { action: 'lemma', questionId, change, generation });
  const add = (dependsOn: number[] = []) =>
    act(host, { kind: 'add', title: 'Estimate', statement: 'Prove it', assignee: authorId, dependsOn });
  const prove = (number: number, body = 'An argument') => act(author, { kind: 'submit', body, number });
  const confirm = (number: number) =>
    act(reviewer, { kind: 'review', number, verdict: 'confirmed', body: 'Checked the hypotheses' });
  return {
    storage,
    service,
    id,
    host,
    author,
    reviewer,
    outside,
    questionId,
    authorId,
    reviewerId,
    board,
    act,
    add,
    prove,
    confirm,
  };
}

describe('research progress atlas', () => {
  it('deduplicates a diamond, highlights only its chain and excludes the author from independent review', () => {
    const { host, author, service, id, questionId, add, prove, confirm } = team();
    add();
    add([1]);
    add([1]);
    add([2, 3]);
    add();
    prove(1);
    const atlas = (viewer: typeof host) => {
      const group = service.studyGroup(viewer, id, questionId);
      return progressAtlas(teamGaps(group.question!.board!.lemmas, [], group.members), group, group.question!);
    };
    const overview = atlas(host);
    expect(atlasFocus(overview.nodes, 0)?.lemma.number).toBe(1);
    expect(overview.nodes[0]!.affected).toBe(3);
    expect(overview.nodes[3]!.waiting).toEqual([1]);
    expect(atlasTrail(overview.nodes, overview.nodes[1]!)).toEqual(new Set([1, 2, 4]));
    expect(atlasMatches(overview.nodes[0]!, 'mine')).toBe(true);
    expect(atlasMatches(atlas(author).nodes[0]!, 'mine')).toBe(false);
    confirm(1);
    expect(atlas(host).nodes[3]!.waiting).toEqual([2, 3]);
  });
  it('marks an unresolved challenge even on a reviewed proof and drops it on a new edition', () => {
    const { host, author, service, id, questionId, act, add, prove, confirm } = team();
    add();
    prove(1);
    confirm(1);
    act(host, { kind: 'propose', number: 1, title: 'Alternate route', body: 'Use a uniform estimate.' });
    act(author, { kind: 'challenge', number: 1, route: 1, body: 'Which threshold?' });
    const read = () => {
      const group = service.studyGroup(host, id, questionId);
      return progressAtlas(teamGaps(group.question!.board!.lemmas, [], group.members), group, group.question!)
        .nodes[0]!;
    };
    expect(read()).toMatchObject({ status: 'confirmed', mine: 'answer', disputed: true, unresolved: 1 });
    prove(1, 'Edited argument');
    expect(read()).toMatchObject({ status: 'review', disputed: false, unresolved: 0 });
  });
});

describe('collaborators for a particular lemma', () => {
  it('prioritizes current premise proofs and reviews, counts shared lemmas once and excludes departed members', () => {
    const { service, host, author, reviewer, reviewerId, id, questionId, act, add, prove, confirm } = team();
    add();
    prove(1, 'Initial proof.');
    prove(1, 'Current proof.');
    confirm(1);
    act(host, { kind: 'add', title: 'Next', statement: 'What is needed?', dependsOn: [1] });
    const read = () => {
      const group = service.studyGroup(host, id, questionId);
      const question = group.question!;
      return lemmaPartners(group, question, question.board!.lemmas[1]!);
    };
    expect(
      read()
        .map(entry => entry.person.name)
        .sort(),
    ).toEqual(['Bruno', 'Chen']);
    expect(read().find(entry => entry.person.id === reviewerId)?.entries[0]).toMatchObject({
      kind: 'review',
      premise: true,
    });
    prove(1, 'Changed conclusion.');
    expect(read().map(entry => entry.person.name)).toEqual(['Bruno']);
    act(host, { kind: 'review', number: 1, verdict: 'confirmed', body: 'Checked again.' });
    expect(read()[0]).toMatchObject({ sources: 1, together: 1 });
    expect(read()[0]?.network).toContain('@network/');
    service.changeGroup(author, id, { action: 'leave' });
    expect(read()).toEqual([]);
  });
  it('matches open objections to actual work and drops the match once that route becomes historical', () => {
    const { service, host, reviewer, author, id, questionId, act, add, prove } = team();
    add();
    add();
    act(reviewer, { kind: 'propose', number: 1, title: 'An alternative', body: 'Use Fourier decay.' });
    act(author, { kind: 'propose', number: 2, title: 'Uniformity', body: 'The scale is fixed.' });
    act(host, { kind: 'challenge', number: 2, route: 1, body: 'Can Fourier decay be controlled?' });
    const read = () => {
      const group = service.studyGroup(host, id, questionId);
      const question = group.question!;
      return lemmaPartners(group, question, question.board!.lemmas[1]!);
    };
    expect(read()).toMatchObject([{ person: { name: 'Chen' }, entries: [{ method: 'fourier', route: 1 }] }]);
    prove(1, 'A different proof.');
    expect(read()).toEqual([]);
  });
});

describe('researcher connections', () => {
  it('credits a handoff to the actual authors and keeps earlier reviews attached to their own edition', () => {
    const { host, author, reviewer, reviewerId, act, add, prove, confirm, service, id, questionId } = team();
    add();
    prove(1);
    confirm(1);
    act(host, { kind: 'assign', number: 1, assignee: reviewerId });
    act(reviewer, { kind: 'submit', number: 1, body: 'A different proof' });
    act(reviewer, { kind: 'submit', number: 1, body: 'A revised proof' });
    const base = '#research-' + id + '-' + questionId;
    const links = teamConnections(service.studyGroup(author, id, questionId).question!, [], base);
    expect(
      links
        .filter(link => link.kind === 'handoff')
        .map(link => link.version)
        .sort(),
    ).toEqual([1, 2]);
    expect(links.find(link => link.kind === 'review')).toMatchObject({
      actor: { name: 'Chen' },
      peer: { name: 'Bruno' },
      version: 1,
      outdated: true,
      href: base + '@timeline/L1/v1-v3',
    });
    const { people, pairs } = connectionIndex(links);
    expect(pairs).toBe(2);
    const { actor, peer } = links.find(link => link.version === 2)!;
    expect(people.get(actor.id)?.partners.get(peer.id)).toHaveLength(2);
    expect(networkRoute(base + '@network/' + actor.id + '/' + peer.id)).toEqual({
      base,
      first: actor.id,
      second: peer.id,
    });
    expect(networkRoute(base + '@network/' + actor.id + '/')).toBeUndefined();
  });
  it('distinguishes public authorship from reviews, excluding self links and duplicate credits', () => {
    const person = { id: '1', name: 'Ada' },
      peer = { id: '2', name: 'Bea' };
    const joint = { ...peer, role: 'coauthor' as const };
    const record = {
      problemId: 'one',
      stepId: 'proof',
      kind: 'joint' as const,
      excerpt: 'result',
      createdAt: '2026-12-18',
      colleagues: [joint, joint, { ...person, role: 'reviewer' as const }],
    };
    const source = { record, title: 'Problem', source: 'Analysis', href: '#original' };
    const links = publicConnections(person, [
      source,
      { ...source, record: { ...record, kind: 'check', colleagues: [{ ...peer, role: 'reviewed' }] } },
    ]);
    expect(links.map(link => link.kind)).toEqual(['joint', 'independent']);
    expect(connectionIndex(links).pairs).toBe(1);
  });
});

describe('external proof review', () => {
  function setup() {
    const context = team();
    const { host, id, service, add, prove, questionId, outside } = context;
    add();
    prove(1, 'Private draft');
    prove(1, 'Selected argument');
    add([1]);
    prove(2, 'Other argument');
    const invitation = {
      action: 'requestExternal',
      handle: 'Daria',
      questionId,
      number: 1,
      version: 2,
      prompt: 'Is the bound uniform?',
    };
    const invite = () => service.changeGroup(host, id, invitation);
    const inbox = () => service.studyGroups(outside).externalInvitations ?? [];
    const records = () => service.studyGroup(host, id, questionId).externalReviews ?? [];
    return { ...context, invitation, invite, inbox, records };
  }
  function reported() {
    const context = setup();
    const { service, id, host, invitation, prove, outside, inbox, reviewerId } = context;
    prove(1, 'Given a bound.\n\nTake the supremum.\n\nConclude.');
    service.changeGroup(host, id, { ...invitation, version: 3, focusStep: 2 });
    const reviewId = inbox()[0]!.id;
    service.respondExternal(outside, id, reviewId, {
      action: 'review',
      verdict: 'dispute',
      body: 'Where is uniformity used?',
    });
    const assign = { kind: 'assignCorrection', number: 1, editor: reviewerId, step: 2, reviewId };
    const edit = {
      kind: 'draftCorrection',
      number: 1,
      reviewId,
      body: 'Apply the uniform bound before taking the supremum.',
    };
    const apply = { kind: 'applyCorrection', number: 1, reviewId };
    const recheck = { ...invitation, version: 4, focusStep: 2, recheckOf: reviewId };
    return { ...context, assign, edit, apply, recheck };
  }
  it('passes the disputed paragraph from owner to editor and lead, then retires the old task', () => {
    const { act, host, author, outside, reviewer, assign, edit, apply, service } = reported();
    const tasks = (viewer: typeof host) => service.collaborationDesk(viewer).items.filter(item => item.reviewId);
    const assignTask = tasks(host)[0]!;
    expect(assignTask).toMatchObject({ kind: 'assignCorrection', step: 2, version: 3 });
    expect(deskTarget(deskLink(assignTask))).toMatchObject({ number: 1, reviewId: assign.reviewId });
    expect(tasks(reviewer)).toEqual([]);
    expect(tasks(outside)).toEqual([]);
    act(host, assign);
    expect(tasks(host)).toEqual([]);
    expect(tasks(reviewer)[0]).toMatchObject({ kind: 'draftCorrection', step: 2 });
    act(reviewer, edit);
    expect(tasks(reviewer)).toEqual([]);
    expect(tasks(author)[0]).toMatchObject({ kind: 'applyCorrection', author: 'Chen' });
    expect(JSON.stringify(service.collaborationDesk(author))).not.toContain(edit.body);
    act(author, apply);
    expect(tasks(author)).toEqual([]);
    expect(tasks(host)).toEqual([]);
  });
  it('limits corrections to one disputed passage and preserves the old proof until the lead adopts it', () => {
    const { act, board, assign, edit, apply, host, reviewer, author, authorId, confirm } = reported();
    const base = board()!.generation;
    expect(() => act(reviewer, assign)).toThrow();
    expect(() => act(host, { ...assign, step: 1 })).toThrow();
    expect(() => act(host, { ...assign, number: 2 })).toThrow();
    act(host, assign);
    expect(() => act(reviewer, edit, base)).toThrow();
    expect(() => act(host, edit)).toThrow();
    expect(() => act(author, apply)).toThrow();
    expect(() => act(reviewer, { ...edit, body: 'Two\n\nparagraphs' })).toThrow();
    act(reviewer, edit);
    expect(() => act(host, { ...assign, editor: authorId })).toThrow();
    expect(() => act(reviewer, apply)).toThrow();
    expect(board()!.lemmas[0]!.versions).toHaveLength(3);
    act(author, apply);
    const lemma = board()!.lemmas[0]!;
    expect(lemma.versions[3]!.body).toBe('Given a bound.\n\n' + edit.body + '\n\nConclude.');
    expect(lemma.versions[2]!.body).toContain('Take the supremum.');
    expect(proofAuthors(lemma, lemma.versions[3]!).map(person => person.name)).toEqual(['Bruno', 'Chen']);
    expect(() => confirm(1)).toThrow();
    expect(() => act(author, apply)).toThrow();
  });
  it('returns only the previous passage and opinion to its original reviewer and expires on revision', () => {
    const { act, assign, edit, apply, host, reviewer, author, service, id, storage, recheck, inbox, outside, prove } =
      reported();
    act(host, assign);
    act(reviewer, edit);
    act(author, apply);
    const other = { key: '5'.repeat(64), account: true };
    service.setProfile(other, { handle: 'Elena' });
    for (const invalid of [{ handle: 'Elena' }, { focusStep: 1 }, { recheckOf: 'R' + 'a'.repeat(24) }])
      expect(() => service.changeGroup(host, id, { ...recheck, ...invalid })).toThrow();
    service.changeGroup(host, id, recheck);
    const request = inbox()[0]!;
    expect(() => service.externalPacket(other, id, request.id)).toThrow();
    const packet = new WebCommunity(storage).externalPacket(outside, id, request.id);
    expect(packet.previous).toEqual({
      version: 3,
      step: 2,
      body: 'Take the supremum.',
      opinion: 'Where is uniformity used?',
    });
    expect(packet.proof).toContain(edit.body);
    expect(JSON.stringify(packet)).not.toMatch(/contributors|Chen|Private draft|corrections/);
    prove(1, 'Next version.');
    expect(() => service.externalPacket(outside, id, request.id)).toThrow();
  });
  it('binds the review focus to a real paragraph of one edition and drops access on revision', () => {
    const { service, host, id, invitation, inbox, records, storage, prove, outside } = setup();
    prove(1, 'Fix the exponent.\r\n \r\nApply the dyadic estimate.');
    const send = (focusStep: number) => service.changeGroup(host, id, { ...invitation, version: 3, focusStep });
    for (const invalid of [0, -1, 1.5, 3]) expect(() => send(invalid)).toThrow();
    expect(inbox()).toHaveLength(0);
    send(2);
    const request = inbox()[0]!;
    const packet = new WebCommunity(storage).externalPacket(outside, id, request.id);
    expect(packet).toMatchObject({ version: 3, focusStep: 2, prompt: invitation.prompt });
    expect(packet.proof).toContain('Fix the exponent.');
    expect(records()[0]?.focusStep).toBe(2);
    prove(1, 'Another proof.');
    expect(() => service.externalPacket(outside, id, request.id)).toThrow();
    expect(inbox()).toHaveLength(0);
  });
  it('restricts the packet to the named reader and signs a single opinion without granting membership', async () => {
    const {
      service,
      storage,
      host,
      id,
      author,
      reviewer,
      questionId,
      invitation,
      invite,
      inbox,
      outside,
      records,
      board,
    } = setup();
    expect(() => service.changeGroup(author, id, invitation)).toThrow();
    for (const change of [{ handle: 'Chen' }, { version: 1 }, { recipientId: 'a'.repeat(24) }])
      expect(() => service.changeGroup(host, id, { ...invitation, ...change })).toThrow();
    invite();
    expect(invite).toThrow();
    expect(inbox()).toHaveLength(1);
    const outsideLinks = () =>
      teamConnections(service.studyGroup(host, id, questionId).question!, records(), '#research').filter(
        item => item.kind === 'external',
      );
    expect(outsideLinks()).toEqual([]);
    expect(service.studyGroups(author).externalInvitations).toBeUndefined();
    expect(() => service.studyGroup(outside, id, questionId)).toThrow();
    const notice = inbox()[0]!;
    const path = '/api/community/groups/' + id + '/external-reviews/' + notice.id;
    const request = (actor: typeof host, body?: unknown, viaToken = false, writable = true) =>
      handleCommunityRequest(service, {
        actor,
        method: body ? 'POST' : 'GET',
        path,
        body: async () => body,
        viaToken,
        writable,
      });
    for (const member of [author, reviewer, host]) await expect(request(member)).rejects.toThrow();
    await expect(request(outside, undefined, true)).rejects.toThrow();
    expect((await request(outside)).body).toEqual({
      id: notice.id,
      groupId: id,
      host: 'Alice',
      number: 1,
      version: 2,
      title: 'Estimate',
      statement: 'Prove it',
      proof: 'Selected argument',
      prompt: invitation.prompt,
    });
    const response = { action: 'review', verdict: 'dispute', body: 'The constant depends on scale.' };
    await expect(request(outside, { ...response, author: 'Chen' })).rejects.toThrow();
    await expect(request(outside, response, true)).rejects.toThrow();
    await expect(request(outside, response, false, false)).rejects.toThrow();
    await request(outside, response);
    await expect(request(outside, response)).rejects.toThrow();
    expect(inbox()).toHaveLength(0);
    expect(records()[0]).toMatchObject({
      reviewer: { name: 'Daria' },
      response: { verdict: 'dispute', body: response.body },
    });
    expect(new WebCommunity(storage).studyGroup(author, id, questionId).externalReviews).toEqual(records());
    expect(board()!.lemmas[0]!.versions.at(-1)!.reviews).toHaveLength(0);
    expect(groupConsensus(board()!.lemmas, [], records())[0]?.state).toBe('disputed');
    expect(outsideLinks()).toMatchObject([
      {
        actor: { name: 'Daria' },
        peer: { name: 'Bruno' },
        version: 2,
        detail: response.body,
        href: '#research@consensus-1',
      },
    ]);
    expect(() => service.changeGroup(host, id, { action: 'withdrawExternal', reviewId: notice.id })).toThrow();
  });
  it('invalidates withdrawn, declined and superseded invitations, including after restart', () => {
    const { service, storage, host, id, author, invite, inbox, outside, records, prove } = setup();
    invite();
    const withdraw = { action: 'withdrawExternal', reviewId: inbox()[0]!.id };
    expect(() => service.changeGroup(author, id, withdraw)).toThrow();
    service.changeGroup(host, id, withdraw);
    expect(inbox()).toEqual([]);
    invite();
    expect(() => service.externalPacket(outside, id, withdraw.reviewId)).toThrow();
    service.respondExternal(outside, id, inbox()[0]!.id, { action: 'decline' });
    expect(records().map(item => item.closed)).toEqual(['withdrawn', 'declined']);
    invite();
    const reviewId = inbox()[0]!.id;
    prove(1, 'New version');
    const restarted = new WebCommunity(storage);
    expect(restarted.studyGroups(outside).externalInvitations).toBeUndefined();
    expect(() => restarted.externalPacket(outside, id, reviewId)).toThrow();
    expect(() =>
      restarted.respondExternal(outside, id, reviewId, { action: 'review', verdict: 'support', body: 'Valid' }),
    ).toThrow();
  });
  it('keeps an external endorsement separate from formal review and archives it on revision', () => {
    const { service, id, invite, inbox, outside, records, prove, board, confirm } = setup();
    invite();
    const node = () => groupConsensus(board()!.lemmas, [], records())[0]!;
    expect(node().state).toBe('discussion');
    service.respondExternal(outside, id, inbox()[0]!.id, { action: 'review', verdict: 'support', body: 'Checked.' });
    expect(node().state).toBe('pending');
    confirm(1);
    expect(node().state).toBe('reviewed');
    prove(1, 'New correction');
    expect(node().state).toBe('pending');
    expect(node().external[0]?.version).toBe(2);
  });
});

describe('gap peer discovery', () => {
  it('ranks public derivations and reviews separately and shows only current, verifiable method evidence', () => {
    const { service, host, author, outside, id, questionId, add, prove } = team();
    add();
    prove(1, 'Confidential: 尺度变换与能量积分。');
    const reader = { key: '5'.repeat(64), account: true };
    service.setProfile(reader, { handle: 'Evan' });
    const root = service.changeProof(author, 'goldbach', {
      action: 'approach',
      title: 'A route',
      body: 'Compare the intervals.',
    }).steps[0]!;
    const work = service
      .changeProof(outside, 'goldbach', {
        action: 'reply',
        parentId: root.id,
        kind: 'lemma',
        body: 'Rescaling controls energy integrals.',
      })
      .steps.at(-1)!;
    const second = service.changeProof(outside, 'falconer-plane', {
      action: 'approach',
      title: 'Distance sets',
      body: 'Use a scaling argument.',
    }).steps[0]!;
    service.changeProof(reader, 'goldbach', {
      action: 'review',
      id: root.id,
      verdict: 'missing',
      body: 'Justify the rescaling.',
    });
    const query = {
      questionId,
      number: 1,
      expertise: '',
      problems: ['goldbach', 'falconer-plane', 'goldbach'],
      related: [],
    };
    const search = (intent: string, expertise = '') => service.gapPeers(host, id, { ...query, intent, expertise });
    expect(service.gapPeers(host, id, query)).toEqual([]);
    expect(() => search('unknown')).toThrow();
    expect(() => service.gapPeers(author, id, { ...query, intent: 'review' })).toThrow();
    const shared = search('collaborate');
    expect(shared.map(person => person.name)).toEqual(['Daria', 'Evan']);
    expect(shared[0]).toMatchObject({
      stepId: work.id,
      methods: ['scaling', 'energy'],
      additional: [{ stepId: second.id, methods: ['scaling'] }],
    });
    expect(JSON.stringify(shared)).not.toMatch(/Confidential|尺度变换|能量积分|Bruno|questionId/);
    expect(search('review')[0]).toMatchObject({ name: 'Evan', kind: 'review', stepId: root.id });
    expect(search('review', '能量积分').map(person => person.name)).toEqual(['Daria']);
    expect(search('review', '筛法')).toEqual([]);
    service.changeProof(outside, 'falconer-plane', { action: 'withdraw', id: second.id });
    expect(search('collaborate')[0]?.additional).toBeUndefined();
    prove(1, 'An entirely different argument.');
    expect(search('collaborate')).toEqual([]);
  });
  it('prioritizes an open objection over a title match without disclosing the objection', () => {
    const { service, host, outside, reviewer, id, questionId, act, prove, authorId } = team();
    act(host, {
      kind: 'add',
      title: 'Second moments',
      statement: 'Use a second moment.',
      assignee: authorId,
      dependsOn: [],
    });
    prove(1);
    act(reviewer, { kind: 'review', number: 1, verdict: 'changes', body: 'Secret constant: 需要一致估计。' });
    service.changeProof(outside, 'goldbach', {
      action: 'approach',
      title: 'An upper bound',
      body: 'Uniform estimates on short intervals.',
    });
    service.changeProof(outside, 'falconer-plane', {
      action: 'approach',
      title: 'Second moments',
      body: 'Compare the averages.',
    });
    const search = () =>
      service.gapPeers(host, id, {
        questionId,
        number: 1,
        intent: 'collaborate',
        expertise: '',
        problems: ['goldbach', 'falconer-plane'],
        related: [],
      });
    expect(search()[0]).toMatchObject({ reason: 'gap', methods: ['uniform'], problemId: 'goldbach' });
    expect(JSON.stringify(search())).not.toContain('Secret constant');
    prove(1, 'Updated argument.');
    expect(search()).toMatchObject([{ reason: 'lemma', problemId: 'falconer-plane' }]);
  });
  it('excludes former authors and active or completed reviewers of this version only', () => {
    const { service, host, author, outside, id, questionId, add, prove, act, reviewer, reviewerId } = team();
    add();
    const query = {
      questionId,
      number: 1,
      intent: 'review',
      expertise: 'rescaling',
      problems: ['goldbach'],
      related: [],
    };
    const matches = () => service.gapPeers(host, id, query).map(person => person.name);
    for (const actor of [outside, author])
      service.changeProof(actor, 'goldbach', { action: 'approach', title: '尺度变换', body: 'A public calculation.' });
    expect(matches()).toEqual([]);
    prove(1);
    act(host, { kind: 'assign', number: 1, assignee: reviewerId });
    act(reviewer, { kind: 'submit', number: 1, body: 'New argument.' });
    service.changeGroup(author, id, { action: 'leave' });
    expect(matches()).toEqual(['Daria']);
    const invite = { action: 'requestExternal', questionId, number: 1, version: 2, prompt: 'Check the constants.' };
    expect(() => service.changeGroup(host, id, { ...invite, handle: 'Bruno' })).toThrow();
    service.changeGroup(host, id, { ...invite, handle: 'Daria' });
    expect(matches()).toEqual([]);
    const reviewId = service.studyGroups(outside).externalInvitations![0]!.id;
    service.respondExternal(outside, id, reviewId, {
      action: 'review',
      verdict: 'support',
      body: 'Checked the constants.',
    });
    expect(matches()).toEqual([]);
    act(reviewer, { kind: 'submit', number: 1, body: 'Updated argument.' });
    expect(matches()).toEqual(['Daria']);
  });
  it('matches current public work across problems without disclosing private notes, and excludes invited people', async () => {
    const { service, host, author, reviewer, outside, id, questionId, add, prove } = team();
    add();
    prove(1, 'Private Kakeya proof');
    const path = '/api/community/groups/' + id + '/gap-peers';
    const query = {
      questionId,
      number: 1,
      expertise: '调和分析、Kakeya',
      problems: ['goldbach', 'falconer-plane'],
      related: [],
    };
    const read = (actor: typeof host, viaToken = false) =>
      handleCommunityRequest(service, {
        actor,
        path,
        method: 'POST',
        viaToken,
        body: async () => query,
        writable: false,
      });
    for (const actor of [author, reviewer, outside]) await expect(read(actor)).rejects.toThrow();
    await expect(read(host, true)).rejects.toThrow();
    const root = service.changeProof(author, 'falconer-plane', {
      action: 'approach',
      title: 'Kakeya estimates',
      body: 'Consider maximal functions.',
    }).steps[0]!;
    const step = service.changeProof(outside, 'falconer-plane', {
      action: 'reply',
      kind: 'lemma',
      parentId: root.id,
      body: 'A Kakeya maximal bound.',
    }).steps[1]!;
    service.changeProof(outside, 'goldbach', {
      action: 'approach',
      title: 'Kakeya problem',
      body: 'Public comparison.',
    });
    const result = await read(host);
    expect(result.body).toEqual([
      expect.objectContaining({
        name: 'Daria',
        kind: 'lemma',
        reason: 'expertise',
        term: 'Kakeya',
        stepId: step.id,
        problemId: 'falconer-plane',
      }),
    ]);
    expect(JSON.stringify(result.body)).not.toMatch(/Private|Alice|Bruno|Chen|questionId|owner/);
    service.changeGroup(host, id, { action: 'invite', handle: 'Daria' });
    expect((await read(host)).body).toEqual([]);
  });
  it('drops obsolete evidence, identifies reviews and handles name reassignment safely', () => {
    const { service, host, author, outside, id, questionId, add, board } = team();
    add();
    const query = { questionId, number: 1, expertise: '筛法', problems: ['goldbach'], related: [] };
    const find = () => service.gapPeers(host, id, query);
    const original = service.changeProof(outside, 'goldbach', {
      action: 'approach',
      title: 'Prime pairs',
      body: '筛法与素数分布。',
    }).steps[0]!;
    expect(find()[0]?.kind).toBe('approach');
    service.changeProof(outside, 'goldbach', {
      action: 'revise',
      id: original.id,
      summary: 'Change methods',
      body: '改用圆法。',
    });
    expect(find()).toEqual([]);
    const step = service
      .changeProof(author, 'goldbach', { action: 'approach', title: 'Counting', body: 'Count intervals.' })
      .steps.at(-1)!;
    service.changeProof(outside, 'goldbach', {
      action: 'review',
      id: step.id,
      verdict: 'missing',
      body: '筛法仍需处理奇偶障碍。',
    });
    const person = find()[0]!;
    expect(person).toMatchObject({ kind: 'review', stepId: step.id, name: 'Daria' });
    service.setProfile(outside, { handle: 'Diana' });
    const other = { key: '5'.repeat(64), account: true };
    service.setProfile(other, { handle: 'Daria' });
    const invite = {
      action: 'invite',
      handle: person.name,
      gap: {
        questionId,
        number: 1,
        recipientId: person.id,
        expertise: '筛法',
        generation: board()!.generation,
        paperGeneration: 0,
        progress: 'Partial estimate',
        obstacle: 'Parity',
      },
    };
    expect(() => service.changeGroup(host, id, invite)).toThrow();
    expect(service.studyGroups(other).groups).toEqual([]);
    expect(find()[0]?.name).toBe('Diana');
    service.changeProof(outside, 'goldbach', { action: 'withdrawReview', id: step.id, authorId: person.id });
    expect(find()).toEqual([]);
    service.changeGroup(host, id, { ...invite, handle: 'Diana' });
    expect(service.studyGroups(outside).groups[0]?.gapInvitation).not.toHaveProperty('recipientId');
  });
  it('keeps field and problem matches distinct and returns no unrelated candidates', () => {
    const { service, host, outside, id, questionId, add } = team();
    add();
    const query = { questionId, number: 1, expertise: '', problems: ['goldbach'], related: [] };
    const work = service.changeProof(outside, 'goldbach', {
      action: 'approach',
      title: 'Prime pairs',
      body: 'Compare prime counts.',
    }).steps[0]!;
    expect(service.gapPeers(host, id, query)).toEqual([]);
    expect(service.gapPeers(host, id, { ...query, source: 'goldbach' })[0]?.reason).toBe('problem');
    expect(service.gapPeers(host, id, { ...query, related: ['goldbach'] })[0]?.reason).toBe('field');
    service.changeProof(outside, 'goldbach', { action: 'withdraw', id: work.id });
    expect(service.gapPeers(host, id, { ...query, source: 'goldbach' })).toEqual([]);
  });
});

describe('targeted gap invitations', () => {
  it('shares only the reviewed brief with the named guest, leaving access and assignment separate', () => {
    const { host, author, reviewer, outside, id, questionId, service, storage, board, add, prove, authorId } = team();
    add();
    prove(1, 'Unpublished private proof');
    const gap = {
      questionId,
      number: 1,
      generation: board()!.generation,
      paperGeneration: 0,
      progress: 'Reduced to one interval.',
      obstacle: 'Can the exponent vary?',
      expertise: 'Uniform bounds',
    };
    const invite = { action: 'invite', handle: 'Daria', gap };
    for (const actor of [author, reviewer, outside]) expect(() => service.changeGroup(actor, id, invite)).toThrow();
    for (const invalid of [
      { number: 2 },
      { generation: 0 },
      { paperGeneration: 1 },
      { obstacle: ' ' },
      { title: 'Forged' },
    ])
      expect(() => service.changeGroup(host, id, { ...invite, gap: { ...gap, ...invalid } })).toThrow();
    service.changeGroup(host, id, invite);
    expect(() => service.changeGroup(host, id, invite)).toThrow();
    const restored = new WebCommunity(storage);
    const brief = restored.studyGroups(outside).groups[0]?.gapInvitation!;
    expect(brief).toMatchObject({ questionId, number: 1, title: 'Estimate', version: 1, obstacle: gap.obstacle });
    expect(JSON.stringify(brief)).not.toMatch(/Unpublished|Prove it|generation|authorId/);
    expect(restored.studyGroup(host, id).invitations?.[0]?.gapInvitation).toEqual(brief);
    expect(restored.studyGroup(reviewer, id).invitations).toBeUndefined();
    expect(restored.studyGroups(reviewer).groups[0]?.gapInvitation).toBeUndefined();
    expect(() => restored.studyGroup(outside, id, questionId)).toThrow();
    expect(() => restored.changeGroup(outside, id, { action: 'respond', accept: true })).toThrow();
    restored.changeGroup(outside, id, { action: 'respond', accept: true, invitationId: brief.invitationId });
    const joined = restored.studyGroup(outside, id, questionId);
    expect(joined.question?.board?.lemmas[0]?.assignee?.id).toBe(authorId);
    expect(joined.role).toBe('member');
    expect(joined.gapInvitation).toBeUndefined();
    expect(() => restored.changeGroup(host, id, { action: 'withdrawGap', invitationId: brief.invitationId })).toThrow();
    expect(restored.studyGroup(outside, id).role).toBe('member');
  });
  it('prevents a stale decision from accepting a replacement invitation, and excludes closed work', () => {
    const { host, reviewer, outside, id, questionId, service, board, add, prove, confirm } = team();
    add();
    prove(1);
    const send = () =>
      service.changeGroup(host, id, {
        action: 'invite',
        handle: 'Daria',
        gap: {
          questionId,
          number: 1,
          generation: board()!.generation,
          paperGeneration: 0,
          expertise: 'Analysis',
          progress: 'Known bound',
          obstacle: 'Check the constant',
        },
      });
    const pending = () => service.studyGroups(outside).groups[0]?.gapInvitation?.invitationId;
    send();
    const invitationId = pending();
    expect(() => service.changeGroup(reviewer, id, { action: 'withdrawGap', invitationId })).toThrow();
    service.changeGroup(host, id, { action: 'withdrawGap', invitationId });
    expect(pending()).toBeUndefined();
    send();
    const member = service.studyGroup(host, id).invitations![0]!.id;
    expect(() => service.changeGroup(host, id, { action: 'remove', member })).toThrow();
    expect(() => service.changeGroup(host, id, { action: 'withdrawGap', invitationId })).toThrow();
    expect(pending()).toBeDefined();
    expect(pending()).not.toBe(invitationId);
    expect(() => service.changeGroup(outside, id, { action: 'respond', accept: true, invitationId })).toThrow();
    service.changeGroup(outside, id, { action: 'respond', accept: false, invitationId: pending() });
    expect(service.studyGroups(outside).groups).toEqual([]);
    confirm(1);
    expect(() => send()).toThrow();
  });
});

describe('proof gap map', () => {
  it('counts a shared bottleneck once and moves the review frontier as proofs are confirmed', () => {
    const { add, prove, confirm, board, host, author, service, id } = team();
    const map = (actor: typeof host) => teamGaps(board()!.lemmas, [], service.studyGroup(actor, id).members);
    add();
    add([1]);
    add([1]);
    add([2, 3]);
    for (const number of [1, 2, 3, 4]) prove(number);
    expect(map(host).items[0]).toMatchObject({ affected: 3, task: 'review' });
    expect(map(host).nodes[3]?.waiting).toEqual([1]);
    expect(map(host).blocked).toBe(3);
    expect(gapSelection(map(host), 'blocked', 4).trail).toEqual(new Set([1, 2, 3, 4]));
    expect(gapSelection(map(host), 'mine', 4).focus?.lemma.number).toBe(1);
    expect(map(author).items.some(item => item.mine)).toBe(false);
    confirm(1);
    expect(map(host).nodes[3]?.waiting).toEqual([2, 3]);
    expect(gapSelection(map(host), 'blocked', 4).trail).toEqual(new Set([2, 3, 4]));
    expect(gapSelection(map(host), 'all', 2).trail).toEqual(new Set([2, 4]));
    for (const number of [2, 3, 4]) confirm(number);
    expect(map(host).items).toEqual([]);
    prove(1, 'Revised estimate');
    expect(map(host).nodes[3]).toMatchObject({ status: 'recheck', waiting: [1], mine: false });
  });

  it('keeps a discussion separate from eligibility and changes the recipient when the proof changes', () => {
    const { add, prove, confirm, question, service, id, host, author, write } = paperTeam();
    const map = (actor: typeof host) => {
      const source = question();
      return teamGaps(source.board!.lemmas, source.paper?.threads ?? [], service.studyGroup(actor, id).members);
    };
    add();
    add([1]);
    prove(1, 'Bound $C$.');
    confirm(1);
    prove(2);
    const ask = { kind: 'ask', section: 1, version: 1, start: 6, end: 9, quote: '$C$', body: 'Uniform?' };
    write(host, { ...ask, target: 'proof' });
    write(host, { ...ask, target: 'lemma' });
    expect(map(host)).toMatchObject({ blocked: 0, unresolved: 1 });
    expect(map(host).nodes[1]?.task).toBe('review');
    expect(map(author).nodes[0]?.mine).toBe(true);
    const answer = { kind: 'answer', number: 2, body: 'For a fixed parameter.' };
    write(author, answer);
    expect(map(host).nodes[0]?.discussions[0]).toMatchObject({ mine: true, answered: true });
    prove(1, 'Bound $C_t$.');
    expect(map(author).nodes[0]?.discussions[0]).toMatchObject({ mine: true, answered: false });
    write(author, answer);
    write(host, { kind: 'resolve', number: 2, body: 'Checked.' });
    expect(map(host).unresolved).toBe(0);
  });
});

describe('research group consensus', () => {
  it('separates an open question, an independent opinion and an actual resolution from a proof review', () => {
    const { add, prove, confirm, write, host, author, reviewer, question } = paperTeam();
    add();
    prove(1, 'Bound at a fixed scale.');
    confirm(1);
    const snapshot = () => {
      const current = question();
      return groupConsensus(current.board!.lemmas, current.paper?.threads ?? [])[0]!;
    };
    const reply = (actor: typeof host, kind: string) => write(actor, { kind, body: 'Check scale', number: 1 });
    expect(snapshot().state).toBe('reviewed');
    write(host, {
      kind: 'ask',
      target: 'lemma',
      section: 1,
      version: 1,
      start: 0,
      end: 5,
      quote: 'Bound',
      body: 'Uniform?',
    });
    expect(snapshot()).toMatchObject({ status: 'confirmed', state: 'discussion' });
    reply(author, 'answer');
    reply(host, 'consult');
    expect(snapshot().issues[0]?.turn).toBe('independent');
    const checks = () => teamConnections(question(), [], '#research').filter(item => item.kind === 'independent');
    expect(checks()).toEqual([]);
    reply(reviewer, 'support');
    expect(checks()).toMatchObject([
      { actor: { name: 'Chen' }, peer: { name: 'Bruno' }, href: '#research@annotation-1' },
    ]);
    expect(snapshot()).toMatchObject({ state: 'discussion', issues: [{ turn: 'verify' }] });
    reply(host, 'followup');
    expect(snapshot().state).toBe('discussion');
    reply(author, 'answer');
    reply(host, 'consult');
    reply(reviewer, 'dispute');
    expect(snapshot().state).toBe('disputed');
    prove(1, 'New estimate.');
    expect(snapshot()).toMatchObject({ state: 'discussion', status: 'review', issues: [{ turn: 'answer' }] });
    reply(author, 'answer');
    reply(host, 'resolve');
    expect(snapshot().state).toBe('pending');
    confirm(1);
    expect(snapshot().state).toBe('reviewed');
  });
  it('traces shared descendants once and keeps proof comments distinct from editorial notes', () => {
    const { add, prove, confirm, host, author, question, write } = paperTeam();
    for (const deps of [[], [1], [1], [2, 3]]) {
      add(deps);
      const number = question().board!.lemmas.length;
      prove(number, 'Bound for this scale.');
      confirm(number);
    }
    const ask = { kind: 'ask', section: 1, version: 1, start: 0, end: 5, quote: 'Bound', body: 'Clarify.' };
    write(author, { kind: 'edit', section: 1, body: 'Bound in the caption.' });
    write(host, { ...ask, target: 'note' });
    write(host, { ...ask, target: 'proof' });
    const current = question();
    const nodes = groupConsensus(current.board!.lemmas, current.paper!.threads!);
    const focus = consensusFocus(nodes, 0)!;
    expect(focus.issues.map(issue => issue.thread.target)).toEqual(['proof']);
    expect(focus.impact.map(item => item.lemma.number)).toEqual([2, 3, 4]);
    expect(nodes.slice(1).every(node => node.state === 'reviewed')).toBe(true);
    expect(consensusFocus(nodes, 3)?.lemma.number).toBe(3);
  });
});

describe('continuation review', () => {
  it('retains exact passage anchors across insertions, removals and repeated paragraphs', () => {
    const before = ['Start', 'Repeated', 'Drop', 'Repeated', 'End'];
    const after = ['New', 'Start', 'Repeated', 'Repeated', 'End'];
    const { rows } = comparePassages(before.join('\r\n \r\n'), after.join('\n\n'));
    expect(rows.map(row => [row.before?.step, row.after?.step])).toEqual([
      [undefined, 1],
      [1, 2],
      [2, 3],
      [3, undefined],
      [4, 4],
      [5, 5],
    ]);
    expect(rows.filter(row => !row.changes.unchanged).map(row => row.after?.text ?? row.before?.text)).toEqual([
      'New',
      'Drop',
    ]);
  });
  it('marks the entire altered formula, preserving equal text around it', () => {
    const { rows } = comparePassages('假设 $a<b$ 成立。', '假设 $a\\le b$ 成立。');
    const { before, after, changes } = rows[0]!;
    expect(changes).toMatchObject({ oldMath: 1, newMath: 1 });
    expect(changes.removed.map(mark => before!.text.slice(mark.start, mark.end))).toEqual(['$a<b$']);
    expect(changes.added.map(mark => after!.text.slice(mark.start, mark.end))).toEqual(['$a\\le b$']);
  });
  it('keeps both sides readable without inventing matches when one paragraph becomes two', () => {
    const { rows } = comparePassages('Old.\n\nKeep.', 'One.\n\nTwo.\n\nKeep.');
    expect(rows.filter(row => row.before && row.after).map(row => row.after!.text)).toEqual(['Keep.']);
    expect(rows.filter(row => row.after).map(row => row.after!.step)).toEqual([1, 2, 3]);
  });
  it('parses branch links independently of the current proof version and rejects invalid route numbers', () => {
    const base = '#research-G0123456789abcdef-Q0123456789abcdef@routes-3';
    expect(deskTarget(base + '/branch-40')).toMatchObject({ base, number: 3, branch: 40 });
    for (const bad of ['0', '41', '02', '1/draft']) expect(deskTarget(base + '/branch-' + bad)).toBeUndefined();
  });
});

describe('parallel lemma routes', () => {
  function routes() {
    const context = team();
    const { add, act, host, author } = context;
    add();
    act(host, { kind: 'propose', number: 1, title: 'Averaging', body: 'Estimate by moments.' });
    act(author, { kind: 'propose', number: 1, title: 'Endpoints', body: 'Bound the exceptional set.' });
    const merge = { kind: 'submit', number: 1, routes: [1, 2], body: 'Average, then control the endpoints.' };
    const challenge = { kind: 'challenge', number: 1, route: 1, body: 'Uniform in the parameter?' };
    const answer = { kind: 'answerRoute', number: 1, route: 1, challenge: 1, body: 'The parameter is fixed.' };
    const resolve = { kind: 'resolveRoute', number: 1, route: 1, challenge: 1 };
    return { ...context, merge, challenge, answer, resolve };
  }
  it('keeps simultaneous challenges distinct and moves replies to their questioners', () => {
    const { host, reviewer, author, outside, service, act, challenge, answer, resolve } = routes();
    const queue = (viewer: typeof host, ids: string[] = []) =>
      service.collaborationDesk(viewer, ids).items.filter(item => item.target === 'routes');
    act(reviewer, challenge);
    act(author, { ...challenge, body: 'Which exponent?' });
    const [first, second] = queue(host).sort((left, right) => left.challenge! - right.challenge!);
    expect(first!.id).not.toBe(second!.id);
    expect(deskTarget(deskLink(second!))?.exchange).toBe('der-issue-1-2');
    expect(queue(host, [first!.id]).find(item => item.id === second!.id)?.read).toBe(false);
    expect(queue(outside)).toEqual([]);
    act(host, answer);
    expect(queue(reviewer)[0]).toMatchObject({ kind: 'verifyRoute', challenge: 1 });
    expect(queue(host)).toMatchObject([{ kind: 'replyRoute', challenge: 2 }]);
    act(reviewer, resolve);
    expect(queue(reviewer)).toEqual([]);
    act(author, { kind: 'submit', number: 1, body: 'A separate proof.' });
    expect(queue(host)).toEqual([]);
  });
  const note = {
    kind: 'compareRoutes',
    number: 1,
    left: 1,
    right: 2,
    leftStep: 1,
    rightStep: 1,
    relation: 'missing',
    body: 'We still need a uniform moment estimate.',
  };
  it('keeps passage references through the reply, verification and archive without changing route-wide questions', () => {
    const { act, board, host, author, reviewer, challenge, answer, resolve, service, merge } = routes();
    act(author, { ...note, left: 2, right: 1 });
    act(reviewer, { ...challenge, step: 1, comparison: 1 });
    act(author, challenge);
    const tasks = (viewer: typeof host) =>
      service.collaborationDesk(viewer, []).items.filter(item => item.target === 'routes');
    expect(tasks(host).find(item => item.challenge === 1)).toMatchObject({ step: 1, kind: 'replyRoute' });
    expect(tasks(host).find(item => item.challenge === 2)?.step).toBeUndefined();
    expect(() => act(author, answer)).toThrow();
    act(host, answer);
    expect(tasks(reviewer)).toMatchObject([{ step: 1, kind: 'verifyRoute', challenge: 1 }]);
    expect(() => act(author, resolve)).toThrow();
    act(reviewer, resolve);
    expect(() => act(author, merge)).toThrow();
    act(host, { ...answer, challenge: 2 });
    act(author, { ...resolve, challenge: 2 });
    act(author, merge);
    const issues = board()!.lemmas[0]!.routes![0]!.challenges;
    expect(issues[0]).toMatchObject({
      step: 1,
      comparison: 1,
      answer: { body: answer.body },
      resolvedAt: expect.any(String),
    });
    expect(issues[1]?.step).toBeUndefined();
    expect(tasks(reviewer)).toEqual([]);
  });
  it('rejects missing paragraphs and mismatched annotations before recording a question', () => {
    const { act, host, reviewer, author, challenge, board, merge } = routes();
    act(host, { kind: 'propose', number: 1, title: 'Cases', body: 'First.\n\nSecond.' });
    act(author, { ...note, left: 3, leftStep: 2 });
    for (const fields of [
      { step: 2 },
      { comparison: 1 },
      { step: 1, comparison: 1 },
      { route: 3, step: 1, comparison: 1 },
      { step: 1, comparison: 2 },
    ]) {
      expect(() => act(reviewer, { ...challenge, ...fields })).toThrow();
    }
    expect(board()!.lemmas[0]!.routes!.every(route => !route.challenges.length)).toBe(true);
    act(reviewer, { ...challenge, route: 3, step: 2, comparison: 1 });
    act(author, merge);
    expect(() => act(reviewer, { ...challenge, route: 3, step: 2, comparison: 1 })).toThrow();
  });
  it('maps reversed notes to their original paragraphs and isolates the current proof version', () => {
    const { act, host, reviewer, author, board, challenge, merge } = routes();
    act(reviewer, { kind: 'propose', number: 1, title: 'Another approach', body: 'First step.\r\n \r\nSecond step.' });
    act(reviewer, { ...note, right: 3, rightStep: 2 });
    act(author, challenge);
    const plan = derivationPlan(board()!.lemmas[0]!);
    expect(plan.byId.get(1)?.unresolved).toBe(1);
    expect(pairNotes(plan.notes, 3, 1)).toMatchObject([{ first: 2, second: 1, note: { author: { name: 'Chen' } } }]);
    expect(pairNotes(plan.notes, 1, 2)).toEqual([]);
    act(author, { ...merge, routes: [2] });
    act(host, { kind: 'propose', number: 1, title: 'Next version', body: 'Use the new hypothesis.' });
    const next = derivationPlan(board()!.lemmas[0]!);
    expect(next.notes).toEqual([]);
    expect(next.lanes.map(lane => lane.route.number)).toEqual([4]);
    expect(stagePassages(board()!.lemmas[0]!, [{ route: 1, step: 1 }])).toBeUndefined();
  });
  it('appends a passage once without replacing shared edits or bypassing an unresolved challenge', () => {
    const { act, host, author, reviewer, board, challenge } = routes();
    act(reviewer, { kind: 'saveAssembly', number: 1, blocks: [{ route: 2, step: 1, body: 'Revised premise.' }] });
    act(author, challenge);
    const lemma = board()!.lemmas[0]!;
    const next = stagePassages(lemma, [
      { route: 2, step: 1 },
      { route: 1, step: 1 },
      { route: 1, step: 1 },
    ])!;
    expect(next).toMatchObject([
      { route: 2, body: 'Revised premise.', editors: [{ name: 'Chen' }] },
      { route: 1, body: 'Estimate by moments.' },
    ]);
    expect(lemma.assembly!.blocks).toHaveLength(1);
    expect(stagePassages(lemma, [{ route: 2, step: 9 }])).toBeUndefined();
    act(host, {
      kind: 'saveAssembly',
      number: 1,
      blocks: next.map(({ route, step, body }) => ({ route, step, body })),
    });
    expect(() => act(author, { kind: 'submitAssembly', number: 1 })).toThrow();
  });
  it('binds group comparisons to existing paragraphs on two current routes and enforces generation checks', () => {
    const { act, host, author, reviewer, board, outside, merge } = routes();
    const generation = board()!.generation;
    expect(() => act(outside, note)).toThrow();
    for (const invalid of [
      { right: 1 },
      { left: 3 },
      { leftStep: 2 },
      { rightStep: 0 },
      { relation: 'accepted' },
      { author: { name: 'Bruno' } },
      { body: ' ' },
    ])
      expect(() => act(host, { ...note, ...invalid })).toThrow();
    expect(board()!.generation).toBe(generation);
    act(reviewer, note);
    expect(() => act(reviewer, { ...note, left: 2, right: 1 })).toThrow();
    expect(() => act(host, note, generation)).toThrow();
    act(author, merge);
    act(host, { kind: 'propose', number: 1, title: 'New draft', body: 'New material.' });
    expect(() => act(host, { ...note, left: 3 })).toThrow();
  });
  it('retains the source steps after merging without granting authorship or publishing group notes', () => {
    const { act, host, author, reviewer, board, storage, id, questionId, merge, confirm } = routes();
    act(author, {
      kind: 'propose',
      number: 1,
      title: 'Partition',
      body: 'Split the interval.\r\n \r\nUse the endpoint estimate.',
    });
    act(reviewer, { ...note, right: 3, rightStep: 2, relation: 'bridge' });
    act(author, merge);
    confirm(1);
    const saved = new WebCommunity(storage).studyGroup(host, id, questionId).question!;
    const lemma = saved.board!.lemmas[0]!;
    expect(lemma.comparisons).toMatchObject([
      { author: { name: 'Chen' }, left: 1, right: 3, rightStep: 2, relation: 'bridge', body: note.body },
    ]);
    expect(proofAuthors(lemma, lemma.versions[0]!).map(person => person.name)).not.toContain('Chen');
    expect(board()!.lemmas[0]!.routes![0]!.challenges).toHaveLength(0);
    expect(paperLatex(saved, 'en')).not.toContain(note.body);
  });
  const first = { route: 1, step: 1, body: 'Estimate by moments.' };
  const second = { route: 2, step: 1, body: 'Bound the exceptional set.' };
  const draft = { kind: 'saveAssembly', number: 1, blocks: [first, second] };
  const submitDraft = { kind: 'submitAssembly', number: 1 };
  function withRemoval() {
    const context = routes();
    const { act, host, reviewer, author } = context;
    act(host, {
      kind: 'propose',
      number: 1,
      title: 'Uniformity',
      body: 'Start.\n\nAssume compactness.\n\nTake the maximum.',
    });
    act(author, { kind: 'submit', number: 1, routes: [2], body: 'First proof.' });
    act(reviewer, {
      kind: 'propose',
      number: 1,
      title: 'Short proof',
      body: 'Start.\n\nTake the maximum.',
      continuation: { route: 3, summary: 'Remove the compactness hypothesis.' },
    });
    return context;
  }
  it('keeps a source question distinct from the renumbered revision through reply, verification and submission', () => {
    const { act, host, author, reviewer, challenge, answer, resolve, service, board } = withRemoval();
    const tasks = (viewer: typeof host) =>
      service.collaborationDesk(viewer, []).items.filter(item => item.target === 'routes');
    act(host, { ...challenge, route: 4, sourceStep: 2, body: 'Why is compactness unnecessary?' });
    act(author, { ...challenge, route: 4, step: 2, body: 'Does the maximum exist?' });
    const source = tasks(reviewer).find(item => item.challenge === 1)!;
    expect(source).toMatchObject({ route: 4, sourcePassage: { route: 3, step: 2 }, kind: 'replyRoute' });
    expect(source.step).toBeUndefined();
    expect(deskTarget(deskLink(source))?.exchange).toBe('der-issue-4-1');
    expect(tasks(reviewer).find(item => item.challenge === 2)?.sourcePassage).toBeUndefined();
    act(reviewer, { ...answer, route: 4, challenge: 2 });
    act(author, { ...resolve, route: 4, challenge: 2 });
    act(reviewer, { ...answer, route: 4, body: 'The parameter set is finite.' });
    expect(tasks(host)).toMatchObject([{ kind: 'verifyRoute', sourcePassage: { route: 3, step: 2 } }]);
    const submit = { kind: 'submit', number: 1, routes: [4], body: 'Take the maximum over a finite set.' };
    expect(() => act(author, submit)).toThrow();
    expect(() => act(author, { ...resolve, route: 4 })).toThrow();
    act(host, { ...resolve, route: 4 });
    act(author, submit);
    const stored = board()!.lemmas[0]!.routes!;
    expect(stored[2]!.challenges).toEqual([]);
    expect(stored[3]!.challenges).toMatchObject([
      { sourceStep: 2, resolvedAt: expect.any(String) },
      { step: 2, resolvedAt: expect.any(String) },
    ]);
    expect(tasks(host)).toEqual([]);
  });
  it('keeps follow-ups on the same source, rotates unread tasks and blocks submission until the last reply is verified', () => {
    const { act, host, author, reviewer, challenge, answer, resolve, service, storage, id, questionId } = withRemoval();
    const task = (viewer: typeof host, seen: string[] = []) =>
      service.collaborationDesk(viewer, seen).items.find(item => item.target === 'routes' && item.challenge === 1);
    const progress = (viewer: typeof host) => {
      const group = service.studyGroup(viewer, id, questionId);
      const question = group.question!;
      return progressAtlas(teamGaps(question.board!.lemmas, [], group.members), group, question).nodes[0]!;
    };
    const submit = { kind: 'submit', number: 1, routes: [4], body: 'Use the finite parameter set.' };
    act(host, { ...challenge, route: 4, sourceStep: 2 });
    const first = task(reviewer)!;
    expect(task(reviewer, [first.id])?.read).toBe(true);
    act(reviewer, { ...answer, route: 4 });
    const verification = task(host)!;
    expect(task(host, [verification.id])?.read).toBe(true);
    const followUp = { kind: 'followUpRoute', number: 1, route: 4, challenge: 1, body: 'But how many parameters?' };
    act(host, followUp);
    expect(task(host)).toBeUndefined();
    const next = task(reviewer)!;
    expect(next).toMatchObject({
      kind: 'replyRoute',
      read: false,
      challengeRound: 2,
      sourcePassage: { route: 3, step: 2 },
    });
    expect(next.id).not.toBe(first.id);
    expect(deskLink(next)).toBe(deskLink(first));
    expect(progress(reviewer)).toMatchObject({ mine: 'answer', unresolved: 1 });
    expect(progress(host).mine).not.toBe('resolve');
    expect(() => act(host, { ...resolve, route: 4 })).toThrow();
    expect(() => act(author, submit)).toThrow();
    act(reviewer, { ...answer, route: 4, body: 'Only two parameters occur.' });
    expect(task(host)).toMatchObject({ kind: 'verifyRoute', read: false, challengeRound: 2 });
    expect(progress(host)).toMatchObject({ mine: 'resolve', unresolved: 1 });
    expect(task(reviewer)).toBeUndefined();
    expect(() => act(author, submit)).toThrow();
    act(host, { ...resolve, route: 4 });
    expect(task(host)).toBeUndefined();
    act(author, submit);
    const saved = new WebCommunity(storage).studyGroup(host, id, questionId).question!.board!;
    expect(saved.lemmas[0]!.routes![3]!.challenges).toMatchObject([
      {
        body: challenge.body,
        sourceStep: 2,
        answer: { body: answer.body },
        followUps: [{ body: followUp.body, answer: { body: 'Only two parameters occur.' } }],
        resolvedAt: expect.any(String),
      },
    ]);
  });
  it('only allows the original questioner to follow up once per reply on a live, unresolved challenge', () => {
    const { host, reviewer, author, outside, act, board, challenge, answer, resolve, merge } = routes();
    const ask = { ...answer, kind: 'followUpRoute', body: 'Does this cover the endpoint?' };
    act(reviewer, challenge);
    expect(() => act(reviewer, ask)).toThrow();
    act(host, answer);
    const before = board()!.generation;
    for (const actor of [host, author, outside]) expect(() => act(actor, ask)).toThrow();
    for (const fields of [{ body: '  ' }, { body: 'x'.repeat(2001) }, { step: 1 }, { challenge: 2 }])
      expect(() => act(reviewer, { ...ask, ...fields })).toThrow();
    expect(board()!.generation).toBe(before);
    act(reviewer, ask);
    expect(() => act(reviewer, ask)).toThrow();
    expect(() => act(author, answer)).toThrow();
    act(host, answer);
    expect(() => act(reviewer, resolve, before)).toThrow();
    expect(() => act(reviewer, ask, before)).toThrow();
    expect(() => act(host, answer)).toThrow();
    act(reviewer, resolve);
    expect(() => act(reviewer, ask)).toThrow();
    act(author, merge);
    expect(() => act(reviewer, ask)).toThrow();
  });
  it('bounds discussion growth without preventing resolution at the limit', () => {
    const { host, reviewer, act, challenge, answer, resolve } = routes();
    const ask = { ...answer, kind: 'followUpRoute' };
    act(reviewer, challenge);
    act(host, answer);
    for (let index = 1; index < routeRoundLimit; index++) {
      act(reviewer, { ...ask, body: 'What about case ' + index + '?' });
      act(host, answer);
    }
    expect(() => act(reviewer, ask)).toThrow();
    act(reviewer, resolve);
  });
  it('rejects ambiguous, missing and unrelated original passages without creating a question', () => {
    const { act, host, author, reviewer, challenge, board } = withRemoval();
    act(author, { kind: 'propose', number: 1, title: 'Direct', body: 'No source.' });
    const ask = { ...challenge, route: 4, sourceStep: 2 };
    const generation = board()!.generation;
    for (const fields of [
      { sourceStep: 0 },
      { sourceStep: 4 },
      { step: 2 },
      { comparison: 1 },
      { route: 5 },
      { route: 3 },
    ])
      expect(() => act(host, { ...ask, ...fields })).toThrow();
    expect(() => act(reviewer, ask)).toThrow();
    expect(board()!.generation).toBe(generation);
    act(host, { ...ask, sourceStep: 3 });
    expect(board()!.lemmas[0]!.routes![3]!.challenges[0]?.sourceStep).toBe(3);
  });
  it('preserves old branches and credits the source only when the continuation is adopted', () => {
    const { act, board, author, reviewer, host } = routes();
    act(author, { kind: 'submit', number: 1, routes: [2], body: 'Endpoint argument.' });
    const before = board()!.lemmas[0]!;
    const continuation = { route: 1, summary: 'Use the fourth moment instead.' };
    act(reviewer, {
      kind: 'propose',
      number: 1,
      title: 'Refinement',
      body: 'Control the fourth moment.',
      continuation,
    });
    const working = board()!.lemmas[0]!;
    expect(working.routes![0]).toEqual(before.routes![0]);
    expect(working.routes![2]).toMatchObject({ base: 1, continuation, author: { name: 'Chen' }, challenges: [] });
    expect(proofAuthors(working, working.versions[0]!).map(writer => writer.name)).toEqual(['Bruno']);
    act(reviewer, { ...draft, blocks: [{ route: 3, step: 1, body: 'Control the fourth moment.' }] });
    act(author, submitDraft);
    const submitted = board()!.lemmas[0]!;
    expect(
      proofAuthors(submitted, submitted.versions[1]!)
        .map(writer => writer.name)
        .sort(),
    ).toEqual(['Alice', 'Bruno', 'Chen']);
    expect(() => act(host, { kind: 'review', number: 1, verdict: 'confirmed', body: 'Checked.' })).toThrow();
  });
  it('rejects invalid continuation sources, blocked routes, stale edits and verbatim copies', () => {
    const { act, board, host, author, reviewer, challenge } = routes();
    const retry = {
      kind: 'propose',
      number: 1,
      title: 'Bound',
      body: 'Improved estimate.',
      continuation: { route: 1, summary: 'Specify the constant.' },
    };
    expect(() => act(reviewer, retry)).toThrow();
    act(host, { kind: 'propose', number: 1, title: 'Alternative', body: 'Split by scales.' });
    act(reviewer, challenge);
    act(author, { kind: 'submit', number: 1, body: 'First proof.', routes: [2] });
    for (const route of [1, 2, 40])
      expect(() => act(reviewer, { ...retry, continuation: { ...retry.continuation, route } })).toThrow();
    const valid = { ...retry, continuation: { ...retry.continuation, route: 3 } };
    expect(() => act(reviewer, { ...valid, body: 'Split   by scales.' })).toThrow();
    expect(() => act(reviewer, { ...valid, continuation: { route: 3, summary: ' ' } })).toThrow();
    expect(() => act(reviewer, valid, board()!.generation - 1)).toThrow();
    expect(board()!.lemmas[0]!.routes).toHaveLength(3);
  });
  it('keeps multi-generation source credit unique, including a returning contributor', () => {
    const { act, board, host, author, reviewer } = routes();
    const submit = (body: string, routes?: number[]) => act(author, { kind: 'submit', number: 1, body, routes });
    submit('First.');
    act(reviewer, {
      kind: 'propose',
      number: 1,
      title: 'Second moment',
      body: 'Second.',
      continuation: { route: 1, summary: 'Change exponent.' },
    });
    submit('Alternative.');
    act(host, {
      kind: 'propose',
      number: 1,
      title: 'Fourth moment',
      body: 'Fourth.',
      continuation: { route: 3, summary: 'Improve the estimate.' },
    });
    submit('Final estimate.', [4]);
    const lemma = board()!.lemmas[0]!;
    expect(
      proofAuthors(lemma, lemma.versions[2]!)
        .map(writer => writer.name)
        .sort(),
    ).toEqual(['Alice', 'Bruno', 'Chen']);
  });
  it('keeps draft attribution separate from the routes actually submitted', () => {
    const { act, board, host, reviewer, author } = routes();
    act(reviewer, { ...draft, blocks: [second, { ...first, body: 'Revised estimate.' }] });
    const live = proofLineage(board()!.lemmas[0]!)[0]!;
    expect(live.key).toBe('draft');
    expect(live.branches[0]?.passages[0]).toMatchObject({
      position: 2,
      original: first.body,
      block: { editors: [{ name: 'Chen' }] },
    });
    act(author, { kind: 'submit', number: 1, routes: [2], body: 'An endpoint proof.' });
    act(host, { kind: 'propose', number: 1, title: 'New estimate', body: 'After the first submission.' });
    const [submitted, next] = proofLineage(board()!.lemmas[0]!);
    expect(submitted?.branches.map(branch => branch.included)).toEqual([false, true]);
    expect(submitted?.blocks).toEqual([]);
    expect(submitted?.authors.map(person => person.name)).toEqual(['Bruno']);
    expect(next?.branches.map(branch => branch.route.number)).toEqual([3]);
    expect(next?.draft).toBeUndefined();
  });
  it('traces an assembled proof back to its exact sources after a later independent version', () => {
    const { act, board, author, reviewer } = routes();
    act(reviewer, { ...draft, blocks: [second, { ...first, body: 'Revised estimate.' }] });
    act(author, submitDraft);
    act(author, { kind: 'submit', number: 1, body: 'A different proof.' });
    const lineage = proofLineage(board()!.lemmas[0]!);
    expect(lineage.map(stage => stage.key)).toEqual(['v1', 'v2']);
    expect(lineage[0]?.branches[0]?.passages[0]).toMatchObject({
      position: 2,
      original: first.body,
      block: { body: 'Revised estimate.' },
    });
    expect(lineage[0]?.authors.map(person => person.name).sort()).toEqual(['Alice', 'Bruno', 'Chen']);
    expect(lineage[1]?.branches).toEqual([]);
    expect(lineage[1]?.authors.map(person => person.name)).toEqual(['Bruno']);
  });
  it('recognizes version links without confusing them with questions or review requests', () => {
    const base = '#research-G0123456789abcdef-Q0123456789abcdef@routes-3';
    for (const target of ['v1', 'v20', 'draft'])
      expect(deskTarget(base + '/' + target)).toMatchObject({ base, number: 3, evolution: target });
    for (const target of ['v0', 'v21', 'v01', 'v2/r1-1']) expect(deskTarget(base + '/' + target)).toBeUndefined();
  });
  it('saves an ordered group draft, preserves editing credit and requires the lead to submit exactly that draft', () => {
    const { act, host, author, reviewer, outside, storage, id, questionId, board } = routes();
    expect(() => act(outside, draft)).toThrow();
    expect(() => act(author, submitDraft)).toThrow();
    act(host, draft);
    const before = board()!.generation;
    act(reviewer, { ...draft, blocks: [second, { ...first, body: 'Apply the second moment estimate.' }] });
    expect(() => act(host, draft, before)).toThrow();
    expect(() => act(host, submitDraft)).toThrow();
    expect(() => act(author, { ...submitDraft, body: 'Replace the proof' })).toThrow();
    const saved = new WebCommunity(storage).studyGroup(host, id, questionId).question!.board!.lemmas[0]!;
    expect(saved.versions).toHaveLength(0);
    expect(saved.assembly!.editor.name).toBe('Chen');
    act(author, submitDraft);
    const lemma = board()!.lemmas[0]!;
    expect(lemma.assembly).toBeUndefined();
    expect(lemma.versions[0]).toMatchObject({
      routes: [2, 1],
      body: 'Bound the exceptional set.\n\nApply the second moment estimate.',
      reviews: [],
    });
    expect(
      proofAuthors(lemma, lemma.versions[0]!)
        .map(person => person.name)
        .sort(),
    ).toEqual(['Alice', 'Bruno', 'Chen']);
    expect(() => act(reviewer, { kind: 'review', number: 1, verdict: 'confirmed', body: 'OK' })).toThrow();
  });
  it('routes a full-team assembly to outside review without sharing the workspace or turning a report into signoff', () => {
    const { act, host, author, reviewer, service, id, questionId, outside, board } = routes();
    act(reviewer, { ...draft, blocks: [first, { ...second, body: 'Explicit endpoint estimate.' }] });
    act(author, submitDraft);
    const state = () => {
      const group = service.studyGroup(host, id, questionId);
      return reviewHandoff(board()!.lemmas[0]!, group.members, group.externalReviews ?? []);
    };
    expect(state()).toMatchObject({ noReader: true, eligible: 0, pending: 0, reports: 0 });
    const invite = {
      action: 'requestExternal',
      handle: 'Daria',
      questionId,
      number: 1,
      version: 1,
      focusStep: 2,
      prompt: 'Check the endpoint.',
    };
    expect(() => service.changeGroup(reviewer, id, invite)).toThrow();
    service.changeGroup(host, id, invite);
    expect(state().pending).toBe(1);
    const request = service.studyGroups(outside).externalInvitations![0]!;
    const packet = service.externalPacket(outside, id, request.id);
    expect(packet.focusStep).toBe(2);
    expect(JSON.stringify(packet)).not.toMatch(/blocks|assembly|routes|editors|Bruno|Chen|Bound the exceptional set/);
    service.respondExternal(outside, id, request.id, {
      action: 'review',
      verdict: 'dispute',
      body: 'The endpoint is excluded.',
    });
    expect(state()).toMatchObject({ noReader: true, pending: 0, reports: 1, disputed: true });
    expect(board()!.lemmas[0]!.versions[0]!.reviews).toEqual([]);
    act(author, { kind: 'submit', number: 1, body: 'Corrected endpoint.' });
    expect(state()).toMatchObject({ reports: 0, disputed: false, noReader: true });
  });
  it('carries a resolved removal to a chosen passage without replacing edits or changing proof credit', () => {
    const { act, host, author, reviewer, challenge, answer, resolve, board, id, questionId, storage } = withRemoval();
    const revision = { route: 4, step: 1, body: 'Start with a finite set.' };
    act(author, { ...draft, blocks: [revision] });
    act(host, { ...challenge, route: 4, sourceStep: 2 });
    act(reviewer, { ...answer, route: 4 });
    act(host, { ...answer, route: 4, kind: 'followUpRoute', body: 'Why a finite set?' });
    act(reviewer, { ...answer, route: 4, body: 'Only endpoints are needed.' });
    const passage = { route: 4, step: 1, clarification: 1 };
    const linked = { ...draft, blocks: [{ ...revision, clarifications: [1] }] };
    expect(stagePassages(board()!.lemmas[0]!, [passage])).toBeUndefined();
    expect(() => act(host, linked)).toThrow();
    act(host, { ...resolve, route: 4 });
    const before = board()!.lemmas[0]!;
    const staged = stagePassages(before, [passage, passage])!;
    expect(staged).toMatchObject([{ ...revision, clarifications: [1], editors: [{ name: 'Bruno' }] }]);
    expect(before.assembly!.blocks[0]?.clarifications).toBeUndefined();
    act(host, linked);
    expect(() => act(host, linked)).toThrow();
    act(author, submitDraft);
    const saved = new WebCommunity(storage).studyGroup(host, id, questionId).question!.board!.lemmas[0]!;
    const proof = saved.versions.at(-1)!;
    expect(proof.body).toBe(revision.body);
    expect(proof.blocks).toMatchObject([{ clarifications: [1], editors: [{ name: 'Bruno' }] }]);
    const issue = routeClarification(saved.routes![3]!, 1, proof.blocks![0]!.clarifications![0]!)!;
    expect(issue).toMatchObject({ sourceStep: 2, followUps: [{ answer: { body: 'Only endpoints are needed.' } }] });
    expect(proofLineage(saved).at(-1)!.blocks[0]?.clarifications).toEqual([1]);
  });
  it('rejects unrelated or duplicate citations and distinguishes removing a note from editing the proof', () => {
    const { act, host, reviewer, author, challenge, answer, resolve, board, confirm } = routes();
    act(host, { kind: 'propose', number: 1, title: 'Cases', body: 'Start.\n\nEnd.' });
    act(reviewer, { ...challenge, route: 3, step: 1 });
    act(host, { ...answer, route: 3 });
    act(reviewer, { ...resolve, route: 3 });
    const block = { route: 3, step: 1, body: 'Start.', clarifications: [1] };
    const save = (fields: Record<string, unknown>) => act(reviewer, { ...draft, blocks: [{ ...block, ...fields }] });
    const generation = board()!.generation;
    for (const fields of [
      { step: 2 },
      { route: 1 },
      { clarifications: [0] },
      { clarifications: [1, 1] },
      { clarifications: [2] },
      { clarifications: [{ body: 'Invented answer.' }] },
    ])
      expect(() => save(fields)).toThrow();
    expect(board()!.generation).toBe(generation);
    expect(stagePassages(board()!.lemmas[0]!, [{ route: 3, step: 2, clarification: 1 }])).toBeUndefined();
    save({});
    save({ clarifications: [] });
    expect(board()!.lemmas[0]!.assembly?.blocks[0]?.clarifications).toBeUndefined();
    save({});
    act(host, { ...draft, blocks: [{ route: 3, step: 1, body: 'Start at the endpoint.' }] });
    expect(board()!.lemmas[0]!.assembly!.blocks[0]?.clarifications).toEqual([1]);
    expect(() => act(author, submitDraft)).toThrow();
    act(author, { kind: 'checkCitation', number: 1, route: 3, step: 1, challenge: 1 });
    act(author, submitDraft);
    const lemma = board()!.lemmas[0]!;
    expect(proofAuthors(lemma, lemma.versions[0]!).map(person => person.name)).not.toContain('Chen');
    confirm(1);
  });
  it('compares revisions with the last checked text and only allows a different member to verify the saved passage', () => {
    const {
      act,
      author,
      reviewer,
      host,
      outside,
      answer,
      challenge,
      resolve,
      board,
      service,
      storage,
      id,
      questionId,
    } = routes();
    const check = { kind: 'checkCitation', number: 1, route: 1, step: 1, challenge: 1 };
    const tasks = (viewer: typeof host) =>
      service.collaborationDesk(viewer).items.filter(item => item.kind === 'checkCitation');
    act(reviewer, { ...challenge, step: 1 });
    act(host, answer);
    act(reviewer, resolve);
    const cited = { ...first, clarifications: [1] };
    const write = (body: string) => act(host, { ...draft, blocks: [second, { ...cited, body }] });
    act(host, { ...draft, blocks: [cited, second] });
    write(first.body);
    expect(tasks(reviewer)).toEqual([]);
    write('Assume $a<b$.');
    const generation = board()!.generation;
    write('Assume $a<b$ uniformly.');
    expect(tasks(host)).toEqual([]);
    expect(tasks(outside)).toEqual([]);
    const [task] = tasks(reviewer);
    expect(task).toMatchObject({ route: 1, step: 1, challenge: 1, author: 'Alice' });
    expect(matches(task!, 'review')).toBe(true);
    expect(deskTarget(deskLink(task!))).toMatchObject({ evolution: 'draft', exchange: 'draft-cite-1-1-1' });
    expect(board()!.lemmas[0]!.assembly!.blocks[1]?.citationChecks?.[0]?.basis).toBe(first.body);
    expect(() => act(reviewer, check, generation)).toThrow();
    expect(() => act(host, check)).toThrow();
    expect(() => act(outside, check)).toThrow();
    expect(() => act(reviewer, { ...check, step: 2 })).toThrow();
    expect(() => act(reviewer, { ...check, challenge: 2 })).toThrow();
    expect(() => act(author, submitDraft)).toThrow();
    act(reviewer, check);
    expect(() => act(reviewer, check)).toThrow();
    expect(tasks(author)).toEqual([]);
    write('Assume $a≤b$ uniformly.');
    expect(tasks(reviewer)).toHaveLength(1);
    expect(board()!.lemmas[0]!.assembly!.blocks[1]?.citationChecks?.[0]?.basis).toBe('Assume $a<b$ uniformly.');
    write('Assume $a<b$ uniformly.');
    expect(tasks(reviewer)).toEqual([]);
    act(author, submitDraft);
    const lemma = new WebCommunity(storage).studyGroup(host, id, questionId).question!.board!.lemmas[0]!;
    const proof = lemma.versions[0]!;
    expect(proof.blocks![1]?.citationChecks).toMatchObject([
      { reviewer: { name: 'Chen' }, checkedAt: expect.any(String) },
    ]);
    expect(proofAuthors(lemma, proof).map(person => person.name)).not.toContain('Chen');
    expect(() => act(reviewer, check)).toThrow();
  });
  function revisedCitation() {
    const context = routes();
    const { act, host, reviewer, challenge, answer, resolve, service } = context;
    const check = { kind: 'checkCitation', number: 1, route: 1, step: 1, challenge: 1 };
    const object = { ...check, kind: 'objectCitation', body: 'The endpoint was excluded. Why does equality hold?' };
    const write = (body: string, editor = host) =>
      act(editor, { ...draft, blocks: [{ ...first, body, clarifications: [1] }, second] });
    const queue = (viewer: typeof host) =>
      service
        .collaborationDesk(viewer)
        .items.filter(item => item.kind === 'checkCitation' || item.kind === 'reviseCitation');
    act(reviewer, { ...challenge, step: 1 });
    act(host, answer);
    act(reviewer, resolve);
    write(first.body);
    write('Assume $a≤b$.');
    return { ...context, check, object, write, queue };
  }
  it('returns disputed citations to the editor and then the objector without changing the original exchange or authors', () => {
    const { act, host, reviewer, author, outside, object, check, write, queue, board, storage, id, questionId } =
      revisedCitation();
    const link = deskLink(queue(reviewer)[0]!);
    const before = board()!.generation;
    for (const actor of [host, outside]) expect(() => act(actor, object)).toThrow();
    for (const fields of [{ body: ' ' }, { body: 'x'.repeat(2001) }, { step: 2 }, { passage: 'Invented' }])
      expect(() => act(reviewer, { ...object, ...fields })).toThrow();
    expect(board()!.generation).toBe(before);
    act(reviewer, object);
    expect(queue(host)).toMatchObject([{ kind: 'reviseCitation', author: 'Chen' }]);
    expect(deskLink(queue(host)[0]!)).toBe(link);
    expect(matches(queue(host)[0]!, 'answer')).toBe(true);
    expect(queue(reviewer)).toEqual([]);
    expect(queue(author)).toEqual([]);
    expect(() => act(reviewer, object)).toThrow();
    expect(() => act(author, check)).toThrow();
    expect(() => act(author, submitDraft)).toThrow();
    write('Assume $a<b$ and treat equality separately.');
    expect(queue(reviewer)).toMatchObject([{ kind: 'checkCitation', author: 'Alice' }]);
    expect(queue(author)).toEqual([]);
    expect(queue(host)).toEqual([]);
    expect(() => act(author, check)).toThrow();
    expect(() => act(reviewer, check, before)).toThrow();
    expect(() => act(author, submitDraft)).toThrow();
    act(reviewer, check);
    expect(queue(reviewer)).toEqual([]);
    act(author, submitDraft);
    const lemma = new WebCommunity(storage).studyGroup(host, id, questionId).question!.board!.lemmas[0]!;
    const proof = lemma.versions[0]!;
    expect(proof.blocks![0]!.citationChecks![0]!.objections).toMatchObject([
      { author: { name: 'Chen' }, body: object.body, passage: 'Assume $a≤b$.', clearedBy: { name: 'Chen' } },
    ]);
    expect(lemma.routes![0]!.challenges[0]?.resolvedAt).toBeTruthy();
    expect(proof.body).not.toContain(object.body);
    expect(proofAuthors(lemma, proof).map(person => person.name)).not.toContain('Chen');
    expect(() => act(reviewer, object)).toThrow();
  });
  it('requires a fresh check on revert, rejects a previously disputed passage and prevents a self-check after handoff', () => {
    const { act, host, reviewer, author, object, check, write, queue } = revisedCitation();
    act(reviewer, object);
    write('Try a different argument.');
    act(reviewer, { ...object, body: 'Still missing a limit argument.' });
    write('Assume $a≤b$.');
    expect(queue(host)).toMatchObject([{ kind: 'reviseCitation' }]);
    expect(() => act(reviewer, check)).toThrow();
    write(first.body);
    expect(() => act(author, submitDraft)).toThrow();
    expect(queue(reviewer)).toHaveLength(1);
    write('The limiting estimate follows by continuity.', reviewer);
    expect(queue(reviewer)).toEqual([]);
    expect(() => act(reviewer, check)).toThrow();
    act(host, check);
    act(author, submitDraft);
  });
  it('tracks citations independently across passages and clears only the removed or rechecked reference', () => {
    const { act, author, reviewer, host, answer, challenge, resolve, service } = routes();
    const pending = () => service.collaborationDesk(reviewer).items.filter(item => item.kind === 'checkCitation');
    act(host, { kind: 'propose', number: 1, title: 'Cases', body: 'One.\n\nTwo.' });
    act(reviewer, { ...challenge, route: 3 });
    act(host, { ...answer, route: 3 });
    act(reviewer, { ...resolve, route: 3 });
    const save = (body: string, keep = true) =>
      act(host, {
        ...draft,
        blocks: [1, 2].map(step => ({
          route: 3,
          step,
          body: body + step,
          clarifications: keep || step === 2 ? [1] : [],
        })),
      });
    save('Text ');
    save('Revision ');
    expect(new Set(pending().map(item => item.id)).size).toBe(2);
    expect(new Set(pending().map(deskLink)).size).toBe(2);
    save('Revision ', false);
    expect(pending()).toMatchObject([{ step: 2 }]);
    expect(() => act(author, submitDraft)).toThrow();
    act(reviewer, { kind: 'checkCitation', number: 1, route: 3, step: 2, challenge: 1 });
    act(author, submitDraft);
    expect(pending()).toEqual([]);
  });
  it('rejects invalid assembly sources and blocks submission while a cited challenge is open', () => {
    const { act, host, author, reviewer, challenge, answer, resolve, confirm } = routes();
    for (const blocks of [
      [],
      [first, first],
      [{ ...first, step: 2 }],
      [{ ...first, route: 3 }],
      [{ ...first, editors: [] }],
      [{ ...first, body: 'a'.repeat(7999) }, second],
    ])
      expect(() => act(host, { ...draft, blocks })).toThrow();
    act(reviewer, challenge);
    act(reviewer, draft);
    expect(() => act(author, submitDraft)).toThrow();
    act(host, answer);
    act(reviewer, resolve);
    act(author, submitDraft);
    confirm(1);
    expect(() => act(host, draft)).toThrow();
  });
  it('requires the author to answer, the challenger to resolve and the assignee to integrate', () => {
    const { act, host, author, reviewer, outside, board, merge, challenge, answer, resolve } = routes();
    expect(() => act(outside, challenge)).toThrow();
    expect(() => act(host, challenge)).toThrow();
    const generation = board()!.generation;
    act(reviewer, challenge);
    expect(() => act(author, merge, generation)).toThrow();
    expect(() => act(author, merge)).toThrow();
    expect(() => act(reviewer, resolve)).toThrow();
    expect(() => act(author, answer)).toThrow();
    act(host, answer);
    expect(() => act(host, answer)).toThrow();
    expect(() => act(author, merge)).toThrow();
    expect(() => act(host, resolve)).toThrow();
    act(reviewer, resolve);
    expect(() => act(host, merge)).toThrow();
    expect(() => act(author, { ...merge, routes: [1, 1] })).toThrow();
    expect(() => act(author, { ...merge, routes: [1, 3] })).toThrow();
    expect(() => act(author, { ...merge, author: { name: 'Alice' } })).toThrow();
    act(author, merge);
    expect(board()!.lemmas[0]!.versions).toMatchObject([{ routes: [1, 2], reviews: [], author: { name: 'Bruno' } }]);
    expect(() => act(reviewer, challenge)).toThrow();
    expect(() => act(author, { ...merge, body: 'New version' })).toThrow();
    expect(board()!.lemmas[0]!.routes![0]!.challenges[0]).toMatchObject({
      author: { name: 'Chen' },
      answer: { body: answer.body },
      resolvedAt: expect.any(String),
    });
  });
  it('keeps provenance after reload, excludes integrated authors from review and omits private material from external packets', () => {
    const { act, host, author, service, id, questionId, storage, outside, board, merge, confirm } = routes();
    act(author, merge);
    const saved = new WebCommunity(storage).studyGroup(host, id, questionId).question!;
    const lemma = saved.board!.lemmas[0]!;
    expect(proofAuthors(lemma, lemma.versions[0]!).map(person => person.name)).toEqual(['Bruno', 'Alice']);
    expect(teamGaps([lemma], [], service.studyGroup(host, id).members).nodes[0]!.task).toBeUndefined();
    expect(() => act(host, { kind: 'review', number: 1, verdict: 'confirmed', body: 'Agreed' })).toThrow();
    service.changeGroup(host, id, {
      action: 'requestExternal',
      questionId,
      number: 1,
      version: 1,
      handle: 'Daria',
      prompt: 'Check this proof.',
    });
    const invite = service.studyGroups(outside).externalInvitations![0]!;
    expect(JSON.stringify(service.externalPacket(outside, id, invite.id))).not.toMatch(
      /Estimate by moments|Averaging|routes|Endpoints/,
    );
    confirm(1);
    const paper = paperLatex(service.studyGroup(host, id, questionId).question!, 'en');
    expect(paper).toContain('Bruno, Alice');
    expect(paper).not.toContain('Estimate by moments.');
    expect(board()!.lemmas[0]!.versions[0]!.reviews).toHaveLength(1);
  });
  it('keeps the reviewed proof intact while exploring and invalidates descendants only on integration', () => {
    const { act, host, author, board, add, prove, confirm, merge } = routes();
    prove(1);
    confirm(1);
    add([1]);
    prove(2);
    confirm(2);
    act(host, { kind: 'propose', number: 1, title: 'A new route', body: 'A more direct proof.' });
    expect(board()!.lemmas[1]!.versions[0]!.reviews[0]!.superseded).toBeUndefined();
    expect(() => act(author, merge)).toThrow();
    act(author, { ...merge, routes: [3] });
    expect(board()!.lemmas[1]!.versions[0]!.reviews[0]!.superseded).toBe(true);
    expect(board()!.lemmas[0]!.versions[1]!.reviews).toEqual([]);
  });
});

describe('team research lemmas', () => {
  it('keeps the board private and enforces assignment and stale-write checks', () => {
    const { host, author, reviewer, outside, reviewerId, act, add, board, service, id, questionId } = team();
    add();
    expect(() => service.studyGroup(outside, id, questionId)).toThrow();
    expect(() => act(outside, { kind: 'submit', number: 1, body: 'No access' })).toThrow();
    expect(() => act(reviewer, { kind: 'assign', number: 1, assignee: reviewerId })).toThrow();
    expect(() => act(author, { kind: 'assign', number: 1, assignee: reviewerId })).toThrow();
    expect(() => act(host, { kind: 'assign', number: 1, assignee: 'b'.repeat(24) })).toThrow();
    expect(() => act(author, { kind: 'submit', number: 1, body: 'Obsolete' }, 0)).toThrow();
    expect(board()?.generation).toBe(1);
    service.changeGroup(author, id, { action: 'leave' });
    expect(() => act(author, { kind: 'submit', number: 1, body: 'No longer a member' })).toThrow();
    act(reviewer, { kind: 'assign', number: 1, assignee: reviewerId });
    expect(board()?.lemmas[0]?.assignee?.name).toBe('Chen');
  });
  it('requires independent feedback, keeps the first review and prevents self-review after reassignment', () => {
    const { add, prove, confirm, act, host, author, reviewer, reviewerId, board } = team();
    add();
    prove(1);
    const review = { kind: 'review', number: 1, verdict: 'confirmed', body: 'OK' };
    expect(() => act(author, review)).toThrow();
    act(reviewer, { ...review, verdict: 'changes', body: 'Check boundary' });
    expect(() => confirm(1)).toThrow();
    expect(() => prove(1)).toThrow();
    act(host, { kind: 'assign', number: 1, assignee: reviewerId });
    act(reviewer, { kind: 'submit', number: 1, body: 'Handles boundary' });
    expect(() => act(author, review)).toThrow();
    act(host, review);
    expect(board()?.lemmas[0]?.versions.map(version => version.reviews[0]?.body)).toEqual(['Check boundary', 'OK']);
  });
  it('enforces a DAG and reopens only dependent reviews, including indirect ones, after a revision', () => {
    const { add, prove, confirm, storage, host, id, questionId, service } = team();
    expect(() => add([1])).toThrow();
    add();
    expect(() => add([1, 1])).toThrow();
    add([1]);
    add([2]);
    add();
    for (const number of [1, 2, 3, 4]) prove(number);
    expect(() => confirm(2)).toThrow();
    for (const number of [1, 2, 3, 4]) confirm(number);
    prove(1, 'A new estimate');
    expect(() => confirm(3)).toThrow();
    const restored = new WebCommunity(storage).studyGroup(host, id, questionId).question?.board;
    expect(restored?.lemmas.map(item => item.versions.at(-1)?.reviews.at(-1)?.superseded)).toEqual([
      undefined,
      true,
      true,
      undefined,
    ]);
    confirm(1);
    confirm(2);
    confirm(3);
    expect(service.studyGroup(host, id).questions?.[0]?.lemmaCount).toBe(4);
    expect(service.studyGroup(host, id).questions?.[0]).not.toHaveProperty('board');
  });
});

describe('proof revision comparison', () => {
  it('relocates only uniquely identifiable quotations without highlighting a fragment of a formula', () => {
    const quote = '$E(N)$';
    const before = '由 ' + quote + ' 的上界得证。';
    const after = '固定参数。' + before;
    expect(locateProofQuote(before, after, quote)).toEqual({ start: 7, end: 13 });
    expect(locateProofQuote(before, after + quote, quote)).toBeUndefined();
    expect(locateProofQuote(before + quote, after, quote)).toBeUndefined();
    expect(locateProofQuote(before, '$E(2N)$', quote)).toBeUndefined();
    expect(locateProofQuote('E(N)', '$E(N)$', 'E(N)')).toBeUndefined();
  });
  it('keeps formulas intact, shows new conditions and falls back to full text for large revisions', () => {
    const before = '取 $x>0$，则 $f(x) < C$。';
    const after = '取 $x>0$，再假设 $t>1$，则 $f(x) < C_t$。';
    const result = proofChanges(before, after);
    expect(result.oldMath).toBe(1);
    expect(result.newMath).toBe(2);
    expect(result.removed.map(range => before.slice(range.start, range.end))).toEqual(['$f(x) < C$']);
    const additions = result.added.map(range => after.slice(range.start, range.end)).join('');
    expect(additions).toContain('$t>1$');
    expect(additions).toContain('$f(x) < C_t$');
    expect(proofChanges(before, before).unchanged).toBe(true);
    expect(proofChanges(before, '文字'.repeat(2300)).abbreviated).toBe(true);
  });
  it('shows one shortest dependency path per descendant and only flags superseded reviews', () => {
    const { add, prove, confirm, board } = team();
    add();
    add();
    add([1, 2]);
    add([3]);
    add([3, 1]);
    add([3]);
    for (const number of [1, 2, 3, 4, 5]) {
      prove(number);
      confirm(number);
    }
    prove(1, 'New argument');
    const impact = () => dependentLemmas(board()!.lemmas, 1);
    expect(impact().map(entry => entry.path)).toEqual([
      [1, 3],
      [1, 5],
      [1, 3, 4],
      [1, 3, 6],
    ]);
    expect(
      impact()
        .filter(entry => entry.recheck)
        .map(entry => entry.lemma.number),
    ).toEqual([3, 5, 4]);
    confirm(1);
    confirm(3);
    expect(
      impact()
        .filter(entry => entry.recheck)
        .map(entry => entry.lemma.number),
    ).toEqual([5, 4]);
    expect(dependentLemmas(board()!.lemmas, 5)).toEqual([]);
  });
});

describe('personal collaboration desk', () => {
  it('distinguishes voluntary gaps from assignments and counts shared downstream lemmas only once', () => {
    const { service, host, author, reviewer, outside, authorId, act, add, prove, confirm } = team();
    act(host, { kind: 'add', title: 'Unclaimed', statement: 'Sensitive statement', dependsOn: [] });
    add([1]);
    add([1]);
    add([2, 3]);
    const { items, boards } = service.collaborationDesk(reviewer);
    expect(items).toHaveLength(1);
    expect(matches(items[0]!, 'claim')).toBe(true);
    expect(matches(items[0]!, 'answer')).toBe(false);
    const impact = deskImpact(boards, items[0]!);
    expect(impact?.direct.map(item => item.number)).toEqual([2, 3]);
    expect(impact?.downstream).toHaveLength(3);
    expect(JSON.stringify(boards)).not.toContain('Sensitive statement');
    expect(service.collaborationDesk(outside).boards).toEqual([]);
    act(author, { kind: 'assign', number: 1, assignee: authorId });
    expect(service.collaborationDesk(reviewer).items).toEqual([]);
    expect(service.collaborationDesk(author).items).toMatchObject([{ kind: 'prove', number: 1 }]);
    prove(1);
    act(reviewer, { kind: 'review', number: 1, verdict: 'changes', body: 'Clarify this.' });
    expect(service.collaborationDesk(author).items).toMatchObject([{ kind: 'changes', number: 1 }]);
    prove(1, 'A clearer statement.');
    confirm(1);
    const unlocked = service.collaborationDesk(author).items.map(item => item.number);
    expect(new Set(unlocked)).toEqual(new Set([2, 3]));
  });
  it('excludes authors, blocked premises and nonmembers while reopening affected proofs in dependency order', () => {
    const { host, author, reviewer, outside, service, id, add, prove, confirm, act, reviewerId } = paperTeam();
    const queue = (actor: typeof host) => service.collaborationDesk(actor).items.map(item => [item.kind, item.number]);
    add();
    add([1]);
    prove(1);
    prove(2);
    expect(queue(author)).toEqual([]);
    expect(queue(host)).toEqual([['review', 1]]);
    service.changeGroup(host, id, { action: 'invite', handle: 'Daria' });
    expect(queue(outside)).toEqual([]);
    confirm(1);
    confirm(2);
    expect(queue(reviewer)).toEqual([]);
    prove(1, 'A different bound');
    expect(queue(reviewer)).toEqual([['review', 1]]);
    confirm(1);
    expect(queue(reviewer)).toContainEqual(['recheck', 2]);
    expect(queue(reviewer)).toContainEqual(['revision', 1]);
    act(host, { kind: 'assign', number: 2, assignee: reviewerId });
    expect(queue(reviewer)).toEqual([['revision', 1]]);
    expect(queue(author)).toEqual([]);
  });
  it('routes the next action to the right collaborator, carries revisions and drops resolved issues', () => {
    const { host, author, reviewer, service, write, add, prove, confirm } = paperTeam();
    const desk = (actor: typeof host) => service.collaborationDesk(actor).items;
    add();
    prove(1, 'Private proof');
    confirm(1);
    write(host, { kind: 'edit', section: 0, body: 'Old draft' });
    write(author, { kind: 'edit', section: 0, body: 'New draft' });
    expect(desk(host)).toMatchObject([{ kind: 'revision', target: 'note', number: 0, version: 2, author: 'Bruno' }]);
    write(reviewer, {
      kind: 'ask',
      section: 0,
      target: 'note',
      version: 2,
      start: 0,
      end: 3,
      quote: 'New',
      body: 'Private question',
    });
    expect(desk(author)).toMatchObject([{ kind: 'answer', target: 'thread', number: 1, author: 'Chen' }]);
    expect(JSON.stringify(desk(author))).not.toMatch(/Private|draft|quote|body/);
    write(author, { kind: 'answer', number: 1, body: 'Private answer' });
    expect(desk(author)).toEqual([]);
    expect(desk(reviewer)).toMatchObject([{ kind: 'verify', number: 1 }]);
    write(author, { kind: 'edit', section: 0, body: 'Another draft' });
    expect(desk(author)).toMatchObject([{ kind: 'answer', version: 3 }]);
    expect(desk(reviewer).some(item => item.kind === 'verify')).toBe(false);
    write(author, { kind: 'answer', number: 1, body: 'New explanation' });
    write(reviewer, { kind: 'resolve', number: 1, body: 'Checked' });
    expect(desk(reviewer).map(item => item.kind)).toEqual(['revision']);
    expect(desk(author)).toEqual([]);
  });
});

function paperTeam() {
  const fixture = team();
  const { service, host, id, questionId, board } = fixture;
  const question = () => service.studyGroup(host, id, questionId).question!;
  const write = (
    actor: typeof host,
    change: Record<string, unknown>,
    generation = question().paper?.generation ?? 0,
    boardGeneration = board()?.generation ?? 0,
  ) => service.changeGroup(actor, id, { action: 'paper', questionId, generation, boardGeneration, change });
  return { ...fixture, question, write };
}
describe('group paper', () => {
  function requestedReview() {
    const fixture = paperTeam();
    const { add, prove, host, author, reviewer, service, write, question } = fixture;
    const inbox = (actor: typeof host) =>
      service.collaborationDesk(actor).items.filter(item => item.target === 'annotation');
    const reply = (actor: typeof host, kind: string, generation?: number) =>
      write(actor, { kind, number: 1, body: 'Private reason: ' + kind }, generation);
    add();
    prove(1, 'Bound is uniform.');
    write(host, {
      kind: 'ask',
      target: 'lemma',
      section: 1,
      version: 1,
      start: 0,
      end: 5,
      quote: 'Bound',
      body: 'What about the scale?',
    });
    prove(1, 'Bound is uniform for fixed scale.');
    expect(() => reply(host, 'consult')).toThrow();
    reply(author, 'answer');
    expect(() => reply(reviewer, 'consult')).toThrow();
    reply(host, 'consult');
    return { ...fixture, inbox, reply, generation: question().paper!.generation };
  }
  it('requires a third member for an advisory opinion and leaves the final decision with the questioner', () => {
    const { host, reviewer, outside, author, reply, inbox, question, generation, storage, id, questionId } =
      requestedReview();
    expect(inbox(host)).toEqual([]);
    expect(inbox(author)).toEqual([]);
    expect(inbox(reviewer)).toMatchObject([{ kind: 'independent', version: 2, author: 'Alice' }]);
    expect(JSON.stringify(inbox(reviewer))).not.toContain('Private reason');
    for (const actor of [host, author, outside]) expect(() => reply(actor, 'support')).toThrow();
    expect(() => reply(host, 'resolve')).toThrow();
    expect(() => reply(reviewer, 'withdraw')).toThrow();
    reply(reviewer, 'dispute');
    expect(() => reply(reviewer, 'support', generation)).toThrow();
    expect(() => reply(reviewer, 'resolve')).toThrow();
    expect(inbox(reviewer)).toEqual([]);
    expect(inbox(host)).toMatchObject([{ kind: 'verify', author: 'Chen' }]);
    reply(host, 'followup');
    expect(inbox(author)[0]?.kind).toBe('answer');
    reply(author, 'answer');
    reply(host, 'consult');
    reply(reviewer, 'support');
    expect(inbox(host)[0]?.kind).toBe('verify');
    reply(host, 'resolve');
    expect(inbox(host)).toEqual([]);
    const restored = new WebCommunity(storage).studyGroup(host, id, questionId).question!;
    const source = restored.board!.lemmas[0]!;
    expect(reviewContext(restored, source, 2).threads[0]?.version).toBe(1);
    expect(source.versions[1]?.reviews).toEqual([]);
    expect(paperLatex(question(), 'en')).not.toContain('Private reason');
  });
  it('cancels an obsolete independent turn and supports withdrawal if no third member remains', () => {
    const { host, author, reviewer, reply, inbox, prove, service, id, question } = requestedReview();
    prove(1, 'Bound depends on the chosen scale.');
    expect(() => reply(reviewer, 'support')).toThrow();
    expect(inbox(reviewer)).toEqual([]);
    expect(inbox(author)).toMatchObject([{ kind: 'answer', version: 3 }]);
    reply(author, 'answer');
    reply(host, 'consult');
    service.changeGroup(reviewer, id, { action: 'leave' });
    expect(() => reply(reviewer, 'support')).toThrow();
    reply(host, 'withdraw');
    expect(inbox(host)[0]?.kind).toBe('verify');
    reply(host, 'followup');
    reply(author, 'answer');
    expect(() => reply(host, 'consult')).toThrow();
    reply(host, 'resolve');
    expect(question().paper!.threads![0]!.replies.at(-1)?.version).toBe(3);
  });
  it('anchors a private question before review, then requires a fresh answer on the changed proof', () => {
    const {
      add,
      prove,
      confirm,
      host,
      author,
      reviewer,
      outside,
      write,
      question,
      board,
      service,
      storage,
      id,
      questionId,
    } = paperTeam();
    const quote = '$E(N)$';
    const ask = {
      kind: 'ask',
      target: 'lemma',
      section: 1,
      version: 1,
      start: 3,
      end: 3 + quote.length,
      quote,
      body: 'Which constant is uniform?',
    };
    const answer = { kind: 'answer', number: 1, body: 'Only for fixed parameters.' };
    const resolve = { kind: 'resolve', number: 1, body: 'The dependence is explicit now.' };
    const inbox = (actor: typeof host) =>
      service.collaborationDesk(actor).items.filter(item => item.target === 'annotation');
    add();
    expect(() => write(host, ask)).toThrow();
    prove(1, 'If $E(N)$ is bounded.');
    const generation = board()!.generation;
    for (const actor of [outside, author]) expect(() => write(actor, ask)).toThrow();
    for (const invalid of [{ section: 0 }, { version: 2 }, { start: 2 }, { quote: '$E(M)$' }, { target: 'proof' }])
      expect(() => write(host, { ...ask, ...invalid })).toThrow();
    write(host, ask);
    expect(board()!.generation).toBe(generation);
    expect(paperSections(question()).chapters).toHaveLength(0);
    expect(inbox(author)).toMatchObject([{ kind: 'answer', number: 1, section: 1, version: 1 }]);
    expect(JSON.stringify(inbox(author))).not.toContain(ask.body);
    expect(inbox(outside)).toEqual([]);
    expect(() => write(reviewer, answer)).toThrow();
    write(author, answer);
    expect(inbox(host)).toMatchObject([{ kind: 'verify', version: 1 }]);
    prove(1, 'If $E(N) < C_t$ holds for fixed $t$.');
    expect(inbox(author)).toMatchObject([{ kind: 'answer', version: 2 }]);
    expect(inbox(host)).toEqual([]);
    expect(() => write(host, resolve)).toThrow();
    expect(() => write(author, answer, question().paper!.generation, generation)).toThrow();
    write(author, answer);
    expect(() => write(reviewer, resolve)).toThrow();
    write(host, resolve);
    expect(inbox(host)).toEqual([]);
    expect(question().board!.lemmas[0]!.versions.at(-1)!.reviews).toEqual([]);
    confirm(1);
    const restored = new WebCommunity(storage).studyGroup(host, id, questionId).question!;
    expect(restored.paper?.threads?.[0]).toMatchObject({ quote, version: 1, target: 'lemma' });
    expect(restored.paper?.threads?.[0]?.replies.map(reply => reply.version)).toEqual([1, 2, 2]);
    expect(paperLatex(restored, 'en')).not.toContain(ask.body);
  });

  it('orders reviewed chapters, omits private work and requires renewed consent for changed content', () => {
    const { host, author, reviewer, outside, add, prove, confirm, write, question, service, id, questionId, storage } =
      paperTeam();
    const sign = { kind: 'sign', contribution: 'Analysis' };
    add();
    add([1]);
    add();
    prove(1, 'First estimate');
    prove(2, 'Final estimate');
    prove(3, 'Private argument');
    expect(() => write(host, sign)).toThrow();
    confirm(1);
    confirm(2);
    expect(() => write(outside, sign)).toThrow();
    expect(() => write(reviewer, { kind: 'edit', section: 3, body: 'Premature' })).toThrow();
    write(host, { kind: 'edit', section: 0, body: 'Earlier draft' });
    expect(() => write(author, { kind: 'edit', section: 0, body: 'Conflicting draft' }, 0)).toThrow();
    write(author, { kind: 'edit', section: 0, body: 'New abstract' });
    write(reviewer, { kind: 'edit', section: 1, body: 'Bridge' });
    write(host, sign);
    write(author, sign);
    write(reviewer, sign);
    expect(() => write(host, sign)).toThrow();
    const restored = new WebCommunity(storage).studyGroup(author, id, questionId).question!;
    expect(restored.paper?.signatures).toHaveLength(3);
    expect(paperSections(restored).chapters.map(item => item.lemma.number)).toEqual([1, 2]);
    const tex = paperLatex(restored, 'en');
    for (const text of [
      'Alice',
      'Bruno',
      'Chen',
      'New abstract',
      'First estimate',
      'Final estimate',
      'Bridge',
      'Premises: L1',
    ])
      expect(tex).toContain(text);
    for (const text of ['Private argument', 'Earlier draft', 'Checked the hypotheses', questionId])
      expect(tex).not.toContain(text);
    write(author, { kind: 'unsign' });
    expect(question().paper?.signatures).toHaveLength(2);
    write(host, { kind: 'edit', section: -1, body: 'Open boundary' });
    expect(question().paper?.signatures).toEqual([]);
    write(host, sign);
    prove(1, 'Sharper estimate');
    expect(question().paper?.signatures).toEqual([]);
    expect(paperSections(question()).chapters).toHaveLength(0);
    confirm(1);
    expect(paperLatex(question(), 'en')).not.toContain('Bridge');
    expect(() => write(host, sign)).toThrow();
    write(reviewer, { kind: 'edit', section: 1, body: 'Bridge' });
    write(host, sign);
    confirm(2);
    expect(question().paper?.signatures).toEqual([]);
    expect(service.studyGroup(host, id).questions?.[0]).not.toHaveProperty('paper');
  });
  it('ties group questions to the exact reviewed formula, requires an independent decision and keeps discussion private', () => {
    const { host, author, reviewer, outside, add, prove, confirm, question, write, service, storage, id, questionId } =
      paperTeam();
    const quote = '$E(N)$';
    const ask = {
      kind: 'ask',
      target: 'proof',
      section: 1,
      version: 1,
      start: 0,
      end: quote.length,
      quote,
      body: 'Where is the constant uniform?',
    };
    const answer = { kind: 'answer', number: 1, body: 'For a fixed exponent only.' };
    const resolve = { kind: 'resolve', number: 1, body: 'I checked the exponent.' };
    add();
    prove(1, quote + ' is bounded.');
    expect(() => write(host, ask)).toThrow();
    confirm(1);
    write(host, { kind: 'sign', contribution: 'Editing' });
    for (const actor of [outside, author]) expect(() => write(actor, ask)).toThrow();
    for (const invalid of [{ start: 1 }, { end: 100 }, { quote: '$E(X)$' }, { version: 2 }, { section: 0 }])
      expect(() => write(host, { ...ask, ...invalid })).toThrow();
    write(host, ask);
    expect(() => write(host, resolve)).toThrow();
    expect(() => write(reviewer, answer)).toThrow();
    expect(() => write(author, answer, 1)).toThrow();
    write(author, answer);
    for (const actor of [author, reviewer]) expect(() => write(actor, resolve)).toThrow();
    write(host, { kind: 'followup', number: 1, body: 'What if it varies?' });
    expect(() => write(host, resolve)).toThrow();
    write(author, { ...answer, body: 'No such claim is made.' });
    write(host, resolve);
    expect(() => write(author, answer)).toThrow();
    const restored = new WebCommunity(storage).studyGroup(reviewer, id, questionId).question!;
    const thread = restored.paper!.threads![0]!;
    expect(thread.quote).toBe(quote);
    expect(thread.replies.map(reply => reply.kind)).toEqual(['answer', 'followup', 'answer', 'resolve']);
    expect(question().paper?.signatures).toHaveLength(1);
    for (const text of [ask.body, answer.body, resolve.body]) expect(paperLatex(restored, 'en')).not.toContain(text);
    expect(service.studyGroup(host, id).questions?.[0]).not.toHaveProperty('paper');
  });
  it('retains old quotes but requires the revised proof or note to be answered again', () => {
    const { host, author, reviewer, add, prove, confirm, write, question } = paperTeam();
    const ask = {
      kind: 'ask',
      target: 'proof',
      section: 1,
      version: 1,
      start: 0,
      end: 3,
      quote: 'Old',
      body: 'Justify the bound.',
    };
    const answer = { kind: 'answer', number: 1, body: 'Fixed scale.' };
    const resolve = { kind: 'resolve', number: 1, body: 'Checked.' };
    add();
    prove(1, 'Old proof');
    confirm(1);
    write(host, ask);
    write(author, answer);
    prove(1, 'New proof');
    expect(() => write(host, resolve)).toThrow();
    confirm(1);
    expect(() => write(host, resolve)).toThrow();
    write(author, answer);
    write(host, resolve);
    write(author, { kind: 'edit', section: 0, body: 'Old abstract' });
    write(host, { ...ask, target: 'note', section: 0 });
    write(reviewer, { kind: 'edit', section: 0, body: 'New abstract' });
    expect(() => write(author, { ...answer, number: 2 })).toThrow();
    write(reviewer, { ...answer, number: 2 });
    write(host, { ...resolve, number: 2 });
    expect(
      question().paper?.threads?.map(thread => [thread.quote, thread.version, thread.replies.at(-1)?.version]),
    ).toEqual([
      ['Old', 1, 2],
      ['Old', 1, 2],
    ]);
  });
  it('keeps valid math and escapes markup outside the supported subset', () => {
    expect(paperProse('50% of A_B & $x^2 \\le 4$')).toBe('50\\% of A\\_B \\& $x^2 \\le 4$');
    expect(paperProse('$\\unknown{x}$')).toContain('textbackslash');
    expect(paperProse('$$\\frac{1}{2}$$')).toBe('\\[\\frac{1}{2}\\]');
  });
});

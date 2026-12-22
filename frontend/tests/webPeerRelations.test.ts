import { describe, expect, it } from 'vitest';
import type { ProofStep } from '../apps/web/communityTypes';
import { peerNetwork, peerRelations } from '../apps/web/client/peerRelations';
import { contributionPaths, matchingPaths, pathColumns, pathInvitation } from '../apps/web/client/contributionPaths';
import { peerMatches } from '../apps/web/client/peerMatches';

const person = (id: string) => ({ id, name: id });
function entry(id: string, author: string, fields: Partial<ProofStep> = {}): ProofStep {
  return {
    id,
    author: person(author),
    kind: 'approach',
    body: 'argument',
    createdAt: '2026-12-18',
    mine: false,
    helpful: 0,
    endorsed: false,
    canWithdraw: false,
    ...fields,
  };
}

describe('public contribution paths', () => {
  const original = entry('root', 'Rae', { supersededBy: 'current' });
  const finding = entry('finding', 'Leo', {
    kind: 'step',
    parentId: 'root',
    checkId: 'check',
    checkOpinions: [{ verdict: 'objects', reason: 'Requires a bound' }],
  });
  const question = entry('branch', 'Iris', {
    kind: 'gap',
    parentId: 'root',
    reviewBranch: { checkId: 'check', condition: 0, findingId: 'finding', direction: 'proof' },
  });
  const lemma = entry('lemma', 'Aya', {
    kind: 'lemma',
    parentId: 'branch',
    joint: { coauthor: person('Jin'), contributions: ['Lemma', 'Checking'] },
  });
  const objection = entry('example', 'Bo', { kind: 'counterexample', parentId: 'branch' });
  const edition = entry('current', 'Rae', {
    originalId: 'root',
    previousId: 'root',
    branchCitations: ['lemma', 'example', 'lemma'],
  });
  it('keeps two invitations for the same revision tied to distinct replies and eligible authors', () => {
    const work = [original, finding, question, lemma, objection, edition];
    const numbers = new Map(work.map((item, index) => [item.id, index + 1]));
    const paths = contributionPaths(work);
    const forLemma = paths.find(path => path.reply === lemma)!;
    const forExample = paths.find(path => path.reply === objection)!;
    expect(pathInvitation(forLemma, numbers, 'zh')).toMatchObject({ step: edition, route: '#3 → #4 → #6' });
    expect(pathInvitation(forExample, numbers, 'en')).toMatchObject({ step: edition, route: '#3 → #5 → #6' });
    expect(
      peerMatches(work, edition, forExample)
        .slice(0, 3)
        .map(match => match.evidence.id),
    ).toEqual(['example', 'branch', 'finding']);
    const asAuthor = work.map(item => (item === lemma ? { ...item, mine: true } : item));
    expect(peerMatches(asAuthor, edition, forLemma).map(match => match.evidence.id)).toEqual([
      'branch',
      'finding',
      'example',
    ]);
  });
  it('targets unresolved gaps and current replies without inventing a destination for retired sources', () => {
    const gap = { ...question, reviewBranch: { ...question.reviewBranch!, direction: 'weaken' as const } };
    const numbers = new Map([
      ['branch', 3],
      ['lemma', 4],
      ['current', 6],
    ]);
    const open = contributionPaths([gap])[0]!;
    expect(pathInvitation(open, numbers, 'zh')).toMatchObject({ step: gap, initial: { id: 'weaken' } });
    expect(pathInvitation(open, new Map(), 'en')).toBeUndefined();
    const answered = contributionPaths([gap, lemma])[0]!;
    expect(pathInvitation(answered, numbers, 'en')).toMatchObject({ step: lemma, initial: { id: 'proof' } });
    const past = contributionPaths([original, gap, lemma, { ...edition, supersededBy: 'another' }])[0]!;
    expect(pathInvitation(past, numbers, 'zh')).toBeUndefined();
  });
  it('joins separate signed replies at one revision and preserves reviewers, authors and coauthors', () => {
    const paths = contributionPaths([original, finding, question, lemma, objection, edition]);
    expect(paths).toHaveLength(2);
    expect(matchingPaths(paths, 'Leo', 'cited')).toHaveLength(2);
    expect(matchingPaths(paths, 'Jin', 'all').map(path => path.reply?.id)).toEqual(['lemma']);
    expect(matchingPaths(paths, 'Iris', 'open')).toHaveLength(0);
    expect(paths.every(path => path.editions.length === 1)).toBe(true);
    const columns = pathColumns(paths);
    expect(columns.map(nodes => nodes.length)).toEqual([1, 2, 1]);
    expect(columns[2]?.[0]?.slots).toEqual([0, 1]);
  });
  it('keeps historical citations on the exact version and distinguishes an uncited replacement', () => {
    const old = { ...lemma, supersededBy: 'correction' };
    const corrected = entry('correction', 'Aya', {
      kind: 'lemma',
      parentId: 'branch',
      originalId: 'lemma',
      previousId: 'lemma',
    });
    const revision = entry('last', 'Rae', { previousId: 'current', originalId: 'root' });
    const paths = contributionPaths([
      original,
      question,
      old,
      { ...edition, supersededBy: 'last' },
      corrected,
      revision,
    ]);
    expect(paths.map(path => [path.id, path.state])).toEqual([
      ['lemma', 'historical'],
      ['correction', 'answered'],
    ]);
    expect(matchingPaths(paths, 'Aya', 'cited')[0]?.editions.map(item => item.id)).toEqual(['current']);
    expect(matchingPaths(paths, 'Rae', 'answered')).toEqual([]);
  });
  it('hides withdrawn work and excludes unrelated revisions, nested gaps and reviewers from a different round', () => {
    const missing = contributionPaths([
      original,
      { ...finding, checkId: 'unrelated' },
      question,
      { ...lemma, body: '' },
      edition,
    ]);
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ state: 'open', contributors: [person('Iris')] });
    const other = entry('other', 'Zed');
    const paths = contributionPaths([
      original,
      question,
      lemma,
      other,
      { ...edition, previousId: 'other' },
      entry('gap', 'Eve', { parentId: 'branch', kind: 'gap' }),
    ]);
    expect(paths.map(path => path.state)).toEqual(['answered', 'open']);
    expect(contributionPaths([original, { ...question, body: '' }, lemma, edition])).toEqual([]);
    expect(contributionPaths([original, question, lemma, { ...edition, body: '' }])[0]?.state).toBe('answered');
  });
  it('represents ordinary questions, independent lemmas and counterexamples without counting generic discussion', () => {
    const root = entry('route', 'Rae');
    const paths = contributionPaths([
      root,
      { ...lemma, parentId: 'route' },
      { ...objection, parentId: 'route' },
      entry('chat', 'Bo', { kind: 'step', parentId: 'route' }),
      entry('question', 'Lin', { kind: 'gap', parentId: 'route' }),
    ]);
    expect(paths.map(path => path.id).sort()).toEqual(['example', 'lemma', 'question']);
    expect(matchingPaths(paths, 'Lin', 'open')).toHaveLength(1);
  });
});

describe('public research collaborations', () => {
  it('follows a signed contribution in both directions and keeps the two roles of its external reviewer', () => {
    const joint = entry('paper', 'Alice', {
      kind: 'step',
      joint: { coauthor: person('Bruno'), contributions: ['Upper bound', 'Endpoint'] },
      reviews: ['Chen', 'Alice', 'Bruno'].map(name => ({
        author: person(name),
        body: 'Check uniformity.',
        createdAt: '2026-12-18',
        verdict: 'missing',
        mine: false,
        canWithdraw: false,
      })),
    });
    const links = peerRelations([joint]);
    const graph = peerNetwork(links);
    expect(graph.pairs).toBe(3);
    expect(graph.people.get('Alice')?.partners.get('Bruno')).toMatchObject([{ kind: 'joint', step: joint }]);
    const reviewed = graph.people.get('Chen')?.partners;
    expect(reviewed?.size).toBe(2);
    expect(reviewed?.get('Bruno')).toMatchObject([
      { kind: 'review', origin: person('Bruno'), actor: person('Chen'), review: { body: 'Check uniformity.' } },
    ]);
    expect(links).toHaveLength(3);
    expect(
      peerRelations([
        { ...joint, body: '' },
        { ...joint, id: 'old', supersededBy: 'now' },
      ]),
    ).toEqual([]);
  });

  it('unifies reciprocal citations and reviews without dropping the direction of each record', () => {
    const steps = [
      entry('first', 'Alice'),
      entry('second', 'Bruno', { dependsOn: ['first', 'first'] }),
      entry('third', 'Alice', { dependsOn: ['second'] }),
      entry('extra', 'Chen', { parentId: 'second' }),
    ];
    const graph = peerNetwork(peerRelations(steps));
    expect(graph.pairs).toBe(2);
    expect(graph.entries[0]?.person.id).toBe('Bruno');
    const pair = graph.people.get('Alice')?.partners.get('Bruno');
    expect(pair).toBe(graph.people.get('Bruno')?.partners.get('Alice'));
    expect(pair?.map(record => [record.actor.id, record.origin.id])).toEqual([
      ['Alice', 'Bruno'],
      ['Bruno', 'Alice'],
    ]);
    expect(peerNetwork([]).entries).toEqual([]);
  });

  it('distinguishes premises from other branches without counting replies twice or linking self-citations', () => {
    const steps = [
      entry('root', 'Alice'),
      entry('other', 'Bruno'),
      entry('local', 'Bruno', { kind: 'lemma', parentId: 'root' }),
      entry('own', 'Chen'),
      entry('next', 'Chen', { kind: 'step', parentId: 'root', dependsOn: ['root', 'other', 'other', 'own', 'local'] }),
    ];
    expect(
      peerRelations(steps)
        .filter(link => link.step.id === 'next')
        .map(link => [link.kind, link.source.id]),
    ).toEqual([
      ['premise', 'local'],
      ['merge', 'other'],
      ['reply', 'root'],
    ]);
  });

  it('keeps withdrawn or superseded evidence out and never reassigns it to a newer version', () => {
    const steps = [
      entry('old', 'Alice', { supersededBy: 'new' }),
      entry('new', 'Alice', { originalId: 'old' }),
      entry('gone', 'David', { body: '' }),
      entry('child', 'Chen', { kind: 'gap', parentId: 'old', dependsOn: ['gone', 'unknown'] }),
      entry('visible', 'Bruno', { kind: 'gap', parentId: 'new' }),
      entry('removed', 'Alice', { parentId: 'visible', body: '' }),
    ];
    expect(peerRelations(steps)).toMatchObject([{ kind: 'gap', source: { id: 'new' }, actor: person('Bruno') }]);
  });

  it('separates reviewer, requester and author, including results after a request closes', () => {
    const source = entry('lemma', 'Alice', { kind: 'lemma' });
    const result = entry('argument', 'Dana', { kind: 'step', parentId: source.id, checkId: 'earlier' });
    const current = {
      ...source,
      check: {
        id: 'current',
        createdAt: '2026-12-18',
        body: 'check',
        author: person('Bruno'),
        participants: [person('Chen')],
        claimed: false,
        canClaim: false,
        canClose: false,
      },
    };
    expect(peerRelations([current, result]).map(link => [link.kind, link.actor.id, link.source.author.id])).toEqual([
      ['checked', 'Dana', 'Alice'],
      ['checking', 'Chen', 'Alice'],
      ['request', 'Bruno', 'Alice'],
    ]);
    expect(peerRelations([source, result])).toMatchObject([{ kind: 'checked', step: result }]);
  });
});

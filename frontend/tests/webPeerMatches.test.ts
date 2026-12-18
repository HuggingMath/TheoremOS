import { describe, expect, it } from 'vitest';
import type { ProofStep } from '../apps/web/communityTypes';
import { peerMatches } from '../apps/web/client/peerMatches';

const person = (id: string) => ({ id, name: id });
function step(id: string, author: string, fields: Partial<ProofStep> = {}): ProofStep {
  return {
    id,
    author: person(author),
    kind: 'step',
    createdAt: '2026-12-18',
    body: 'contribution',
    helpful: 0,
    mine: false,
    endorsed: false,
    canWithdraw: false,
    ...fields,
  };
}

describe('finding collaborators for a public contribution', () => {
  it('prioritizes an explicit premise across routes, links one strong contribution per author and distinguishes other work', () => {
    const target = step('target', 'A', { parentId: 'root', taskId: 'task', dependsOn: ['lemma'] });
    const work = [
      step('root', 'B', { kind: 'approach' }),
      step('lemma', 'C', { kind: 'lemma' }),
      target,
      step('elsewhere', 'D'),
      step('other-route', 'E', { taskId: 'task' }),
      step('same', 'F', { parentId: 'root' }),
      step('shared', 'G', { dependsOn: ['lemma'] }),
      step('later', 'C', { parentId: 'target' }),
      step('uses', 'H', { dependsOn: ['target'] }),
    ];
    expect(peerMatches(work, target).map(({ reason, evidence }) => [evidence.id, reason])).toEqual([
      ['lemma', 'premise'],
      ['uses', 'uses'],
      ['shared', 'shared'],
      ['root', 'parent'],
      ['other-route', 'task'],
      ['same', 'route'],
      ['elsewhere', 'problem'],
    ]);
  });
  it('respects independence, current review cycle, ownership and withdrawals', () => {
    const target = step('target', 'A', {
      check: {
        id: 'cycle',
        author: person('B'),
        participants: [person('C')],
        body: 'question',
        createdAt: '2026-12-18',
        claimed: false,
        canClaim: true,
        canClose: false,
      },
    });
    const work = [
      target,
      step('prior', 'A'),
      step('requester', 'B'),
      step('participant', 'C'),
      step('mine', 'D', { mine: true }),
      step('mine-again', 'D'),
      step('result', 'E', { parentId: 'target', checkId: 'cycle' }),
      step('elsewhere', 'E'),
      step('old', 'F', { parentId: 'target', checkId: 'previous' }),
      step('deleted', 'G', { body: '' }),
      step('edited', 'H', { supersededBy: 'new' }),
    ];
    expect(peerMatches(work, target).map(match => match.evidence.id)).toEqual(['old']);
    expect(peerMatches([target], target)).toEqual([]);
  });
  it('does not infer a shared premise from unavailable versions or suggest people for a withdrawn step', () => {
    const target = step('target', 'A', { dependsOn: ['gone', 'missing'] });
    const work = [target, step('gone', 'B', { body: '' }), step('citation', 'C', { dependsOn: ['gone', 'missing'] })];
    expect(peerMatches(work, target)).toMatchObject([{ reason: 'problem' }]);
    expect(peerMatches(work.slice(1), target)).toEqual([]);
  });
});

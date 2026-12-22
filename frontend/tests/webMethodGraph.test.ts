import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { handleCommunityRequest, WebCommunity } from '../apps/web/community';
import { WebStorage } from '../apps/web/storage';
import { methodMentions } from '../apps/web/communityTypes';
import { methodGraph } from '../apps/web/client/methodGraph';

function fixture() {
  const service = new WebCommunity(new WebStorage(fs.mkdtempSync(path.join(os.tmpdir(), 'research-methods-'))));
  const host = { key: '1'.repeat(64), account: true };
  const guest = { key: '2'.repeat(64), account: true };
  service.setProfile(host, { handle: 'Alice' });
  service.setProfile(guest, { handle: 'Bruno' });
  const source = service.changeProof(host, 'goldbach', {
    action: 'approach',
    title: 'Question',
    body: 'Consider the endpoint.',
  }).steps[0]!;
  const lemma = service
    .changeProof(guest, 'goldbach', {
      action: 'reply',
      kind: 'lemma',
      parentId: source.id,
      body: 'A scaling argument. A second scaling argument.',
    })
    .steps.at(-1)!;
  const target = service.changeProof(host, 'falconer-plane', {
    action: 'approach',
    title: 'Plan',
    body: 'Consider the distance measure.',
  }).steps[0]!;
  return { service, host, guest, lemma, target };
}
describe('method atlas', () => {
  it('keeps different problems distinct and avoids false Chinese word boundaries', () => {
    expect(methodMentions('二阶矩阵、格指数和各处')).toEqual([]);
    expect(methodMentions('二阶矩与筛法，再用筛法').map(entry => entry.id)).toEqual(['moments', 'sieve']);
    const graph = methodGraph([]);
    expect(graph.find(item => item.id === 'sieve')?.entries.map(item => item.problem.id)).toEqual(
      expect.arrayContaining(['goldbach', 'twin-primes']),
    );
    for (const item of graph) expect(new Set(item.entries.map(entry => entry.problem.id)).size).toBeGreaterThan(1);
  });
  it('joins a bilingual lemma and review without counting a mention twice or attributing a review to the author', async () => {
    const { service, guest, lemma, target } = fixture();
    const graph = () => methodGraph(service.methodRecords()).find(item => item.id === 'scaling');
    expect(graph()).toBeUndefined();
    service.changeProof(guest, 'falconer-plane', {
      action: 'review',
      id: target.id,
      verdict: 'missing',
      body: '请检查尺度变换。',
    });
    service.setProfile(guest, { handle: 'BrunoNow' });
    expect(graph()?.entries).toHaveLength(2);
    expect(graph()?.people).toBe(1);
    const route = await handleCommunityRequest(service, {
      method: 'GET',
      path: '/api/community/research/methods',
      body: async () => ({}),
      writable: false,
    });
    expect(route.body).toEqual(service.methodRecords());
    expect(JSON.stringify(route.body)).not.toMatch(/supporters|owner|mine|222222222222222222222222222/);
    expect(service.methodRecords().filter(item => item.method === 'scaling')).toHaveLength(2);
    expect(service.methodRecords().find(item => item.kind === 'review')).toMatchObject({
      authors: [{ id: lemma.author.id, name: 'BrunoNow' }],
      stepId: target.id,
    });
    service.changeProof(guest, 'falconer-plane', {
      action: 'withdrawReview',
      id: target.id,
      authorId: lemma.author.id,
    });
    expect(graph()).toBeUndefined();
  });
  it('removes withdrawn and superseded evidence and ignores private text', () => {
    const { service, guest, host, lemma, target } = fixture();
    const { id } = service.createGroup(host, { name: 'Private', research: true });
    service.changeGroup(host, id, { action: 'question', title: 'Private result', body: 'Private scaling argument' });
    service.changeProof(guest, 'goldbach', {
      action: 'revise',
      id: lemma.id,
      summary: 'Replace estimate',
      body: 'Different estimate.',
    });
    service.changeProof(host, 'falconer-plane', { action: 'withdraw', id: target.id });
    expect(service.methodRecords()).toEqual([]);
  });
});

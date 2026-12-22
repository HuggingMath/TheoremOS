import { describe, expect, it } from 'vitest';
import { type MethodId, type MethodRecord, type PaperThread, type ResearchQuestion } from '../apps/web/communityTypes';
import { pathIssues, pathSource, peerPaths } from '../apps/web/client/peerPaths';

const first = { id: '1'.repeat(24), name: 'Chen' };
const second = { id: '2'.repeat(24), name: 'Chen' };
const third = { id: '3'.repeat(24), name: 'Lin' };
function work(method: MethodId, fields: Partial<MethodRecord> = {}): MethodRecord {
  return {
    method,
    authors: [first],
    kind: 'step',
    problemId: 'goldbach',
    stepId: 's' + 'a'.repeat(16),
    excerpt: 'Public evidence',
    createdAt: '2026-12-12',
    ...fields,
  };
}
function question(replies: PaperThread['replies']): ResearchQuestion {
  const author = first,
    createdAt = '2026-12-13',
    body = 'An argument';
  const proof = { author, createdAt, body, reviews: [] };
  const thread: PaperThread = {
    number: 1,
    target: 'lemma',
    section: 1,
    version: 1,
    author,
    createdAt,
    body: '是否存在一致估计？',
    quote: 'An',
    start: 0,
    end: 2,
    replies,
  };
  return {
    id: 'example',
    author,
    createdAt,
    body,
    title: 'Research',
    notes: [],
    board: {
      generation: 2,
      updatedAt: createdAt,
      lemmas: [
        {
          number: 1,
          title: 'A bound',
          statement: 'Uniformity',
          proposer: author,
          dependsOn: [],
          versions: [proof, proof],
        },
      ],
    },
    paper: { generation: 2, updatedAt: createdAt, edits: [], signatures: [], threads: [thread] },
  };
}

describe('collaboration paths', () => {
  it('distinguishes authors, reviews and coauthorship even when names coincide', () => {
    const joint = work('scaling', { authors: [first, second], kind: 'joint' });
    const review = work('sieve', { authors: [second], kind: 'review' });
    const graph = peerPaths(
      [joint, joint, review, work('sieve'), work('sieve', { kind: 'review', authors: [third] })],
      first.id,
      second.id,
      new Map(),
    );
    expect(graph).toHaveLength(2);
    expect(graph.every(item => item.shared)).toBe(true);
    expect(graph.find(item => item.method.id === 'scaling')?.left).toEqual([joint]);
    expect(graph.find(item => item.method.id === 'sieve')?.right).toEqual([review]);
    expect(pathSource(review)).toContain('-by-' + second.id);
    expect(peerPaths([joint], first.id, first.id, new Map())).toEqual([]);
  });
  it('requires actual work for each link and keeps a gap separate from authorship', () => {
    const gap = work('uniform', { kind: 'gap', authors: [second], stepId: 's' + 'b'.repeat(16) });
    const records = [
      gap,
      work('uniform'),
      work('energy', { problemId: 'not-in-catalog' }),
      work('circle', { kind: 'reference' }),
      work('moments', { authors: [third] }),
      work('uniform', { kind: 'gap', problemId: 'falconer-plane', createdAt: '2026-12-14' }),
    ];
    expect(peerPaths(records, first.id, second.id, new Map())).toMatchObject([{ shared: false, right: [], gap }]);
    expect(pathSource(gap)).toBe('#research-open-goldbach@gap-' + gap.stepId);
    expect(peerPaths([gap], first.id, second.id, new Map())).toEqual([]);
  });
  it('prioritizes a live question for this lemma and drops resolved, superseded and other-lemma notes', () => {
    const reply = { version: 2, author: second, body: 'Check the energy integral.', createdAt: '2026-12-15' };
    const source = question([{ ...reply, kind: 'followup' }]);
    expect(pathIssues(source, 2).size).toBe(0);
    expect(pathIssues(source, 1).get('energy')?.thread).toBe(1);
    expect(pathIssues(question([{ ...reply, kind: 'followup', version: 1 }])).has('energy')).toBe(false);
    const workList = [
      work('sieve', { authors: [first, second], kind: 'joint' }),
      work('uniform', { authors: [second] }),
    ];
    const compare = (data: ResearchQuestion) =>
      peerPaths(workList, first.id, second.id, pathIssues(data))[0]?.method.id;
    expect(compare(source)).toBe('uniform');
    expect(compare(question([{ ...reply, kind: 'resolve' }]))).toBe('sieve');
    const proof = source.board!.lemmas[0]!.versions[1]!;
    proof.reviews.push({ ...reply, verdict: 'changes', body: 'Check the circle method', superseded: true });
    expect(pathIssues(source).has('circle')).toBe(false);
    expect(peerPaths(workList, first.id, second.id, new Map(), ['uniform'])[0]?.method.id).toBe('uniform');
  });
});

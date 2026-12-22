import {
  independentReader,
  paperTurn,
  wroteLemma,
  type PaperThread,
  type StudyGroup,
  type TeamLemma,
} from '../communityTypes';

type LemmaStatus = 'open' | 'working' | 'review' | 'recheck' | 'confirmed' | 'changes';

export function lemmaStatus(lemma: TeamLemma): LemmaStatus {
  const proof = lemma.versions.at(-1);
  const review = proof?.reviews.at(-1);
  if (review?.superseded) return 'recheck';
  if (review) return review.verdict;
  if (proof) return 'review';
  return lemma.assignee ? 'working' : 'open';
}

export function teamGaps(lemmas: TeamLemma[], threads: PaperThread[], members: StudyGroup['members']) {
  const viewer = members.find(person => person.mine)?.id;
  const present = new Set(members.map(person => person.id));
  const roots = new Map<number, number[]>();
  const nodes = lemmas.map(lemma => {
    const status = lemmaStatus(lemma);
    const proof = lemma.versions.at(-1);
    const assigned = lemma.assignee && present.has(lemma.assignee.id) ? lemma.assignee : undefined;
    const waiting = [...new Set(lemma.dependsOn.flatMap(number => roots.get(number) ?? []))];
    roots.set(lemma.number, status === 'confirmed' ? [] : waiting.length ? waiting : [lemma.number]);
    const discussions = threads.flatMap(thread => {
      if (!proof || thread.target !== 'lemma' || thread.section !== lemma.number) return [];
      const turn = paperTurn(thread, lemma.versions.length);
      if (turn === 'closed') return [];
      const answered = turn === 'verify';
      const independent = turn === 'independent';
      const person = answered ? thread.author : proof.author;
      const available = independent
        ? members.some(member => independentReader(thread, lemma, member.id))
        : present.has(person.id) && thread.author.id !== proof.author.id;
      const mine = independent
        ? !!viewer && independentReader(thread, lemma, viewer)
        : available && person.id === viewer;
      return [{ thread, answered, independent, person, mine, available }];
    });
    const canReview =
      (status === 'review' || status === 'recheck') &&
      !waiting.length &&
      assigned?.id !== viewer &&
      (!viewer || !wroteLemma(lemma, viewer));
    const canWrite = !proof || status === 'changes';
    const task: 'review' | 'claim' | 'write' | undefined = canReview
      ? 'review'
      : canWrite && !assigned
        ? 'claim'
        : canWrite && assigned?.id === viewer
          ? 'write'
          : undefined;
    return {
      lemma,
      status,
      assigned,
      waiting,
      discussions,
      task,
      mine: !!task || discussions.some(item => item.mine),
    };
  });
  const gaps = nodes.filter(node => node.status !== 'confirmed' || node.discussions.length);
  const blocked = gaps.filter(node => node.waiting.length);
  const items = gaps
    .map(node => ({
      ...node,
      affected: blocked.filter(item => item.waiting.includes(node.lemma.number)).length,
    }))
    .sort(
      (left, right) =>
        Number(!!left.waiting.length) - Number(!!right.waiting.length) ||
        right.affected - left.affected ||
        Number(right.mine) - Number(left.mine) ||
        left.lemma.number - right.lemma.number,
    );
  return {
    nodes,
    items,
    blocked: blocked.length,
    unresolved: items.reduce((total, item) => total + item.discussions.length, 0),
  };
}

export type GapMap = ReturnType<typeof teamGaps>;
export type GapFilter = 'all' | 'mine' | 'blocked' | 'discussion';

export function gapSelection(map: GapMap, filter: GapFilter, selected?: number) {
  const options = map.items.filter(item => {
    if (filter === 'mine') return item.mine;
    if (filter === 'blocked') return item.waiting.length > 0;
    if (filter === 'discussion') return item.discussions.length > 0;
    return true;
  });
  const index = Math.max(
    0,
    options.findIndex(item => item.lemma.number === selected),
  );
  const focus = options[index];
  const trail = new Set<number>();
  if (focus) {
    if (focus.waiting.length) {
      trail.add(focus.lemma.number);
      for (const node of [...map.nodes].reverse()) {
        if (!trail.has(node.lemma.number)) continue;
        for (const number of node.lemma.dependsOn) {
          if (map.nodes[number - 1]?.status !== 'confirmed') trail.add(number);
        }
      }
    } else {
      trail.add(focus.lemma.number);
      for (const node of map.nodes) {
        if (node.waiting.includes(focus.lemma.number)) trail.add(node.lemma.number);
      }
    }
  }
  return { options, index, focus, trail };
}

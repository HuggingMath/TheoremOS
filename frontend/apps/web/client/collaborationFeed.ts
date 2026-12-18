import type { CollaborationBoard, CollaborationItem } from '../communityTypes';

export type DeskData = { items: CollaborationItem[]; boards?: CollaborationBoard[] };
export const lanes = ['review', 'answer', 'claim', 'revision'] as const;
export const filters = ['all', 'unread', ...lanes] as const;
export type DeskFilter = (typeof filters)[number];
export const deskHash = (filter: DeskFilter) => '#research-teamdesk' + (filter === 'all' ? '' : '@' + filter);
export const deskFilter = (hash: string) => filters.find(filter => deskHash(filter) === hash);

export function deskLink(item: CollaborationItem) {
  const base = '#research-' + item.groupId + '-' + item.questionId + '@' + item.target + '-' + item.number;
  if (item.reviewId) return base + '/' + item.reviewId;
  if (item.kind === 'checkCitation' || item.kind === 'reviseCitation')
    return base + '/draft/cite-' + item.route + '-' + item.step + '-' + item.challenge;
  if (item.route && item.challenge) return base + '/r' + item.route + '-' + item.challenge;
  return base;
}

export function deskTarget(hash: string) {
  const citation = /\/draft\/cite-((?:[1-9]|[1-3]\d|40)-[1-9]\d{0,3}-(?:[1-9]|1\d|20))$/u.exec(hash);
  if (citation) hash = hash.slice(0, hash.lastIndexOf('/'));
  const match =
    /^(#research-G[a-f0-9]{16}-Q[a-f0-9]{16}@routes-([1-9]\d?))\/(?:(R[a-f0-9]{24})|r([1-9]\d?)-([1-9]\d?)|(v(?:[1-9]|1\d|20)|draft)|branch-([1-9]|[1-3]\d|40))$/u.exec(
      hash,
    );
  if (!match) return;
  return {
    base: match[1]!,
    number: Number(match[2]),
    reviewId: match[3],
    evolution: match[6],
    branch: match[7] ? Number(match[7]) : undefined,
    exchange: citation ? 'draft-cite-' + citation[1] : match[4] ? 'der-issue-' + match[4] + '-' + match[5] : undefined,
  };
}

export const category = (item: CollaborationItem) => {
  if (item.kind === 'claim') return 'claim';
  if (['progress', 'confirmed', 'published', 'revision'].includes(item.kind)) return 'revision';
  return ['review', 'recheck', 'verify', 'independent', 'verifyRoute', 'checkCitation', 'applyCorrection'].includes(
    item.kind,
  )
    ? 'review'
    : 'answer';
};
export const matches = (item: CollaborationItem, filter: DeskFilter) =>
  filter === 'all' || (filter === 'unread' ? !item.read : category(item) === filter);

export function nextCollaboration(items: CollaborationItem[]) {
  const review = items.filter(item => category(item) === 'review');
  const tasks = items.filter(item => category(item) === 'answer');
  return (
    items.find(item => item.target === 'routes' && !item.read) ??
    review.find(item => !item.read) ??
    tasks.find(item => !item.read) ??
    items.find(item => item.target === 'routes') ??
    review[0] ??
    tasks[0] ??
    items.find(item => !item.read)
  );
}

export function deskImpact(boards: CollaborationBoard[] | undefined, item: CollaborationItem) {
  if (!['lemma', 'annotation', 'routes'].includes(item.target)) return;
  const board = boards?.find(board => board.groupId === item.groupId && board.questionId === item.questionId);
  const origin = board?.lemmas.find(lemma => lemma.number === item.section);
  if (!board || !origin) return;
  const reachable = new Set([origin.number]);
  const downstream = board.lemmas.filter(lemma => {
    if (!lemma.dependsOn.some(number => reachable.has(number))) return false;
    reachable.add(lemma.number);
    return true;
  });
  const direct = downstream.filter(lemma => lemma.dependsOn.includes(origin.number));
  const parents = board.lemmas.filter(lemma => origin.dependsOn.includes(lemma.number));
  return {
    origin,
    downstream,
    direct,
    parents,
    base: '#research-' + board.groupId + '-' + board.questionId + '@atlas-',
  };
}

import { currentRouteRound, proofAuthors, type StudyGroup, type ResearchQuestion } from '../communityTypes';
import type { GapMap } from './teamGaps';
import { groupConsensus, reviewHandoff } from './teamConsensus';

export function progressAtlas(gaps: GapMap, group: StudyGroup, question: ResearchQuestion) {
  const viewer = group.members.find(member => member.mine)?.id;
  const owner = group.role === 'owner';
  const lemmas = gaps.nodes.map(node => node.lemma);
  const consensus = groupConsensus(lemmas, question.paper?.threads ?? [], group.externalReviews);
  const people = new Map<string, string>();
  const nodes = gaps.nodes.map((node, index) => {
    const { lemma, status, waiting, assigned } = node;
    const proof = lemma.versions.at(-1);
    const version = lemma.versions.length;
    const info = consensus[index]!;
    const handoff = reviewHandoff(lemma, group.members, info.external);
    const reports = info.external.filter(item => item.version === version && !item.closed);
    const disputes = reports.filter(item => item.response?.verdict === 'dispute');
    const routes = (lemma.routes ?? []).filter(item => item.base === version);
    const issues = routes.flatMap(route =>
      route.challenges.filter(issue => !issue.resolvedAt).map(issue => ({ issue, route })),
    );
    const authors = proof ? proofAuthors(lemma, proof) : [];
    const participants = new Map<string, string>();
    const include = (person: typeof lemma.proposer) => {
      participants.set(person.id, person.name);
      people.set(person.id, person.name);
    };
    include(lemma.proposer);
    if (assigned) include(assigned);
    for (const person of authors) include(person);
    for (const review of proof?.reviews ?? []) include(review.author);
    for (const item of reports) if (item.response) include(item.reviewer);
    for (const route of routes) {
      include(route.author);
      for (const issue of route.challenges) include(issue.author);
    }
    for (const entry of info.issues) include(entry.thread.author);
    const repair = disputes.map(item => lemma.corrections?.find(task => task.reviewId === item.id));
    for (const task of repair) if (task) include(task.editor);
    const mine: 'correct' | 'adopt' | 'assign' | 'answer' | 'resolve' | 'discussion' | 'invite' | typeof node.task =
      repair.some(task => task && !task.body && task.editor.id === viewer)
        ? 'correct'
        : assigned && assigned.id === viewer && repair.some(task => task?.body)
          ? 'adopt'
          : owner && repair.some(task => !task)
            ? 'assign'
            : issues.some(({ route, issue }) => !currentRouteRound(issue).answer && route.author.id === viewer)
              ? 'answer'
              : issues.some(({ issue }) => currentRouteRound(issue).answer && issue.author.id === viewer)
                ? 'resolve'
                : node.discussions.some(item => item.mine)
                  ? 'discussion'
                  : owner && handoff.noReader && !handoff.pending && !handoff.reports
                    ? 'invite'
                    : node.task;
    const blocked = waiting.length > 0;
    const disputed = info.state === 'disputed' || !!issues.length;
    const affected = gaps.items.find(item => item.lemma.number === lemma.number)?.affected ?? 0;
    const unresolved = info.issues.length + disputes.length + issues.length + Number(status === 'changes');
    const active = disputed || !!unresolved || status !== 'confirmed' || !!handoff.pending;
    return {
      lemma,
      status,
      assigned,
      waiting,
      authors,
      participants,
      impact: info.impact,
      affected,
      blocked,
      disputed,
      unresolved,
      active,
      handoff,
      disputes,
      issues,
      mine,
    };
  });
  return { nodes, people };
}
export type ProgressAtlas = ReturnType<typeof progressAtlas>;
export type AtlasNode = ProgressAtlas['nodes'][number];
export const atlasFilters = ['all', 'mine', 'gaps', 'blocked', 'review'] as const;
export type AtlasFilter = (typeof atlasFilters)[number];
export function atlasMatches(node: AtlasNode, filter: AtlasFilter) {
  switch (filter) {
    case 'mine':
      return !!node.mine;
    case 'gaps':
      return !!node.unresolved || node.status === 'open';
    case 'blocked':
      return node.blocked;
    case 'review':
      return node.status === 'review' || node.status === 'recheck';
    case 'all':
      return true;
  }
}
export function atlasFocus(nodes: AtlasNode[], selected: number) {
  return (
    nodes.find(item => item.lemma.number === selected) ??
    [...nodes].sort(
      (left, right) =>
        Number(right.active) - Number(left.active) ||
        Number(left.blocked) - Number(right.blocked) ||
        right.affected - left.affected ||
        Number(right.disputed) - Number(left.disputed) ||
        Number(!!right.mine) - Number(!!left.mine) ||
        left.lemma.number - right.lemma.number,
    )[0]
  );
}
export function atlasTrail(nodes: AtlasNode[], focus: AtlasNode) {
  const trail = new Set([focus.lemma.number]);
  for (const node of [...nodes].reverse())
    if (trail.has(node.lemma.number)) for (const parent of node.lemma.dependsOn) trail.add(parent);
  for (const item of focus.impact) trail.add(item.lemma.number);
  return trail;
}

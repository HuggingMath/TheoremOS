import {
  methodMentions,
  proofAuthors,
  researchMethods,
  type MethodId,
  type ResearchQuestion,
  type StudyGroup,
  type TeamLemma,
} from '../communityTypes';
import { teamConnections } from './collaborationLinks';
import { pathIssues } from './peerPaths';

export function partnerTopics(group: StudyGroup, question: ResearchQuestion, lemma: TeamLemma) {
  const topics = new Set<MethodId>(pathIssues(question, lemma.number).keys());
  const add = (body: string) => {
    for (const mention of methodMentions(body.normalize('NFKC'))) topics.add(mention.id);
  };
  for (const entry of group.externalReviews ?? []) {
    if (
      entry.number === lemma.number &&
      !entry.closed &&
      entry.version === lemma.versions.length &&
      entry.response?.verdict === 'dispute'
    )
      add(entry.response.body);
  }
  for (const route of lemma.routes ?? []) {
    if (route.base !== lemma.versions.length) continue;
    for (const issue of route.challenges) if (!issue.resolvedAt) add(issue.body);
  }
  add([lemma.title, lemma.statement, lemma.versions.at(-1)?.body].join('\n'));
  return [...topics].map(id => researchMethods.find(method => method.id === id)!);
}

type Contribution = {
  lemma: TeamLemma;
  kind: 'proof' | 'review' | 'route';
  route?: number;
  method?: MethodId;
  premise: boolean;
};

export function lemmaPartners(group: StudyGroup, question: ResearchQuestion, lemma: TeamLemma) {
  if (group.offer || !group.research) return [];
  const viewer = group.members.find(person => person.mine);
  if (!viewer) return [];
  const topics = new Set(partnerTopics(group, question, lemma).map(topic => topic.id));
  const evidence = new Map<string, Contribution[]>();
  const base = '#research-' + group.id + '-' + question.id;
  const shared = new Map<string, Set<string>>();
  for (const link of teamConnections(question, group.externalReviews ?? [], base)) {
    if (link.outdated || (link.actor.id !== viewer.id && link.peer.id !== viewer.id)) continue;
    const peer = link.actor.id === viewer.id ? link.peer : link.actor;
    const work = shared.get(peer.id) ?? new Set<string>();
    work.add(link.source);
    shared.set(peer.id, work);
  }
  for (const source of question.board?.lemmas ?? []) {
    const current = source.number === lemma.number;
    const premise = lemma.dependsOn.includes(source.number);
    const collect = (ids: string[], kind: Contribution['kind'], body: string, route?: number) => {
      const method = topics.size
        ? methodMentions(body.normalize('NFKC')).find(item => topics.has(item.id))?.id
        : undefined;
      if (!current && !premise && !method) return;
      for (const id of ids) {
        const entries = evidence.get(id) ?? [];
        entries.push({ lemma: source, kind, route, premise, method });
        evidence.set(id, entries);
      }
    };
    const proof = source.versions.at(-1);
    if (proof) {
      collect(
        proofAuthors(source, proof).map(author => author.id),
        'proof',
        proof.body,
      );
      for (const review of proof.reviews) if (!review.superseded) collect([review.author.id], 'review', review.body);
    }
    for (const route of source.routes ?? []) {
      if (route.base === source.versions.length)
        collect([route.author.id], 'route', route.title + '\n' + route.body, route.number);
    }
  }
  const priority = (entry: Contribution) => (entry.premise ? 0 : entry.lemma.number === lemma.number ? 1 : 2);
  return group.members
    .flatMap(person => {
      const entries = evidence.get(person.id);
      if (!entries || person.mine || person.id === lemma.assignee?.id) return [];
      entries.sort(
        (left, right) =>
          priority(left) - priority(right) ||
          Number(!!right.method) - Number(!!left.method) ||
          left.lemma.number - right.lemma.number,
      );
      const sources = new Set(entries.map(item => item.lemma.number));
      const together = shared.get(person.id)?.size ?? 0;
      return [
        {
          person,
          entries,
          sources: sources.size,
          together,
          network: together ? base + '@network/' + viewer.id + '/' + person.id : undefined,
        },
      ];
    })
    .sort(
      (left, right) =>
        priority(left.entries[0]!) - priority(right.entries[0]!) ||
        right.sources - left.sources ||
        right.together - left.together ||
        left.person.name.localeCompare(right.person.name),
    );
}

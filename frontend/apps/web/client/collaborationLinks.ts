import type { ExternalReview, ResearchEntry, ResearchQuestion, ResearchRecord } from '../communityTypes';
import { proofAuthors } from '../communityTypes';
import { comparisonHash } from './questionTrail';

export type Contributor = ResearchEntry['author'];
export type ConnectionKind = 'joint' | 'handoff' | 'review' | 'independent' | 'external';
export type Connection = {
  actor: Contributor;
  peer: Contributor;
  kind: ConnectionKind;
  title: string;
  source: string;
  href: string;
  createdAt: string;
  detail?: string;
  version?: number;
  outdated?: boolean;
};

export function teamConnections(question: ResearchQuestion, reviews: ExternalReview[], base: string) {
  const links: Connection[] = [];
  for (const lemma of question.board?.lemmas ?? []) {
    const { versions, number, title } = lemma;
    const add = (
      actor: Contributor,
      peer: Contributor,
      kind: ConnectionKind,
      version: number,
      createdAt: string,
      detail?: string,
      target?: string,
      superseded?: boolean,
    ) => {
      if (actor.id === peer.id) return;
      const past = version !== versions.length;
      const href =
        target ??
        (past
          ? comparisonHash(base, { section: number, from: version, to: versions.length })
          : base + '@consensus-' + number);
      links.push({
        actor,
        peer,
        kind,
        title,
        source: 'L' + number,
        version,
        createdAt,
        detail,
        href,
        outdated: past || !!superseded,
      });
    };
    versions.forEach((proof, index) => {
      const previous = index ? versions[index - 1]!.author : lemma.proposer;
      add(
        proof.author,
        previous,
        'handoff',
        index + 1,
        proof.createdAt,
        undefined,
        index ? comparisonHash(base, { section: number, from: index, to: index + 1 }) : base + '@lemma-' + number,
      );
      for (const writer of proofAuthors(lemma, proof))
        if (writer.id !== proof.author.id)
          add(writer, proof.author, 'joint', index + 1, proof.createdAt, undefined, base + '@routes-' + number);
      for (const review of proof.reviews)
        add(
          review.author,
          proof.author,
          'review',
          index + 1,
          review.createdAt,
          review.body,
          undefined,
          review.superseded,
        );
    });
    for (const thread of question.paper?.threads ?? []) {
      if (thread.target !== 'lemma' || thread.section !== number) continue;
      for (const reply of thread.replies) {
        if (reply.kind !== 'support' && reply.kind !== 'dispute') continue;
        const proof = versions[reply.version - 1];
        if (proof)
          add(
            reply.author,
            proof.author,
            'independent',
            reply.version,
            reply.createdAt,
            reply.body,
            base + '@annotation-' + thread.number,
          );
      }
    }
    for (const review of reviews) {
      if (review.number !== number || !review.response || review.closed) continue;
      const proof = versions[review.version - 1];
      if (proof)
        add(
          review.reviewer,
          proof.author,
          'external',
          review.version,
          review.response.createdAt,
          review.response.body,
          base + '@consensus-' + number,
        );
    }
  }
  return links.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function publicConnections(
  person: Contributor,
  entries: { record: ResearchRecord; title: string; source: string; href: string }[],
) {
  return entries.flatMap(({ record, title, source, href }) => {
    const seen = new Set<string>();
    return record.colleagues.flatMap(colleague => {
      const key = colleague.id + ':' + colleague.role;
      if (colleague.id === person.id || seen.has(key)) return [];
      seen.add(key);
      const kind: ConnectionKind =
        colleague.role === 'coauthor'
          ? 'joint'
          : colleague.role === 'reviewed' && record.kind === 'check'
            ? 'independent'
            : 'review';
      const [actor, peer] = colleague.role === 'reviewer' ? [colleague, person] : [person, colleague];
      return [
        {
          actor,
          peer,
          kind,
          title,
          source,
          href,
          createdAt: record.createdAt,
          detail: record.contribution ?? record.title,
        },
      ];
    });
  });
}

export function connectionIndex(links: Connection[]) {
  type Entry = { person: Contributor; partners: Map<string, Connection[]> };
  const people = new Map<string, Entry>();
  const lookup = (person: Contributor) => {
    const entry = people.get(person.id) ?? { person, partners: new Map<string, Connection[]>() };
    people.set(person.id, entry);
    return entry;
  };
  let pairs = 0;
  for (const link of links) {
    const { actor, peer } = link;
    if (actor.id === peer.id) continue;
    const left = lookup(actor),
      right = lookup(peer);
    let shared = left.partners.get(peer.id);
    if (!shared) {
      shared = [];
      left.partners.set(peer.id, shared);
      right.partners.set(actor.id, shared);
      pairs++;
    }
    shared.push(link);
  }
  const entries = [...people.values()].sort(
    (left, right) => right.partners.size - left.partners.size || left.person.name.localeCompare(right.person.name),
  );
  return { people, entries, pairs };
}

export function networkRoute(hash: string) {
  const match = /^(#research-G[a-f0-9]{16}-Q[a-f0-9]{16})@network(?:\/([a-f0-9]{24})\/([a-f0-9]{24}))?$/u.exec(hash);
  return match ? { base: match[1]!, first: match[2], second: match[3] } : undefined;
}

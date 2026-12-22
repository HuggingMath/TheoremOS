import type { ProofReview, ProofStep } from '../communityTypes';
import { collectBranches } from './proofGraph';

type Person = ProofStep['author'];
export type RelationKind =
  'reply' | 'gap' | 'request' | 'checking' | 'checked' | 'premise' | 'merge' | 'joint' | 'review';
export type PeerRelation = {
  kind: RelationKind;
  actor: Person;
  origin: Person;
  source: ProofStep;
  step: ProofStep;
  review?: ProofReview;
};

export function peerRelations(steps: ProofStep[]) {
  const roots = new Map<string, string>();
  for (const branch of collectBranches(steps)) {
    const root = branch.entries[0]!.id;
    for (const entry of branch.entries) roots.set(entry.id, root);
  }
  const current = steps.filter(step => step.body && !step.supersededBy);
  const byId = new Map(current.map(step => [step.id, step]));
  const relations: PeerRelation[] = [];
  for (const step of current) {
    const add = (kind: RelationKind, source: ProofStep, actor = step.author, review?: ProofReview) => {
      if (actor.id === source.author.id || actor.id === source.joint?.coauthor.id) return;
      relations.push({ kind, actor, origin: source.author, source, step, review });
      if (source.joint) relations.push({ kind, actor, origin: source.joint.coauthor, source, step, review });
    };
    const parent = step.parentId && byId.get(step.parentId);
    if (parent) add(step.checkId ? 'checked' : step.kind === 'gap' ? 'gap' : 'reply', parent);
    for (const id of new Set(step.dependsOn)) {
      const premise = byId.get(id);
      if (premise && premise !== parent) add(roots.get(id) === roots.get(step.id) ? 'premise' : 'merge', premise);
    }
    if (step.check) {
      add('request', step, step.check.author);
      for (const person of step.check.participants) add('checking', step, person);
    }
    for (const review of step.reviews ?? []) {
      if (review.body.trim()) add('review', step, review.author, review);
    }
    if (step.joint && step.joint.coauthor.id !== step.author.id) {
      relations.push({ kind: 'joint', actor: step.joint.coauthor, origin: step.author, source: step, step });
    }
  }
  return relations.reverse();
}

export function peerNetwork(links: PeerRelation[]) {
  const people = new Map<string, { person: Person; partners: Map<string, PeerRelation[]> }>();
  const member = (person: Person) => {
    const entry = people.get(person.id) ?? { person, partners: new Map<string, PeerRelation[]>() };
    people.set(person.id, entry);
    return entry;
  };
  let pairs = 0;
  for (const link of links) {
    const left = member(link.origin);
    const right = member(link.actor);
    let records = left.partners.get(link.actor.id);
    if (!records) {
      records = [];
      left.partners.set(link.actor.id, records);
      right.partners.set(link.origin.id, records);
      pairs++;
    }
    records.push(link);
  }
  const entries = [...people.values()].sort(
    (left, right) => right.partners.size - left.partners.size || left.person.name.localeCompare(right.person.name),
  );
  return { entries, people, pairs };
}

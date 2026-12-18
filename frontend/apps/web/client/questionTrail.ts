import type { ResearchEntry, ResearchNote, ResearchQuestion, TeamLemma } from '../communityTypes';

export type ProofRange = { section: number; from: number; to: number };
export type Timeline = true | ProofRange;

export function timelineRoute(hash: string) {
  const match =
    /^(#research-G[a-f0-9]{16}-Q[a-f0-9]{16})@timeline(?:\/L([1-9]\d{0,2})\/v([1-9]\d{0,2})-v([1-9]\d{0,2}))?$/u.exec(
      hash,
    );
  if (!match) return;
  const timeline: Timeline = match[2]
    ? { section: Number(match[2]), from: Number(match[3]), to: Number(match[4]) }
    : true;
  return { base: match[1]!, timeline };
}

export function comparisonHash(base: string, range: ProofRange) {
  return base + '@timeline/L' + range.section + '/v' + range.from + '-v' + range.to;
}

export function comparedLemma(question: ResearchQuestion, range: ProofRange) {
  const lemma = question.board?.lemmas.find(item => item.number === range.section);
  if (!lemma || range.from < 1 || range.from >= range.to || range.to > lemma.versions.length) return;
  return lemma;
}

export function reviewContext(question: ResearchQuestion, lemma: TeamLemma, version: number) {
  const proof = lemma.versions[version - 1]!;
  const threads = (question.paper?.threads ?? []).filter(
    thread =>
      thread.target !== 'note' &&
      thread.section === lemma.number &&
      (thread.version === version || thread.replies.some(reply => reply.version === version)),
  );
  return { reviews: proof.reviews, threads };
}

type TrailKind =
  | ResearchNote['kind']
  | 'question'
  | 'proof'
  | 'confirmed'
  | 'changes'
  | 'superseded'
  | 'edition'
  | 'section'
  | 'objection'
  | 'answer'
  | 'followup'
  | 'consult'
  | 'support'
  | 'dispute'
  | 'withdraw'
  | 'resolve';
export type TrailEvent = Pick<ResearchEntry, 'createdAt' | 'author' | 'body'> & {
  key: string;
  kind: TrailKind;
  section?: number;
  version?: number;
  sources?: { number: number; version: number }[];
  quote?: string;
  target?: string;
};

export function questionTrail(question: ResearchQuestion) {
  const events: TrailEvent[] = [
    { key: question.id, kind: 'question', createdAt: question.createdAt, author: question.author, body: question.body },
  ];
  question.notes.forEach((note, index) => {
    events.push({ ...note, key: note.id, target: 'progress-' + (index + 1) });
  });
  for (const lemma of question.board?.lemmas ?? []) {
    const section = lemma.number;
    const target = 'lemma-' + section;
    lemma.versions.forEach((proof, index) => {
      const version = index + 1;
      const key = target + '-' + version;
      events.push({
        key,
        target,
        section,
        version,
        kind: 'proof',
        author: proof.author,
        createdAt: proof.createdAt,
        body: proof.body,
      });
      proof.reviews.forEach((review, position) => {
        events.push({
          ...review,
          key: key + '-review-' + position,
          target,
          section,
          version,
          kind: review.superseded ? 'superseded' : review.verdict,
        });
      });
    });
  }
  question.manuscript?.editions.forEach((edition, index) => {
    const version = index + 1;
    const target = 'manuscript-' + version;
    events.push({ ...edition, key: target, target, version, kind: 'edition', author: edition.editor });
  });
  question.paper?.edits.forEach((edit, index) => {
    events.push({
      ...edit,
      key: 'edit-' + index,
      kind: 'section',
      author: edit.editor,
      target: 'note-' + edit.section,
      version: edit.proofVersion,
    });
  });
  for (const thread of question.paper?.threads ?? []) {
    const target = (thread.target === 'lemma' ? 'annotation-' : 'thread-') + thread.number;
    const { section, version, quote, author, body, createdAt } = thread;
    events.push({ key: target, target, kind: 'objection', section, version, quote, author, body, createdAt });
    thread.replies.forEach((reply, index) => {
      events.push({ ...reply, key: target + '-' + index, target, section });
    });
  }
  return events.sort((first, second) => Date.parse(first.createdAt) - Date.parse(second.createdAt));
}

export function forLemma(event: TrailEvent, number: number) {
  return !number || event.section === number || !!event.sources?.some(source => source.number === number);
}

import {
  methodMentions,
  paperTurn,
  researchMethods,
  type MethodId,
  type MethodRecord,
  type ResearchQuestion,
} from '../communityTypes';
import { openProblems } from './openProblems';
import { reviewLink } from './proofReviews';

export const pathProblems = new Map(openProblems.map(problem => [problem.id, problem]));
export type PathPerson = MethodRecord['authors'][number];
export type PathIssue = { number: number; version: number; text: string; thread?: number };

export function pathIssues(question?: ResearchQuestion, number?: number) {
  const issues = new Map<MethodId, PathIssue>();
  const remember = (item: PathIssue) => {
    for (const match of methodMentions(item.text.normalize('NFKC'))) {
      if (!issues.has(match.id)) issues.set(match.id, item);
    }
  };
  for (const lemma of question?.board?.lemmas ?? []) {
    const version = lemma.versions.length;
    if (!version || (number !== undefined && lemma.number !== number)) continue;
    const feedback = lemma.versions.at(-1)?.reviews.at(-1);
    if (feedback?.verdict === 'changes' && !feedback.superseded)
      remember({ number: lemma.number, version, text: feedback.body });
    for (const thread of question?.paper?.threads ?? []) {
      if (thread.target !== 'lemma' || thread.section !== lemma.number || paperTurn(thread, version) === 'closed')
        continue;
      const reply = thread.replies.at(-1);
      const source = { number: lemma.number, version, thread: thread.number };
      if (reply?.version === version && (reply.kind === 'followup' || reply.kind === 'dispute'))
        remember({ ...source, text: reply.body });
      remember({ ...source, text: thread.body });
    }
  }
  return issues;
}

export function pathSource(record: MethodRecord) {
  const base = '#research-open-' + record.problemId;
  if (record.kind === 'review') return reviewLink(base, 'all', record.stepId, record.authors[0]!.id);
  return base + (record.kind === 'gap' ? '@gap-' : '@collaboration-') + record.stepId;
}

export function peerPaths(
  records: MethodRecord[],
  first: string,
  second: string,
  issues: Map<MethodId, PathIssue>,
  focus: readonly MethodId[] = [],
) {
  if (first === second) return [];
  const buckets = new Map<MethodId, Map<string, MethodRecord>>();
  for (const record of records) {
    if (!record.authors.length || !pathProblems.has(record.problemId) || record.kind === 'reference') continue;
    if (record.kind !== 'gap' && !record.authors.some(person => person.id === first || person.id === second)) continue;
    const bucket = buckets.get(record.method) ?? new Map<string, MethodRecord>();
    const key = pathSource(record);
    const previous = bucket.get(key);
    if (!previous || previous.createdAt < record.createdAt) bucket.set(key, record);
    buckets.set(record.method, bucket);
  }
  return researchMethods
    .flatMap(method => {
      const entries = [...(buckets.get(method.id)?.values() ?? [])].sort(
        (left, right) =>
          right.createdAt.localeCompare(left.createdAt) || pathSource(left).localeCompare(pathSource(right)),
      );
      const work = entries.filter(item => item.kind !== 'gap');
      if (!work.length) return [];
      const contributed = (id: string) => work.filter(item => item.authors.some(person => person.id === id));
      const left = contributed(first),
        right = contributed(second);
      const shared = !!left.length && !!right.length;
      const gap = entries.find(item => item.kind === 'gap' && work.some(entry => entry.problemId === item.problemId));
      const issue = issues.get(method.id);
      const relevant = focus.includes(method.id);
      return [{ method, left, right, shared, gap, issue, relevant }];
    })
    .sort(
      (left, right) =>
        Number(!!right.issue) - Number(!!left.issue) ||
        Number(right.relevant) - Number(left.relevant) ||
        Number(right.shared) - Number(left.shared) ||
        Number(!!right.gap) - Number(!!left.gap),
    );
}

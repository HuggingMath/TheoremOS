import { methodMentions, researchMethods, type MethodId, type MethodRecord } from '../communityTypes';
import { openProblems, type OpenProblem } from './openProblems';

type Source = { section: 'direction' | 'gap' | 'known' | 'statement' | 'startingPoint'; text: OpenProblem['title'] };
export type MethodCase = { problem: OpenProblem; source?: Source; records: MethodRecord[] };
const catalog = new Map(openProblems.map(problem => [problem.id, problem]));
const index = new Map<MethodId, Map<string, Source>>();
for (const problem of openProblems) {
  const examples: Source[] = [
    ...(['direction', 'gap', 'known', 'statement'] as const).map(section => ({ section, text: problem[section] })),
    ...(problem.startingPoints ?? []).map(point => ({
      section: 'startingPoint' as const,
      text: { zh: point.title.zh + ' · ' + point.question.zh, en: point.title.en + ' · ' + point.question.en },
    })),
  ];
  for (const example of examples) {
    for (const { id } of methodMentions(example.text.zh + ' ' + example.text.en)) {
      const entries = index.get(id) ?? new Map<string, Source>();
      if (!entries.has(problem.id)) entries.set(problem.id, example);
      index.set(id, entries);
    }
  }
}
export function methodGraph(records: MethodRecord[]) {
  const byMethod = new Map<MethodId, Map<string, MethodCase>>();
  for (const [method, sources] of index) {
    const cases = new Map<string, MethodCase>();
    for (const [id, source] of sources) cases.set(id, { problem: catalog.get(id)!, source, records: [] });
    byMethod.set(method, cases);
  }
  for (const record of records) {
    const problem = catalog.get(record.problemId);
    if (!problem) continue;
    const cases = byMethod.get(record.method) ?? new Map<string, MethodCase>();
    const item = cases.get(problem.id) ?? { problem, records: [] };
    item.records.push(record);
    cases.set(problem.id, item);
    byMethod.set(record.method, cases);
  }
  return researchMethods.flatMap(method => {
    const entries = [...(byMethod.get(method.id)?.values() ?? [])].sort(
      (left, right) => right.records.length - left.records.length,
    );
    if (entries.length < 2) return [];
    const authors = new Set(
      entries.flatMap(item => item.records.flatMap(record => record.authors.map(author => author.id))),
    );
    return [{ ...method, entries, people: authors.size }];
  });
}
export function methodLink(method?: string, problem?: string) {
  return '#research-methods' + (method ? '-' + method : '') + (problem ? '@' + problem : '');
}

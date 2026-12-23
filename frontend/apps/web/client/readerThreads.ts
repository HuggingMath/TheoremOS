import type { ResearchFeedback, ResearchStatementVersion } from '../researchProjectTypes';
import { isP057, type ParticipationTopic } from './theoremParticipation';

export type Milestone = 'boundary' | 'lift' | 'scan' | 'exhaust';
export type CandidateKey = 'lemma-shortfall' | 'lemma-overlap' | 'lemma-exchange';
export type Track = Milestone | CandidateKey | 'gap' | 'graph' | 'lean' | 'discussion' | 'problem';
export type ProblemKey = `feedback-${string}`;
export type Work = Exclude<Track, 'problem'> | ProblemKey | `q${number}` | `L${number}`;
// These labels also make the saved discussion readable in the full research workspace.
export const explanationKinds = {
  intuition: ['直观理解', 'Intuition'],
  notation: ['符号与定义', 'Notation and definitions'],
  example: ['具体算例', 'Worked example'],
  approach: ['证明思路', 'Proof strategy'],
  obstacle: ['尚缺的步骤', 'Missing step'],
  firstStep: ['从哪里入手', 'Where to start'],
} as const;
export type ExplanationKind = keyof typeof explanationKinds;
export const guideKinds = Object.keys(explanationKinds) as ExplanationKind[];
export const actions = {
  ...explanationKinds,
  guide: ['AI 辅助讲解', 'AI-assisted guide'],
  start: ['我来试', 'Working on it'],
  result: ['提交结果', 'Result for review'],
  handoff: ['交接', 'Handing over'],
  comment: ['讨论', 'Discussion'],
  split: ['拆分子问题', 'Split into a subproblem'],
} as const;
export type Action = keyof typeof actions;
const subjects = {
  'lemma-shortfall': ['单目标短缺引理', 'Single-target shortfall'],
  'lemma-overlap': ['重叠邻域的节省量', 'Savings with overlapping neighborhoods'],
  'lemma-exchange': ['双点交换引理', 'Two-mark exchange'],
  boundary: ['成本等式', 'Cost identity'],
  lift: ['回到原图', 'Lift to the original graph'],
  scan: ['两遍扫描', 'Two-pass search'],
  exhaust: ['排除所有除子', 'Exclude all divisors'],
  problem: ['子问题', 'Subproblem'],
  gap: ['局部交换', 'Local exchange'],
  graph: ['算例复核', 'Graph check'],
  lean: ['Lean', 'Lean'],
  discussion: ['题目讨论', 'Problem discussion'],
} as const;
export const workHash =
  /^#work-(lemma-shortfall|lemma-overlap|lemma-exchange|gap|graph|lean|discussion|boundary|lift|scan|exhaust|feedback-[a-zA-Z0-9_-]+|q(?:[0-9]|[12][0-9]|3[0-7])|L[1-9][0-9]{0,6})(?:\/post\/(feedback-[a-zA-Z0-9_-]+))?$/;
export function isProblemKey(key: string): key is ProblemKey {
  return /^feedback-[a-zA-Z0-9_-]+$/.test(key);
}
export function trackFor(key: Work): Track {
  if (isProblemKey(key)) return 'problem';
  if (key.startsWith('q')) return 'graph';
  if (key.startsWith('L')) return 'lean';
  return key as Track;
}
export function workLabel(key: Work, en: boolean) {
  if (key.startsWith('q')) return 'q = ' + key.slice(1);
  if (key.startsWith('L')) return 'Lean ' + key;
  return subjects[trackFor(key)][en ? 1 : 0];
}
export function supportedWork(key: string, version: ResearchStatementVersion): key is Work {
  if (workHash.exec('#work-' + key)?.[1] !== key) return false;
  if (key === 'discussion' || isProblemKey(key)) return true;
  if (key === 'lean') return !!version.source;
  if (key.startsWith('L')) return !!version.source && Number(key.slice(1)) <= version.source.split('\n').length;
  return isP057(version);
}

// Store an ordinary, readable first line so the same discussion works in the full workspace.
export function heading(key: Work, action: Action, en: boolean) {
  return '[' + workLabel(key, en) + ' · ' + actions[action][en ? 1 : 0] + ']';
}
function parseHeading(text: string, version: ResearchStatementVersion, parent?: Work) {
  const first = text.split('\n', 1)[0];
  const match = /^\[(.+) · (.+)\]$/.exec(first);
  if (!match) return;
  const [, subject, verb] = match;
  const action = (Object.keys(actions) as Action[]).find(a => actions[a].some(label => label === verb));
  const topic = (Object.keys(subjects) as Track[]).find(t => subjects[t].some(label => label === subject));
  const key = topic === 'problem' ? parent : (topic ?? subject.replace(/^q = /, 'q').replace(/^Lean L/, 'L'));
  if (action && key && supportedWork(key, version) && [true, false].some(en => heading(key, action, en) === first))
    return { key, action };
}
export type Contribution = {
  entry: ResearchFeedback;
  key: Work;
  action: Action;
  body: string;
  parent?: ResearchFeedback;
};

export function postHash(row: Contribution) {
  return '#work-' + row.key + '/post/' + row.entry.id;
}

// Keep the question and response readable in clients that only show the plain discussion text.
const attemptLabels = [
  ['**核对的问题**', '**我的尝试**'],
  ['**Question under review**', '**My attempt**'],
] as const;
const reviewLabels = ['**请帮我核对**', '**Please check**'] as const;
export function reviewText(check: string, en: boolean) {
  return reviewLabels[en ? 1 : 0] + '\n' + check;
}
export function attemptBody(question: string, answer: string, en: boolean, check?: string) {
  const [prompt, response] = attemptLabels[en ? 1 : 0];
  const body = prompt + '\n' + question + '\n\n' + response + '\n' + answer;
  return check?.trim() ? body + '\n\n' + reviewText(check.trim(), en) : body;
}

type Attempt = { question: string; answer: string; check?: string };
export function attemptParts(body: string): Attempt | undefined {
  for (const [index, [prompt, response]] of attemptLabels.entries()) {
    if (!body.startsWith(prompt + '\n')) continue;
    const parts = body.slice(prompt.length + 1).split('\n\n' + response + '\n');
    if (parts.length !== 2 || !parts[0]?.trim() || !parts[1]?.trim()) return;
    const question = parts[0];
    const [answer, check, extra] = parts[1].split('\n\n' + reviewLabels[index] + '\n');
    if (answer?.trim() && check?.trim() && extra === undefined && !check.includes('\n'))
      return { question, answer, check };
    return { question, answer: parts[1] };
  }
}

// Public rows are in posting order. Only an earlier post on the same task can start a thread.
export function discussionThreads(rows: Contribution[]) {
  const byId = new Map<string, Contribution>();
  const threads = new Map<string, Contribution[]>();
  for (const row of rows) {
    const parent = row.parent && byId.get(row.parent.id);
    const thread = parent?.key === row.key ? threads.get(parent.entry.id)! : [];
    thread.push(row);
    threads.set(row.entry.id, thread);
    byId.set(row.entry.id, row);
  }
  return { byId, threads };
}

export type ReaderAttempt = Attempt & { row: Contribution; replies: number };

// The quoted question is part of the public post. Match it verbatim, including the guide credit.
export function readerAttempts(rows: Contribution[], work: Work, versionId: string) {
  const scoped = rows.filter(
    row => row.key === work && row.entry.visibility === 'public' && row.entry.statementVersionId === versionId,
  );
  const { threads } = discussionThreads(scoped);
  const attempts: ReaderAttempt[] = [];
  for (const row of scoped) {
    const thread = threads.get(row.entry.id)!;
    if (thread[0] !== row || row.action !== 'comment') continue;
    const attempt = attemptParts(row.body);
    if (attempt) attempts.push({ ...attempt, row, replies: thread.length - 1 });
  }
  return attempts.reverse();
}

export function questionAttempts(attempts: ReaderAttempt[], questions: readonly string[]) {
  const waiting = (attempt: ReaderAttempt) => Boolean(attempt.check && !attempt.replies);
  return attempts
    .filter(attempt => questions.includes(attempt.question))
    .sort((left, right) => Number(waiting(right)) - Number(waiting(left)));
}

export type Subproblem = {
  key: ProblemKey;
  parent: Work;
  entry: ResearchFeedback;
  title: string;
  question: string;
  deliverable: string;
  lemma: boolean;
};

// Keep a readable record in the existing discussion, with the server's reply id as its permalink.
export function splitBody(title: string, question: string, deliverable: string, en: boolean, lemma = false) {
  const prefix = lemma ? (en ? '[Candidate lemma]\n' : '[待证引理]\n') : '';
  return [
    prefix + title.trim(),
    question.trim(),
    (en ? 'Expected result · ' : '完成条件 · ') + deliverable.trim(),
  ].join('\n\n');
}
function parseSubproblem(body: string, entry: ResearchFeedback, parent: Work): Subproblem | undefined {
  if (!isProblemKey(entry.id)) return;
  const marker = /^(?:\[Candidate lemma\]|\[待证引理\])\n/.exec(body);
  const [title, ...rest] = body.slice(marker?.[0].length ?? 0).split('\n\n');
  const last = rest.pop();
  const question = rest.join('\n\n').trim();
  const deliverable = last?.match(/^(?:Expected result|完成条件) · (.+)$/)?.[1].trim();
  if (!title.trim() || title.length > 120 || title.includes('\n') || !question || !deliverable) return;
  return { key: entry.id, entry, parent, title, question, deliverable, lemma: !!marker };
}

export function publicContributions(
  feedback: ResearchFeedback[],
  version: ResearchStatementVersion,
  topics: ParticipationTopic[],
) {
  const known = new Map<string, { key: Work; entry: ResearchFeedback }>();
  const rows: Contribution[] = [];
  const problems = new Map<ProblemKey, Subproblem>();
  // The project appends replies after their parents. Never join a reply through a hidden or different-version post.
  for (const entry of feedback) {
    if (
      entry.kind !== 'discussion' ||
      entry.visibility !== 'public' ||
      (entry.statementVersionId && entry.statementVersionId !== version.id)
    )
      continue;
    const seed = topics.find(t => t.focus && t.source?.id === entry.id);
    if (seed) {
      known.set(entry.id, { key: seed.focus === 'construction' ? 'gap' : 'graph', entry });
      continue;
    }
    const parent = entry.sourceFeedbackId ? known.get(entry.sourceFeedbackId) : undefined;
    if (entry.sourceFeedbackId && !parent) continue;
    const tag = entry.statementVersionId === version.id ? parseHeading(entry.text, version, parent?.key) : undefined;
    const matched = tag && (!parent || parent.key === tag.key || parent.key === trackFor(tag.key));
    const key = matched ? tag.key : (parent?.key ?? 'discussion');
    let action: Action = matched ? tag.action : 'comment';
    const body = matched ? entry.text.split('\n').slice(1).join('\n').trim() : entry.text;
    if (Object.hasOwn(explanationKinds, action) && !body) action = 'comment';
    if (action === 'split') {
      const problem = parseSubproblem(body, entry, key);
      if (problem) {
        problems.set(problem.key, problem);
        known.set(entry.id, { key: problem.key, entry });
        continue;
      }
      action = 'comment';
    }
    rows.push({ key, entry, action, body, parent: parent?.entry });
    known.set(entry.id, { key, entry });
  }
  return { rows, problems };
}

// Each author controls only their own handoff. Independent checks may run in parallel.
export function openWork(rows: Contribution[]) {
  const working = new Map<string, Contribution>();
  for (const row of rows) {
    const id = row.key + '/' + row.entry.author.id;
    if (row.action === 'start') working.set(id, row);
    else if (row.action === 'result' || row.action === 'handoff') working.delete(id);
  }
  return [...working.values()];
}

// Each problem follows its parent. Roll up descendants in one pass without counting replies as problems.
export function subproblemProgress(problems: Map<ProblemKey, Subproblem>, rows: Contribution[]) {
  const progress = new Map<Work, { count: number; active: number; review: number }>();
  const active = new Set(openWork(rows).map(row => row.key));
  const results = new Set(rows.filter(row => row.action === 'result').map(row => row.key));
  for (const { key, parent } of [...problems.values()].reverse()) {
    const children = progress.get(key);
    const total = progress.get(parent) ?? { count: 0, active: 0, review: 0 };
    total.count += 1 + (children?.count ?? 0);
    total.active += Number(active.has(key)) + (children?.active ?? 0);
    total.review += Number(results.has(key)) + (children?.review ?? 0);
    progress.set(parent, total);
  }
  return progress;
}

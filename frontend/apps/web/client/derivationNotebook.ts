import { library, listBooks } from './readingLibrary';
import { examplePaper } from './readingExample';
import { rankReferences } from './theoremTools';
import { sourceMarker, type Manuscript } from './readingSource';
import { sourceHash, type ResearchProblemDraft } from './researchProblemDraft';
import type { Trial, TrialResult } from './integerTrial';
import type { ProofAttemptReview } from '../../../src/math/readableMath';

export type Help = 'hint' | 'explain' | 'review' | 'complete' | 'solve';
export type Analysis = Help | 'conditions' | 'generalize' | 'compare' | 'explore' | 'audit';
export type Citation = { book: string; section: number; label: string; quote: string; arxiv?: string };
export type WorkContext = { scope: string; title: string; problem: string; initial?: string; source?: Citation };
export type StepAnchor = { start: number; quote: string };
export type Experiment = StepAnchor & { time: number; trial: Trial; result: TrialResult };
export type StepRegion = StepAnchor & { box: [number, number, number, number] };
export type Annotation = StepAnchor & {
  id: string;
  kind: 'question' | 'verify' | 'understood' | 'insight';
  body: string;
  time: number;
};
export type ProofRoute = {
  name: string;
  status: 'working' | 'blocked' | 'paused' | 'failed' | 'drafted';
  idea: string;
};
export type Version = {
  premiseCount?: number;
  problemGiven?: true;
  projectName?: string;
  proofRoute?: ProofRoute;
  time: number;
  progressAt?: number;
  annotations?: Annotation[];
  text: string;
  problem: string;
  gap: string;
  next: string;
  tried: string;
  confirmed: boolean;
};
export type ResponseNote = {
  kind: Analysis;
  model: string;
  answer: string;
  question: string;
  depth?: number;
  problem?: string;
  selected: string;
  reviewPrefix?: string;
  wholeReview?: true;
  appeal?: { step: number; reference: string; reviewTime?: number; local?: true };
  premiseCount?: number;
  problemGiven?: true;
  time: number;
  citations: Citation[];
};
export type SyncMark = { base: string | null; pending?: string };
export type Notebook = Version & {
  sync?: SyncMark;
  origin?: { title: string; href: string; credit: string; version: string; code: string; proof: boolean };
  scope: string;
  id: string;
  serial: number;
  title: string;
  photo: string;
  transcription: string;
  regions?: StepRegion[];
  experiments?: Experiment[];
  start: number;
  end: number;
  help: Help;
  depth: number;
  versions: Version[];
  responses: ResponseNote[];
  sources: Citation[];
};
export type WorkSummary = Pick<
  Notebook,
  'scope' | 'title' | 'id' | 'time' | 'next' | 'gap' | 'confirmed' | 'sync' | 'projectName' | 'proofRoute'
> & {
  // Entries saved before project support have only the original index fields.
  tried?: string;
  lastStep?: string;
  annotation?: Pick<Annotation, 'body' | 'kind'>;
  experiment?: Pick<Experiment, 'trial' | 'result'>;
  sourceCount?: number;
  hasPhoto?: boolean;
};
export function workSummary(work: Notebook): WorkSummary {
  const { scope, title, id, time, next, gap, confirmed, sync, projectName, proofRoute, tried } = work;
  const annotation = work.annotations?.find(item => item.body.trim());
  const experiment = work.experiments?.[0];
  return {
    scope,
    title,
    id,
    time,
    next,
    gap,
    confirmed,
    sync,
    projectName,
    proofRoute,
    tried,
    lastStep: linesOf(work.text).at(-1)?.slice(0, 241),
    annotation: annotation && { kind: annotation.kind, body: annotation.body.slice(0, 241) },
    experiment: experiment && { trial: experiment.trial, result: experiment.result },
    sourceCount: work.sources.length,
    hasPhoto: !!work.photo,
  };
}
export function freshWork(context: WorkContext): Notebook {
  return {
    id: crypto.randomUUID(),
    scope: context.scope,
    title: context.title,
    problem: context.problem,
    text: context.initial ?? '',
    photo: '',
    transcription: '',
    confirmed: false,
    time: 0,
    serial: 0,
    help: 'hint',
    depth: 1,
    start: 0,
    end: 0,
    gap: '',
    next: '',
    tried: '',
    versions: [],
    responses: [],
    sources: context.source ? [context.source] : [],
  };
}
export const plainMath = (text: string) =>
  text.includes('$') ||
  text.includes('\\(') ||
  text.includes('\\[') ||
  /[\u3400-\u9fff]/u.test(text.replace(/\\text\{[^{}]*\}/gu, '')) ||
  !/[=+^_\\<>]/u.test(text)
    ? text
    : '$' + text + '$';
export function linesOf(text: string) {
  return text
    .split(/\r?\n/u)
    .map(line => line.trim())
    .filter(Boolean);
}
export function noteHref(id: string, lang: string, scope?: string) {
  const params = new URLSearchParams({ mode: 'discuss', lang, notebook: id });
  if (scope?.startsWith('solve:')) params.set('mode', 'solve');
  const match = scope?.match(/^read:(bessel|[a-f0-9-]{36}):(\d+)$/u);
  if (match) {
    params.set('mode', 'read');
    params.set('paper', match[1]!);
    params.set('section', String(Number(match[2]) + 1));
  }
  return './?' + params;
}
export async function deriveWork(candidate: ResearchProblemDraft, readText: (path: string) => Promise<string>) {
  const ref = candidate.upstream;
  if (!ref) throw new Error('Missing source');
  const code = ref.proofUrl ? await readText(ref.proofUrl) : candidate.source;
  const digest = await sourceHash(code);
  if (digest !== ref.version) throw new Error('Changed source version');
  const note = freshWork({
    scope: 'solve:edit-' + candidate.draftId,
    title: candidate.title,
    problem: candidate.statement,
    initial: candidate.focus?.text,
  });
  note.origin = {
    title: candidate.title,
    href: candidate.sourceUrl,
    credit: ref.credit,
    version: digest,
    code,
    proof: !!ref.proofUrl,
  };
  return note;
}
export function insertText(note: Notebook) {
  if (!note.origin) return note.text;
  const { title, credit, href, version } = note.origin;
  return [note.text, '', title + ' · ' + credit, href, 'SHA-256: ' + version].join('\n');
}
export function selection(line: number, anchor = line) {
  return { start: Math.min(anchor, line), end: Math.max(anchor, line) };
}
export function cleanTranscription(raw: string) {
  return raw
    .trim()
    .replace(/^`{3}(?:tex|latex|text)?\s*\n/iu, '')
    .replace(/\n`{3}$/u, '')
    .trim();
}
export function manuscriptSteps(raw: string) {
  const regions: StepRegion[] = [];
  const steps: string[] = [];
  for (const line of linesOf(cleanTranscription(raw))) {
    const prefix = /^@box\(([^)]*)\)\s*/iu.exec(line);
    const quote = line.slice(prefix?.[0].length ?? 0).trim();
    if (!quote) continue;
    if (prefix && /^\s*\d{1,4}(?:\s*,\s*\d{1,4}){3}\s*$/u.test(prefix[1]!)) {
      const [x, y, right, bottom] = prefix[1]!.split(',').map(Number) as StepRegion['box'];
      if (x < right && y < bottom && right <= 1000 && bottom <= 1000) {
        regions.push({ start: steps.length, quote, box: [x, y, right, bottom] });
      }
    }
    steps.push(quote);
  }
  return { text: steps.join('\n'), regions };
}

// Keep the original excerpt even after editing. Only move it to a different index on a unique match.
export function locateSteps(lines: string[], anchor: StepAnchor) {
  const quote = linesOf(anchor.quote);
  if (!quote.length) return;
  const matches = (at: number) => quote.every((text, offset) => lines[at + offset] === text);
  if (matches(anchor.start)) return { start: anchor.start, end: anchor.start + quote.length - 1 };
  let start = -1;
  for (let i = 0; i <= lines.length - quote.length; i++) {
    if (!matches(i)) continue;
    if (start !== -1) return;
    start = i;
  }
  if (start !== -1) return { start, end: start + quote.length - 1 };
}
export function anchorSteps(lines: string[], { start, end }: { start: number; end: number }): StepAnchor {
  return { start, quote: lines.slice(start, end + 1).join('\n') };
}
export function numberedLines(text: string, start = 0, end = Infinity) {
  return linesOf(text)
    .slice(start, end + 1)
    .map((s, i) => '[' + (start + i + 1) + '] ' + s)
    .join('\n');
}
export type LineReview = {
  index: number;
  uses?: number[];
  verdict: ProofAttemptReview['verdict'];
  citation?: true;
  basis: string;
  conditions: string;
  next: string;
};

// Accept one record for every requested line, in order. Keep free-form or partial answers as prose.
export function lineReviews(response: ResponseNote): LineReview[] | undefined {
  if (response.appeal || response.kind !== 'review' || !response.reviewPrefix) return;
  const selection = linesOf(response.selected);
  const prefix = linesOf(response.reviewPrefix);
  const parts = linesOf(cleanTranscription(response.answer));
  // Whole drafts preserve the exact submitted text. Earlier records store a normalized prefix only.
  const width = response.wholeReview ? 5 : 4;
  if (!selection.length || parts.length !== width * selection.length) return;
  if (response.wholeReview && (selection.length !== prefix.length || (response.premiseCount ?? 0) > prefix.length))
    return;
  const rows: LineReview[] = [];
  for (const [i, line] of selection.entries()) {
    const offset = i * width;
    const header = /^@step\((\d+),\s*(?:verdict\s+)?(sound|incorrect|gap|uncertain)\)$/u.exec(parts[offset]!);
    const index = prefix.length - selection.length + i;
    if (!header || index < 0 || Number(header[1]) !== index + 1 || line !== '[' + (index + 1) + '] ' + prefix[index])
      return;
    const basis = /^@basis\s+(.+)$/u.exec(parts[offset + 1]!)?.[1];
    const conditions = /^@conditions\s+(.+)$/u.exec(parts[offset + 2]!)?.[1];
    const next = /^@next\s+(.+)$/u.exec(parts[offset + 3]!)?.[1];
    if (!basis || !conditions || !next) return;
    const row: LineReview = { index, verdict: header[2] as LineReview['verdict'], basis, conditions, next };
    if (response.wholeReview) {
      // Optional editorial advice is valid only alongside an affirmative mathematical verdict.
      const edit = /^\[citation\]\s+(.+)$/u.exec(next)?.[1]?.trim();
      if (row.verdict === 'sound' && edit) {
        if (index >= (response.premiseCount ?? 0)) row.citation = true;
        row.next = edit;
      }
      const uses = /^@uses\s+(-|\?|[1-9]\d*(?:\s*,\s*[1-9]\d*)*)$/u.exec(parts[offset + 4]!)?.[1];
      if (!uses) return;
      if (uses !== '?') {
        row.uses = uses === '-' ? [] : uses.split(',').map(n => Number(n) - 1);
        if (row.uses.some(n => n >= index) || new Set(row.uses).size !== row.uses.length) return;
      }
    }
    rows.push(row);
  }
  return rows;
}

// Only propagate through explicit earlier references. A later step can be independent.
export function reviewIssues(rows: LineReview[]) {
  const first = rows.find(row => row.verdict !== 'sound');
  const disputed = new Set<number>();
  const affected = new Set<number>();
  for (const row of rows) {
    if (row.uses?.some(index => disputed.has(index))) affected.add(row.index);
    if (row.verdict !== 'sound' || affected.has(row.index)) disputed.add(row.index);
  }
  return { first, affected };
}

export function matchesReview(work: Notebook, response: ResponseNote) {
  if (!response.reviewPrefix || response.problem !== work.problem || response.problemGiven !== work.problemGiven)
    return false;
  if (response.wholeReview && (response.premiseCount ?? 0) !== (work.premiseCount ?? 0)) return false;
  const submitted = response.wholeReview
    ? work.text
    : linesOf(work.text).slice(0, linesOf(response.reviewPrefix).length).join('\n');
  return (
    submitted === response.reviewPrefix &&
    response.citations.length === work.sources.length &&
    response.citations.every(
      (c, i) =>
        c.book === work.sources[i]?.book &&
        c.section === work.sources[i]?.section &&
        c.label === work.sources[i]?.label &&
        c.quote === work.sources[i]?.quote &&
        c.arxiv === work.sources[i]?.arxiv,
    )
  );
}
export function snapshot(work: Notebook): Version {
  const { time, text, problem, gap, next, tried, confirmed, annotations, progressAt, projectName, proofRoute } = work;
  return {
    ...(projectName ? { projectName } : {}),
    ...(work.premiseCount ? { premiseCount: work.premiseCount } : {}),
    ...(work.problemGiven ? { problemGiven: true as const } : {}),
    ...(proofRoute ? { proofRoute } : {}),
    time,
    text,
    problem,
    gap,
    next,
    tried,
    confirmed,
    ...(annotations?.length ? { annotations } : {}),
    ...(progressAt !== undefined ? { progressAt } : {}),
  };
}
export function withRevision(previous: Notebook | undefined, work: Notebook, now: number) {
  const versions = work.versions;
  const projectName = work.projectName?.trim() || undefined;
  const proofRoute = work.proofRoute && { ...work.proofRoute, name: work.proofRoute.name.trim() };
  const changed =
    previous &&
    ((['text', 'problem', 'gap', 'tried', 'next', 'confirmed'] as const).some(key => previous[key] !== work[key]) ||
      previous.premiseCount !== work.premiseCount ||
      previous.problemGiven !== work.problemGiven ||
      previous.projectName !== projectName ||
      previous.proofRoute?.name !== proofRoute?.name ||
      previous.proofRoute?.status !== proofRoute?.status ||
      previous.proofRoute?.idea !== proofRoute?.idea ||
      (previous.annotations?.length ?? 0) !== (work.annotations?.length ?? 0) ||
      work.annotations?.some((note, i) => {
        const old = previous.annotations?.[i];
        return (
          !old ||
          old.id !== note.id ||
          old.time !== note.time ||
          old.body !== note.body ||
          old.kind !== note.kind ||
          old.quote !== note.quote ||
          old.start !== note.start
        );
      }));
  return {
    ...work,
    projectName,
    proofRoute,
    time: now,
    progressAt: previous && !changed ? (previous.progressAt ?? previous.time) : now,
    serial: work.serial + 1,
    versions: changed ? [snapshot(previous), ...versions] : versions,
  };
}
export function listWork(owner: string): Promise<WorkSummary[]> {
  return library<WorkSummary[]>(
    false,
    tx => tx.objectStore('workIndex').getAll(IDBKeyRange.bound([owner], [owner, []])),
    ['workIndex'],
  ).then(rows => rows.sort((a, b) => b.time - a.time));
}
export function getWork(owner: string, id: string): Promise<Notebook | undefined> {
  return library(false, tx => tx.objectStore('work').get([owner, id]), ['work']);
}
export class EditConflict extends Error {}
export async function storeWork(owner: string, work: Notebook, sync = false) {
  return writeWork(owner, work, previous => {
    const result = withRevision(previous, work, Date.now());
    if (sync) result.sync = { base: previous?.sync?.base ?? null, pending: crypto.randomUUID() };
    return result;
  });
}
// Background acknowledgements update metadata only. Other writes must still match the local serial.
export async function cacheWork(owner: string, work: Notebook, acknowledge = false) {
  return writeWork(owner, work, previous => ({ ...work, serial: acknowledge ? previous!.serial : work.serial + 1 }));
}
async function writeWork(owner: string, work: Notebook, update: (previous?: Notebook) => Notebook) {
  let result: Notebook | undefined;
  await library(
    true,
    tx => {
      const records = tx.objectStore('work');
      const key = [owner, work.id];
      const request = records.get(key);
      request.onsuccess = () => {
        const previous = request.result as Notebook | undefined;
        if ((previous?.serial ?? 0) !== work.serial) return;
        result = update(previous);
        records.put(result, key);
        tx.objectStore('workIndex').put(workSummary(result), key);
      };
      return request;
    },
    ['work', 'workIndex'],
  );
  if (!result) throw new EditConflict();
  return result;
}
export function citation(book: string, paper: Manuscript, section: number): Citation {
  const item = paper.sections[section]!;
  const marker = sourceMarker(paper, item.statement);
  return {
    book,
    section,
    label: paper.title + ' · ' + item.title + ' [' + marker + ']',
    quote: item.statement.text,
    arxiv: paper.arxiv,
  };
}
export async function searchableSources(owner: string) {
  const books = await listBooks(owner);
  const refs: Citation[] = [];
  for (const book of [...books, { id: 'bessel' }]) {
    const paper =
      book.id === 'bessel'
        ? examplePaper()
        : await library<Manuscript | undefined>(false, tx => tx.objectStore('texts').get([owner, book.id]));
    if (paper) paper.sections.forEach((_, i) => refs.push(citation(book.id, paper, i)));
  }
  return refs;
}
export function findSources(refs: Citation[], query: string, selected = '') {
  return rankReferences(refs, query, selected).results;
}
export function workRequest(work: Notebook, kind: Analysis, language: 'zh' | 'en', extra: string) {
  const focused = kind === 'review' || kind === 'conditions' || kind === 'generalize';
  const local = focused || ['hint', 'explain', 'complete'].includes(kind);
  const selected = local ? numberedLines(work.text, work.start, work.end) : numberedLines(work.text);
  const wholeReview = kind === 'review' && work.start === 0 && work.end + 1 === linesOf(work.text).length;
  const source = [
    work.origin &&
      ['Derived from', work.origin.title, work.origin.credit, 'SHA-256 ' + work.origin.version].join(' · '),
    work.problem && (work.problemGiven ? 'Additional given (confirmed by the author):\n' : 'Problem:\n') + work.problem,
    'Argument:\n' + numberedLines(work.text, 0, focused ? work.end : undefined),
    ...work.sources.map(
      (s, i) => '[S' + (i + 1) + '] ' + s.label + (s.arxiv ? ' · arXiv:' + s.arxiv : '') + '\n' + s.quote,
    ),
    kind !== 'audit' && !wholeReview && work.gap && 'Open question: ' + work.gap,
    kind === 'explore' && work.tried && 'Previous attempts: ' + work.tried,
  ]
    .filter(Boolean)
    .join('\n\n');
  const hint = [
    'Name one relevant concept only.',
    'Suggest one intermediate goal only.',
    'Suggest one concrete next operation without its result.',
  ];
  const question = [
    local
      ? 'Focus exclusively on lines ' + (work.start + 1) + '–' + (work.end + 1) + '.'
      : 'Consider the complete argument.',
    wholeReview && work.premiseCount
      ? 'The author marks lines 1–' +
        work.premiseCount +
        (work.problemGiven
          ? ' as givens alongside the additional given. These form the joint hypotheses. Check consistency and do not require one given to follow from another.'
          : ' as premises. Check these against the problem for extra assumptions. They need not follow from one another.')
      : '',
    kind === 'hint' && hint[work.depth - 1],
    kind !== 'audit' && extra.trim(),
  ]
    .filter(Boolean)
    .join('\n');
  return {
    selected,
    reviewPrefix: focused
      ? wholeReview
        ? work.text
        : linesOf(work.text)
            .slice(0, work.end + 1)
            .join('\n')
      : undefined,
    body: {
      kind,
      language,
      practice: local,
      source,
      question,
      history: [],
      ...(kind === 'review' ? { stepReview: true } : {}),
      ...(wholeReview ? { wholeReview: true as const } : {}),
      ...(kind === 'conditions' ? { hypothesisReview: true } : {}),
    },
  };
}

import type { ResearchStatementVersion } from '../researchProjectTypes';
import { leanSurfaceTokens, maskLeanCommentsAndStrings } from '../../../src/math/leanSyntax';
import { leanOutline } from './leanOutline';
import { guideChapters, guideParts } from './readingGuide';
import {
  actions,
  explanationKinds,
  guideKinds,
  type Contribution,
  type ExplanationKind,
  type Work,
} from './readerThreads';

export type GuideTask = {
  key: Work;
  title: string;
  summary: string;
  available: boolean;
  lines?: number[];
};
export type GuideContext = {
  version: ResearchStatementVersion;
  work: Work;
  subject: string;
  rows: Contribution[];
  ownerId?: string;
  details?: string;
  lines?: number[];
  tasks?: GuideTask[];
};

// Keep ambiguous short names out of both question matching and dependency lookup.
export function guideSourceIndex(source: string) {
  const headings = leanOutline(source);
  const names = new Map<string, number | null>();
  for (const h of headings) {
    for (const name of new Set([h.qualifiedName, h.name.replace(/^_root_\./u, '')])) {
      names.set(name, names.has(name) ? null : h.line);
    }
  }
  return { lines: source.split('\n'), headings, names };
}

type SourceIndex = ReturnType<typeof guideSourceIndex>;
type FocusReference = { label: string; first: number; last: number; declaration?: string };

export function guideFocus({ lines, names }: SourceIndex, question: string) {
  const matches: FocusReference[] = [];
  const unavailable = new Set<string>();
  const ambiguous = new Set<string>();
  const input = question.trim().slice(0, 400);
  const ranges =
    /(?<![\w.])(?:L|[Ll]ines?\s+)(\d+)(?:\s*[-–—~至到]\s*L?(\d+))?(?!\w)|第\s*(\d+)\s*(?:[-–—~至到]\s*第?\s*(\d+)\s*)?行/gu;
  const rest = input.replace(ranges, (label, a, b, c, d) => {
    const first = Number(a ?? c);
    const last = Number(b ?? d ?? first);
    if (first < 1 || last < first || last > lines.length || !lines[first - 1]?.trim() || !lines[last - 1]?.trim()) {
      unavailable.add(label);
    } else {
      matches.push({ label: first === last ? 'L' + first : 'L' + first + '–L' + last, first, last });
    }
    return ' ';
  });
  function declaration(token: string, explicit: boolean) {
    const name = token.replace(/^_root_\./u, '');
    const line = names.get(name);
    if (line === null) ambiguous.add(name);
    else if (line) matches.push({ label: name + ' · L' + line, first: line, last: line, declaration: name });
    else if (explicit) unavailable.add(name);
  }
  // Backticks allow short and non-Latin names. A Chinese question can also directly adjoin a Lean name.
  const prose = rest.replace(/\x60([^\x60\s]+)\x60/gu, (_, name) => {
    declaration(name, true);
    return ' ';
  });
  for (const token of leanSurfaceTokens(prose.replace(/\p{Script=Han}/gu, ' '))) {
    const name = token.replace(/\.$/u, '');
    if (name.length > 1) declaration(name, false);
  }
  return {
    matches: [...new Map(matches.map(m => [m.label, m])).values()].sort((a, b) => a.first - b.first),
    unavailable: [...unavailable],
    ambiguous: [...ambiguous],
  };
}

// Quote the selected step and the target before looking for nearby declarations. Names are
// retrieval hints only. Neither a textual match nor a missing placeholder establishes a proof.
function leanExcerpt(
  version: ResearchStatementVersion,
  index: SourceIndex,
  requested: FocusReference[],
  focus: number[],
  proof: boolean,
  budget: number,
) {
  const { lines: source, headings, names } = index;
  const included = new Set<number>();
  const add = (n: number) => {
    const line = source[n - 1];
    if (included.has(n) || !line?.trim() || line.length + 12 > budget) return;
    included.add(n);
    budget -= line.length + 12;
  };
  const range = (from: number, until: number) => {
    for (let n = Math.max(1, from); n < until && n <= source.length; n++) add(n);
  };
  const targets = new Set(version.targets?.map(t => t.theoremName.replace(/^_root_\./u, '')));
  const last = headings.findLast(h => h.kind === 'theorem');
  const main = headings.filter(h => (targets.size ? targets.has(h.qualifiedName) || targets.has(h.name) : h === last));
  const asked = requested.flatMap(({ first, last }) => (first === last ? [first] : [first, last]));
  const anchors = [...new Set([...main.map(h => h.line), ...asked, ...focus])];
  anchors.forEach(add);
  if (version.source.length <= 4000 || !anchors.length) {
    range(1, source.length + 1);
  } else {
    const code = maskLeanCommentsAndStrings(version.source).split('\n');
    const starts = new Set(headings.map(h => h.line));
    const block = [0];
    let start = 0;
    for (let i = 0; i < code.length; i++) {
      if (starts.has(i + 1) || /^\s*example\b/u.test(code[i]!)) start = i + 1;
      block.push(start);
    }
    const seen = new Set<number>();
    function signature(at: number) {
      if (!at || seen.has(at)) return;
      seen.add(at);
      // Keep the declaration's doc comment, premises and multiline type, skipping long tactic bodies.
      for (let n = at - 1; n > 0 && !code[n - 1]!.trim() && n >= at - 12; n--) add(n);
      for (let n = at; block[n] === at; n++) {
        if (code[n - 1]!.trim()) add(n);
        if (/:=\s*by\b/u.test(code[n - 1]!)) break;
      }
    }
    for (const { first, last } of requested) range(first, last + 1);
    for (const n of anchors) signature(block[n] ?? 0);
    for (const { first, last, declaration } of requested) {
      if (!declaration) range(first - 4, last + 10);
    }
    for (const n of focus) range(n - 4, n + 10);
    const selected = new Set(anchors.map(n => block[n]));
    for (const [i, line] of code.entries()) {
      if (/^\s*(?:variable|universe|namespace|open|import)\b/u.test(line)) add(i + 1);
      if (!selected.has(block[i + 1])) continue;
      if (/\b(?:sorry|admit)\b/u.test(line)) range(i - 1, i + 2);
      if (proof && /^\s*(?:let|have|suffices)\s+/u.test(line)) range(i + 1, i + 5);
    }
    // Iteration visits new lines added by signature(), so a distant definition can itself
    // lead to another definition. A set prevents cycles and preserves the original line numbers.
    for (const n of included) {
      for (const token of leanSurfaceTokens(code[n - 1]!)) {
        const at = names.get(token.replace(/^_root_\./u, ''));
        if (at) signature(at);
      }
    }
    if (proof) {
      for (const h of headings) {
        if (h.kind !== 'theorem' || seen.has(h.line)) continue;
        const type = code
          .slice(h.line - 1, h.line + 4)
          .join('\n')
          .split(':=', 1)[0]!;
        if (leanSurfaceTokens(type).some(t => seen.has(names.get(t) ?? 0))) signature(h.line);
      }
    }
  }
  const excerpt = source.some((line, index) => line.trim() && !included.has(index + 1));
  const numbered = [...included]
    .sort((a, b) => a - b)
    .map(n => '[L' + n + '] ' + source[n - 1])
    .join('\n');
  return { included, excerpt, numbered };
}

export function guideEvidence(
  { version, work, subject, rows, ownerId, details, lines = [], tasks = [] }: GuideContext,
  requested: ExplanationKind[] = guideKinds,
  draft = '',
  question = '',
  index = guideSourceIndex(version.source),
) {
  const selection = guideFocus(index, question);
  const statement = version.statement ?? '';
  const material = ['[S] Main statement', statement.slice(0, 48000)];
  if (statement.length > 48000) material.push('Statement truncated. State the limitation.');
  let length = material.join('\n').length;
  for (const assumption of version.assumptions ?? []) {
    if (length + assumption.length + 13 > 48000) {
      material.push('Additional assumptions omitted. State the limitation.');
      break;
    }
    material.push('Assumption: ' + assumption);
    length += assumption.length + 13;
  }
  const proof = requested.some(k => k === 'approach' || k === 'obstacle' || k === 'firstStep');
  const parts = guideParts(draft);
  const { chapters } = guideChapters(rows, work, version, ownerId);
  const example = parts.example ? '' : (chapters.get('example')?.[0]?.body.slice(0, 4000) ?? '');
  const needsGap = requested.includes('firstStep');
  const gap = needsGap && !parts.obstacle ? (chapters.get('obstacle')?.[0]?.body.slice(0, 4000) ?? '') : '';
  const prior = rows.filter(
    row =>
      row.key === work &&
      row.entry.visibility === 'public' &&
      row.entry.statementVersionId === version.id &&
      row.action !== 'example' &&
      !(needsGap && row.action === 'obstacle') &&
      (row.action === 'result' || row.action === 'handoff' || Object.hasOwn(explanationKinds, row.action)),
  );
  const updates = prior
    .slice(-4)
    .map(row => actions[row.action][1] + ' · ' + row.body)
    .join('\n');
  const choices = requested.includes('firstStep') ? tasks.filter(t => t.available).slice(0, 5) : [];
  const focus = [...lines];
  if (work.startsWith('L')) focus.unshift(Number(work.slice(1)));
  for (const task of choices) focus.push(...(task.lines ?? []));
  for (const ref of draft.matchAll(/\[L(\d+)\]/gu)) focus.push(Number(ref[1]));
  for (const ref of (example + '\n' + gap).matchAll(/\[L(\d+)\]/gu)) focus.push(Number(ref[1]));
  const context = [
    '[T] Selected topic',
    subject.slice(0, 1000),
    details?.slice(0, 12000),
    work.startsWith('L') ? 'Selected line ' + work : '',
    lines.length
      ? 'Related lines ' +
        lines
          .map(n => 'L' + n)
          .join(', ')
          .slice(0, 1000)
      : '',
    version.targets?.length
      ? 'Main targets ' +
        version.targets
          .map(t => t.theoremName)
          .join(', ')
          .slice(0, 3000)
      : '',
    ...material,
    updates && 'Public reports about this step. Unverified.',
    updates.slice(-(12000 - example.length - gap.length)),
    example &&
      'Published example for this topic (quoted, unverified). Check its inputs and calculation against the original sources.\n' +
        example,
    gap && 'Published obstacle for this topic (quoted, unverified). Check which inference is missing.\n' + gap,
    ...choices.map(
      (t, i) => '[W' + (i + 1) + '] Proposed task: ' + t.title.slice(0, 160) + '\n' + t.summary.slice(0, 900),
    ),
    draft && 'Existing guide (quoted draft, not source evidence):\n' + draft.slice(0, 8000),
  ]
    .filter(Boolean)
    .join('\n');
  const { numbered, included, excerpt } = leanExcerpt(
    version,
    index,
    selection.matches,
    [...new Set(focus)],
    proof,
    100000 - context.length - 128,
  );
  const heading = excerpt ? 'Lean excerpts. Omitted lines can contain other premises.' : 'Lean source';
  const incomplete = selection.matches.filter(({ first, last }) => {
    for (let n = first; n <= last; n++) {
      if (index.lines[n - 1]?.trim() && !included.has(n)) return true;
    }
    return false;
  });
  return {
    source: numbered ? context + '\n' + heading + '\n' + numbered : context,
    included,
    excerpt,
    choices,
    selection,
    incomplete,
  };
}

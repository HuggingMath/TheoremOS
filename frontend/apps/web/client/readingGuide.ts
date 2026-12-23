import type { ResearchStatementVersion } from '../researchProjectTypes';
import { leanOutline, type LeanHeading } from './leanOutline';
import { leanTheoremTypeLookup } from './leanTheoremType';
import { explanationKinds, guideKinds, type Contribution, type ExplanationKind, type Work } from './readerThreads';

export type GuideParts = Partial<Record<ExplanationKind, string>>;

// Markers leave LaTeX intact. A repeated heading makes only that section ambiguous.
export function parseSections(text: string) {
  const parts: GuideParts = {};
  const duplicates = new Set<ExplanationKind>();
  let current: ExplanationKind | undefined;
  for (const line of text.trim().split(/\r?\n/u)) {
    const title = line
      .trim()
      .replace(/^#+\s*/u, '')
      .replace(/^\*\*|\*\*$|[:：]$/gu, '');
    const marker = /^@(\w+)(?:\s*[:：]\s*|\s+)?(.*)$/u.exec(title);
    const kind = guideKinds.find(k => k === marker?.[1] || explanationKinds[k].some(name => name === title));
    if (kind) {
      if (Object.hasOwn(parts, kind)) duplicates.add(kind);
      current = kind;
      parts[kind] = (marker?.[2] ?? '') + '\n';
    } else if (current) parts[current] += line + '\n';
  }
  for (const k of duplicates) delete parts[k];
  for (const k of guideKinds) if (parts[k] !== undefined) parts[k] = parts[k]!.trim();
  return { parts, last: current };
}

export function guideParts(text: string) {
  return parseSections(text).parts;
}

// A guide is assembled only from the public version and the public replies attached to its work item.
export function notesFor(rows: Contribution[], work: Work) {
  const grouped = new Map<ExplanationKind, Map<string, Contribution>>();
  function add(kind: ExplanationKind, row: Contribution) {
    const authors = grouped.get(kind) ?? new Map<string, Contribution>();
    const id = row.entry.author.id;
    authors.set(row.action === 'guide' ? 'guide/' + id : id, row);
    grouped.set(kind, authors);
  }
  for (const row of rows) {
    if (row.key !== work) continue;
    if (row.action === 'guide') {
      const sections = guideParts(row.body);
      for (const kind of guideKinds) if (sections[kind]) add(kind, { ...row, body: sections[kind]! });
    } else if (Object.hasOwn(explanationKinds, row.action)) add(row.action as ExplanationKind, row);
  }
  return grouped;
}

// Use the same leading example in the full article, individual sections and generation requests.
export function guideChapters(rows: Contribution[], work: Work, version: ResearchStatementVersion, ownerId?: string) {
  const grouped = notesFor(
    rows.filter(row => row.entry.visibility === 'public' && row.entry.statementVersionId === version.id),
    work,
  );
  const available = guideKinds.filter(kind => grouped.has(kind));
  const rank = (row: Contribution) =>
    (row.action === 'guide' ? 3 : 0) +
    (row.entry.author.id === version.author?.id ? 0 : row.entry.author.id === ownerId ? 1 : 2);
  // A newer section from the same author supersedes that part of an older article.
  const first = available[0];
  const article =
    first && available.length > 1
      ? [...grouped.get(first)!.values()]
          .filter(
            row =>
              row.action === 'guide' &&
              available.every(
                kind => grouped.get(kind)?.get('guide/' + row.entry.author.id)?.entry.id === row.entry.id,
              ),
          )
          .sort((a, b) => rank(a) - rank(b))[0]
      : undefined;
  const chapters = new Map<ExplanationKind, Contribution[]>();
  for (const kind of available) {
    const notes = [...grouped.get(kind)!.values()];
    const priority = (row: Contribution) => (row.entry.id === article?.entry.id ? -1 : rank(row));
    chapters.set(
      kind,
      notes.sort((a, b) => priority(a) - priority(b)),
    );
  }
  return { chapters, available, article };
}

export type ReadingDeclaration = LeanHeading & { doc?: string; signature?: string; target: boolean };

// Many research files use a plain Lean block comment directly above each definition.
function docBefore(lines: string[], index: number) {
  if (index < 0 || !lines[index]!.trimEnd().endsWith('-/')) return;
  let start = index;
  while (start > 0 && !lines[start]!.includes('/-') && index - start < 60) start--;
  const comment = lines
    .slice(start, index + 1)
    .join('\n')
    .trim();
  if (/^\/--?(?![!])/u.test(comment) && comment.indexOf('-/') === comment.length - 2)
    return comment.slice(comment.startsWith('/--') ? 3 : 2, -2).trim() || undefined;
}

export function readingOutline(version: ResearchStatementVersion): ReadingDeclaration[] {
  const lines = version.source.split(/\r?\n/);
  const headings = leanOutline(version.source);
  if (!headings.length) return [];
  const lookup = leanTheoremTypeLookup(version.source);
  const targets = new Set(version.targets?.map(item => item.theoremName.replace(/^_root_\./u, '')));
  const fallback = targets.size ? undefined : headings.findLast(item => item.keyword === 'theorem');
  return headings.map(item => {
    const target = item === fallback || targets.has(item.qualifiedName) || targets.has(item.name);
    const showType = item.kind === 'theorem' && (item.sorry || target);
    return {
      ...item,
      target,
      doc: docBefore(lines, item.line - 2),
      signature: showType ? lookup(item.qualifiedName) : undefined,
    };
  });
}

// Only unpack an unambiguous prefix. Keep nested or bounded quantifiers in their original form.
export function quantifierSteps(signature: string, en: boolean) {
  let rest = signature.trim();
  const steps: { choice: string; meaning: string }[] = [];
  // Explicit Lean binders precede the colon. Keep nontrivial types intact instead of guessing their role.
  while (rest.startsWith('(')) {
    const binder = /^\(([^():\n]+?)\s*:\s*([^()\n]+)\)\s*/u.exec(rest);
    if (!binder) return [];
    const names = binder[1]!.trim();
    const type = binder[2]!.trim();
    const relation = /[=≠≤≥<>∈∉⊆∣∧∨↔]/u.test(type) && !type.includes('→');
    const meaning = relation ? (en ? 'Assume' : '已知条件') : en ? 'Given' : '给定';
    steps.push({ meaning, choice: names + ' : ' + type });
    rest = rest.slice(binder[0].length);
  }
  if (steps.length && !rest.startsWith(':')) return [];
  rest = rest.replace(/^:\s*/u, '');
  while (rest) {
    const match =
      /^([∀∃])\s*([\p{L}_][\p{L}\p{N}_'₀-₉]*(?:\s+[\p{L}_][\p{L}\p{N}_'₀-₉]*)*)(?:\s*:\s*([\p{L}ℕℤℚℝℂ_.]+))?\s*,\s*/u.exec(
        rest,
      );
    if (!match) break;
    const [, symbol, name, type] = match;
    const choice = type ? name + ' : ' + type : name;
    const meaning = symbol === '∀' ? (en ? 'Take any' : '任取') : en ? 'Find' : '找出';
    steps.push({ choice, meaning });
    rest = rest.slice(match[0].length);
  }
  if (!steps.length || !rest || /^[∀∃]/u.test(rest)) return [];
  return [...steps, { choice: rest, meaning: en ? 'Show' : '验证' }];
}

// Match the symbols that actually occur. The text describes the connective, independently of its scope.
const symbols = [
  [
    '≥',
    /≥|\\(?:ge|geq)\b/u,
    '左边至少和右边一样大，允许取等号。',
    'The left side is at least the right side. Equality is allowed.',
  ],
  [
    '≤',
    /≤|\\(?:le|leq)\b/u,
    '左边至多和右边一样大，允许取等号。',
    'The left side is at most the right side. Equality is allowed.',
  ],
  [
    '∀',
    /∀|\\forall\b/u,
    '任取一个满足条件的对象，证明对它也成立。',
    'Take an arbitrary admissible object and prove the statement for it.',
  ],
  [
    '∃',
    /∃|\\exists\b/u,
    '需要说明至少有一个对象满足要求。它可以依赖在此之前已选定的对象。',
    'Show that at least one suitable object exists. It may depend on choices made earlier in scope.',
  ],
  [
    '→',
    /→|⇒|\\(?:implies|Rightarrow|to|rightarrow)\b/u,
    '在命题之间表示推出。先假设左边成立，再推右边。在类型之间则表示函数。',
    'Between propositions, assume the left side and derive the right. Between types this denotes a function.',
  ],
  [
    '↔',
    /↔|⇔|\\(?:iff|Leftrightarrow|leftrightarrow)\b/u,
    '需要分别证明从左到右和从右到左。',
    'Prove both implications, left to right and right to left.',
  ],
  ['∧', /∧|\\(?:land|wedge)\b/u, '两项都要成立，可以分开证明。', 'Both statements must hold. Prove them separately.'],
  [
    '∨',
    /∨|\\(?:lor|vee)\b/u,
    '至少一项成立即可。作为前提时，可以分情况讨论。',
    'At least one side must hold. As a hypothesis it allows a proof by cases.',
  ],
  [
    '¬',
    /¬|\\(?:neg|lnot)\b/u,
    '假设被否定的命题成立，试着推出矛盾。',
    'Assume the proposition after the negation sign and derive a contradiction.',
  ],
] as const;
export function readingSymbols(text: string, en: boolean) {
  return symbols
    .filter(([, pattern]) => pattern.test(text))
    .map(([symbol, , zh, english]) => ({ symbol, meaning: en ? english : zh }));
}

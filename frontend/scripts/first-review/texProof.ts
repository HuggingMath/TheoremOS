import { auditArgument, parseArgument, type Audit, type Judgment } from './argument';
import { applyChanges, type Change } from './fixedMesh';
import { maskComments, maxSource } from './paperTex';

export async function readDraft(file: File) {
  if (file.size > maxSource * 4) throw Error('size');
  const source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
  if (!source.trim() || source.includes('\0') || source.length > maxSource) throw Error('source');
  return source;
}

export type Origin = { start: number; end: number; line: number; column: number };
export type TexBlock = {
  kind: string;
  title: string;
  start: number;
  end: number;
  statement: number;
  split: number;
  proof: number;
  line: number;
};
type Reference = { key: string; end: number; style: string };
export type Formula = Origin & {
  text: string;
  label?: string;
  refs: Reference[];
  operator?: number;
  cue?: Cue;
  previousOnly?: boolean;
};
export type Reading = {
  source: string;
  block: TexBlock;
  which: number;
  audit: Audit;
  sites: Formula[];
  targets: Formula[];
  implicitEnd: boolean;
};
export type Reason =
  'size' | 'pair' | 'empty' | 'delimiters' | 'formula' | 'context' | 'label' | 'citation' | 'order' | 'scope' | 'goal';
export type TexIssue = { reason: Reason; at: Origin };
export type TexDocument = { blocks: TexBlock[]; reading?: Reading; issue?: TexIssue };
export function origin(source: string, start: number, end = start + 1): Origin {
  const prefix = source.slice(0, start);
  return {
    start,
    end: Math.min(end, source.length),
    line: prefix.split(/\r\n?|\n/u).length,
    column: start - Math.max(prefix.lastIndexOf('\n'), prefix.lastIndexOf('\r')),
  };
}
class Unreadable extends Error {
  constructor(
    readonly reason: Reason,
    readonly offset: number,
  ) {
    super(reason);
  }
}
function stop(reason: Reason, offset: number): never {
  throw new Unreadable(reason, offset);
}
const spaces = (s: string) => ' '.repeat(s.length);
function blocksIn(text: string, unpaired: Origin[]) {
  const blocks: TexBlock[] = [];
  const tags = [...text.matchAll(/\\(begin|end)\s*\{(theorem|lemma|proof)\*?\}/gu)];
  for (let i = 0; i < tags.length;) {
    const begin = tags[i]!,
      end = tags[i + 1],
      proof = tags[i + 2],
      close = tags[i + 3];
    if (
      begin[1] !== 'begin' ||
      begin[2] === 'proof' ||
      end?.[1] !== 'end' ||
      end[2] !== begin[2] ||
      begin[0].includes('*') !== end[0].includes('*')
    )
      stop('pair', begin.index);
    if (proof?.[1] !== 'begin' || proof[2] !== 'proof') {
      unpaired.push(origin(text, begin.index, begin.index + begin[0].length));
      i += 2;
      continue;
    }
    if (close?.[1] !== 'end' || close[2] !== 'proof' || text.slice(end.index + end[0].length, proof.index).trim())
      stop('pair', proof.index);
    const statement = begin.index + begin[0].length;
    const title = /^\s*\[([^\]]{1,120})\]/u.exec(text.slice(statement, end.index));
    const proofStart = proof.index + proof[0].length;
    const heading = /^\s*\[[^\]]{1,120}\]/u.exec(text.slice(proofStart, close.index));
    blocks.push({
      kind: begin[2]!,
      title: title?.[1] ?? '',
      start: begin.index,
      line: origin(text, begin.index).line,
      statement: statement + (title?.[0].length ?? 0),
      split: end.index,
      proof: proofStart + (heading?.[0].length ?? 0),
      end: close.index,
    });
    i += 4;
  }
  return blocks;
}
const namePattern = /\\label\s*\{([\w:./-]+)\}/gu;
const refPattern = /\\(eqref|ref)\s*\{([\w:./-]+)\}/gu;
function references(s: string, base: number): Reference[] {
  return [...s.matchAll(refPattern)].map(m => ({ style: m[1]!, key: m[2]!, end: base + m.index + m[0].length }));
}
// Only grouping and division are expanded. Never evaluate user macros.
function normalize(text: string, offset: number) {
  let value = text
    .replace(/\\(?:quad|qquad|displaystyle|left|right)\b|\\[,!;: ]/gu, ' ')
    .replace(/\\leq?(?![a-zA-Z])/gu, '≤')
    .replace(/\\geq?(?![a-zA-Z])/gu, '≥')
    .replace(/\\(?:times|cdot)\b/gu, '*')
    .replace(/\s+/gu, ' ')
    .trim();
  for (let depth = 0; depth < 4 && /\\[dt]?frac/u.test(value); depth++) {
    value = value.replace(/\\[dt]?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/gu, '(($1)/($2))');
  }
  if (!value || value.length > 160 || /\\|[\[\]{}]|[\r\n]/u.test(value)) stop('formula', offset);
  return value;
}
function comparisons(raw: string, offset: number) {
  const formula = normalize(raw, offset);
  const parts = formula.split(/(<=|>=|[=<>≤≥])/u);
  // A fraction occupying a whole side needs no outer parentheses.
  const side = (s: string) => s.trim().replace(/^\(\(([^()]+)\)\/\((\d+)\)\)$/u, '($1)/$2');
  const format = (i: number) => side(parts[i]!) + ' ' + parts[i + 1] + ' ' + side(parts[i + 2]!);
  if (parts.length === 3) return [format(0)];
  if (parts.length === 5) return [format(0), format(2)];
  stop('formula', offset);
}

// Read a single cited formula in isolation. A label can annotate a row,
// but must never join two fragments or turn a chain into one comparison.
export function singleComparison(raw: string) {
  if (raw.length > 480 || /[\x00$%]/u.test(raw)) return;
  const labels = [...raw.matchAll(namePattern)];
  if (labels.length > 1) return;
  const label = labels[0];
  if (label && label.index !== 0 && label.index + label[0].length !== raw.length) return;
  const single = raw
    .replace(namePattern, ' ')
    .trim()
    .replace(/[,;.]$/u, '')
    .trimEnd()
    .replace(/&(?=\s*(?:[<>=≤≥]|\\[gl]eq?\b))/u, ' ');
  try {
    const terms = comparisons(single, 0);
    if (terms.length === 1) return terms[0];
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
  }
}

export type Cue = Origin & { language: 'en' | 'zh'; closing: boolean };
type Part = { sites: Formula[]; tail: Reference[]; cue?: Cue };
// Recognize only a complete closing sentence, or a cue immediately before math.
// Masked comments retain the source offsets, including across CRLF line breaks.
function proofCue(text: string, from: number, to: number, closing: boolean): Cue | undefined {
  const raw = text.slice(from, to);
  if (raw.includes('@')) return;
  const sentence = raw.trim().replace(refPattern, '@').replace(/\s+/gu, ' ');
  const english = closing
    ? /^(?:clearly|obviously|by a standard argument),?\s+(?:the (?:result|claim|conclusion) follows|this follows)(?: from (?:the preceding estimates|the assumptions|@(?:(?:,\s*| and )@)*))?[.!]?$/iu
    : /^(?:clearly|obviously|by a standard argument)\s*,?(?:\s+(?:by|from|using)\s+@(?:(?:,\s*| and )@)*,?)?(?:\s+(?:we (?:have|get|obtain)|it follows that))?$/iu;
  const chinese = closing
    ? /^(?:显然|由标准论证|由常规推导)[，,]?\s*(?:可得|得到|可知)(?:结论|所证)[。.]?$/u
    : /^(?:显然|由标准论证|由常规推导)[，,]?\s*(?:可得|可知|有|得到)?[，,]?$/u;
  const language = english.test(sentence) ? 'en' : chinese.test(sentence) ? 'zh' : undefined;
  if (!language) return;
  const start = from + raw.search(/\S/u);
  return { ...origin(text, start, start + raw.trim().length), language, closing };
}
const boundary = /\$\$?|\\[()[\]]|\\(begin|end)\s*\{(equation|align|gather|aligned)(\*?)\}/gu;
const paired: Record<string, string> = { $: '$', $$: '$$', '\\(': '\\)', '\\[': '\\]' };
function readPart(text: string, base: number, limit: number, proof: boolean, strictProse = false): Part {
  const sites: Formula[] = [];
  const content = text.slice(base, limit);
  const tokens = [...content.matchAll(boundary)];
  let carry: Reference[] = [];
  let previous = 0;
  let cue: Cue | undefined;
  let previousOnly = false;
  function prose(from: number, to: number) {
    const raw = content.slice(from, to);
    const other = raw.replace(refPattern, spaces).replace(namePattern, spaces);
    const unsupported =
      /\\(?:begin|end|eqref|ref|cref|autoref|label|tag|cite|input|include|verb|item|not|neg)\b|\b(?:unless|not|either|or|otherwise|contradiction|suppose\s+instead)\b|(?:或者|并非|不成立|反证)/iu.exec(
        other,
      );
    if (unsupported) stop('context', base + from + unsupported.index);
    if (proof && /\b(?:case|assume|suppose|if|let)\b|假设|若|设|分情况/iu.test(other)) stop('context', base + from);
    if (strictProse) {
      const extra = other
        .replace(/\\(?:implies|Rightarrow|Longrightarrow)\b/gu, ' ')
        .replace(
          /\b(?:if|let|and|for|all|then|suppose|assume|that|such|satisfy|satisfies|whenever|we have|it follows that|consequently)\b|已知|假设|满足|任意|对于|都有|成立|那么|若|设|且|和|则|有|与/giu,
          ' ',
        )
        .replace(/[\s,.;:，。；、：~]/gu, '');
      if (extra) stop('context', base + from);
    }
    const refs = references(raw, base + from);
    if (proof) {
      const separator = sites.length ? (/^\s*[.,;。；，]\s*/u.exec(raw)?.[0].length ?? 0) : 0;
      cue = proofCue(text, base + from + separator, base + to, to === content.length);
      previousOnly =
        !!sites.length && /^(?:this (?:bound|equality) gives|由此式可得)$/iu.test(raw.slice(separator).trim());
    }
    // In "$P$ by \\eqref{a}." the reference belongs to P. A new sentence
    // starting with "By ..." instead introduces the next displayed formula.
    if (proof && refs.length && sites.length && /^\s*,?\s*(?:by|using|from)\s+(?:~\s*)?\\(?:eqref|ref)\b/u.test(raw)) {
      if (/[.!?。][\s\S]*\\(?:eqref|ref)\b/u.test(raw)) stop('context', base + from);
      sites.at(-1)!.refs.push(...refs);
    } else carry.push(...refs);
  }
  function row(from: number, to: number, numbered: boolean) {
    const raw = content.slice(from, to);
    if (!raw.trim()) return;
    if (/\\(?:operatorname|textbf|tag|begin\s*\{(?!aligned\}))/u.test(raw)) stop('context', base + from);
    if (sites.length >= 12) stop('scope', base + from);
    const at = base + from;
    const labels = [...raw.matchAll(namePattern)];
    const localRefs = references(raw, at);
    if (/\\text\s*\{\s*(?:by|from|using|由|根据|据)/iu.test(raw) && !localRefs.length) stop('citation', at);
    if (proof && /\\(?:implies|Rightarrow|Longrightarrow|iff|Leftrightarrow|Longleftrightarrow)\b/u.test(raw))
      stop('context', at);
    if (labels.length > 1 || (labels.length && (!numbered || /\\(?:notag|nonumber)\b/u.test(raw))))
      stop('label', at + labels[0]!.index);
    const refs = [...carry, ...localRefs];
    carry = [];
    const masked = raw
      .replace(/\\(?:begin|end)\s*\{aligned\}/gu, spaces)
      .replace(namePattern, spaces)
      .replace(refPattern, spaces)
      .replace(/\\text\s*\{\s*(?:(?:by|from|using|由|根据|据)\s*)(?:(?:and|与|和|,|，)\s*)*\}/giu, spaces)
      .replace(/\\(?:notag|nonumber|qedhere)\b/gu, spaces);
    const clean = masked.replace(/(?:\s|[.,;，。]|&)+$/u, spaces).replace(/&(?=\s*(?:[<>=≤≥]|\\[gl]eq?\b))/gu, ' ');
    const first = clean.search(/\S/u);
    if (first < 0 && /^\s*\\end\s*\{aligned\}\s*$/u.test(raw)) return;
    if (first < 0) stop('formula', at);
    const start = at + first;
    const value = clean.trim();
    if (!proof && /^(?:[a-z]\s*,\s*)*[a-z]\s*\\in\s*\\mathbb\s*(?:R|\{R\})$/u.test(value)) return;
    if (!proof && /^[a-z]$/u.test(value) && /\b(?:let|for)\s*$/iu.test(content.slice(0, from - 1))) return;
    if (!proof && refs.length) stop('context', start);
    const implication = /\\(?:implies|Rightarrow|Longrightarrow)\b/u.exec(value);
    if (implication) {
      if (
        !value.slice(0, implication.index).trim() ||
        !value.slice(implication.index + implication[0].length).trim() ||
        /\\(?:implies|Rightarrow|Longrightarrow)\b/u.test(value.slice(implication.index + implication[0].length))
      )
        stop('goal', start);
      if (labels.length) stop('label', start);
      row(from, from + first + implication.index, false);
      row(from + first + implication.index + implication[0].length, to, false);
      return;
    }
    const groups = value.split(/\\(?:land|wedge)\b|∧|\\text\s*\{\s*(?:and|且|和)\s*\}/gu);
    const terms = groups.flatMap(group => comparisons(group, start));
    if (proof && terms.length !== 1) stop('formula', start);
    const op = value.search(/[<>]/u);
    for (const term of terms)
      sites.push({
        ...origin(text, start, start + value.length),
        text: term,
        label: labels[0]?.[1],
        refs,
        operator: op < 0 ? undefined : start + op,
        cue,
        previousOnly: previousOnly && !refs.length,
      });
    cue = undefined;
    previousOnly = false;
  }
  for (let i = 0; i < tokens.length; i++) {
    const open = tokens[i]!;
    prose(previous, open.index);
    const inside = open.index + open[0].length;
    let end = tokens[++i];
    if (open[1] === 'end' || !end) stop('delimiters', base + open.index);
    if (end[1] === 'begin' && end[2] === 'aligned' && open[2] !== 'aligned') {
      const inner = tokens[i + 1];
      if (inner?.[1] !== 'end' || inner[2] !== 'aligned') stop('delimiters', base + end.index);
      i += 2;
      end = tokens[i];
    }
    const close = open[1] ? open[0].replace('begin', 'end') : paired[open[0]];
    if (!close || end?.[0] !== close) stop('delimiters', base + open.index);
    const block = content.slice(inside, end.index);
    const nested = /\\begin\s*\{aligned\}/u.test(block);
    const body = block.replace(/\\(?:begin|end)\s*\{aligned\}/gu, spaces);
    const numbered = !!open[2] && !open[3] && open[2] !== 'aligned' && !nested;
    let start = 0;
    for (const br of body.matchAll(/\\\\(?:\[[^\]\r\n]{1,12}\])?/gu)) {
      row(inside + start, inside + br.index, numbered);
      start = br.index + br[0].length;
    }
    row(inside + start, end.index, numbered);
    previous = end.index + end[0].length;
  }
  prose(previous, content.length);
  if (!sites.length && !cue?.closing) stop('empty', base);
  return { sites, tail: carry, cue };
}

function splitStatement(text: string, block: Pick<TexBlock, 'statement' | 'split'>, statement: Part) {
  if (statement.tail.length) stop('context', block.statement);
  const final = statement.sites.at(-1)!;
  const split =
    /\\(?:implies|Rightarrow|Longrightarrow)\b|\b(?:then|consequently|we have|it follows that)\b|则|那么/giu;
  const dividers = [...text.slice(block.statement, block.split).matchAll(split)];
  if (dividers.length > 1) stop('goal', block.statement + dividers[1]!.index);
  if (!dividers.length && /\b(?:if|suppose|assume|whenever)\b|若|假设/iu.test(text.slice(block.statement, block.split)))
    stop('goal', final.start);
  const boundary = dividers.length ? block.statement + dividers[0]!.index : final.start;
  const targets = statement.sites.filter(s => s.start >= boundary);
  const premises = statement.sites.filter(s => s.start < boundary);
  if (!targets.length || targets.length > 3 || (premises.length && !dividers.length)) stop('goal', final.start);
  return { premises, targets };
}

// Read a standalone statement without inventing a proof. The application
// checker admits only connective prose so a text-only restriction cannot vanish.
export function readLinearStatement(text: string, statement: number, split: number) {
  try {
    const part = readPart(text, statement, split, false, true);
    const result = splitStatement(text, { statement, split }, part);
    if (result.premises.length > 8) stop('scope', statement);
    return result;
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    return { issue: { reason: error.reason, at: origin(text, error.offset) } };
  }
}

function interpret(source: string, text: string, block: TexBlock, which: number): Reading {
  const statement = readPart(text, block.statement, block.split, false);
  const proof = readPart(text, block.proof, block.end, true);
  const { premises, targets } = splitStatement(text, block, statement);
  const final = statement.sites.at(-1)!;
  if (premises.length + proof.sites.length > 8) stop('scope', block.proof);
  const endRefs = proof.tail;
  const finish: Formula = {
    ...(proof.cue ?? origin(text, block.end, block.end + 11)),
    cue: proof.cue,
    text: targets.map(g => g.text).join(' ∧ '),
    refs: endRefs,
  };
  const sites: Formula[] = [...premises, ...proof.sites, finish];
  const lines = premises.map(p => p.text);
  for (const item of [...proof.sites, finish]) {
    const ids = new Set<number>();
    for (const ref of item.refs) {
      const found = sites.flatMap((f, i) => (f.label === ref.key ? [i + 1] : []));
      if (!found.length) stop('citation', ref.end - 1);
      if (found.some(n => n > lines.length)) stop('order', ref.end - 1);
      for (const n of found) ids.add(n);
    }
    if (item.previousOnly || (item === finish && !item.cue && !ids.size)) ids.add(lines.length);
    const cite = ids.size ? ' [' + [...ids].join(',') + ']' : '';
    lines.push((item === finish ? '⇒ ' : '→ ') + item.text + cite);
  }
  const draft = parseArgument(lines.join('\n'), !!proof.cue?.closing);
  if ('error' in draft) {
    const where = sites[draft.line - 1];
    stop(draft.error === 'size' ? 'scope' : 'formula', where === finish ? final.start : (where?.start ?? block.start));
  }
  return {
    source,
    block,
    which,
    audit: auditArgument(draft),
    sites,
    targets,
    implicitEnd: !proof.cue && endRefs.length === 0,
  };
}
// Share a single scan of the environments and labels across all selected proofs.
export function readManuscript(source: string, which?: number) {
  const unpaired: Origin[] = [];
  let blocks: TexBlock[] = [];
  function failure(e: unknown): TexDocument {
    if (!(e instanceof Unreadable)) throw e;
    return { blocks, issue: { reason: e.reason, at: origin(source, e.offset) } };
  }
  if (source.length > maxSource) return { passages: [failure(new Unreadable('size', 0))], unpaired };
  const text = maskComments(source);
  try {
    const unsupported =
      /\\(?:verb\b|begin\s*\{(?:verbatim|minted|lstlisting|comment)\}|(?:input|include|iffalse|iftrue|renewcommand|def|catcode)\b)/u.exec(
        text,
      );
    if (unsupported) stop('context', unsupported.index);
    blocks = blocksIn(text, unpaired);
    if (!blocks[which ?? 0]) stop('pair', Math.max(0, text.search(/\\begin\{(?:theorem|lemma|proof)/u)));
    const seen = new Set<string>();
    for (const label of text.matchAll(namePattern)) {
      if (seen.has(label[1]!)) stop('label', label.index);
      seen.add(label[1]!);
    }
  } catch (e) {
    return { passages: [failure(e)], unpaired: [] };
  }
  function read(i: number): TexDocument {
    try {
      return { blocks, reading: interpret(source, text, blocks[i]!, i) };
    } catch (e) {
      return failure(e);
    }
  }
  return { passages: which === undefined ? blocks.map((_, i) => read(i)) : [read(which)], unpaired };
}
export function readTex(source: string, which = 0): TexDocument {
  return readManuscript(source, which).passages[0]!;
}
export const locationText = (at: Origin) => 'L' + at.line + ':' + at.column;
export const siteOf = (r: Reading, id: number) => r.sites[id - 1]!;
export function sourceRefs(r: Reading, ids: number[]) {
  return ids.map(n => locationText(siteOf(r, n))).join(', ');
}
export type Proposal = { change: Change; point: Origin; next: Reading };
// Patch a single token or append citations at the source anchor. Reparse the
// entire file and verify the selected goal, references and repaired step.
export function proposeTex(r: Reading, row: Judgment): Proposal | undefined {
  const item = siteOf(r, row.step.line);
  let change: Change;
  if (row.status === 'refuted' && !row.step.final && item.operator !== undefined) {
    const start = item.operator;
    const before = r.source[start]!;
    if (row.step.goals[0]?.operator !== before) return;
    const operator = before === '>' ? '\\geq' : '\\leq';
    change = { start, before, after: operator + (/[A-Za-z]/u.test(r.source[start + 1] ?? '') ? ' ' : '') };
  } else if (row.status === 'gap') {
    const last = item.refs.at(-1);
    const labels = [...new Set(row.missing.map(id => siteOf(r, id).label))];
    if (!last || labels.includes(undefined)) return;
    change = {
      start: last.end,
      before: '',
      after: labels.map(name => ', \\' + last.style + '{' + name + '}').join(''),
    };
  } else return;
  const next = readTex(applyChanges(r.source, [change]), r.which).reading;
  if (!next || next.sites.length !== r.sites.length || next.sites.at(-1)?.text !== r.sites.at(-1)?.text) return;
  const fixed = next.audit.rows.find(v => v.step.line === row.step.line);
  if (fixed?.status !== 'valid') return;
  return { change, point: origin(r.source, change.start, change.start + change.before.length), next };
}

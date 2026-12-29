import { comparison, variables, type Comparison } from './affine';
import { maskComments, maxSource, type Words } from './paperTex';
import { linearClause } from './selectedConditions';
import { type Clause } from './stepPair';
import { origin, readLinearStatement, type Formula, type Origin } from './texProof';

export const pathSample = [
  '\\begin{lemma}[Upper bounds]\\label{lem:upper}',
  'If $s\\leq 0$, then $s\\leq 1$ and $s\\leq 2$.',
  '\\end{lemma}',
  '\\begin{theorem}',
  'If $t\\leq 0$, $t\\leq -1$,',
  '$t+y\\leq 2$ and $y\\geq 1$, then $t\\leq 1$.',
  '\\end{theorem}',
  '\\begin{proof}',
  'By Lemma~\\ref{lem:upper}, $t\\leq 1$.',
  '\\end{proof}',
].join('\n');

export const conclusionSample = [
  '\\begin{lemma}[Transport weights]\\label{lem:weights}',
  'If $s\\geq -1$ and $s\\leq 1$, then',
  '$\\frac{1+s}{2}\\geq 0$ and $\\frac{1-s}{2}\\geq 0$.',
  '\\end{lemma}',
  '\\begin{theorem}',
  'If $t\\geq -1$, then $\\frac{1+t}{2}\\geq 0$.',
  '\\end{theorem}',
  '\\begin{proof}',
  'By Lemma~\\ref{lem:weights}, $\\frac{1+t}{2}\\geq 0$.',
  '\\end{proof}',
].join('\n');

export const lemmaSample = [
  '\\begin{lemma}[Lemma 3.2]\\label{lem:bound}',
  'If $u+v \\le 5$ and $v \\ge 2$, then $u \\le 3$.',
  '\\end{lemma}',
  '\\begin{theorem}',
  'If $x+y \\le 5$, $y \\ge z$ and $z \\ge 2$, then $2x \\le 6$.',
  '\\end{theorem}',
  '\\begin{proof}',
  'By Lemma~\\ref{lem:bound}, $x \\le 3$.',
  'Hence $2x \\le 6$.',
  '\\end{proof}',
].join('\n');

export const endpointLemmaSample = lemmaSample
  .replace('v \\ge 2', 'v>2')
  .replace('Lemma~\\ref{lem:bound}', 'Lemma 3.2');

type Statement = { at: Origin; body: number; limit: number; label?: string; number?: string; title: string };
export type Reference = { key: string; type: 'label' | 'number'; at: Origin; text: string };
export type LemmaSite = { at: Formula; term: Comparison };
export type Lemma = {
  at: Origin;
  quote: string;
  external: boolean;
  match: 'label' | 'number' | 'manual';
  premises: LemmaSite[];
  results: LemmaSite[];
  names: string[];
};
const heading = /^(?:Lemma|引理)[\s~]*(\d+(?:\.\d+)*)(?![\w]|\.\d)/iu;
const labels = /\\label\s*\{([\w:./-]+)\}/gu;
const unsupported =
  /\\(?:verb\b|begin\s*\{(?:verbatim|minted|lstlisting|comment)\}|(?:input|include|iffalse|iftrue|renewcommand|newcommand|def|catcode)\b)/u;

function statements(text: string) {
  const results: Statement[] = [];
  const tags = [...text.matchAll(/\\(begin|end)\s*\{(lemma\*?|theorem\*?)\}/gu)];
  for (let i = 0; i < tags.length; i += 2) {
    const start = tags[i]!,
      end = tags[i + 1];
    if (start[1] !== 'begin' || !end || end[1] !== 'end' || end[2] !== start[2]) return;
    const begin = start.index + start[0].length;
    const header = /^\s*(?:\[([^\]]{1,120})\]\s*)?(?:\\label\s*\{([\w:./-]+)\}\s*)?/u.exec(
      text.slice(begin, end.index),
    )!;
    const title = header[1]?.trim() ?? '';
    const number = heading.exec(title)?.[1] ?? (/^\d+(?:\.\d+)*$/u.test(title) ? title : undefined);
    results.push({
      at: origin(text, start.index, end.index + end[0].length),
      body: begin + header[0].length,
      limit: end.index,
      label: header[2],
      number,
      title,
    });
  }
  // A printed one-line heading outside an environment carries its own number.
  for (const line of text.matchAll(
    /^[ \t]*(?:Lemma|引理)[ \t~]*(\d+(?:\.\d+)*)(?![\w]|\.\d)[.。:：]?[ \t]+(?=(?:If|Suppose|Assume)\b|若|假设)[^\r\n]+/gimu,
  )) {
    if (results.some(block => block.at.start <= line.index && block.at.end > line.index)) continue;
    const title = heading.exec(line[0].trimStart())![0];
    const limit = line.index + line[0].length;
    results.push({
      at: origin(text, line.index, limit),
      body: line.index + line[0].indexOf(title) + title.length,
      limit,
      title,
      number: line[1],
    });
  }
  return results.sort((a, b) => a.at.start - b.at.start);
}

// Keep references in the same sentence as the chosen formula. A decimal point
// inside a printed number such as 3.2 does not end the sentence.
function references(text: string, choices: Clause[], i: number): Reference[] {
  const at = choices[i]!.at;
  const limit = choices[i - 1]?.at.end ?? 0;
  const before = text.slice(limit, at.start);
  const separator = /[。！？;；!?]|\.(?!\d)|\\(?:begin|end)\s*\{(?:proof|lemma|theorem)\*?\}(?:\s*\[[^\]]*\])?/gu;
  const masked = before.replace(/\\(?:ref|cref|autoref)\s*\{[\w:./-]+\}/gu, m => ' '.repeat(m.length));
  const last = [...masked.matchAll(separator)].at(-1);
  const from = last ? limit + last.index + last[0].length : limit;
  const after = text.slice(at.end, choices[i + 1]?.at.start);
  const suffix = /^\s*(?:\$\$?|\\[)\]]|\\end\{(?:equation|align)\*?\})?\s*[,，]?\s*(?:by\b|using\b|from\b|见)/iu.test(
    after.split(/[\r\n]/u)[0]!,
  )
    ? after.split(separator)[0]!
    : '';
  const prefix = text.slice(from, at.start);
  const parts = [
    { part: prefix, start: from },
    { part: suffix, start: at.end },
  ];
  const refs: Reference[] = [];
  for (const { part, start } of parts) {
    const pattern = /\\(?:ref|cref|autoref)\s*\{([\w:./-]+)\}|(?:\bLemma|引理)[\s~]*(\d+(?:\.\d+)*)(?![\w]|\.\d)/giu;
    for (const hit of part.matchAll(pattern)) {
      const offset = start + hit.index;
      refs.push({
        key: hit[1] ?? hit[2]!,
        type: hit[1] ? 'label' : 'number',
        at: origin(text, offset, offset + hit[0].length),
        text: hit[0],
      });
    }
  }
  return refs;
}
export function preferredCitation(source: string, choices: Clause[]) {
  const text = maskComments(source);
  const blocks = statements(text) ?? [];
  let first = -1;
  for (const [i, c] of choices.entries()) {
    if (blocks.some(b => b.at.start <= c.at.start && b.at.end > c.at.start)) continue;
    const refs = references(text, choices, i);
    if (refs.some(r => r.type === 'number' || blocks.some(b => b.label === r.key))) return i;
    if (first < 0 && refs.length) first = i;
  }
  return first;
}

export function citationContext(source: string, choices: Clause[], goal: Clause) {
  const text = maskComments(source);
  const index = choices.indexOf(goal);
  const refs = references(text, choices, index);
  const earlier = choices.slice(0, index);
  const blocks = statements(text);
  const previousEnd = blocks?.filter(b => b.at.end <= goal.at.start).at(-1)?.at.end ?? 0;
  const local = earlier.filter(c => c.scope === goal.scope && c.at.start >= previousEnd);
  let cutoff = goal.at.start;
  let parent: Clause[] = [];
  let partial = false;
  const proof = [...text.slice(0, cutoff).matchAll(/\\(begin|end)\s*\{proof\*?\}/gu)].at(-1);
  if (proof?.[1] === 'begin') {
    const owner = blocks?.filter(b => b.at.end <= proof.index).at(-1);
    if (owner) cutoff = owner.at.start;
    if (owner && !text.slice(owner.at.end, proof.index).trim()) {
      const parsed = readLinearStatement(text, owner.body, owner.limit);
      if ('issue' in parsed) partial = true;
      else {
        parent = earlier.filter(
          c => parsed.premises.some(p => p.start >= c.at.start && p.start < c.at.end) && !!linearClause(c.text),
        );
        partial = parent.length !== parsed.premises.length;
      }
    }
  }
  return { source, text, goal, refs, cutoff, blocks, parent, local, partial };
}
export type CitationContext = ReturnType<typeof citationContext>;
type Catalog = { options: Statement[]; selected?: Statement; issue?: Words };
export function lemmaCatalog(context: CitationContext, excerpt: string): Catalog {
  const external = !!excerpt.trim();
  const text = external ? maskComments(excerpt) : context.text;
  const fail = (zh: string, en: string): Catalog => ({ options: [], issue: [zh, en] });
  if (text.length > maxSource || unsupported.test(text))
    return fail(
      '请提供 32,000 字符以内的独立引理原文，去掉自定义宏和文件引用。',
      'Provide a self-contained statement of at most 32,000 characters without custom macros or file imports.',
    );
  const blocks = external ? statements(text) : context.blocks;
  if (!blocks) return fail('请检查引理或定理环境的起止标记。', 'Check the opening and closing statement environments.');
  if (external && blocks.length === 1 && !text.includes('\\begin') && text.slice(blocks[0]!.limit).trim()) {
    // A line break in a pasted statement does not end its hypotheses.
    blocks[0]!.limit = text.length;
    blocks[0]!.at = origin(text, blocks[0]!.at.start, text.length);
  }
  if (external && !blocks.length) {
    const first = text.search(/\S/u);
    const line = text.slice(first);
    const title = /^(?:Lemma|引理)[\s~]*(\d+(?:\.\d+)*)(?=\s|[.。:：]|$)[.。:：]?/iu.exec(line);
    if (first >= 0)
      blocks.push({
        at: origin(text, first, text.length),
        body: first + (title?.[0].length ?? 0),
        limit: text.length,
        title: title?.[0] ?? '',
        number: title?.[1],
      });
  }
  const options = blocks.filter(b => external || b.at.end <= context.cutoff);
  if (context.refs.length > 1)
    return fail(
      '该句有多处引用。请截取一处引用及对应公式。',
      'Several references occur in this sentence. Isolate one citation and its formula.',
    );
  const ref = context.refs[0];
  if (!ref)
    return options.length
      ? { options }
      : fail('请粘贴引理陈述，或选取前文含引理的稿件。', 'Paste a statement or select a draft with an earlier lemma.');
  const matches = blocks.filter(b => b[ref.type] === ref.key);
  if (
    matches.length > 1 ||
    (ref.type === 'label' && [...text.matchAll(labels)].filter(m => m[1] === ref.key).length > 1)
  )
    return fail(
      '标签或编号重复。请核实出处并只保留一处匹配。',
      'Duplicate label or number. Confirm the source and keep one match.',
    );
  const selected = matches[0];
  if (selected && !options.includes(selected))
    return fail(
      '引用指向当前命题或后文，请检查是否循环引用。',
      'The reference points to the current statement or a later one. Check for circularity.',
    );
  if (!selected)
    return fail(
      '未找到相符的引理。请核对标签或明确写出的编号，也可以粘贴带相同标识的原文。',
      'No matching lemma. Check the label or printed number, or paste a statement with the same identifier.',
    );
  return { options: [selected], selected };
}
export function readLemma(context: CitationContext, excerpt: string, manual?: number): Lemma | Words {
  const catalog = lemmaCatalog(context, excerpt);
  if (catalog.issue) return catalog.issue;
  const selected = catalog.selected ?? catalog.options.find(b => b.at.start === manual);
  if (!selected) return ['请选择引理原文。', 'Choose the source statement.'];
  const external = !!excerpt.trim();
  const raw = external ? excerpt : context.source;
  const parsed = readLinearStatement(maskComments(raw), selected.body, selected.limit);
  if ('issue' in parsed)
    return [
      '请检查原文中的文字条件和公式。用 If 与 then 或若与则分开假设和结论，条件写成实数线性式。',
      'Check prose and formulas. Use If and then to separate hypotheses from conclusions. Express conditions as real linear comparisons.',
    ];
  function sites(rows: Formula[]) {
    const out: LemmaSite[] = [];
    for (const at of rows) {
      const term = comparison(at.text);
      if (!term) return;
      out.push({ at, term });
    }
    return out;
  }
  const premises = sites(parsed.premises),
    results = sites(parsed.targets);
  if (!premises || !results)
    return ['引理含有无法读取的比较式，请按原文人工核对。', 'An unsupported comparison needs manual review.'];
  const names = variables([...premises, ...results].map(s => s.term));
  if (names.length > 3) return ['引理至多使用三个实变量。', 'Use at most three real variables in the lemma.'];
  return {
    at: selected.at,
    quote: raw.slice(selected.at.start, selected.at.end),
    external,
    match: context.refs[0]?.type ?? 'manual',
    premises,
    results,
    names,
  };
}

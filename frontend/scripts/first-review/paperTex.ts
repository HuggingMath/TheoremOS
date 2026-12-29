import type { Mark } from './paperMarks';

export type Words = [string, string];
export type Span = { start: number; end: number; line: number; text: string; formula: string };
export type FunctionScope = 'fixed' | 'uniform' | 'unknown';
export type TextCondition = { quote: Span; target: number; reading: string };
export type Premise = {
  reading?: string;
  state: 'used' | 'checked' | 'pending' | 'conflict';
  message: Words;
  source?: Span;
  related?: Span;
};
export type ConditionalResult =
  | { kind: 'identity'; expression: string }
  | {
      kind: 'difference';
      point: Record<string, string>;
      comparison: string;
      bindings: Record<string, string>;
      denominator?: string;
      expression?: string;
    };
export type Challenge = { given: string[]; targets: number[] };
export type Assessment = {
  given: string[];
  before: Finding['status'];
  prior?: Record<string, string>;
  outcome: 'proved' | 'example' | 'inconsistent' | 'open';
  details: Words[];
};
export type Finding = {
  assessment?: Assessment;
  conditional?: ConditionalResult;
  point?: Record<string, string>;
  denominator?: string;
  numeratorComparison?: Words;
  missing?: string[];
  blockedBy?: Span[];
  arguments?: string[];
  direction?: FunctionScope;
  premises?: Premise[];
  at: Span;
  status: 'supported' | 'gap' | 'counterexample' | 'unread';
  title: Words;
  reason: Words;
  uses: Span[];
  lemma?: string;
  direct?: boolean;
  interpretation?: { steps: Words[]; formula: string };
  replacement?: string;
};
export type Analysis = {
  challenge?: Challenge;
  textConditions?: TextCondition[];
  functionScope?: FunctionScope;
  conditions: Span[];
  findings: Finding[];
  issue?: Words;
  marks?: Mark[];
};
export const maxSource = 32000;

// Locations are always offsets in the unmodified manuscript, including CRLF.
function normalize(raw: string) {
  return raw
    .replace(/\\(?:displaystyle|left|right)\b|\\[,!;: ]|\s+|&/gu, '')
    .replace(/\\(?:Longleftrightarrow|Leftrightarrow|iff)|⇔/gu, '↔')
    .replace(/\\(?:Longrightarrow|Rightarrow|implies)|⇒/gu, '→')
    .replace(/\\(?:Longleftarrow|Leftarrow|impliedby)|⇐/gu, '←')
    .replace(/\\geq?|>=/gu, '≥')
    .replace(/\\leq?|<=/gu, '≤')
    .replace(/\\(?:varepsilon|epsilon)/gu, 'ε')
    .replace(/\\ell|ℓ/gu, 'l')
    .replace(/\\(?:cdot|times)|·/gu, '*')
    .replace(/−/gu, '-')
    .replaceAll('^{2}', '^2')
    .replaceAll('_{N}', '_N')
    .replace(/[.,;]$/u, '');
}

const delimiter = /\$\$?|\\[()[\]]|\\(?:begin|end)\{(?:align|equation|gather)\*?\}/gu;
const split = /\\qquad\b|\\quad\b|\\\\(?!\s*&?\s*=)|\\(?:begin|end)\{aligned\}/gu;

// A backslash pair is a row separator. A following percent still starts a comment.
export function maskComments(source: string) {
  return source.replace(/\\\\|\\%|%[^\r\n]*/gu, token => (token.startsWith('%') ? ' '.repeat(token.length) : token));
}

// Read math islands only. A comment masks its contents without moving nearby anchors.
export function latex(source: string): { spans: Span[]; issue?: Words } {
  const spans: Span[] = [];
  if (source.length > maxSource)
    return { spans, issue: ['请选取 32,000 字符以内的局部证明。', 'Choose an excerpt of at most 32,000 characters.'] };
  const masked = maskComments(source);
  function block(start: number, end: number, plain = false) {
    const body = masked.slice(start, end);
    let offset = 0;
    function take(until: number) {
      const raw = body.slice(offset, until);
      const content = raw
        .trim()
        .replace(/[,;.]$/u, '')
        .trimEnd();
      if (!content) return;
      const from = start + offset + raw.indexOf(content);
      const to = from + content.length;
      const formula = normalize(content.replace(/\\\\\s*&?\s*(?==)/gu, ''));
      if (!formula) return;
      spans.push({
        start: from,
        end: to,
        line: source.slice(0, from).split(/\r\n?|\n/u).length,
        text: source.slice(from, to),
        formula,
      });
    }
    for (const sep of body.matchAll(plain ? /\r?\n/gu : split)) {
      take(sep.index);
      offset = sep.index + sep[0].length;
      if (spans.length > 120) return;
    }
    take(body.length);
  }
  let close = '',
    from = 0;
  const broken: Words = [
    '公式分隔符未配对。请核对 $、\\[、\\] 和公式环境。',
    'Check paired math delimiters and environments.',
  ];
  for (const m of masked.matchAll(delimiter)) {
    if (masked[m.index - 1] === '\\') continue;
    const d = m[0];
    if (close) {
      if (d !== close) return { spans: [], issue: broken };
      block(from, m.index);
      close = '';
    } else {
      close = d.startsWith('$')
        ? d
        : d === '\\('
          ? '\\)'
          : d === '\\['
            ? '\\]'
            : d.startsWith('\\begin')
              ? d.replace('begin', 'end')
              : '';
      if (!close) return { spans: [], issue: broken };
      from = m.index + d.length;
    }
    if (spans.length > 120) break;
  }
  if (close) return { spans: [], issue: broken };
  if (!from) block(0, masked.length, true);
  if (spans.length > 120) return { spans: [], issue: ['请选取 120 个公式以内的片段。', 'Choose up to 120 formulas.'] };
  if (!spans.length)
    return {
      spans,
      issue: ['粘贴一段 LaTeX，或每行输入一条公式。', 'Paste a LaTeX excerpt or enter one formula per line.'],
    };
  return { spans };
}

export const manualTitle: Words = ['这条公式需要人工核对', 'Review this formula manually'];

export function unread(at: Span): Finding {
  return {
    at,
    status: 'unread',
    uses: [],
    title: manualTitle,
    reason: [
      '当前规则无法确定它在推导中的作用。请核对原文和所选题型。',
      'The role of this formula is unclear under the selected rules. Check the source and case.',
    ],
  };
}

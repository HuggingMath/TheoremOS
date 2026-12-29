import type { Lesson } from './sets';

export type Sentence = {
  text: string;
  start: number;
  reverse: boolean;
  supplement?: boolean;
  variable?: string;
  fact?: string;
  conflict?: string;
};
export const contradiction = '⊥';
export const manuscriptLimit = 4000;

// Keep the source span separate from the math notation used for matching.
export function notation(text: string) {
  return text
    .replace(/\\(?:\(|\)|\[|\]|left\b|right\b|,|;|!|quad\b)|\$/gu, '')
    .replace(/\\(?:smallsetminus|setminus|backslash)\b/gu, '∖')
    .replace(/\\(?:emptyset|varnothing)\b/gu, '∅')
    .replace(/\\cup\b/gu, '∪')
    .replace(/\\notin\b|\\not\s*\\in\b/gu, '∉')
    .replace(/\\in\b/gu, '∈')
    .replace(/（/gu, '(')
    .replace(/）/gu, ')')
    .replace(/\\(?![a-z])/gu, '∖')
    .trim();
}

export function sides(lesson: Lesson) {
  const [left, right] = notation(lesson.claim).replace(/\s+/gu, '').split('=');
  return { left: left!, right: right! };
}

// The four exercises use only unions and differences. Require parentheses for mixed operations.
export function splitSet(set: string) {
  let level = 0;
  let at = -1;
  for (let i = 0; i < set.length; i++) {
    const symbol = set[i];
    if (symbol === '(') level++;
    if (symbol === ')' && --level < 0) return;
    if (!level && (symbol === '∖' || symbol === '∪')) {
      if (at !== -1) return;
      at = i;
    }
  }
  if (level === 0 && at > 0) return { left: set.slice(0, at), op: set[at]!, right: set.slice(at + 1) };
}

function expression(input: string, depth = 0): string | undefined {
  if (depth > 8) return;
  if (/^[ABC∅]$/u.test(input)) return input;
  const pair = splitSet(input);
  if (!pair) {
    if (input.startsWith('(') && input.endsWith(')')) return expression(input.slice(1, -1), depth + 1);
    return;
  }
  const left = expression(pair.left, depth + 1),
    right = expression(pair.right, depth + 1);
  if (!left || !right) return;
  const group = (part: string) => (part.length === 1 ? part : '(' + part + ')');
  return group(left) + pair.op + group(right);
}

function membership(line: string) {
  const found =
    /^([a-z])\s*(∈|∉|不属于|属于|does not belong to\s+|belongs to\s+|is not in\s+|is in\s+|in\s+)(.+)$/u.exec(
      line.trim(),
    );
  if (!found) return;
  const set = expression(found[3]!.replace(/\s+/gu, ''));
  if (!set) return;
  const negative = /∉|不|\bnot\b/u.test(found[2]!);
  return { variable: found[1]!, fact: (negative ? '∉' : '∈') + set };
}

const reversal = /^(?:反过来|反之|反向|逆向|conversely\b|in reverse\b)\s*[:：]?\s*/iu;
const connect =
  /^(?:任取|任意取|取|设|令|假设|由此可知|于是|因此|故|从而|可得|所以|则|又|且|并且|得到|let\b|take\b|suppose\b|assume\b|then\b|thus\b|and\b|so\b|hence\b|therefore\b|we have\b)\s*/iu;
function read(text: string, start: number): Sentence {
  const normal = notation(text);
  const reverse = reversal.test(normal);
  const line = normal
    .replace(reversal, '')
    .replace(connect, '')
    .replace(/^we have\s+/iu, '');
  const span = { text, start, reverse };
  if (
    /^(?:矛盾|产生矛盾|这就矛盾了|得出矛盾|导出矛盾|a contradiction|contradiction|this is a contradiction|⊥)$/iu.test(
      line,
    )
  )
    return { ...span, fact: contradiction };
  const ref = /^(?:这与|与)(.+?)(?:相)?矛盾$/u.exec(line) ?? /^(?:this |which )?contradicts\s+(.+)$/iu.exec(line);
  if (ref) {
    const named = membership(ref[1]!);
    return named ? { ...span, variable: named.variable, fact: contradiction, conflict: named.fact } : span;
  }
  return { ...span, ...membership(line) };
}

export function sentences(raw: string) {
  const parts: Sentence[] = [];
  let start = 0;
  function add(end: number) {
    const segment = raw.slice(start, end);
    const text = segment.trim();
    if (!text) return;
    const prior = parts.at(-1);
    if (prior?.reverse && reversal.test(prior.text) && !prior.text.replace(reversal, '').trim()) {
      parts.pop();
      const span = read(text, start + segment.indexOf(text));
      parts.push({ ...span, reverse: true, start: prior.start, text: raw.slice(prior.start, end).trimEnd() });
    } else parts.push(read(text, start + segment.indexOf(text)));
  }
  const separators = /(?<!\\)[，,。.;；、\r\n]|\s+and\s+|(?:并且|且)(?=\s*(?:\\\(|\$)?[a-z])/gu;
  for (const match of raw.matchAll(separators)) {
    add(match.index);
    start = match.index + match[0].length;
  }
  add(raw.length);
  return parts;
}

export function formula(variable: string, fact: string) {
  if (fact === contradiction) return 'False';
  return variable + ' ' + fact[0] + ' ' + fact.slice(1).replace(/[∪∖]/gu, op => ' ' + op + ' ');
}

function contains(set: string, members: Set<string>): boolean {
  if (set.startsWith('(') && set.endsWith(')') && !splitSet(set)) return contains(set.slice(1, -1), members);
  const pair = splitSet(set);
  if (!pair) return members.has(set);
  const a = contains(pair.left, members),
    b = contains(pair.right, members);
  return pair.op === '∪' ? a || b : a && !b;
}

// A single element has exactly eight possible A/B/C membership patterns. An inconsistent
// source has no such pattern and must never be used to claim a counterexample.
export function counterexample(given: string[], goal: string) {
  for (let mask = 0; mask < 8; mask++) {
    const members = new Set(['A', 'B', 'C'].filter((_, i) => mask & (1 << i)));
    const holds = (fact: string) => fact !== contradiction && contains(fact.slice(1), members) === (fact[0] === '∈');
    if (given.every(holds) && !holds(goal)) return ['A', 'B', 'C'].map(name => (members.has(name) ? '∈' : '∉') + name);
  }
}

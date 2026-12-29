import type { Span, Words } from './paperTex';
import type { Mark } from './paperMarks';

type Binding = { value: string; uses: Span[]; steps: Words[] };
export type Bounds = { low?: bigint; high?: bigint; uses: Span[] };
type Cycle = { names: string; at: Span };
type Reading = { parts: string[]; uses: Span[]; steps: Words[]; skipped: number };

// Keep mathematical grouping distinct from TeX styling. In particular, do not
// replace bare braces with parentheses, join separated digits or eat macros.
export function compact(raw: string) {
  const text = raw
    .replace(/\\(?:left|right|displaystyle|[bB]igg?[lr]?)(?![a-zA-Z])|\\[,!;: ]/gu, ' ')
    .replace(/\\(?:cdot|times)(?![a-zA-Z])|·/gu, '*')
    .replace(/−/gu, '-')
    .replace(/\\\\\s*&?\s*(?==)|&(?=\s*=)/gu, '')
    .replace(/\\sum_\{(?:\\rm\s+cyc|\\(?:mathrm|text|operatorname)\{cyc\}|cyc)\}/gu, '\\sum_{cyc}');
  if (/\d\s+\d/u.test(text)) return;
  return text.replace(/\s+/gu, '');
}

// A sum occupies a whole side. An unparenthesized addition could be outside
// the summation, so require the author to set the scope in that case.
function oneTerm(body: string) {
  let level = 0;
  for (const c of body) {
    if (c === '(') level++;
    if (c === ')') level--;
    if (level < 0 || (!level && (c === '+' || c === '-'))) return false;
  }
  return level === 0 && body.length > 0 && /^[a-z0-9+*()^{}-]+$/u.test(body);
}

function sum(text: string, cycle: Cycle | undefined, reading: Reading) {
  if (!text.startsWith('\\sum')) return text;
  const cyclic = /^\\sum_\{cyc\}(.+)$/u.exec(text);
  if (cyclic) {
    const body = cyclic[1]!;
    if (!cycle || !oneTerm(body) || ![...cycle.names].some(c => body.includes(c))) return;
    const { names, at } = cycle;
    reading.uses.push(at);
    const rotations = [names, names.slice(1) + names[0], names[2] + names.slice(0, 2)];
    const order = rotations.map(s => '(' + [...s].join(',') + ')').join(' → ');
    reading.steps.push(['循环顺序 ' + order, 'Cyclic order ' + order]);
    const terms = rotations.map(order => body.replace(/[a-z]/gu, c => order[names.indexOf(c)] ?? c));
    return '(' + terms.join('+') + ')';
  }
  const fixed = /^\\sum_\{([a-z])=(\d{1,2})\}\^(?:\{(\d{1,2})\}|(\d))(.+)$/u.exec(text);
  if (!fixed) return;
  const index = fixed[1]!,
    start = Number(fixed[2]),
    stop = Number(fixed[3] ?? fixed[4]),
    body = fixed[5]!;
  if (stop < start || stop - start >= 12 || !oneTerm(body) || body.includes(index + '(') || /[a-z]{3}/u.test(body))
    return;
  if (!fixed[3] && /^\d/u.test(body)) return;
  const range = index + ' = ' + start + ' … ' + stop;
  reading.steps.push(['逐项代入 ' + range, 'Expand ' + range]);
  const terms = [];
  for (let i = start; i <= stop; i++) terms.push(body.replaceAll(index, '(' + i + ')'));
  return '(' + terms.join('+') + ')';
}

// Strict interior points work for both open and closed integer bounds. Leave
// empty and singleton interiors for review instead of testing outside them.
export function integerBounds(text: string, at: Span | undefined, bounds: Map<string, Bounds>) {
  const plain = text.replace(/\\leq?|≤|<=/gu, '<').replace(/\\geq?|≥|>=/gu, '>');
  if (plain.includes('>') && plain.includes('<')) return;
  const order = plain.includes('>') ? plain.split('>').reverse().join('<') : plain;
  const match = /^(?:(-?\d{1,12})<)?([a-z])(?:<(-?\d{1,12}))?$/u.exec(order);
  if (!match || (!match[1] && !match[3])) return;
  const name = match[2]!;
  let range = bounds.get(name);
  if (!range) {
    range = { uses: [] };
    bounds.set(name, range);
  }
  if (match[1]) {
    const low = BigInt(match[1]);
    if (range.low === undefined || low > range.low) range.low = low;
  }
  if (match[3]) {
    const high = BigInt(match[3]);
    if (range.high === undefined || high < range.high) range.high = high;
  }
  if (at) range.uses.push(at);
  return name;
}

export function startsScope(gap: string) {
  return /\\(?:section|subsection|begin\{(?:proof|theorem|lemma)\}|end\{(?:proof|theorem|lemma)\})/u.test(gap);
}

// The state lives for a single excerpt. A definition captures earlier bindings
// at its own location. Never use a later definition to justify an earlier step.
export function notation(source: string) {
  const bindings = new Map<string, Binding>();
  const blocked = new Set<string>();
  const scalars = new Map<string, Span>();
  const bounds = new Map<string, Bounds>();
  const assumptions: Span[] = [];
  const functions = new Map<string, Span>();
  let cycle: Cycle | undefined;
  let lastEnd = 0;
  let listing = false;

  function expand(part: string, reading: Reading, powers: Set<string>) {
    let value = sum(part, cycle, reading);
    if (!value || value.length > 1200 || /[^a-zA-Z0-9^{}*()+-]/u.test(value)) return;
    // Recognize a triple product only when all three names were explicitly listed.
    value = value.replace(/[a-z]{3,}/gu, word => {
      if (!cycle || word.length !== 3 || new Set(word).size !== 3 || ![...word].every(c => cycle!.names.includes(c)))
        return word;
      reading.uses.push(cycle.at);
      reading.steps.push(['连写乘积 ' + word, 'Product ' + word]);
      return [...word].join('*');
    });
    if (/[a-z]{3}|[a-zA-Z]\d|\)\d/u.test(value)) return;
    let result = '';
    for (let i = 0; i < value.length; i++) {
      const c = value[i]!;
      if (blocked.has(c)) return;
      const binding = bindings.get(c);
      if (binding) {
        if ([...binding.value].some(v => blocked.has(v))) return;
        reading.steps.push(...binding.steps);
        reading.uses.push(...binding.uses);
        result += '(' + binding.value + ')';
      } else result += c;
      if (/[a-zA-Z]/u.test(c) && value[i + 1] === '(') {
        const declaration = scalars.get(c);
        if (!binding && !declaration && !powers.has(c)) return;
        if (declaration) reading.uses.push(declaration);
        reading.steps.push([c + '(…) 按乘法读取', c + '(…) read as multiplication']);
        result += '*';
      }
      if (result.length > 480 || reading.uses.length > 180 || reading.steps.length > 180) return;
    }
    return result;
  }
  function unique(reading: Reading) {
    reading.uses = [...new Set(reading.uses)].sort((a, b) => a.start - b.start);
    reading.steps = [...new Map(reading.steps.map(step => [step[0], step])).values()];
    return reading;
  }
  function prepare(parts: string[]) {
    const reading: Reading = { parts: [], uses: [], steps: [], skipped: 0 };
    // A label such as 4D may name a quantity defined outside this excerpt.
    if (parts.length >= 3 && /^\d*[A-Z]$/u.test(parts[0]!) && !bindings.has(parts[0]!.slice(-1))) {
      reading.skipped = 1;
      reading.steps.push([
        '首个等号待核，仅检查后面的等号。',
        'The first equality is open. Only subsequent equalities are checked.',
      ]);
    }
    const powers = new Set<string>();
    for (const expr of parts) for (const match of expr.matchAll(/([a-z])\^(?:\{\d+\}|\d)/gu)) powers.add(match[1]!);
    for (const part of parts.slice(reading.skipped)) {
      const expanded = expand(part, reading, powers);
      if (!expanded) return;
      reading.parts.push(expanded);
    }
    return unique(reading);
  }

  function read(at: Span, valid: (expr: string) => boolean, mark?: Mark) {
    const gap = source.slice(lastEnd, at.start).replace(/%[^\n\r]*/gu, '');
    lastEnd = at.end;
    if (startsScope(gap)) {
      bindings.clear();
      blocked.clear();
      scalars.clear();
      bounds.clear();
      assumptions.length = 0;
      functions.clear();
      cycle = undefined;
      listing = false;
    }
    const prefix = gap.replace(/\$|\\[()[\]]|\\[,;:! ]/gu, '').trim();
    const introduced =
      /(?:\b(?:let|put|set|define|write)|设|令|定义|记)$/iu.test(prefix) ||
      (listing && /^(?:[,，、]\s*(?:and|和|及)?|and|和|及)$/iu.test(prefix));
    listing = false;
    if (mark?.role === 'function') {
      functions.set(mark.symbol, at);
      blocked.add(mark.symbol);
      return;
    }
    const text = at.text.length <= 1400 ? compact(at.text) : undefined;
    // A marked triple is still the ordering declaration for later cyclic sums.
    const triple = text && /^([a-z]),([a-z]),([a-z])(?:[<>≤≥]|\\(?:geq?|leq?|in)|$)/u.exec(text);
    if (triple) {
      const names = triple.slice(1).join('');
      cycle = new Set(names).size === 3 ? { names, at } : undefined;
      for (const name of names) scalars.set(name, at);
    }
    if (mark?.role === 'given') {
      const constraints = triple ? triple.slice(1).map(name => name + text!.slice(5)) : [text];
      for (const constraint of constraints) {
        const name = constraint && integerBounds(constraint, at, bounds);
        if (!name || bindings.has(name)) {
          assumptions.push(at);
          break;
        }
        scalars.set(name, at);
      }
      return 'given';
    }
    if (!text) return;
    const fn = /^([a-zA-Z])(?:\([a-z](?:,[a-z])*\)(?:=|:=|\\coloneqq)|:|\\colon(?![a-zA-Z]))/u.exec(text);
    if (fn && !text.startsWith(fn[1] + ':=')) blocked.add(fn[1]!);
    const def = /^([a-zA-Z])(:=|≔|\\coloneqq|\\coloneq|\\triangleq|=)(.+)$/u.exec(text);
    if (def && mark?.role !== 'check' && (def[2] !== '=' || introduced || mark?.role === 'definition')) {
      const name = def[1]!,
        rhs = def[3]!;
      listing = introduced || def[2] !== '=';
      const read = prepare([rhs]);
      const value = read?.parts[0];
      if (
        !read ||
        !value ||
        value.includes(name) ||
        bindings.has(name) ||
        blocked.has(name) ||
        scalars.has(name) ||
        [...bindings.values()].some(b => b.value.includes(name)) ||
        !valid(value)
      ) {
        blocked.add(name);
        return;
      }
      const provenance = 'L' + at.line + ' · ' + name + ' = ' + rhs;
      bindings.set(name, { value, uses: [...read.uses, at], steps: [...read.steps, [provenance, provenance]] });
      return 'definition';
    }
    const scalar = /^([a-z])(?:[<>≤≥]|\\(?:geq?|leq?|in))(?:-?\d+|\\mathbb\{[RNZQ]\})$/u.exec(text);
    if (scalar) scalars.set(scalar[1]!, at);
    integerBounds(text, at, bounds);
    // A bound's '=' is not an equality in the chain.
    const parts = text.split(/=(?!\d{1,2}\}\^)/u);
    if (parts.length < 2 || parts.length > 8) return;
    return parts;
  }
  return { read, prepare, bounds, assumptions, functions };
}

// Retain subspans when a single math island lists several short definitions.
// The original text, line numbers and clickable sources stay in manuscript coordinates.
export function declarationList(at: Span) {
  const pieces = at.text.split(/(?<!\\)[,，;](?=\s*(?:\\[,;:! ]\s*)?[a-zA-Z]\s*(?:=|:=|≔|\\coloneqq?))/u);
  if (
    pieces.length < 2 ||
    pieces.length > 12 ||
    !pieces.every(s => /^\s*(?:\\[,;:! ]\s*)?[a-zA-Z]\s*(?:=|:=|≔|\\coloneqq?)/u.test(s))
  )
    return [at];
  let offset = 0;
  return pieces.map(piece => {
    const text = piece.trim().replace(/^\\[,;:! ]\s*/u, '');
    const local = offset + piece.indexOf(text);
    offset += piece.length + 1;
    const start = at.start + local;
    const line = at.line + at.text.slice(0, local).split(/\r\n?|\n/u).length - 1;
    return { start, end: start + text.length, text, line, formula: text };
  });
}

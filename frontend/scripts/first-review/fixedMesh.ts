import { leanOutline, type LeanHeading } from '../../apps/web/client/leanOutline';
import { maskLeanCommentsAndStrings } from '../../src/math/leanSyntax';
import { meshLimits } from './paperMesh';
import { boundaryStep, type BoundaryStep } from './boundary';
import { simpsonStep, type SimpsonStep } from './simpson';
import { latex, type Span } from './paperTex';

export type Family = keyof typeof meshLimits;
export type Direction = 'sufficient' | 'equivalent' | 'converse';
export type SourceClaim = { family: Family; at: Span; direction: Direction };
export type Change = { start: number; before: string; after: string };
export type FixedDeclaration = {
  heading: LeanHeading;
  start: number;
  statement: string;
  simpson?: SimpsonStep;
  boundary?: BoundaryStep;
  call?: { line: number; text: string; args: string[]; slots: Change[] };
  relation?: { line: number; text: string; family: Family; direction: Direction; arrow?: Change };
};

// Only a single fenced Lean block may be extracted. Keep its line endings and final newline.
export function appendix(text: string) {
  const lines = [...text.matchAll(/^[ \t]*\x60\x60\x60(lean4?|)[ \t]*\r?$/gmu)];
  const [open, close] = lines;
  if (lines.length !== 2 || !open?.[1] || !close || close[1]) return;
  const start = text.indexOf('\n', open.index + open[0].length);
  if (start < 0 || start >= close.index) return;
  return { source: text.slice(0, open.index), lean: text.slice(start + 1, close.index) };
}
function implication(arrow: string, stepFirst: boolean): Direction {
  if (arrow === '↔') return 'equivalent';
  return (arrow === '→') === stepFirst ? 'sufficient' : 'converse';
}

// Classify a written relation, leaving all other assumptions to the reader.
export function meshClaims(source: string) {
  const { spans, issue } = latex(source);
  const claims: SourceClaim[] = [];
  for (const [i, at] of spans.entries()) {
    const formula = at.formula.replace('h≤\\sqrt{12ε/((b-a)M)}', meshLimits.general.step);
    const sides = formula.split(/([→↔←])/u);
    for (const family of ['general', 'square'] as const) {
      const { step, error } = meshLimits[family];
      const [left, arrow, right] = sides;
      if (sides.length === 3 && ((left === step && right === error) || (left === error && right === step))) {
        claims.push({ family, at, direction: implication(arrow!, left === step) });
        continue;
      }
      // The English statement can put the relation between two math islands.
      const prev = spans[i - 1];
      if (formula !== step || prev?.formula !== 'ε') continue;
      const prefix = source.slice(0, prev.start).match(/(?:^|[.!?])\s*([^.!?]{1,360})$/u)?.[1];
      if (!prefix || !/\berror\b/iu.test(prefix) || !/(?:is|be)\s+at\s+most\s*\$$/iu.test(prefix)) continue;
      const word = source
        .slice(prev.end, at.start)
        .match(/^\$\s*(provided(?:\s+that)?|if\s+and\s+only\s+if|iff|only\s+if|if)\s*\$$/iu)?.[1]
        ?.toLowerCase()
        .replace(/\s+/gu, ' ');
      if (!word) continue;
      const direction =
        word === 'if and only if' || word === 'iff' ? 'equivalent' : word === 'only if' ? 'converse' : 'sufficient';
      const start = prev.start - prefix.length;
      const line = source.slice(0, start).split(/\r\n?|\n/u).length;
      const end = at.end + 1;
      const text = source.slice(start, end);
      claims.push({ family, direction, at: { start, end, line, text, formula: text } });
    }
  }
  return { claims, issue };
}

// A top-level let assignment belongs to the statement. Stop before the proof,
// so an implication, placeholder, or example in a tactic cannot affect a finding.
function statementBounds(body: string) {
  let depth = 0,
    lets = 0,
    begin = -1,
    last = 0;
  const openings = '([{⟨⦃';
  for (const token of body.matchAll(/:=|:|[()[\]{}⟨⟩⦃⦄]|(?<![\p{L}\p{N}_'.])let(?![\p{L}\p{N}_'!?])/gu)) {
    const symbol = token[0];
    if (openings.includes(symbol)) depth++;
    else if (')]}⟩⦄'.includes(symbol)) depth--;
    else if (!depth) {
      if (symbol === ':' && begin < 0) begin = token.index + 1;
      if (symbol === 'let') lets++;
      if (symbol === ':=') {
        if (!lets) return begin < 0 ? undefined : { begin, end: token.index, last };
        lets--;
        last = token.index + 2;
      }
    }
  }
}

const roles = ['f', 'N', 'a', 'b'];
const callToken = /(?<![\p{L}\p{N}_'.])(?:_root_\.)?trapezoidal_error(?![\p{L}\p{N}_'!?])/gu;
const atom = /\s*(?:\(\s*(f|N|a|b)\s*:=\s*([\p{L}_][\p{L}\p{N}_']*|\d+)\s*\)|([\p{L}_][\p{L}\p{N}_']*|\d+))/uy;
function readCall(body: string, offset: number, absolute: number) {
  const slots: Change[] = [];
  for (let i = 0; i < 4; i++) {
    atom.lastIndex = offset;
    const match = atom.exec(body);
    if (!match) return;
    offset = atom.lastIndex;
    const role = match[1] ? roles.indexOf(match[1]) : roles.findIndex((_, n) => !slots[n]);
    if (role < 0 || slots[role]) return;
    const before = match[2] ?? match[3]!;
    slots[role] = { start: absolute + match.index + match[0].lastIndexOf(before), before, after: before };
  }
  if (/^[.\p{L}\p{N}_'!?]/u.test(body.slice(offset))) return;
  return { slots, end: offset, args: slots.map(s => s.before) };
}
const notation = (text: string) =>
  text
    .replace(/\s/gu, '')
    .replaceAll('Real.sqrt', '√')
    .replaceAll('(N:ℝ)', 'N')
    .replaceAll('(N:Real)', 'N')
    .replaceAll('<->', '↔')
    .replaceAll('->', '→')
    .replaceAll('<=', '≤');
const generalStep = '(b-a)/N≤√(12*ε/((b-a)*M))';
const bound = '(b-a)*M*h^2/12';
function stepHypothesis(binders: string) {
  let depth = 0,
    start = 0;
  for (const token of binders.matchAll(/[()]/gu)) {
    if (token[0] === '(') {
      if (depth === 0) start = token.index;
      depth++;
    } else if (--depth === 0) {
      const end = token.index + 1;
      const binder = notation(binders.slice(start + 1, end - 1));
      const colon = binder.indexOf(':');
      if (colon > 0 && binder.slice(colon + 1) === generalStep) return { start, end };
    }
  }
}
function relation(
  body: string,
  raw: string,
  base: number,
  firstLine: number,
  begin: number,
  last: number,
  call: { start: number; end: number; args: string[] },
): FixedDeclaration['relation'] {
  // Match complete conclusions, including the alias binding for err. Never pair
  // a step-size assumption with a different error term in another declaration.
  const before = body.slice(begin, call.start);
  const alias = /\blet\s+err\s*(?::\s*(?:ℝ|Real)\s*)?:=\s*$/u.test(before);
  const after = body.slice(call.end);
  const goal = notation(alias ? after : before + 'err' + after);
  const line = (i: number) => firstLine + body.slice(0, i).split(/\r?\n|\r/u).length - 1;
  const binders = body.slice(0, begin);
  const step = stepHypothesis(binders);
  const [fn] = call.args;
  if (goal === '|err|≤ε' && step && fn === 'f') {
    return {
      line: line(step.start),
      text: raw.slice(step.start, step.end) + ' :\n' + raw.slice(begin, body.length).trim(),
      family: 'general',
      direction: 'sufficient',
    };
  }
  if (step) return;
  const family = fn === 'f' ? 'general' : 'square';
  if (family === 'square' && fn !== 'q' && fn !== 'squareFunction') return;
  let clause = goal;
  if (alias) {
    const prior = notation(before).replace(/:(?:ℝ|Real)(?:→(?:ℝ|Real))?:=/gu, ':=');
    const prefix = family === 'general' ? '|err|≤' + bound + '∧' : 'err=h^2/6∧';
    const required = family === 'general' ? 'leth:=(b-a)/Nleterr:=' : 'leth:=1/Nletq:=funx=>x^2leterr:=';
    if (prior !== required) return;
    if (clause.startsWith(prefix)) clause = clause.slice(prefix.length);
  }
  if (clause.startsWith('(') && clause.endsWith(')')) clause = clause.slice(1, -1);
  const threshold = family === 'general' ? 'h≤√(12*ε/((b-a)*M))' : (alias ? 'h' : 'stepSizeN') + '≤√(6*ε)';
  const error = '|err|≤ε';
  const [left, arrow, right, ...tail] = clause.split(/(→|↔)/u);
  if (tail.length || !arrow || !((left === threshold && right === error) || (left === error && right === threshold)))
    return;
  const arrows = [...body.slice(Math.max(begin, last)).matchAll(/↔|→|<->|->/gu)];
  if (arrows.length !== 1) return;
  const token = arrows[0]!;
  const at = Math.max(begin, last) + token.index;
  const start = Math.max(alias ? call.end : begin, body.lastIndexOf('∧', at) + 1);
  const change = { start: base + at, before: token[0], after: token[0] === '<->' ? '->' : '→' };
  return {
    line: line(at),
    text: raw.slice(start, body.length).trim(),
    family,
    direction: implication(arrow, left === threshold),
    arrow: left === threshold ? change : undefined,
  };
}

export function meshDeclarations(lean: string) {
  const declarations: FixedDeclaration[] = [];
  const input = lean.replace(/^\uFEFF/u, ' ').replace(/\r(?!\n)/gu, '\n');
  const starts = [0, ...Array.from(input.matchAll(/\n/gu), m => m.index + 1)];
  leanOutline(input, 400, (heading, normalized) => {
    if (heading.kind !== 'theorem') return;
    const start = starts[heading.line - 1]!;
    const lines = normalized.split('\n');
    const end = starts[heading.line + lines.length - 2]! + lines[lines.length - 1]!.length;
    const raw = lean.slice(start, end);
    const masked = maskLeanCommentsAndStrings(input.slice(start, end));
    const bounds = statementBounds(masked);
    const entry: FixedDeclaration = { heading, start, statement: raw.slice(0, bounds?.end ?? raw.length).trimEnd() };
    declarations.push(entry);
    if (!bounds) return;
    const body = masked.slice(0, bounds.end);
    const boundary = boundaryStep(body, raw, start, heading.line);
    if (boundary) entry.boundary = boundary;
    const simpson = simpsonStep(body, raw, bounds.begin, start, heading.line);
    if (simpson) entry.simpson = simpson;
    const matches = [...body.matchAll(callToken)];
    if (matches.length !== 1) return;
    const name = matches[0]!;
    if (name.index < bounds.begin) return;
    const call = readCall(body, name.index + name[0].length, start);
    if (!call) return;
    const line = heading.line + body.slice(0, name.index).split('\n').length - 1;
    entry.call = { line, text: raw.slice(name.index, call.end), args: call.args, slots: call.slots };
    entry.relation = relation(body, raw, start, heading.line, bounds.begin, bounds.last, {
      ...call,
      start: name.index,
    });
  });
  return declarations;
}

export function reviewFixed(claim: SourceClaim, decl: FixedDeclaration) {
  const { call, relation } = decl;
  const square = claim.family === 'square';
  const expected = square ? ['q', 'N', '0', '1'] : ['f', 'N', 'a', 'b'];
  const actual = call?.args;
  if (square && actual?.[0] === 'squareFunction') expected[0] = 'squareFunction';
  const related = actual?.[0] === expected[0];
  const sameRoles = related && actual?.slice(1).sort().join(',') === expected.slice(1).sort().join(',');
  const order = !sameRoles ? 'unknown' : actual?.every((v, i) => v === expected[i]) ? 'same' : 'different';
  const direction =
    relation?.family !== claim.family ? 'unknown' : relation.direction === claim.direction ? 'same' : 'different';
  const edits: Change[] = [];
  if (order === 'different' && call && relation?.family === claim.family) {
    for (const [i, slot] of call.slots.entries())
      if (slot.before !== expected[i]) edits.push({ ...slot, after: expected[i]! });
  }
  if (
    order === 'same' &&
    claim.family === 'general' &&
    claim.direction === 'sufficient' &&
    relation?.direction === 'equivalent' &&
    relation.arrow
  )
    edits.push(relation.arrow);
  return { expected, order, direction, edits } as const;
}

export function applyChanges(lean: string, changes: Change[]) {
  let result = lean,
    limit = lean.length;
  for (const { start, before, after } of [...changes].sort((a, b) => b.start - a.start)) {
    if (start < 0 || start + before.length > limit || lean.slice(start, start + before.length) !== before)
      throw Error('Stale or overlapping edit');
    result = result.slice(0, start) + after + result.slice(start + before.length);
    limit = start;
  }
  return result;
}

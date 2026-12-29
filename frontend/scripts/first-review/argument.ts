import { comparison, decide, variables, type Comparison } from './affine';
import { check, type Check } from './assumptions';

export const endpointDraft = [
  's ≥ -1',
  's ≤ 1',
  '→ 1 - s ≥ 0  [2]',
  '→ 1 + s > 0  [1]',
  '→ (1 + s)/2 ≥ 0  [4]',
  '→ (1 - s)/2 ≥ 0  [3]',
  '⇒ (1 + s)/2 ≥ 0 ∧ (1 - s)/2 ≥ 0  [5,6]',
].join('\n');
export const citationDraft = 'y ≥ 0\nx + y ≤ 3\n→ x ≤ 3  [2]\n⇒ 2x ≤ 6  [3]';

export type Fact = { line: number; claim: Comparison };
export type Inference = {
  line: number;
  goals: Comparison[];
  refs: number[];
  explicit: boolean;
  start: number;
  body: string;
  final: boolean;
};
export type Argument = {
  source: string;
  premises: Fact[];
  inferences: Inference[];
  goals: Comparison[];
  names: string[];
};
export type Issue = { error: 'order' | 'expression' | 'reference' | 'size' | 'incomplete'; line: number };

// Physical line numbers survive blank lines. Keep offsets in the unmodified input,
// including a possible UTF-8 BOM and the exact line endings of an imported file.
export function parseArgument(source: string, allowClosingOnly = false): Argument | Issue {
  if (source.length > 4800) return { error: 'size', line: 0 };
  const premises: Fact[] = [];
  const inferences: Inference[] = [];
  const previous: number[] = [];
  const all: Comparison[] = [];
  let goals: Comparison[] | undefined;
  let line = 0;
  for (const part of source.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/gu)) {
    const value = part[0].trim();
    line++;
    if (!value) continue;
    if (goals) return { error: 'order', line };
    const marker = /^(→|->|⇒|=>)\s*/u.exec(value);
    const final = marker?.[1] === '⇒' || marker?.[1] === '=>';
    if (!final && previous.length >= 8) return { error: 'size', line };
    if (!marker) {
      if (inferences.length) return { error: 'order', line };
      const claim = comparison(value);
      if (!claim) return { error: 'expression', line };
      premises.push({ line, claim });
      all.push(claim);
    } else {
      const body = value.slice(marker[0].length);
      const suffix = /\[([^\[\]]*)\]$/u.exec(body);
      let refs = previous.slice();
      if (suffix) {
        const ids = suffix[1]!.split(/[,，]/u).map(v => v.trim());
        refs = ids.map(Number);
        if (
          ids.some(s => !/^[1-9]\d*$/u.test(s)) ||
          refs.some(n => !previous.includes(n)) ||
          new Set(refs).size !== refs.length
        )
          return { error: 'reference', line };
      }
      const formula = body.slice(0, suffix?.index ?? body.length);
      const targets: Comparison[] = [];
      for (const word of final ? formula.split(/∧|\\(?:land|wedge)\b/gu) : [formula]) {
        const term = comparison(word);
        if (!term) return { error: 'expression', line };
        targets.push(term);
      }
      if (targets.length > 3) return { error: 'size', line };
      if (final) goals = targets;
      const start = part.index + part[0].indexOf(value) + marker[0].length;
      inferences.push({ line, goals: targets, refs, explicit: !!suffix, start, body, final });
      all.push(...targets);
    }
    previous.push(line);
    if (variables(all).length > 3) return { error: 'size', line };
  }
  if (!goals || (!allowClosingOnly && inferences.length < 2)) return { error: 'incomplete', line: 0 };
  const names = variables(all);
  if (!names.length) return { error: 'size', line: 0 };
  return { source, premises, inferences, goals, names };
}

export type Judgment = {
  step: Inference;
  status: 'valid' | 'gap' | 'refuted' | 'blocked';
  blocked: number[];
  evidence?: Check;
  extra?: Check;
  missing: number[];
};
export type Audit = {
  draft: Argument;
  theorem: Check;
  rows: Judgment[];
  first?: Judgment;
};
const claims = (facts: Fact[]) => facts.map(f => f.claim);

// Keep every citation. Among the remaining justified lines, try additions
// in order of cardinality, then source order.
export function minimalAdditions(cited: Fact[], available: Fact[], goals: Comparison[], names: string[]) {
  const rest = available.filter(f => !cited.includes(f));
  function search(from: number, count: number, added: Fact[]): number[] | undefined {
    if (!count) {
      if (decide(claims([...cited, ...added]), goals, names).status === 'valid') return added.map(f => f.line);
      return;
    }
    for (let i = from; i <= rest.length - count; i++) {
      const result = search(i + 1, count - 1, [...added, rest[i]!]);
      if (result) return result;
    }
  }
  for (let size = 0; size <= rest.length; size++) {
    const result = search(0, size, []);
    if (result) return result;
  }
  throw Error('Expected sufficient earlier lines');
}

function judge(step: Inference, facts: Fact[], names: string[]): Judgment {
  const blocked = step.refs.filter(n => !facts.some(f => f.line === n));
  const base = { step, blocked, missing: [] };
  if (blocked.length) return { ...base, status: 'blocked' };
  const cited = facts.filter(f => step.refs.includes(f.line));
  const local = check(claims(cited), step.goals, names);
  if (local.verdict.status === 'valid') return { ...base, status: 'valid', evidence: local };
  const full = cited.length === facts.length ? local : check(claims(facts), step.goals, names);
  if (full.verdict.status === 'valid') {
    const missing = minimalAdditions(cited, facts, step.goals, names);
    const revised = facts.filter(f => cited.includes(f) || missing.includes(f.line));
    const extra = revised.length === facts.length ? full : check(claims(revised), step.goals, names);
    return { ...base, status: 'gap', evidence: local, extra, missing };
  }
  // A genuine error must survive all trusted earlier lines, even if the author
  // explicitly cited just one of them.
  return { ...base, status: 'refuted', evidence: full };
}
export function auditArgument(draft: Argument): Audit {
  const facts = draft.premises.slice();
  const theorem = check(claims(facts), draft.goals, draft.names);
  const rows: Judgment[] = [];
  if (theorem.verdict.status !== 'empty') {
    for (const step of draft.inferences) {
      const row = judge(step, facts, draft.names);
      rows.push(row);
      if (row.status === 'valid' && !step.final) facts.push({ line: step.line, claim: step.goals[0]! });
    }
  }
  return { draft, theorem, rows, first: rows.find(row => row.status !== 'valid') };
}
export function factLines(draft: Argument): Fact[] {
  return [
    ...draft.premises,
    ...draft.inferences.filter(s => !s.final).map(s => ({ line: s.line, claim: s.goals[0]! })),
  ];
}
export function affected(rows: Judgment[], line: number) {
  const chain = new Set([line]);
  return rows
    .filter(row => {
      if (!row.blocked.some(id => chain.has(id))) return false;
      chain.add(row.step.line);
      return true;
    })
    .map(row => row.step.line);
}
export function reviseStep(draft: Argument, step: Inference, replacement: string) {
  const body = replacement.trim();
  if (!body || /[\r\n]/u.test(body) || body === step.body) return;
  const source = draft.source.slice(0, step.start) + body + draft.source.slice(step.start + step.body.length);
  const next = parseArgument(source);
  if ('error' in next) return;
  if (step.final && next.goals.some((term, i) => term.text !== draft.goals[i]?.text)) return;
  if (next.goals.length !== draft.goals.length) return;
  return auditArgument(next);
}
export function suggestion(audit: Audit, row: Judgment) {
  const { step, status, missing } = row;
  let body: string;
  if (status === 'gap') body = step.body.slice(0, -1) + ',' + missing.join(',') + ']';
  else if (status === 'refuted' && !step.final && ['<', '>'].includes(step.goals[0]!.operator))
    body = step.body.replace(/[<>]/u, sign => (sign === '>' ? '≥' : '≤'));
  else return;
  const result = reviseStep(audit.draft, step, body);
  if (result?.rows.find(r => r.step.line === step.line)?.status !== 'valid') return;
  return { body, result };
}

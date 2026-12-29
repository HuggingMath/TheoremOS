import type { Translate } from './frame';
import { maskLeanCommentsAndStrings } from '../../src/math/leanSyntax';
import { appendix, applyChanges, meshDeclarations, type FixedDeclaration } from './fixedMesh';
import {
  comparison,
  coordinates,
  derivations,
  decide,
  evaluate,
  leanComparison,
  pointText,
  repairs,
  support,
  variables,
  type Comparison,
  type Point,
  type Verdict,
} from './affine';

export const weightExample = 's ≤ 1\n⇒ (1 + s)/2 ≥ 0 ∧ (1 - s)/2 ≥ 0';
export const sumExample = 'x ≥ 0\ny ≥ 0\nx + y ≤ 3\n⇒ x ≤ 3';
export const leanExample = 'theorem upper_sum (x y : ℝ) (hx : x ≤ 2) (hy : y ≤ 3) : x + y ≤ 5 := by sorry';
export type Problem = {
  given: Comparison[];
  goals: Comparison[];
  names: string[];
  source: string;
  weights: boolean;
  name?: string;
  transport?: { lean: string; decl: FixedDeclaration; copy?: string; closed: boolean };
};
function parseLines(premises: string[], goals: string[], source: string): Problem | undefined {
  if (premises.length > 8 || !goals.length || goals.length > 3) return;
  const lines: Comparison[] = [];
  for (const raw of [...premises, ...goals]) {
    const item = comparison(raw);
    if (!item) return;
    lines.push(item);
  }
  const names = variables(lines);
  if (!names.length || names.length > 3) return;
  return {
    given: lines.slice(0, premises.length),
    goals: lines.slice(premises.length),
    names,
    source,
    weights: source.trim() === weightExample,
  };
}
function splitConjunction(text: string) {
  return text.split(/∧|\\land\b|\\wedge\b|\r\n?|\n/gu);
}
export function formulaProblem(raw: string) {
  if (raw.length > 3200) return;
  const text = raw.trim();
  const sides = text.split(/⇒|=>|→|\\(?:Rightarrow|implies)\b/gu);
  if (sides.length !== 2 || !sides[1]!.trim()) return;
  const lhs = sides[0]!.trim();
  return parseLines(lhs ? splitConjunction(lhs) : [], splitConjunction(sides[1]!.trim()), raw);
}

// The only nonlinear bridge: take the exact statement from a named declaration
// and reduce its reverse implication using dx > 0. Do not infer it from a title.
const transportType =
  '(c τ dx : ℝ) (hτ : 0 < τ) (hdx : 0 < dx) : let s := c * τ / dx (0 ≤ (1 + s) / 2 ∧ 0 ≤ (1 - s) / 2) ↔ ';
const signed = 'c * τ ≤ dx';
function tokens(s: string) {
  return [...s.matchAll(/[\p{L}_][\p{L}\p{N}_']*|\d+|:=|\S/gu)];
}
function shape(s: string) {
  return tokens(s)
    .map(token => token[0])
    .join(' ');
}
function transport(lean: string, decl: FixedDeclaration, type: string, offset: number) {
  const form = shape(type);
  const closed = form === shape(transportType + '|c * τ| ≤ dx');
  if (!closed && form !== shape(transportType + signed)) return;
  const problem = formulaProblem(weightExample)!;
  if (closed) problem.given.push(comparison('s ≥ -1')!);
  let copy: string | undefined;
  if (!closed) {
    const words = tokens(type);
    const start = decl.start + offset + words.at(-5)!.index;
    const end = decl.start + offset + words.at(-3)!.index + 1;
    copy = applyChanges(lean, [
      { start, before: '', after: '|' },
      { start: end, before: '', after: '|' },
    ]);
  }
  return {
    ...problem,
    source: decl.statement,
    name: decl.heading.qualifiedName,
    transport: { lean, decl, copy, closed },
  };
}
export function declarations(text: string) {
  const lean = appendix(text)?.lean ?? text;
  return { lean, entries: lean.length <= 160000 ? meshDeclarations(lean) : [] };
}
export function leanProblem(lean: string, decl: FixedDeclaration): Problem | undefined {
  const masked = maskLeanCommentsAndStrings(decl.statement);
  const head = /^\s*(?:theorem|lemma)\s+[\p{L}_][\p{L}\p{N}_'.!?]*\s*/u.exec(masked);
  if (!head) return;
  const type = masked.slice(head[0].length);
  const converted = transport(lean, decl, type, head[0].length);
  if (converted) return converted;
  if (type.length > 3200 || /\d\s*[a-z]|\d\s*\(|--/u.test(type)) return;
  const binders = new Set<string>(),
    names = new Set<string>();
  const given: string[] = [];
  let pos = 0;
  while (type[pos] === '(') {
    let depth = 1,
      end = pos + 1;
    for (; end < type.length && depth; end++) {
      if (type[end] === '(') depth++;
      if (type[end] === ')') depth--;
    }
    if (depth) return;
    const binder = type.slice(pos + 1, end - 1).split(':');
    if (binder.length !== 2) return;
    const keys = binder[0]!.trim().split(/\s+/u);
    const condition = binder[1]!.trim();
    for (const key of keys) {
      if (binders.has(key)) return;
      binders.add(key);
    }
    if (condition === 'ℝ' || condition === 'Real') {
      for (const x of keys) {
        if (!/^[a-z]$/u.test(x)) return;
        names.add(x);
      }
    } else {
      if (keys.length !== 1 || !/^\w+$/u.test(keys[0]!)) return;
      const item = comparison(condition);
      if (!item || variables([item]).some(x => !names.has(x))) return;
      given.push(condition);
    }
    pos = end;
    while (/\s/u.test(type[pos] ?? '')) pos++;
  }
  if (type[pos] !== ':' || names.size > 3) return;
  const goal = type.slice(pos + 1).trim();
  const problem = parseLines(given, goal.split('∧'), decl.statement);
  if (!problem || problem.names.some(x => !names.has(x))) return;
  return { ...problem, name: decl.heading.qualifiedName };
}

export type Check = {
  given: Comparison[];
  goals: Comparison[];
  names: string[];
  verdict: Verdict;
  kept: Comparison[];
  cuts: Comparison[];
  derivation: ReturnType<typeof derivations>;
};
export function check(given: Comparison[], goals: Comparison[], names: string[]): Check {
  const verdict = decide(given, goals, names);
  const kept = verdict.status === 'false' ? given : support(given, goals, names, verdict.status);
  const cuts = verdict.status === 'false' ? repairs(given, goals, names) : [];
  const derivation = verdict.status === 'false' ? [] : derivations(kept, goals, names, verdict.status === 'empty');
  return { given, goals, names, verdict, kept, cuts, derivation };
}
export function replay(point: Point, given: Comparison[], goals: Comparison[]) {
  const excluded = given.filter(h => !evaluate(h, point)?.ok);
  const fails = goals.some(g => evaluate(g, point)?.ok === false);
  return { excluded, stillFails: !excluded.length && fails };
}
export function premiseStatus(status: Verdict['status'], t: Translate) {
  if (status === 'empty') return t('前提互相矛盾', 'Inconsistent assumptions');
  if (status === 'false') return t('存在反例', 'Counterexample');
  return t('结论成立', 'Conclusion follows');
}

// Only the parsed, typed expression tree can reach the generated Lean file.
// A false result refutes the universal closure at its displayed rational point.
export const imports = [
  'import Mathlib.Basic.Real.Basic',
  'import Mathlib.Tactic.Linarith',
  'import Mathlib.Tactic.NormNum',
].join('\n');
export function statement(result: Check) {
  const { given, goals, verdict } = result;
  const conflict = verdict.status === 'empty';
  const names = variables(conflict ? given : [...given, ...goals]);
  const binders = names.map(x => 'v_' + x).join(' ');
  const forall = names.length ? '∀ ' + binders + ' : ℝ, ' : '';
  const assume = given.map(leanComparison);
  const target = conflict ? 'False' : goals.map(leanComparison).join(' ∧ ');
  const claim = forall + [...assume, target].join(' → ');
  const lines: string[] = [];
  if (verdict.status === 'false') {
    lines.push('theorem selected : ¬ (' + claim + ') := by');
    if (names.length)
      lines.push('  intro ok', '  have bad := ok ' + coordinates(names, verdict.point), '  norm_num at bad');
    else lines.push('  norm_num');
  } else {
    const domain = variables(given);
    if (!conflict && domain.length) {
      lines.push(
        'theorem feasible : ∃ ' + domain.map(x => 'v_' + x).join(' ') + ' : ℝ, ' + assume.join(' ∧ ') + ' := by',
        '  refine ⟨' + coordinates(domain, verdict.point).replaceAll(' ', ', ') + ', ?_⟩',
        '  norm_num',
        '#print axioms feasible',
        '',
      );
    }
    const intro = [...names.map(x => 'v_' + x), ...given.map((_, i) => 'h' + (i + 1))];
    lines.push('theorem selected : ' + claim + ' := by');
    if (intro.length) lines.push('  intro ' + intro.join(' '));
    if (goals.length > 1 && !conflict) lines.push("  repeat' apply And.intro", '  all_goals linarith');
    else lines.push('  linarith');
  }
  lines.push('#print axioms selected');
  return lines.join('\n');
}
export function certificate(result: Check, reference?: string) {
  return [reference ?? imports, 'namespace AssumptionCheck', statement(result), 'end AssumptionCheck', ''].join('\n\n');
}
export function steps(result: Check, t: Translate) {
  return result.derivation
    .map(({ opposite, terms, sum }) =>
      [
        opposite ? t('反设 ', 'Suppose ') + opposite : t('检查冲突', 'Check for conflict'),
        ...terms.map(line => '  ' + line),
        t('逐边相加得到 ', 'Adding gives ') + sum,
      ].join('\n'),
    )
    .join('\n\n');
}
export function report(problem: Problem, result: Check, removed: Comparison[], t: Translate, point?: Point) {
  const { given, goals, verdict, kept } = result;
  const lines = [
    '# ' + t('假设复核', 'Assumption review'),
    '',
    t('固定的输入', 'Fixed input') + ' · ' + (problem.name ?? t('公式', 'Formula')),
    '',
    '    ' + problem.source.replaceAll('\n', '\n    '),
    '',
  ];
  if (problem.transport)
    lines.push(
      's = cτ/dx, dx > 0',
      t(
        '下方只检验从步长条件到两个权重非负这一方向。',
        'The check below concerns the step bound implying nonnegative weights.',
      ),
      '',
    );
  lines.push(
    '## ' + t('本次试算', 'Current selection'),
    '',
    ...given.map(h => '    ' + h.text),
    '    ⇒ ' + goals.map(g => g.text).join(' ∧ '),
    '',
    premiseStatus(verdict.status, t),
    '',
  );
  if (result.cuts.length)
    lines.push(
      t('任选一条即可恢复结论', 'Each of these bounds suffices on its own') +
        ' · ' +
        result.cuts.map(h => h.text).join(', '),
      '',
    );
  if (removed.length) lines.push(t('未选用', 'Omitted') + ' · ' + removed.map(h => h.text).join(', '), '');
  if (point) {
    const old = replay(point, given, goals);
    lines.push(
      t('原反例', 'Earlier witness') + ' · ' + pointText(point),
      '',
      old.stillFails
        ? t('仍满足前提并反驳结论。', 'Still refutes the claim.')
        : t('排除此取值的条件', 'Excluded by') + ' · ' + old.excluded.map(h => h.text).join(', '),
      '',
    );
  }
  if (verdict.status !== 'false')
    lines.push(
      t('逐项精简后保留', 'After deletion checks') + ' · ' + (kept.map(h => h.text).join(', ') || t('无', 'None')),
      '',
    );
  if (verdict.status !== 'empty') {
    lines.push(pointText(verdict.point), '');
    for (const line of [...given, ...goals]) {
      const value = evaluate(line, verdict.point)!;
      lines.push('    ' + line.text + '    ' + value.values + '    ' + (value.ok ? t('真', 'true') : t('假', 'false')));
    }
  }
  if (result.derivation.length)
    lines.push('', t('## 消元过程', '## Elimination'), '', '    ' + steps(result, t).replaceAll('\n', '\n    '));
  lines.push('', 'AssumptionCheck.selected', '');
  return lines.join('\n');
}

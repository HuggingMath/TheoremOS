import {
  comparison,
  decide,
  evaluate,
  extendPoint,
  pointText,
  squareValues,
  variables,
  type Comparison,
  type Point,
} from './affine';
import { check } from './assumptions';
import type { Translate } from './frame';
import { parseConditions } from './paperChallenge';
import { markable } from './paperMarks';
import { linearClause, readSelected, conditionOrigin, omissionDetails, omissionScope } from './selectedConditions';
import { compact, startsScope } from './paperNotation';
import { maskComments, type Words } from './paperTex';
import { proofLines, type Feedback } from './stepQuestion';
import { locationText, origin, type Origin } from './texProof';

export type Clause = { at: Origin; text: string; scope: number };
export type Pair = { premise: Clause; conclusion: Clause; extra: string; example: boolean; selected?: Clause[] };
type Claim = { text: string; cases: Comparison[] };
type Direction = { status: 'valid' | 'false' | 'empty'; lines: string[]; point?: Point };
type Both = { forward: Direction; converse: Direction };
export type PairResult = {
  base: Both;
  revised?: Both;
  conditions: string[];
  omissions?: { clause: Clause; term: Comparison; after: Both }[];
};

export function pairChoices(source: string): Clause[] {
  const masked = maskComments(source);
  let last = 0,
    scope = 0;
  return markable(source).map(({ start, end, text }) => {
    const gap = masked.slice(last, start);
    if (startsScope(gap) || /\\(?:begin|end)\s*\{(?:proof|lemma|theorem)\*?\}/u.test(gap)) scope++;
    last = end;
    return { at: origin(source, start, end), text, scope };
  });
}

// Only an entire square can be split. In particular, x+y² and -x² are
// different from (x+y)² and (-x)². Check grouping before parsing the base.
function baseOfSquare(side: string) {
  if (/^\d{1,9}$/u.test(side)) {
    const root = Math.sqrt(Number(side));
    if (Number.isInteger(root)) return String(root);
    return;
  }
  const term = side.match(/^(.+)\^(?:2|\{2\})$/u)?.[1];
  if (!term) return;
  if (/^[a-z]$/u.test(term)) return term;
  if (!term.startsWith('(') || !term.endsWith(')')) return;
  let depth = 0;
  for (const char of term.slice(1, -1)) {
    if (char === '(') depth++;
    if (char === ')' && --depth < 0) return;
  }
  if (!depth) return term;
}
function readClaim(text: string, showReading: boolean): Claim | undefined {
  const simple = showReading ? linearClause(text) : (comparison(text) ?? linearClause(text));
  if (simple) return { text: simple.text, cases: [simple] };
  if (text.length > 160 || /[&$]/u.test(text)) return;
  const sides = compact(text)?.split('=');
  if (sides?.length !== 2) return;
  const [a, b] = sides.map(baseOfSquare);
  if (!a || !b) return;
  const same = comparison(a + ' = ' + b),
    opposite = comparison(a + ' = -' + b);
  if (same && opposite) return { text, cases: [same, opposite] };
}
function splitLine(claim: Claim, t: Translate) {
  return claim.text + ' ⇔ ' + claim.cases.map(c => c.text).join(t(' 或 ', ' or '));
}
function atPoint(claim: Claim, point: Point) {
  const row = claim.cases[0]!;
  return claim.text + '  →  ' + (claim.cases.length === 1 ? evaluate(row, point)!.values : squareValues(row, point));
}
function violates(given: Comparison[], goal: Claim, p: Point) {
  return given.every(c => evaluate(c, p)?.ok) && goal.cases.every(c => evaluate(c, p)?.ok === false);
}

// Negating A² = B² requires BOTH A ≠ B and A ≠ -B at the same point.
// Partition A ≠ B into its two open half-spaces and check the second
// equality on each. A missing branch is recorded explicitly as infeasible.
function branch(given: Comparison[], goal: Claim, names: string[], t: Translate): Direction {
  const first = goal.cases[0]!,
    second = goal.cases[1];
  const plain = decide(given, [first], names);
  if (plain.status !== 'false') return { status: plain.status, lines: proofLines(check(given, [first], names), t) };
  if (!second || !evaluate(second, plain.point)!.ok) return { status: 'false', point: plain.point, lines: [] };
  if (decide(given, [second], names).status === 'valid')
    return { status: 'valid', lines: proofLines(check(given, [second], names), t) };
  const lines = [t('先考虑 ', 'First consider ') + first.text];
  for (const operator of ['<', '>']) {
    const side = { ...first, operator, text: first.text.replace('=', operator) };
    const constraints = [...given, side];
    const result = decide(constraints, [second], names);
    if (result.status === 'false') return { status: 'false', point: result.point, lines: [] };
    lines.push(side.text, ...proofLines(check(constraints, [second], names), t));
  }
  return { status: 'valid', lines };
}
function witness(from: Claim, to: Claim, extra: Comparison[], point: Point, t: Translate): Direction {
  if (!from.cases.some(part => violates([part, ...extra], to, point))) throw Error('invalid witness');
  const values = extra.map(c => c.text + '  →  ' + evaluate(c, point)!.values);
  return {
    status: 'false',
    point,
    lines: [
      pointText(point),
      atPoint(from, point) + t('  成立', '  holds'),
      ...values,
      atPoint(to, point) + t('  不成立', '  fails'),
    ],
  };
}
function direction(from: Claim, to: Claim, extra: Comparison[], names: string[], t: Translate): Direction {
  const lines = [from, to].filter(c => c.cases.length > 1).map(c => splitLine(c, t));
  let possible = false;
  for (const part of from.cases) {
    const given = [part, ...extra];
    const result = branch(given, to, names, t);
    if (result.status === 'false') {
      // Prefer small signed coordinates only after substituting them into
      // every premise and every alternative of the conclusion.
      const signed = [1n, -1n].map(sign =>
        Object.fromEntries(names.map((x, i) => [x, { n: i === 0 ? sign : -sign, d: 1n }])),
      );
      const point = signed.find(p => violates(given, to, p)) ?? result.point!;
      return witness(from, to, extra, point, t);
    }
    possible ||= result.status === 'valid';
    if (from.cases.length > 1)
      lines.push(t('分支 · ', 'Case · ') + part.text + (result.status === 'empty' ? t(' 无解', ' is infeasible') : ''));
    if (result.status === 'valid' && to.cases.some(c => compact(c.text) === compact(part.text))) {
      lines.push(
        to.cases.length > 1
          ? t('两边平方即得目标等式。', 'Square both sides to get the target.')
          : t('这一分支就是目标式。', 'This case is the target itself.'),
      );
    } else if (
      extra.length &&
      result.status === 'valid' &&
      part === from.cases[1] &&
      compact(from.cases[0]!.text) === compact(to.text) &&
      from.cases[0]!.text.split('=').every(
        side => decide(given, [comparison(side + ' = 0')!], names).status === 'valid',
      )
    ) {
      lines.push(
        t(
          '此时两边互为相反数，补充条件使两边都只能为 0。',
          'Here the two sides are opposites. The added conditions force both to be zero.',
        ),
        ...result.lines,
      );
    } else lines.push(...result.lines);
  }
  if (possible && extra.length && to.cases.some(c => decide(extra, [c], names).status === 'valid'))
    lines.push(
      t('补充条件本身就足以推出这个方向的目标。', 'The added conditions alone imply the target in this direction.'),
    );
  return { status: possible ? 'valid' : 'empty', lines };
}

function readPair(pair: Pair, t: Translate) {
  const { premise, conclusion, extra } = pair;
  if (premise.at.start === conclusion.at.start) return t('请选择两处不同的原句。', 'Select two different occurrences.');
  if (premise.scope !== conclusion.scope)
    return t('两处跨越了章节或证明边界。请在同一段内选择。', 'Select both statements within one section or proof.');
  const showReading = !!pair.selected?.length;
  const a = readClaim(premise.text, showReading),
    b = readClaim(conclusion.text, showReading);
  if (!a || !b)
    return (
      locationText(!a ? premise.at : conclusion.at) +
      t(
        ' 需要人工核对。支持线性比较和两个一次式的平方相等。',
        ' needs manual review. Choose linear comparisons or equal squares of affine expressions.',
      )
    );
  const selected = readSelected(pair, t);
  if (typeof selected === 'string') return selected;
  const typed = extra.trim() ? parseConditions(extra) : [];
  if (!typed || selected.length + typed.length > 6)
    return t(
      '勾选和手写的条件合计最多六条。手写时每行填一条不同的线性比较式。',
      'Use at most six checked and typed conditions in total. Type one distinct linear comparison per line.',
    );
  const given = [...selected, ...typed.map(c => comparison(c)!)];
  const conditions = given.map(c => c.text);
  const terms = [...a.cases, ...b.cases];
  const original = variables(terms),
    all = variables([...terms, ...given]);
  if (!original.length || all.length > 3)
    return t(
      '两式至少含一个实变量，连同补充条件最多三个。',
      'Use at least one real variable in the pair and up to three including the conditions.',
    );
  return { a, b, selected, given, conditions, original, all };
}

// An objection concerns just the displayed implication. Try its existing
// witness before searching for a replacement under all active assumptions.
export function checkImplication(pair: Pair, key: keyof Both, t: Translate, fixed?: Point) {
  const input = readPair(pair, t);
  if (typeof input === 'string') return input;
  const { a, b, given, all } = input;
  const [from, to] = key === 'forward' ? ([a, b] as const) : ([b, a] as const);
  const retained = fixed && extendPoint(given, fixed);
  const result = retained ? witness(from, to, given, retained, t) : direction(from, to, given, all, t);
  return { result, retained, given };
}

export function reviewPair(pair: Pair, t: Translate): PairResult | string {
  const input = readPair(pair, t);
  if (typeof input === 'string') return input;
  const { a, b, selected, given, conditions, original, all } = input;
  const both = (rows: Comparison[], names: string[]): Both => ({
    forward: direction(a, b, rows, names, t),
    converse: direction(b, a, rows, names, t),
  });
  const base = both([], original);
  if (!given.length) return { base, conditions };
  const revised = both(given, all);
  for (const key of ['forward', 'converse'] as const) {
    const old = base[key].point;
    if (!old) continue;
    if (all.length > original.length) {
      const extended = extendPoint(given, old);
      revised[key].lines.unshift(
        extended
          ? t('原反例仍可取 · ', 'Original witness extends to ') + pointText(extended)
          : t('引入新变量后，原反例被排除。', 'The original witness has no extension satisfying the added conditions.'),
      );
      continue;
    }
    const excluded = given.filter(c => !evaluate(c, old)!.ok);
    const note = excluded.length
      ? t('原反例被排除 · ', 'Original witness excluded by ') + excluded.map(c => c.text).join(' ∧ ')
      : t('原反例仍满足补充条件。', 'The original witness still satisfies the added conditions.');
    revised[key].lines.unshift(note);
  }
  // Each deletion starts from the full set. Retain the same variable domain
  // so the witness also gives a value for symbols unique to the removed row.
  const omissions = pair.selected?.map((clause, index) => ({
    clause,
    term: selected[index]!,
    after: both(
      given.filter((_, i) => i !== index),
      all,
    ),
  }));
  return { base, revised, conditions, omissions };
}

const labels: Record<Direction['status'], Words> = {
  valid: ['成立', 'Holds'],
  false: ['有反例', 'Counterexample'],
  empty: ['前提无解，无法检验', 'Infeasible premise'],
};
export function directions(result: Both, t: Translate) {
  return (['forward', 'converse'] as const).map(key => {
    const { status, lines } = result[key];
    const title = (key === 'forward' ? t('正推', 'Forward') : t('反推', 'Converse')) + ' · ' + t(...labels[status]);
    return { key, title, status, lines };
  });
}
export const pairScope: Words = [
  '按实数核对。只采用所选两式和明列的补充条件。原稿中的其他定义、文字条件和取值范围须另行核对。',
  'Over the reals, using only the selected pair and listed conditions. Check other definitions, prose assumptions and domain restrictions separately.',
];
export function pairReport(pair: Pair, review: PairResult, t: Translate) {
  const item = (c: Clause) => locationText(c.at) + ' · ' + c.text;
  const lines = [
    '# ' + t('原稿中的正推和反推', 'Implications in the draft'),
    '',
    t(...pairScope),
    '',
    t('前提 · ', 'Premise · ') + item(pair.premise),
    '',
    t('结论 · ', 'Conclusion · ') + item(pair.conclusion),
  ];
  function append(heading: string, both: Both) {
    lines.push('', '## ' + heading);
    for (const { title, lines: details } of directions(both, t))
      lines.push('', '### ' + title, '', ...details.map(s => '    ' + s.replaceAll('\n', '\n    ')));
  }
  if (review.omissions?.length) {
    lines.push('', '## ' + t('勾选的原稿条件', 'Checked source conditions'));
    for (const { clause, term } of review.omissions)
      lines.push('', '    ' + conditionOrigin(clause, term.text, t).replaceAll('\n', '\n    '));
    const typed = review.conditions.slice(review.omissions.length);
    if (typed.length) lines.push('', t('手写条件 · ', 'Typed conditions · ') + typed.join(' ∧ '));
  }
  append(t('仅用所选两式', 'Selected pair alone'), review.base);
  if (review.revised) append(t('补充条件 · ', 'Added conditions · ') + review.conditions.join(' ∧ '), review.revised);
  if (review.omissions?.length) {
    lines.push('', '## ' + t('逐条撤去', 'One condition at a time'), '', t(...omissionScope));
    for (const removal of omissionDetails(review, t)) {
      lines.push('', '### ' + removal.title);
      for (const test of removal.tests)
        lines.push('', test.title, '', ...test.lines.map(line => '    ' + line.replaceAll('\n', '\n    ')));
    }
  }
  return lines.join('\n') + '\n';
}
export function pairRecord(pair: Pair, review: PairResult, feedback?: Feedback) {
  const site = ({ at }: Clause) => ({ line: at.line, column: at.column });
  const statuses = (r: Both) => ({ forward: r.forward.status, converse: r.converse.status });
  return {
    version: review.omissions?.length ? 'theoremos.pair.2' : 'theoremos.pair.1',
    ...(review.omissions?.length
      ? { removed: review.omissions.map(({ clause, after }) => ({ at: site(clause), ...statuses(after) })) }
      : {}),
    source: pair.example ? 'example' : 'draft',
    premise: site(pair.premise),
    conclusion: site(pair.conclusion),
    conditions: review.conditions.length,
    base: statuses(review.base),
    revised: review.revised ? statuses(review.revised) : null,
    feedback: feedback ?? null,
  };
}

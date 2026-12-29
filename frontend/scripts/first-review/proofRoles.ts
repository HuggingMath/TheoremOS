import { comparison, evaluate, normalizedComparison, variables, type Comparison, type Point } from './affine';
import { check } from './assumptions';
import type { Translate } from './frame';
import { equalPolynomials, witness } from './paperIdentity';
import type { Words } from './paperTex';
import { roleDefinitions, type RoleReading } from './roleDefinitions';
import { sourceLabel } from './selectedConditions';
import { pairChoices, type Clause } from './stepPair';
import { proofLines, type Feedback } from './stepQuestion';
import { locationText } from './texProof';

export const proofRoleSample = '$f(x)=x^2+1$\n$x \\ge 0$\n$f(x+1)-f(x)=2x+1$\n$x \\le 2$\n$f(x+1)-f(x) \\le 5$';
export const proofRoleNames = {
  definition: ['定义', 'Definition'],
  given: ['已知假设', 'Assumption'],
  step: ['中间推导', 'Intermediate step'],
  goal: ['待证结论', 'Claim to prove'],
  citation: ['外部引用', 'External result'],
} satisfies Record<string, Words>;
export type ProofRole = keyof typeof proofRoleNames;
export type RoleAssignments = Partial<Record<number, ProofRole>>;
export function exampleRoles(choices: Clause[]): RoleAssignments {
  const roles: ProofRole[] = ['definition', 'given', 'step', 'citation', 'goal'];
  return Object.fromEntries(choices.map((c, i) => [c.at.start, roles[i]]));
}
type Evidence = { status: 'valid' | 'false' | 'empty' | 'manual'; lines: string[]; point?: Point };
type Premise = { clause: Clause; term: Comparison; external: boolean };
type RoleRow = {
  clause: Clause;
  role: ProofRole;
  lines: string[];
  possibleDefinition?: string;
  local?: Evidence;
  withExternal?: Evidence;
};
export type RoleReview = { rows: RoleRow[]; example: boolean };
export function evidenceLabel(status: Evidence['status'], t: Translate) {
  return {
    valid: t('成立', 'Holds'),
    false: t('有反例', 'Counterexample'),
    empty: t('前提无解', 'Infeasible assumptions'),
    manual: t('需人工核对', 'Manual review needed'),
  }[status];
}
export function evidenceTitle(result: Evidence, external: boolean, t: Translate) {
  return (
    (external ? t('若外部引用适用 · ', 'Assuming the cited results · ') : t('仅凭本段 · ', 'Local evidence · ')) +
    evidenceLabel(result.status, t)
  );
}
function manual(t: Translate): Evidence {
  return {
    status: 'manual',
    lines: [t('请检查公式读法、变量范围和所需的推理。', 'Check the reading, variable domain and required reasoning.')],
  };
}
function assess(input: Premise[], reading: RoleReading | undefined, t: Translate): Evidence {
  if (!reading) return manual(t);
  const given = input.map(p => p.term);
  const goal = reading.term ?? comparison('0=0')!;
  const names = [...new Set([...variables([...given, goal]), ...(reading.polys?.names ?? [])])].sort();
  if (names.length > 3) return manual(t);
  const checked = check(given, [goal], names);
  const sites = input.filter(p => checked.kept.includes(p.term)).map(p => locationText(p.clause.at));
  const sources = sites.length ? [t('依据 · ', 'Using ') + sites.join(', ')] : [];
  if (checked.verdict.status === 'empty' || reading.term) {
    const { verdict } = checked;
    if (verdict.status === 'valid' && !checked.kept.length) {
      const fact =
        goal.operator === '='
          ? t('化简后两边相等。', 'The two sides simplify to the same expression.')
          : t('化简后该不等式恒成立。', 'The simplified inequality holds identically.');
      return { status: 'valid', lines: [fact] };
    }
    if (verdict.status === 'valid' && checked.kept.length === 1) {
      const premise = checked.kept[0]!;
      const chain = [premise.text, normalizedComparison(premise), normalizedComparison(goal), goal.text];
      const distinct = chain.filter((line, i) => !i || line.replaceAll(' ', '') !== chain[i - 1]!.replaceAll(' ', ''));
      return { status: 'valid', lines: [...sources, distinct.join('  ⇒  ')] };
    }
    const lines = proofLines(checked, t).filter(Boolean);
    return {
      status: verdict.status,
      lines: [...sources, ...lines],
      point: verdict.status === 'false' ? verdict.point : undefined,
    };
  }
  const { a, b } = reading.polys!;
  if (equalPolynomials(a, b))
    return { status: 'valid', lines: [t('展开后各项系数相同。', 'All coefficients match after expansion.')] };
  // A mismatched polynomial may still hold under the selected assumptions.
  // Only report a counterexample after checking every constraint at that point.
  const toPoint = (values: Record<string, string>): Point =>
    Object.fromEntries(Object.entries(values).map(([key, v]) => [key, { n: BigInt(v), d: 1n }]));
  const found = witness(a, b, names, new Map(), values => {
    const point = toPoint(values);
    return given.every(term => evaluate(term, point)?.ok);
  });
  if (!found) return manual(t);
  return {
    status: 'false',
    point: toPoint(found.point),
    lines: [...input.map(p => locationText(p.clause.at) + ' · ' + p.term.text), found.text],
  };
}
export function reviewProofRoles(
  source: string,
  picks: RoleAssignments,
  example: boolean,
  t: Translate,
): RoleReview | string {
  const selected = pairChoices(source).filter(c => picks[c.at.start]);
  if (
    selected.length !== Object.keys(picks).length ||
    selected.some(c => !Object.hasOwn(proofRoleNames, picks[c.at.start]!))
  )
    return t('标注与原稿不匹配，请重新选择。', 'Select roles again for this draft.');
  if (selected.length > 9) return t('每次最多选择九条公式。', 'Select up to nine formulas per check.');
  const goals = selected.filter(c => picks[c.at.start] === 'goal');
  if (goals.length !== 1) return t('请选择一条待证结论。', 'Choose exactly one claim to prove.');
  const goal = goals[0]!;
  if (selected.some(c => c.scope !== goal.scope))
    return t('所选公式跨越章节或证明边界。请在同一段内选择。', 'Choose formulas within the same section or proof.');
  if (selected.at(-1) !== goal)
    return t(
      '只能使用待证结论之前的公式。请调整用途或移除后文。',
      'Use only formulas before the claim. Change the roles or deselect later rows.',
    );
  const context = roleDefinitions();
  const premises: Premise[] = [];
  const rows: RoleRow[] = [];
  for (const clause of selected) {
    const role = picks[clause.at.start]!;
    const pos = locationText(clause.at);
    const row: RoleRow = { clause, role, lines: [] };
    rows.push(row);
    if (role === 'definition') {
      if (!context.define(clause))
        return (
          pos +
          t(
            ' 无法展开定义。请检查名称是否已使用、是否循环依赖，或改用单字母变量和一元多项式。',
            ' cannot be expanded. Check for prior use, circularity or unsupported syntax. Use a fresh scalar or a one-argument polynomial function.',
          )
        );
      row.lines.push(t('代入后文中的同名记号。', 'Substitute this definition in later formulas.'));
      continue;
    }
    const candidate = context.candidate(clause);
    const reading = context.read(clause);
    if (reading && reading.expanded !== clause.text) row.lines.push(t('读作 · ', 'Read as ') + reading.expanded);
    if (reading?.term && reading.term.text !== reading.expanded)
      row.lines.push(t('合并同类项 · ', 'Collect terms · ') + reading.term.text);
    if (role === 'given' || role === 'citation') {
      if (!reading?.term)
        return (
          pos +
          t(
            ' 这条前提无法读成线性比较式。请检查定义和原式。',
            ' could not be read as a linear premise. Check its definitions and syntax.',
          )
        );
      const external = role === 'citation';
      premises.push({ clause, term: reading.term, external });
      row.lines.push(
        external
          ? t(
              '原出处和适用条件待核，另算采信此引用时的结果。',
              'Check the source and its hypotheses. A separate calculation assumes this result.',
            )
          : t('作为后文的前提。', 'Use as a premise in later steps.'),
      );
      continue;
    }
    const local = premises.filter(p => !p.external);
    row.local = assess(local, reading, t);
    if (candidate && (row.local.status === 'false' || row.local.status === 'manual')) {
      row.possibleDefinition = candidate.name;
      row.lines.unshift(
        t(
          '请确认这里是否在定义 ' +
            candidate.name +
            '。这个记号首次出现在所选公式中。若是定义，请改选用途，再选后面的待证结论。',
          'Does this introduce ' +
            candidate.name +
            '? This is its first occurrence in the selection. If so, mark it as a definition and choose a later claim.',
        ),
      );
    }
    if (local.length !== premises.length) {
      row.withExternal = assess(premises, reading, t);
      if (row.local.point)
        for (const p of premises) {
          if (!p.external) continue;
          const test = evaluate(p.term, row.local.point);
          if (test && !test.ok)
            row.local.lines.push(
              t('此取值违反外引 ', 'This point violates the external result at ') +
                locationText(p.clause.at) +
                ' · ' +
                test.values,
            );
        }
    }
    if (role === 'step') {
      if (row.local.status === 'valid' && reading?.term) {
        premises.push({ clause, term: reading.term, external: false });
      } else
        row.lines.push(
          t(
            '后续推理单独核对，未将这一步列为前提。',
            'Subsequent checks proceed without taking this step as a premise.',
          ),
        );
    }
  }
  return { rows, example };
}
export function openSteps(review: RoleReview, t: Translate) {
  const open = review.rows.filter(row => row.role === 'step' && row.local?.status !== 'valid');
  if (!open.length) return;
  const positions = open.map(row => locationText(row.clause.at)).join(', ');
  return (
    t('请回看中间推导 ', 'Revisit intermediate steps at ') +
    positions +
    t(
      '。这些步骤尚未从所选本段条件推出，末句另行核对。',
      '. These steps do not yet follow from the selected local premises. The final claim was checked separately.',
    )
  );
}
export function roleReport(review: RoleReview, previous: RoleReview | undefined, t: Translate) {
  const lines = [
    '# ' + t('按公式用途核对', 'Check by formula role'),
    '',
    t(
      '按原文顺序在实数范围内核对所选公式。外部引用须核对原出处和适用范围。',
      'Selected formulas in source order over the reals. Check all external sources and their hypotheses.',
    ),
    '',
  ];
  function section(r: RoleReview, label: string) {
    lines.push('## ' + label, '');
    const issue = openSteps(r, t);
    if (issue) lines.push(issue, '');
    for (const row of r.rows) {
      lines.push('### ' + t(...proofRoleNames[row.role]) + ' · ' + locationText(row.clause.at), '');
      const block = (text: string[]) => lines.push(...text.map(s => '    ' + s.replaceAll('\n', '\n    ')), '');
      block([sourceLabel(row.clause), ...row.lines]);
      for (const e of [row.local, row.withExternal])
        if (e) {
          lines.push(evidenceTitle(e, e === row.withExternal, t), '');
          block(e.lines);
        }
    }
  }
  section(review, t('本次核对', 'Current check'));
  if (previous) section(previous, t('上次核对', 'Previous check'));
  return lines.join('\n');
}
export function roleRecord(review: RoleReview, previous?: RoleReview, feedback?: Feedback) {
  const summary = (r: RoleReview) =>
    r.rows.map(({ clause, role, local, withExternal }) => ({
      at: { line: clause.at.line, column: clause.at.column },
      role,
      local: local?.status ?? null,
      withExternal: withExternal?.status ?? null,
    }));
  return {
    version: 'theoremos.proof-roles.1',
    source: review.example ? 'example' : 'draft',
    current: summary(review),
    previous: previous ? summary(previous) : null,
    feedback: feedback ?? null,
  };
}

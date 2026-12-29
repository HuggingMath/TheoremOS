import { evaluate, extendPoint, pointText, type Comparison, type Point } from './affine';
import type { Translate } from './frame';
import { conditionOrigin, sourceLabel } from './selectedConditions';
import { checkImplication, pairScope, type Clause, type Pair, type PairResult } from './stepPair';
import type { Feedback } from './stepQuestion';
import { locationText } from './texProof';

export const objectionSample = '$x=y$\n$x \\ge 0$\n$y \\ge 0$\n$x^2=y^2$';
export type Way = keyof PairResult['base'];
type Row = { clause: Clause; term: Comparison; fits: boolean; reading: string };

// Keep old coordinates fixed. A value chosen for a new symbol in a single
// row need not work in any other row, so label these examples explicitly.
function testRow(clause: Clause, term: Comparison, fixed: Point, t: Translate): Row {
  const value = evaluate(term, fixed);
  const origin = conditionOrigin(clause, term.text, t);
  if (value)
    return {
      clause,
      term,
      fits: value.ok,
      reading: origin + '  →  ' + value.values + (value.ok ? t('  成立', '  holds') : t('  不成立', '  fails')),
    };
  const one = extendPoint([term], fixed);
  if (!one)
    return {
      clause,
      term,
      fits: false,
      reading: origin + t('  ·  固定原取值后无解', '  ·  infeasible with the fixed values'),
    };
  const added = Object.fromEntries(Object.entries(one).filter(([name]) => !fixed[name]));
  return {
    clause,
    term,
    fits: true,
    reading:
      origin +
      t('  ·  单看这条可取 ', '  ·  for this row alone take ') +
      pointText(added) +
      '  →  ' +
      evaluate(term, one)!.values,
  };
}

function jointConflict(rows: Row[], fixed: Point) {
  let conflict = rows;
  for (const row of rows) {
    const rest = conflict.filter(r => r !== row);
    if (
      !extendPoint(
        rest.map(r => r.term),
        fixed,
      )
    )
      conflict = rest;
  }
  return conflict;
}

export function reviewObjection(pair: Pair, way: Way, additions: Clause[], t: Translate) {
  if (!additions.length) return t('请勾选漏用的条件。', 'Select the missing assumptions.');
  const before = checkImplication(pair, way, t);
  if (typeof before === 'string') return before;
  const fixed = before.result.point;
  if (!fixed) return t('这个方向当前没有反例。', 'This direction has no current counterexample.');
  const selected = pair.selected ?? [];
  const after = checkImplication({ ...pair, selected: [...selected, ...additions] }, way, t, fixed);
  if (typeof after === 'string') return after;
  const previous = before.given.map((term, i) =>
    selected[i] ? conditionOrigin(selected[i]!, term.text, t) : t('手写 · ', 'Typed · ') + term.text,
  );
  const rows = additions.map((clause, i) => testRow(clause, after.given[selected.length + i]!, fixed, t));
  const failed = rows.filter(row => !row.fits);
  const disposition = after.retained
    ? Object.keys(after.retained).length > Object.keys(fixed).length
      ? 'extended'
      : 'kept'
    : failed.length
      ? 'excluded'
      : 'joint';
  const conflicts = disposition === 'joint' ? jointConflict(rows, fixed) : failed;
  const locations = conflicts.map(r => locationText(r.clause.at)).join(', ');
  const finding = {
    kept: t('原反例满足全部补入条件。', 'The original counterexample satisfies every added condition.'),
    extended: t(
      '保留原取值，以下取值同时满足全部条件。',
      'The following extension keeps the original values and satisfies all conditions.',
    ),
    excluded:
      t('原反例被排除。单独就能排除它的条件在 ', 'The original counterexample is excluded by each of ') + locations,
    joint:
      t(
        '各条单独都有解，但新变量必须共用同一组值。固定原取值时，这几条合起来无解 · ',
        'Each row works alone. The new variables must have shared values. With the original values fixed, these rows conflict together · ',
      ) + locations,
  }[disposition];
  const outcome = {
    valid: t('补入后 · 这个方向成立', 'After · implication holds'),
    empty: t('补入后 · 前提无解，无法检验', 'After · infeasible premise'),
    false: after.retained
      ? t('补入后 · 原反例仍有效', 'After · original counterexample still works')
      : t('补入后 · 另有反例', 'After · another counterexample'),
  }[after.result.status];
  const direction = way === 'forward' ? t('正推', 'Forward') : t('反推', 'Converse');
  return {
    pair,
    way,
    direction,
    previous,
    fixed,
    rows,
    conflicts,
    disposition,
    finding,
    outcome,
    before: before.result,
    after: after.result,
  } as const;
}
export type Objection = Exclude<ReturnType<typeof reviewObjection>, string>;

export function objectionReport(r: Objection, t: Translate) {
  const { pair, way } = r;
  const from = way === 'forward' ? pair.premise : pair.conclusion;
  const goal = way === 'forward' ? pair.conclusion : pair.premise;
  const lines = ['# ' + r.direction + t(' · 核对反例', ' · Counterexample review'), '', t(...pairScope), ''];
  function block(items: string[]) {
    lines.push(...items.map(s => '    ' + s.replaceAll('\n', '\n    ')), '');
  }
  block([t('从 · ', 'From · ') + sourceLabel(from), t('推出 · ', 'To · ') + sourceLabel(goal)]);
  if (r.previous.length) {
    lines.push('## ' + t('原有条件', 'Existing conditions'), '');
    block(r.previous);
  }
  lines.push('## ' + t('补入前 · 有反例', 'Before · counterexample'), '');
  block(r.before.lines);
  lines.push('## ' + t('固定原取值，逐条代入', 'Check each row with the original values fixed'), '');
  block(r.rows.map(row => row.reading));
  lines.push(r.finding, '', '## ' + r.outcome, '');
  block(r.after.lines);
  return lines.join('\n');
}
export function objectionRecord(r: Objection, feedback?: Feedback) {
  const site = ({ at }: Clause) => ({ line: at.line, column: at.column });
  return {
    version: 'theoremos.objection.1',
    source: r.pair.example ? 'example' : 'draft',
    premise: site(r.pair.premise),
    conclusion: site(r.pair.conclusion),
    direction: r.way,
    retained: r.pair.selected?.map(site) ?? [],
    typed: r.previous.length - (r.pair.selected?.length ?? 0),
    added: r.rows.map(row => ({ at: site(row.clause), fits: row.fits })),
    conflict: r.conflicts.map(row => site(row.clause)),
    disposition: r.disposition,
    before: r.before.status,
    after: r.after.status,
    feedback: feedback ?? null,
  };
}

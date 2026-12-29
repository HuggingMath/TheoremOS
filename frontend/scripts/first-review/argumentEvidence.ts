import { evaluate, leanComparison, pointText, variables, type Comparison } from './affine';
import { affected, factLines, suggestion, type Audit, type Judgment } from './argument';
import { imports, premiseStatus, statement, steps, type Check } from './assumptions';
import type { Translate } from './frame';

export const lineList = (lines: number[]) => lines.map(n => 'L' + n).join(', ');
export function label(status: Judgment['status'], t: Translate) {
  switch (status) {
    case 'valid':
      return t('有依据', 'Justified');
    case 'gap':
      return t('引用不足', 'Missing citation');
    case 'refuted':
      return t('有反例', 'Refuted');
    case 'blocked':
      return t('等待前步', 'Pending');
  }
}
export function summary(audit: Audit, t: Translate) {
  if (audit.theorem.verdict.status === 'empty')
    return t('前提冲突，暂停逐步检查', 'Conflicting premises. Review paused');
  if (!audit.first) return t('每一步都有依据', 'Every step follows');
  return t('首处疑点在 ', 'First issue at ') + 'L' + audit.first.step.line + ' · ' + label(audit.first.status, t);
}
export function scope(row: Judgment, t: Translate) {
  if (row.status === 'blocked') return t('先核对 ', 'Check first · ') + lineList(row.blocked);
  if (row.status === 'refuted')
    return t(
      '这组取值满足全部题设和已核实的前文，却使本行失败。',
      'This point satisfies all premises and earlier justified lines but refutes this line.',
    );
  if (row.status === 'gap')
    return (
      t(
        '这组取值只反驳所引各行到本行的推断。补引 ',
        'This point refutes the inference from the cited lines alone. Also cite ',
      ) +
      lineList(row.missing) +
      t(' 即可推出本行。', ' to justify this line.')
    );
  return t('已从本行的依据推出所写结论。', 'The cited lines imply this claim.');
}
export function citations(draft: Audit['draft'], terms: Comparison[]) {
  return factLines(draft)
    .filter(f => terms.includes(f.claim))
    .map(f => f.line);
}
export function goalAtWitness(audit: Audit, row: Judgment, t: Translate) {
  const verdict = row.evidence?.verdict;
  if (row.step.final || row.status !== 'refuted' || verdict?.status !== 'false') return;
  const results = audit.draft.goals.map(goal => evaluate(goal, verdict.point)!);
  const title = results.every(r => r.ok)
    ? t('同一取值下，末行成立', 'The goal holds at this point')
    : t('同一取值也反驳末行', 'This point also refutes the goal');
  return title + ' · ' + results.map(r => r.values).join(' ∧ ');
}
export function substitutions(audit: Audit, result: Check, row?: Judgment) {
  const { verdict } = result;
  if (verdict.status !== 'false') return [];
  const lines = factLines(audit.draft).filter(f => result.given.includes(f.claim) || row?.missing.includes(f.line));
  return [
    ...lines.map(f => ({ id: f.line, claim: f.claim, missing: !result.given.includes(f.claim) })),
    ...result.goals.map(claim => ({
      id: row?.step.line ?? audit.draft.inferences.at(-1)!.line,
      claim,
      missing: false,
    })),
  ].map(item => ({ ...item, ...evaluate(item.claim, verdict.point)! }));
}

// Separate proofs for each declared implication. Only a fully justified script
// may assemble the theorem by applying those lemmas in the author's order.
export function obligations(audit: Audit) {
  const parts = [{ name: 'Conclusion', result: audit.theorem }];
  for (const { step, evidence, extra } of audit.rows) {
    if (evidence) parts.push({ name: 'Line' + step.line, result: evidence });
    if (extra) parts.push({ name: 'Context' + step.line, result: extra });
  }
  return parts;
}
function assemble(audit: Audit) {
  const { draft } = audit;
  const binders = draft.names.map(v => 'v_' + v).join(' ');
  const hypotheses = draft.premises.map(f => '(_h' + f.line + ' : ' + leanComparison(f.claim) + ')');
  const goal = draft.goals.map(leanComparison).join(' ∧ ');
  const lines = ['theorem manuscript (' + binders + ' : ℝ) ' + hypotheses.join(' ') + ' : ' + goal + ' := by'];
  for (const { step, evidence } of audit.rows) {
    const params = variables([...evidence!.given, ...step.goals]).map(x => 'v_' + x);
    const args = citations(draft, evidence!.given).map(i => '_h' + i);
    const prefix = step.final ? '  exact ' : '  have _h' + step.line + ' := ';
    lines.push(prefix + ['Line' + step.line + '.selected', ...params, ...args].join(' '));
  }
  lines.push('#print axioms manuscript');
  return lines.join('\n');
}
export function argumentCertificate(audit: Audit) {
  const sections = [imports, 'namespace ArgumentCheck'];
  for (const { name, result } of obligations(audit))
    sections.push('namespace ' + name, statement(result), 'end ' + name);
  if (!audit.first && audit.theorem.verdict.status === 'valid') sections.push(assemble(audit));
  sections.push('end ArgumentCheck', '');
  return sections.join('\n\n');
}
export function argumentReport(original: string, audit: Audit, t: Translate) {
  const { draft, theorem, rows } = audit;
  const block = (s: string) => '    ' + s.replace(/\r\n?|\n/gu, '\n    ');
  const text = [
    '# ' + t('逐行证明复核', 'Proof review by line'),
    '',
    summary(audit, t),
    '',
    '## ' + t('原稿', 'Original'),
    '',
    block(original),
    '',
  ];
  if (original !== draft.source) text.push('## ' + t('当前稿', 'Current draft'), '', block(draft.source), '');
  function evidence(result: Check, row?: Judgment) {
    if (result.verdict.status === 'false') {
      text.push(pointText(result.verdict.point), '');
      for (const item of substitutions(audit, result, row))
        text.push(
          block(
            'L' +
              item.id +
              '  ' +
              item.claim.text +
              '    ' +
              item.values +
              '    ' +
              (item.ok ? t('真', 'true') : t('假', 'false')) +
              (item.missing ? t('  未引用', '  omitted') : ''),
          ),
        );
      text.push('');
    } else {
      const ids = citations(draft, result.kept);
      if (ids.length) text.push(t('所用行', 'Used lines') + ' · ' + lineList(ids), '');
      text.push(block(steps(result, t)), '');
    }
  }
  text.push(
    '## ' + t('仅从题设检查结论', 'Conclusion from premises alone') + ' · ' + premiseStatus(theorem.verdict.status, t),
    '',
  );
  evidence(theorem);
  for (const row of rows) {
    const { step } = row;
    text.push(
      '## L' + step.line + ' · ' + label(row.status, t),
      '',
      block(step.body),
      '',
      t('依据', 'References') + ' · ' + (lineList(step.refs) || t('无', 'None')),
      '',
      scope(row, t),
      '',
    );
    if (row.evidence) evidence(row.evidence, row);
    const finalValues = goalAtWitness(audit, row, t);
    if (finalValues) text.push(finalValues, '');
    if (row.extra) {
      text.push(t('补足依据后', 'With sufficient context'), '');
      evidence(row.extra);
    }
    const fix = suggestion(audit, row);
    if (fix) {
      text.push(t('单行改法', 'Proposed line'), '', block(fix.body), '', summary(fix.result, t), '');
    }
    if (row.status === 'refuted' && row.evidence?.cuts.length) {
      text.push(
        t(
          '若保留原式，以下条件各自足够，但会缩小题设范围。',
          'To retain the claim, any one of these bounds suffices on a smaller domain.',
        ),
        '',
        block(row.evidence.cuts.map(c => c.text).join('\n')),
        '',
      );
    }
    const later = affected(rows, step.line);
    if (later.length) text.push(t('受影响的后文', 'Dependent lines') + ' · ' + lineList(later), '');
  }
  return text.join('\n');
}

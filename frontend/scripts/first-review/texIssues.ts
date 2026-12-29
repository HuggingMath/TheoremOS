import type { Translate } from './frame';
import { affected } from './argument';
import { citations, goalAtWitness, substitutions } from './argumentEvidence';
import { evaluate, pointText } from './affine';
import { explainIssue } from './texEvidence';
import { locationText, siteOf, sourceRefs, type Origin, type readManuscript } from './texProof';

export type Manuscript = ReturnType<typeof readManuscript>;
export type Concern = {
  kind: 'premises' | 'theorem' | 'step' | 'citation' | 'manual';
  at: Origin;
  which?: number;
  step?: number;
  details: string[];
};
export function issueName(kind: Concern['kind'], t: Translate) {
  switch (kind) {
    case 'premises':
      return t('题设冲突', 'Conflicting assumptions');
    case 'theorem':
      return t('结论有反例', 'Counterexample to the claim');
    case 'step':
      return t('推导有反例', 'Counterexample to the step');
    case 'citation':
      return t('引用不足', 'Insufficient citations');
    case 'manual':
      return t('待人工核对', 'Manual review');
  }
}
// No author preferences participate in triage. Attach blocked dependencies to
// their first cause instead of counting them as independent mistakes.
export function concerns(doc: Manuscript, t: Translate) {
  const list: Concern[] = doc.unpaired.map(at => ({ kind: 'manual', at, details: [explainIssue('pair', t)] }));
  for (const [which, { reading: r, issue }] of doc.passages.entries()) {
    if (issue) {
      list.push({ kind: 'manual', which, at: issue.at, details: [explainIssue(issue.reason, t)] });
      continue;
    }
    if (!r) continue;
    const { theorem, rows, draft } = r.audit;
    const verdict = theorem.verdict;
    if (verdict.status === 'empty') {
      const ids = citations(draft, theorem.kept);
      list.push({
        kind: 'premises',
        which,
        at: siteOf(r, ids[0]!),
        details: ids.map(i => locationText(siteOf(r, i)) + '  ' + siteOf(r, i).text),
      });
      continue;
    }
    if (verdict.status === 'false') {
      const failing = r.targets.filter((_, i) => !evaluate(draft.goals[i]!, verdict.point)!.ok);
      const results = draft.goals.flatMap(g => {
        const v = evaluate(g, verdict.point)!;
        return v.ok ? [] : [g.text + '   →   ' + v.values + '  ' + t('假', 'false')];
      });
      list.push({
        kind: 'theorem',
        which,
        at: failing[0]!,
        step: rows.at(-1)!.step.line,
        details: [pointText(verdict.point), ...results],
      });
    }
    for (const row of rows) {
      const { step, evidence, status } = row;
      if (!evidence || evidence.verdict.status !== 'false' || (step.final && verdict.status === 'false')) continue;
      const at = siteOf(r, step.line);
      const details = [at.text];
      if (status === 'gap') {
        details.push(t('所引各式', 'Cited lines') + ' · ' + sourceRefs(r, step.refs));
        details.push(
          t('只用所引各式时的反例', 'Counterexample to the cited inference') +
            ' · ' +
            pointText(evidence.verdict.point),
        );
        details.push(
          t('还需引用', 'Also cite') +
            ' · ' +
            row.missing.map(id => locationText(siteOf(r, id)) + '  ' + siteOf(r, id).text).join(', '),
        );
      } else details.push(pointText(evidence.verdict.point));
      const failed = substitutions(r.audit, evidence, row).filter(v => !v.ok && !v.missing);
      details.push(...failed.map(v => v.values + '  ' + t('假', 'false')));
      const goal = goalAtWitness(r.audit, row, t);
      if (goal) details.push(goal);
      const later = affected(rows, step.line);
      if (later.length) details.push(t('等待前步', 'Dependent lines') + ' · ' + sourceRefs(r, later));
      list.push({ kind: status === 'gap' ? 'citation' : 'step', which, step: step.line, at, details });
    }
  }
  return list.sort((a, b) => a.at.start - b.at.start);
}
export function issuesOnly(doc: Manuscript, t: Translate) {
  const findings = concerns(doc, t);
  const manual = findings.filter(f => f.kind === 'manual').length;
  const lines = [
    '# ' + t('全稿疑点', 'Manuscript issues'),
    '',
    t('已读取的证明', 'Parsed proofs') +
      ' ' +
      doc.passages.filter(p => p.reading).length +
      ' · ' +
      t('疑点', 'Issues') +
      ' ' +
      (findings.length - manual) +
      ' · ' +
      issueName('manual', t) +
      ' ' +
      manual,
    '',
    t(
      '范围为所识别的实数线性式和局部引用。请另行核对文字条件和未识别的论证。',
      'Covers extracted real linear claims and local citations. Check prose and unparsed arguments separately.',
    ),
    '',
  ];
  if (!findings.length)
    lines.push(
      t('所读范围内未发现数学或引用疑点。', 'No mathematical or citation issues found in the extracted claims.'),
      '',
    );
  for (const f of findings)
    lines.push('## ' + locationText(f.at) + ' · ' + issueName(f.kind, t), '', ...f.details.map(s => '    ' + s), '');
  return lines.join('\n');
}

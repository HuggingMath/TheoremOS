import { explainOmission, expandOmission, noteLabel } from './texGaps';
import { preference, readerProof, actionName, audienceName, type Author } from './texAuthor';
import type { Translate } from './frame';
import type { Judgment } from './argument';
import { affected } from './argument';
import { argumentCertificate, citations, goalAtWitness, label, substitutions } from './argumentEvidence';
import { premiseStatus, steps } from './assumptions';
import { pointText } from './affine';
import { locationText, proposeTex, siteOf, sourceRefs, type Reading, type Reason } from './texProof';

export function explainIssue(reason: Reason, t: Translate) {
  switch (reason) {
    case 'size':
      return t('请截取 32,000 字符以内的片段。', 'Choose an excerpt of at most 32,000 characters.');
    case 'pair':
      return t(
        '未找到配对的定理和证明。请保留 theorem 或 lemma 紧随的 proof 环境。',
        'No paired statement and proof. Use a theorem or lemma followed by a proof environment.',
      );
    case 'empty':
      return t('该段缺少可核对的数学式。', 'No mathematical claim found in this section.');
    case 'delimiters':
      return t('数学环境或分隔符未配对。', 'Unmatched math environment or delimiter.');
    case 'context':
      return t('此处的宏、文字条件或分支需要人工核对。', 'This macro, text condition or branch needs manual review.');
    case 'formula':
      return t(
        '请核对此处的线性比较式。推导中每行需有一个完整的式子。',
        'Check the linear comparison here. Each proof row needs one complete claim.',
      );
    case 'label':
      return t(
        '标签重名、位置不明或所在行没有编号。',
        'A label is duplicated, ambiguous or attached to an unnumbered row.',
      );
    case 'citation':
      return t(
        '此引用无法对应到当前陈述或证明内的公式。',
        'This reference does not resolve to an equation in the selected passage.',
      );
    case 'order':
      return t(
        '这条引用指向当前行或后文，不能作为已知依据。',
        'This citation refers to the same line or a later step.',
      );
    case 'goal':
      return t(
        '请用 Then、则或 \\implies 标明题设和结论的分界。',
        'Mark the start of the conclusion with Then, 则 or \\implies.',
      );
    case 'scope':
      return t(
        '支持一至三个实变量，题设和证明行合计至多八项，结论至多三项。',
        'Use 1–3 real variables, at most eight premises and proof rows combined, and up to three goals.',
      );
  }
}
export function outcome(r: Reading, t: Translate) {
  const { theorem, first } = r.audit;
  if (theorem.verdict.status === 'empty') return t('题设冲突，暂停逐行复核', 'Conflicting assumptions. Review paused');
  if (!first) return t('所读各式均有依据', 'All extracted steps follow');
  return t('首处疑点', 'First issue') + ' · L' + siteOf(r, first.step.line).line + ' · ' + label(first.status, t);
}
export function detail(r: Reading, row: Judgment, t: Translate) {
  if (row.status === 'refuted')
    return t(
      '这个取值满足题设和已核实的前文，却使当前推导失败。',
      'This point satisfies the premises and all earlier justified lines, and refutes this step.',
    );
  if (row.status === 'blocked') return t('先核对 ', 'Check first · ') + sourceRefs(r, row.blocked);
  if (row.status === 'gap')
    return (
      t(
        '引用不足。只用所引各行时有反例，补引以下依据就够了。',
        'The cited lines alone allow a counterexample. Also cite these lines to justify the claim.',
      ) +
      ' ' +
      sourceRefs(r, row.missing)
    );
  return t('从本行使用的依据可以推出该式。', 'The selected premises imply this claim.');
}
export function texCertificate(r: Reading) {
  const locations = r.audit.rows
    .filter(row => row.evidence)
    .map(
      ({ step }) =>
        '-- Line' +
        step.line +
        ' = ' +
        locationText(siteOf(r, step.line)) +
        (step.final ? ' (closing implication)' : ''),
    );
  return [...locations, '', argumentCertificate(r.audit)].join('\n');
}
export function texReport(r: Reading, t: Translate, author?: Author) {
  const level = author?.audience ?? 'graduate';
  const { audit, targets } = r;
  const text = [
    '# ' + t('LaTeX 证明复核', 'LaTeX proof review'),
    '',
    outcome(r, t),
    '',
    t('选中段落', 'Selection') + ' · ' + r.block.kind + ' L' + r.block.line,
    '',
    t(
      '只检查提取的实数线性式与所列引用，文字条件和语义请对照原稿。',
      'Checks extracted real linear claims and their listed references. Compare text conditions and meanings with the source.',
    ),
    '',
  ];
  if (author) text.push(t('面向读者', 'Audience') + ' · ' + audienceName(level, t), '');
  for (const f of [...r.sites.slice(0, audit.draft.premises.length), ...targets]) {
    text.push('    ' + locationText(f) + '  ' + (targets.includes(f) ? '⇒ ' : '') + f.text);
  }
  text.push(
    '',
    t('仅从题设检查结论', 'From the premises alone') + ' · ' + premiseStatus(audit.theorem.verdict.status, t),
    '',
  );
  if (audit.theorem.verdict.status === 'false') text.push(pointText(audit.theorem.verdict.point), '');
  else if (level !== 'expert' || audit.theorem.verdict.status === 'empty')
    text.push('    ' + steps(audit.theorem, t).replaceAll('\n', '\n    '), '');
  for (const row of audit.rows) {
    const { step, evidence } = row;
    const at = siteOf(r, step.line);
    text.push('## ' + locationText(at) + ' · ' + label(row.status, t), '', '    ' + at.text, '');
    const choice = preference(r, row, author?.entries ?? []);
    if (choice) text.push(t('作者选择', 'Author decision') + ' · ' + actionName(choice, t), '');
    if (at.cue) {
      text.push(
        t('省略句', 'Omission cue') + ' · ' + locationText(at.cue),
        '',
        '    ' + r.source.slice(at.cue.start, at.cue.end).replace(/\s+/gu, ' '),
        '',
      );
      const note = explainOmission(r, row);
      if (note && !choice) {
        text.push(noteLabel(note, t), '', '    ' + readerProof(r, note, level, t).replaceAll('\n', '\n    '), '');
        const proposal = level === 'expert' ? undefined : expandOmission(r, row, note);
        if (proposal)
          text.push(
            t('可选替换', 'Optional replacement') + ' · ' + locationText(proposal.point),
            '',
            '    ' + proposal.change.after,
            '',
            outcome(proposal.next, t),
            '',
          );
      }
    }
    if (step.final && !at.cue)
      text.push(
        r.implicitEnd
          ? t('从最后一式核对结论', 'Goal from the final formula')
          : t('按结尾引用核对结论', 'Goal from closing citations'),
        '',
      );
    text.push(t('依据', 'References') + ' · ' + (sourceRefs(r, step.refs) || '∅'), '', detail(r, row, t), '');
    if (evidence?.verdict.status === 'false') {
      text.push(pointText(evidence.verdict.point), '');
      for (const x of substitutions(audit, evidence, row))
        text.push(
          '    ' +
            locationText(siteOf(r, x.id)) +
            '  ' +
            x.claim.text +
            '    ' +
            x.values +
            '   ' +
            (x.ok ? t('真', 'true') : t('假', 'false')) +
            (x.missing ? t('  漏引', '  omitted') : ''),
        );
      const goal = goalAtWitness(audit, row, t);
      text.push('', goal ?? '', '');
    }
    const derivation = row.extra ?? evidence;
    if (derivation?.verdict.status === 'valid' && (row.extra || (level !== 'expert' && !choice))) {
      text.push(
        t('充分依据', 'Sufficient lines') + ' · ' + (sourceRefs(r, citations(audit.draft, derivation.kept)) || '∅'),
        '',
        '    ' + steps(derivation, t).replaceAll('\n', '\n    '),
        '',
      );
    }
    const later = affected(audit.rows, step.line);
    if (later.length) text.push(t('等待的后文', 'Dependent steps') + ' · ' + sourceRefs(r, later), '');
    const fix = choice ? undefined : proposeTex(r, row);
    if (fix)
      text.push(
        t('建议在此修改', 'Proposed edit') + ' · ' + locationText(fix.point),
        '',
        '    ' + (fix.change.before || '∅') + '  →  ' + fix.change.after,
        '',
        outcome(fix.next, t),
        '',
      );
  }
  return text.join('\n');
}

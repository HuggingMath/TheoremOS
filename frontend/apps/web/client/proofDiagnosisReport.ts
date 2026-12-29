import type { Reassessment } from './proofAppeal';
import { prioritizeProof, type Diagnosis, type StepChecks } from './informalProof';
import { sourceHash } from './researchProblemDraft';
import { trialBound } from './integerTrial';

type Step = Diagnosis['steps'][number];
export function diagnosisLabels(language: 'zh' | 'en') {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const location = (s: Step) =>
    tx('第 ' + s.step + ' 步 · 原文第 ' + s.sourceLine + ' 行', 'Step ' + s.step + ' · source line ' + s.sourceLine);
  const verdict = {
    sound: tx('依据充分', 'Supported'),
    uncertain: tx('待澄清', 'Uncertain'),
    gap: tx('缺少依据', 'Gap'),
    incorrect: tx('推断有误', 'Incorrect'),
  };
  const impact = {
    dependent: tx('依赖待核查步骤', 'Depends on a disputed step'),
    unclear: tx('依赖待确认', 'Dependency unclear'),
    separate: tx('按所列依赖可单独检查', 'Separate by listed dependencies'),
  };
  const scope = tx(
    '本机仅按列出的算式试代整数。Lean 检查对应的实数命题。题目栏中的其他条件与全文仍需核对。',
    'Local integer trials use just the listed formulas. Lean checks the corresponding real statement. Check other problem assumptions and the full argument separately.',
  );
  function local(s: Step, status?: StepChecks[number]) {
    const a = s.arithmetic;
    if (s.given) return tx('作者标为题设', 'Marked as given');
    if (s.referenceGap === String(s.step)) return tx('这一步引用了自身。', 'This step cites itself.');
    if (s.referenceGap)
      return tx('前文中没有第 ' + s.referenceGap + ' 步。', 'Step ' + s.referenceGap + ' is unavailable here.');
    if (!a) return tx('本机未覆盖该推理', 'Outside the local check');
    if (!a.tested) return tx('范围内没有满足前提的整数', 'No eligible integers in range');
    if (!a.witness)
      return tx('试代 ' + a.tested + ' 个整数，未发现反例', 'No counterexample in ' + a.tested + ' integer trials');
    const { x, lhs, rhs } = a.witness;
    if (s.appeals.some(item => item.constraint === 'excluded'))
      return tx('所引条件已排除原反例 · ', 'Witness excluded by cited condition · ') + a.variable + ' = ' + x;
    return (
      (status === 'checked' ? lean(s, status) + ' · ' : tx('反例候选 · ', 'Candidate counterexample · ')) +
      a.variable +
      ' = ' +
      x +
      tx(' 时，左侧为 ', ' gives left ') +
      lhs +
      tx('，右侧为 ', ', right ') +
      rhs
    );
  }
  function repair(s: Step) {
    const a = s.arithmetic;
    if (s.referenceGap)
      return tx(
        '请核对引用编号，或先补出所用的依据。',
        'Check the reference number or supply the missing justification first.',
      );
    if (!a?.witness) return '';
    if (s.appeals.some(item => item.constraint === 'excluded'))
      return tx('请在完整前提下重新核对这一步。', 'Recheck this step with all premises.');
    const value = a.variable + ' = ' + a.witness.x;
    return a.witness.lhs === a.witness.rhs
      ? tx(
          '两侧相等。请检查能否保留等号，或单独处理 ' + value + '。',
          'Both sides are equal. Check whether equality is allowed or handle ' + value + ' separately.',
        )
      : tx(
          '核对题设能否排除 ' + value + '，再检查这一步的运算。',
          'Check whether the assumptions exclude ' + value + ' and review this calculation.',
        );
  }
  function lean(s: Step, status?: StepChecks[number]) {
    if (status === 'checked')
      return s.arithmetic?.witness
        ? tx('Lean 已核对局部反例', 'Lean checked this local counterexample')
        : tx('Lean 已按所列前提核对推论', 'Lean checked the implication under the listed premises');
    if (status === 'busy') return tx('服务繁忙，请重试', 'Service busy, retry');
    if (status === 'timeout') return tx('核验超时，请重试', 'Check timed out, retry');
    return status
      ? tx('Lean 未确认，请核对算式与条件', 'Lean inconclusive. Check the formulas and assumptions.')
      : tx('尚未提交 Lean', 'Not submitted to Lean');
  }
  function uses(s: Step) {
    if (!s.uses) return tx('依赖待确认', 'Dependencies unclear');
    const prefix =
      s.dependencySource === 'appeal'
        ? tx('复议后依赖', 'Dependencies after review')
        : s.dependencySource === 'author'
          ? tx('原文引用', 'Author cites')
          : tx('AI 标注', 'AI reports');
    return prefix + ' · ' + (s.uses.join(', ') || tx('无前置步骤', 'No prior steps'));
  }
  function projection(s: Step) {
    const a = s.arithmetic!;
    return (
      tx('按步骤 ', 'Using steps ') +
      a.premises.join(', ') +
      (a.problemPremise ? tx(' 和题目栏题设', ' and the given in the problem field') : '') +
      (a.variable === 'x' ? '' : ' · x = ' + a.variable) +
      tx(' · 试代 ', ' · trial ') +
      -trialBound +
      ' ≤ x ≤ ' +
      trialBound
    );
  }
  const decision = {
    withdrawn: tx('撤回原意见', 'Original finding withdrawn'),
    upheld: tx('维持原意见', 'Original finding upheld'),
    uncertain: tx('仍待核对', 'Still open'),
  };
  function released(steps: Step[]) {
    const ids = steps.filter(step => step.released).map(step => step.step);
    return ids.length ? tx('已解除关联复查的步骤 · ', 'Steps cleared of dependency flags · ') + ids.join(', ') : '';
  }
  function evidence(reference: string) {
    if (reference === 'additional') return tx('补充说明或新条件', 'Additional context or new condition');
    if (reference === 'problem') return tx('原题与假设', 'Original problem and givens');
    if (reference.startsWith('step:')) return tx('第 ' + reference.slice(5) + ' 步', 'Step ' + reference.slice(5));
    return tx('引用 ', 'Source ') + reference;
  }
  function explanation(item: Reassessment) {
    switch (item.constraint) {
      case 'additional':
        return tx(
          '请先确认补充的条件在原稿中已有依据，或将它写入修订稿。',
          'Locate the added condition in the original or include it in a revision.',
        );
      case 'reference':
        return tx('原文的引用仍需核对。', 'The reference in the manuscript still needs checking.');
      case 'excluded':
        return tx(
          '该条件排除了原反例。请核对条件的适用范围，并在完整前提下重查推论。',
          'This condition excludes the original witness. Check its scope and reassess with the complete premises.',
        );
      case 'earlier-exclusion':
        return tx(
          '此前复议所引的另一个条件仍排除这个取值。请合并条件重查。',
          'A condition cited earlier still excludes this value. Recheck with both conditions.',
        );
      case 'witness':
        return tx(
          '原反例也满足所引条件，仍能反驳所列算式的推论。',
          'The witness also satisfies the cited condition and still refutes the listed implication.',
        );
      case 'unresolved':
        return tx(
          'AI 意见与本机反例存在分歧，请核对所引条件能否排除这个取值。',
          'The model and the local witness disagree. Check whether the cited condition excludes that value.',
        );
      default:
        return '';
    }
  }
  const category = {
    math: tx('核对数学推断', 'Check the inference'),
    condition: tx('补齐条件或依据', 'Check the premises'),
    uncertain: tx('有待核实', 'Needs clarification'),
    citation: tx('可选 · 引用与表述', 'Optional · citation or wording'),
  };
  // Each entry is bound to one step. Keep the original assessment and the current action distinct.
  function finding(s: Step, problem: string, status?: StepChecks[number]): string[] {
    const latest = s.appeals[0];
    const opinion = latest?.opinion ?? s.ai;
    const fix = opinion?.next ?? '';
    switch (s.reason) {
      case 'verifiedCitation': {
        const a = s.arithmetic!;
        const value = a.variable + ' = ' + a.withoutProblem;
        return [
          tx(
            'Lean 已按完整题设核对推论。仅用所引步骤仍允许 ',
            'Lean checked the implication with the additional given. The cited steps alone still allow ',
          ) +
            value +
            tx('。', '.'),
          tx('可在本步补引题设 ', 'Consider citing the additional given ') + problem,
        ];
      }
      case 'editorial':
        return [
          tx('AI 认为推理成立，建议写清引用或措辞。', 'The model supports this step and suggests a wording edit.'),
          fix,
        ];
      case 'reference':
        return [local(s), repair(s)];
      case 'scope':
        return [
          local(s),
          tx(
            '若题目栏是已知条件，这个值会被排除。请先确认题目栏的用途。',
            'This value is excluded if the problem field is a given. Confirm its role first.',
          ),
        ];
      case 'excluded':
        return [local(s), repair(s)];
      case 'conflict':
        return s.arithmetic?.witness
          ? [
              local(s),
              tx(
                'AI 认为推理成立。请核实这个值是否满足全部题设。',
                'The model supports the inference. Check this value against every assumption.',
              ),
            ]
          : [
              lean(s, status),
              tx(
                'AI 对原推理有异议。请比对形式命题与原句所用的条件。',
                'The model objects to the written step. Compare its premises with the formal statement.',
              ),
            ];
      case 'candidate':
        return [local(s), repair(s)];
      case 'witness':
        return [local(s, status), repair(s)];
      case 'check':
        return [lean(s, status), ''];
      case 'unresolved':
        if (latest?.constraint) return [explanation(latest), latest.opinion?.next ?? ''];
        return [opinion?.basis ?? '', fix];
      case 'premise':
      case 'inference':
        return [opinion?.basis ?? '', fix];
      default:
        return [];
    }
  }
  return {
    category,
    finding,
    tx,
    location,
    scope,
    verdict,
    impact,
    local,
    repair,
    lean,
    uses,
    projection,
    decision,
    released,
    evidence,
    explanation,
  };
}

// Indent quoted material so neither the manuscript nor model text can introduce Markdown headings or links.
const quote = (text: string) =>
  text
    .split(/\r\n?|\n/u)
    .map(line => '    ' + line)
    .join('\n');
export async function diagnosisReport(report: Diagnosis, checks: StepChecks, language: 'zh' | 'en') {
  const l = diagnosisLabels(language),
    { tx } = l;
  const { manuscript, model, steps, first, order } = prioritizeProof(report, checks);
  const manuscriptSha256 = await sourceHash(JSON.stringify(manuscript));
  const records = steps.map(s => ({
    ...s,
    guidance: s.category ? l.finding(s, manuscript.problem, checks[s.step]).filter(Boolean) : undefined,
    leanStatus: s.arithmetic?.lean ? (checks[s.step] ?? 'not_run') : 'not_applicable',
  }));
  const data = {
    schema: 'theoremos.informal-proof.v1',
    manuscriptSha256,
    language,
    scope: l.scope,
    manuscript,
    model,
    first: first ?? null,
    reviewOrder: order,
    steps: records,
  };
  const sections = ['# ' + tx('原稿逐步核查', 'Proof diagnosis'), l.scope, 'SHA-256 · ' + manuscriptSha256];
  if (model && !model.aligned)
    sections.push(tx('AI 回答未能完整定位，请对照原回答。', 'Incomplete step mapping. Check the original AI reply.'));
  if (order.length) {
    sections.push('## ' + tx('建议核查顺序', 'Review order'));
    for (const step of order) {
      const row = records[step - 1]!;
      sections.push('### ' + l.category[row.category!] + ' · ' + l.location(row), quote(row.quote));
      for (const line of row.guidance ?? []) sections.push(quote(line));
      if (row.impact === 'dependent') sections.push(l.impact.dependent);
    }
  } else if (!model || model.aligned)
    sections.push(tx('当前检查未指出缺口，仍需核对覆盖范围。', 'No gap flagged. Review coverage.'));
  const resolved = steps.filter(s => s.appeals.length);
  if (resolved.length)
    sections.push(
      '## ' + tx('最新复议结果', 'Latest decisions'),
      ...resolved.map(s => l.location(s) + ' · ' + l.decision[s.appeals[0]!.decision]),
    );
  if (l.released(steps)) sections.push(l.released(steps));
  if (model)
    sections.push(
      quote(
        'AI · ' +
          model.name +
          ' · ' +
          (model.aligned ? tx('逐步意见', 'Step review') : tx('回答未能完整定位', 'Incomplete step mapping')) +
          '\n' +
          model.question,
      ),
    );
  if (manuscript.problem)
    sections.push(
      '## ' +
        (manuscript.problemGiven
          ? tx('作者确认的额外题设', 'Additional given confirmed by the author')
          : tx('题目与假设', 'Problem and assumptions')),
      quote(manuscript.problem),
    );
  if (manuscript.citations.length)
    sections.push(
      '## ' + tx('引用', 'Sources'),
      ...manuscript.citations.map((c, i) => quote('[S' + (i + 1) + '] ' + c.label + '\n' + c.quote)),
    );
  for (const s of steps) {
    sections.push('## ' + l.location(s), quote(s.quote), l.local(s, checks[s.step]));
    if (s.category) sections.push(l.category[s.category]);
    if (!s.given || s.uses?.length) sections.push(l.uses(s));
    if (s.impact) sections.push(l.impact[s.impact]);
    if (s.referenceGap) sections.push(l.repair(s));
    if (s.arithmetic) {
      sections.push(l.projection(s));
      if (s.arithmetic.witness) sections.push(l.repair(s));
      if (s.arithmetic.lean) sections.push(l.lean(s, checks[s.step]), quote(s.arithmetic.lean));
    }
    if (s.ai) {
      sections.push(
        (s.appeals.length || s.reason === 'verifiedCitation'
          ? tx('### 初审 AI · ', '### Initial AI review · ')
          : '### AI · ') + l.verdict[s.ai.verdict],
        tx('依据', 'Basis'),
        quote(s.ai.basis),
        tx('条件', 'Conditions'),
        quote(s.ai.conditions),
        tx('核查', 'Check'),
        quote(s.ai.next),
      );
    }
    for (const item of [...s.appeals].reverse()) {
      sections.push(
        '### ' + tx('复议', 'Reconsideration') + ' · ' + l.decision[item.decision],
        new Date(item.time).toJSON() ?? String(item.time),
        tx('作者异议', 'Author objection'),
        quote(item.reason),
        l.evidence(item.reference),
      );
      if (item.quote) sections.push(quote(item.quote));
      if (item.opinion)
        sections.push(
          quote(tx('AI 建议 · ', 'AI recommendation · ') + item.model + ' · ' + l.decision[item.opinion.decision]),
          tx('依据', 'Basis'),
          quote(item.opinion.basis),
          tx('条件', 'Conditions'),
          quote(item.opinion.conditions),
          tx('核查', 'Check'),
          quote(item.opinion.next),
        );
      if (item.calculation) sections.push(quote(item.calculation));
      if (item.constraint) sections.push(l.explanation(item));
    }
  }
  return { json: JSON.stringify(data, null, 2) + '\n', markdown: sections.join('\n\n') + '\n' };
}

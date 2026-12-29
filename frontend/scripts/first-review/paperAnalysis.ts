import type { Translate } from './frame';
import { columnReview, columnSample } from './paperColumns';
import { meshReview, meshSample } from './paperMesh';
import { latex, type Analysis, type Finding, type Words } from './paperTex';
import { withChallenge, canChallenge } from './paperChallenge';
import { passage, withTextConditions } from './paperContext';
import type { Challenge, FunctionScope, Span, TextCondition } from './paperTex';
import { assess, labels, scopeLabels } from './paperPremises';

import { traceChain, traceReport } from './paperChain';
import { identityReview } from './paperIdentity';
import { conditionalLines, pointLabel, rejectedPoint } from './paperConflict';
import { describeMark, markable, type Mark } from './paperMarks';
import { triage } from './paperTriage';

export type Case = 'columns' | 'mesh' | 'identity';
export type Choice = 'agree' | 'dispute' | 'revise';
export type Decision = { choice?: Choice; note: string; replacement: string };
export type Responses = Record<number, Decision>;
export const choices: Record<Choice, Words> = {
  agree: ['认可解读', 'Agree'],
  dispute: ['否决解读', 'Disagree'],
  revise: ['修订原句', 'Revise source'],
};
export const states: Record<Finding['status'], Words> = {
  supported: ['有依据', 'Supported'],
  gap: ['待确认', 'Check premise'],
  counterexample: ['存在反例', 'Counterexample'],
  unread: ['待人工核对', 'Manual review'],
};
export const paperURL = 'https://arxiv.org/html/2602.21902v1';
export const context: Record<Case, Words> = {
  identity: [
    '保留前文定义和原来的公式。复核时显示代入步骤，变量约束和分母非零性由你判断。',
    'Include preceding definitions. Inspect substitutions and check constraints and nonzero denominators yourself.',
  ],
  columns: [
    'Dinh 与 Ip，定理 3.4。采用命题 3.3 式 (23) 的边界和内部递推。',
    'Dinh and Ip, Theorem 3.4. Assume the boundary and interior recurrence in Proposition 3.3, equation (23).',
  ],
  mesh: [
    '复合梯形公式。N 为分段数，端点用单侧导数，M 是二阶导数绝对值的正上界。',
    'Composite trapezoidal rule. N counts panels. Derivatives at endpoints are one-sided. M is a positive upper bound on the absolute second derivative.',
  ],
};
export const uniform: Words = [
  '若同一网格必须让每个满足条件的函数都达标，步长条件就是充要条件。取 f(x) = Mx²/2，误差恰好达到 (b−a)Mh²/12。',
  'For a single mesh required to work for every admissible function, the condition is necessary and sufficient. The function f(x) = Mx²/2 attains (b−a)Mh²/12.',
];
// JunBo Yang, arXiv:2612.17697v2, S8.Ex4. Deliberate change on the right, 4 to 3.
export const roleSample = String.raw`$1\leq p\leq 2$
$u\geq 0$
$A=1,\quad B=-2pu,\quad C=u^{2},\quad 4AC-B^{2}=3(1-p^{2})u^{2}$
`;
// Adapted from arXiv:2612.19572v1, Theorem 2.1, equation (4).
export const cyclicSample = String.raw`$x,y,z>0$.
Let $p=x+y+z$, $q=xy+yz+zx$, and $r=xyz$.
\[
p^{3}q-25p^{2}r+48qr
=\sum_{\rm cyc}z(x-y)^{2}(x+y-3z)^{2}.
\]`;
const identitySample = String.raw`$x<y$
\[
(x-y)(x+y)=x^2-y^2
\]
\[
(x^2-y^2)(x^2+y^2)=x^4-y^4
\]`;
export const samplePaper = (kind: Case) =>
  ({ columns: columnSample, mesh: meshSample, identity: identitySample })[kind];
export function variant(kind: Case) {
  if (kind === 'identity') return identitySample.replace('x^4-y^4', 'x^4+y^4');
  return kind === 'columns'
    ? columnSample.replace('l\\geq j+2', 'l\\geq j+1')
    : meshSample.replace('\\Longrightarrow', '\\Longleftrightarrow');
}
export const premiseSample = String.raw`$a=x+y,\quad b=x-y,\quad (a-b)^2=4y^2$`;
export function analyze(
  kind: Case,
  source: string,
  independent = false,
  marks: Mark[] = [],
  functionScope: FunctionScope = 'fixed',
): Analysis {
  const { spans, issue } = latex(source);
  if (issue) return { conditions: [], findings: [], issue };
  const analysis: Analysis =
    kind === 'identity'
      ? identityReview(spans, independent, source, marks)
      : kind === 'columns'
        ? columnReview(spans)
        : meshReview(spans, functionScope);
  if (analysis.issue) return analysis;
  if (!analysis.findings.length)
    return {
      ...analysis,
      issue: ['目前只有前提，请加入待复核的推导。', 'Only premises found. Add the claim you want reviewed.'],
    };
  return analysis;
}
// Reapply the explicit scopes once, after text anchors and roles have been resolved.
export function firstPass(
  kind: Case,
  source: string,
  independent: boolean,
  marks: Mark[],
  scope: FunctionScope = 'unknown',
) {
  return assess(analyze(kind, source, independent, marks, scope), kind, source, independent);
}
export function reviewManuscript(
  kind: Case,
  source: string,
  independent = false,
  marks: Mark[] = [],
  functionScope: FunctionScope = 'unknown',
  conditions: TextCondition[] = [],
  challenge?: Challenge,
) {
  const analysis = firstPass(kind, source, independent, marks, functionScope);
  const base = withTextConditions(analysis, conditions);
  return kind === 'identity' ? withChallenge(base, source, challenge) : base;
}
export function initialDecision(item: Finding): Decision {
  return { note: '', replacement: item.replacement ?? item.at.text };
}

// All offsets and decisions belong to a single source revision. Apply accepted
// replacements in reverse order so later edits cannot shift earlier anchors.
export function revised(source: string, analysis: Analysis, responses: Responses) {
  let result = source;
  let end = source.length;
  const edits = analysis.findings
    .map((item, index) => ({ span: item.at, decision: responses[index] }))
    .filter(edit => edit.decision?.choice === 'revise')
    .sort((a, b) => b.span.start - a.span.start);
  for (const { span, decision } of edits) {
    const replacement = decision!.replacement;
    if (
      span.end > end ||
      source.slice(span.start, span.end) !== span.text ||
      !replacement.trim() ||
      replacement === span.text
    )
      return;
    result = result.slice(0, span.start) + replacement + result.slice(span.end);
    end = span.start;
  }
  return result;
}

// Move anchors by the exact edit deltas. Do not guess when a replacement
// splits a formula or merges two neighboring spans.
export function recheck(
  kind: Case,
  updated: string,
  analysis: Analysis,
  responses: Responses,
  independent: boolean,
): Analysis {
  if (!analysis.marks?.length && !analysis.textConditions?.length && !analysis.challenge)
    return reviewManuscript(kind, updated, independent, [], analysis.functionScope);
  const spans = new Map((kind === 'identity' ? markable(updated) : latex(updated).spans).map(s => [s.start, s]));
  function move(at: Span) {
    let start = at.start;
    let text = at.text;
    for (const [key, decision] of Object.entries(responses)) {
      if (decision.choice !== 'revise') continue;
      const edit = analysis.findings[Number(key)]!.at;
      if (edit.end <= at.start) start += decision.replacement.length - edit.text.length;
      if (edit.start === at.start) text = decision.replacement;
    }
    return { start, text };
  }
  const marks: Mark[] = [];
  for (const mark of analysis.marks ?? []) {
    const { start, text } = move(mark.at);
    const at = spans.get(start);
    if (!at || at.text !== text)
      return {
        conditions: [],
        findings: [],
        issue: [
          '修订更改了公式边界，请在修订稿中重新标注。',
          'The revision changed formula boundaries. Mark the revised source again.',
        ],
      };
    marks.push({ ...mark, at });
  }
  const reviewed = firstPass(kind, updated, independent, marks, analysis.functionScope);
  if (reviewed.issue) return reviewed;
  const conditions: TextCondition[] = [];
  for (const row of analysis.textConditions ?? []) {
    const step = analysis.findings.find(f => f.at.start === row.target)!;
    const target = move(step.at);
    const { start } = move(row.quote);
    const quote = passage(updated, start, start + row.quote.text.length);
    if (
      !quote ||
      quote.text !== row.quote.text ||
      quote.end > target.start ||
      !reviewed.findings.some(f => f.at.start === target.start && f.at.text === target.text)
    )
      return {
        conditions: [],
        findings: [],
        issue: [
          '修订改变了文字题设或目标公式，请重新选择。',
          'Re-select the quoted assumption and its target after this edit.',
        ],
      };
    conditions.push({ ...row, quote, target: target.start });
  }
  const base = withTextConditions(reviewed, conditions);
  if (!analysis.challenge) return withChallenge(base, updated);
  const targets: number[] = [];
  for (const start of analysis.challenge.targets) {
    const original = analysis.findings.find(f => f.at.start === start)!;
    const moved = move(original.at);
    const next = base.findings.find(f => f.at.start === moved.start && f.at.text === moved.text);
    if (!next || !canChallenge(next, marks))
      return {
        conditions: [],
        findings: [],
        issue: ['修订改变了补充条件的适用公式，请重新选择。', 'Select the affected equations again after this edit.'],
      };
    targets.push(moved.start);
  }
  return withChallenge(base, updated, { given: analysis.challenge.given, targets });
}

export function report(
  kind: Case,
  source: string,
  analysis: Analysis,
  responses: Responses,
  t: Translate,
  independent = false,
) {
  const updated = revised(source, analysis, responses);
  const lines = ['# ' + t('局部证明复核记录', 'Local proof review'), '', t(...context[kind])];
  if (analysis.functionScope)
    lines.push('', t('保证对象', 'Guarantee') + ' · ' + t(...scopeLabels[analysis.functionScope]));
  if (kind === 'columns') lines.push('', paperURL + '#S3.ThmThm3', paperURL + '#S3.SS1.3');
  if (!analysis.challenge && analysis.findings.some(f => f.assessment))
    lines.push(
      '',
      t(
        '按作者确认的定义和已知条件复算。请核对题设范围。',
        'Checked using the confirmed definitions and givens. Verify the scope.',
      ),
    );
  else if (analysis.challenge)
    lines.push(
      '',
      t(
        '补充条件仅用于指定的等式。请确认所列实数条件涵盖了原题限制。',
        'Added real assumptions apply only to the selected equations. Check that they cover the hypotheses.',
      ),
    );
  else if (kind === 'identity')
    lines.push(
      '',
      independent
        ? t('本次按恒等式复核，原题条件由作者判断。', 'Reviewed as identities. The author checks domain conditions.')
        : t(
            '独立变量假设待确认，代入差异仅供检查。',
            'Variable independence is unconfirmed. Review substitutions manually.',
          ),
    );
  else
    lines.push(
      '',
      t(
        '按指定规则核对公式。原文的语义和量词由作者判断。Lean 文件证明所列参考引理。',
        'Checks cover formulas under the selected rules. The author interprets prose and quantifiers. Lean files establish the named reference lemmas.',
      ),
    );
  const block = (s: string) => lines.push('', ...s.split(/\r\n?|\n/u).map(l => '    ' + l), '');
  function section(a: Analysis, original: boolean) {
    if (a.issue) lines.push('', t(...a.issue));
    if (a.marks?.length) {
      lines.push('', t('作者标注', 'Author annotations'));
      block(a.marks.map(m => 'L' + m.at.line + '  ' + describeMark(m, t) + '  ' + m.at.text).join('\n'));
    }
    if (a.conditions.length) {
      lines.push('', t('读到的条件与记号', 'Recognized conditions and notation'));
      block(a.conditions.map(c => 'L' + c.line + '  ' + c.text).join('\n'));
    }
    const { alerts, pending, supported } = triage(a.findings);
    lines.push(
      '',
      t('优先复核', 'Review first') +
        ' ' +
        alerts.length +
        ' · ' +
        t('待确认', 'Pending') +
        ' ' +
        pending.length +
        ' · ' +
        t('有依据', 'Supported') +
        ' ' +
        supported.length,
    );
    for (const i of [...alerts, ...pending, ...supported]) {
      const f = a.findings[i]!;
      lines.push('', '### L' + f.at.line + ' · ' + t(...f.title) + ' · ' + t(...states[f.status]));
      block(f.at.text);
      block(t(...f.reason));
      if (f.assessment) {
        if (f.assessment.given.length)
          lines.push(t('作者补充条件', 'Added by the author') + ' · ' + f.assessment.given.join(' , '));
        else lines.push(t('按本组已确认的用途复核', 'Checked with confirmed roles'));
        block(
          [
            t(...states[f.assessment.before]) + ' → ' + t(...states[f.status]),
            ...f.assessment.details.map(line => t(...line)),
          ].join('\n'),
        );
      }
      const chain = kind === 'identity' && traceChain(f);
      if (chain) block(traceReport(chain, t));
      if (f.point && f.status === 'gap' && Object.keys(f.point).length)
        block(
          (rejectedPoint(f)
            ? t('已排除这组取值', 'This substitution is ruled out')
            : t('候选取值', 'Candidate point')) +
            ' · ' +
            pointLabel(f.point),
        );
      if (f.premises?.length) {
        lines.push(t('结论所用的前提', 'Premises for this step'));
        block(
          f.premises
            .map(
              p =>
                t(...labels[p.state]) +
                ' · ' +
                t(...p.message) +
                (p.source ? ' · L' + p.source.line + ' ' + p.source.text : ''),
            )
            .join('\n'),
        );
      }
      if (f.conditional) {
        lines.push(t('按所列条件重新核对', 'Recheck under the listed conditions'));
        block(
          conditionalLines(f.conditional)
            .map(line => t(...line))
            .join('\n'),
        );
      }
      if (f.interpretation) {
        lines.push(t('复核时使用的写法', 'Reading used for comparison'));
        block(f.interpretation.steps.map(step => t(...step)).join('\n'));
        block(f.interpretation.formula);
      }
      if (f.uses.length) {
        lines.push(t('依据', 'Depends on'));
        block(f.uses.map(u => 'L' + u.line + '  ' + u.text).join('\n'));
      }
      if (f.lemma) lines.push(t('参考引理', 'Reference') + ' · ' + f.lemma, '');
      if (!original) continue;
      const d = responses[i];
      lines.push(
        t('作者意见', 'Author decision') + ' · ' + (d?.choice ? t(...choices[d.choice]) : t('待决定', 'Pending')),
      );
      if (d?.note.trim()) block(d.note);
      if (d?.choice === 'revise') block(d.replacement);
    }
  }
  lines.push('', '## ' + t('原稿', 'Original'));
  section(analysis.findings.some(f => !f.premises) ? assess(analysis, kind, source, independent) : analysis, true);
  if (updated === undefined) lines.push('', t('修订尚未填写完整。', 'An edit is incomplete.'));
  else if (updated !== source) {
    lines.push('', '## ' + t('修订稿复核，待作者确认', 'Rechecked revision awaiting review'));
    section(recheck(kind, updated, analysis, responses, independent), false);
  }
  if (kind === 'mesh')
    lines.push(
      '',
      '## ' + t('补充讨论 · 一致保证', 'Further question · uniform guarantee'),
      '',
      t(...uniform),
      '',
      'MeshReview.uniform_iff',
    );
  return lines.join('\n') + '\n';
}

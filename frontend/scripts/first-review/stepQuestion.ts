import { evaluate, forwardBounds, pointText, type Comparison } from './affine';
import { factLines, type Judgment } from './argument';
import { check, steps, type Check } from './assumptions';
import type { Translate } from './frame';
import { gapExample } from './gapExamples';
import { states, type Case } from './paperAnalysis';
import { pointLabel } from './paperConflict';
import { groupRows, location } from './paperGroup';
import { describeMark, definitionName, roleLabels } from './paperMarks';
import { fixedConverse } from './paperMesh';
import { labels, scopeLabels } from './paperPremises';
import type { Analysis, Finding, Span, Words, FunctionScope } from './paperTex';
import { reviewStart } from './paperTriage';
import type { QuickTarget } from './quickTargets';
import type { Pick as Selection } from './sourcePick';
import { detail } from './texEvidence';
import { locationText, siteOf, sourceRefs, type Reading } from './texProof';

export const questionSample = gapExample.match(/\\begin\{lemma\}[\s\S]*?\\end\{proof\}/u)![0];
export const questions = {
  calculation: ['这一步怎么算？', 'How is this calculated?'],
  premises: ['前提和引用够用吗？', 'Are the premises and citations sufficient?'],
  direction: ['能从结论反推吗？', 'Does the converse hold?'],
  notation: ['这里的记号怎么理解？', 'What does the notation mean here?'],
} satisfies Record<string, Words>;
export type Question = keyof typeof questions;
export type Asked = {
  target: QuickTarget;
  question: Question;
  example: boolean;
  previouslyShown: boolean;
  method: Selection['method'];
};
export type Feedback = 'yes' | 'partly' | 'no';
export type Answer = {
  scope?: FunctionScope;
  status: 'evidence' | 'pending' | 'manual';
  summary: string;
  lines: string[];
};
export type Context =
  { kind: Case; source: string; analysis: Analysis } | { kind: 'proof'; reading: Reading; row?: Judgment };

// A suggestion may have exactly the same text as the requested step.
export function questionFor(pick: Selection | undefined, target: QuickTarget): Asked | undefined {
  if (
    !pick?.question ||
    !pick.target ||
    pick.target.kind !== target.kind ||
    pick.at.start !== target.at.start ||
    pick.at.end !== target.at.end
  )
    return;
  if (
    pick.target.kind === 'proof' &&
    target.kind === 'proof' &&
    (pick.target.which !== target.which || pick.target.step !== target.step)
  )
    return;
  const { question, example, previouslyShown, method } = pick;
  return { target, question, example, previouslyShown, method };
}

export function proofLines(result: Check, t: Translate) {
  const { verdict } = result;
  if (verdict.status === 'empty') return [steps(result, t)];
  if (verdict.status === 'valid') {
    const lines: string[] = [];
    for (const goal of result.goals) {
      const bounds = forwardBounds(result.kept, goal, result.names);
      for (const bound of bounds) {
        if (!bound.parts.length) return [steps(result, t)];
        const inputs = bound.parts.map(part =>
          part.factor === '1' ? part.bound : part.factor + ' × (' + part.bound + ')',
        );
        lines.push(inputs.join('   ' + t('与', 'and') + '   ') + '   ⇒   ' + bound.sum);
      }
      if (bounds.length !== 1 || bounds[0]?.sum !== goal.text) lines.push(t('得到 ', 'Hence ') + goal.text);
    }
    return lines;
  }
  const values = [...result.given, ...result.goals].map(term => {
    const v = evaluate(term, verdict.point)!;
    return term.text + '  →  ' + v.values + ' · ' + (v.ok ? t('满足', 'holds') : t('不满足', 'fails'));
  });
  return [pointText(verdict.point), ...values];
}
const conjunction = (terms: Comparison[]) => terms.map(term => term.text).join(' ∧ ');

function proofAnswer(r: Reading, row: Judgment | undefined, q: Question, t: Translate): Answer {
  if (!row)
    return {
      status: 'pending',
      summary: t('题设互相矛盾，请先核对条件。', 'The premises conflict. Review them first.'),
      lines: r.audit.theorem.kept.map(term => term.text),
    };
  const { draft } = r.audit;
  const { step, evidence } = row;
  const refs = factLines(draft).filter(f => step.refs.includes(f.line));
  const sites = refs.map(f => sourceRefs(r, [f.line]) + ' · ' + f.claim.text);
  const claim = t('本行', 'This step') + ' · ' + conjunction(step.goals);
  if (q === 'notation')
    return {
      status: 'manual',
      summary: t(
        '下列是页面读到的实数比较式。记号的数学含义请对照定义。',
        'Check the meaning of each symbol against the definitions. These are the real comparisons read here.',
      ),
      lines: [claim, ...sites],
    };
  if (row.status === 'blocked' || !evidence)
    return { status: 'pending', summary: detail(r, row, t), lines: [claim, ...sites] };
  if (q === 'direction') {
    if (!refs.length)
      return {
        status: 'manual',
        summary: t('本行没有可反推的前提。', 'There are no premises to recover for this step.'),
        lines: [claim],
      };
    // Reverse the selected inference, not the entire theorem. Check each
    // original premise separately, even for a conjunction of eight premises.
    const forward = check(
      refs.map(f => f.claim),
      step.goals,
      draft.names,
    );
    const lines = [
      t('正向', 'Forward') + ' · ' + conjunction(forward.given) + ' ⇒ ' + conjunction(step.goals),
      ...(row.status === 'valid' ? [] : [detail(r, row, t)]),
      ...proofLines(forward, t),
    ];
    let fails = false;
    for (const ref of refs) {
      const reverse = check(step.goals, [ref.claim], draft.names);
      if (reverse.verdict.status === 'empty')
        return {
          status: 'pending',
          summary: t(
            '本行各式无法同时满足。请先核对结论。',
            'The conclusions are inconsistent. Check this step first.',
          ),
          lines,
        };
      const ok = reverse.verdict.status === 'valid';
      fails ||= !ok;
      lines.push(
        t('反向', 'Converse') +
          ' · ' +
          sourceRefs(r, [ref.line]) +
          ' · ' +
          conjunction(step.goals) +
          ' ⇒ ' +
          ref.claim.text +
          ' · ' +
          (ok ? t('成立', 'holds') : t('不成立', 'fails')),
        ...proofLines(reverse, t),
      );
    }
    return {
      status: 'evidence',
      summary: fails
        ? t('仅凭本行，推不出全部所引前提。', 'This step alone does not imply all its cited premises.')
        : t('仅凭本行，可以推出每条所引前提。', 'This step alone implies each cited premise.'),
      lines,
    };
  }
  const lines = [claim];
  if (q === 'premises') {
    lines.push(...sites);
    if (row.missing.length)
      lines.push(
        t('补引', 'Also cite') + ' · ' + row.missing.map(n => sourceRefs(r, [n]) + ' ' + siteOf(r, n).text).join(' · '),
      );
    if (row.extra) lines.push(...proofLines(row.extra, t));
  } else {
    if (row.status === 'gap') lines.push(t('只用所引各行时', 'With just the cited lines'));
    lines.push(...proofLines(evidence, t));
  }
  return { status: 'evidence', summary: detail(r, row, t), lines };
}

function arrowAnswer(f: Finding, t: Translate): Answer {
  if (f.missing?.length || f.blockedBy?.length)
    return { status: 'pending', summary: t(...f.reason), lines: f.blockedBy?.map(s => s.text) ?? [] };
  if (f.direction) {
    const lines = [
      t(
        '步长满足上限 ⇒ 误差达标。把步长上限代入 (b−a)Mh²/12 即得。',
        'Step bound ⇒ error tolerance. Substitute the step bound into (b−a)Mh²/12.',
      ),
    ];
    if (f.direction === 'unknown')
      return {
        status: 'pending',
        summary: t(
          '从误差反推步长，先选「步长条件的保证对象」。',
          'To infer a step bound from the error, choose the scope of the mesh guarantee.',
        ),
        lines,
      };
    const fixed = f.direction === 'fixed';
    lines.push(
      fixed
        ? t(...fixedConverse)
        : t(
            '取 f(x) = Mx²/2，误差恰为 (b−a)Mh²/12。共用网格也必须使它达标。',
            'For f(x) = Mx²/2 the error attains (b−a)Mh²/12. A common mesh must work for this function too.',
          ),
    );
    return {
      status: 'evidence',
      summary: fixed
        ? t(
            '对给定函数，误差达标一般推不出步长上限。',
            'For one function, meeting the tolerance need not force the step bound.',
          )
        : t('全体函数共用同一网格时，两个方向都成立。', 'For one mesh covering the whole class, both directions hold.'),
      lines,
    };
  }
  if (f.lemma === 'quadratic_iff' && /[←→↔]/u.test(f.at.formula))
    return { status: 'evidence', summary: t(...f.reason), lines: ['h²/6 ≤ ε  ⇔  h ≤ √(6ε)   (h ≥ 0)'] };
  return {
    status: 'manual',
    summary: t(
      '请标明从哪些前提推出哪一句。单独一个等号无法确定要反推的条件。',
      'Identify the premises and the conclusion. An equality alone does not specify which assumptions to recover.',
    ),
    lines: [],
  };
}

function notationAnswer(source: string, analysis: Analysis, kind: Case, f: Finding, t: Translate): Answer {
  if (f.arguments)
    return {
      status: 'evidence',
      summary: t(
        '依次核对函数、分段数、左端点和右端点。',
        'Check the function, panel count, left endpoint and right endpoint in order.',
      ),
      lines: (f.premises ?? []).slice(0, 4).map(p => t(...p.message)),
    };
  if (kind === 'mesh')
    return {
      status: 'evidence',
      summary: t(
        'N 是分段数，h 是步长，E_N 是梯形近似减去积分。',
        'N counts panels, h is the step, and E_N is the trapezoidal sum minus the integral.',
      ),
      lines: f.uses.map(at => location(source, at) + ' · ' + at.text),
    };
  if (kind === 'columns')
    return {
      status: 'manual',
      summary: t(
        '按命题 3.3 式 (23) 的下标和边界核对。',
        'Compare the indices and boundary values with Proposition 3.3 (23).',
      ),
      lines: f.uses.map(at => location(source, at) + ' · ' + at.text),
    };
  const earlier = groupRows(source, analysis, f.at).slice(0, -1);
  const lines: string[] = [];
  let pending = false;
  const mark = analysis.marks?.find(m => m.at.start === f.at.start);
  if (mark) lines.push(location(source, f.at) + ' · ' + describeMark(mark, t));
  else if (definitionName(f.at)) {
    lines.push(
      t(
        '左端的记号可能在这里定义。请在原稿下方确认用途。',
        'The left side may introduce notation. Confirm its role under the source.',
      ),
    );
    pending = true;
  }
  for (const { at, fixed, role } of earlier) {
    pending ||= !fixed;
    const meaning = fixed
      ? describeMark(fixed, t)
      : role
        ? t('建议', 'Proposed') + ' · ' + t(...roleLabels[role])
        : t('用途待定', 'Role undecided');
    lines.push(location(source, at) + ' · ' + at.text + ' · ' + meaning);
  }
  if (f.interpretation) lines.push(f.interpretation.formula);
  if (f.assessment) lines.push(...f.assessment.details.slice(0, 1).map(d => t(...d)));
  if (pending)
    return {
      status: 'pending',
      summary: t('请核对前式的用途。确认后可查看代入结果。', 'Check each role. Confirm to see the substitution.'),
      lines,
    };
  if (lines.length)
    return { status: 'evidence', summary: t('按当前标注和原文读取。', 'Reading under the current markings.'), lines };
  return {
    status: 'manual',
    summary: t(
      '未识别到可代入的定义。请在原稿下方标注记号。',
      'No substitution was identified. Mark the definitions below the source.',
    ),
    lines,
  };
}

function formulaAnswer(source: string, kind: Case, analysis: Analysis, at: number, q: Question, t: Translate): Answer {
  const { selected, premise, rangeIssue } = reviewStart(analysis, at);
  const f = analysis.findings[selected];
  const ref = (s: Span) => location(source, s) + ' · ' + s.text;
  if (!f) {
    if (premise)
      return {
        status: 'pending',
        summary: t(
          '这句现用作前提。若要核对它本身，请改作待查步骤。',
          'This line is now a premise. Mark it as a step to check to review it directly.',
        ),
        lines: [ref(premise)],
      };
    if (rangeIssue)
      return {
        status: 'pending',
        summary: t('请先核对递推的下标范围。', 'Check the index range before using this recurrence.'),
        lines: [ref(rangeIssue.at), t(...rangeIssue.reason)],
      };
    return { status: 'manual', summary: t('所选原句需要人工核对。', 'Check this selection manually.'), lines: [] };
  }
  if (q === 'direction') return { ...arrowAnswer(f, t), scope: f.direction };
  if (q === 'notation') return notationAnswer(source, analysis, kind, f, t);
  const pending = f.status === 'gap' || f.status === 'unread';
  const lines: string[] = [];
  if (q === 'premises') {
    for (const p of f.premises ?? [])
      lines.push([t(...labels[p.state]), p.source && ref(p.source), t(...p.message)].filter(Boolean).join(' · '));
    for (const use of f.uses) if (!f.premises?.some(p => p.source?.start === use.start)) lines.push(ref(use));
    if (f.assessment?.given.length)
      lines.push(t('补充条件', 'Added assumptions') + ' · ' + f.assessment.given.join(' ∧ '));
    if (!lines.length)
      lines.push(
        t('请核对原文中是否还有取值范围或文字条件。', 'Check the draft for additional bounds or assumptions in prose.'),
      );
  } else {
    if (f.interpretation) lines.push(f.interpretation.formula);
    if (f.assessment) lines.push(...f.assessment.details.map(d => t(...d)));
    else if (f.point && !pending) lines.push(pointLabel(f.point));
  }
  return { status: pending ? 'pending' : 'evidence', summary: t(...states[f.status]) + ' · ' + t(...f.reason), lines };
}

export function answerFor(asked: Asked, context: Context, question: Question, t: Translate) {
  const { target } = asked;
  if (target.kind !== context.kind) return;
  if (context.kind === 'proof') {
    const { reading, row } = context;
    if (target.kind !== 'proof' || reading.which !== target.which || row?.step.line !== target.step) return;
    const at = row ? siteOf(reading, row.step.line) : reading.sites[0];
    if (at?.start !== target.at.start || at.end !== target.at.end) return;
    return proofAnswer(reading, row, question, t);
  }
  if (context.source.slice(target.at.start, target.at.end) !== target.text) return;
  return formulaAnswer(context.source, context.kind, context.analysis, target.at.start, question, t);
}

export function questionRecord(asked: Asked, question: Question, answer: Answer, feedback?: Feedback) {
  const { line, column } = asked.target.at;
  return {
    version: 'theoremos.question.1',
    source: asked.example ? 'example' : 'draft',
    order: asked.previouslyShown ? 'previously-shown' : 'selected-first',
    method: asked.method,
    kind: asked.target.kind,
    selected: { line, column },
    initial: asked.question,
    question,
    status: answer.status,
    ...(answer.scope ? { scope: answer.scope } : {}),
    feedback: feedback ?? null,
  };
}
export function questionReport(asked: Asked, source: string, question: Question, answer: Answer, t: Translate) {
  const { at } = asked.target;
  const quote = (value: string) => '    ' + value.replace(/\r\n?|\n/gu, '\n    ');
  return [
    '# ' + t(...questions[question]),
    '',
    locationText(at) + ' · ' + t('原句', 'Original step'),
    '',
    quote(source.slice(at.start, at.end)),
    '',
    ...(answer.scope
      ? [t('步长条件的保证对象', 'Scope of the mesh guarantee') + ' · ' + t(...scopeLabels[answer.scope]), '']
      : []),
    quote(answer.summary),
    '',
    ...answer.lines.map(quote),
    '',
  ].join('\n');
}

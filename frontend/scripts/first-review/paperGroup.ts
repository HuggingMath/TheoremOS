import { reviewManuscript, states, type Responses } from './paperAnalysis';
import { formulaLetters } from './formulaRoutes';
import { definitionName, markable, remapResponses, roleLabels, type Mark } from './paperMarks';
import { compact, startsScope } from './paperNotation';
import { parse } from './paperIdentity';
import { maskComments, type Span, type Analysis, type Words } from './paperTex';
import type { Translate } from './frame';

export const groupSample = '$a=x+y$\n$b=x-y$\n$y>0$\n$(a-b)^2=3y^2$\n$(a-b)^2=4y^2$';
export type Role = 'definition' | 'given' | 'check';
export type Choices = Record<number, Role | undefined>;
export type GroupRow = { at: Span; fixed?: Mark; options: Role[]; role?: Role; nextUse?: Span };
export type GroupInput = { source: string; analysis: Analysis; independent: boolean; responses: Responses };
export type Impact = { at: Span; before: Words; after: Words; evidence?: Words; status?: string; reset: boolean };
export type GroupPlan = { marks: Mark[]; analysis: Analysis; responses: Responses; impact: Impact[]; focus: Span };
export function location(source: string, at: Span) {
  const start = Math.max(source.lastIndexOf('\n', at.start - 1), source.lastIndexOf('\r', at.start - 1));
  return 'L' + at.line + ':' + (at.start - start);
}

// Use source anchors, never line numbers or the first matching expression.
// An ambiguous equality stays unassigned until the author chooses its role.
export function groupRows(source: string, analysis: Analysis, target: Span): GroupRow[] {
  const masked = maskComments(source);
  const spans: Span[] = [];
  let end = 0;
  for (const at of markable(source)) {
    if (at.start > target.start) break;
    if (startsScope(masked.slice(end, at.start))) spans.length = 0;
    spans.push(at);
    end = at.end;
  }
  if (spans.length < 2 || spans.length > 9 || spans.at(-1)?.start !== target.start || !target.text.includes('='))
    return [];
  const marks = new Map(analysis.marks?.map(m => [m.at.start, m]));
  const claims = new Map(analysis.findings.map(f => [f.at.start, f]));
  return spans.map(at => {
    const fixed = marks.get(at.start);
    if (fixed && at.start !== target.start) return { at, fixed, options: [] };
    if (at.start === target.start && !fixed) {
      const name = definitionName(at);
      // An apparent assertion can introduce a new symbol. Offer its next use
      // as an alternative target before presenting any counterexample.
      if (name && !spans.slice(0, -1).some(prior => formulaLetters(prior)?.has(name))) {
        const nextUse = analysis.findings.find(
          f => f.at.start > at.start && formulaLetters(f.at)?.has(name) && f.status !== 'unread',
        )?.at;
        if (nextUse && !startsScope(masked.slice(at.end, nextUse.start))) return { at, options: ['check'], nextUse };
      }
    }
    const lock =
      at.start === target.start ||
      analysis.challenge?.targets.includes(at.start) ||
      analysis.textConditions?.some(c => c.target === at.start);
    if (lock) return { at, options: ['check'], role: 'check' };
    const text = compact(at.text) ?? '';
    const name = definitionName(at);
    const rhs = text.split('=').at(-1)!;
    const options: Role[] = ['given', 'check'];
    if (name) options.unshift('definition');
    const sameLeft = !name && text.split('=')[0] === compact(target.text)?.split('=')[0] && /[a-z]/u.test(rhs);
    let role: Role | undefined;
    if (text.includes('=') && (sameLeft || claims.get(at.start)?.status === 'supported')) role = 'check';
    else if (name && name === definitionName(target)) role = undefined;
    else if (name && /^[a-z]$/u.test(name) && rhs.length > 1 && /[a-z]/u.test(rhs) && !rhs.includes(name) && parse(rhs))
      role = 'definition';
    else if (/[<>≤≥]/u.test(at.formula)) role = 'given';
    return { at, options, role };
  });
}
function compare(before: Analysis, after: Analysis, responses: Responses, kept: Responses) {
  const next = new Map(after.findings.map((f, i) => [f.at.start, { f, i }]));
  const marks = new Map(after.marks?.map(m => [m.at.start, m.role]));
  const changes: Impact[] = [];
  before.findings.forEach((old, i) => {
    const found = next.get(old.at.start);
    const role = marks.get(old.at.start);
    if (found && JSON.stringify(old) === JSON.stringify(found.f)) return;
    const label = found ? states[found.f.status] : role ? roleLabels[role] : undefined;
    if (!label) return;
    const same = old.status === found?.f.status;
    const after: Words = same ? [label[0] + '（依据变化）', label[1] + ' (new evidence)'] : label;
    changes.push({
      at: old.at,
      before: states[old.status],
      after,
      status: found?.f.status,
      evidence: found?.f.assessment?.details.at(-1),
      reset: !!responses[i]?.choice && !!found && !kept[found.i]?.choice,
    });
  });
  return changes;
}
export function planGroup(input: GroupInput, target: Span, picks: Choices = {}): GroupPlan | Words {
  const { source, analysis, independent, responses } = input;
  const rows = groupRows(source, analysis, target);
  if (!rows.length || !analysis.findings.some(f => f.at.start === target.start && f.at.text === target.text))
    return ['请重新选择当前公式。', 'Select this equation again.'];
  const marks = (analysis.marks ?? []).filter(m => m.at.start !== target.start);
  for (const { at, options, fixed, role } of rows) {
    if (fixed) continue;
    const choice = Object.hasOwn(picks, at.start) ? picks[at.start] : role;
    const pos = location(source, at);
    if (!choice || !options.includes(choice)) return ['请确认 ' + pos + ' 的用途。', 'Choose a role for ' + pos + '.'];
    if (choice === 'check') {
      const old = analysis.marks?.find(m => m.at.start === at.start);
      marks.push({ at, role: 'check', group: true, range: old?.role === 'check' ? old.range : undefined });
    } else marks.push({ at, role: choice });
  }
  marks.sort((a, b) => a.at.start - b.at.start);
  const next = reviewManuscript(
    'identity',
    source,
    independent,
    marks,
    'unknown',
    analysis.textConditions,
    analysis.challenge,
  );
  if (next.issue) return next.issue;
  for (const mark of marks) {
    if (mark.role === 'definition' && !next.conditions.some(c => c.start === mark.at.start)) {
      const pos = location(source, mark.at);
      return [
        pos + ' 的定义无法展开。请检查重名、顺序或循环依赖。',
        pos + ' cannot be expanded. Check names, order and circular definitions.',
      ];
    }
  }
  if (analysis.textConditions?.some(c => !next.findings.some(f => f.at.start === c.target)))
    return ['请保留文字题设的目标。', 'Keep each quoted assumption attached to its step.'];
  const kept = remapResponses(analysis, next, responses);
  if (!kept)
    return [
      '前式已有批注或修订。请保留为待查步骤，或先保存并清除该条意见。',
      'A prior step has a note or edit. Keep it as a step, or save and clear its decision first.',
    ];
  const focus = next.findings.find(f => f.at.start === target.start);
  if (!focus?.assessment)
    return [
      '所选等式暂时无法按组复算。请检查定义或逐式标注。',
      'Cannot recheck this equation. Review the definitions or annotate individual formulas.',
    ];
  const impact = compare(analysis, next, responses, kept);
  return { analysis: next, marks, responses: kept, impact, focus: focus.at };
}
export function impactReport(source: string, impact: Impact[], t: Translate) {
  return [
    '',
    '## ' + t('本组确认前后', 'Before and after role confirmation'),
    '',
    ...impact.map(
      row =>
        '    ' +
        location(source, row.at) +
        '  ' +
        row.at.text +
        '  ' +
        t(...row.before) +
        ' → ' +
        t(...row.after) +
        (row.reset ? t(' · 请重新确认意见', ' · Confirm again') : ''),
    ),
    '',
  ].join('\n');
}

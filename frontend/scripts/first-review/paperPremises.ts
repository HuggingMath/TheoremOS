import type { Case } from './paperAnalysis';
import { definitionName, type Mark } from './paperMarks';
import { startsScope } from './paperNotation';
import { checkDenominator, checkPoint } from './paperPoint';
import { retryConflict } from './paperConflict';
import type { Analysis, Finding, Premise, Span, Words } from './paperTex';

export const labels: Record<Premise['state'], Words> = {
  used: ['采用', 'Used'],
  checked: ['已核', 'Checked'],
  pending: ['待核', 'Open'],
  conflict: ['冲突', 'Conflict'],
};
export const scopeLabels = {
  unknown: ['尚未指定', 'Unspecified'],
  fixed: ['给定一个函数', 'One given function'],
  uniform: ['全体函数共用网格', 'One mesh for the class'],
} satisfies Record<string, Words>;

function meshPremises(f: Finding): Premise[] {
  const list: Premise[] = [];
  if (f.arguments) {
    const slots: Words[] = [
      ['函数', 'Function'],
      ['分段数', 'Panels'],
      ['左端点', 'Left endpoint'],
      ['右端点', 'Right endpoint'],
    ];
    const expected = ['q', 'N', '0', '1'];
    f.arguments.forEach((arg, i) => {
      const [cn, en] = slots[i]!;
      const match = arg === expected[i];
      list.push({
        state: match ? 'checked' : 'conflict',
        message: [
          cn + ' · ' + arg + (match ? '' : '，原题为 ' + expected[i]),
          en + ' · ' + arg + (match ? '' : ', expected ' + expected[i]),
        ],
      });
    });
  }
  if (f.direction && f.lemma !== 'sufficient') {
    const scope = scopeLabels[f.direction];
    list.push({
      state: f.direction === 'unknown' ? 'pending' : 'used',
      message: ['保证对象 · ' + scope[0], 'Guarantee · ' + scope[1]],
    });
  }
  for (const missing of f.missing ?? [])
    list.push({ state: 'pending', message: ['尚无可用的前提 ' + missing, 'No established premise ' + missing] });
  for (const source of f.blockedBy ?? [])
    list.push({ state: 'pending', source, message: ['先复核这一步。', 'Resolve this earlier step.'] });
  if (f.lemma === 'estimate' || f.direction)
    list.push({
      state: 'pending',
      message: [
        '核对原文是否在闭区间上给出二阶导数界，端点按单侧导数理解。',
        'Confirm the second derivative bound on the closed interval, with one-sided derivatives at the endpoints.',
      ],
    });
  return list;
}

// Keep transitive references next to their immediate justification. Only a
// previously established row may contribute additional source locations.
function referencePremises(kind: Case, findings: Finding[]) {
  const seen = new Map<number, Span[]>();
  for (const f of findings) {
    const list: Premise[] = kind === 'mesh' ? meshPremises(f) : [];
    if (kind === 'columns' && f.status !== 'unread')
      list.push({
        state: 'used',
        message: [
          '以命题 3.3 的式 (23) 及边界值为前提。',
          'Assumes equation (23) of Proposition 3.3 and its boundary values.',
        ],
      });
    const direct = new Set(f.uses.map(s => s.start));
    const indirect = new Map<number, Span>();
    for (const use of f.uses)
      for (const at of seen.get(use.start) ?? []) if (!direct.has(at.start)) indirect.set(at.start, at);
    for (const source of indirect.values())
      list.push({ state: 'used', source, message: ['上一步所用前提', 'Earlier premise'] });
    if (f.status === 'supported') seen.set(f.at.start, [...f.uses, ...indirect.values()]);
    if (f.status === 'unread')
      list.push({
        state: 'pending',
        message: ['请对照原文判断这一步的用途。', 'Check the role of this expression in the source.'],
      });
    f.premises = list;
  }
}

const assignment: Words = [
  '这个等号可能引入记号。请标为定义、已知条件或待查步骤。',
  'This equality may introduce notation. Mark it as a definition, a given or a step to check.',
];
const relation: Words = [
  '这个等式可能是后文的条件。请标为已知条件或待查步骤。',
  'A later step may assume this equality. Mark it as a given or a step to check.',
];
function hold(f: Finding, reason: Words) {
  f.status = 'gap';
  f.reason = reason;
}
function checkIdentity(f: Finding, earlier: Finding[], marks: Map<number, Mark>, independent: boolean) {
  const list: Premise[] = [];
  f.premises = list;
  const mark = marks.get(f.at.start);
  if (mark?.role === 'check' && mark.range)
    list.push({ state: 'used', message: ['作者限定本式 ' + mark.range, 'Author range for this step ' + mark.range] });
  for (const use of f.uses) {
    const origin = marks.get(use.start);
    if (origin?.role === 'definition')
      list.push({ state: 'used', source: use, message: ['作者指定的定义', 'Author definition'] });
    if (origin?.role === 'given' && !f.point)
      list.push({ state: 'used', source: use, message: ['作者指定的条件', 'Author assumption'] });
  }
  if (f.denominator) {
    const denominator = checkDenominator(f.denominator, f.point);
    if (denominator.state === 'conflict') denominator.source = f.at;
    list.push(denominator);
    if (denominator.state === 'checked' && f.numeratorComparison) f.reason = f.numeratorComparison;
  }
  if (!f.point) {
    if (f.status === 'supported')
      list.push({
        state: 'checked',
        message: [
          '在当前代入方式下逐项比较整数系数。',
          'Integer coefficients compared under the indicated substitutions.',
        ],
      });
    if (f.status === 'unread')
      list.push({ state: 'pending', message: ['该步骤需要人工判断。', 'This step needs manual review.'] });
    if (f.status === 'gap' && !f.denominator)
      list.push({
        state: 'pending',
        message: ['请先核对这一步的适用条件。', 'Check which conditions apply to this step.'],
      });
    return;
  }
  const names = Object.keys(f.point);
  if (names.length)
    list.push(
      independent
        ? {
            state: 'used',
            message: ['本次按独立实变量取值 · ' + names.join(', '), 'Independent real inputs · ' + names.join(', ')],
          }
        : {
            state: 'pending',
            message: [
              '请确认这些量允许独立取值 · ' + names.join(', '),
              'Confirm independent variation · ' + names.join(', '),
            ],
          },
    );
  const sources: Span[] = [];
  for (const prior of earlier) {
    const at = prior.at;
    const role = marks.get(at.start)?.role;
    if (role === 'check' || role === 'function') continue;
    const name = definitionName(at);
    // An equation such as x+y=1 can constrain a later point just as x=1-y can.
    // Restrict this reading to a single equality with relevant variables.
    const shared =
      !name &&
      prior.point &&
      at.formula.split('=').length === 2 &&
      Object.keys(prior.point).some(x => names.includes(x));
    if (!role && (name ? names.includes(name) : shared)) {
      const explanation = name ? assignment : relation;
      if (prior.point && !prior.premises!.some(p => p.state === 'conflict')) hold(prior, explanation);
      if (prior.point && !prior.premises!.some(p => p.message === explanation))
        prior.premises!.push({ state: 'pending', message: explanation });
      sources.push(at);
      continue;
    }
    if (prior.status === 'unread' && /[<>≥≤≠]|\\(?:in|ne)/u.test(at.formula)) {
      const variables = at.formula.replace(/\\[a-z]+/giu, '');
      if (names.some(x => variables.includes(x))) sources.push(at);
    }
  }
  for (const use of f.uses) if (marks.get(use.start)?.role === 'given' && !sources.includes(use)) sources.push(use);
  const checks = checkPoint(f.point, sources);
  for (const check of checks) {
    if (check.source && marks.get(check.source.start)?.role === 'given')
      check.message = ['作者指定的条件。' + check.message[0], 'Author assumption. ' + check.message[1]];
    list.push(check);
  }
  if (list.some(p => p.state === 'conflict')) {
    hold(f, [
      '该取值与前提冲突，不能据此否定原式。',
      'This point conflicts with a premise and cannot refute the equation.',
    ]);
    const repeated = sources.find(s => s.formula === f.at.formula);
    if (repeated) {
      const label = 'L' + repeated.line;
      hold(f, [
        label + ' 已出现相同等式。当前代入与前提冲突。请确认前一句是已知条件，还是也要核对的步骤。',
        label +
          ' repeats this equality. The point conflicts with a premise. Is that earlier line a given or another step to check?',
      ]);
      return;
    }
    // Do not propose a fresh point if a prior formula may be an additional
    // restriction. The author can mark unrelated steps explicitly.
    const covered =
      earlier.every(p => sources.includes(p.at) || marks.get(p.at.start)?.role === 'check') &&
      f.uses.every(s => sources.includes(s));
    if (covered && !(mark?.role === 'check' && mark.range)) f.conditional = retryConflict(f, sources);
  } else if (checks.some(p => p.state === 'pending') || (f.denominator && list.some(p => p.state === 'pending')))
    hold(f, [
      '此处的代入还不能作为原式的反例。',
      'The proposed substitution is not yet a counterexample to the original equation.',
    ]);
}

// Review a manuscript in order. Keep the raw, independent-variable analysis
// available to callers explicitly comparing polynomials in isolation.
export function assess(analysis: Analysis, kind: Case, source: string, independent: boolean): Analysis {
  if (analysis.issue) return analysis;
  const findings = analysis.findings.map(f => ({ ...f }));
  if (kind === 'identity') {
    const marks = new Map(analysis.marks?.map(m => [m.at.start, m]));
    const earlier: Finding[] = [];
    let offset = 0;
    for (const f of findings) {
      if (startsScope(source.slice(offset, f.at.start).replace(/%[^\n\r]*/gu, ''))) earlier.length = 0;
      checkIdentity(f, earlier, marks, independent);
      earlier.push(f);
      offset = f.at.end;
    }
  } else referencePremises(kind, findings);
  return { ...analysis, findings };
}

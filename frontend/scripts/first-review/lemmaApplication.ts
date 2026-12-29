import { comparison, extendPoint, variables, type Comparison } from './affine';
import { check } from './assumptions';
import {
  comparisonChain,
  focusConclusion,
  focusHeading,
  focusRecord,
  actionLines,
  actionTitle,
  scopeNote,
  proofSections,
  type LemmaAction,
} from './lemmaConclusions';
import type { Translate } from './frame';
import { readLemma, type CitationContext } from './lemmaSource';
import type { Words } from './paperTex';
import { pathChange, pathLines, pathNote, pathRecord, pathTitle, proofPaths, type PathChoice } from './proofPaths';
import { linearClause, sourceLabel } from './selectedConditions';
import { proofLines, type Feedback } from './stepQuestion';
import { locationText, type Origin } from './texProof';

export type LemmaSelection = {
  excerpt: string;
  manual?: number;
  conclusion?: number;
  path?: PathChoice;
  assumptions: number[];
  mapping: Record<string, string>;
};
const applicationNames = {
  ready: ['所列条件满足，引理结论支持本行', 'The listed hypotheses hold and the lemma supports this line'],
  empty: ['所选本段条件互相矛盾', 'The selected local assumptions conflict'],
  sourceEmpty: ['引理自身的假设互相矛盾', 'The hypotheses of the lemma conflict'],
  sourceFalse: ['引理陈述有反例，请先核对原文', 'The statement has a counterexample. Check the source first'],
  conflict: ['本段条件和代入后的假设无法同时满足', 'Local and instantiated hypotheses are incompatible'],
  missing: ['引用还缺依据', 'A hypothesis still needs support'],
  mismatch: ['引理的结论不足以推出本行', 'The conclusion of the lemma alone does not imply this line'],
} satisfies Record<string, Words>;
const conditionNames = {
  met: ['已满足', 'Met'],
  missing: ['缺少依据', 'Needs support'],
  conflict: ['与本段冲突', 'Conflicts with local assumptions'],
  empty: ['本段前提无解', 'Inconsistent local assumptions'],
} satisfies Record<string, Words>;
export type ApplicationStatus = keyof typeof applicationNames;
export function applicationTitle(status: ApplicationStatus, t: Translate) {
  return t(...applicationNames[status]);
}
export function conditionTitle(status: keyof typeof conditionNames, t: Translate) {
  return t(...conditionNames[status]);
}
function evidence(given: Comparison[], goals: Comparison[], t: Translate) {
  const r = check(given, goals, variables([...given, ...goals]));
  if (r.verdict.status === 'valid' && r.kept.length === 1 && goals.length === 1) {
    const premise = r.kept[0]!,
      goal = goals[0]!;
    return { status: r.verdict.status, kept: r.kept, lines: comparisonChain(premise, goal, t) };
  }
  return { status: r.verdict.status, lines: proofLines(r, t).filter(Boolean), kept: r.kept };
}
export function checkLemma(context: CitationContext, input: LemmaSelection, t: Translate) {
  const lemma = readLemma(context, input.excerpt, input.manual);
  if (Array.isArray(lemma)) return t(...lemma);
  const index = input.conclusion;
  if (index !== undefined && (!Number.isInteger(index) || index < 0 || index >= lemma.results.length))
    return t('请重新选择引理结论。', 'Select a conclusion from this statement.');
  const { goal } = context;
  const target = linearClause(goal.text);
  if (!target) return t('请选择引用处的一条实数线性比较式。', 'Choose a real linear comparison at the citation.');
  const selected = [...context.parent, ...context.local].filter(c => input.assumptions.includes(c.at.start));
  if (selected.length !== input.assumptions.length)
    return t('所选依据与当前引用位置不符。请重新选择。', 'Select earlier assumptions again for this citation.');
  if (selected.length + lemma.premises.length > 8)
    return t('本段条件与引理假设合计至多八条。', 'Select up to eight local and lemma hypotheses in total.');
  const given: Comparison[] = [];
  for (const c of selected) {
    const term = linearClause(c.text);
    if (!term)
      return (
        locationText(c.at) +
        t(' 无法读为实数线性条件，请核对原式。', ' is not a supported linear condition. Check the formula.')
      );
    given.push(term);
  }
  const mapping = input.mapping;
  if (
    lemma.names.some(name => !Object.hasOwn(mapping, name) || !/^[a-z]$/u.test(mapping[name]!)) ||
    Object.keys(mapping).length !== lemma.names.length
  )
    return t('请为每个引理变量填写一个小写字母。', 'Enter one lowercase letter for each lemma variable.');
  // Work on normalized, parsed comparisons. Simultaneous replacement preserves swaps.
  const instantiate = (term: Comparison) => comparison(term.text.replace(/[a-z]/gu, name => mapping[name]!))!;
  const original = lemma.premises.map(p => p.term),
    results = lemma.results.map(c => c.term);
  const required = original.map(instantiate),
    conclusions = results.map(instantiate);
  if (variables([...given, target, ...required, ...conclusions]).length > 3)
    return t(
      '代入后本段至多使用三个实变量。请检查符号对应。',
      'Use up to three real variables after substitution. Check the mapping.',
    );
  const source = evidence(original, results, t);
  const local = evidence(given, [target], t);
  const path = input.path && proofPaths(selected, given, target, local.status === 'empty', input.path, t);
  if (typeof path === 'string') return path;
  // The target must follow from the cited conclusion alone. A different local
  // proof of the target cannot excuse a missing hypothesis or a wrong mapping.
  const focus =
    index === undefined
      ? undefined
      : focusConclusion(index, original, results[index]!, given, conclusions[index]!, target, t);
  const link = evidence(focus ? [conclusions[focus.index]!] : conclusions, [target], t);
  const conditions = required.map((term, i) => {
    const proof = evidence(given, [term], t);
    const status =
      proof.status === 'empty'
        ? 'empty'
        : proof.status === 'valid'
          ? 'met'
          : extendPoint([...given, term], {})
            ? 'missing'
            : 'conflict';
    const used = selected.filter((_, j) => proof.kept.includes(given[j]!));
    return { site: lemma.premises[i]!, term, status, used, lines: proof.lines } as const;
  });
  const joint = !!extendPoint([...given, ...required], {});
  const missing = conditions.some(c => c.status !== 'met');
  function verdict(): ApplicationStatus {
    if (local.status === 'empty') return 'empty';
    if (source.status === 'empty') return 'sourceEmpty';
    if (source.status === 'false') return 'sourceFalse';
    if (!joint) return 'conflict';
    if (missing) return 'missing';
    return link.status === 'valid' ? 'ready' : 'mismatch';
  }
  return {
    goal,
    ref: context.refs[0],
    lemma,
    focus,
    path,
    given,
    selected,
    mapping,
    source,
    local,
    link,
    conditions,
    conclusions,
    joint,
    status: verdict(),
  };
}
export type Application = Exclude<ReturnType<typeof checkLemma>, string>;
export function applicationHeading(r: Application, t: Translate) {
  if (r.focus && r.status === 'mismatch')
    return t('所选结论单独推不出本行', 'The selected conclusion alone does not imply this line');
  return applicationTitle(r.status, t);
}
export function mappingText(r: Application) {
  return r.lemma.names.map(name => name + ' → ' + r.mapping[name]).join(', ');
}
export function matchText(kind: Application['lemma']['match'], t: Translate) {
  if (kind === 'label') return t('标签匹配', 'Label match');
  if (kind === 'number') return t('编号匹配', 'Printed number match');
  return t('作者指定', 'Selected by author');
}
export function conditionLines(c: Application['conditions'][number], t: Translate) {
  const uses = c.used.length
    ? [
        (c.status === 'met' ? t('本段依据 · ', 'Local lines · ') : t('核对过的条件 · ', 'Checked assumptions · ')) +
          c.used.map(s => locationText(s.at)).join(', '),
      ]
    : [];
  return [...uses, ...c.lines];
}
export function applicationDetails(r: Application, t: Translate) {
  const status = (s: Application['local']['status']) =>
    s === 'valid'
      ? t('成立', 'Holds')
      : s === 'empty'
        ? t('前提无解', 'Inconsistent premises')
        : t('有反例', 'Counterexample');
  const conclusions = r.lemma.results.map(
    (s, i) => locationText(s.at) + ' · ' + s.term.text + '  ↦  ' + r.conclusions[i]!.text,
  );
  return [
    {
      title: r.focus
        ? t('所选结论单独能推出本行吗', 'Does the selected conclusion alone imply this line?')
        : t('引理结论能推出本行吗', 'Does the cited conclusion imply this line?'),
      result: status(r.link.status),
      lines: r.focus ? r.link.lines : [...conclusions, ...r.link.lines],
    },
    ...(r.focus || r.path
      ? []
      : [
          {
            title: t('仅凭所选本段条件', 'Local assumptions alone'),
            result: status(r.local.status),
            lines: r.local.lines,
          },
        ]),
    {
      title: t('引理原式的实数线性核对', 'Real linear check of the statement'),
      result: status(r.source.status),
      lines: r.focus
        ? r.source.lines.map(line => {
            const parts = line.split(/\s+⇒\s+/u);
            return parts.length === 2 && parts[0] === parts[1] ? parts[0]! : line;
          })
        : r.source.lines,
    },
  ];
}
export function lemmaReport(
  r: Application,
  previous: Application | undefined,
  t: Translate,
  action?: LemmaAction,
  previousAction?: LemmaAction,
) {
  const out = [
    '# ' + t('引理引用核对', 'Lemma application'),
    '',
    t(
      '按所选实数线性公式核对。请另行确认出处、版本和文字条件。',
      'Checked the selected real linear formulas. Confirm the source, edition and prose conditions separately.',
    ),
    '',
  ];
  function section(a: Application, title: string, plan?: LemmaAction) {
    const quote = (lines: string[]) =>
      out.push(...lines.map(line => '    ' + line.replace(/\r\n?|\n/gu, '\n    ')), '');
    out.push('## ' + title + ' · ' + applicationHeading(a, t), '');
    quote([sourceLabel(a.goal), ...(a.ref ? [locationText(a.ref.at) + ' · ' + a.ref.text] : [])]);
    out.push(
      (a.lemma.external ? t('粘贴的引理', 'Pasted statement') : t('原稿中的引理', 'Statement in draft')) +
        ' · ' +
        locationText(a.lemma.at) +
        ' · ' +
        matchText(a.lemma.match, t),
      '',
    );
    quote([a.lemma.quote]);
    if (a.lemma.names.length) out.push(mappingText(a), '');
    out.push(t('所选本段条件', 'Selected local assumptions'), '');
    quote(a.selected.length ? a.selected.map(sourceLabel) : ['∅']);
    if (a.path) {
      out.push('### ' + pathTitle(a.path, t), '', pathNote(t), '');
      quote(pathLines(a.path));
      const difference = a === r ? pathChange(r, previous, t) : undefined;
      if (difference) {
        out.push('### ' + difference.title, '');
        quote(difference.lines);
      }
    }
    if (a.focus) {
      out.push('### ' + focusHeading(a, t), '', scopeNote(t), '');
      for (const d of proofSections(a, t)) {
        out.push('### ' + d.title + ' · ' + d.result, '');
        quote(d.lines);
      }
    }
    if (a.focus || a.path) {
      out.push('### ' + t('作者打算如何处理本行', 'Author’s plan for this line') + ' · ' + actionTitle(plan, t), '');
      if (plan) quote(actionLines(a, plan, t));
      out.push('### ' + t('引用原引理的全部假设', 'All hypotheses for the citation'), '');
    }
    for (const c of a.conditions) {
      out.push('### ' + conditionTitle(c.status, t) + ' · ' + locationText(c.site.at), '');
      quote([c.site.term.text + '  ↦  ' + c.term.text, ...conditionLines(c, t)]);
    }
    for (const d of applicationDetails(a, t)) {
      out.push('### ' + d.title + ' · ' + d.result, '');
      quote(d.lines);
    }
  }
  section(r, t('本次核对', 'Current check'), action);
  if (previous) section(previous, t('上次核对', 'Previous check'), previousAction);
  return out.join('\n');
}
export function lemmaRecord(
  r: Application,
  previous?: Application,
  feedback?: Feedback,
  action?: LemmaAction,
  previousAction?: LemmaAction,
) {
  const pos = ({ line, column }: Origin) => ({ line, column });
  const snapshot = (a: Application, plan?: LemmaAction) => ({
    target: pos(a.goal.at),
    reference: a.ref ? pos(a.ref.at) : null,
    origin: a.lemma.external ? 'excerpt' : 'draft',
    statement: pos(a.lemma.at),
    match: a.lemma.match,
    selected: a.selected.map(c => pos(c.at)),
    parameters: a.lemma.names.length,
    conditions: a.conditions.map(c => ({ at: pos(c.site.at), status: c.status })),
    sourceCheck: a.source.status,
    joint: a.joint,
    link: a.link.status,
    local: a.local.status,
    status: a.status,
    ...(a.focus ? { conclusion: focusRecord(a.focus, plan) } : {}),
    ...(a.path ? { path: pathRecord(a.path), action: plan ?? null } : {}),
  });
  return {
    version:
      r.path || previous?.path
        ? 'theoremos.lemma.3'
        : r.focus || previous?.focus
          ? 'theoremos.lemma.2'
          : 'theoremos.lemma.1',
    current: snapshot(r, action),
    previous: previous ? snapshot(previous, previousAction) : null,
    mappingChanged: previous ? mappingText(previous) !== mappingText(r) : null,
    feedback: feedback ?? null,
  };
}

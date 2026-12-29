import { comparison, normalizedComparison, decide, variables, type Comparison } from './affine';
import { check, premiseStatus } from './assumptions';
import type { Translate } from './frame';
import type { Application } from './lemmaApplication';
import type { Words } from './paperTex';
import { proofLines } from './stepQuestion';
import { locationText, type Origin } from './texProof';

// The combined limit of eight hypotheses bounds this search to 256 subsets.
// Indices distinguish equal expressions and clauses sharing a source location.
export function* subsets(count: number, size: number, start = 0): Generator<number[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = start; i <= count - size; i++) {
    for (const rest of subsets(count, size - 1, i + 1)) yield [i, ...rest];
  }
}
// Show the intermediate bound before division by a positive constant.
// Restrict the shortcut to a single parenthesized numerator and a zero RHS.
export function directLines(proof: ReturnType<typeof check>, goal: Comparison, t: Translate) {
  if (proof.verdict.status !== 'valid') return proofLines(proof, t).filter(Boolean);
  if (!proof.kept.length) return [normalizedComparison(goal) + '  ⇒  ' + goal.text];
  const input = proof.kept[0];
  if (proof.kept.length === 1 && input) {
    const fraction = /^\(([^()]+)\)\s*\/\s*([1-9]\d*)\s*(?:[≤≥<>=]|>=|<=)\s*0$/u.exec(goal.text);
    if (fraction) {
      const numerator = comparison(fraction[1] + ' ' + goal.operator + ' 0');
      if (numerator && decide([input], [numerator]).status === 'valid') {
        return [
          input.text + '  ⇒  ' + numerator.text,
          t('两边除以正数 ', 'Divide both sides by ') + fraction[2] + '  ⇒  ' + goal.text,
        ];
      }
    }
    return comparisonChain(input, goal, t);
  }
  return proofLines(proof, t).filter(Boolean);
}
export function comparisonChain(input: Comparison, goal: Comparison, t: Translate) {
  const chain = [input.text, normalizedComparison(input), normalizedComparison(goal), goal.text];
  const compact = (s: string) => s.replace(/\s/gu, '');
  if (compact(input.text) === compact(goal.text)) return [t('两式相同。', 'The expressions match.')];
  return [chain.filter((s, i) => !i || compact(s) !== compact(chain[i - 1]!)).join('  ⇒  ')];
}
export function shortestProof(given: Comparison[], goal: Comparison, t: Translate) {
  const names = variables([...given, goal]);
  const full = decide(given, [goal], names);
  const groups: number[][] = [];
  const terms = (group: number[]) => group.map(i => given[i]!);
  // Reject inconsistent input before dropping anything. A subset of a
  // consistent list remains consistent, including the empty list.
  if (full.status === 'valid') {
    for (let size = 0; size <= given.length && !groups.length; size++) {
      for (const group of subsets(given.length, size)) {
        if (decide(terms(group), [goal], names).status === 'valid') groups.push(group);
      }
    }
  }
  const first = groups[0];
  const proof = check(first ? terms(first) : given, [goal], names);
  return { status: full.status, goal, groups, lines: directLines(proof, goal, t) };
}
type Proof = ReturnType<typeof shortestProof>;
export function focusConclusion(
  index: number,
  original: Comparison[],
  result: Comparison,
  given: Comparison[],
  mapped: Comparison,
  target: Comparison,
  t: Translate,
) {
  const source = shortestProof(original, result, t);
  const local = shortestProof(given, mapped, t);
  const same = mapped.text.replace(/\s/gu, '') === target.text.replace(/\s/gu, '');
  return { index, source, local, line: same ? local : shortestProof(given, target, t) };
}
function groupLines(proof: Proof, sites: { at: Origin }[], terms: Comparison[], t: Translate) {
  return proof.groups.map((group, i) => {
    if (!group.length) return t('无需前提', 'No premises needed');
    const label = proof.groups.length > 1 ? t('方案 ', 'Option ') + (i + 1) + ' · ' : '';
    return label + group.map(j => locationText(sites[j]!.at) + ' ' + terms[j]!.text).join('  ∧  ');
  });
}
export function proofSections(r: Application, t: Translate) {
  const f = r.focus;
  if (!f) return [];
  function section(title: string, proof: Proof, sites: { at: Origin }[], terms: Comparison[]) {
    const groups = groupLines(proof, sites, terms, t);
    return {
      title,
      result: premiseStatus(proof.status, t),
      lines: [...groups, ...(groups.length > 1 ? [t('方案 1 的推导', 'Derivation for option 1')] : []), ...proof.lines],
    };
  }
  const premiseTerms = r.lemma.premises.map(p => p.term);
  const localTitle =
    f.line === f.local
      ? t('本段直证所选结论和本行', 'Direct proof of the selected conclusion and this line')
      : t('本段直证所选结论', 'Selected conclusion from local assumptions');
  const sections = r.path && f.line === f.local ? [] : [section(localTitle, f.local, r.selected, r.given)];
  if (!r.path && f.line !== f.local)
    sections.push(section(t('本段直证本行', 'This line from local assumptions'), f.line, r.selected, r.given));
  sections.push(
    section(
      t('用原引理的假设直证所选结论', 'Selected result from the original hypotheses'),
      f.source,
      r.lemma.premises,
      premiseTerms,
    ),
  );
  return sections;
}
export function focusHeading(r: Application, t: Translate) {
  if (!r.focus) return '';
  const i = r.focus.index,
    site = r.lemma.results[i]!;
  return (
    t('所选结论 ', 'Selected conclusion ') +
    (i + 1) +
    ' · ' +
    locationText(site.at) +
    ' · ' +
    site.term.text +
    ' ↦ ' +
    r.conclusions[i]!.text
  );
}
export function scopeNote(t: Translate) {
  return t(
    '直证只在给定条件中比较，列出条数最少的每种充分组合。引用原引理仍须满足全部假设。',
    'Direct proofs list every smallest sufficient subset of the indicated conditions. Citing the lemma requires all its hypotheses.',
  );
}
const actions = {
  keep: ['保留原引用', 'Keep citation'],
  supply: ['补充依据', 'Supply support'],
  derive: ['改写为直接推导', 'Use a direct derivation'],
} satisfies Record<string, Words>;
export type LemmaAction = keyof typeof actions;
export function actionTitle(action: LemmaAction | undefined, t: Translate) {
  return action ? t(...actions[action]) : t('暂未决定', 'Undecided');
}
export function actionLines(r: Application, action: LemmaAction | undefined, t: Translate) {
  const f = r.focus;
  if ((!f && !r.path) || !action) return [];
  if (action === 'derive') {
    if ((r.path?.status ?? f?.line.status) !== 'valid')
      return [t('请先核实本段条件能否推出本行。', 'First check that the local assumptions imply this line.')];
    const title = t('本行改写参考 · ', 'Draft derivation · ') + locationText(r.goal.at);
    if (r.path) return [title, ...r.path.derivation];
    const used = groupLines(f!.line, r.selected, r.given, t)[0]!;
    return [title, used, ...f!.line.lines];
  }
  const gaps = r.conditions.filter(c => c.status !== 'met');
  const notes = gaps.map(c => locationText(c.site.at) + ' · ' + c.term.text);
  if (r.source.status !== 'valid')
    notes.push(t('核实整条引理的原文和假设。', 'Review the full statement and its hypotheses.'));
  if (r.link.status !== 'valid')
    notes.push(t('核实所选结论能否单独推出本行。', 'Check whether this conclusion alone implies the line.'));
  if (!r.joint) notes.push(t('核对各条件能否同时满足。', 'Check joint consistency.'));
  if (!notes.length)
    return [
      r.path
        ? t(
            '引用的线性条件已经满足。请核实原出处和版本。',
            'The citation checks passed. Confirm the source and edition.',
          )
        : t('各项线性核对通过。请核实原出处和版本。', 'Linear checks passed. Confirm the source and edition.'),
    ];
  return [
    action === 'supply'
      ? t(
          '请从前文勾选已有依据后重新核对，或在原稿补证以下各项。',
          'Select existing support above and recheck, or justify these items in the draft.',
        )
      : t('保留引用仍有待核实的项目。', 'Keeping the citation leaves these items open.'),
    ...notes,
  ];
}
export function focusRecord(f: NonNullable<Application['focus']>, action?: LemmaAction) {
  const summary = (proof: Proof) => ({ status: proof.status, groups: proof.groups.map(g => g.map(i => i + 1)) });
  return {
    ordinal: f.index + 1,
    source: summary(f.source),
    local: summary(f.local),
    line: summary(f.line),
    action: action ?? null,
  };
}

import { comparison, evaluate, type Comparison } from './affine';
import type { Translate } from './frame';
import type { Words } from './paperTex';
import type { Clause, Pair, PairResult } from './stepPair';
import { locationText, singleComparison } from './texProof';

export const conditionsSample = '$x+y \\le 5$\n$y \\ge z$\n$z \\ge 2$\n$x \\le 3$';

// Keep the exact quote on the Clause. Only its mathematical reading goes
// through the proof reader's fraction and alignment handling.
export function linearClause(text: string) {
  const normalized = singleComparison(text);
  return (normalized && comparison(normalized)) || comparison(text);
}
export function conditionChoices(choices: Clause[], pair: Pair) {
  const { premise, conclusion } = pair;
  if (premise.scope !== conclusion.scope || premise.at.start === conclusion.at.start) return [];
  return choices.filter(
    c => c.scope === premise.scope && c.at.start !== premise.at.start && c.at.start !== conclusion.at.start,
  );
}
export function readSelected(pair: Pair, t: Translate): Comparison[] | string {
  const rows: Comparison[] = [];
  const seen = new Set([pair.premise.at.start, pair.conclusion.at.start]);
  for (const c of pair.selected ?? []) {
    if (c.scope !== pair.premise.scope || seen.has(c.at.start))
      return t(
        '请在同一段另选条件，每个位置只能用一次。',
        'Use each position once and keep all conditions in the same passage.',
      );
    const term = linearClause(c.text);
    if (!term)
      return (
        locationText(c.at) + t(' 需要人工核对，请选择线性条件。', ' needs manual review. Choose a linear condition.')
      );
    seen.add(c.at.start);
    rows.push(term);
  }
  return rows;
}
export const omissionScope: Words = [
  '每次只撤去一条勾选的条件，其余条件和手写条件都保留。若多条条件各自可撤，同时撤去时请重新核对。',
  'Each trial removes one checked condition and keeps all others, including typed conditions. Recheck before dropping several together.',
];
export function sourceLabel(c: Clause) {
  return locationText(c.at) + ' · ' + c.text;
}
export function conditionOrigin(c: Clause, reading: string, t: Translate) {
  return sourceLabel(c) + (c.text === reading ? '' : t('  读作 ', '  read as ') + reading);
}
const statusNames: Record<PairResult['base']['forward']['status'], Words> = {
  valid: ['成立', 'Holds'],
  false: ['有反例', 'Counterexample'],
  empty: ['前提无解', 'Infeasible premise'],
};
export function omissionDetails(review: PairResult, t: Translate) {
  const full = review.revised;
  if (!full || !review.omissions) return [];
  return review.omissions.map(({ clause, term, after }) => {
    const tests = (['forward', 'converse'] as const).map(key => {
      const before = full[key].status,
        result = after[key];
      const name = key === 'forward' ? t('正推', 'Forward') : t('反推', 'Converse');
      const changed = before !== result.status;
      const title = name + ' · ' + t(...statusNames[before]) + ' → ' + t(...statusNames[result.status]);
      const lines = [...result.lines];
      if (changed && result.point) {
        const v = evaluate(term, result.point);
        if (!v || v.ok) throw Error('Expected the removed condition to fail at the new witness');
        lines.push(
          t('撤去的条件 · ', 'Removed condition · ') + term.text + '  →  ' + v.values + t('  不成立', '  fails'),
        );
      }
      if (before === 'empty' && changed)
        lines.unshift(t('撤去后，这个方向的前提有解。', 'The premise becomes feasible after removal.'));
      return { title, changed, lines };
    });
    return { clause, title: t('只撤去 ', 'Remove only ') + sourceLabel(clause), tests };
  });
}

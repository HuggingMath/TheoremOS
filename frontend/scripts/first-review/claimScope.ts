import { comparison, evaluate } from './affine';
import type { Translate } from './frame';
import { parseConditions } from './paperChallenge';
import type { Way } from './pairObjection';
import { conditionOrigin, readSelected, sourceLabel } from './selectedConditions';
import { checkImplication, pairScope, type Clause, type Pair, type PairResult } from './stepPair';
import type { Feedback } from './stepQuestion';
import { locationText } from './texProof';

export const scopeSample =
  '\\begin{lemma}\nIf $x+y=6$ and $x-y=2$, then $x=4$.\n\\end{lemma}\n\\begin{proof}\nClearly, the claim follows.\n\\end{proof}';
export type Scope = Way | 'both';
export type Scopes = { target: Scope; source: Partial<Record<number, Scope>>; typed: Scope };
export const sharedScopes: Scopes = { target: 'both', source: {}, typed: 'both' };
export function scopeOf(scopes: Scopes, row: Clause) {
  return scopes.source[row.at.start] ?? 'both';
}
export function hasScope(pair: Pair, scopes: Scopes) {
  return (
    scopes.target !== 'both' ||
    !!pair.selected?.some(c => scopeOf(scopes, c) !== 'both') ||
    (!!pair.extra.trim() && scopes.typed !== 'both')
  );
}
export function scopeLabel(value: Scope, t: Translate) {
  return value === 'both'
    ? t('两个方向', 'Both directions')
    : value === 'forward'
      ? t('仅正推', 'Forward only')
      : t('仅反推', 'Converse only');
}
export function targetLabel(value: Scope, t: Translate) {
  return value === 'both'
    ? t('分别核对正推和反推', 'Check both directions separately')
    : value === 'forward'
      ? t('只核对正推 · 前提 ⇒ 结论', 'Forward only · premise ⇒ conclusion')
      : t('只核对反推 · 结论 ⇒ 前提', 'Converse only · conclusion ⇒ premise');
}
type Verdict = PairResult['base'][Way] | { status: 'manual'; lines: string[]; point?: undefined };
function check(pair: Pair, way: Way, t: Translate): Verdict {
  const answer = checkImplication(pair, way, t);
  return typeof answer === 'string' ? { status: 'manual', lines: [answer] } : answer.result;
}
export function verdictLabel(value: Verdict['status'], t: Translate) {
  return {
    valid: t('成立', 'Holds'),
    false: t('有反例', 'Counterexample'),
    empty: t('前提无解，无法检验', 'Infeasible premise'),
    manual: t('需要人工核对', 'Manual review needed'),
  }[value];
}
export function reviewScope(pair: Pair, scopes: Scopes, t: Translate) {
  const selected = pair.selected ?? [];
  const terms = readSelected(pair, t);
  if (typeof terms === 'string') return terms;
  const typed = pair.extra.trim() ? parseConditions(pair.extra) : [];
  if (!typed || typed.length + selected.length > 6)
    return t(
      '勾选和手写的条件合计最多六条。手写时每行填一条不同的线性比较式。',
      'Use at most six checked and typed conditions in total. Type one distinct linear comparison per line.',
    );
  const rows = [
    ...terms.map((term, i) => {
      const clause = selected[i]!;
      const scope = scopeOf(scopes, clause);
      return { term, scope, origin: scopeLabel(scope, t) + ' · ' + conditionOrigin(clause, term.text, t) };
    }),
    ...typed.map(text => ({
      term: comparison(text)!,
      scope: scopes.typed,
      origin: scopeLabel(scopes.typed, t) + t(' · 手写 · ', ' · Typed · ') + text,
    })),
  ];
  const ways: Way[] = scopes.target === 'both' ? ['forward', 'converse'] : [scopes.target];
  const checks = ways.map(way => {
    const applies = (scope: Scope) => scope === 'both' || scope === way;
    // Filter before parsing the implication: an out-of-scope variable must not
    // enter the witness or use up one of the three variable slots.
    const active = selected.filter(c => applies(scopeOf(scopes, c)));
    const input = { ...pair, selected: active, extra: applies(scopes.typed) ? pair.extra : '' };
    const result = check(input, way, t);
    const used = rows.filter(row => applies(row.scope)).map(row => row.origin);
    const omitted = rows
      .filter(row => !applies(row.scope))
      .map(({ term, origin }) => {
        if (!result.point) return origin;
        const v = evaluate(term, result.point);
        if (!v) return origin + t('  ·  反例未给出全部变量', '  ·  witness omits a variable');
        return origin + '  →  ' + v.values + (v.ok ? t('  成立', '  holds') : t('  不成立', '  fails'));
      });
    const shared = omitted.length ? check(pair, way, t) : undefined;
    const removals = active.map(row => ({
      row,
      after: check({ ...input, selected: active.filter(c => c !== row) }, way, t),
    }));
    const from = way === 'forward' ? pair.premise : pair.conclusion;
    const to = way === 'forward' ? pair.conclusion : pair.premise;
    const name = way === 'forward' ? t('正推', 'Forward') : t('反推', 'Converse');
    const arrow = locationText(from.at) + ' ⇒ ' + locationText(to.at);
    const title = name + ' · ' + arrow + ' · ' + verdictLabel(result.status, t);
    return { way, input, title, used, omitted, result, shared, removals };
  });
  const separate = ways.length === 2 && checks.some(c => c.omitted.length);
  const note = separate
    ? t(
        '两个方向采用的条件不同。请分别判断这两条推理，写成等价关系还需核对共同前提。',
        'The directions use different assumptions. Check a common set of assumptions before claiming equivalence.',
      )
    : undefined;
  return { pair, scopes, typed: typed.length, checks, note };
}
export type ScopeReview = Exclude<ReturnType<typeof reviewScope>, string>;
export function scopeReport(review: ScopeReview, t: Translate) {
  const { pair, scopes, checks, note } = review;
  const out = ['# ' + targetLabel(scopes.target, t), '', t(...pairScope), ''];
  function block(lines: string[]) {
    out.push(...lines.map(line => '    ' + line.replaceAll('\n', '\n    ')), '');
  }
  block([
    t('前提 · ', 'Premise · ') + sourceLabel(pair.premise),
    t('结论 · ', 'Conclusion · ') + sourceLabel(pair.conclusion),
  ]);
  if (note) out.push(note, '');
  for (const c of checks) {
    out.push('## ' + c.title, '', t('本方向采用的补充条件', 'Additional assumptions used'), '');
    block(c.used.length ? c.used : [t('无', 'None')]);
    block(c.result.lines);
    if (c.shared) {
      out.push(t('本方向未采用的条件', 'Assumptions outside this direction'), '');
      block(c.omitted);
      out.push(
        '### ' + t('对照 · 若全部共用', 'Comparison · if all were shared') + ' · ' + verdictLabel(c.shared.status, t),
        '',
      );
      block(c.shared.lines);
    }
    for (const { row, after } of c.removals) {
      out.push(
        '### ' + t('只撤去 ', 'Remove only ') + locationText(row.at) + ' · ' + verdictLabel(after.status, t),
        '',
      );
      block(after.lines);
    }
  }
  return out.join('\n');
}
export function scopeRecord(review: ScopeReview, feedback?: Feedback) {
  const { pair, scopes, typed, checks } = review;
  const site = ({ at }: Clause) => ({ line: at.line, column: at.column });
  return {
    version: 'theoremos.scope.1',
    source: pair.example ? 'example' : 'draft',
    premise: site(pair.premise),
    conclusion: site(pair.conclusion),
    target: scopes.target,
    conditions: (pair.selected ?? []).map(c => ({ at: site(c), scope: scopeOf(scopes, c) })),
    typed,
    typedScope: typed ? scopes.typed : null,
    checks: checks.map(c => ({
      way: c.way,
      status: c.result.status,
      ifShared: c.shared?.status ?? null,
      removed: c.removals.map(({ row, after }) => ({ at: site(row), status: after.status })),
    })),
    feedback: feedback ?? null,
  };
}

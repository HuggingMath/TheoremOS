import { decide, evaluate, pointText, variables, type Comparison } from './affine';
import { check, premiseStatus } from './assumptions';
import type { Translate } from './frame';
import type { Application } from './lemmaApplication';
import { directLines, shortestProof } from './lemmaConclusions';
import type { Clause } from './stepPair';
import { locationText } from './texProof';

// UI selections use source offsets. Reports use one-based ordinals in the
// checked list, which may change when an earlier assumption is deselected.
export type PathChoice = { prefer?: number[]; avoid?: number[]; use?: number[] };
export type PathPreference = 'prefer' | 'avoid' | 'normal';
export function setPreference(input: PathChoice, at: number, mode: PathPreference): PathChoice {
  const update = (key: 'prefer' | 'avoid') => {
    const rest = (input[key] ?? []).filter(x => x !== at);
    if (mode === key) rest.push(at);
    return rest;
  };
  return { prefer: update('prefer'), avoid: update('avoid') };
}
const same = (a: number[], b: number[]) => a.length === b.length && a.every((n, i) => n === b[i]);

// Compare conjunctions as standalone assumptions. Adding shared background
// from the draft would make every pair of available paths look equivalent.
function failedImplication(from: Comparison[], to: Comparison[], t: Translate) {
  const names = variables([...from, ...to]);
  for (const term of to) {
    const v = decide(from, [term], names);
    if (v.status === 'empty') throw Error('Conflicting path assumptions');
    if (v.status === 'false') {
      const failed = evaluate(term, v.point)!;
      return pointText(v.point) + t('，违反 ', ' violates ') + term.text + ' (' + failed.values + ')';
    }
  }
}
function compare(candidate: Comparison[], reference: Comparison[], a: string, b: string, t: Translate) {
  const forward = failedImplication(candidate, reference, t);
  const reverse = failedImplication(reference, candidate, t);
  const lines = [
    forward ? a + ' ⇏ ' + b + ' · ' + forward : a + ' ⇒ ' + b,
    reverse ? b + ' ⇏ ' + a + ' · ' + reverse : b + ' ⇒ ' + a,
  ];
  if (forward && reverse)
    return {
      relation: 'incomparable',
      title: a + t(' 与 ', ' and ') + b + t('的条件互不蕴含', ' have incomparable assumptions'),
      lines,
    };
  if (forward) return { relation: 'weaker', title: a + t('的条件弱于', ' has weaker assumptions than ') + b, lines };
  if (reverse)
    return { relation: 'stronger', title: a + t('的条件强于', ' has stronger assumptions than ') + b, lines };
  return {
    relation: 'equivalent',
    title: a + t(' 与 ', ' and ') + b + t('的条件等价', ' have equivalent assumptions'),
    lines,
  };
}
export function proofPaths(
  selected: Clause[],
  given: Comparison[],
  goal: Comparison,
  conflict: boolean,
  input: PathChoice,
  t: Translate,
) {
  const starts = selected.map(s => s.at.start);
  const marked = [...(input.prefer ?? []), ...(input.avoid ?? [])];
  if (marked.length !== new Set(marked).size || marked.some(at => !starts.includes(at)))
    return t('请重新指定已勾选条件的偏好。', 'Set preferences for the checked assumptions again.');
  const indices = given.map((_, i) => i);
  const prefer = indices.filter(i => input.prefer?.includes(starts[i]!));
  const avoid = indices.filter(i => input.avoid?.includes(starts[i]!));
  // Exclusion affects the direct proof only. Always show a conflict in the
  // original local data before offering to prove anything from a subset.
  const allowed = conflict ? indices : indices.filter(i => !avoid.includes(i));
  const terms = (ids: number[]) => ids.map(i => given[i]!);
  const proof = shortestProof(terms(allowed), goal, t);
  const groups = proof.groups.map(g => g.map(i => allowed[i]!));
  const offsets = (group: number[]) => group.map(i => starts[i]!);
  const scores = groups.map(g => g.filter(i => prefer.includes(i)).length);
  const use = input.use;
  const index = use ? groups.findIndex(g => same(offsets(g), use)) : scores.indexOf(Math.max(...scores));
  if (use && index < 0) return t('所选方案已不适用。请重新选择。', 'Choose a current path after changing assumptions.');
  const chosen = groups[index];
  const active = terms(chosen ?? []);
  const labels = (ids: number[]) =>
    ids.map(i => locationText(selected[i]!.at) + ' ' + given[i]!.text).join('  ∧  ') ||
    t('无需前提', 'No premises needed');
  const name = (i: number) => t('方案 ', 'Option ') + (i + 1);
  const options = groups.map((group, i) => ({
    group,
    offsets: offsets(group),
    label: name(i) + ' · ' + labels(group),
    comparison: i === index ? undefined : compare(terms(group), active, name(i), name(index), t),
  }));
  const lines =
    chosen && index !== 0 ? directLines(check(active, [goal], variables([...active, goal])), goal, t) : proof.lines;
  const derivation = chosen ? [options[index]!.label, ...lines] : lines;
  const summary = [t('本行目标 · ', 'Target · ') + goal.text];
  if (prefer.length) summary.push(t('优先使用 · ', 'Prefer · ') + labels(prefer));
  if (avoid.length) summary.push(t('直证避开 · ', 'Avoid in the direct proof · ') + labels(avoid));
  if (chosen) {
    summary.push((use ? t('作者指定 · ', 'Chosen by author · ') : t('自动选用 · ', 'Automatic · ')) + name(index));
    const missed = prefer.filter(i => !chosen.includes(i));
    if (missed.length) summary.push(t('本方案未用的优先条件 · ', 'Preferred but unused · ') + labels(missed));
  } else if (conflict)
    summary.push(t('勾选的条件互相矛盾，请先检查原稿。', 'Resolve the conflict in the checked assumptions first.'));
  else summary.push(t('允许使用的条件推不出本行。', 'The allowed assumptions do not imply this line.'));
  return {
    prefer,
    avoid,
    options,
    index,
    manual: use !== undefined,
    active,
    goal,
    status: proof.status,
    summary,
    derivation,
  };
}
export type PathResult = Exclude<ReturnType<typeof proofPaths>, string>;
export function pathTitle(path: PathResult, t: Translate) {
  return t('本行的证明路径', 'Proof paths for this line') + ' · ' + premiseStatus(path.status, t);
}
export function pathNote(t: Translate) {
  return t(
    '「避开」只限制本行直证。先找条件条数最少的组合，再选含「优先」条件最多的一组。条件强弱按能否互相推出判断。',
    'Avoid applies only to the direct proof. Among the smallest groups, prefer the most marked assumptions. Strength compares logical implications between groups.',
  );
}
export function pathChange(r: Application, previous: Application | undefined, t: Translate) {
  const a = r.path,
    b = previous?.path;
  if (
    !a ||
    !b ||
    !previous ||
    a.status !== 'valid' ||
    b.status !== 'valid' ||
    a.goal.text !== b.goal.text ||
    r.goal.at.start !== previous.goal.at.start
  )
    return;
  const current = a.options[a.index]!,
    old = b.options[b.index]!;
  if (same(current.offsets, old.offsets)) return;
  if (variables([...a.active, ...b.active]).length > 3)
    return {
      title: t(
        '两次路径合计超过三个变量，请人工比较。',
        'The paths have more than three variables together. Compare them manually.',
      ),
      lines: [current.label, old.label],
    };
  const c = compare(a.active, b.active, t('本次', 'Current path'), t('上次', 'Previous path'), t);
  return {
    title: c.title,
    lines: [t('本次 · ', 'Current · ') + current.label, t('上次 · ', 'Previous · ') + old.label, ...c.lines],
  };
}
export function pathLines(path: PathResult) {
  const options = path.options.flatMap(o => (o.comparison ? [o.label, o.comparison.title, ...o.comparison.lines] : []));
  return [...path.summary, ...path.derivation, ...options];
}
export function pathRecord(path: PathResult) {
  const ordinals = (g: number[]) => g.map(n => n + 1);
  return {
    prefer: ordinals(path.prefer),
    avoid: ordinals(path.avoid),
    status: path.status,
    groups: path.options.map(o => ordinals(o.group)),
    chosen: path.index < 0 ? null : path.index + 1,
    manual: path.manual,
    relations: path.options.map(o => o.comparison?.relation ?? 'current'),
  };
}

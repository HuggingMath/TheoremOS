import { decide, evaluate } from './affine';
import { affected, factLines, type Judgment } from './argument';
import { goalAtWitness, label } from './argumentEvidence';
import { check, premiseStatus } from './assumptions';
import type { Translate } from './frame';
import { gapExample } from './gapExamples';
import { shortestProof, subsets } from './lemmaConclusions';
import { proofLines, type Feedback } from './stepQuestion';
import { editProposal } from './texAuthor';
import { detail } from './texEvidence';
import { locationText, proposeTex, siteOf, type Origin, type Proposal, type Reading } from './texProof';

export const repairSample = gapExample
  .slice(gapExample.indexOf('\\begin{lemma}[A missing citation]'), gapExample.indexOf('\\begin{lemma}[Endpoint]'))
  .trim();
export const writtenSteps = (r: Reading) => r.audit.draft.inferences.filter(step => !step.final);
type Link = { line: number; from: number[] };
type Trace = { status: 'conflict' | 'pending' | 'unused' | 'complete'; links: Link[] };

// At most eight earlier lines. A support must stop working if any of its
// members is removed, even when a shorter disjoint support also exists.
function supports(r: Reading, row: Judgment) {
  const draft = r.audit.draft;
  const facts = factLines(draft).filter(f => row.step.refs.includes(f.line));
  const groups: number[][] = [];
  for (let size = 0; size <= facts.length; size++) {
    for (const indices of subsets(facts.length, size)) {
      const used = indices.map(i => facts[i]!);
      const ids = used.map(f => f.line);
      if (groups.some(g => g.every(id => ids.includes(id)))) continue;
      if (
        decide(
          used.map(f => f.claim),
          row.step.goals,
          draft.names,
        ).status === 'valid'
      )
        groups.push(ids);
    }
  }
  return groups;
}

// Start at the closing implication. A shared inference must have one
// justification, even when several later steps depend on it.
export function trace(r: Reading, required: number[]): Trace {
  const { theorem, first, rows } = r.audit;
  if (theorem.verdict.status === 'empty') return { status: 'conflict', links: [] };
  if (first) return { status: 'pending', links: [] };
  const choices = new Map<number, number[][]>();
  function visit(i: number, needed: Set<number>): Link[] | undefined {
    if (i < 0) return [];
    const row = rows[i]!,
      line = row.step.line;
    if (!needed.has(line)) return required.includes(line) ? undefined : visit(i - 1, needed);
    const options = choices.get(line) ?? supports(r, row);
    choices.set(line, options);
    for (const from of options) {
      const prior = visit(i - 1, new Set([...needed, ...from]));
      if (prior) return [...prior, { line, from }];
    }
  }
  const links = visit(rows.length - 1, new Set([rows.at(-1)!.step.line]));
  return links ? { status: 'complete', links } : { status: 'unused', links: [] };
}
function intact(r: Reading, p: Proposal, row: Judgment) {
  const n = p.next;
  return (
    n.block.end === r.block.end + p.change.after.length - p.change.before.length &&
    r.targets.length === n.targets.length &&
    r.targets.every((at, i) => at.text === n.targets[i]!.text) &&
    r.sites.every((at, i) => {
      const updated = n.sites[i]!;
      const operatorEdit = row.status === 'refuted' && row.step.line === i + 1;
      return (
        at.label === updated.label &&
        (operatorEdit || at.text === updated.text) &&
        at.refs.every(ref => updated.refs.some(after => after.key === ref.key))
      );
    })
  );
}
function oneEdit(r: Reading, row: Judgment) {
  const p = proposeTex(r, row);
  if (!p || !intact(r, p, row)) return;
  // Appending a bare comma to an English list already ending in “and A”
  // leaves a dangling item. Keep all original words and label order.
  if (row.status === 'gap' && /\band\s+\\(?:eqref|ref)\s*\{[^{}]+\}$/u.test(r.source.slice(0, p.change.start))) {
    const after = p.change.after.replace(/^, /u, ' together with ');
    const next = editProposal(r, row, p, after);
    if (next) return { ...p, change: { ...p.change, after }, next };
  }
  return p;
}
// If the default missing premise has no label or bypasses an author's
// checkpoint, try other nonredundant additions at this same citation site.
function* localChanges(r: Reading, row: Judgment) {
  const first = oneEdit(r, row);
  if (first) yield first;
  if (row.status !== 'gap' || !siteOf(r, row.step.line).refs.length) return;
  const facts = factLines(r.audit.draft).filter(f => f.line < row.step.line);
  const cited = facts.filter(f => row.step.refs.includes(f.line));
  const rest = facts.filter(f => !cited.includes(f) && siteOf(r, f.line).label);
  const found: number[][] = [];
  for (let size = 1; size <= rest.length; size++) {
    for (const indices of subsets(rest.length, size)) {
      if (found.some(g => g.every(i => indices.includes(i)))) continue;
      const added = indices.map(i => rest[i]!);
      if (
        decide(
          [...cited, ...added].map(f => f.claim),
          row.step.goals,
          r.audit.draft.names,
        ).status !== 'valid'
      )
        continue;
      found.push(indices);
      const missing = added.map(f => f.line);
      if (missing.join() === row.missing.join()) continue;
      const p = oneEdit(r, { ...row, missing });
      if (p) yield p;
    }
  }
}
export function reviewChain(r: Reading, selection: number[]) {
  const required = writtenSteps(r)
    .map(s => s.line)
    .filter(n => selection.includes(n));
  if (required.length !== selection.length) throw new Error('Invalid checkpoint');
  const original = trace(r, required),
    first = r.audit.first;
  const locked = !!first && first.status === 'refuted' && required.includes(first.step.line);
  let patch: { proposal: Proposal; trace: Trace } | undefined;
  if (first && !locked) {
    for (const proposal of localChanges(r, first)) {
      const next = trace(proposal.next, required);
      if (!patch || next.status === 'complete') patch = { proposal, trace: next };
      if (next.status !== 'unused') break;
    }
  }
  return { r, required, original, locked, patch };
}
export type ChainReview = ReturnType<typeof reviewChain>;
export function revisedSource(v: ChainReview) {
  if (v.patch?.trace.status === 'complete') return v.patch.proposal.next.source;
}
function atLine(r: Reading, id: number) {
  return id === r.audit.draft.inferences.at(-1)!.line ? r.targets[0]! : siteOf(r, id);
}
function pos(at: Origin) {
  return { line: at.line, column: at.column };
}
export function chainFeedback(v: ChainReview, example: boolean, feedback: Feedback | null) {
  const { r, original, patch, required, locked } = v;
  function state(reading: Reading, path: Trace) {
    const { first, rows } = reading.audit;
    return {
      status: path.status,
      first: first ? pos(atLine(reading, first.step.line)) : null,
      rows: rows.map(row => row.status),
      links: path.links,
    };
  }
  return {
    version: 'theoremos.chain.1',
    example,
    passage: r.which + 1,
    targets: r.targets.map(pos),
    required: required.map(n => pos(siteOf(r, n))),
    goal: r.audit.theorem.verdict.status,
    original: state(r, original),
    edit: locked ? 'locked' : patch ? (patch.proposal.change.before ? 'comparison' : 'citation') : null,
    revised: patch ? state(patch.proposal.next, patch.trace) : null,
    feedback,
  };
}
const positions = (r: Reading, ids: number[]) => ids.map(id => locationText(atLine(r, id))).join(', ');
export const targetText = (r: Reading) => r.targets.map(at => locationText(at) + ' ' + at.text).join(' ∧ ');
export function traceText(r: Reading, path: Trace, t: Translate) {
  switch (path.status) {
    case 'conflict':
      return t('题设冲突，暂停逐步核对。', 'Inconsistent assumptions. Step review paused.');
    case 'pending': {
      const first = r.audit.first!;
      return (
        t('首处缺口', 'First gap') +
        ' · ' +
        (first.step.final ? t('收尾 → ', 'Closing → ') : '') +
        locationText(atLine(r, first.step.line)) +
        ' · ' +
        label(first.status, t)
      );
    }
    case 'unused':
      return t(
        '各步成立，但找不到一条同时用到所有勾选式的推导。',
        'All steps follow, but no derivation uses all selected steps together.',
      );
    case 'complete':
      return t('各步成立，已核到目标。', 'Every step follows through to the goal.');
  }
}
function explainFirst(r: Reading, t: Translate, next?: Reading) {
  const first = r.audit.first;
  if (!first) return [];
  const fixed = next?.audit.rows.find(row => row.step.line === first.step.line);
  const row =
    fixed && first.status === 'gap'
      ? { ...first, missing: fixed.step.refs.filter(id => !first.step.refs.includes(id)) }
      : first;
  if (!row.evidence) return [];
  const later = affected(r.audit.rows, row.step.line);
  const points = proofLines(row.evidence, t);
  const witness = row.evidence.verdict;
  const omitted =
    witness.status === 'false'
      ? row.missing.map(id => {
          const site = siteOf(r, id);
          const x = evaluate(factLines(r.audit.draft).find(f => f.line === id)!.claim, witness.point)!;
          return (
            locationText(site) +
            ' ' +
            site.text +
            ' → ' +
            x.values +
            ' · ' +
            (x.ok ? t('满足', 'holds') : t('不满足', 'fails'))
          );
        })
      : [];
  return [
    detail(r, row, t),
    ...points,
    ...omitted,
    goalAtWitness(r.audit, row, t),
    later.length
      ? t('等待本步的后文', 'Waiting on this step') +
        ' · ' +
        later
          .map(id => (id === r.audit.rows.at(-1)!.step.line ? t('收尾', 'Closing') : locationText(siteOf(r, id))))
          .join(', ')
      : '',
  ].filter((s): s is string => !!s);
}
function rowsOf(r: Reading, path: Trace, t: Translate) {
  const ids = new Map(path.links.map(l => [l.line, l.from]));
  return r.audit.rows.map(({ step, status }) => {
    const name = step.final
      ? t('收尾 → ', 'Closing → ') + targetText(r)
      : locationText(siteOf(r, step.line)) + ' ' + siteOf(r, step.line).text;
    const mode =
      step.final && r.implicitEnd
        ? t('从末式核对目标', 'Last formula to goal')
        : siteOf(r, step.line).refs.length
          ? t('原文引用', 'Cited')
          : step.explicit
            ? t('前一步', 'Previous step')
            : t('按全部前文核对', 'All earlier lines');
    const group = ids.get(step.line);
    const cite = mode + ' ' + positions(r, step.refs);
    const support = group ? t('本次采用', 'Support') + ' ' + (positions(r, group) || '∅') : '';
    return { name: name + ' · ' + label(status, t), cite, support };
  });
}
function routeNote(path: Trace, required: number[], t: Translate) {
  if (!required.length) return '';
  if (path.status === 'complete') return t('这条推导用到了全部勾选式。', 'This derivation uses all selected steps.');
  if (path.status === 'unused')
    return t(
      '每步只计删去任一项就不够用的依据。请检查后文引用。',
      'Each support must fail after removing any member. Check the later citations.',
    );
  return t(
    '先处理缺口，再判断勾选式能否用于结论。',
    'Resolve the issue before tracing the selected steps to the goal.',
  );
}
export function chainView(v: ChainReview, t: Translate) {
  const { r, required, patch, locked } = v;
  const { theorem, draft, first } = r.audit;
  const assumptions = draft.premises.map(f => locationText(siteOf(r, f.line)) + ' ' + f.claim.text);
  const goal = premiseStatus(theorem.verdict.status, t);
  const selected =
    required.map(n => locationText(siteOf(r, n)) + ' ' + siteOf(r, n).text).join(', ') || t('未指定', 'None');
  const direct =
    theorem.verdict.status === 'valid'
      ? draft.goals.flatMap((g, i) => {
          const proof = shortestProof(
            draft.premises.map(f => f.claim),
            g,
            t,
          );
          const group = proof.groups[0]!;
          return [
            locationText(r.targets[i]!) + ' ' + g.text + ' ← ' + (group.map(j => assumptions[j]).join(', ') || '∅'),
            ...proof.lines,
          ];
        })
      : proofLines(theorem, t);
  function stage(reading: Reading, path: Trace) {
    return {
      title: traceText(reading, path, t),
      note: routeNote(path, required, t),
      reason: explainFirst(reading, t, reading === r ? patch?.proposal.next : undefined),
      rows: rowsOf(reading, path, t),
    };
  }
  const original = stage(r, v.original);
  const revised = patch ? stage(patch.proposal.next, patch.trace) : undefined;
  const change: string[] = [];
  if (patch && first) {
    const { point, next } = patch.proposal;
    const line = (s: string) => s.split(/\r\n?|\n/u)[point.line - 1]!;
    const row = next.audit.rows.find(item => item.step.line === first.step.line)!;
    change.push(
      locationText(point) +
        ' · ' +
        (first.status === 'gap' ? t('补引依据', 'Add citation') : t('放宽严格不等式', 'Relax the strict inequality')),
      '− ' + line(r.source),
      '+ ' + line(next.source),
    );
    const terms = factLines(next.audit.draft);
    const ids = patch.trace.links.find(link => link.line === row.step.line)?.from;
    const result = ids
      ? check(
          terms.filter(f => ids.includes(f.line)).map(f => f.claim),
          row.step.goals,
          draft.names,
        )
      : row.evidence!;
    change.push(...proofLines(result, t));
  } else if (locked)
    change.push(
      t(
        '这一步要求保留原式。放宽严格不等式会改变它，请作者核对端点。',
        'This step is protected. Relaxing its strict inequality changes the claim. Review the endpoint.',
      ),
    );
  else if (first)
    change.push(
      t(
        '请手动核对首处缺口。现有标签或比较符无法完成单处修订。',
        'Review the first gap manually. No single citation or comparison edit is available.',
      ),
    );
  const shortcut =
    theorem.verdict.status === 'valid'
      ? t('另看直证 · 每个目标取一组条数最少的题设', 'Direct proof · one smallest premise set per goal')
      : t('仅用题设的检查', 'Check from assumptions alone');
  return { goal, assumptions, selected, direct, shortcut, change, original, revised };
}
export function chainReport(v: ChainReview, t: Translate) {
  const { r } = v;
  const view = chainView(v, t);
  const lines = [
    '# ' + t('沿原证明找缺口', 'Trace the original proof'),
    '',
    t('目标', 'Goal') + ' · ' + targetText(r),
    t('仅用题设', 'Assumptions alone') + ' · ' + view.goal,
    ...view.assumptions,
    t('必须经过', 'Required') + ' · ' + view.selected,
    '',
    t(
      '核对范围为本段提取的实数线性式。收尾指从证明到所列目标的核对。每组采用的依据都经逐项删去检验。',
      'Checks extracted real linear comparisons in this passage. Closing checks the stated goals. Each support is tested by dropping each member.',
    ),
    '',
  ];
  function include(title: string, stage: typeof view.original) {
    lines.push('## ' + title, '', stage.title, stage.note, ...stage.reason, '');
    for (const row of stage.rows)
      lines.push('    ' + row.name, '    ' + row.cite, ...(row.support ? ['    ' + row.support] : []), '');
  }
  include(t('原证明', 'Original proof'), view.original);
  if (view.change.length)
    lines.push('## ' + t('单处修订', 'One local edit'), '', ...view.change.map(s => '    ' + s), '');
  if (view.revised) include(t('修订后逐步重验', 'Recheck after the edit'), view.revised);
  lines.push('## ' + view.shortcut, '', ...view.direct.map(s => '    ' + s), '');
  return lines.join('\n');
}

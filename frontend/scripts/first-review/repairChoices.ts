import { comparison, decide, excludedInterval, pointText, variables, type Comparison } from './affine';
import {
  assessCitation,
  citationGraph,
  citationLabel,
  impactOriginal,
  impactSample,
  propagateIssues,
  scanCitations,
  type Draft,
  type Index,
  type Impact,
  type Substitutions,
  type Use,
} from './citationImpact';
import { applyChanges, type Change } from './fixedMesh';
import type { Translate } from './frame';
import { maxSource, type Words } from './paperTex';
import { locationText, origin, singleComparison, type Formula } from './texProof';

const extraLemma = [
  '\\begin{lemma}[Lemma 2.2]\\label{lem:add}',
  'If $u\\geq -1$, then $2+2u\\geq 0$.',
  '\\end{lemma}',
  '',
  '',
].join('\n');
function withAlternative(source: string) {
  return source.replace('\\begin{proposition}', extraLemma + '\\begin{proposition}');
}
export const choicesSample = withAlternative(impactSample);
export const choicesEarlier = withAlternative(impactOriginal).replace('y\\geq -1', 'y\\geq 0');

const types = {
  direct: ['从题设直接推导', 'Derive directly'],
  split: ['单独证明端点', 'Prove the endpoint separately'],
  swap: ['改引前文引理', 'Use another lemma'],
  restore: ['恢复上版假设', 'Restore earlier hypothesis'],
  narrow: ['收紧本段假设', 'Narrow this statement'],
  cascade: ['连同后文收紧', 'Narrow dependent statements'],
} satisfies Record<string, Words>;
type Method = keyof typeof types;
type Row = Impact['entries'][number];
export function canCompare(row: Row) {
  return (
    !!row.application &&
    !row.u.endpoint &&
    ['missing', 'conflict', 'mismatch', 'sourceFalse', 'sourceEmpty'].includes(row.status)
  );
}
const tex = (s: string) => s.replaceAll('≥', '\\geq ').replaceAll('≤', '\\leq ').replace(/ +/gu, ' ');
const math = (s: string) => '$' + tex(s) + '$';
function proofLine(d: Draft, u: Use) {
  const goal = u.goal;
  if (!goal || goal.at.line !== u.at.line || u.at.end > goal.at.start) return;
  const start = u.at.start - u.at.column + 1;
  const line = d.text.slice(start).split(/\r?\n|\r/u, 1)[0]!;
  const before = line.trim();
  const offset = start + line.search(/\S/u);
  const prefix = d.source.slice(offset, u.at.start);
  const en = /^By\s+(?:(?:Lemma|Theorem|Proposition|Corollary)[~ ]*)?$/u.test(prefix);
  if (!en && !/^由\s*(?:(?:引理|定理|命题|推论)[~ ]*)?$/u.test(prefix)) return;
  if (!/^[,，]\s*(?:可得\s*)?\$$/u.test(d.source.slice(u.at.end, goal.at.start))) return;
  if (!/^\$[.。]$/u.test(d.source.slice(goal.at.end, offset + before.length))) return;
  const formula = d.source.slice(goal.at.start, goal.at.end);
  if (!singleComparison(formula) || /\\label|[\r\n%]/u.test(formula)) return;
  const reference = d.source.slice(offset + (en ? 3 : 1), u.at.end).trim();
  const result = '$' + formula + '$';
  const edit = (after: string): Change => ({ start: offset, before, after });
  const newline = d.source.match(/\r\n?|\n/u)?.[0] ?? '\n';
  return { en, reference, result, edit, breakLine: newline + line.slice(0, offset - start) };
}
function directEdit(line: NonNullable<ReturnType<typeof proofLine>>, kept: Comparison[]) {
  const facts = kept.map(c => math(c.text)).join(line.en ? ' and ' : '、');
  if (line.en) return line.edit((facts ? 'From ' + facts + ', ' : '') + line.result + ' follows by linear arithmetic.');
  return line.edit((facts ? '由' + facts + '，' : '') + '经线性运算可得' + line.result + '。');
}
function splitEdit(line: NonNullable<ReturnType<typeof proofLine>>, condition: Comparison) {
  if (!['<', '>'].includes(condition.operator)) return;
  const guard = math(condition.text);
  const endpoint = math(condition.text.replace(condition.operator, '='));
  const { reference, result, breakLine } = line;
  return line.edit(
    line.en
      ? 'For ' +
          guard +
          ', by ' +
          reference +
          ', ' +
          result +
          '.' +
          breakLine +
          'For ' +
          endpoint +
          ', ' +
          result +
          ' follows by linear arithmetic.'
      : '当' +
          guard +
          '时，由' +
          reference +
          '，可得' +
          result +
          '。' +
          breakLine +
          '当' +
          endpoint +
          '时，' +
          result +
          '由线性运算可得。',
  );
}
// Edit exactly one standalone formula. Never silently split a chained bound,
// change an equation label or replace a condition that is not implied by the new one.
function restrict(d: Draft, u: Use, required: Comparison) {
  const p = u.owner.parsed;
  if ('issue' in p || !p.premises.length) return;
  const eligible = p.premises.filter(at => {
    const raw = d.source.slice(at.start, at.end);
    return !/[\r\n%&]|\\label/u.test(raw) && singleComparison(raw) === at.text;
  });
  const replacement = eligible.find(at => {
    const old = comparison(at.text);
    return (
      old &&
      variables([old, required]).length <= 3 &&
      decide([required], [old]).status === 'valid' &&
      decide([old], [required]).status === 'false'
    );
  });
  const at = replacement ?? eligible.at(-1);
  if (!at) return;
  const before = d.source.slice(at.start, at.end);
  const after = (replacement ? '' : before + ' \\land ') + tex(required.text);
  return { start: at.start, before, after };
}
function terms(items: Formula[]) {
  return items.map(f => comparison(f.text));
}
function previousCondition(row: Row) {
  const prior = row.prior?.u.owner.parsed;
  const current = row.u.owner.parsed;
  const app = row.application;
  if (!prior || 'issue' in prior || 'issue' in current || !app) return;
  if (prior.targets.map(f => f.text).join() !== current.targets.map(f => f.text).join()) return;
  const earlier = terms(prior.premises);
  const local = variables([...app.given, ...terms(current.targets).filter((c): c is Comparison => !!c)]);
  const candidates = earlier.filter(
    (c): c is Comparison =>
      !!c && variables([c]).every(x => local.includes(x)) && decide(app.given, [c]).status === 'false',
  );
  if (candidates.length !== 1) return;
  const term = candidates[0]!;
  return { term, at: prior.premises[earlier.indexOf(term)]! };
}
function assessDraft(d: Draft, overrides: Substitutions, t: Translate, unresolved?: Use['owner']) {
  const rows = d.uses.map(u => ({
    u,
    route: [d.byKey.get(u.from)?.name ?? u.from, u.owner.name],
    ...assessCitation(d, u, t, overrides[u.at.start]),
  }));
  propagateIssues(rows, citationGraph(d), unresolved);
  return rows;
}
type Assessed = ReturnType<typeof assessDraft>[number];
export function descendants(d: Draft, key: string) {
  const graph = citationGraph(d);
  const keys = new Set([key]);
  for (const k of keys) for (const u of graph.get(k) ?? []) keys.add(u.owner.key);
  return keys;
}
function mappingFor(source: Draft, next: Draft, selected: Use, overrides: Substitutions, method: Method) {
  // A rewrite replaces or removes only the selected use. Every other citation
  // must match in source order, even after inserting a case or editing a bound.
  const original = source.uses.filter(u => method !== 'direct' || u !== selected);
  if (original.length !== next.uses.length) return;
  const mapped: Substitutions = {};
  let edited: Use | undefined;
  const previous = new Map<Use, Use>();
  for (const [i, u] of next.uses.entries()) {
    const old = original[i]!;
    const swapped = old === selected && method === 'swap';
    if (u.owner.key !== old.owner.key || u.goal?.text !== old.goal?.text || (!swapped && u.from !== old.from)) return;
    if (old === selected) edited = u;
    previous.set(u, old);
    const choice = overrides[old.at.start];
    if (choice && !swapped) mapped[u.at.start] = choice;
  }
  return { edited, mapped, previous };
}
function loss(before: Use['owner'], after: Use['owner']) {
  const a = before.parsed,
    b = after.parsed;
  if ('issue' in a || 'issue' in b || a.targets.map(g => g.text).join() !== b.targets.map(g => g.text).join()) return;
  const old = terms(a.premises),
    now = terms(b.premises);
  if (old.some(c => !c) || now.some(c => !c)) return;
  const original = old as Comparison[],
    revised = now as Comparison[];
  if (variables([...original, ...revised]).length > 3 || !revised.length) return;
  if (!original.every(p => decide(revised, [p]).status === 'valid')) return;
  for (const term of revised) {
    const witness = decide(original, [term]);
    if (witness.status !== 'false') continue;
    const strict = ['<', '>'].includes(term.operator);
    const weak = strict ? comparison(term.text.replace(term.operator, term.operator === '>' ? '≥' : '≤')) : undefined;
    const edge = !!weak && decide(original, [weak]).status === 'valid';
    return {
      key: before.key,
      revised,
      at: before.at,
      name: before.name,
      condition: term.text,
      point: pointText(witness.point),
      interval: excludedInterval(original, term),
      edge,
    };
  }
}
type Edit = { owner: Use['owner']; change: Change };
// An untitled and unlabelled statement uses its words as its local key.
// Only a controlled premise edit can change that key at this exact ordinal.
function alignEditedStatements(d: Draft, next: Draft, edits: Edit[]) {
  const revised = [...next.byKey.values()];
  for (const [i, prior] of [...d.byKey.values()].entries()) {
    const candidate = revised[i]!;
    if (candidate.key === prior.key) continue;
    if (
      prior.label ||
      prior.title ||
      candidate.label ||
      candidate.title ||
      next.byKey.has(prior.key) ||
      !edits.some(e => e.owner === prior)
    )
      return false;
    next.byKey.delete(candidate.key);
    candidate.key = prior.key;
    next.byKey.set(prior.key, candidate);
  }
  return true;
}
function pending(r: Assessed) {
  return r.status !== 'ready' || !!r.claimFails;
}
function summaryLine(r: Assessed, t: Translate) {
  const status =
    r.status === 'ready' && r.claimFails ? t('本段目标待核', 'Review the stated goal') : citationLabel(r.status, t);
  return [locationText(r.u.at), r.u.owner.name, status, r.requirement].filter(Boolean).join(' · ');
}
export function compareRepairs(index: Index, row: Row, overrides: Substitutions, t: Translate) {
  const d = index.current;
  const u = row.u;
  const app = row.application;
  if (!canCompare(row) || !app || !d.uses.includes(u)) return;
  const owner = u.owner;
  const reachable = descendants(d, owner.key);
  const original = assessDraft(d, overrides, t);
  const byUse = new Map(original.map(r => [r.u, r]));
  const downstream = original.filter(
    r => reachable.has(r.u.owner.key) && r.u.owner.key !== owner.key && reachable.has(r.u.from),
  );
  const before = downstream.filter(pending).map(r => summaryLine(r, t));
  const line = proofLine(d, u);
  function simulate(method: Method, edits: Edit[], reason: string[], swap?: string) {
    const changes = edits.map(e => e.change);
    const source = applyChanges(d.source, changes);
    if (source === d.source || source.length > maxSource) return;
    const next = scanCitations(source, t);
    if (typeof next === 'string' || next.byKey.size !== d.byKey.size) return;
    if (!alignEditedStatements(d, next, edits)) return;
    const narrowing = ['restore', 'narrow', 'cascade'].includes(method);
    const lost = [];
    if (narrowing) {
      for (const edit of edits) {
        const current = next.byKey.get(edit.owner.key);
        if (!current) return;
        const difference = loss(edit.owner, current);
        if (!difference) return;
        lost.push(difference);
      }
    } else if (next.byKey.get(owner.key)?.formula !== owner.formula) return;
    const match = mappingFor(d, next, u, overrides, method);
    if (!match) return;
    if (method === 'swap' && match.edited?.from !== swap) return;
    if (method === 'split' && !match.edited?.endpoint) return;
    const results = assessDraft(next, match.mapped, t, method === 'direct' && row.claimFails ? owner : undefined);
    const revised = results.find(r => r.u === match.edited);
    if (method !== 'direct' && revised?.status !== 'ready') return;
    const local = results.filter(r => r.u.owner.key === owner.key && r !== revised && pending(r));
    const later = results.filter(
      r => reachable.has(r.u.owner.key) && r.u.owner.key !== owner.key && reachable.has(r.u.from),
    );
    const follow = later.filter(pending);
    const name = t(...types[method]);
    const evidence = [
      ...reason,
      ...(revised?.lines ?? []),
      ...(revised?.claim ? [revised.claim] : row.claim ? [row.claim] : []),
    ];
    const changed = changes.map(c => ({ ...c, at: origin(d.source, c.start, c.start + c.before.length) }));
    const count = new Set(changed.map(c => c.at.line)).size;
    const extra = changed.reduce((n, c) => n + c.after.split(/\r\n?|\n/u).length - 1, 0);
    const scope = lost.map(
      l =>
        l.name +
        ' · ' +
        l.condition +
        ' · ' +
        (l.edge
          ? t('排除端点 ', 'Excluded boundary ')
          : l.interval
            ? t('排除 ', 'Excludes ') + l.interval + t(' · 例如 ', ' · Example ')
            : t('排除取值示例 ', 'Excluded example ')) +
        l.point,
    );
    const notes = local.map(r => summaryLine(r, t));
    const claimFails = !!(revised ? revised.claimFails : row.claimFails);
    if (claimFails) notes.unshift(t('本段目标仍需核实。', 'The stated goal still needs review.'));
    const checks = later.map(r => ({
      text: summaryLine(r, t),
      pending: pending(r),
      prior: match.previous.get(r.u)!.at,
    }));
    return {
      method,
      name,
      source,
      citation: revised
        ? {
            key: revised.u.from,
            at: revised.u.at,
            name: next.byKey.get(revised.u.from)!.name,
            split: !!revised.u.endpoint,
          }
        : undefined,
      changed,
      count,
      extra,
      lost,
      scope,
      notes,
      evidence,
      checks,
      follow,
      previous: match.previous,
      remaining: follow.length,
      claimFails,
    };
  }
  type Plan = NonNullable<ReturnType<typeof simulate>>;
  const plans: Plan[] = [];
  function add(plan: Plan | undefined) {
    if (plan && !plans.some(p => p.source === plan.source)) plans.push(plan);
  }
  function propose(method: Method, change: Change | undefined, reason: string[], swap?: string) {
    if (!change) return;
    const plan = simulate(method, [{ owner, change }], reason, swap);
    add(plan);
    return plan;
  }
  const missing = app.conditions.filter(c => c.status !== 'met');
  if (line) {
    if (app.local.status === 'valid') propose('direct', directEdit(line, app.local.kept), app.local.lines);
    if (missing.length === 1 && row.status === 'missing') propose('split', splitEdit(line, missing[0]!.term), []);
  }
  // A different labelled lemma may license the exact same line. Its mapping
  // must follow from its own symbols, not from the original author's override.
  const prefix = d.text.slice(Math.max(0, u.at.start - 32), u.at.start);
  if (
    d.source.slice(u.at.start, u.at.end).startsWith('\\') &&
    !/(?:Theorem|Proposition|Corollary|定理|命题|推论)[~\s]*$/iu.test(prefix)
  ) {
    for (const candidate of d.byKey.values()) {
      if (
        !candidate.label ||
        candidate.key === u.from ||
        candidate.at.end > owner.at.start ||
        !/^\\begin\s*\{lemma\*?\}/u.test(d.text.slice(candidate.at.start, candidate.body))
      )
        continue;
      const at = u.at;
      const before = d.source.slice(at.start, at.end);
      const change = { start: at.start, before, after: before.replace(/\{[^{}]+\}/u, '{' + candidate.label + '}') };
      if (assessCitation(d, { ...u, from: candidate.key }, t).status !== 'ready') continue;
      const plan = propose(
        'swap',
        change,
        [locationText(candidate.at) + ' · ' + candidate.name + ' · ' + candidate.formula],
        candidate.key,
      );
      if (plan) break;
    }
  }
  const prior = previousCondition(row);
  if (prior)
    propose('restore', restrict(d, u, prior.term), [
      t('上版题设 · ', 'Earlier premise · ') + locationText(prior.at) + ' · ' + prior.term.text,
    ]);
  if (row.status === 'missing' && missing.length === 1) {
    const change = restrict(d, u, missing[0]!.term);
    if (change) {
      let plan = propose('narrow', change, []);
      const edits = [{ owner, change }];
      const touched = new Set([owner.key]);
      // Only propagate a newly introduced gap, once per dependent statement.
      // Recompute from the original offsets after each accepted change.
      while (plan) {
        const gap = plan.follow.find(
          r =>
            r.status === 'missing' &&
            touched.has(r.u.from) &&
            !touched.has(r.u.owner.key) &&
            byUse.get(plan!.previous.get(r.u)!)?.application?.status === 'ready',
        );
        if (!gap) break;
        const required = gap.application?.conditions.filter(c => c.status !== 'met');
        const earlier = plan.previous.get(gap.u)!;
        if (required?.length !== 1) break;
        const next = restrict(d, earlier, required[0]!.term);
        if (!next) break;
        touched.add(earlier.owner.key);
        edits.push({ owner: earlier.owner, change: next });
        const updated = simulate('cascade', edits, []);
        if (!updated || updated.follow.some(r => updated.previous.get(r.u) === earlier)) break;
        plan = updated;
      }
      if (plan?.method === 'cascade') add(plan);
    }
  }
  const limitations = [];
  if (!line)
    limitations.push(
      t(
        '直接推导和分支改写要求引用单独成行，如 By Lemma~\\ref{key}, $x>0$.',
        'Direct and case edits need a standalone line such as By Lemma~\\ref{key}, $x>0$.',
      ),
    );
  if (app.local.status === 'false')
    limitations.push(
      t('仅凭题设推不出本行。', 'Local premises alone do not imply this line.') + ' ' + app.local.lines.join(' '),
    );
  if (!plans.length)
    limitations.push(
      t(
        '请人工核实变量、原句和引理假设。可尝试补充完整的单行引用或唯一标签。',
        'Review the symbols, citation and premises. Try a complete citation on one line and a unique label.',
      ),
    );
  const note = t(
    '按本稿题设和显式引用重算。改动行数按原稿计，另列新增行。请核实文字约定和其余证明步骤。',
    'Recomputed from local hypotheses and explicit citations in the current draft. Counts use original lines plus insertions. Check prose conditions and other proof steps.',
  );
  return {
    at: u.at,
    owner: owner.name,
    goal: u.goal!.text,
    issue: row.requirement ?? row.title,
    downstream: downstream.length,
    before,
    plans,
    limitations,
    note,
  };
}
export type RepairComparison = NonNullable<ReturnType<typeof compareRepairs>>;
export type RepairPlan = RepairComparison['plans'][number];
export function lineCount(plan: RepairPlan, t: Translate) {
  return String(plan.count) + (plan.extra ? t('，新增 ', ' + ') + plan.extra : '');
}
export function choicesReport(v: RepairComparison, t: Translate) {
  const out = [
    '# ' + t('比较修法', 'Compare repairs') + ' · ' + v.owner,
    '',
    locationText(v.at) + ' · ' + v.goal + ' · ' + v.issue,
    t('后续引用 ', 'Dependent uses ') + v.downstream + t(' · 原有待核 ', ' · Initially flagged ') + v.before.length,
    ...v.before,
    '',
    v.note,
    ...v.limitations,
  ];
  for (const plan of v.plans) {
    out.push(
      '',
      '## ' + plan.name,
      '',
      t('改动原稿行数 ', 'Original lines edited ') +
        lineCount(plan, t) +
        ' · ' +
        t('范围缩小的陈述 ', 'Narrower statements ') +
        plan.lost.length +
        ' · ' +
        t('后文待核 ', 'Dependent uses to review ') +
        plan.remaining,
      ...plan.scope,
      ...plan.notes,
      '',
    );
    for (const change of plan.changed)
      out.push(
        locationText(change.at),
        '',
        '    - ' + change.before,
        '    + ' + change.after.replace(/\r\n?|\n/gu, '\n    + '),
        '',
      );
    out.push(t('本处核对', 'Local check'), ...plan.evidence);
    if (plan.checks.length)
      out.push('', t('试改后的后文引用', 'Dependent citations after the edit'), ...plan.checks.map(x => x.text));
  }
  return out.join('\n') + '\n';
}

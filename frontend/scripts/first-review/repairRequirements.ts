import { comparison, decideOnEquality, pointText, variables, type Comparison } from './affine';
import type { Impact, Index, Use } from './citationImpact';
import type { Translate } from './frame';
import { choicesReport, descendants, type RepairComparison, type RepairPlan } from './repairChoices';
import { singleComparison, locationText } from './texProof';

export type Requirements = {
  keepScope: boolean;
  keepLater: boolean;
  boundaries: string[];
  custom: string;
  citation: 'any' | 'same' | 'noSwap';
  allowExtra: boolean;
  fewest: boolean;
};
export const initialRequirements: Requirements = {
  keepScope: false,
  keepLater: false,
  boundaries: [],
  custom: '',
  citation: 'any',
  allowExtra: true,
  fewest: false,
};
export type CompareMode = 'closed' | 'compare' | 'requirements';
type Statement = Use['owner'];
type Domain = { statement: Statement; given: Comparison[]; names: string[] };
type Boundary = { domain: Domain; term: Comparison; id: string; witness: string };
function domainOf(statement: Statement): Domain | undefined {
  const p = statement.parsed;
  if ('issue' in p) return;
  const terms = [...p.premises, ...p.targets].map(f => comparison(f.text));
  if (terms.some(term => !term)) return;
  const parsed = terms as Comparison[];
  const names = variables(parsed);
  if (names.length > 3) return;
  return { statement, given: parsed.slice(0, p.premises.length), names };
}
function boundary(domain: Domain, term: Comparison) {
  const names = variables([term]);
  if (term.operator !== '=' || !names.length || names.some(n => !domain.names.includes(n))) return;
  const verdict = decideOnEquality(domain.given, term);
  if (verdict.status === 'empty') return;
  return { domain, term, id: JSON.stringify([domain.statement.key, term.text]), witness: pointText(verdict.point) };
}
export function requirementContext(index: Index, row: Impact['entries'][number]) {
  const d = index.current;
  const { owner, from, at } = row.u;
  const local = domainOf(owner);
  if (!local || !d.uses.includes(row.u)) return;
  const graph = descendants(d, owner.key);
  const statements = [...graph].map(key => d.byKey.get(key)!);
  const boundaries: Boundary[] = [];
  for (const statement of statements) {
    const domain = domainOf(statement);
    if (!domain) continue;
    for (const fact of domain.given) {
      if (!['≤', '≥', '='].includes(fact.operator)) continue;
      const eq = comparison(fact.text.replace(fact.operator, '='));
      const item = eq && boundary(domain, eq);
      if (item && !boundaries.some(b => b.id === item.id)) boundaries.push(item);
    }
  }
  return { local, at, from, name: d.byKey.get(from)?.name ?? from, boundaries, later: statements.slice(1) };
}
export type RequirementContext = NonNullable<ReturnType<typeof requirementContext>>;
export function describeCase(b: Boundary) {
  return b.domain.statement.name + ' · ' + b.term.text;
}
export function selectedCases(ctx: RequirementContext, r: Requirements, t: Translate) {
  const chosen = ctx.boundaries.filter(b => r.boundaries.includes(b.id));
  if (chosen.length !== r.boundaries.length)
    return t('请重新选择本次要保留的等号情形。', 'Select boundary cases again for this citation.');
  const raw = r.custom.trim();
  if (raw) {
    const text = singleComparison(raw);
    const term = text && comparison(text);
    if (
      !term ||
      term.operator !== '=' ||
      !variables([term]).length ||
      variables([term]).some(n => !ctx.local.names.includes(n))
    )
      return (
        t(
          '请输入本段变量组成的一条实数线性等式。可用变量为 ',
          'Enter a single linear equality using local variables ',
        ) + ctx.local.names.join(', ')
      );
    const item = boundary(ctx.local, term);
    if (!item)
      return (
        term.text +
        t(' 与本段原题设不能同时成立。请修改等式。', ' is incompatible with the original premises. Edit the equality.')
      );
    if (!chosen.some(x => x.id === item.id)) chosen.push(item);
  }
  return chosen;
}
export function citationRule(c: Requirements['citation'], ctx: RequirementContext, t: Translate) {
  if (c === 'same') return t('保留这一次引用', 'Keep this citation') + ' · ' + ctx.name;
  if (c === 'noSwap') return t('可改用直接证明，禁止换引理', 'Allow a direct argument, keep the same lemma if cited');
  return t('允许改引或直接推导', 'Allow another lemma or a direct argument');
}
function checkCase(item: Boundary, plan: RepairPlan, t: Translate) {
  const loss = plan.lost.find(x => x.key === item.domain.statement.key);
  // An example satisfying the equality could miss a different, excluded point.
  // Require every revised hypothesis on the entire original equality slice.
  for (const goal of loss?.revised ?? []) {
    const result = decideOnEquality(item.domain.given, item.term, goal);
    if (result.status === 'false')
      return {
        ok: false,
        text: pointText(result.point) + t(' 不满足试改条件 ', ' fails the revised condition ') + goal.text,
      };
  }
  return {
    ok: true,
    text: loss
      ? t('等式成立时仍满足全部新条件。', 'All revised hypotheses hold throughout this case.')
      : t('本条题设保留。', 'This statement keeps its premises.'),
  };
}
type Rule = { label: string; test: (p: RepairPlan) => { ok: boolean; text: string } };
function rulesFor(ctx: RequirementContext, r: Requirements, cases: Boundary[], t: Translate) {
  const rules: Rule[] = [];
  function scope(later: boolean) {
    rules.push({
      label: later
        ? t('保留后续陈述的全部适用范围', 'Preserve all dependent domains')
        : t('保留本段的全部适用范围', 'Preserve the local domain'),
      test(plan) {
        const changes = plan.lost.filter(x => (x.key !== ctx.local.statement.key) === later);
        const text = changes.map(x => x.name + ' · ' + t('排除 ', 'Excludes ') + (x.interval ?? x.point)).join(' / ');
        return { ok: !changes.length, text: text || t('原范围保留。', 'Original domain preserved.') };
      },
    });
  }
  if (r.keepScope) scope(false);
  if (r.keepLater && ctx.later.length) scope(true);
  for (const item of cases) rules.push({ label: describeCase(item), test: p => checkCase(item, p, t) });
  if (r.citation !== 'any')
    rules.push({
      label: citationRule(r.citation, ctx, t),
      test(p) {
        const used = p.citation;
        if (!used)
          return {
            ok: r.citation === 'noSwap',
            text: t('此处改为直接推导。', 'This use was replaced by a direct argument.'),
          };
        const same = used.key === ctx.from;
        const detail = used.split
          ? t('严格分支引用 ', 'The strict case uses ')
          : same
            ? t('仍引用 ', 'Still cites ')
            : t('改引 ', 'Now cites ');
        return { ok: same, text: locationText(used.at) + ' · ' + detail + used.name };
      },
    });
  if (!r.allowExtra)
    rules.push({
      label: t('不新增证明行', 'No added proof lines'),
      test: p => ({ ok: !p.extra, text: t('新增行数 ', 'Lines added ') + p.extra }),
    });
  return rules;
}
export function reviewRequirements(v: RepairComparison, ctx: RequirementContext, r: Requirements, t: Translate) {
  if (v.at !== ctx.at) return t('引用已变化，请重新选择。', 'The citation changed. Select again.');
  const cases = selectedCases(ctx, r, t);
  if (typeof cases === 'string') return cases;
  const rules = rulesFor(ctx, r, cases, t);
  const all = v.plans.map(plan => {
    const checks = rules.map(rule => ({ label: rule.label, ...rule.test(plan) }));
    const conflicts = checks.filter(x => !x.ok);
    const pending = !!(plan.notes.length || plan.remaining);
    const status: 'conflict' | 'pending' | 'fits' = conflicts.length ? 'conflict' : pending ? 'pending' : 'fits';
    const label = conflicts.length
      ? t('冲突 ', 'Conflicts ') + conflicts.length
      : pending
        ? t('待复核', 'Review')
        : t('符合', 'Fits');
    return { plan, checks, conflicts, pending, status, label, cost: plan.count + plan.extra };
  });
  const fits = all.filter(x => x.status === 'fits');
  const pending = all.filter(x => x.status === 'pending');
  const conflicts = all.filter(x => x.status === 'conflict');
  if (r.fewest) fits.sort((a, b) => a.cost - b.cost);
  const ordered = [...fits, ...pending, ...conflicts];
  const minimum = r.fewest ? fits.filter(x => x.cost === fits[0]?.cost).map(x => x.plan.name) : [];
  const alternatives = !fits.length
    ? conflicts
        .filter(x => !x.pending && x.conflicts.length === 1)
        .map(x => ({ name: x.plan.name, rule: x.conflicts[0]!.label }))
    : [];
  const counts =
    t('符合 ', 'Fits ') +
    fits.length +
    t(' · 待复核 ', ' · Review ') +
    pending.length +
    t(' · 冲突 ', ' · Conflicts ') +
    conflicts.length;
  const preferences = [...rules.map(rule => rule.label)];
  if (r.citation === 'any') preferences.push(citationRule('any', ctx, t));
  if (r.allowExtra) preferences.push(t('允许新增证明行', 'Allow added proof lines'));
  if (r.fewest)
    preferences.push(
      t(
        '优先少改行数，按改动原稿行数加新增行数计算。',
        'Prefer fewer edits, counting original lines touched plus lines added.',
      ),
    );
  const summary: string[] = [];
  if (minimum.length) summary.push(t('改动最少 · ', 'Fewest edits · ') + minimum.join(' / '));
  if (!fits.length) {
    summary.push(
      t(
        '当前没有同时符合要求且已通过所列核对的修法。',
        'No available edit meets every requirement and passes the listed checks.',
      ),
    );
    for (const alt of alternatives)
      summary.push(alt.name + t(' 仅与这一项冲突 · ', ' conflicts only with ') + alt.rule);
  }
  const note = t(
    '符合只表示满足所选要求，且本段和所查后文没有待核项。请核实文字条件和其余证明。',
    'Fits means the selected requirements hold with no outstanding local or dependent checks. Verify prose conditions and the rest of the proof.',
  );
  return {
    v,
    ctx,
    cases,
    preferences,
    ordered,
    counts,
    summary,
    note,
    minimum,
    fits,
    pending,
    conflicts,
    alternatives,
  };
}
export type RequirementReview = Exclude<ReturnType<typeof reviewRequirements>, string>;
export function requirementReport(a: RequirementReview, t: Translate) {
  const out = [
    '# ' + t('保留要求与修法', 'Requirements and repairs') + ' · ' + a.v.owner,
    '',
    locationText(a.v.at) + ' · ' + a.ctx.name + ' · ' + a.v.goal,
    t('本段原题设 · ', 'Original local premises · ') + (a.ctx.local.given.map(p => p.text).join(' · ') || '∅'),
    '',
    ...a.preferences.map(s => '- ' + s),
  ];
  for (const b of a.cases)
    out.push(t('原范围内的取值 · ', 'Original example · ') + describeCase(b) + ' · ' + b.witness);
  out.push('', a.counts, ...a.summary, a.note);
  for (const x of a.ordered) {
    out.push('', '## ' + x.plan.name + ' · ' + x.label, '');
    for (const c of x.checks)
      out.push('- ' + (c.ok ? t('满足', 'Met') : t('冲突', 'Conflict')) + ' · ' + c.label + ' · ' + c.text);
    out.push(...x.plan.notes, ...x.plan.checks.filter(s => s.pending).map(s => s.text));
  }
  out.push('', choicesReport(a.v, t));
  return out.join('\n');
}

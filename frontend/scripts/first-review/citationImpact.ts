import { comparison, decide, pointText, variables } from './affine';
import type { Translate } from './frame';
import { applicationTitle, checkLemma, conditionTitle, mappingText, type ApplicationStatus } from './lemmaApplication';
import { readLemma, type CitationContext } from './lemmaSource';
import { latex, maskComments, maxSource, type Words } from './paperTex';
import { linearClause } from './selectedConditions';
import type { Clause } from './stepPair';
import { locationText, origin, readLinearStatement, type Origin } from './texProof';

export const impactOriginal = [
  '\\begin{lemma}[Lemma 2.1]\\label{lem:shift}',
  'If $u\\geq -1$, then $1+u\\geq 0$.',
  '\\end{lemma}',
  '',
  '\\begin{theorem}[Theorem 3.2]\\label{thm:inside}',
  'If $x\\geq 0$, then $\\frac{1+x}{2}\\geq 0$.',
  '\\end{theorem}',
  '\\begin{proof}',
  'By Lemma~\\ref{lem:shift}, $1+x\\geq 0$.',
  'Hence $\\frac{1+x}{2}\\geq 0$.',
  '\\end{proof}',
  '',
  '\\begin{proposition}[Proposition 4.1]\\label{prop:edge}',
  'If $y\\geq -1$, then $1+y\\geq 0$.',
  '\\end{proposition}',
  '\\begin{proof}',
  'By Lemma~\\ref{lem:shift}, $1+y\\geq 0$.',
  '\\end{proof}',
  '',
  '\\begin{corollary}[Corollary 4.3]\\label{cor:half}',
  'If $z\\geq -1$, then $\\frac{1+z}{2}\\geq 0$.',
  '\\end{corollary}',
  '\\begin{proof}',
  'By Proposition~\\ref{prop:edge}, $1+z\\geq 0$.',
  'Hence $\\frac{1+z}{2}\\geq 0$.',
  '\\end{proof}',
].join('\n');
export const impactSample = impactOriginal.replace('u\\geq -1', 'u>-1');
export const impactShift = impactSample.replace('y\\geq -1', 'y>-1');

const kinds: Record<string, string> = {
  lemma: 'lemma',
  引理: 'lemma',
  theorem: 'theorem',
  定理: 'theorem',
  proposition: 'proposition',
  命题: 'proposition',
  corollary: 'corollary',
  推论: 'corollary',
};
const numberKey = (kind: string, n: string) => kinds[kind.toLowerCase()] + ' ' + n;
type Statement = NonNullable<CitationContext['blocks']>[number] & {
  key: string;
  name: string;
  formula: string;
  parsed: ReturnType<typeof readLinearStatement>;
};
export type Use = {
  owner: Statement;
  from: string;
  at: Origin;
  goal?: Clause;
  endpoint?: ReturnType<typeof readEndpoint>;
};
export type Draft = { source: string; text: string; byKey: Map<string, Statement>; uses: Use[] };
const environment = /\\(begin|end)\s*\{(lemma|theorem|proposition|corollary|proof)(\*?)\}/gu;
const heading = /^\s*(?:\[([^\]]{1,160})\]\s*)?(?:\\label\s*\{([\w:./-]+)\}\s*)?/u;
const refPattern =
  /\\(?:ref|[cC]ref|autoref)\s*\{([\w:./,\s-]+)\}|(?:\b(Lemma|Theorem|Proposition|Corollary)|(引理|定理|命题|推论))[\s~]*(\d+(?:\.\d+)*)(?![\w]|\.\d)/giu;
const clean = (s: string) => s.replace(/\s+/gu, ' ').trim();
const unsupported =
  /\\(?:verb\b|begin\s*\{(?:verbatim|minted|lstlisting|comment)\}|(?:input|include|iffalse|iftrue|renewcommand|newcommand|def|catcode)\b)/u;
function statement(text: string, start: number, after: number, kind: string, limit: number, end: number): Statement {
  const h = heading.exec(text.slice(after, limit))!;
  const title = h[1]?.trim() ?? '',
    body = after + h[0].length;
  const tail = /\\label\s*\{([\w:./-]+)\}\s*$/u.exec(text.slice(body, limit));
  const label = h[2] ?? tail?.[1];
  const number =
    /^(?:(?:Lemma|Theorem|Proposition|Corollary|引理|定理|命题|推论)[\s~]*)?(\d+(?:\.\d+)*)(?![\w]|\.\d)/iu.exec(
      title,
    )?.[1];
  const alias = number ? numberKey(kind, number) : undefined;
  const parsed = readLinearStatement(text, body, limit);
  const words = clean(text.slice(body, limit));
  const formula =
    'issue' in parsed
      ? words
      : parsed.premises.map(f => f.text).join(' ∧ ') +
        (parsed.premises.length ? ' ⇒ ' : '') +
        parsed.targets.map(f => f.text).join(' ∧ ');
  const key = label ? '#' + label : (alias ?? kind + '|' + (title || words));
  return {
    at: origin(text, start, end),
    title,
    label,
    body,
    limit,
    number: alias,
    key,
    name: title || label || kind + ' · ' + words.slice(0, 70),
    formula,
    parsed,
  };
}
// Only accept the two explicit cases emitted by the endpoint edit. Both
// comparisons, the repeated goal and the coverage of the cases are rechecked.
function readEndpoint(
  body: string,
  start: number,
  stop: number,
  ref: RegExpMatchArray,
  begin: number,
  text: string,
  owner: Statement,
) {
  const raw = body.slice(start, stop);
  const loc = ref.index! - start;
  const before = raw.slice(0, loc);
  const after = raw.slice(loc + ref[0].length);
  const guard =
    /^\s*(?:For\s+|当\s*)\$([^$\r\n]+)\$(?:, by |\s*时，由)(?:(?:Lemma|Theorem|Proposition|Corollary|引理|定理|命题|推论)[\s~]*)?$/u.exec(
      before,
    );
  const goal = /^(?:, |，可得)\$([^$\r\n]+)\$$/u.exec(after);
  const edge =
    /^\s*(?:For\s+|当\s*)\$([^$\r\n]+)\$(?:, |\s*时，)\$([^$\r\n]+)\$(?: follows by linear arithmetic\.|由线性运算可得。)/u.exec(
      body.slice(stop + 1),
    );
  if (!guard || !goal || !edge || !/^[.。]$/u.test(body[stop] ?? '')) return;
  const strict = linearClause(guard[1]!);
  const equality = linearClause(edge[1]!);
  const target = linearClause(goal[1]!);
  if (!strict || !equality || !target || !['<', '>'].includes(strict.operator) || goal[1] !== edge[2]) return;
  const compact = (s: string) => s.replace(/\s+/gu, '');
  if (compact(strict.text.replace(strict.operator, '=')) !== compact(equality.text)) return;
  const guardStart = begin + start + before.indexOf('$') + 1;
  const goalStart = begin + ref.index! + ref[0].length + after.indexOf('$') + 1;
  return {
    strict,
    equality,
    condition: {
      at: origin(text, guardStart, guardStart + guard[1]!.length),
      text: strict.text,
      scope: owner.at.start,
    },
    goal: { at: origin(text, goalStart, goalStart + goal[1]!.length), text: target.text, scope: owner.at.start },
  };
}
// Each proof belongs to the immediately preceding statement. Only bind a
// reference to a formula when exactly one of each occurs in its sentence.
function citations(
  text: string,
  owner: Statement,
  begin: number,
  end: number,
  aliases: Map<string, string>,
  labels: Set<string>,
) {
  const body = text.slice(begin, end);
  const refs = [...body.matchAll(refPattern)];
  const uses: Use[] = [];
  if (!refs.length) return uses;
  const math = latex(body);
  const masked = body.replace(refPattern, s => ' '.repeat(s.length));
  const boundaries = [...masked.matchAll(/[;；。！？!?]|\.(?!\d)/gu)].map(x => x.index);
  let start = 0,
    index = 0;
  for (const stop of [...boundaries, body.length]) {
    const first = index;
    while (index < refs.length && refs[index]!.index < stop) index++;
    if (first < index) {
      const parts = refs.slice(first, index);
      const spans = math.spans.filter(s => s.start >= start && s.end <= stop);
      const raw = masked.slice(start, stop);
      const unsafe =
        /\b(?:if|case|assume|suppose|unless|not|either|or|otherwise|contradiction|let)\b|假设|若|分情况|并非|反证|\\(?:eqref|cite|neg|not)\b/iu.test(
          raw,
        );
      const endpoint =
        !math.issue && parts.length === 1 && spans.length === 2 && !parts[0]![1]?.includes(',')
          ? readEndpoint(body, start, stop, parts[0]!, begin, text, owner)
          : undefined;
      const s = spans[0];
      const term = s && linearClause(s.text);
      const goal =
        !unsafe && !math.issue && s && spans.length === 1 && parts.length === 1 && !parts[0]![1]?.includes(',') && term
          ? { at: origin(text, begin + s.start, begin + s.end), text: term.text, scope: owner.at.start }
          : undefined;
      for (const hit of parts) {
        const keys = hit[1] ? hit[1].split(',').map(v => '#' + v.trim()) : [numberKey(hit[2] ?? hit[3]!, hit[4]!)];
        const at = origin(text, begin + hit.index, begin + hit.index + hit[0].length);
        for (const key of keys) {
          if (!aliases.has(key) && labels.has(key)) continue; // A local equation label.
          uses.push({ owner, from: aliases.get(key) ?? key, at, goal: goal ?? endpoint?.goal, endpoint });
        }
      }
    }
    start = stop + 1;
  }
  return uses;
}
export function scanCitations(source: string, t: Translate): Draft | string {
  const text = maskComments(source);
  if (!text.trim() || text.length > maxSource || text.includes('\0') || unsupported.test(text))
    return t(
      '请选取 32,000 字符以内的独立稿件，展开自定义宏和外部文件。',
      'Use a self-contained draft up to 32,000 characters. Expand macros and includes first.',
    );
  const byKey = new Map<string, Statement>(),
    aliases = new Map<string, string>(),
    labels = new Set<string>();
  const duplicate = t(
    '标签、编号或标题重复，请指定唯一标签',
    'Duplicate identifier. Give each statement a unique label',
  );
  for (const m of text.matchAll(/\\label\s*\{([\w:./-]+)\}/gu)) {
    const key = '#' + m[1];
    if (labels.has(key)) return duplicate + ' · ' + key;
    labels.add(key);
  }
  const proofs: { owner: Statement; begin: number; end: number }[] = [];
  const tags = [...text.matchAll(environment)];
  let previous: Statement | undefined;
  for (let i = 0; i < tags.length; i += 2) {
    const a = tags[i]!,
      z = tags[i + 1];
    const at = locationText(origin(text, a.index));
    if (!z || a[1] !== 'begin' || z[1] !== 'end' || a[2] !== z[2] || a[3] !== z[3])
      return at + ' · ' + t('请核对定理与证明环境的起止位置。', 'Check statement and proof delimiters.');
    const begin = a.index + a[0].length;
    if (a[2] === 'proof') {
      if (!previous || text.slice(previous.at.end, a.index).trim())
        return at + ' · ' + t('请把证明放在对应的陈述之后。', 'Place the proof immediately after its statement.');
      const header = /^\s*\[[^\]]*\]/u.exec(text.slice(begin, z.index));
      proofs.push({ owner: previous, begin: begin + (header?.[0].length ?? 0), end: z.index });
      previous = undefined;
      continue;
    }
    previous = statement(text, a.index, begin, a[2]!, z.index, z.index + z[0].length);
    for (const key of new Set([previous.key, previous.number])) {
      if (!key) continue;
      if (aliases.has(key)) return duplicate + ' · ' + key;
      aliases.set(key, previous.key);
    }
    byKey.set(previous.key, previous);
  }
  const uses = proofs.flatMap(p => citations(text, p.owner, p.begin, p.end, aliases, labels));
  return { source, text, byKey, uses };
}
export function impactIndex(source: string, baseline: string, t: Translate) {
  const current = scanCitations(source, t);
  if (typeof current === 'string') return current;
  const old = baseline ? scanCitations(baseline, t) : undefined;
  if (typeof old === 'string') return t('上版', 'Earlier') + ' · ' + old;
  const keys = new Set([...current.uses, ...(old?.uses ?? [])].map(x => x.from));
  if (!keys.size)
    return t(
      '请提供含有明确引用的 proof 环境。支持标签和写明的定理编号。',
      'Provide a proof with a label reference or an explicit statement number.',
    );
  const roots = [...keys]
    .map(key => {
      const before = old?.byKey.get(key),
        now = current.byKey.get(key);
      const changed = !!old && before?.formula !== now?.formula;
      return { key, name: now?.name ?? before?.name ?? key, before, now, changed };
    })
    .sort((a, b) => Number(b.changed) - Number(a.changed));
  return { current, old, roots };
}
export type Index = Exclude<ReturnType<typeof impactIndex>, string>;

const extra = {
  manual: ['请核实引用原句', 'Check this citation manually'],
  mapping: ['请指定变量对应', 'Specify the substitution'],
  absent: ['未找到引用来源', 'Source missing'],
  forward: ['引用指向本身或后文', 'Self or forward reference'],
  upstream: ['本处条件满足，前置证明待核', 'Local check passed, review earlier proof'],
} satisfies Record<string, Words>;
type Status = ApplicationStatus | keyof typeof extra;
export type Substitutions = Record<number, Record<string, string>>;
export function citationLabel(status: Status, t: Translate) {
  if (status === 'ready') return t('引用条件满足', 'Citation applies');
  if (status === 'missing') return t('仅凭题设缺少条件', 'Hypothesis missing from premises');
  if (status === 'mismatch') return t('所引结论推不出本行', 'Cited conclusion insufficient');
  if (status === 'conflict') return t('引用条件与题设冲突', 'Hypotheses conflict with premises');
  if (Object.hasOwn(extra, status)) return t(...extra[status as keyof typeof extra]);
  return applicationTitle(status as ApplicationStatus, t);
}
type Substitution = { names: string[]; options: string[]; values: Record<string, string> };
type Assessment = {
  status: Status;
  lines: string[];
  substitution?: Substitution;
  claim?: string;
  claimFails?: boolean;
  requirement?: string;
  application?: Exclude<ReturnType<typeof checkLemma>, string>;
};
export function assessCitation(d: Draft, u: Use, t: Translate, selected?: Record<string, string>): Assessment {
  const source = d.byKey.get(u.from);
  const { owner, goal } = u;
  const statement = owner.parsed;
  if (!source) return { status: 'absent', lines: [t('请核对标签或编号。', 'Check the label or printed number.')] };
  if (source.at.start >= owner.at.start)
    return { status: 'forward', lines: [source.name + ' · ' + locationText(source.at)] };
  if (!goal || 'issue' in statement)
    return {
      status: 'manual',
      lines: [
        t(
          '每句需有一处引用和一条线性比较式。请检查陈述、文字限制与分支。',
          'Check statement wording, cases and whether one citation corresponds to one linear comparison.',
        ),
      ],
    };
  const parent: Clause[] = statement.premises.map(at => ({ at, text: at.text, scope: owner.at.start }));
  const context: CitationContext = {
    source: d.source,
    text: d.text,
    goal,
    refs: [],
    cutoff: owner.at.start,
    blocks: [source],
    parent,
    local: [],
    partial: false,
  };
  const lemma = readLemma(context, '', source.at.start);
  if (Array.isArray(lemma)) return { status: 'manual', lines: [t(...lemma)] };
  const terms = [...statement.premises, ...statement.targets].map(s => comparison(s.text));
  const target = linearClause(goal.text);
  if (!target || terms.some(s => !s)) return { status: 'manual', lines: [goal.text] };
  const facts = terms.map(s => s!);
  const options = variables([...facts, target]);
  if (options.length > 3)
    return { status: 'manual', lines: [t('本段超过三个实变量。', 'More than three real variables in this passage.')] };
  const verdict = decide(facts.slice(0, parent.length), facts.slice(parent.length), options);
  const outcome =
    verdict.status === 'valid'
      ? t('成立', 'Holds')
      : verdict.status === 'empty'
        ? t('题设冲突', 'Conflicting premises')
        : t('有反例', 'Counterexample') + ' · ' + pointText(verdict.point);
  const claim =
    t('仅凭题设核对本段目标', 'Goal from its own premises') +
    ' · ' +
    statement.targets.map(s => s.text).join(' ∧ ') +
    ' · ' +
    outcome;
  const values: Record<string, string> = {};
  for (const name of lemma.names) {
    const value =
      selected?.[name] ??
      (options.includes(name) ? name : lemma.names.length === 1 && options.length === 1 ? options[0] : '');
    if (value && options.includes(value)) values[name] = value;
  }
  const substitution = { names: lemma.names, options, values };
  const summary = { claim, claimFails: verdict.status !== 'valid', substitution };
  if (lemma.names.some(name => !values[name]))
    return {
      ...summary,
      status: 'mapping',
      lines: [t('请核实每个引理变量在本段对应哪个字母。', 'Choose the local symbol for each source variable.')],
    };
  const caseLines: string[] = [];
  if (u.endpoint) {
    const { strict, equality, condition } = u.endpoint;
    const weak = comparison(strict.text.replace(strict.operator, strict.operator === '>' ? '≥' : '≤'))!;
    const given = facts.slice(0, parent.length);
    if (
      given.length >= 8 ||
      variables([...facts, target, strict]).length > 3 ||
      decide(given, [weak]).status !== 'valid' ||
      decide([...given, equality], [target]).status !== 'valid'
    )
      return {
        ...summary,
        status: 'manual',
        lines: [t('请核实分支覆盖及等号处的推导。', 'Check case coverage and the endpoint argument.')],
      };
    parent.push(condition);
    caseLines.push(
      t('由原题设得 ', 'Original premises imply ') + weak.text,
      t('等号处另证 · ', 'Endpoint checked separately · ') + equality.text + ' ⇒ ' + target.text,
    );
  }
  const app = checkLemma(
    context,
    { excerpt: '', manual: source.at.start, mapping: values, assumptions: parent.map(c => c.at.start) },
    t,
  );
  if (typeof app === 'string') return { ...summary, status: 'manual', lines: [app] };
  const lines = [
    ...caseLines,
    (u.endpoint ? t('严格分支', 'Strict case') : t('本段题设', 'Premises')) +
      ' · ' +
      (app.given.map(c => c.text).join(' ∧ ') || '∅'),
  ];
  const requirement =
    app.status === 'missing' || app.status === 'conflict'
      ? app.conditions
          .filter(c => c.status !== 'met')
          .map(c => c.term.text)
          .join(' ∧ ')
      : undefined;
  if (lemma.names.length) lines.push(t('代入', 'Substitution') + ' · ' + mappingText(app));
  for (const c of app.conditions) {
    lines.push(c.term.text + ' · ' + conditionTitle(c.status, t));
    if (c.status !== 'met') lines.push(...c.lines);
  }
  if (app.status === 'sourceEmpty' || app.status === 'sourceFalse') lines.push(...app.source.lines);
  if (app.status === 'mismatch') lines.push(...app.link.lines);
  if (app.status === 'ready') {
    const conclusions = app.conclusions.map(c => c.text).join(' ∧ ');
    if (conclusions !== app.goal.text) lines.push(conclusions + ' ⇒ ' + app.goal.text);
  }
  return { ...summary, status: app.status, lines, requirement, application: app };
}

export function citationGraph(d: Draft) {
  const outgoing = new Map<string, Use[]>();
  for (const u of d.uses) {
    const list = outgoing.get(u.from) ?? [];
    list.push(u);
    outgoing.set(u.from, list);
  }
  return outgoing;
}

// Walk outgoing citations. A failed application affects downstream proofs,
// even when another branch reaches the same statement by a shorter route.
function trace(d: Draft, root: string, t: Translate, overrides: Substitutions) {
  const paths = new Map<string, string[]>([[root, [root]]]);
  const outgoing = citationGraph(d);
  for (const [key, path] of paths) {
    for (const { owner } of outgoing.get(key) ?? [])
      if (!paths.has(owner.key)) paths.set(owner.key, [...path, owner.key]);
  }
  const rows = d.uses
    .filter(u => paths.has(u.from))
    .map(u => {
      const assessment = assessCitation(d, u, t, overrides[u.at.start]);
      const route = [...paths.get(u.from)!, u.owner.key].map(k => d.byKey.get(k)?.name ?? k);
      return { u, route, direct: u.from === root, ...assessment };
    });
  propagateIssues(rows, outgoing);
  return rows;
}

export function propagateIssues(
  rows: (Assessment & { u: Use; route: string[] })[],
  outgoing: Map<string, Use[]>,
  unresolved?: Statement,
) {
  const affected = new Map<string, string[]>();
  if (unresolved) affected.set(unresolved.key, [unresolved.name]);
  for (const row of rows) if (row.status !== 'ready' || row.claimFails) affected.set(row.u.owner.key, row.route);
  for (const [key, route] of affected) {
    for (const u of outgoing.get(key) ?? [])
      if (!affected.has(u.owner.key)) affected.set(u.owner.key, [...route, u.owner.name]);
  }
  for (const row of rows) {
    const prior = affected.get(row.u.from);
    if (row.status === 'ready' && prior) {
      row.status = 'upstream';
      row.route = [...prior, row.u.owner.name];
    }
  }
}
type Checked = ReturnType<typeof trace>[number];
function describe(row: Checked, t: Translate) {
  return locationText(row.u.at) + ' · ' + citationLabel(row.status, t);
}
function pair(current: Checked[], earlier: Checked[]) {
  const unique = (row: Checked, rows: Checked[]) => {
    const same = rows.filter(x => x.u.owner.key === row.u.owner.key && x.u.from === row.u.from);
    if (same.length === 1) return same[0];
    const hits = same.filter(x => x.u.goal && x.u.goal.text === row.u.goal?.text);
    if (hits.length === 1) return hits[0];
  };
  // Only mutual matches are safe when a proof cites a source more than once.
  const taken = new Set<Checked>();
  const rows = current.map(row => {
    const candidate = unique(row, earlier);
    const prior = candidate && unique(candidate, current) === row ? candidate : undefined;
    if (prior) taken.add(prior);
    return { ...row, prior };
  });
  return { rows, unmatched: earlier.filter(x => !taken.has(x)) };
}
function sameSymbols(row: Checked, prior?: Checked) {
  const a = row.substitution,
    b = prior?.substitution;
  return !!(
    a &&
    b &&
    row.u.goal?.text === prior?.u.goal?.text &&
    a.names.join() === b.names.join() &&
    a.options.join() === b.options.join()
  );
}
export function reviewImpact(index: Index, key: string, overrides: Substitutions, t: Translate) {
  const root = index.roots.find(r => r.key === key);
  if (!root) throw Error('Unknown source');
  const current = trace(index.current, key, t, overrides),
    previous = index.old ? trace(index.old, key, t, {}) : [];
  let paired = pair(current, previous);
  if (index.old && Object.keys(overrides).length) {
    const earlier: Substitutions = {};
    for (const row of paired.rows) {
      const mapping = overrides[row.u.at.start];
      if (mapping && row.prior && sameSymbols(row, row.prior)) earlier[row.prior.u.at.start] = mapping;
    }
    if (Object.keys(earlier).length) paired = pair(current, trace(index.old, key, t, earlier));
  }
  const { rows, unmatched } = paired;
  const direct = rows.filter(x => x.direct).length;
  const needsReview = rows.filter(x => x.status !== 'ready' || x.claimFails).length;
  const counts = { direct, indirect: rows.length - direct, needsReview, unmatched: unmatched.length };
  const summary = [
    t('直接引用', 'Direct') + ' ' + direct,
    t('间接引用', 'Indirect') + ' ' + counts.indirect,
    t('需复核', 'Review') + ' ' + needsReview,
  ];
  if (unmatched.length) summary.push(t('上版未配对', 'Unmatched earlier') + ' ' + unmatched.length);
  const entries = rows.map(row => {
    const before = row.prior ? describe(row.prior, t) : t('未配对', 'Unmatched');
    return {
      ...row,
      heading: row.route.join(' → '),
      sameSymbols: sameSymbols(row, row.prior),
      title: citationLabel(row.status, t),
      change: index.old ? before + ' → ' + describe(row, t) : describe(row, t),
      priorLines: row.prior ? [...row.prior.lines, ...(row.prior.claim ? [row.prior.claim] : [])] : [],
    };
  });
  const earlier = unmatched.map(row => row.route.join(' → ') + ' · ' + describe(row, t));
  const statement = (s?: Statement) => (s ? locationText(s.at) + ' · ' + s.formula : t('未找到来源', 'Source missing'));
  const before = index.old ? statement(root.before) : undefined;
  const now = statement(root.now);
  const note = t(
    '只核对 proof 内的明确引用。按所列变量对应和本段题设验算，另请核实前文约定、证明中间步与文字条件。',
    'Checks explicit citations in proofs using the displayed substitution and local premises. Review standing assumptions, intermediate steps and prose separately.',
  );
  const attention = entries
    .filter(item => item.status !== 'ready' || item.claimFails)
    .map(item => {
      const title = item.status === 'ready' ? t('本段目标待核', 'Review the stated goal') : item.title;
      const text = [locationText(item.u.at), item.u.owner.name, title, item.requirement].filter(Boolean).join(' · ');
      return { at: item.u.at, text };
    });
  return { root, counts, summary: summary.join(' · '), before, now, entries, earlier, note, attention };
}
export type Impact = ReturnType<typeof reviewImpact>;
export function impactReport(v: Impact, t: Translate) {
  const rows = ['# ' + t('引理改动影响', 'Citation impact') + ' · ' + v.root.name, '', v.summary, ''];
  if (v.attention.length) rows.push(...v.attention.map(x => '- ' + x.text), '');
  if (v.before) rows.push(t('上版', 'Earlier') + ' · ' + v.before);
  rows.push(t('本稿', 'Current') + ' · ' + v.now, '', v.note);
  for (const item of v.entries) {
    const goal = item.u.goal;
    rows.push('', '## ' + item.heading, item.change);
    if (goal) rows.push(locationText(goal.at) + ' · ' + goal.text);
    if (item.priorLines.length)
      rows.push('', t('上版依据', 'Earlier evidence'), ...item.priorLines, '', t('本稿依据', 'Current evidence'));
    rows.push(...item.lines);
    if (item.claim) rows.push(item.claim);
  }
  if (v.earlier.length)
    rows.push('', '## ' + t('上版引用在本次范围中未配对', 'Earlier uses unmatched in this trace'), ...v.earlier);
  return rows.join('\n') + '\n';
}

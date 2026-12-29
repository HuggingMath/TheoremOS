import { decide, evaluate, extendPoint, pointText, variables, type Comparison } from './affine';
import { auditArgument, factLines } from './argument';
import { label } from './argumentEvidence';
import { premiseStatus } from './assumptions';
import { directLines } from './lemmaConclusions';
import { trace, traceText, type ChainReview } from './chainRepair';
import type { Translate } from './frame';
import { applicationTitle, checkLemma, conditionTitle, mappingText, type Application } from './lemmaApplication';
import { citationContext, lemmaCatalog, readLemma } from './lemmaSource';
import { linearClause } from './selectedConditions';
import { pairChoices, type Clause } from './stepPair';
import { proofLines, type Feedback } from './stepQuestion';
import { locationText, siteOf, type Origin, type Reading } from './texProof';

export const recheckSample = [
  'Throughout this section assume $s > -1$.',
  '\\begin{lemma}[Lemma 2.1]\\label{lem:positive}',
  'If $u > -1$, then $1+u > 0$.',
  '\\end{lemma}',
  '\\begin{theorem}',
  'If $s\\geq -1$ and $s\\leq 1$, then $\\frac{1+s}{2}\\geq 0$.',
  '\\end{theorem}',
  '\\begin{proof}',
  'Clearly, $1+s>0$.',
  'Hence $\\frac{1+s}{2}\\geq 0$.',
  '\\end{proof}',
].join('\n');

export type RecheckInput =
  | { kind: 'lines'; lines: number[] }
  | { kind: 'context'; start: number }
  | { kind: 'typed'; text: string }
  | { kind: 'omitted' }
  | { kind: 'lemma'; start: number; mapping: Record<string, string>; also?: number };
const position = ({ line, column }: Origin) => ({ line, column });
const atIssue = (r: Reading) => {
  const step = r.audit.first!.step;
  return step.final ? r.targets[0]! : siteOf(r, step.line);
};

// Limit the catalogue to source preceding the disputed step. Only verified
// earlier steps of this proof carry the same force as its premises.
export function recheckOptions(v: ChainReview) {
  const { r } = v,
    first = r.audit.first;
  if (!first || first.evidence?.verdict.status !== 'false') return;
  const step = first.step;
  const facts = factLines(r.audit.draft).filter(f => f.line < step.line);
  const local = facts.filter(f => !step.refs.includes(f.line));
  const goal: Clause = { at: atIssue(r), text: step.goals[0]!.text, scope: 0 };
  const ctx = citationContext(r.source, [goal], goal);
  const clauses = facts.map(f => ({ at: siteOf(r, f.line), text: f.claim.text, scope: 0 }));
  const context = {
    ...ctx,
    cutoff: r.block.start,
    parent: clauses,
    local: [],
    refs: ctx.refs.filter(ref => ref.type === 'number' || ctx.blocks?.some(b => b.label === ref.key)),
  };
  const catalog = step.goals.length === 1 ? lemmaCatalog(context, '') : undefined;
  const earlier = ctx.text.slice(0, r.block.start);
  const proofRanges = [...earlier.matchAll(/\\begin\s*\{proof\*?\}[\s\S]*?\\end\s*\{proof\*?\}/gu)];
  // A free-standing comparison is offered only as a conditional reading.
  // Keep earlier statements, their assumptions, and proof bodies out of it.
  const standing = ctx.blocks
    ? pairChoices(earlier).filter(
        c =>
          !ctx.blocks!.some(b => b.at.start <= c.at.start && b.at.end > c.at.start) &&
          !proofRanges.some(p => p.index <= c.at.start && p.index + p[0].length > c.at.start) &&
          !!linearClause(c.text),
      )
    : [];
  return {
    v,
    first,
    point: first.evidence.verdict.point,
    facts,
    local,
    standing,
    context,
    lemmas: catalog?.options ?? [],
  };
}
export type RecheckOptions = NonNullable<ReturnType<typeof recheckOptions>>;
export function selectedLemma(o: RecheckOptions, start: number) {
  const selected = o.lemmas.find(b => b.at.start === start);
  if (selected) return readLemma(o.context, '', start);
}
type Outcome = 'supported' | 'conditional' | 'omitted' | 'conflict' | 'stands' | 'replacement' | 'unavailable';
const outcomeNames: Record<Outcome, [string, string]> = {
  supported: ['撤回本步的依据不足判断', 'This step now has sufficient support'],
  conditional: ['在补充条件下，本步成立', 'This step follows under the added assumption'],
  omitted: ['前文足以推出本步，记录为有意省略', 'Earlier facts suffice. Omission recorded as intentional'],
  conflict: ['补充条件与原题设冲突，暂停判断', 'Added assumption conflicts with the premises. Review paused'],
  stands: ['保留原判断，原反例仍有效', 'Original finding stands. The same counterexample works'],
  replacement: ['原反例已排除，仍有另一反例', 'Original point excluded. Another counterexample remains'],
  unavailable: ['这条引理尚不能支持本步', 'This lemma cannot yet justify the step'],
};

export function recheckStep(o: RecheckOptions, input: RecheckInput, t: Translate) {
  const { v, first, point, local, standing, context, facts } = o;
  const { r } = v,
    draft = r.audit.draft,
    step = first.step;
  const stale = t('请重新选择当前缺口之前的依据。', 'Choose evidence preceding this issue again.');
  let lemma: Application | undefined, addition: Comparison | undefined, source: Origin | undefined;
  const extraSite = input.kind === 'lemma' ? standing.find(c => c.at.start === input.also) : undefined;
  let lines: number[] = [];
  if (input.kind === 'lines') {
    lines = local.filter(f => input.lines.includes(f.line)).map(f => f.line);
    if (!lines.length || lines.length !== input.lines.length) return stale;
  } else if (input.kind === 'omitted') {
    lines = local.map(f => f.line);
  } else if (input.kind === 'lemma') {
    if (!o.lemmas.some(b => b.at.start === input.start)) return stale;
    if (input.also !== undefined && !extraSite) return stale;
    if (extraSite) addition = linearClause(extraSite.text);
    const parent = extraSite ? [...context.parent, extraSite] : context.parent;
    const result = checkLemma(
      { ...context, parent },
      { excerpt: '', manual: input.start, assumptions: parent.map(c => c.at.start), mapping: input.mapping },
      t,
    );
    if (typeof result === 'string') return result;
    lemma = result;
    source = result.lemma.at;
    if (result.status === 'ready') {
      const used = result.conditions.flatMap(c => c.used);
      lines = local.filter(f => used.some(c => c.at === siteOf(r, f.line))).map(f => f.line);
    }
  } else {
    const clause = input.kind === 'context' ? standing.find(c => c.at.start === input.start) : undefined;
    if (input.kind === 'context' && !clause) return stale;
    const term = linearClause(input.kind === 'typed' ? input.text.trim() : clause!.text);
    if (!term) return t('请填入一条实数线性比较式。', 'Enter a single real linear comparison.');
    addition = term;
    source = clause?.at;
  }
  const terms = facts.filter(f => lines.includes(f.line)).map(f => f.claim);
  if (addition) terms.push(addition);
  const names = variables([...draft.premises.map(f => f.claim), ...draft.inferences.flatMap(s => s.goals), ...terms]);
  if (names.length > 3 || (addition && factLines(draft).length >= 8))
    return t(
      '补入后限三个实变量，前提和证明行合计至多八项。',
      'Use at most three variables and eight premises and proof rows after adding context.',
    );
  // The extra premise is available at the challenged inference only. Downstream
  // steps retain their declared references. Zero denotes this hypothetical row.
  const premises = addition ? [...draft.premises, { line: 0, claim: addition }] : draft.premises;
  const refs = [...step.refs, ...lines, ...(addition ? [0] : [])];
  const inferences = draft.inferences.map(s => (s === step ? { ...s, refs } : s));
  const audit = auditArgument({ ...draft, premises, inferences, names });
  const after = { ...r, audit };
  const row = audit.rows.find(j => j.step.line === step.line);
  const path = trace(after, v.required);
  const retained = extendPoint(terms, point);
  const assumptions = facts.map(f => f.claim);
  const implied = addition ? decide(assumptions, [addition], names).status === 'valid' : true;
  function outcome(): Outcome {
    if (audit.theorem.verdict.status === 'empty') return 'conflict';
    if (lemma && lemma.status !== 'ready') return 'unavailable';
    if (row?.status !== 'valid') return retained ? 'stands' : 'replacement';
    if (input.kind === 'omitted') return 'omitted';
    return implied ? 'supported' : 'conditional';
  }
  const status = outcome();
  const evidence = lines.map(id => locationText(siteOf(r, id)) + ' ' + siteOf(r, id).text);
  const conditionSite = extraSite?.at ?? source;
  if (addition) evidence.push((conditionSite ? locationText(conditionSite) : t('手填', 'Typed')) + ' ' + addition.text);
  if (input.kind === 'omitted')
    evidence.unshift(
      t('作者有意省略，按全部可信前文核对。', 'Intentional omission. Check all justified earlier lines.'),
    );
  if (lemma) {
    evidence.push(
      locationText(lemma.lemma.at) + ' · ' + mappingText(lemma),
      lemma.lemma.quote,
      applicationTitle(lemma.status, t),
    );
    for (const condition of lemma.conditions) {
      evidence.push(condition.term.text + ' · ' + conditionTitle(condition.status, t), ...condition.lines);
    }
    if (lemma.status === 'sourceFalse' || lemma.status === 'sourceEmpty') evidence.push(...lemma.source.lines);
    if (lemma.status === 'mismatch') evidence.push(...lemma.link.lines);
  }
  const replay = [pointText(point)];
  for (const g of step.goals) {
    const test = evaluate(g, point)!;
    if (!test.ok) replay.push(g.text + ' → ' + test.values + t(' · 不成立', ' · fails'));
  }
  for (const term of terms) {
    const value = evaluate(term, retained ?? point);
    replay.push(
      term.text +
        ' → ' +
        (value
          ? value.values + ' · ' + (value.ok ? t('满足', 'holds') : t('违反', 'fails'))
          : t('固定旧取值后无解', 'No extension of the original point')),
    );
  }
  if (retained && Object.keys(retained).length > Object.keys(point).length)
    replay.push(t('补全取值', 'Extended point') + ' · ' + pointText(retained));
  replay.push(
    retained
      ? t('原取值仍适用于本步所用的依据。', 'The original point still fits the evidence for this step.')
      : t('这组取值违反补入的依据。', 'This point violates the added evidence.'),
  );
  const finding: string[] = [];
  if (addition)
    finding.push(
      implied
        ? t('本段前文已能推出这条条件。', 'Earlier lines already imply this condition.')
        : t(
            '需作者确认这条条件在本段适用。原陈述仍按原有题设核对。',
            'Confirm that this condition applies here. The original statement retains its own assumptions.',
          ),
    );
  if (input.kind === 'omitted' && status !== 'omitted')
    finding.push(t('已记录省略意图，仍需数学依据。', 'Omission noted. Mathematical support is still needed.'));
  if (lemma && lemma.status !== 'ready')
    finding.push(
      t(
        '引理适用性待核实。下方只用已接纳的条件复查。',
        'Lemma application unresolved. The check below uses only the admitted conditions.',
      ),
    );
  if (row?.evidence) {
    const proof = step.goals.length === 1 ? directLines(row.evidence, step.goals[0]!, t) : proofLines(row.evidence, t);
    finding.push(...proof);
  }
  if (row?.status === 'gap')
    finding.push(
      t(
        '仅凭本次引用仍推不出该步，另有可用前文。',
        'The current citations still fall short. More context is available.',
      ),
    );
  if (status === 'conflict') finding.push(...proofLines(audit.theorem, t));
  const states = audit.rows.map(j => {
    const at = j.step.final ? r.targets[0]! : siteOf(r, j.step.line);
    return {
      at,
      text:
        (j.step.final ? t('收尾 → ', 'Closing → ') : '') +
        locationText(at) +
        ' ' +
        j.step.goals.map(g => g.text).join(' ∧ ') +
        ' · ' +
        label(j.status, t),
    };
  });
  const summary =
    traceText(after, path, t) +
    (path.status === 'complete' && v.required.length
      ? t('推导用到了全部勾选式。', ' The proof uses all required steps.')
      : '');
  const subsequent =
    audit.first?.evidence && audit.first.step.line !== step.line ? proofLines(audit.first.evidence, t) : [];
  const firstAfter = audit.first ? atIssue(after) : undefined;
  const record = {
    version: 'theoremos.recheck.1',
    passage: r.which + 1,
    at: position(atIssue(r)),
    kind: input.kind,
    evidence: lines.map(id => position(siteOf(r, id))),
    source: source ? position(source) : null,
    also: extraSite ? position(extraSite.at) : null,
    lemma: lemma?.status ?? null,
    required: v.required.map(id => position(siteOf(r, id))),
    before: first.status,
    originalGoal: r.audit.theorem.verdict.status,
    point: retained ? 'retained' : 'excluded',
    outcome: status,
    after: row?.status ?? null,
    goal: audit.theorem.verdict.status,
    chain: path.status,
    next: firstAfter ? position(firstAfter) : null,
    rows: audit.rows.map(j => j.status),
  };
  const original =
    locationText(atIssue(r)) + ' ' + step.goals.map(g => g.text).join(' ∧ ') + ' · ' + label(first.status, t);
  const beforeGiven =
    t('原判断所用依据', 'Original evidence') + ' · ' + (first.evidence!.given.map(c => c.text).join(' ∧ ') || '∅');
  const goal =
    (addition ? t('加入条件后检查目标', 'Goal with added assumption') : t('目标', 'Goal')) +
    ' · ' +
    draft.goals.map(g => g.text).join(' ∧ ') +
    ' · ' +
    premiseStatus(audit.theorem.verdict.status, t);
  return {
    record,
    requested: v.required.map(id => locationText(siteOf(r, id)) + ' ' + siteOf(r, id).text),
    original,
    beforeGiven,
    evidence,
    replay,
    title: t(...outcomeNames[status]),
    finding,
    goal,
    summary,
    subsequent,
    states,
  };
}
export type Rechecked = Exclude<ReturnType<typeof recheckStep>, string>;
export function recheckFeedback(result: Rechecked, example: boolean, feedback: Feedback | null) {
  return JSON.stringify({ ...result.record, example, feedback }, null, 2) + '\n';
}
export function recheckReport(x: Rechecked, t: Translate) {
  const lines = ['# ' + t('对原判断提出异议', 'Reconsider a finding'), '', x.original, x.beforeGiven, ''];
  function section(title: string, items: string[]) {
    lines.push('## ' + title, '', ...items.map(s => '    ' + s.replaceAll('\n', '\n    ')), '');
  }
  if (x.requested.length) section(t('必须经过', 'Required steps'), x.requested);
  section(t('作者指出的依据', 'Evidence supplied by the author'), x.evidence);
  section(t('重验原反例', 'Replay the original counterexample'), x.replay);
  section(x.title, x.finding);
  section(t('逐步复查', 'Recheck the proof'), [x.goal, x.summary, ...x.subsequent, ...x.states.map(s => s.text)]);
  lines.push(
    t(
      '复查针对本次选定的依据。前文约定与手填条件的适用范围由作者核定。原稿保留原文。',
      'This review uses the selected evidence. The author determines the scope of any extra assumptions. The original draft is preserved.',
    ),
    '',
  );
  return lines.join('\n');
}

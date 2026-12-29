import { z } from 'zod';
import { premiseStatus } from './assumptions';
import { linearClause } from './selectedConditions';
import { evaluate, pointText } from './affine';
import { reviewChain, traceText, writtenSteps, type ChainReview } from './chainRepair';
import {
  recheckOptions,
  recheckSample,
  recheckStep,
  type Rechecked,
  type RecheckInput,
  type RecheckOptions,
} from './chainRecheck';
import type { Translate } from './frame';
import { textDigest } from './paperPeer';
import { maskComments, maxSource } from './paperTex';
import { audienceName, audiences, type Audience } from './texAuthor';
import {
  locationText,
  origin,
  readManuscript,
  readTex,
  siteOf,
  type Origin,
  type Reading,
  type TexBlock,
} from './texProof';

const id = z.number().int().min(1).max(8);
const offset = z.number().int().nonnegative().max(maxSource);
const variable = z.string().regex(/^[a-z]$/u);
const evidence = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('lines'), lines: z.array(id).min(1).max(8) }).strict(),
  z.object({ kind: z.literal('context'), start: offset }).strict(),
  z.object({ kind: z.literal('omitted') }).strict(),
  z.object({ kind: z.literal('typed'), text: z.string().min(1).max(maxSource) }).strict(),
  z
    .object({ kind: z.literal('lemma'), start: offset, mapping: z.record(variable, variable), also: offset.optional() })
    .strict(),
]);
const data = z
  .object({
    version: z.literal('theoremos.intent.1'),
    source: z.string().min(1).max(maxSource),
    which: offset,
    required: z.array(id).max(8),
    request: evidence.nullable(),
    audience: z.enum(audiences),
  })
  .strict();
const record = z.object({ intent: data, digest: z.string().regex(/^[a-f0-9]{64}$/u) }).strict();
export type Choice = { required: number[]; request: RecheckInput | null; audience: Audience };
export type Intent = { review: ChainReview; choice: Choice };

// The checksum covers the source and the author's choices. Neither verdicts
// nor offsets into a future draft are accepted from disk.
export async function saveIntent({ review, choice }: Intent) {
  const { source, which } = review.r;
  const intent = data.parse({ version: 'theoremos.intent.1', source, which, ...choice });
  const digest = await textDigest(JSON.stringify(intent));
  return JSON.stringify({ intent, digest }, null, 2) + '\n';
}
export async function readIntent(text: string): Promise<Intent> {
  const { intent, digest } = record.parse(JSON.parse(text.replace(/^\uFEFF/u, '')));
  if ((await textDigest(JSON.stringify(intent))) !== digest || intent.source.includes('\0'))
    throw Error('invalid intent');
  const { source, which, required, request, audience } = intent;
  const r = readTex(source, which).reading;
  if (!r) throw Error('proof missing');
  const review = reviewChain(r, required);
  if (request) {
    const o = recheckOptions(review);
    if (!o || typeof recheckStep(o, request, s => s) === 'string') throw Error('invalid evidence');
    if (request.kind === 'lemma' && Object.values(request.mapping).some(v => !r.audit.draft.names.includes(v)))
      throw Error('invalid substitution');
  }
  return { review, choice: { required: review.required, request, audience } };
}

const clean = (s: string) => maskComments(s).replace(/\s+/gu, ' ').trim();
function statement(source: string, b: TexBlock) {
  return clean(source.slice(b.start, b.split));
}
function proof(r: Reading) {
  return clean(r.source.slice(r.block.split, r.block.end));
}
function target(r: Reading) {
  return r.targets.map(x => x.text).join(' ∧ ');
}
function heading(source: string, b: TexBlock) {
  const label = /^\s*\\label\s*\{([\w:./-]+)\}/u.exec(maskComments(source.slice(b.statement, b.split)))?.[1];
  return label ? '#' + label : b.title ? '[' + clean(b.title) + ']' : '';
}
// Ignore unrelated paired proofs before the selected passage, but retain
// prose, section boundaries, declarations and free-standing hypotheses.
function scope(r: Reading, blocks: TexBlock[]) {
  let start = 0,
    text = '';
  for (const b of blocks.slice(0, r.which)) {
    const close = /^\\end\s*\{proof\*?\}/u.exec(r.source.slice(b.end));
    if (
      !close ||
      /\\(?:chapter|(?:sub)*section|part|include|newcommand)\b/u.test(maskComments(r.source.slice(b.start, b.end)))
    )
      continue;
    text += r.source.slice(start, b.start) + '\n';
    start = b.end + close[0].length;
  }
  return clean(text + r.source.slice(start, r.block.start));
}
type Manuscript = ReturnType<typeof readManuscript>;
function matchProof(old: Reading, source: string, doc: Manuscript) {
  const before = readTex(old.source, old.which).blocks;
  const current = doc.passages[0]!.blocks;
  const name = heading(old.source, old.block);
  const key = statement(old.source, old.block);
  function matches(s: string, blocks: TexBlock[]) {
    return blocks.filter(b => b.kind === old.block.kind && (name ? heading(s, b) === name : statement(s, b) === key));
  }
  const hits = matches(source, current);
  if (matches(old.source, before).length !== 1 || hits.length > 1) return { reason: 'ambiguous' as const };
  // A unique goal can anchor a *comparison* of an edited anonymous statement.
  // It never authorizes carrying choices to that statement.
  if (!hits.length && !name) {
    const candidates = doc.passages.flatMap(p =>
      p.reading && p.reading.block.kind === old.block.kind && target(p.reading) === target(old)
        ? [p.reading.block]
        : [],
    );
    if (candidates.length > 1) return { reason: 'ambiguous' as const };
    hits.push(...candidates);
  }
  if (!hits.length) return { reason: 'missing' as const };
  const passage = doc.passages[current.indexOf(hits[0]!)];
  if (!passage?.reading) return { reason: 'unreadable' as const };
  const r = passage.reading;
  return {
    r,
    sameStatement: statement(source, r.block) === key,
    oldScope: scope(old, before),
    newScope: scope(r, current),
  };
}
function ids(r: Reading, steps: boolean) {
  return steps ? writtenSteps(r).map(x => x.line) : r.audit.draft.premises.map(f => f.line);
}
function matchLine(old: Reading, r: Reading, n: number) {
  const f = siteOf(old, n),
    step = ids(old, true).includes(n);
  function candidates(x: Reading) {
    return ids(x, step).filter(i => {
      const s = siteOf(x, i);
      return s.text === f.text && s.label === f.label;
    });
  }
  // The same formula can occur twice. In an unchanged proof its ordinal
  // within that proof is meaningful even after a move to another page.
  if (
    statement(r.source, r.block) === statement(old.source, old.block) &&
    proof(old) === proof(r) &&
    candidates(r).includes(n)
  )
    return n;
  const next = candidates(r);
  if (candidates(old).length === 1 && next.length === 1) return next[0];
}
function issue(o: RecheckOptions) {
  const { step } = o.first,
    r = o.v.r;
  return step.final ? r.targets[0]! : siteOf(r, step.line);
}
function sameIssue(a: RecheckOptions, b: RecheckOptions) {
  if (a.first.step.final || b.first.step.final)
    return a.first.step.final && b.first.step.final && target(a.v.r) === target(b.v.r);
  return matchLine(a.v.r, b.v.r, a.first.step.line) === b.first.step.line;
}

type Row = { label: string; before: string; after: string; at?: Origin; changed: boolean };
function row(label: string, old: Origin | undefined, a: string, at?: Origin, b?: string): Row {
  const show = (p: Origin | undefined, s: string) => (p ? locationText(p) + ' ' + s : s);
  return { label, before: show(old, a), after: show(at, b ?? '—'), at, changed: a !== b };
}
function remap(
  input: RecheckInput,
  a: RecheckOptions,
  b: RecheckOptions | undefined,
  rows: Row[],
  t: Translate,
): RecheckInput | undefined {
  const old = a.v.r;
  if (input.kind === 'omitted' || input.kind === 'typed') {
    const text = input.kind === 'omitted' ? t('有意省略', 'Intentional omission') : input.text;
    rows.push(row(t('作者说明', 'Author note'), undefined, text, undefined, text));
    return input;
  }
  if (input.kind === 'lines') {
    const lines: number[] = [];
    for (const n of input.lines) {
      const id = b && matchLine(old, b.v.r, n);
      const at = id && b?.local.some(x => x.line === id) ? siteOf(b.v.r, id) : undefined;
      const prior = siteOf(old, n);
      rows.push(row(t('补用依据', 'Additional fact'), prior, prior.text, at, at?.text));
      if (id && at) lines.push(id);
    }
    if (lines.length === input.lines.length) return { kind: 'lines', lines };
    return;
  }
  const start = input.kind === 'context' ? input.start : input.also;
  let also: number | undefined;
  if (start !== undefined) {
    const prior = a.standing.find(c => c.at.start === start)!;
    const matches = b?.standing.filter(c => c.text === prior.text) ?? [];
    const unique = matches.length === 1 && a.standing.filter(c => c.text === prior.text).length === 1;
    const at = unique ? matches[0] : b?.standing.length === 1 ? b.standing[0] : undefined;
    const condition = row(
      t('前文条件', 'Standing assumption'),
      prior.at,
      linearClause(prior.text)!.text,
      at?.at,
      at && linearClause(at.text)!.text,
    );
    condition.changed = !unique;
    rows.push(condition);
    if (unique) also = at!.at.start;
  }
  if (input.kind === 'context') return also === undefined ? undefined : { kind: 'context', start: also };
  const prior = a.lemmas.find(l => l.at.start === input.start)!;
  const quote = (r: Reading, at: Origin) => clean(r.source.slice(at.start, at.end));
  const key = quote(old, prior.at);
  const candidates = (o: RecheckOptions) =>
    o.lemmas.filter(l =>
      prior.label ? l.label === prior.label : prior.title ? l.title === prior.title : quote(o.v.r, l.at) === key,
    );
  const hits = b ? candidates(b) : [];
  const found = hits.length === 1 && candidates(a).length === 1 ? hits[0] : undefined;
  const label =
    t('引理', 'Lemma') +
    ' · ' +
    Object.entries(input.mapping)
      .map(([u, v]) => u + ' → ' + v)
      .join(', ');
  const result = row(label, prior.at, key, found?.at, found && b ? quote(b.v.r, found.at) : undefined);
  rows.push(result);
  if (!found || (start !== undefined && also === undefined)) return;
  return { ...input, start: found.at.start, also };
}

const labels = {
  ambiguous: ['证明有重名或重复，请手动定位', 'More than one proof matches. Locate the proof manually'],
  missing: ['没有找到上版证明，请核对标题和陈述', 'Proof missing. Check the heading and statement'],
  unreadable: ['新稿暂时无法逐步核对', 'This proof cannot be checked in the new draft'],
  changed: ['依据或推导有变化，请重新确认', 'Evidence or reasoning changed. Review again'],
  fixed: ['新稿已补足这一步，原证明可以推到目标', 'This step now follows in the draft through to the goal'],
  different: ['首处疑点已改变，请查看新位置', 'The first issue moved to a different step'],
  pending: ['重算后仍有待核对的步骤', 'The recheck still has an open issue'],
  conditional: ['在所选条件下成立，请确认条件仍适用', 'Verified under the selected condition. Confirm its scope'],
  verified: ['已找回作者选择，重算通过', 'Author choices matched and verified again'],
} as const;
export type IntentComparison = {
  status: keyof typeof labels;
  title: string;
  previous: string;
  current: string;
  audience: string;
  rows: Row[];
  notes: string[];
  which?: number;
  choice?: Choice;
  checkpoints?: Choice;
  result?: Rechecked;
};
function describe(v: ChainReview, check: Rechecked | undefined, t: Translate) {
  const summary = check ? check.title + ' · ' + check.summary : traceText(v.r, v.original, t);
  return 'L' + v.r.block.line + ' · ' + summary;
}
function recheck(o: RecheckOptions | undefined, input: RecheckInput | null | undefined, t: Translate) {
  if (!o || !input) return;
  const check = recheckStep(o, input, t);
  if (typeof check !== 'string') return check;
}
function proofChange(a: Reading, b: Reading, t: Translate) {
  const lines = (r: Reading) =>
    r.audit.draft.inferences.map(s => {
      const at = s.final ? r.targets[0]! : siteOf(r, s.line);
      const refs = s.refs.map(n => siteOf(r, n).text).join(', ') || '∅';
      return { at, text: (s.final ? t('收尾 ', 'Closing ') : '') + at.text + ' ← ' + refs };
    });
  const left = lines(a),
    right = lines(b);
  const i = left.findIndex((x, j) => x.text !== right[j]?.text);
  if (i >= 0) return row(t('推导变化', 'Changed inference'), left[i]!.at, left[i]!.text, right[i]?.at, right[i]?.text);
  return row(t('证明文字或引用', 'Proof wording or citations'), undefined, proof(a), undefined, proof(b));
}
export function compareIntent(
  saved: Intent,
  source: string,
  t: Translate,
  doc = readManuscript(source),
): IntentComparison {
  const { review, choice } = saved,
    old = review.r,
    input = choice.request;
  const a = recheckOptions(review);
  const prior = recheck(a, input, t);
  const previous = describe(review, prior, t);
  const rows: Row[] = [],
    notes: string[] = [];
  const audience = audienceName(choice.audience, t);
  function result(status: IntentComparison['status'], current = '—'): IntentComparison {
    const [zh, en] = labels[status];
    return { status, title: t(zh, en), previous, current, audience, rows, notes };
  }
  const match = matchProof(old, source, doc);
  if (!match.r) {
    notes.push(t('上版目标', 'Earlier goal') + ' · ' + target(old));
    return result(match.reason);
  }
  const { r, oldScope, newScope, sameStatement } = match;
  const sameScope = oldScope === newScope;
  const sameProof = proof(old) === proof(r);
  rows.push(row(t('目标', 'Goal'), old.targets[0], target(old), r.targets[0], target(r)));
  if (!sameStatement)
    rows.push(
      row(
        t('定理陈述', 'Statement'),
        origin(old.source, old.block.start, old.block.split),
        statement(old.source, old.block),
        origin(source, r.block.start, r.block.split),
        statement(source, r.block),
      ),
    );
  const required: number[] = [];
  for (const n of review.required) {
    const f = siteOf(old, n),
      id = matchLine(old, r, n);
    if (id) required.push(id);
    const next = id ? siteOf(r, id) : undefined;
    rows.push(row(t('必须经过', 'Required step'), f, f.text, next, next?.text));
  }
  const allRequired = required.length === review.required.length;
  if (!allRequired)
    notes.push(
      t(
        '勾选式有改写、删除或重复，请重新选择。',
        'A required step changed, disappeared or occurs more than once. Select again.',
      ),
    );
  if (!sameProof) rows.push(proofChange(old, r, t));
  const current = reviewChain(r, required),
    b = recheckOptions(current);
  const same = !!(a && b && sameIssue(a, b));
  const resolved = !!(
    input &&
    !r.audit.first &&
    current.original.status === 'complete' &&
    sameStatement &&
    allRequired &&
    a &&
    (a.first.step.final || matchLine(old, r, a.first.step.line))
  );
  if (a || b)
    rows.push(
      row(t('首处疑点', 'First issue'), a && issue(a), a ? issue(a).text : '—', b && issue(b), b ? issue(b).text : '—'),
    );
  if (!sameScope)
    notes.push(
      t(
        '前文或适用范围有变化，请核实本段仍可使用的条件。',
        'Earlier text or scope changed. Check which conditions still apply here.',
      ),
    );
  const evidenceRows: Row[] = [];
  // Once the original issue has gone away, its evidence is no longer
  // selectable. Do not describe that as a deletion from the new source.
  const mapped = input && a && same ? remap(input, a, b, evidenceRows, t) : null;
  const evidenceChanged = evidenceRows.some(item => item.changed);
  rows.push(...evidenceRows);
  if (!sameScope && !evidenceChanged) {
    let first = 0;
    while (first < oldScope.length && oldScope[first] === newScope[first]) first++;
    const excerpt = (s: string) => s.slice(Math.max(0, first - 32), first + 64) || '—';
    rows.push(row(t('前文措辞', 'Earlier wording'), undefined, excerpt(oldScope), undefined, excerpt(newScope)));
  }
  if (input && same && !mapped && sameScope)
    notes.push(
      t(
        '有依据已改变或无法唯一定位。请查对新版原文。',
        'Some evidence changed or cannot be uniquely located. Check the new draft.',
      ),
    );
  const applicable = sameStatement && sameScope && allRequired && !evidenceChanged && (!input || (same && !!mapped));
  const check = applicable ? recheck(b, mapped, t) : undefined;
  const available = applicable && (!input || !!check);
  notes.push(
    t('新稿题设对目标', 'Goal from current premises') + ' · ' + premiseStatus(r.audit.theorem.verdict.status, t),
  );
  const hadContext = input?.kind === 'context' || (input?.kind === 'lemma' && input.also !== undefined);
  // A sole changed comparison can be explored as a hypothetical premise.
  // Never restore it as an author selection, even if it rules out the witness.
  const hypothetical =
    !check &&
    hadContext &&
    same &&
    a?.standing.length === 1 &&
    b?.standing.length === 1 &&
    a.standing[0]!.text !== b.standing[0]!.text
      ? recheck(b, { kind: 'context', start: b.standing[0]!.at.start }, t)
      : undefined;
  const revisedLemma =
    same && sameStatement && mapped?.kind === 'lemma' && evidenceChanged ? recheck(b, mapped, t) : undefined;
  if (revisedLemma) {
    notes.push(
      t('试用新版引理和上版变量对应', 'Testing the edited lemma with the earlier mapping') + ' · ' + revisedLemma.title,
      ...revisedLemma.evidence,
    );
  } else if (hypothetical)
    notes.push(
      t('单独试用新版前文条件', 'Testing the new standing assumption alone') + ' · ' + hypothetical.title,
      ...hypothetical.replay,
    );
  else if (check) notes.push(...check.replay, ...check.subsequent);
  else if (b) {
    notes.push(t('新稿本步反例', 'Counterexample to the current step') + ' · ' + pointText(b.point));
    for (const goal of b.first.step.goals) {
      const test = evaluate(goal, b.point);
      if (test && !test.ok) notes.push(goal.text + ' → ' + test.values + t(' · 不成立', ' · fails'));
    }
  }
  const chain = check?.record.chain ?? current.original.status;
  function status(): IntentComparison['status'] {
    if (resolved) return 'fixed';
    if (input && b && !same) return 'different';
    if (!available || !sameProof) return 'changed';
    if (chain !== 'complete' || check?.record.outcome === 'unavailable') return 'pending';
    return check?.record.outcome === 'conditional' ? 'conditional' : 'verified';
  }
  const view = result(status(), describe(current, check, t));
  view.which = r.which;
  view.result = check;
  if (available && sameProof) view.choice = { required, request: mapped ?? null, audience: choice.audience };
  if (resolved) view.choice = { required, request: null, audience: choice.audience };
  // The author can retain the selected statements while reconsidering the
  // changed evidence. Opening this review starts without a prior challenge.
  if (!view.choice && sameStatement && allRequired && required.length)
    view.checkpoints = { required, request: null, audience: choice.audience };
  return view;
}
export function intentReport(view: IntentComparison, t: Translate) {
  const quote = (s: string) => s.replace(/\r\n?|\n/gu, ' ');
  return [
    '# ' + t('证明意图对照', 'Proof intent comparison'),
    '',
    view.title,
    '',
    t('读者', 'Readers') + ' · ' + view.audience,
    t('上版', 'Earlier') + ' · ' + view.previous,
    t('新稿', 'Current') + ' · ' + view.current,
    '',
    ...view.rows.map(r => '- ' + r.label + ' · ' + quote(r.before) + ' → ' + quote(r.after)),
    '',
    ...view.notes,
    '',
    t(
      '仅核对提取的实数线性式。外部条件的适用范围由作者确认。',
      'Checks extracted real linear comparisons. The author determines the scope of external assumptions.',
    ),
    '',
  ].join('\n');
}

export const movedSample = [
  '% draft 2',
  '\\begin{lemma}[A separate argument]',
  'If $x>0$, then $x>0$.',
  '\\end{lemma}',
  '\\begin{proof}',
  '$x>0$.',
  '\\end{proof}',
  recheckSample,
].join('\n');
export const relaxedSample = movedSample.replace('$s > -1$', '$s\\geq -1$');
export function intentExample(): Intent {
  const review = reviewChain(readTex(recheckSample).reading!, [3]);
  const options = recheckOptions(review)!;
  const request: RecheckInput = {
    kind: 'lemma',
    start: options.lemmas[0]!.at.start,
    mapping: { u: 's' },
    also: options.standing[0]!.at.start,
  };
  return { review, choice: { required: review.required, request, audience: 'expert' } };
}

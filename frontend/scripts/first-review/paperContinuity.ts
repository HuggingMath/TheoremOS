import { passage, readConditions, withTextConditions } from './paperContext';
import { canChallenge, readChallenge, withChallenge } from './paperChallenge';
import type { Challenge, TextCondition } from './paperTex';
import type { PeerReply } from './paperPeer';
import type { Translate } from './frame';
import {
  choices,
  initialDecision,
  firstPass,
  revised,
  type Case,
  type Decision,
  type Responses,
} from './paperAnalysis';
import { describeMark, markable, validMarks, type Mark } from './paperMarks';
import { scopeLabels } from './paperPremises';
import { latex, maxSource, type Analysis, type Finding, type FunctionScope, type Span, type Words } from './paperTex';

export type ReviewInput = {
  kind: Case;
  source: string;
  independent: boolean;
  analysis: Analysis;
  responses: Responses;
};
type Earlier = { at: Span; decision: Decision; verified?: Finding };
export type Previous = {
  kind: Case;
  source: string;
  independent: boolean;
  scope: FunctionScope;
  marks: Mark[];
  comments: Earlier[];
  peers?: PeerReply[];
  textConditions?: TextCondition[];
  challenge?: Challenge;
  updated?: string;
};

function object(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('record');
}
function isText(s: unknown): s is string {
  return typeof s === 'string' && !s.includes('\0');
}
function anchor(raw: unknown, source: string): Span {
  object(raw);
  const { start, end, text, line } = raw;
  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end <= start ||
    end > source.length ||
    source.slice(start, end) !== text ||
    source.slice(0, start).split(/\r\n?|\n/u).length !== line
  )
    throw Error('location');
  return { start, end, text, line, formula: text };
}
function decision(raw: unknown): Decision {
  object(raw);
  const { choice, note, replacement } = raw;
  if (
    (choice !== undefined && choice !== 'agree' && choice !== 'dispute' && choice !== 'revise') ||
    !isText(note) ||
    !isText(replacement)
  )
    throw Error('decision');
  return { choice, note, replacement };
}
function readMark(raw: unknown, source: string, spans: Map<number, Span>): Mark {
  object(raw);
  const { role, range, symbol, group } = raw;
  if (group !== undefined && (group !== true || role !== 'check')) throw Error('group role');
  const original = anchor(raw.at, source);
  const at = spans.get(original.start);
  if (!at || at.text !== original.text) throw Error('mark location');
  if (role === 'given' || role === 'definition') return { at, role };
  if (role === 'check' && (range === undefined || isText(range)))
    return group ? { at, role, range, group: true } : { at, role, range };
  if (role === 'function' && isText(symbol)) return { at, role, symbol };
  throw Error('role');
}

// Older downloads store decisions by finding index. Recover their original
// anchors first. Array indices and numerical answers never select a new target.
export function readRecord(data: unknown): Previous {
  object(data);
  const { kind, source, independent = false, analysis, responses } = data;
  if (
    (kind !== 'identity' && kind !== 'mesh' && kind !== 'columns') ||
    !isText(source) ||
    source.length > maxSource ||
    typeof independent !== 'boolean' ||
    latex(source).issue
  )
    throw Error('source');
  object(analysis);
  object(responses);
  const { marks: rawMarks = [], findings, functionScope: scope = 'unknown' } = analysis;
  if (
    !Array.isArray(findings) ||
    !Array.isArray(rawMarks) ||
    !Array.isArray(analysis.conditions) ||
    (scope !== 'fixed' && scope !== 'uniform' && scope !== 'unknown')
  )
    throw Error('shape');
  const spans = kind === 'identity' ? markable(source) : latex(source).spans;
  if (
    rawMarks.length > spans.length ||
    (kind !== 'identity' && rawMarks.length) ||
    findings.length > spans.length ||
    (!findings.length && !rawMarks.length)
  )
    throw Error('size');
  const positions = new Map(spans.map(s => [s.start, s]));
  const marks = rawMarks.map(m => readMark(m, source, positions));
  if (!validMarks(marks, spans)) throw Error('mark');
  const base = firstPass(kind, source, independent, marks, scope);
  const textConditions = readConditions(analysis.textConditions, source, new Set(base.findings.map(f => f.at.start)));
  if (kind !== 'identity' && analysis.challenge !== undefined) throw Error('conditions');
  const challenge = readChallenge(analysis.challenge, base);
  const current = withChallenge(withTextConditions(base, textConditions), source, challenge);
  const byStart = new Map(current.findings.map((f, i) => [f.at.start, { f, i }]));
  const locations = findings.map(f => {
    const saved = anchor(f?.at, source);
    const at = positions.get(saved.start);
    if (!at || at.text !== saved.text) throw Error('original formula');
    return at;
  });
  if (new Set(locations.map(at => at.start)).size !== locations.length) throw Error('duplicate');
  if (challenge?.targets.some(start => !locations.some(at => at.start === start))) throw Error('missing target');
  const comments: Earlier[] = [];
  const edits: Responses = {};
  for (const [key, raw] of Object.entries(responses)) {
    const i = Number(key);
    const at = locations[i];
    if (!at || String(i) !== key) throw Error('index');
    const d = decision(raw);
    const row = byStart.get(at.start);
    const matched = row && row.f.at.text === at.text;
    const verified = matched && JSON.stringify(row.f) === JSON.stringify(findings[i]) ? row.f : undefined;
    if (matched) edits[row.i] = d;
    if (d.choice || d.note || d.replacement !== (row?.f.replacement ?? at.text))
      comments.push({ at: matched ? row.f.at : at, decision: d, verified });
  }
  const next = revised(source, current, edits);
  const updated = next && next !== source && next.length <= maxSource ? next : undefined;
  return { kind, source, independent, scope, marks, comments, updated, textConditions, challenge };
}

// Only blank lines, whole TeX comment lines, line endings and indentation
// are ignored. A change in prose can change the quantifier of a formula.
function content(source: string) {
  return source
    .replace(/^\uFEFF/u, '')
    .split(/\r\n?|\n/u)
    .map(s => s.trim())
    .filter(s => s && !s.startsWith('%'))
    .join('\n');
}
export function defaults(previous: Previous, source: string) {
  const same = content(source) === content(previous.source);
  return {
    independent: same && previous.kind === 'identity' && previous.independent,
    scope: same && previous.kind === 'mesh' ? previous.scope : ('unknown' as FunctionScope),
  };
}

const reasons = {
  kept: ['沿用', 'Retained'],
  written: ['新稿已有修订', 'Edit already present'],
  changed: ['依据或正文有改动，请复核', 'Review changed evidence or wording'],
  older: ['旧记录的依据待复核', 'Recheck earlier evidence'],
  missing: ['原式已改写或删除', 'Changed or removed'],
  ambiguous: ['原式重复，请重新定位', 'Repeated formula, locate manually'],
  context: ['上下文已变，请重新标注', 'Context changed, annotate again'],
  detached: ['新稿中的公式用途已变', 'Role changed in the new draft'],
} satisfies Record<string, Words>;
export type TransferRow = {
  before: Span;
  after?: Span;
  condition?: { reading: string; step: Span };
  given?: string[];
  reason: keyof typeof reasons;
  mark?: Mark;
  decision?: Decision;
};
export type Transfer = {
  rows: TransferRow[];
  oldScope?: FunctionScope;
  oldIndependent?: boolean;
  scope?: FunctionScope;
  independent?: boolean;
};
export type Preview = { transfer: Transfer; analysis: Analysis; responses: Responses; marks: Mark[] };
export function describeRow(row: TransferRow, t: Translate) {
  const label = row.given
    ? t('补充条件', 'Added assumptions') + ' · ' + row.given.join(' , ')
    : row.condition
      ? t('文字题设', 'Text assumption') +
        ' · ' +
        (row.condition.reading || t('人工核对', 'Manual review')) +
        ' → L' +
        row.condition.step.line +
        ' · ' +
        row.condition.step.text
      : row.mark
        ? describeMark(row.mark, t)
        : row.decision?.choice
          ? t(...choices[row.decision.choice])
          : t('作者意见', 'Author note');
  return { label, result: t(...reasons[row.reason]) };
}
export function transferSummary(transfer: Transfer, t: Translate) {
  const { rows } = transfer;
  const kept = rows.filter(x => x.reason === 'kept').length;
  const written = rows.filter(x => x.reason === 'written').length;
  return [
    t('沿用', 'Retained') + ' ' + kept,
    t('需重看', 'Review') + ' ' + (rows.length - kept - written),
    t('已写入', 'Already present') + ' ' + written,
  ].join(' · ');
}
export function describeAssumptions(plan: Transfer, t: Translate) {
  if (plan.scope && plan.oldScope)
    return (
      t('保证对象', 'Guarantee') + ' · ' + t(...scopeLabels[plan.oldScope]) + ' → ' + t(...scopeLabels[plan.scope])
    );
  if (plan.oldIndependent !== undefined) {
    const label = (v?: boolean) => (v ? t('已确认', 'Confirmed') : t('待确认', 'Open'));
    return t('变量独立性', 'Independence') + ' · ' + label(plan.oldIndependent) + ' → ' + label(plan.independent);
  }
  return '';
}

// Comparing the non-formula text avoids carrying a mark such as “given”
// across a new proof, a new quantifier or a changed declaration in prose.
function contextOf(source: string, spans: Span[]) {
  let start = 0;
  let text = '';
  for (const at of spans) {
    text += source.slice(start, at.start) + ' ';
    start = at.end;
  }
  return content(text + source.slice(start)).replace(/\$|\\(?:q?quad|[()[\]])|[,;，]|\s+/gu, '');
}
function textKey(s: string) {
  return s.replace(/\r\n?/gu, '\n');
}
function equivalent(a: Finding, b: Finding) {
  // Lines in the substitution trace can shift along with their source spans.
  const print = (f: Finding) =>
    JSON.stringify(f, (key, value) => {
      if (key === 'start' || key === 'line' || key === 'end') return;
      if (typeof value === 'string') return textKey(value).replace(/^L\d+ · /u, '');
      return value;
    });
  return print(a) === print(b);
}

export function preview(previous: Previous, source: string, settings = defaults(previous, source)): Preview {
  const { kind } = previous;
  const { independent, scope } = settings;
  const formulas = (s: string) => (kind === 'identity' ? markable(s) : latex(s).spans);
  const old = formulas(previous.source);
  const fresh = formulas(source);
  const identical = source === previous.source;
  const stable = content(previous.source) === content(source);
  const adopted = !stable && !!previous.updated && content(previous.updated) === content(source);
  const prose = stable || contextOf(previous.source, old) === contextOf(source, fresh);
  const sameScope = (before: Span, after: Span) =>
    prose &&
    (stable ||
      contextOf(
        previous.source.slice(0, before.start),
        old.filter(s => s.end <= before.start),
      ) ===
        contextOf(
          source.slice(0, after.start),
          fresh.filter(s => s.end <= after.start),
        ));
  const rows: TransferRow[] = [];
  const transfer: Transfer = { rows };
  if (kind === 'mesh') Object.assign(transfer, { oldScope: previous.scope, scope });
  if (kind === 'identity') Object.assign(transfer, { oldIndependent: previous.independent, independent });
  function match(before: Span, d?: Decision): TransferRow {
    if (identical) {
      const after = fresh.find(s => s.start === before.start && s.text === before.text);
      if (after) return { before, after, reason: 'kept' };
    }
    const written = adopted && d?.choice === 'revise';
    const target = written ? d.replacement : before.text;
    const candidates = fresh.filter(s => textKey(s.text) === textKey(target));
    if (!candidates.length) return { before, reason: 'missing' };
    const after = candidates[0]!;
    if (
      candidates.length > 1 ||
      old.filter(s => s.formula === before.formula).length > 1 ||
      fresh.filter(s => s.formula === after.formula).length > 1
    )
      return { before, reason: 'ambiguous' };
    return { before, after, reason: written ? 'written' : 'kept' };
  }
  const marks: Mark[] = [];
  for (const mark of previous.marks) {
    const edit = previous.comments.find(c => c.at.start === mark.at.start);
    const row = match(mark.at, edit?.decision);
    row.mark = mark;
    if (row.after) {
      const next = { ...mark, at: row.after };
      if (
        (mark.role === 'check' && mark.group && !stable) ||
        !sameScope(mark.at, row.after) ||
        !validMarks([next], fresh) ||
        row.reason === 'written'
      )
        row.reason = 'context';
      else marks.push(next);
    }
    rows.push(row);
  }
  marks.sort((a, b) => a.at.start - b.at.start);
  const base = firstPass(kind, source, independent, marks, scope);
  const conditions: TextCondition[] = [];
  for (const condition of previous.textConditions ?? []) {
    const { quote, target, reading } = condition;
    const at = old.find(s => s.start === target)!;
    const edit = previous.comments.find(c => c.at.start === target)?.decision;
    const step = match(at, edit);
    const row: TransferRow = { before: quote, condition: { reading, step: at }, reason: 'context' };
    rows.push(row);
    if (!step.after || !base.findings.some(f => f.at.start === step.after?.start)) {
      row.reason = step.after ? 'detached' : step.reason;
      continue;
    }
    if (!stable && source !== previous.updated) continue;
    const pos = identical ? quote.start : source.indexOf(quote.text);
    if (pos < 0) continue;
    if (
      !identical &&
      (source.lastIndexOf(quote.text) !== pos ||
        previous.source.indexOf(quote.text) !== previous.source.lastIndexOf(quote.text))
    ) {
      row.reason = 'ambiguous';
      continue;
    }
    const after = passage(source, pos, pos + quote.text.length);
    if (!after || after.end > step.after.start) continue;
    row.after = after;
    row.reason = 'kept';
    conditions.push({ quote: after, target: step.after.start, reading });
  }
  const targets: number[] = [];
  for (const start of previous.challenge?.targets ?? []) {
    const at = old.find(s => s.start === start)!;
    const row = match(at);
    row.given = previous.challenge!.given;
    rows.push(row);
    if (!row.after) continue;
    const f = base.findings.find(item => item.at.start === row.after!.start);
    if (!stable) row.reason = 'context';
    else if (!f || !canChallenge(f, marks)) row.reason = 'detached';
    else targets.push(row.after.start);
  }
  const challenge = targets.length ? { given: previous.challenge!.given, targets } : undefined;
  const analysis = withChallenge(withTextConditions(base, conditions), source, challenge);
  const responses: Responses = {};
  for (const { at, decision: d, verified } of previous.comments) {
    const row = match(at, d);
    row.decision = d;
    rows.push(row);
    if (!row.after) continue;
    const index = analysis.findings.findIndex(f => f.at.start === row.after!.start && f.at.text === row.after!.text);
    const current = analysis.findings[index];
    if (!current || responses[index]) {
      row.reason = 'detached';
      continue;
    }
    if (row.reason !== 'written') {
      if (!verified) row.reason = 'older';
      else if (
        !prose ||
        content(previous.source.slice(0, at.end)) !== content(source.slice(0, row.after.end)) ||
        !equivalent(verified, current) ||
        (kind === 'identity' && previous.independent !== independent) ||
        (verified.direction && previous.scope !== scope)
      )
        row.reason = 'changed';
    }
    if (row.reason === 'kept') {
      const replacement = d.replacement === at.text ? current.at.text : d.replacement;
      responses[index] = { ...d, replacement };
    } else if (d.note) responses[index] = { ...initialDecision(current), note: d.note };
  }
  rows.sort((a, b) => a.before.start - b.before.start);
  return { transfer, analysis, responses, marks };
}

export function transferReport(transfer: Transfer | undefined, t: Translate) {
  if (!transfer) return '';
  const lines = [
    '',
    '## ' + t('接续时的对照', 'At the time of transfer'),
    '',
    transferSummary(transfer, t),
    describeAssumptions(transfer, t),
  ];
  const block = (s: string) => lines.push('', ...s.split(/\r\n?|\n/u).map(line => '    ' + line));
  for (const row of transfer.rows) {
    const { label, result } = describeRow(row, t);
    lines.push(
      '',
      '### L' + row.before.line + (row.after ? ' → L' + row.after.line : '') + ' · ' + label + ' · ' + result,
    );
    block(row.before.text);
    if (row.after && row.after.text !== row.before.text) block(row.after.text);
    if (row.decision?.note) block(t('上次批注', 'Earlier note') + ' · ' + row.decision.note);
    if (row.decision?.choice === 'revise') block(t('上次修订', 'Earlier edit') + ' · ' + row.decision.replacement);
  }
  return lines.join('\n') + '\n';
}

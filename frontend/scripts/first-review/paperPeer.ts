import type { Translate } from './frame';
import { choices, states, type Case, type Decision } from './paperAnalysis';
import { describeMark } from './paperMarks';
import { labels, scopeLabels } from './paperPremises';
import { conditionalLines, rejectedPoint } from './paperConflict';
import type { Analysis, Finding, Span, Words } from './paperTex';

export type PeerInput = { source: string; kind: Case; analysis: Analysis; independent: boolean };
export const initialLabels = {
  holds: ['原式成立', 'Holds'],
  fails: ['原式有误', 'Fails'],
  unsure: ['暂不能判断', 'Undecided'],
} satisfies Record<string, Words>;
export const verdicts = {
  agree: ['认可这条意见', 'Agree with the review'],
  dispute: ['否决这条意见', 'Disagree with the review'],
  condition: ['需补充条件', 'Missing condition'],
  open: ['仍待核对', 'Still open'],
} satisfies Record<string, Words>;
export type Initial = keyof typeof initialLabels;
export type Verdict = keyof typeof verdicts;
export type PeerReply = {
  format: 'theoremos.peer-reply.1';
  review: string;
  start: number;
  line: number;
  id: string;
  first: Initial;
  firstNote: string;
  verdict: Verdict;
  reason: string;
  authorShown: boolean;
  timing?: { firstMs: number; totalMs: number };
};
export type Excerpt = { line: number; column: number; text: string; role?: Words };
const zh: Translate = x => x;
const en: Translate = (_, y) => y;

// The source revision and settings participate in the match, but only the
// target and the formulas actually cited by its finding travel to the reader.
export async function reviewId(input: PeerInput, item: Finding) {
  const { kind, source, independent, analysis } = input;
  const marks =
    analysis.marks?.map(m => [
      m.at.start,
      m.at.end,
      m.role,
      m.role === 'check' ? m.range : m.role === 'function' ? m.symbol : null,
    ]) ?? [];
  const key = JSON.stringify(['theoremos.peer.1', kind, source, independent, analysis.functionScope, marks, item]);
  return textDigest(key);
}
export async function textDigest(key: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
function sharedFormula(s: string) {
  return s.replace(/(?<!\\)((?:\\\\)*)%[^\r\n]*/gu, '$1');
}
export function excerpts(input: PeerInput, item: Finding) {
  const byStart = new Map(input.analysis.marks?.map(m => [m.at.start, m]));
  function excerpt(s: Span): Excerpt {
    const mark = byStart.get(s.start);
    const lastBreak = Math.max(
      input.source.lastIndexOf('\n', s.start - 1),
      input.source.lastIndexOf('\r', s.start - 1),
    );
    return {
      line: s.line,
      column: s.start - lastBreak,
      text: sharedFormula(s.text),
      role: mark ? [describeMark(mark, zh), describeMark(mark, en)] : undefined,
    };
  }
  const refs = [...item.uses, ...(item.blockedBy ?? [])];
  const quotes = [];
  for (const p of item.premises ?? []) {
    if (!p.source) continue;
    if (p.reading !== undefined) quotes.push({ ...excerpt(p.source), reading: p.reading });
    else refs.push(p.source);
  }
  const cited = new Map(refs.map(s => [s.start, s]));
  cited.delete(item.at.start);
  return {
    target: excerpt(item.at),
    quotes,
    references: [...cited.values()].sort((a, b) => a.start - b.start).map(excerpt),
  };
}
const recurrence = 'a(n+2,k) = 1 + a(n+1,k) + a(n+1,k−1) − a(n,k−1)';
export function peerContent(input: PeerInput, item: Finding, author?: Decision) {
  const { target, references, quotes } = excerpts(input, item);
  const assumptions: Words[] = [];
  if (item.assessment) {
    const list = item.assessment.given.join(' , ');
    assumptions.push(
      list
        ? ['作者为本式补充的实数条件 · ' + list, 'Real assumptions added for this step · ' + list]
        : [
            '采用所列定义和已知条件，其他待查步骤单独核对。',
            'Use the listed definitions and givens. Other steps are assessed separately.',
          ],
    );
  } else if (input.kind === 'identity')
    assumptions.push(
      input.independent && quotes.length
        ? [
            '先以独立实数产生候选取值，再核对文字题设。',
            'Independent real inputs generate candidates subject to the quoted assumptions.',
          ]
        : input.independent
          ? [
              '代入定义后，余下变量按独立实数考虑。',
              'Remaining variables are treated as independent reals after substitution.',
            ]
          : ['变量独立性待确认。', 'Independence is unconfirmed.'],
    );
  if (input.kind === 'mesh') {
    if (item.direction && item.lemma !== 'sufficient')
      assumptions.push([
        '保证对象 · ' + scopeLabels[item.direction][0],
        'Guarantee · ' + scopeLabels[item.direction][1],
      ]);
    if (item.direction && item.at.formula.includes('↔'))
      assumptions.push([
        '原式同时声称两个方向。步长满足限制能保证误差达标吗？误差达标也能推出步长限制吗？',
        'The claim goes both ways. Does the step bound guarantee the tolerance? Does meeting the tolerance require the step bound?',
      ]);
    assumptions.push([
      'N 表示分段数。请核对原文对端点单侧导数的约定。',
      'N counts panels. Check the one-sided derivative convention at the endpoints.',
    ]);
  }
  if (input.kind === 'columns')
    assumptions.push(
      [
        '命题 3.3 式 (23) 适用于整数 n ≥ 1、2 ≤ k ≤ n+1。边界值 a(n,1)=a(n,n)=n。',
        'Proposition 3.3 (23) applies to integers n ≥ 1, 2 ≤ k ≤ n+1. Boundary values are a(n,1)=a(n,n)=n.',
      ],
      [recurrence, recurrence],
    );
  const expression = item.interpretation?.formula ?? item.at.formula;
  return {
    kind: input.kind,
    start: item.at.start,
    target,
    references,
    quotes: quotes.length ? quotes : undefined,
    assumptions,
    opinion: {
      status: states[item.status],
      reason: item.reason,
      lemma: item.lemma,
      premises: item.premises?.map(p => ({ label: labels[p.state], message: p.message, line: p.source?.line })),
      reading: item.interpretation?.formula,
      point: item.point,
      rejected: rejectedPoint(item) || undefined,
      conditional: item.assessment?.details ?? (item.conditional && conditionalLines(item.conditional)),
      expression:
        input.kind === 'identity' && item.point && !item.assessment && !item.denominator ? expression : undefined,
    },
    author: author
      ? {
          choice: author.choice ? choices[author.choice] : undefined,
          note: author.note,
          replacement: author.choice === 'revise' ? sharedFormula(author.replacement) : undefined,
        }
      : undefined,
  };
}
export type PeerContent = ReturnType<typeof peerContent>;
export type PeerPacket = PeerContent & { review: string };
export function peerFile(template: string, packet: PeerPacket) {
  const data = JSON.stringify(packet).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026');
  // A callback keeps literal TeX dollar signs out of replacement-string syntax.
  return template.replace('THEOREMOS_PEER_DATA', () => data);
}
function validNote(s: unknown): s is string {
  return typeof s === 'string' && s.length <= 4000 && !s.includes('\0');
}
export function parseReply(raw: unknown): PeerReply {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('reply');
  const d = raw as PeerReply;
  if (
    d.format !== 'theoremos.peer-reply.1' ||
    typeof d.review !== 'string' ||
    !/^[a-f0-9]{64}$/u.test(d.review) ||
    typeof d.id !== 'string' ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/u.test(d.id) ||
    !Number.isSafeInteger(d.line) ||
    d.line < 1 ||
    !Number.isSafeInteger(d.start) ||
    d.start < 0 ||
    typeof d.first !== 'string' ||
    !Object.hasOwn(initialLabels, d.first) ||
    typeof d.verdict !== 'string' ||
    !Object.hasOwn(verdicts, d.verdict) ||
    typeof d.authorShown !== 'boolean' ||
    !validNote(d.firstNote) ||
    !validNote(d.reason) ||
    !d.reason.trim()
  )
    throw Error('reply fields');
  const { timing } = d;
  if (
    timing !== undefined &&
    (!timing ||
      !Number.isSafeInteger(timing.firstMs) ||
      !Number.isSafeInteger(timing.totalMs) ||
      timing.firstMs < 0 ||
      timing.totalMs < timing.firstMs)
  )
    throw Error('reply timing');
  return {
    format: d.format,
    review: d.review,
    start: d.start,
    line: d.line,
    id: d.id,
    first: d.first,
    firstNote: d.firstNote,
    verdict: d.verdict,
    reason: d.reason,
    authorShown: d.authorShown,
    ...(timing ? { timing: { firstMs: timing.firstMs, totalMs: timing.totalMs } } : {}),
  };
}
export function matchReply(saved: PeerReply[], reply: PeerReply, review: string, at: Span) {
  if (reply.review !== review || reply.start !== at.start || reply.line !== at.line) return 'mismatch';
  const prior = saved.find(r => r.id === reply.id);
  if (!prior) return 'accepted';
  return JSON.stringify(parseReply(prior)) === JSON.stringify(parseReply(reply)) ? 'duplicate' : 'conflict';
}
export async function restoreReplies(input: PeerInput, raw: unknown) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw Error('reply list');
  const result: PeerReply[] = [];
  const ids = new Map<number, string>();
  for (const entry of raw) {
    const reply = parseReply(entry);
    const item = input.analysis.findings.find(f => f.at.start === reply.start);
    if (!item) continue;
    const id = ids.get(reply.start) ?? (await reviewId(input, item));
    ids.set(reply.start, id);
    const action = matchReply(result, reply, id, item.at);
    if (action === 'accepted') result.push(reply);
    if (action === 'conflict') throw Error('inconsistent reply');
  }
  return result;
}
export function peerReport(peers: PeerReply[] | undefined, analysis: Analysis, t: Translate) {
  if (!peers?.length) return '';
  const lines = ['', '## ' + t('合作者复核', 'Collaborator reviews')];
  function block(s: string) {
    lines.push('', ...s.split(/\r\n?|\n/u).map(line => '    ' + line));
  }
  for (const peer of peers) {
    const f = analysis.findings.find(row => row.at.start === peer.start);
    if (!f) continue;
    lines.push('', '### L' + peer.line + ' · ' + t(...verdicts[peer.verdict]) + ' · ' + peer.id.slice(0, 8));
    block(f.at.text);
    lines.push('', t('对原式的初判', 'Initial judgment') + ' · ' + t(...initialLabels[peer.first]));
    if (peer.firstNote) block(peer.firstNote);
    lines.push('', t('对复核意见的回应', 'Response to the review') + ' · ' + t(...verdicts[peer.verdict]));
    block(peer.reason);
    lines.push(
      '',
      peer.authorShown
        ? t('查看时附有作者意见。', 'Author comments included.')
        : t('查看时未附作者意见。', 'No author comments included.'),
    );
  }
  return lines.join('\n') + '\n';
}

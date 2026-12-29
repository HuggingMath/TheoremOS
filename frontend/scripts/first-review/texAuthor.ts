import { z } from 'zod';
import type { Translate } from './frame';
import type { Judgment } from './argument';
import { textDigest } from './paperPeer';
import { locationText, siteOf, readTex, type Origin, type Reading, type Proposal } from './texProof';
import { applyChanges } from './fixedMesh';
import { decide } from './affine';
import { reasoning, type Explanation } from './texGaps';

export const audiences = ['expert', 'graduate', 'beginner'] as const;
export type Audience = (typeof audiences)[number];
const readingLevel = z.enum(audiences);
const entry = z
  .object({
    action: z.enum(['accept', 'decline', 'manual', 'intentional', 'restore']),
    kind: z.enum(['wording', 'citation', 'comparison', 'source']),
    audience: readingLevel,
    passage: z.number().int().positive().safe(),
    step: z.number().int().min(0).max(9),
    line: z.number().int().positive().safe(),
    column: z.number().int().positive().safe(),
  })
  .strict()
  .refine(e => {
    if (e.kind === 'source') return e.step === 0 && e.action === 'manual';
    return e.step > 0 && (e.action !== 'intentional' || e.kind === 'wording');
  });
export type Decision = z.infer<typeof entry>;
export type Author = { audience: Audience; entries: Decision[] };
export type Version = { source: string; decision: Decision };
export type Respond = (
  action: Decision['action'],
  kind: Decision['kind'],
  line: number,
  at: Origin,
  source?: string,
) => void;
const record = z
  .object({
    format: z.literal('theoremos.tex-decisions.1'),
    revision: z.string().regex(/^[0-9a-f]{64}$/u),
    audience: readingLevel,
    entries: z.array(entry),
  })
  .strict();

// Only a digest and a ledger of actions leave the tab. Imported records never
// supply source text, mathematical claims, verdicts or evidence.
export async function saveDecisions(source: string, author: Author) {
  return (
    JSON.stringify(
      record.parse({ format: 'theoremos.tex-decisions.1', revision: await textDigest(source), ...author }),
      null,
      2,
    ) + '\n'
  );
}
export async function loadDecisions(source: string, text: string): Promise<Author> {
  const data = record.parse(JSON.parse(text));
  if (data.revision !== (await textDigest(source))) throw Error('revision');
  return { audience: data.audience, entries: data.entries };
}
export function audienceName(level: Audience, t: Translate) {
  if (level === 'expert') return t('同行专家', 'Expert');
  if (level === 'beginner') return t('初学者', 'Beginner');
  return t('研究生', 'Graduate');
}
export function actionName(action: Decision['action'], t: Translate) {
  switch (action) {
    case 'accept':
      return t('采纳', 'Accepted');
    case 'manual':
      return t('手动修改', 'Edited');
    case 'decline':
      return t('拒绝建议', 'Declined');
    case 'intentional':
      return t('有意省略', 'Omitted by choice');
    case 'restore':
      return t('恢复提示', 'Restored');
  }
}
export function kindName(kind: Decision['kind'], t: Translate) {
  switch (kind) {
    case 'wording':
      return t('写作建议', 'Writing suggestion');
    case 'comparison':
      return t('比较符', 'Comparison');
    case 'citation':
      return t('引用', 'Citation');
    case 'source':
      return t('全文编辑', 'Full text');
  }
}
export function authorDecision(
  action: Decision['action'],
  kind: Decision['kind'],
  which: number,
  step: number,
  at: Origin,
  audience: Audience,
): Decision {
  return entry.parse({ action, kind, passage: which + 1, step, line: at.line, column: at.column, audience });
}
function changed(e: Decision) {
  return e.action === 'accept' || e.action === 'manual';
}
export function counts(entries: Decision[]) {
  const total = { accept: 0, manual: 0, decline: 0, intentional: 0, restore: 0 };
  for (const e of entries) total[e.action]++;
  return total;
}
// A decision expires on any edit to its proof or a full-text revision. A change
// elsewhere can move the physical line but keeps the passage and step numbers.
export function preference(r: Reading, row: Judgment, entries: Decision[]) {
  const site = siteOf(r, row.step.line);
  const kind =
    row.status === 'valid' && site.cue
      ? 'wording'
      : row.status === 'refuted'
        ? 'comparison'
        : row.status === 'gap'
          ? 'citation'
          : undefined;
  if (!kind) return;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]!;
    if (e.kind === 'source') return;
    if (e.passage !== r.which + 1) continue;
    if (changed(e)) return;
    if (e.step !== row.step.line || e.kind !== kind) continue;
    if (e.action === 'intentional' && row.status === 'valid') return 'intentional';
    if (e.action === 'decline') return 'decline';
    return;
  }
}
export type Preference = ReturnType<typeof preference>;

export function readerProof(r: Reading, note: Explanation, level: Audience, t: Translate) {
  if (level === 'graduate') return reasoning(r, note, t);
  if (level === 'expert')
    return note.proofs
      .map(p => {
        const cited = p.ids.map(id => locationText(siteOf(r, id))).join(', ');
        return (cited || '∅') + '  ⇒  ' + p.goal;
      })
      .join('\n');
  return note.proofs
    .map(({ ids, bounds, goal }) => {
      const lines: string[] = [];
      for (const [i, b] of bounds.entries()) {
        if (bounds.length === 2) lines.push(t('分别证明 ', 'Prove ') + goal.replace('=', i ? '≥' : '≤'));
        for (const part of b.parts) {
          const origin = siteOf(r, ids[part.index]!);
          const original = origin.text;
          lines.push(locationText(origin) + '   ' + original);
          const normalized = part.bound.replaceAll('−', '-').replaceAll(' ', '');
          if (normalized !== original.replaceAll(' ', '')) lines.push(t('整理为  ', 'Rearrange to  ') + part.bound);
          if (part.factor !== '1') {
            const op = part.bound.includes('=') ? '=' : part.bound.includes('<') ? '<' : '≤';
            lines.push(
              t('两边乘以 ', 'Multiply both sides by ') +
                part.factor +
                '   →   ' +
                part.left +
                ' ' +
                op +
                ' ' +
                part.right,
            );
          }
        }
        if (b.parts.length > 1) lines.push(t('左右两边分别相加，得到  ', 'Add corresponding sides to get  ') + b.sum);
        if (b.strict && b.parts.length > 1)
          lines.push(
            t(
              '至少一项为严格不等式，相加后仍为严格不等式。',
              'A strict inequality in the sum makes the result strict.',
            ),
          );
      }
      lines.push(t('因此  ', 'Therefore  ') + goal);
      return lines.join('\n');
    })
    .join('\n\n');
}

// Textareas normalize line breaks. Preserve the original bytes outside the edit.
export function editedText(source: string, value: string) {
  const normalized = source.replace(/\r\n?/gu, '\n');
  const input = value.replace(/\r\n?/gu, '\n');
  let start = 0;
  while (start < normalized.length && normalized[start] === input[start]) start++;
  if (start === normalized.length && start === input.length) return source;
  let end = 0;
  while (end < Math.min(normalized.length, input.length) - start && normalized.at(-end - 1) === input.at(-end - 1))
    end++;
  function physical(index: number) {
    let offset = 0;
    for (let i = 0; i < index; i++) {
      offset += source[offset] === '\r' && source[offset + 1] === '\n' ? 2 : 1;
    }
    return offset;
  }
  const newline = /\r\n?|\n/u.exec(source)?.[0] ?? '\n';
  const middle = input.slice(start, input.length - end).replaceAll('\n', newline);
  return source.slice(0, physical(start)) + middle + source.slice(physical(normalized.length - end));
}

// A manually edited suggestion must still address the selected inference.
// Preserve the statement, other proof formulas, and all explicit dependencies.
export function editProposal(r: Reading, row: Judgment, p: Proposal, after: string) {
  if (!after.trim() || after.includes('\0') || /\\(?:begin|end)\b/u.test(after)) return;
  const source = applyChanges(r.source, [{ ...p.change, after }]);
  if (source === r.source) return;
  const { reading: next } = readTex(source, r.which);
  if (
    !next ||
    next.sites.length !== p.next.sites.length ||
    next.block.end !== r.block.end + after.length - p.change.before.length
  )
    return;
  if (
    next.sites.some((s, i) => {
      const expected = p.next.sites[i]!;
      if (s.label !== expected.label) return true;
      const newExplanation = row.status === 'valid' && i === row.step.line - 1;
      if (!newExplanation && s.text !== expected.text) return true;
      return expected.refs.some(required => !s.refs.some(ref => ref.key === required.key));
    })
  )
    return;
  const fixed = next.audit.rows.find(v => v.step.line === row.step.line);
  if (fixed?.status !== 'valid') return;
  if (row.status === 'valid') {
    const restored = next.audit.rows.find(v => v.step.line === row.step.line + 1);
    if (next.audit.first || !restored || restored.step.refs.length !== 1 || restored.step.refs[0] !== row.step.line)
      return;
    if (!row.evidence || decide(row.evidence.given, fixed.step.goals).status !== 'valid') return;
  }
  if (
    p.next.audit.rows.some(
      v => v.status === 'valid' && next.audit.rows.find(w => w.step.line === v.step.line)?.status !== 'valid',
    )
  )
    return;
  return next;
}

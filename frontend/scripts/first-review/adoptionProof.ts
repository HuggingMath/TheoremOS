import { z } from 'zod';
import { type Decision, type Version } from './texAuthor';
import { type Follow, type Visit, isEdit, isEvaluated, visitRecord } from './adoptionRecords';
import { textDigest } from './paperPeer';
import { maskComments } from './paperTex';
import { gapExample } from './gapExamples';
import { exampleTex } from './texExamples';
import { readManuscript, readTex, siteOf, proposeTex, type Reading, type TexBlock } from './texProof';
import { explainOmission, expandOmission } from './texGaps';

export function stepOptions(r: Reading) {
  return r.audit.rows.map(row => {
    const at = siteOf(r, row.step.line);
    const text = row.step.final && !at.cue ? '⇒ ' + at.text : r.source.slice(at.start, at.end).trim();
    return { step: row.step.line, at, text };
  });
}

export function classify(r: Reading | undefined, line: number): Pick<Visit, 'status' | 'offer'> {
  if (r?.audit.theorem.verdict.status === 'empty') return { status: 'premises', offer: 'none' };
  const row = r?.audit.rows.find(s => s.step.line === line);
  if (!r || !row) return { status: 'unread', offer: 'none' };
  const status = row.status;
  if (status === 'valid' && expandOmission(r, row, explainOmission(r, row))) return { status, offer: 'wording' };
  if (!proposeTex(r, row)) return { status, offer: 'none' };
  return { status, offer: status === 'gap' ? 'citation' : 'comparison' };
}

const canonical = (s: string) => s.replace(/\r\n?/gu, '\n');
// Count a changed file conservatively. Whitespace and ordinary TeX comments
// alone cannot establish a new revision. Proof comparisons below stay exact.
function fileDigest(source: string) {
  const text = source.replace(/\\\\|\\%|%[^\r\n]*/gu, token => (token.startsWith('%') ? '' : token));
  return textDigest(text.replace(/\s+/gu, ''));
}
function statement(source: string, block: TexBlock) {
  return canonical(source.slice(block.start, block.split));
}
function body(r: Reading) {
  return canonical(r.source.slice(r.block.proof, r.block.end));
}
// A built-in example, including one pasted by itself, stays in practice even
// if its filename, line endings, whitespace or proof have been changed.
const sampleKey = (s: string) => maskComments(s).replace(/\s+/gu, '');
export function practiceKey(r: Reading) {
  return sampleKey(statement(r.source, r.block));
}
const examples = [exampleTex, gapExample].flatMap(source =>
  readManuscript(source).passages[0]!.blocks.map(b => sampleKey(statement(source, b))),
);
export function practiceSource(source: string, r: Reading | undefined) {
  if (r) return examples.includes(practiceKey(r));
  const text = sampleKey(source);
  return examples.some(key => text.includes(key));
}

export type TrialResult = { visit: Visit; original: string; which: number; version?: Version };
export function decisionAction(d?: Decision): Visit['action'] {
  return !d || d.action === 'restore' ? 'none' : d.action;
}

const digest = z.string().regex(/^[\da-f]{64}$/u);
// Kept by the author. The summary desk only accepts the two smaller receipts.
export const localTicket = z
  .object({
    format: z.literal('theoremos.adoption.local.1'),
    visit: visitRecord,
    statement: digest,
    unique: z.boolean(),
    before: digest,
    revised: digest,
    beforeFile: digest,
    revisedFile: digest,
  })
  .strict()
  .refine(
    t =>
      t.visit.after !== null &&
      isEvaluated(t.visit) &&
      (t.before !== t.revised) === isEdit(t.visit) &&
      (t.beforeFile !== t.revisedFile) === isEdit(t.visit),
  );
export type LocalTicket = z.infer<typeof localTicket>;
export async function makeTicket({ visit, original, which, version }: TrialResult): Promise<LocalTicket> {
  const doc = readTex(original, which);
  const before = doc.reading!;
  const after = readTex(version?.source ?? original, which).reading!;
  const key = statement(original, before.block);
  if (statement(after.source, after.block) !== key) throw Error('statement');
  const blocks = doc.blocks;
  return localTicket.parse({
    format: 'theoremos.adoption.local.1',
    visit,
    statement: await textDigest(key),
    unique: blocks.filter(b => statement(original, b) === key).length === 1,
    before: await textDigest(body(before)),
    revised: await textDigest(body(after)),
    beforeFile: await fileDigest(original),
    revisedFile: await fileDigest(after.source),
  });
}

// Compare the selected proof, never a substring, a physical line or a step number.
// A copy of either download is not evidence that the edit survived another revision.
export async function compareDraft(ticket: LocalTicket, source: string): Promise<Follow['match']> {
  const hash = await fileDigest(source);
  if (hash === ticket.revisedFile) return 'copy';
  if (hash === ticket.beforeFile) return 'original';
  if (!ticket.unique) return 'ambiguous';
  const doc = readManuscript(source);
  const blocks = doc.passages[0]!.blocks;
  const keys = await Promise.all(blocks.map(b => textDigest(statement(source, b))));
  const indexes = keys.flatMap((key, i) => (key === ticket.statement ? [i] : []));
  if (indexes.length > 1) return 'ambiguous';
  const r = indexes.length === 1 ? doc.passages[indexes[0]!]?.reading : undefined;
  if (!r) return 'missing';
  const proof = await textDigest(body(r));
  if (proof === ticket.revised) return isEdit(ticket.visit) ? 'retained' : 'unchanged';
  if (proof === ticket.before) return 'reverted';
  return 'changed';
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { numberedLines, lineReviews, type ResponseNote } from '../../apps/web/client/derivationNotebook';
import { parseReassessment } from '../../apps/web/client/proofAppeal';
import type { Material, Draft } from './Material';

// Run through frontend/build.ts with the review-cost evidence directory as argument.
const root = process.argv[2];
if (!root || !path.isAbsolute(root)) throw Error('Expected an absolute evidence directory.');
const load = (name: string) => JSON.parse(fs.readFileSync(path.join(root, name + '.json'), 'utf8'));
type Example = Draft & { id: string; count: number; reference: string };
type Judgement = {
  elapsedMs: number;
  status: string;
  modelDecision: string;
  decision: string;
  calculation: string | null;
};
type Score = {
  id: string;
  pair: string;
  name: string;
  truth: string;
  rationale: string;
  local: { x: number } | null;
  initial: { givenFlags: number[]; elapsedMs: number; status: string; targetFlag: boolean; verdict: string };
  natural?: Judgement;
  fixed?: Judgement;
};
const examples: Example[] = load('Method/Cases');
const scores: Score[] = load('Evidence/Scored');
function note(example: Example, filename: string): ResponseNote {
  const raw = load(filename);
  assert(raw.id === example.id && !raw.truncated && raw.answer);
  return {
    kind: 'review',
    model: raw.model,
    time: 1,
    answer: raw.answer,
    question: '',
    wholeReview: true,
    citations: [],
    reviewPrefix: example.text,
    selected: numberedLines(example.text),
    premiseCount: example.count,
  };
}
function first(note: ResponseNote, score: { targetFlag: boolean; verdict: string }, local: number | null) {
  const last = lineReviews(note)?.at(-1);
  assert(last && last.verdict === score.verdict);
  return { basis: last.basis, verdict: last.verdict, local, flag: score.targetFlag };
}
function appeal(example: Example, arm: string, score?: Judgement) {
  if (!score) return;
  const reply = note(example, 'Evidence/' + example.id + '-' + arm);
  reply.appeal = { step: example.count + 1, reference: example.reference };
  const parsed = parseReassessment(reply);
  assert(parsed && parsed.decision === score.modelDecision && score.status === 'complete');
  return {
    basis: parsed.basis,
    decision: score.decision,
    modelDecision: parsed.decision,
    calculation: score.calculation,
    raw: reply.answer,
    elapsedMs: score.elapsedMs,
  };
}
const materials: Record<string, Material> = {};
const rows = scores.map(score => {
  const { id, pair, name, truth, rationale, initial } = score;
  const example = examples.find(c => c.id === id)!;
  const { problem, text, source, reason } = example;
  const draft = { problem, text, source, reason };
  const response = note(example, 'Evidence/' + id + '-initial');
  assert.equal(initial.status, 'complete');
  const initialResult = first(response, initial, score.local?.x ?? null);
  const natural = appeal(example, 'natural', score.natural);
  const fixed = appeal(example, 'fixed', score.fixed);
  let code: string | undefined;
  if (natural) {
    code = 'P' + String(Object.keys(materials).length + 1).padStart(2, '0');
    // Only participant-visible data enters the author file.
    const { basis, modelDecision, decision, calculation } = natural;
    materials[code] = { draft, first: initialResult, appeal: { basis, modelDecision, decision, calculation } };
  }
  return {
    id,
    pair,
    name,
    truth,
    rationale,
    draft,
    code,
    first: initialResult,
    raw: response.answer,
    givenFlags: initial.givenFlags,
    elapsedMs: initial.elapsedMs,
    natural,
    fixed,
  };
});
const order = (a: { pair: string; truth: string }, b: { pair: string; truth: string }) =>
  a.pair.localeCompare(b.pair) || b.truth.localeCompare(a.truth);
rows.sort(order);
assert.equal(Object.keys(materials).length, 10);
const version = 'review-cost-v1-' + createHash('sha256').update(JSON.stringify(materials)).digest('hex').slice(0, 16);
type Visit = {
  id: string;
  confirmed: boolean;
  targetFlag: boolean;
  verdict: string;
  local: number | null;
  reused: boolean;
  aligned: boolean;
  elapsedMs: number;
};
const visits: Visit[] = load('Followup/Comparison');
const comparisons = (load('Followup/Cases') as (Example & { group: string; valid: boolean })[])
  .map(c => {
    const draft = { problem: c.problem, text: c.text, reason: '', source: '' };
    const sample = { ...c, ...draft, count: 1 };
    const a = visits.find(r => r.id === c.id && !r.confirmed)!;
    const b = visits.find(r => r.id === c.id && r.confirmed)!;
    assert(a.aligned && b.aligned);
    const base = note(sample, a.reused ? 'Evidence/' + c.id + '-initial' : 'Followup/' + c.id + '-plain');
    const marked = note(sample, 'Followup/' + c.id + '-marked');
    return {
      draft,
      group: c.group,
      valid: c.valid,
      before: first(base, a, a.local),
      after: first(marked, b, b.local),
      raw: marked.answer,
      elapsedMs: b.elapsedMs,
    };
  })
  .sort((a, b) => a.group.localeCompare(b.group) || Number(b.valid) - Number(a.valid));
// These pages describe the frozen protocol, including the two excluded candidates.
assert.equal(rows.length, 20);
assert.equal(comparisons.length, 8);
const excluded = rows.filter(r => r.truth === 'valid' && r.first.flag);
assert.equal(excluded.length, 2);
assert(excluded.every(r => r.first.local !== null && r.natural?.decision === 'uncertain'));
const fonts = path.resolve(import.meta.dir, '../../docs/assets/fonts');
const css = (file: string) => fs.readFileSync(path.resolve(import.meta.dir, file), 'utf8');
const styles =
  css('../author-study/study.css').replace(
    'GEIST_FONT',
    fs.readFileSync(path.join(fonts, 'Geist-latin.woff2')).toString('base64'),
  ) + css('review.css');
for (const [entry, title, data] of [
  ['Author', '单步核查', { version, materials }],
  ['Review', '原稿核查实验', { version, rows, comparisons }],
] as const) {
  const build = await Bun.build({
    entrypoints: [path.join(import.meta.dir, entry + '.tsx')],
    target: 'browser',
    format: 'iife',
    minify: true,
    define: { PACK: JSON.stringify(data) },
  });
  if (!build.success) throw new AggregateError(build.logs);
  const script = await build.outputs[0]!.text();
  const html =
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">" +
    '<title>' +
    title +
    ' · TheoremOS</title><style>' +
    styles +
    '</style><main></main><script>' +
    script.replace(/<\/script/gi, '<\\/script') +
    '</script></html>';
  fs.writeFileSync(path.join(root, entry + '.html'), html);
  console.log(entry, version, html.length);
}

import { describe, it, expect } from 'vitest';
import {
  recheck,
  report,
  reviewManuscript,
  revised,
  variant,
  type Responses,
} from '../scripts/first-review/paperAnalysis';
import {
  checkReading,
  normalizeReading,
  passage,
  readConditions,
  selectedPassage,
  strictConvex,
} from '../scripts/first-review/paperContext';
import { preview, readRecord } from '../scripts/first-review/paperContinuity';
import { remapResponses } from '../scripts/first-review/paperMarks';
import { peerContent, reviewId, restoreReplies, type PeerReply } from '../scripts/first-review/paperPeer';
import { triage } from '../scripts/first-review/paperTriage';

const sentence = 'Here x denotes the zero element of the real line.';
const source = [sentence, '$x+x=3x$', '$y+y=4y$', 'PRIVATE_DRAFT'].join('\n');
const original = reviewManuscript('identity', source, true);
const quote = passage(source, 0, sentence.length)!;
const targets = original.findings.map(f => f.at.start);
const condition = { quote, target: targets[0]!, reading: 'x=0' };
function review(reading = 'x=0', all = false) {
  const conditions = (all ? targets : targets.slice(0, 1)).map(target => ({ ...condition, target, reading }));
  return reviewManuscript('identity', source, true, [], undefined, conditions);
}
const record = (analysis = review(), responses: Responses = {}) => ({
  kind: 'identity' as const,
  source,
  analysis,
  independent: true,
  responses,
});
const first = review().findings[0]!;

describe('author-selected text', () => {
  it('restores the original selected sentence through CRLF, blank lines and astral symbols', () => {
    const a = '🖋\r\n   原文第一行\r\n第二行。  \r\n$x+x=3x$';
    const normalized = a.replaceAll('\r\n', '\n');
    const hit = selectedPassage(a, normalized.indexOf('  '), normalized.indexOf('$'))!;
    expect(hit.text).toBe('原文第一行\r\n第二行。');
    expect(hit.line).toBe(2);
    expect(a.slice(hit.start, hit.end)).toBe(hit.text);
    expect(selectedPassage(a, 1, 1)).toBeUndefined();
  });
  it('keeps comments out of quoted excerpts', () => {
    const s = ' % private\nRead the first sentence. % not shared';
    expect(passage(s, 3, 10)).toBeUndefined();
    expect(passage(s, s.indexOf('Read'), s.length)).toBeUndefined();
    expect(passage(s, s.indexOf('Read'), s.indexOf('.') + 1)?.line).toBe(2);
    expect(passage('x'.repeat(1001), 0, 1001)).toBeUndefined();
  });
  it('rejects invalid locations, repeated links, a later quote or a guessed translation', () => {
    const saved = new Set(targets);
    expect(readConditions([condition], source, saved)).toEqual([condition]);
    for (const row of [
      { target: 0 },
      { quote: { ...quote, text: 'different' } },
      { quote: { ...quote, line: 9 } },
      { reading: 'x=0 or anything' },
      { quote: passage(source, source.indexOf('PRIVATE'), source.length) },
    ]) {
      expect(() => readConditions([{ ...condition, ...row }], source, saved)).toThrow();
    }
    expect(() => readConditions([condition, condition], source, saved)).toThrow();
    const raw = record();
    raw.analysis.textConditions![0]!.target = 0;
    expect(() => readRecord(raw)).toThrow();
  });
  it('normalizes only complete author readings, then checks exact bounds', () => {
    expect(normalizeReading(' −1 < x <= 2 ')).toBe('-1<x≤2');
    expect(normalizeReading('x != y')).toBe('x≠y');
    for (const s of ['not x=0', 'if x=0', 'x = 1 2', 'x=0, y=1', 'x = 1.2', '0<x>2', 'x+y=3'])
      expect(normalizeReading(s)).toBeUndefined();
    expect(checkReading('0<x≤2', { x: '3/2' })).toBe('checked');
    expect(checkReading('0<x≤2', { x: '0' })).toBe('conflict');
    expect(checkReading('0<x≤2', { x: '2' })).toBe('checked');
    expect(checkReading('x≠y', { x: '3/2', y: '6/4' })).toBe('conflict');
    expect(checkReading('x≠y', { x: '2' })).toBe('pending');
  });
  it('rejects a point forbidden by the text and checks the prescribed value separately', () => {
    expect(first.point).toEqual({ x: '2' });
    expect(first.status).toBe('gap');
    expect(first.premises![0]).toMatchObject({ state: 'conflict', source: quote, reading: 'x=0' });
    expect(first.reason[1]).toContain('x=0 → 0 = 0');
    expect(triage(review().findings).alerts).toEqual([1]);
    expect(triage(review('x=0', true).findings).alerts).toEqual([]);
    expect(review('x=1').findings[0]!.reason[0]).toContain('2 ≠ 3');
  });
  it('keeps a valid candidate, defers missing values and does not guess prose', () => {
    expect(review('x>0').findings[0]!.status).toBe('counterexample');
    expect(review('x>0').findings[0]!.premises![0]!.state).toBe('checked');
    for (const reading of ['', 'y=0']) {
      expect(review(reading).findings[0]!.status).toBe('gap');
      expect(review(reading).findings[0]!.premises![0]!.state).toBe('pending');
    }
    const prior = reviewManuscript('identity', source, false, [], undefined, [{ ...condition, reading: 'x>0' }]);
    expect(prior.findings[0]!.status).toBe('gap');
  });
  it('includes only the selected text and author reading before the review, never private notes', () => {
    const peer = peerContent(record(), first);
    expect(peer.quotes).toEqual([{ line: 1, column: 1, text: sentence, reading: 'x=0' }]);
    expect(peer.references).toHaveLength(0);
    expect(peer.author).toBeUndefined();
    expect(JSON.stringify(peer)).not.toMatch(/PRIVATE_DRAFT|y\+y=4y/u);
    expect(peerContent(record(), review().findings[1]!).quotes).toBeUndefined();
    expect(report('identity', source, review(), {}, x => x, true)).toContain(sentence);
  });
  it('rechecks all author-selected relations on the same target', () => {
    const items = [condition, { ...condition, quote: passage(source, 5, 6)!, reading: 'x=1' }];
    const out = reviewManuscript('identity', source, true, [], undefined, items).findings[0]!;
    expect(out.reason[0]).not.toContain('→');
    expect(out.premises!.filter(p => p.state === 'conflict')).toHaveLength(2);
  });
  it('reopens decisions if the author changes a premise while retaining the note', () => {
    const responses: Responses = { 0: { choice: 'revise', note: 'keep this', replacement: 'x+x=2x' } };
    const kept = remapResponses(original, review(), responses)!;
    expect(kept[0]!.choice).toBeUndefined();
    expect(kept[0]!.note).toBe('keep this');
    expect(revised(source, review(), kept)).toBe(source);
  });
});

describe('text across revisions and replies', () => {
  it('tracks the two source offsets independently after a line shift and pauses on changed prose', () => {
    const saved = readRecord(record());
    expect(preview(saved, source).analysis).toEqual(review());
    const shifted = preview(saved, '\n' + source);
    expect(shifted.analysis.textConditions![0]!.quote.line).toBe(2);
    expect(shifted.analysis.textConditions![0]!.target).toBe(condition.target + 1);
    expect(shifted.transfer.rows[0]!.reason).toBe('kept');
    const changed = preview(saved, source.replace('zero', 'unit'));
    expect(changed.analysis.textConditions).toBeUndefined();
    expect(changed.transfer.rows[0]!.reason).toBe('context');
  });
  it('moves later links after an earlier edit and does not attach to a split target', () => {
    const a = review('x=0', true);
    const responses: Responses = { 0: { choice: 'revise', note: '', replacement: '2x=2x' } };
    const next = revised(source, a, responses)!;
    const current = recheck('identity', next, a, responses, true);
    expect(current.textConditions?.map(c => next.slice(c.target, c.target + 5))).toEqual(['2x=2x', 'y+y=4']);
    expect(preview(readRecord(record(a, responses)), next).analysis.textConditions).toEqual(current.textConditions);
    responses[0]!.replacement = 'x=x$ $x=x';
    expect(recheck('identity', revised(source, a, responses)!, a, responses, true).issue).toBeDefined();
  });
  it('invalidates only a reply to a step whose quoted condition changed', async () => {
    const a = record(),
      b = record(review('x>0'));
    const reply: PeerReply = {
      format: 'theoremos.peer-reply.1',
      review: await reviewId(a, first),
      line: first.at.line,
      start: first.at.start,
      id: crypto.randomUUID(),
      first: 'holds',
      firstNote: '',
      verdict: 'agree',
      reason: 'x = 0',
      authorShown: false,
    };
    expect(await restoreReplies(a, [reply])).toEqual([reply]);
    expect(await restoreReplies(b, [reply])).toEqual([]);
    expect(await reviewId(a, a.analysis.findings[1]!)).toEqual(await reviewId(b, b.analysis.findings[1]!));
  });
  it('substitutes a strictly convex witness only when the author has confirmed that reading', () => {
    const text = 'The function is strictly convex.\n' + variant('mesh');
    const step = reviewManuscript('mesh', text, false, [], 'fixed').findings[2]!;
    const test = (reading: string, scope: 'fixed' | 'uniform' = 'fixed') =>
      reviewManuscript('mesh', text, false, [], scope, [
        { target: step.at.start, quote: passage(text, 0, text.indexOf('\n'))!, reading },
      ]).findings[2]!;
    expect(test('').status).toBe('gap');
    expect(test('').lemma).toBe('fixed_counterexample');
    const strict = test(strictConvex);
    expect(strict.lemma).toBe('strict_counterexample');
    expect(strict.status).toBe('counterexample');
    expect(strict.reason[1]).toContain('1/96');
    expect(strict.premises![0]!.state).toBe('checked');
    expect(test(strictConvex, 'uniform').status).toBe('gap');
  });
});

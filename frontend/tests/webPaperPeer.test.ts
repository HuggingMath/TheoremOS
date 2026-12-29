import { describe, expect, it } from 'vitest';
import { premiseSample, reviewManuscript as review, variant } from '../scripts/first-review/paperAnalysis';
import { groupedDefinitions, markable, type Mark } from '../scripts/first-review/paperMarks';
import { readRecord, preview } from '../scripts/first-review/paperContinuity';
import { replayPoint } from '../scripts/first-review/paperPoint';
import {
  peerContent,
  peerFile,
  reviewId,
  matchReply,
  parseReply,
  restoreReplies,
  peerReport,
  type PeerInput,
  type PeerReply,
} from '../scripts/first-review/paperPeer';

const changed = premiseSample.replace('=4y', '=3y');
function identity(source = changed, independent = true): PeerInput {
  const group = groupedDefinitions(markable(source), source)[0]!;
  const marks: Mark[] = group.map(at => ({ at, role: 'definition' }));
  return { kind: 'identity', source, independent, analysis: review('identity', source, independent, marks) };
}
const first = (input: PeerInput) => input.analysis.findings[0]!;
async function reply(input: PeerInput, item = first(input)): Promise<PeerReply> {
  return {
    format: 'theoremos.peer-reply.1',
    id: crypto.randomUUID(),
    review: await reviewId(input, item),
    line: item.at.line,
    start: item.at.start,
    first: 'unsure',
    firstNote: 'Is y unrestricted?',
    verdict: 'agree',
    reason: 'a-b = 2y',
    authorShown: false,
  };
}

describe('the single-step page', () => {
  it('quotes the selected step and its two definitions without the rest of the draft', () => {
    const input = identity('% hidden note\r\nAuthor name\r\n' + changed + '\n$z+z=2z$');
    const part = peerContent(input, first(input));
    expect(part.target).toMatchObject({ line: 3, column: 26, text: '(a-b)^2=3y^2' });
    expect(part.references.map(r => r.text)).toEqual(['a=x+y', 'b=x-y']);
    expect(JSON.stringify(part)).not.toMatch(/hidden note|Author name|z\+z|"author"|"source"/u);
    expect(replayPoint(part.opinion.expression!, part.opinion.point!)).toBe('36 ≠ 27');
  });
  it('strips inline TeX comments and only includes a proposed change if requested', () => {
    const source = '$x+x% private\n=3x$';
    const input: PeerInput = {
      kind: 'identity',
      source,
      independent: true,
      analysis: review('identity', source, true),
    };
    const item = first(input);
    expect(item.at.text).toContain('private');
    const decision = { choice: 'revise' as const, note: 'Include me', replacement: 'x+x% private edit\n=2x' };
    const part = peerContent(input, item, decision);
    expect(JSON.stringify(part)).not.toContain('private');
    expect(part.author).toMatchObject({ note: 'Include me', replacement: 'x+x\n=2x' });
    expect(peerContent(input, item, { ...decision, choice: 'agree' }).author?.replacement).toBeUndefined();
    expect(peerContent(input, item).author).toBeUndefined();
  });
  it('keeps notes as literal data, including dollar references and closing tags', async () => {
    const input = identity();
    const note = '</script><script>$& $$ $1 \\quad 𝜀';
    const packet = {
      ...peerContent(input, first(input), { note, replacement: '' }),
      review: await reviewId(input, first(input)),
    };
    const html = peerFile('THEOREMOS_PEER_DATA', packet);
    expect(html).not.toMatch(/[<>&]/u);
    expect(JSON.parse(html).author.note).toBe(note);
  });
  it('lets a reader retry with exact fractions and rejects incomplete assignments', () => {
    const formula = '((x+y)-(x-y))^2 = 3y^2';
    expect(replayPoint(formula, { x: '-1/3', y: '3/2' })).toBe('9 ≠ 27/4');
    expect(replayPoint(formula, { x: '-2', y: '0' })).toBe('0 = 0');
    expect(replayPoint('x^2+x=2x', { x: '1/2' })).toBe('3/4 ≠ 1');
    for (const y of ['', '+', '1/0', '1.5', '3e1', '1'.repeat(49)])
      expect(replayPoint(formula, { x: '2', y })).toBeUndefined();
    expect(replayPoint('x+y=y', { y: '2' })).toBeUndefined();
    expect(replayPoint('a=b=c', {})).toBeUndefined();
  });
  it('shows a conflict with earlier relations when no definition was selected', async () => {
    const input = identity();
    const unmarked = { ...input, analysis: review('identity', changed, true) };
    const item = unmarked.analysis.findings.at(-1)!;
    const part = peerContent(unmarked, item);
    expect(part.opinion.reason[1]).toContain('conflicts with a premise');
    expect(part.references.map(r => r.text)).toEqual(['a=x+y', 'b=x-y']);
    expect(await reviewId(unmarked, item)).not.toBe(await reviewId(input, first(input)));
  });
  it('quotes the interior range and recurrence for an index error', () => {
    const source = variant('columns');
    const input: PeerInput = { kind: 'columns', source, independent: false, analysis: review('columns', source) };
    const page = peerContent(input, input.analysis.findings[2]!);
    expect(page.assumptions.flat().join(' ')).toContain('2 ≤ k ≤ n+1');
    expect(page.assumptions.flat().join(' ')).toContain('a(n+2,k)');
    expect(page.target.line).toBe(4);
  });
});

describe('matching replies to a manuscript and exact step', () => {
  it('treats distinct formulas at the same line as different, even with identical text', async () => {
    const source = '$x+x=3x$  $x+x=3x$';
    const input: PeerInput = {
      kind: 'identity',
      source,
      independent: true,
      analysis: review('identity', source, true),
    };
    const d = await reply(input);
    const other = input.analysis.findings[1]!;
    expect(other.at.line).toBe(d.line);
    expect(other.at.text).toBe(first(input).at.text);
    expect(await reviewId(input, other)).not.toBe(d.review);
    expect(matchReply([], d, d.review, other.at)).toBe('mismatch');
    expect(await restoreReplies(input, [{ ...d, start: other.at.start }])).toEqual([]);
  });
  it('keeps a fixed-function counterexample separate from a uniform guarantee', async () => {
    const source = variant('mesh');
    const mesh = (scope: 'fixed' | 'uniform'): PeerInput => ({
      kind: 'mesh',
      source,
      independent: false,
      analysis: review('mesh', source, false, [], scope),
    });
    const input = mesh('fixed');
    const item = input.analysis.findings.find(f => f.direction)!;
    const part = peerContent(input, item);
    expect(part.opinion.lemma).toBe('fixed_counterexample');
    expect(part.references).toHaveLength(12);
    expect(new Set(part.references.map(r => r.text)).size).toBe(12);
    const d = await reply(input, item);
    expect(await restoreReplies(input, [d])).toEqual([d]);
    expect(await restoreReplies(mesh('uniform'), [d])).toEqual([]);
  });
  it('restores only the exact manuscript with the same independence setting and annotations', async () => {
    const input = identity();
    const d = await reply(input);
    const saved = readRecord(JSON.parse(JSON.stringify({ ...input, responses: {}, peers: [d] })));
    const plan = preview(saved, saved.source);
    expect(await restoreReplies({ ...input, analysis: plan.analysis }, [d])).toEqual([d]);
    for (const next of [identity(changed + '\n'), identity('\n' + changed), identity(changed, false)]) {
      expect(await restoreReplies(next, [d])).toEqual([]);
    }
    expect(await restoreReplies(input, undefined)).toEqual([]);
  });
  it('does not overwrite the first reply or count it twice', async () => {
    const input = identity();
    const d = await reply(input);
    const changedReply = { ...d, reason: 'Reconsidered' };
    const another = await reply(input);
    const at = first(input).at;
    expect(matchReply([d], d, d.review, at)).toBe('duplicate');
    expect(matchReply([d], changedReply, d.review, at)).toBe('conflict');
    expect(matchReply([d], another, d.review, at)).toBe('accepted');
    expect(await restoreReplies(input, [d, d, another])).toEqual([d, another]);
    await expect(restoreReplies(input, [d, changedReply])).rejects.toThrow();
  });
  it('rejects malformed replies and drops unrelated keys', async () => {
    const d = await reply(identity());
    for (const invalid of [
      { format: 'v0' },
      { reason: ' ' },
      { verdict: 'toString' },
      { first: '__proto__' },
      { line: 0 },
      { start: 1.5 },
      { review: 'X'.repeat(64) },
      { id: '123' },
      { reason: 'a'.repeat(4001) },
      { firstNote: '\0' },
      { authorShown: 1 },
    ]) {
      expect(() => parseReply({ ...d, ...invalid })).toThrow();
    }
    expect(parseReply({ ...d, source: 'other' })).toEqual(d);
    await expect(restoreReplies(identity(), null)).rejects.toThrow();
  });
  it('records both judgments and quotes multiline feedback in the report', async () => {
    const input = identity();
    const d = await reply(input);
    d.reason += '\n## editorial note';
    const report = peerReport([d], input.analysis, (_, en) => en);
    expect(report).toContain('Initial judgment · Undecided');
    expect(report).toContain('Response to the review · Agree with the review');
    expect(report).toContain('\n    ## editorial note');
    expect(report).toContain('No author comments included.');
    expect(peerReport([], input.analysis, x => x)).toBe('');
  });
});

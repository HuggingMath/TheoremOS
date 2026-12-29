import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import {
  cleanTranscription,
  anchorSteps,
  locateSteps,
  manuscriptSteps,
  citation,
  deriveWork,
  findSources,
  freshWork,
  insertText,
  linesOf,
  lineReviews,
  reviewIssues,
  matchesReview,
  noteHref,
  numberedLines,
  selection,
  withRevision,
  workRequest,
} from '../apps/web/client/derivationNotebook';
import { integerTrial, runTrial, stepTrial, type Trial } from '../apps/web/client/integerTrial';
import { examplePaper } from '../apps/web/client/readingExample';
import type { ResearchProblemDraft } from '../apps/web/client/researchProblemDraft';

describe('manuscript coordinates and annotations', () => {
  it('extracts normalized positions, accepts legacy text and ignores invalid boxes', () => {
    const parsed = manuscriptSteps('@box(10, 0, 920, 81) x=1\n\n@box(100,90,20,100) y=2\n@box(0,0,1001,70) z=3\nt=4');
    expect(parsed.text).toBe('x=1\ny=2\nz=3\nt=4');
    expect(parsed.regions).toEqual([{ start: 0, quote: 'x=1', box: [10, 0, 920, 81] }]);
  });
  it('keeps an exact range after insertion, leaves stale and ambiguous notes unlinked', () => {
    const anchor = anchorSteps(['a', 'b', 'c'], { start: 1, end: 2 });
    expect(locateSteps(['x', 'a', 'b', 'c'], anchor)).toEqual({ start: 2, end: 3 });
    expect(locateSteps(['a', 'x', 'c'], anchor)).toBeUndefined();
    expect(locateSteps(['b', 'c', 'b', 'c'], anchor)).toBeUndefined();
  });
  it('keeps the previous annotation and does not redraft a timeline when only selecting', () => {
    const first = withRevision(
      undefined,
      {
        ...draft(),
        annotations: [{ id: crypto.randomUUID(), start: 0, quote: 'x=2', kind: 'verify', body: 'sign', time: 1 }],
      },
      1,
    );
    const second = withRevision(
      first,
      { ...first, annotations: [{ ...first.annotations![0]!, kind: 'understood', time: 2 }] },
      2,
    );
    expect(second.versions[0]?.annotations?.[0]?.kind).toBe('verify');
    const selected = withRevision(second, { ...second, start: 1, end: 1 }, 3);
    expect(selected.progressAt).toBe(2);
    expect(selected.versions).toHaveLength(1);
  });
});

const draft = () =>
  freshWork({
    scope: 'read:example:1',
    title: 'Consider both signs',
    problem: 'Real x',
    initial: 'x^2=4\n\n|x|=2\nx=2',
  });
describe('step reviews and integer experiments', () => {
  it('keeps earlier context, ignores later steps and binds only complete reviews to the original lines', () => {
    const note = { ...draft(), start: 1, end: 1 };
    const request = workRequest(note, 'review', 'zh', '');
    expect(request.body.stepReview).toBe(true);
    expect(request.body.source).toContain('[1] x^2=4');
    expect(request.body.source).not.toContain('[3]');
    expect(request.selected).toBe('[2] |x|=2');
    const response = {
      kind: 'review' as const,
      selected: request.selected,
      problem: note.problem,
      reviewPrefix: 'x^2=4\n|x|=2',
      citations: [],
      question: '',
      time: 2,
      model: 'fixture',
      answer: '@step(2,sound)\n@basis taking square roots\n@conditions real x\n@next check signs',
    };
    expect(lineReviews(response)).toEqual([
      { index: 1, verdict: 'sound', basis: 'taking square roots', conditions: 'real x', next: 'check signs' },
    ]);
    expect(matchesReview(note, response)).toBe(true);
    expect(matchesReview({ ...note, text: 'x^2=9\n|x|=2' }, response)).toBe(false);
    expect(matchesReview({ ...note, problem: 'Positive x' }, response)).toBe(false);
    expect(lineReviews({ ...response, reviewPrefix: undefined })).toBeUndefined();
    expect(lineReviews({ ...response, answer: response.answer.replace('2,sound', '1,sound') })).toBeUndefined();
    expect(lineReviews({ ...response, answer: response.answer + '\ntruncated' })).toBeUndefined();
    const both = { ...response, selected: numberedLines(note.text, 1, 2), reviewPrefix: linesOf(note.text).join('\n') };
    expect(lineReviews(both)).toBeUndefined();
    expect(
      lineReviews({
        ...both,
        answer: response.answer + '\n@step(3,gap)\n@basis sign\n@conditions x≥0 missing\n@next x=-2',
      })?.[1]?.index,
    ).toBe(2);
  });
  it('keeps a true target separate from a flawed argument and follows only its reported dependencies', () => {
    const note = {
      ...draft(),
      problem: 'For real x with x² = 4, prove x⁴ = 16.',
      text: '  x² = 4\n\nx = 2\nx³ = 8\nx⁴ = 16\nx⁴ = 16',
      gap: 'a previously suggested repair',
      end: 4,
    };
    const request = workRequest(note, 'review', 'en', '');
    expect(request.body).toMatchObject({ wholeReview: true, stepReview: true, history: [] });
    expect(request.body.source).not.toContain(note.gap);
    expect(request.reviewPrefix).toBe(note.text);
    const withPremises = { ...note, premiseCount: 2 };
    expect(workRequest(withPremises, 'review', 'en', '').body.question).toContain('lines 1–2 as premises');
    const row = (n: number, verdict: string, uses: string) =>
      [
        '@step(' + n + ',' + verdict + ')',
        '@basis reason',
        '@conditions assumptions',
        '@next check',
        '@uses ' + uses,
      ].join('\n');
    const answer = [
      row(1, 'sound', '-'),
      row(2, 'incorrect', '1'),
      row(3, 'sound', '2'),
      row(4, 'sound', '1, 3'),
      row(5, 'sound', '1'),
    ].join('\n');
    const response = {
      kind: 'review' as const,
      question: '',
      time: 2,
      model: 'fixture',
      citations: [],
      answer,
      selected: request.selected,
      reviewPrefix: request.reviewPrefix,
      wholeReview: request.body.wholeReview,
      problem: note.problem,
    };
    const rows = lineReviews(response)!;
    const { first, affected } = reviewIssues(rows);
    expect(first).toMatchObject({ index: 1, verdict: 'incorrect', uses: [0] });
    expect([...affected]).toEqual([2, 3]);
    expect(reviewIssues([rows[0]!]).first).toBeUndefined();
    expect(matchesReview(note, response)).toBe(true);
    expect(matchesReview(withPremises, response)).toBe(false);
    expect(matchesReview(withPremises, { ...response, premiseCount: 2 })).toBe(true);
    expect(withRevision(withPremises, note, 3).versions[0]?.premiseCount).toBe(2);
    expect(matchesReview({ ...note, text: note.text + '\nx² = 4' }, response)).toBe(false);
    expect(matchesReview({ ...note, text: note.text.trim() }, response)).toBe(false);
    expect(matchesReview({ ...note, sources: [citation('bessel', examplePaper(), 1)] }, response)).toBe(false);
    for (const invalid of ['4', '5', '0', '1,1', '1,wrong']) {
      expect(lineReviews({ ...response, answer: answer.replace('1, 3', invalid) })).toBeUndefined();
    }
    const unknown = lineReviews({ ...response, answer: answer.replace('1, 3', '?') })!;
    expect([...reviewIssues(unknown).affected]).toEqual([2]);
    expect(lineReviews({ ...response, selected: numberedLines(note.text, 1) })).toBeUndefined();
    expect(lineReviews({ ...response, answer: answer.slice(0, -3) })).toBeUndefined();
  });
  it('replays the exact preceding relations and never drops a sign restriction in full reviews', () => {
    const lines = ['$x²=4$', '$|x|=2$', '$x=2$'];
    const check = stepTrial(lines, 2, true)!;
    expect(check.trial.assumption).toBe('x²=4, |x|=2');
    expect(check.witness).toEqual({ x: -2n, lhs: -2n, rhs: 2n });
    expect(runTrial(check.trial)?.summary.witness).toMatchObject({ x: -2, lhs: '-2', rhs: '2' });
    const restricted = ['x≥0', ...lines];
    expect(stepTrial(restricted, 1, true, 2)).toBeUndefined();
    expect(stepTrial(restricted, 3, true, 2)).toMatchObject({ tested: 1, witness: undefined });
    expect(stepTrial(restricted, 3, false)?.witness?.x).toBe(-2n);
    expect(stepTrial(['x is nonnegative', ...lines], 3, true)).toBeUndefined();
    expect(stepTrial(lines, 0, true)).toBeUndefined();
  });
  const trial: Trial = { assumption: 'x² = a²', conclusion: 'x = a', x: [-3, 3], a: [1, 3] };
  it('records all eligible cases and replays serialized parameter ranges with additional conditions', () => {
    const result = runTrial(trial)!;
    expect(result.summary).toEqual({
      tested: 6,
      failed: 3,
      witness: { x: -1, a: 1, lhs: '-1', rhs: '1', holds: false },
    });
    expect(runTrial({ ...trial, assumption: 'x² = a²，x ≥ 0' })?.summary).toEqual({ tested: 3, failed: 0 });
    const old = withRevision(undefined, draft(), 1);
    const experiment = {
      time: 2,
      trial,
      result: result.summary,
      ...anchorSteps(linesOf(old.text), { start: 0, end: 1 }),
    };
    const saved = withRevision(old, { ...old, experiments: [experiment] }, 3);
    expect(saved.versions).toEqual([]);
    const copy = JSON.parse(JSON.stringify(saved)).experiments[0];
    expect(runTrial(copy.trial)?.summary).toEqual(copy.result);
    expect(locateSteps(['prefix', ...linesOf(saved.text)], copy)).toEqual({ start: 1, end: 2 });
  });
  it('evaluates a single case, distinguishes empty ranges of eligible inputs and keeps a late counterexample', () => {
    const exact: Trial = { assumption: 'x^2 = 4', conclusion: 'x=2', x: [-2, -2] };
    expect(runTrial(exact)?.summary).toMatchObject({ tested: 1, failed: 1, witness: { x: -2 } });
    expect(runTrial({ ...exact, x: [0, 0] })?.summary).toEqual({ tested: 0, failed: 0 });
    expect(runTrial({ assumption: '', conclusion: 'x<8', x: [0, 8] })?.samples.at(-1)?.x).toBe(8);
    expect(runTrial({ assumption: '', conclusion: 'x^12 = 0', x: [100, 100] })?.summary.witness?.lhs).toBe(
      '1000000000000000000000000',
    );
  });
  it('rejects missing parameters, malformed powers, fractional or oversized ranges', () => {
    for (const x of [
      [3, 1],
      [0, 2000],
      [0, 0.5],
      [-1000001, -1000001],
    ] as Trial['x'][])
      expect(runTrial({ ...trial, x })).toBeUndefined();
    expect(runTrial({ ...trial, a: undefined })).toBeUndefined();
    for (const conclusion of ['a^13 = x', 'a^2^3=x', 'x^2a=1', '1 2=12', 'a(x)=1'])
      expect(runTrial({ ...trial, conclusion })).toBeUndefined();
  });
});
describe('editable proof notebooks', () => {
  it('resumes the correct paper section, problem editor or standalone discussion', () => {
    const params = (scope?: string) => new URL(noteHref('saved', 'zh', scope), 'https://example.org/').searchParams;
    expect(Object.fromEntries(params('read:bessel:1'))).toEqual({
      mode: 'read',
      notebook: 'saved',
      lang: 'zh',
      paper: 'bessel',
      section: '2',
    });
    expect(params('solve:home').get('mode')).toBe('solve');
    expect(params('read:discussion:0').get('mode')).toBe('discuss');
    expect(params().get('notebook')).toBe('saved');
  });
  it('normalizes fenced OCR output and preserves ambiguous symbols and backslashes', () => {
    expect(cleanTranscription('```latex\n$\\sqrt{x}=[?]$\n```')).toBe('$\\sqrt{x}=[?]$');
    expect(linesOf(draft().text)).toHaveLength(3);
    expect(numberedLines(draft().text, 1, 2)).toBe('[2] |x|=2\n[3] x=2');
  });
  it('selects one line or every line between the two endpoints', () => {
    expect(selection(1)).toEqual({ start: 1, end: 1 });
    expect(selection(2, 1)).toEqual({ start: 1, end: 2 });
    expect(selection(1, 2)).toEqual({ start: 1, end: 2 });
    expect(selection(0, 2)).toEqual({ start: 0, end: 2 });
  });
  it('tests the exact condition and claim over the given integer range', () => {
    expect(integerTrial('$\\sqrt{x^2}=2$', 'x = 2')?.witness).toEqual({ x: -2n, lhs: -2n, rhs: 2n });
    expect(integerTrial('x²=4', '|x|=2')).toEqual({ tested: 2, witness: undefined });
    expect(integerTrial('$x²=4,x\\geq 0$', 'x=2')).toEqual({ tested: 1, witness: undefined });
    expect(integerTrial('x\\leqa', 'x=0')).toBeUndefined();
    expect(integerTrial('x^{1}2=4', 'x=2')).toBeUndefined();
    expect(integerTrial('x≥0', 'x^{12} \\geq 0')).toEqual({ tested: 101, witness: undefined });
    expect(integerTrial('x>100', '1=0')).toEqual({ tested: 0, witness: undefined });
    expect(integerTrial('', 'x^2 + x >= 0')).toEqual({ tested: 201, witness: undefined });
  });
  it('rejects unsupported relations and exponents without evaluating them', () => {
    for (const bad of ['0 < x < 5', 'x^13=1', 'x^3%6=x%6', '2*3=6', 'x=x+', 'x+1', 'x(a)=4']) {
      expect(integerTrial('', bad)).toBeUndefined();
      expect(integerTrial(bad, 'x=1')).toBeUndefined();
    }
  });
  it('keeps the previous confirmed steps and plans when a revision replaces them', () => {
    const first = withRevision(undefined, { ...draft(), confirmed: true, next: 'try -2', gap: 'sign' }, 1);
    const next = withRevision(first, { ...first, text: 'x=2 or x=-2', next: '', gap: '' }, 2);
    expect(next.versions[0]).toMatchObject({ text: draft().text, confirmed: true, next: 'try -2', gap: 'sign' });
    expect(withRevision(next, { ...next, depth: 3 }, 3).versions).toHaveLength(1);
  });
  it('limits hints to the requested lines and depth without resending the image or previous answers', () => {
    const r = workRequest({ ...draft(), start: 1, end: 2, depth: 2, photo: 'private photo' }, 'hint', 'zh', '');
    expect(r.body.question).toContain('lines 2–3');
    expect(r.body.question).toContain('intermediate goal');
    expect(r.body.practice).toBe(true);
    expect(JSON.stringify(r)).not.toContain('private photo');
    expect(r.body.history).toEqual([]);
    const audit = workRequest(
      { ...draft(), gap: 'my guess', tried: 'previous attempt', next: 'my plan' },
      'audit',
      'en',
      'old verdict',
    );
    expect(audit.body.question).not.toContain('old verdict');
    expect(audit.body.source).not.toMatch(/my guess|previous attempt|my plan/u);
    expect(audit.body.practice).toBe(false);
  });
  it('retains the source marker and quote in comparisons, including after a search', () => {
    const source = citation('bessel', examplePaper(), 1);
    const [hit] = findSources([source], 'Theorem 2');
    expect(hit?.section).toBe(1);
    const request = workRequest({ ...draft(), sources: [source] }, 'compare', 'zh', '');
    expect(request.body.source).toContain(source.quote);
    expect(request.body.source).toContain('[L. 15]');
  });
  it('checks the pinned upstream bytes and carries immutable attribution into the draft', async () => {
    const code = 'theorem x : True := by trivial';
    const digest = createHash('sha256').update(code).digest('hex');
    const candidate: ResearchProblemDraft = {
      title: 'An example',
      statement: 'True',
      text: 'True',
      draftId: 'fixed',
      source: code,
      sourceDigest: digest,
      environment: 'mathlib',
      sourceUrl: 'https://huggingmath.com/solutions/1',
      sourceIncluded: true,
      upstream: { credit: 'Published author', version: digest, proofUrl: '/classics/proof.lean' },
    };
    const note = await deriveWork(candidate, async () => code);
    expect(note.origin?.code).toBe(code);
    expect(insertText({ ...note, text: 'changed' })).toContain('Published author');
    expect(insertText({ ...note, text: 'changed' })).toContain(digest);
    await expect(deriveWork(candidate, async () => code + ' revised')).rejects.toThrow('Changed source');
  });
});

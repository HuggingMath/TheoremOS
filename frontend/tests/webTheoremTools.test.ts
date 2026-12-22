import { describe, expect, it } from 'vitest';
import { findSources, freshWork, workRequest, type ResponseNote } from '../apps/web/client/derivationNotebook';
import { compareAssumptions, hypothesisReview, standardReferences } from '../apps/web/client/theoremTools';
import { readingPrompt, readingQuestion } from '../apps/web/reading';

const refs = standardReferences('zh');
const source = refs.find(ref => ref.book === 'standard:roots')!;
const note = {
  ...freshWork({
    scope: 'solve:example',
    title: 'Roots',
    problem: 'Real x',
    initial: 'x^2=4\nx=2\nlater line',
    source,
  }),
  start: 1,
  end: 1,
  confirmed: true,
};

describe('theorems for the selected step', () => {
  it('orders relevant statements, keeping the original citation and bilingual names', () => {
    expect(findSources(refs, '', 'x²=4')[0]).toBe(source);
    expect(findSources(refs, 'DCT')[0]?.label).toBe('控制收敛定理');
    expect(findSources(standardReferences('en'), '支配收敛')[0]?.book).toBe('standard:dominated');
    const imported = { book: 'paper', section: 1, label: 'Local theorem', quote: '$\\int_0^1 g$', arxiv: '2101.12345' };
    expect(findSources([...refs, imported], '∫ 2101.12345')).toEqual([imported]);
    expect(findSources([source], 'x^3')).toEqual([]);
  });
  it('uses the cited evidence and the prefix, and keeps the rest of the proof private', () => {
    const request = workRequest(note, 'conditions', 'zh', '');
    expect(request.selected).toBe('[2] x=2');
    expect(request.body.source).toContain('[1] x^2=4');
    expect(request.body.source).toContain('[S1] ' + source.label);
    expect(request.body.source).not.toContain('later line');
    const prompt = readingPrompt(readingQuestion.parse(request.body));
    expect(prompt.instructions).toContain('@hypothesis');
    const change = workRequest(note, 'generalize', 'en', 'Remove nonnegativity.');
    expect(change.body.source).not.toContain('later line');
    expect(change.body.question).toContain('Remove nonnegativity.');
    expect(readingPrompt(readingQuestion.parse(change.body)).instructions).toContain('counterexample');
  });
  it('falls back to prose for missing evidence, invalid source IDs or incomplete reports', () => {
    const answer = '@hypothesis(S1,missing) x≥0\n@basis Missing sign\n@next Test x=-2\n@application Cannot conclude';
    const reply: ResponseNote = {
      kind: 'conditions',
      model: 'demo',
      time: 1,
      question: '',
      selected: '[2] x=2',
      citations: [source],
      answer,
    };
    expect(hypothesisReview(reply)?.checks[0]).toMatchObject({ source: 0, status: 'missing', condition: 'x≥0' });
    expect(hypothesisReview({ ...reply, answer: answer.replace('S1', 'S2') })).toBeUndefined();
    expect(hypothesisReview({ ...reply, answer: answer.split('@application')[0]! })).toBeUndefined();
    expect(hypothesisReview({ ...reply, citations: refs })).toBeUndefined();
  });
  it('compares on the same integer grid and keeps counterexamples distinct from empty tests', () => {
    const comparison = compareAssumptions('x^2=4, x≥0', 'x^2=4', 'x=2')!;
    expect(comparison.variant.trial.x).toEqual(comparison.original.trial.x);
    expect(comparison.original.result).toEqual({ tested: 1, failed: 0 });
    expect(comparison.variant.result.witness?.x).toBe(-2);
    expect(compareAssumptions('x^2<0', '', 'x≥0')?.original.result.tested).toBe(0);
    expect(compareAssumptions('x>0', 'x>0', 'x≥0')).toBeUndefined();
    expect(compareAssumptions('f continuous', '', 'f bounded')).toBeUndefined();
  });
});

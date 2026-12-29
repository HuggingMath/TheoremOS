import { describe, expect, it } from 'vitest';
import { lessons } from '../scripts/first-review/sets';
import { expandedText, review, suggestion, type Addition } from '../scripts/first-review/setReasoning';
import { sample } from '../scripts/first-review/setExamples';
import { counterexample, sentences } from '../scripts/first-review/setSentences';
import { submission } from '../scripts/first-review/proofDraft';

const zh = (cn: string) => cn;
const en = (_: string, english: string) => english;
const second = lessons[1]!;
const third = lessons[2]!;
const latex =
  '任取 \\(x\\in A\\setminus(B\\cup A)\\)，则 \\(x\\in A\\)，且 \\(x\\notin B\\cup A\\)，这与 \\(x\\in A\\) 矛盾。';

describe('reading a proof without replacing the argument', () => {
  for (const lesson of lessons) {
    it('aligns Chinese and English clauses with the same Lean lines for ' + lesson.name, () => {
      const translations = [zh, en].map(t => {
        const raw = sample(lesson, t);
        const { issue } = review(lesson, raw);
        const additions = issue ? [suggestion(raw, issue)!] : [];
        const result = review(lesson, raw, additions);
        expect(result.issue).toBeUndefined();
        const file = submission(lesson, result.body!);
        result.rows.forEach((row, i) => {
          expect(row.from.every(n => n >= 1 && n <= i && result.rows[n - 1]?.direction === row.direction)).toBe(true);
          expect(file.source.split('\n')[file.firstLine + i]).toBe('  ' + row.lean);
          if (row.sentence && !row.sentence.supplement) {
            const { start, text } = row.sentence;
            expect(raw.slice(start, start + text.length)).toBe(text);
          }
        });
        expect(result.rows.at(-1)?.direction).toBe('reverse');
        return result.body;
      });
      expect(translations[0]).toEqual(translations[1]);
    });
  }

  it('keeps the exact LaTeX and makes an implicit step optional and reversible', () => {
    const first = review(second, latex);
    expect(first.issue?.suggestion).toBe('x ∈ B ∪ A');
    expect(first.issue?.witness).toBeUndefined();
    expect(first.body).toBeUndefined();
    const step = suggestion(latex, first.issue!)!;
    const revised = review(second, latex, [step]);
    expect(revised.rows[3]?.sentence?.supplement).toBe(true);
    expect(revised.rows[3]?.from).toEqual([2]);
    expect(revised.rows[4]?.from).toEqual([3, 4]);
    expect(revised.rows[4]?.sentence?.text).toBe('这与 \\(x\\in A\\) 矛盾');
    expect(revised.rows[5]?.sentence).toBeUndefined();
    expect(revised.body).toContain('Or.inr h2');
    expect(review(second, expandedText(latex, [step])).body).toEqual(revised.body);
    expect(review(second, latex)).toEqual(first);
  });

  it('parses dollar math, spacing commands and prose with precise offsets', () => {
    const raw =
      '  Let $z\\in A\\,\\backslash\\left(B\\cup A\\right)$. Then z belongs to A and $z\\not\\in B\\cup A$. So z is not in A. Contradiction.';
    const result = review(second, raw);
    expect(result.issue).toBeUndefined();
    expect(result.rows[0]?.sentence?.start).toBe(2);
    expect(result.body).toContain('have h4 : z ∉ A := fun ht => h3 (Or.inr ht)');
    expect(result.body).toContain('exact h4 h2');
  });

  it('exhibits a witness for the precise disputed clause and checks every premise', () => {
    const raw = '任取 x ∈ (A ∪ B) ∖ (A ∪ C)，则 x ∈ A ∪ B，故 x ∈ A。剩下的句子。';
    const result = review(third, raw);
    expect(result.rows).toHaveLength(2);
    expect(result.issue?.sentence?.text).toBe('故 x ∈ A');
    expect(result.issue?.witness).toEqual(['x ∉ A', 'x ∈ B', 'x ∉ C']);
    expect(result.issue?.suggestion).toBeUndefined();
    expect(result.body).toBeUndefined();
    expect(counterexample(['∈A∪B', '∉A'], '∈B')).toBeUndefined();
    expect(counterexample(['∈A∖(B∪A)'], '∈B')).toBeUndefined();
    expect(counterexample(['∈A∪B'], '∈A')).toEqual(['∉A', '∈B', '∉C']);
  });

  it('fills only one dependency at a time and preserves positions of later clauses', () => {
    const raw = '任取 x∈(A∪B)∖(A∪C)，故 x∈B。';
    const steps: Addition[] = [];
    for (const text of ['x ∈ A ∪ B', 'x ∉ A ∪ C', 'x ∉ A']) {
      const issue = review(third, raw, steps).issue!;
      expect(issue.suggestion).toBe(text);
      steps.push(suggestion(raw, issue)!);
    }
    const current = review(third, raw, steps);
    expect(current.rows[4]?.sentence?.start).toBe(raw.indexOf('故'));
    expect(current.rows[4]?.from).toEqual([2, 4]);
    expect(review(third, expandedText(raw, steps)).rows.map(r => r.lean)).toEqual(current.rows.map(r => r.lean));
  });

  it('uses explicit intermediate differences on both sides', () => {
    const raw = sample(third, zh)
      .replace('从而 x ∈ (B', 'x ∈ B ∖ A，从而 x ∈ (B')
      .replace('则 x ∈ B，', '则 x ∈ B ∖ A，x ∈ B，');
    const result = review(third, raw);
    expect(result.issue).toBeUndefined();
    expect(result.rows[7]?.from).toEqual([7, 5]);
    expect(result.rows[10]?.from).toEqual([10]);
    expect(result.rows[11]?.from).toEqual([10]);
  });

  it('stops at unsupported clauses, mismatched variables, spurious citations and extra text', () => {
    for (const extra of [
      '显然成立',
      'y 属于 A',
      'x ∉ A ∪ B ∖ C',
      '这与 x∈C 矛盾',
      '这与 x ∈ A ∖ (B ∪ A) 矛盾',
      'x ∈ B',
    ]) {
      const result = review(second, '取 x ∈ A ∖ (B ∪ A)，x ∈ A，x ∉ B ∪ A，x ∈ B ∪ A，' + extra + '。');
      expect(result.issue?.sentence?.text).toBe(extra);
      expect(result.issue?.witness).toBeUndefined();
      expect(result.issue?.suggestion).toBeUndefined();
      expect(result.body).toBeUndefined();
    }
    expect(review(lessons[0]!, sample(lessons[0]!, zh) + ' x∈B').body).toBeUndefined();
    expect(review(second, 'x'.repeat(4001)).issue?.reason[0]).toContain('4,000');
    expect(sentences('取 x ∈ (A ∪ B')[0]?.fact).toBeUndefined();
  });

  it('requires both nontrivial inclusions and keeps their assumptions separate', () => {
    const [forward, back] = sample(third, zh).split('反之');
    expect(review(third, forward!).issue?.reason[1]).toContain('reverse inclusion');
    expect(review(third, '反之' + back).issue?.reason[1]).toContain('forward inclusion');
    expect(review(third, forward + '反之，取 x ∈ B。').issue?.reason[1]).toContain('starting assumption');
    const bad = review(third, forward + '反之，取 y ∈ (B ∖ A) ∖ C，y ∈ A。');
    expect(bad.issue?.witness).toEqual(['y ∉ A', 'y ∈ B', 'y ∉ C']);
  });
});

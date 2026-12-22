import { describe, expect, it } from 'vitest';
import { arxivNumber, indexManuscript, references, sectionTitle, sourceForAI } from '../apps/web/client/readingSource';
import { exampleHints, examplePaper } from '../apps/web/client/readingExample';

describe('manuscript indexing', () => {
  it('separates headings from references at a line break and retains PDF page anchors', () => {
    const pages = [
      'See also\ntheorem 4.1. Namely, a related result.\n1.2. Proposition. A\nProof. B □\n8.2 Theorem. C\nProof. D',
      'E ∎\nLemma 8.3. F\nProof of Lemma. G □\nCorollary. H\nReferences\nTheorem 77. Unrelated',
    ];
    const paper = indexManuscript(pages, 'paper', new Blob());
    expect(paper.sections.map(s => s.title)).toEqual([
      'Proposition 1.2',
      'Theorem 8.2',
      'Lemma 8.3',
      'Corollary · p. 2',
    ]);
    expect(paper.sections[1]?.proof.map(p => [p.page, p.text])).toEqual([
      [1, 'D'],
      [2, 'E'],
    ]);
    expect(paper.sections[2]?.proof[0]?.text).toBe('G');
    expect(paper.sections[3]?.statement.text).toBe('H');
  });
  it.each(['zh', 'en'] as const)('preserves source lines, math and dependencies in the %s sample', language => {
    const paper = examplePaper(language);
    const main = paper.sections[1]!;
    const name = sectionTitle(main.title, language);
    expect(name).toBe(language === 'zh' ? '定理 2 · 贝塞尔不等式' : 'Theorem 2 · Bessel’s inequality');
    expect(references(paper, paper.sections[2]!)).toEqual([paper.sections[0], main]);
    expect(exampleHints.map(hints => hints.length)).toEqual([3, 3, 3]);
    for (const text of [paper.pages[0]!, ...exampleHints.flat().map(hint => hint[language])]) {
      expect(text.trim()).not.toBe('');
      expect(/\p{Script=Han}/u.test(text)).toBe(language === 'zh');
    }
    expect(main.statement.line).toBe(15);
    expect(main.statement.text).toContain('$$\\sum');
    expect(main.proof).toHaveLength(3);
    expect(references(paper, main)).toEqual([paper.sections[0]]);
    const input = sourceForAI(paper, main, main.proof[1]);
    expect(input).toContain('Selected passage: [L. 22]');
    expect(input).toContain('Lemma 1');
    expect(input).not.toContain('Corollary');
  });
  it('ignores commented environments and resolves TeX labels', () => {
    const paper = indexManuscript(
      [
        String.raw`% \begin{lemma}Hidden\end{lemma}
\begin{lem}\label{lem:test}A\end{lem}
\begin{thm}B\end{thm}
\begin{proof}See \ref{lem:test}.\end{proof}`,
      ],
      'source',
    );
    expect(paper.sections).toHaveLength(2);
    expect(references(paper, paper.sections[1]!)).toEqual([paper.sections[0]]);
  });
  it('labels unstructured excerpts by source and marks incomplete context for large inputs', () => {
    const paper = indexManuscript(['Plain text without headers.\n'.repeat(5000)], 'excerpt');
    expect(paper.sections[0]?.title).toBe('L. 1');
    const input = sourceForAI(paper);
    expect(input).toContain('truncated');
    expect(input.length).toBeLessThanOrEqual(96000);
  });
  it('normalizes arXiv links, versions, and old identifiers', () => {
    expect(arxivNumber('https://arxiv.org/pdf/2305.12345v2.pdf#page=4')).toBe('2305.12345v2');
    expect(arxivNumber('arXiv: math/0211159')).toBe('math/0211159');
    expect(arxivNumber('https://example.com/pdf/2305.12345')).toBe('');
  });
});

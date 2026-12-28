import { describe, expect, it } from 'vitest';
import {
  indexProof,
  matchingTargets,
  parsePreviewRange,
  pastedLeanSource,
  targetForRange,
  previewLines,
  selectedTarget,
} from '../apps/web/client/proofImport';

describe('importing a Lean proof', () => {
  it('keeps namespaced targets beyond the outline limit and skips unfinished defaults', () => {
    const proof = [
      ...Array.from({ length: 401 }, (_, i) => 'theorem fact' + i + ' : True := trivial'),
      'namespace A',
      'lemma same : True := trivial',
      'end A',
      'namespace B',
      'lemma same : True := trivial -- sorry',
      'lemma tail : True := by admit',
      'end B',
    ];
    const { targets, lines } = indexProof(proof.join('\r\n'));
    expect(lines).toBe(proof.length);
    expect(indexProof('a\r\nb\r\n').lines).toBe(2);
    expect(indexProof('a\nb\n\n').lines).toBe(3);
    expect(targets).toHaveLength(404);
    expect(selectedTarget(targets, '')?.qualifiedName).toBe('B.same');
    expect(selectedTarget(targets, 'A.same')?.line).toBe(403);
    expect(selectedTarget(targets, 'B.tail')?.sorry).toBe(true);
    expect(selectedTarget(targets, 'A.renamed')).toBeUndefined();
    expect(matchingTargets(targets, ' same ').map(t => t.qualifiedName)).toEqual(['A.same', 'B.same']);
    expect(matchingTargets(targets, 'b.')).toHaveLength(2);
    expect(matchingTargets(targets, 'L406')).toEqual([selectedTarget(targets, 'B.same')]);
    expect(matchingTargets(targets, '403')).toEqual([selectedTarget(targets, 'A.same')]);
  });

  it('matches lines inside one proof before merging, ignoring comments and other commands', () => {
    const source = [
      'namespace First',
      'lemma chosen : True := by',
      '  -- theorem hidden : False := by sorry',
      '  exact True.intro',
      '',
      '/- text -/',
      '#check chosen',
      'example : True := by',
      '  trivial',
      'def unrelated := 1',
      'end First',
      'namespace Second',
      'lemma chosen : True := by sorry',
      'end Second',
    ].join('\r\n');
    const line = (start: number, end = start) => indexProof(source, { start, end }).linked;
    expect(line(4)).toBe('First.chosen');
    expect(line(2, 4)).toBe('First.chosen');
    expect(line(13)).toBe('Second.chosen');
    for (const n of [1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 5000]) expect(line(n)).toBeUndefined();
    expect(line(4, 13)).toBeUndefined();
    expect(line(2, 9999)).toBeUndefined();
  });

  it('finds the proof at the end of a large source even with repeated short names', () => {
    const source =
      'lemma start : True := trivial\n' +
      '-- note\n'.repeat(20000) +
      'namespace Long\ntheorem finish : True := by\n  trivial';
    expect(indexProof(source, { start: 20004, end: 20004 }).linked).toBe('Long.finish');
  });

  it('previews original line numbers across mixed line endings and page boundaries in a long file', () => {
    const prefix = 'x\r\ny\rz\n'.repeat(6666);
    const source = prefix + 'namespace A\r\ntheorem chosen : True := by\r  trivial\n\nend A\r\n';
    const { targets, offsets, lines } = indexProof(source);
    const chosen = selectedTarget(targets, 'A.chosen')!;
    expect(lines).toBe(20003);
    expect(previewLines(source, offsets, chosen.line - 1)).toEqual([
      { line: 19999, text: 'namespace A' },
      { line: 20000, text: 'theorem chosen : True := by' },
      { line: 20001, text: '  trivial' },
      { line: 20002, text: '' },
      { line: 20003, text: 'end A' },
    ]);
    expect(
      previewLines(source, offsets, 127)
        .slice(0, 3)
        .map(row => row.text),
    ).toEqual(['x', 'y', 'z']);
    expect(previewLines(source, offsets, 129)[0]).toEqual({ line: 129, text: 'z' });
    expect(previewLines(source, offsets, lines + 1)).toEqual([]);
  });

  it('bounds an unusually long line without splitting a Unicode character or losing the following theorem', () => {
    const source = '-- ' + 'x'.repeat(2044) + '𝔽'.repeat(10000) + '\ntheorem finalStep : True := trivial';
    const index = indexProof(source);
    const rows = previewLines(source, index.offsets, 1);
    expect(rows[0]?.text).toBe('-- ' + 'x'.repeat(2044) + '…');
    expect(rows[1]).toEqual({ line: 2, text: 'theorem finalStep : True := trivial' });
    expect(index.targets[0]?.line).toBe(2);
  });

  it('uses original source lines for proof-body jumps, theorem searches and pinned links', () => {
    const source = [
      'namespace A',
      'theorem same : True := by',
      '  -- misleading proof text',
      '  trivial',
      'end A',
      'namespace B',
      'lemma same : True := by',
      '  /- ignore',
      '     this -/',
      '  exact True.intro',
      '',
      'example : True := by',
      '  trivial',
      'def value := 42',
      'end B',
    ].join('\r\n');
    const { targets, owners, lines } = indexProof(source);
    const jump = (term: string) => {
      const range = parsePreviewRange(term, lines)!;
      return targetForRange(targets, owners, range)?.qualifiedName;
    };
    expect(jump('4')).toBe('A.same');
    expect(jump(' #L7-L10 ')).toBe('B.same');
    expect(jump('l10')).toBe('B.same');
    expect(jump('2-4')).toBe('A.same');
    for (const term of ['3', '8', '9', '11', '12', '13', '14', '15', 'L4-L10']) expect(jump(term)).toBeUndefined();
    expect(matchingTargets(targets, 'L10', owners)).toEqual([targets[1]]);
    expect(matchingTargets(targets, 'L13', owners)).toEqual([]);
    expect(matchingTargets(targets, 'same', owners)).toEqual(targets);
    expect(indexProof(source, { start: 7, end: 10 }).linked).toBe(jump('7-10'));
  });

  it('recognizes attributes on the declaration itself and stops before the next attributed command', () => {
    const source = [
      'namespace Sample',
      '@[simp] theorem identity (n : Nat) : n ^ 3 % 6 = n % 6 := by',
      '  rfl',
      '@[simp]',
      'theorem next : True := trivial',
      'end Sample',
    ].join('\n');
    const { targets, owners, linked } = indexProof(source, { start: 2, end: 3 });
    expect(linked).toBe('Sample.identity');
    expect(matchingTargets(targets, 'L3', owners)).toEqual([targets[0]]);
    expect(matchingTargets(targets, 'L4', owners)).toEqual([]);
    expect(matchingTargets(targets, 'L5', owners)).toEqual([targets[1]]);
  });

  it('rejects invalid or out-of-bounds jumps and resolves far-away tactics without confusing adjacent proofs', () => {
    const source =
      'theorem longProof : True := by\n' + '  -- step\n'.repeat(19999) + '  trivial\ntheorem last : True := trivial';
    const { targets, owners, lines } = indexProof(source);
    for (const bad of ['', 'L0', '-1', '1.1', '1e2', 'L2-L1', '20003', 'L1-L20003', 'L9007199254740992', '3foo'])
      expect(parsePreviewRange(bad, lines)).toBeUndefined();
    expect(targetForRange(targets, owners, parsePreviewRange('L20001', lines)!)?.qualifiedName).toBe('longProof');
    expect(targetForRange(targets, owners, parsePreviewRange('#L20001-L20002', lines)!)).toBeUndefined();
    expect(matchingTargets(targets, '20002', owners)).toEqual([targets[1]]);
  });

  it('keeps an unfinished theorem visible when every proof has a placeholder', () => {
    const { targets } = indexProof('lemma tail : True := by sorry');
    expect(selectedTarget(targets, '')).toMatchObject({ qualifiedName: 'tail', sorry: true });
  });

  it('unwraps only one labelled Lean block and preserves code indentation', () => {
    const proof = 'theorem result : True := by\n  trivial';
    const block = '```lean4\n' + proof + '\n```';
    expect(pastedLeanSource('\uFEFF' + block.replace(/\n/gu, '\r\n'))).toBe(proof);
    expect(pastedLeanSource('```Lean\n```')).toBe('');
    for (const text of ['See below\n' + block, block + '\n' + block, block.replace('lean4', 'python'), proof]) {
      expect(pastedLeanSource(text)).toBe(text);
    }
  });
});

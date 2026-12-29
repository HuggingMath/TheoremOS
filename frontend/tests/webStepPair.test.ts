import { describe, expect, it } from 'vitest';
import { evaluate, comparison } from '../scripts/first-review/affine';
import { conflictSample } from '../scripts/first-review/paperConflict';
import { sourceSelection } from '../scripts/first-review/sourcePick';
import { pairChoices, pairRecord, pairReport, reviewPair, type Pair } from '../scripts/first-review/stepPair';

const zh = (x: string) => x;
const en = (_: string, s: string) => s;
function select(source = conflictSample, extra = '', a = 0, b = 1): Pair {
  const choices = pairChoices(source);
  return { premise: choices[a]!, conclusion: choices[b]!, example: source === conflictSample, extra };
}
function run(pair: Pair) {
  const result = reviewPair(pair, zh);
  if (typeof result === 'string') throw Error(result);
  return result;
}

describe('A selected implication and its converse', () => {
  it('separates the two implications, with exact substitution in the original square equality', () => {
    const { base } = run(select());
    expect(base.forward.status).toBe('valid');
    expect(base.converse.status).toBe('false');
    expect(base.converse.lines.join(' ')).toContain('x = 1, y = -1');
    expect(base.converse.lines.join(' ')).toContain('1 = 1');
    expect(base.converse.lines.join(' ')).toContain('1 = -1');
  });
  it('excludes the first point and finds a second one with just y nonnegative', () => {
    const { base, revised } = run(select(conflictSample, 'y ≥ 0'));
    expect(evaluate(comparison('y>=0')!, base.converse.point!)!.ok).toBe(false);
    expect(revised!.converse.lines[0]).toContain('被排除');
    expect(revised!.converse.lines[1]).toBe('x = -1, y = 1');
  });
  it('retains a point when it satisfies the new condition', () => {
    const { base, revised } = run(select(conflictSample, 'x>=0'));
    expect(revised!.converse.point).toEqual(base.converse.point);
    expect(revised!.converse.lines[0]).toContain('仍满足');
  });
  it.each(['x≥0\ny≥0', 'x≤0\ny≤0'])('checks both signs including the boundary with %s', extra => {
    const { base, revised } = run(select(conflictSample, extra));
    expect(base.converse.status).toBe('false');
    expect(revised!.converse.status).toBe('valid');
    expect(revised!.converse.lines.join(' ')).toContain('只能为 0');
    expect(revised!.forward.status).toBe('valid');
  });
  it('keeps one feasible branch when the other branch is impossible', () => {
    const { revised } = run(select(conflictSample, 'x>0,y>0'));
    expect(revised!.converse.status).toBe('valid');
    expect(revised!.converse.lines.join(' ')).toContain('无解');
  });
  it('does not call a conflicting set of conditions a solution', () => {
    const { revised } = run(select(conflictSample, 'x<0,x>=0'));
    expect(revised!.forward.status).toBe('empty');
    expect(revised!.converse.status).toBe('empty');
  });
  it('flags a conclusion supplied as a condition', () => {
    const { revised } = run(select(conflictSample, 'x=y'));
    expect(revised!.converse.lines.join(' ')).toContain('补充条件本身');
  });
  it('handles an affine base and a perfect square constant', () => {
    const { base, revised } = run(select('$x+y=1$\n$(x+y)^{2}=1$', 'x+y>=0'));
    expect(base.forward.status).toBe('valid');
    expect(base.converse.status).toBe('false');
    expect(revised!.converse.status).toBe('valid');
  });
  it('allows a square claim as the premise, conclusion, or both', () => {
    const { base } = run(select('x^2 = y^2\n(2x)^2 = (2y)^2'));
    expect(base.forward.status).toBe('valid');
    expect(base.converse.status).toBe('valid');
    const neg = run(select('x=-y\nx^2=y^2'));
    expect(neg.base.forward.status).toBe('valid');
    expect(neg.base.converse.status).toBe('false');
  });
  it('requires one point violating both alternatives of a squared conclusion', () => {
    const { base } = run(select('x+y≥0\nx^2=y^2'));
    const p = base.forward.point!;
    expect(evaluate(comparison('x+y>=0')!, p)!.ok).toBe(true);
    for (const row of ['x=y', 'x=-y']) expect(evaluate(comparison(row)!, p)!.ok).toBe(false);
  });
  it('handles strict boundaries and a rational-only witness in a narrow interval', () => {
    const { revised } = run(select('x<1\nx<1/2', 'x>2/3'));
    expect(revised!.forward.status).toBe('false');
    expect(revised!.converse.status).toBe('empty');
    expect(revised!.forward.lines.join(' ')).toContain('/');
  });
  it('handles a third variable and the old missing-citation example', () => {
    const { base, revised } = run(select('x+y≤5\nx≤3', 'y≥z\nz≥2'));
    expect(base.forward.status).toBe('false');
    expect(revised!.forward.status).toBe('valid');
    expect(revised!.converse.status).toBe('false');
  });
  it('keeps the old point fixed while checking a newly introduced variable', () => {
    const yes = run(select(conflictSample, 'z>x'));
    expect(yes.revised!.converse.lines[0]).toContain('仍可取');
    const no = run(select(conflictSample, 'z>0,y>=z'));
    expect(no.revised!.converse.lines[0]).toContain('被排除');
    expect(no.revised!.converse.status).toBe('false');
  });
  it('skips ambiguous syntax, unsupported products and nonsquare constants', () => {
    for (const raw of [
      '-x^2=y^2',
      'x+y^2=y^2',
      '(x)+(y)^2=1',
      'x^2=2',
      'x^2=y',
      '2x^2=y^2',
      'x y = z',
      'x^2=1=1',
      'x^2=1 6',
      '\\alpha=y',
    ]) {
      expect(typeof reviewPair(select('x=y\n' + raw), zh), raw).toBe('string');
    }
  });
  it('checks scope, malformed conditions, count and variable budget before elimination', () => {
    for (const extra of ['x=', 'x<y\nx<y', 'x^2=0', 'w+x+y+z=0', 'x<1,x<2,x<3,x<4,x<5,x<6,x<7'])
      expect(typeof reviewPair(select(conflictSample, extra), zh)).toBe('string');
    expect(typeof reviewPair(select('a=b\nc=d'), zh)).toBe('string');
    expect(typeof reviewPair(select('$x=y$\n\\section{B}\n$x^2=y^2$'), zh)).toBe('string');
  });
  it('ignores commented text and keeps both columns in a declaration list', () => {
    const source = '% $a=b$\r\n$x=1, y=1$';
    expect(pairChoices(source).map(c => [c.text, c.at.line, c.at.column])).toEqual([
      ['x=1', 2, 2],
      ['y=1', 2, 7],
    ]);
  });
  it('distinguishes repeated formulas in a BOM and CRLF file', () => {
    const source = '\uFEFF$x=y$\r\n$x=y$';
    const choices = pairChoices(source);
    expect(sourceSelection(source, choices, { start: 8, end: 11 })!.hits).toEqual([choices[1]!]);
    expect(run(select(source)).base.converse.status).toBe('valid');
    expect(typeof reviewPair(select(source, '', 0, 0), zh)).toBe('string');
  });
  it('respects the chosen order and omits text and conditions from feedback', () => {
    const pair = select('$x=y$\n$x^2=y^2$\nPrivate wording', 'x>123', 1, 0);
    const result = run(pair);
    const data = pairRecord(pair, result, 'partly');
    expect(data.premise).toEqual({ line: 2, column: 2 });
    expect(data.base).toEqual({ forward: 'false', converse: 'valid' });
    expect(data.feedback).toBe('partly');
    expect(JSON.stringify(data)).not.toMatch(/123|Private|x=y|y\^2/u);
    expect(pairReport(pair, result, zh)).not.toContain('Private');
  });
  it('reports both versions in English using the exact source spans', () => {
    const pair = select(conflictSample, 'x>=0, y>=0');
    const result = reviewPair(pair, en);
    if (typeof result === 'string') throw Error(result);
    const report = pairReport(pair, result, en);
    expect(report).toContain('L2:2 · x^2=y^2');
    expect(report).toContain('Converse · Counterexample');
    expect(report).toContain('Converse · Holds');
    expect(report).toContain('x>=0 ∧ y>=0');
  });
});

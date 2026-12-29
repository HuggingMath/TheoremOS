import { describe, expect, it } from 'vitest';
import { analyze, recheck, report, revised, roleSample, type Responses } from '../scripts/first-review/paperAnalysis';
import {
  groupedDefinitions,
  markable,
  remapResponses,
  validRange,
  type Mark,
} from '../scripts/first-review/paperMarks';
import { triage } from '../scripts/first-review/paperTriage';

function group(source: string): Mark[] {
  return groupedDefinitions(markable(source), source)[0]!.map(at => ({ at, role: 'definition' }));
}
const run = (source: string, marks: Mark[] = []) => analyze('identity', source, true, marks);

describe('author annotations on a verbatim excerpt', () => {
  it('checks the final discriminant, keeps the three definitions visible and undoes the interpretation', () => {
    const before = run(roleSample);
    expect(triage(before.findings).alerts).toEqual([]);
    const marks = group(roleSample);
    const after = run(roleSample, marks);
    expect(after.conditions.map(c => c.text)).toEqual(['A=1', 'B=-2pu', 'C=u^{2}']);
    const target = after.findings.at(-1)!;
    expect(target.status).toBe('counterexample');
    expect(target.reason[1]).toContain('p = 3/2 · u = 3 · -45 ≠ -135/4');
    expect(target.at.text).toBe('4AC-B^{2}=3(1-p^{2})u^{2}');
    expect(target.uses.map(s => s.line)).toEqual([1, 2, 3, 3, 3]);
    expect(triage(analyze('identity', roleSample, false, marks).findings).alerts).toEqual([]);
    expect(run(roleSample, [])).toEqual(before);
    expect(revised(roleSample, after, {})).toBe(roleSample);
  });
  it('distinguishes an assumption from a substitution and checks only eligible counterexamples', () => {
    const text = 'x=y\nx^2=y^2';
    const [at, target] = markable(text);
    const given = run(text, [{ at: at!, role: 'given' }]).findings[0]!;
    expect(given.status).toBe('gap');
    expect(given.reason[1]).not.toContain('≠');
    expect(run(text, [{ at: at!, role: 'definition' }]).findings[0]?.status).toBe('supported');
    const original = 'Let $x=y$. $x^2=y^2$';
    expect(run(original, [{ at: markable(original)[0]!, role: 'check' }]).findings[0]?.status).toBe('counterexample');
    expect(run(text, [{ at: target!, role: 'check' }]).findings.length).toBe(2);
  });
  it('limits the point to the indicated step and intersects it with previous conditions', () => {
    const text = 'x>0\nx^2=x\nx^2=x';
    const [at, check] = markable(text);
    const a = run(text, [
      { at: at!, role: 'given' },
      { at: check!, role: 'check', range: '-1 < x < 1' },
    ]);
    expect(a.findings[0]?.reason[1]).toContain('x = 1/2 · 1/4 ≠ 1/2');
    expect(a.findings[1]?.reason[1]).toContain('x = 2 · 4 ≠ 2');
    for (const range of ['0<y<1', 'x<0', '0≤x≤0'])
      expect(run(text, [{ at: check!, role: 'check', range }]).findings[1]?.status).toBe('gap');
    for (const invalid of ['1 2<x', 'x<y', 'x', 'x>', 'x<1.2', '1<x>2', 'x<2\nx>0'])
      expect(validRange(invalid)).toBe(false);
  });
  it('checks an extra interval even after the author fixes the formula', () => {
    const text = '0<x<1\nx=x';
    for (const range of ['1<x<2', '0<y<1']) {
      const a = run(text, [{ at: markable(text)[1]!, role: 'check', range }]);
      expect(a.findings.at(-1)?.status).toBe('gap');
    }
  });
  it('keeps the author’s cyclic order and intersects the three sign constraints', () => {
    const text = 'x,y,z<0\n\\sum_{cyc}x=0';
    const a = run(text, [{ at: markable(text)[0]!, role: 'given' }]);
    expect(a.findings[0]?.reason[1]).toContain('x = -1 · y = -1 · z = -1 · -3 ≠ 0');
  });
  it('blocks function-as-product in the current scope only', () => {
    const text = '$t(t+1)=t^2$ $t(t+1)=t^2$ \\end{proof} $t(t+1)=t^2$';
    const at = markable(text)[0]!;
    expect(run(text).findings[0]?.status).toBe('counterexample');
    const a = run(text, [{ at, role: 'function', symbol: 't' }]);
    expect(a.findings.map(f => f.status)).toEqual(['unread', 'unread', 'counterexample']);
    expect(a.findings[1]?.uses).toEqual([at]);
  });
  it('keeps unsupported or conflicting definitions open without using an earlier binding', () => {
    const text = 'a=x\na=y\na=x';
    const a = run(
      text,
      markable(text)
        .slice(0, 2)
        .map(at => ({ at, role: 'definition' })),
    );
    expect(a.conditions.length).toBe(1);
    expect(a.findings.map(f => f.status)).toEqual(['unread', 'unread']);
    expect(a.findings[0]?.title[1]).toContain('unavailable');
    expect(run('a=x\na=x', [{ at: markable('a=x\na=x')[1]!, role: 'definition' }]).findings[0]?.status).toBe(
      'counterexample',
    );
  });
  it('rejects stale, duplicate or mismatched anchors', () => {
    const marks = group(roleSample);
    expect(run(roleSample.replace('A=1', 'A=2'), marks).issue).toBeTruthy();
    expect(run(roleSample, [...marks, marks[0]!]).issue).toBeTruthy();
    expect(run(roleSample, [{ at: marks[0]!.at, role: 'function', symbol: 'x' }]).issue).toBeTruthy();
  });
  it('keeps decisions anchored, even if a definition leaves the list', () => {
    const original = run(roleSample);
    const after = run(roleSample, group(roleSample));
    const response = { choice: 'revise' as const, note: 'check', replacement: '4AC-B^2=4(1-p^2)u^2' };
    expect(remapResponses(original, after, { 5: response })).toEqual({ 2: response });
    expect(remapResponses(original, after, { 2: response })).toBeUndefined();
    expect(remapResponses(original, after, { 5: { ...response, choice: 'agree' } })?.[2]?.choice).toBeUndefined();
  });
  it('reanchors after edits of different lengths without disturbing bytes, comments or CRLF', () => {
    const text = '\ufeff% 🖋\r\n$x=0$\r\n' + roleSample.replaceAll('\n', '\r\n');
    const target = markable(text).at(-1)!;
    const marks: Mark[] = [...group(text), { at: target, role: 'check', range: '1<p<2' }];
    const a = run(text, marks);
    const responses: Responses = {
      0: { choice: 'revise', replacement: 'x^2=x*x', note: '' },
      3: { choice: 'revise', replacement: target.text.replace('=3', '=4'), note: '' },
    };
    const revisedText = revised(text, a, responses)!;
    expect(revisedText).toBe(text.replace('$x=0$', '$x^2=x*x$').replace('=3(', '=4('));
    const b = recheck('identity', revisedText, a, responses, true);
    expect(b.findings.at(-1)?.status).toBe('supported');
    for (const m of b.marks!) expect(revisedText.slice(m.at.start, m.at.end)).toBe(m.at.text);
    expect(report('identity', text, a, responses, (_, en) => en, true)).toContain('Check this step · Range 1<p<2');
    responses[3]!.replacement = 'x=0$ $x=1';
    expect(recheck('identity', revised(text, a, responses)!, a, responses, true).issue).toBeTruthy();
  });
});

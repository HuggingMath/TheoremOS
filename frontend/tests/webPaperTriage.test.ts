import { describe, expect, it } from 'vitest';
import { analyze, report, revised, samplePaper, variant } from '../scripts/first-review/paperAnalysis';
import { orderSample } from '../scripts/first-review/paperMesh';
import { triage } from '../scripts/first-review/paperTriage';

const inspect = (input: string, independent = true) => analyze('identity', input, independent).findings;
const status = (input: string) => inspect(input)[0]?.status;

describe('local algebra and review priorities', () => {
  it('puts the witnessed cause ahead of its consequences in both earlier domains', () => {
    expect(triage(analyze('columns', variant('columns')).findings)).toEqual({
      alerts: [2],
      pending: [3],
      supported: [0, 1],
    });
    expect(triage(analyze('mesh', orderSample).findings)).toEqual({
      alerts: [3],
      pending: [4, 5],
      supported: [0, 1, 2],
    });
    expect(triage(analyze('columns', samplePaper('columns')).findings).alerts).toEqual([]);
  });
  it('keeps hypotheses and out-of-scope expressions visible in the pending count', () => {
    expect(triage(inspect('x=y\nx^2=y^2\n\\sqrt{x}=x', false))).toEqual({
      alerts: [],
      pending: [0, 1, 2],
      supported: [],
    });
    expect(triage(inspect('x=y\nx^2=y^2\n\\sqrt{x}=x'))).toEqual({ alerts: [0, 1], pending: [2], supported: [] });
  });
  it('expands all sides over the integers before selecting the first unequal adjacent pair', () => {
    expect(status('-(a-b)^3=(b-a)^3')).toBe('supported');
    expect(status('(a+b+c)^2=a^2+b^2+c^2+2ab+2bc+2ac')).toBe('supported');
    expect(status('z^{10}=z^5*z^5')).toBe('supported');
    expect(status('x^2= x^2+9007199254740993-9007199254740992')).toBe('counterexample');
    const item = inspect('x^2=x*x=x*x+(x-2)(x-3)(x-4)')[0]!;
    expect(item.title[1]).toBe('Equality 2');
    expect(item.reason[1]).toContain('x = 5');
    expect(status('2=3')).toBe('counterexample');
  });
  it('keeps fractions conditional even when their numerators agree', () => {
    expect(status('\\frac{x^2-1}{x-1}=\\frac{(x-1)(x+1)}{x-1}')).toBe('gap');
    expect(status('\\frac{x}{a}=\\frac{x}{b}')).toBe('unread');
    expect(inspect('\\frac{x}{a}=\\frac{x+1}{a}')[0]?.title[1]).toContain('numerators');
  });
  it('does not turn TeX styling into arithmetic grouping or silently read unsupported notation', () => {
    for (const s of [
      '{x}-{x+1}=1',
      'x^10=x^{10}',
      'f(x)=x',
      'x=1/2',
      'a+b+c+d=d',
      '(x+y)^{11}=1',
      'x=x=',
      'x^2=1 2',
      'x=2.5',
      'x=\\cos x',
      'x=x+\\unknown',
      'x=x^0',
      'x=a_1',
      '(x=0',
      '(x+1)^9=(x+1)^9=\\sqrt{x}',
    ])
      expect(status(s), s).toBe('unread');
  });
  it('maintains source offsets and exports an explicit decision on a folded row', () => {
    const text = variant('identity').replaceAll('\n', '\r\n');
    const a = analyze('identity', text, true);
    expect(triage(a.findings)).toEqual({ alerts: [2], pending: [0], supported: [1] });
    const at = a.findings[2]!.at;
    expect(text.slice(at.start, at.end)).toEqual(at.text);
    const decisions = {
      0: { choice: 'dispute' as const, note: 'Domain only', replacement: '' },
      2: { choice: 'revise' as const, note: '', replacement: at.text.replace('+y^4', '-y^4') },
    };
    expect(revised(text, a, decisions)).toBe(samplePaper('identity').replaceAll('\n', '\r\n'));
    const md = report('identity', text, a, decisions, (_, en) => en, true);
    expect(md.indexOf('Equality 1')).toBeLessThan(md.indexOf('Domain only'));
    expect(md).toContain('Disagree');
    expect(md).toContain('Rechecked revision');
  });
});

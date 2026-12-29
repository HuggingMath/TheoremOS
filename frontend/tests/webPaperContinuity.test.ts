import { describe, expect, it } from 'vitest';
import {
  initialDecision,
  premiseSample,
  reviewManuscript as review,
  revised,
  variant,
  type Decision,
} from '../scripts/first-review/paperAnalysis';
import { groupedDefinitions, markable, type Mark } from '../scripts/first-review/paperMarks';
import {
  defaults,
  preview,
  readRecord,
  transferReport,
  type ReviewInput,
} from '../scripts/first-review/paperContinuity';
import { orderSample } from '../scripts/first-review/paperMesh';

const changed = premiseSample.replace('=4y', '=3y');
function input(source = changed): ReviewInput {
  const group = groupedDefinitions(markable(source), source)[0]!;
  const marks: Mark[] = group.map(at => ({ at, role: 'definition' }));
  const analysis = review('identity', source, true, marks);
  const target = analysis.findings.at(-1)!;
  const d: Decision = { choice: 'revise', note: 'verify y', replacement: target.at.text.replace('=3y', '=4y') };
  return { kind: 'identity', source, analysis, independent: true, responses: { [analysis.findings.length - 1]: d } };
}
const old = () => readRecord(JSON.parse(JSON.stringify(input())));
const shift = (s: string) => '\uFEFF% 🖋\r\n\r\n' + s;

describe('carry decisions by source and mathematical context', () => {
  it('keeps the two definitions, note and edit across a line shift, including on the next round', () => {
    const source = shift(changed);
    const a = preview(old(), source);
    expect(a.transfer.rows.map(r => [r.before.line, r.after?.line, r.reason])).toEqual(Array(3).fill([1, 3, 'kept']));
    expect(a.marks).toHaveLength(2);
    expect(a.analysis.findings[0]!.reason[1]).toContain('36 ≠ 27');
    expect(revised(source, a.analysis, a.responses)).toBe(shift(premiseSample));
    const again = readRecord({
      ...input(),
      source,
      analysis: a.analysis,
      responses: a.responses,
      transfer: a.transfer,
    });
    const next = preview(again, '\n' + source.replace(/^\uFEFF/u, ''));
    expect(next.responses).toEqual(a.responses);
    expect(next.marks[0]?.at.line).toBe(4);
    expect(transferReport(a.transfer, (_, en) => en)).toContain('L1 → L3');
    expect(transferReport(a.transfer, zh => zh)).toContain('verify y');
  });
  it('recognizes an edit that has already been made and never applies it twice', () => {
    const a = preview(old(), shift(premiseSample));
    expect(a.transfer.rows.at(-1)?.reason).toBe('written');
    expect(a.responses[0]?.note).toBe('verify y');
    expect(a.responses[0]?.choice).toBeUndefined();
    expect(a.analysis.findings[0]?.status).toBe('supported');
    expect(revised(shift(premiseSample), a.analysis, a.responses)).toBe(shift(premiseSample));
  });
  it('withdraws a stale edit when a definition changes and attaches its note to the new index', () => {
    const source = changed.replace('b=x-y', 'b=x-2y');
    const a = preview(old(), source);
    expect(a.transfer.rows.map(x => x.reason)).toEqual(['kept', 'missing', 'changed']);
    expect(a.marks.map(m => m.at.text)).toEqual(['a=x+y']);
    expect(a.responses[0]).toBeUndefined();
    expect(a.responses[1]).toMatchObject({ note: 'verify y', replacement: '(a-b)^2=3y^2' });
    expect(revised(source, a.analysis, a.responses)).toEqual(source);
    expect(defaults(old(), source).independent).toBe(false);
  });
  it('does not assign an old decision to a repeated or removed claim', () => {
    for (const extra of ['$(a-b)^2=3y^2$', '$(a-b)^{2} = 3y^{2}$']) {
      const a = preview(old(), changed + '\n' + extra);
      expect(a.transfer.rows.at(-1)?.reason).toBe('ambiguous');
      expect(a.responses).toEqual({});
      expect(transferReport(a.transfer, zh => zh)).toContain('verify y');
    }
    const b = preview(old(), changed.replace('(a-b)^2=3y^2', 'a^2=b^2'));
    expect(b.transfer.rows.at(-1)?.reason).toBe('missing');
    expect(b.responses).toEqual({});
  });
  it('treats duplicated source text as ambiguous after a shift, even if one copy was deleted', () => {
    const source = '$x=y$\n$x=y$';
    const analysis = review('identity', source, true);
    const earlier = readRecord({
      kind: 'identity',
      source,
      analysis,
      independent: true,
      responses: { 1: { choice: 'dispute', note: 'second', replacement: 'x=y' } },
    });
    expect(preview(earlier, source).responses[1]?.choice).toBe('dispute');
    expect(preview(earlier, '$x=y$').transfer.rows[0]?.reason).toBe('ambiguous');
  });
  it('holds the old author reading across prose changes and scope boundaries', () => {
    for (const s of ['Now assume all values are integers. ' + changed, '\\begin{proof}' + changed + '\\end{proof}']) {
      const a = preview(old(), s);
      expect(a.marks).toEqual([]);
      expect(a.transfer.rows[0]?.reason).toBe('context');
      expect(a.transfer.rows.at(-1)?.reason).toBe('changed');
    }
  });
  it('retains an earlier decision when only a later equation changes, after independence is reconfirmed', () => {
    const source = '$x+x=2x$\n$y+y=2y$';
    const analysis = review('identity', source, true);
    const responses = {
      0: { choice: 'agree', note: 'first', replacement: 'x+x=2x' },
      1: { choice: 'agree', note: 'last', replacement: 'y+y=2y' },
    };
    const saved = readRecord({ kind: 'identity', source, analysis, independent: true, responses });
    const next = source.replace('=2y', '=3y');
    expect(preview(saved, next).responses[0]?.choice).toBeUndefined();
    const a = preview(saved, next, { independent: true, scope: 'unknown' });
    expect(a.responses[0]?.choice).toBe('agree');
    expect(a.responses[1]).toBeUndefined();
  });
  it('preserves functions, givens, checks and a local interval on their actual spans', () => {
    const source = '$t(t+1)=t^2$\n$x>0$\n$x^2=x$';
    const [a, b, c] = markable(source);
    const marks: Mark[] = [
      { role: 'function', at: a!, symbol: 't' },
      { role: 'given', at: b! },
      { role: 'check', at: c!, range: '0<x<1' },
    ];
    const saved = readRecord({
      source,
      kind: 'identity',
      independent: true,
      analysis: review('identity', source, true, marks),
      responses: {},
    });
    const s = shift(source).replace('$\n$x>0$', '$\r\n$x>0$');
    const plan = preview(saved, s);
    expect(plan.marks.map(m => m.role)).toEqual(['function', 'given', 'check']);
    expect(plan.marks[2]).toMatchObject({ range: '0<x<1' });
    for (const m of plan.marks) expect(s.slice(m.at.start, m.at.end)).toBe(m.at.text);
  });
});

describe('import and author confirmation', () => {
  function mesh(source = variant('mesh'), index = 2) {
    const analysis = review('mesh', source, false, [], 'fixed');
    const d = { ...initialDecision(analysis.findings[index]!), choice: 'revise', note: 'check scope' };
    return { kind: 'mesh', source, analysis, responses: { [index]: d } };
  }
  it('re-evaluates the same arrow after switching quantifiers', () => {
    const saved = readRecord(mesh());
    expect(preview(saved, shift(saved.source)).responses[2]?.choice).toBe('revise');
    for (const scope of ['unknown', 'uniform'] as const) {
      const a = preview(saved, saved.source, { scope, independent: false });
      expect(a.analysis.findings[2]?.status).toBe(scope === 'uniform' ? 'supported' : 'gap');
      expect(a.responses[2]?.choice).toBeUndefined();
      expect(a.responses[2]?.note).toBe('check scope');
      expect(a.responses[2]?.replacement).toBe(a.analysis.findings[2]?.at.text);
    }
    const missing = preview(saved, saved.source.replace('$M>0$,', ''));
    expect(missing.transfer.scope).toBe('unknown');
    expect(missing.analysis.findings[2]?.missing).toContain('M>0');
    expect(missing.responses[2]?.choice).toBeUndefined();
  });
  it('recomputes the saved parameter correction rather than trusting the exported update', () => {
    const saved = readRecord({ ...mesh(orderSample, 3), updated: 'forged' });
    expect(saved.updated).toBe(orderSample.replace('q,0,1,N', 'q,N,0,1'));
    const result = preview(saved, saved.updated!, { scope: 'fixed', independent: false });
    expect(result.transfer.rows[0]?.reason).toBe('written');
    expect(result.analysis.findings.every(f => f.status === 'supported')).toBe(true);
  });
  it('defaults missing scope settings to open, and requires new evidence for a legacy decision', () => {
    const data = mesh();
    delete data.analysis.functionScope;
    const result = preview(readRecord(data), data.source);
    expect(result.transfer.scope).toBe('unknown');
    expect(result.responses[2]?.choice).toBeUndefined();
    const record = input();
    delete record.analysis.findings[0]?.premises;
    const a = preview(readRecord(record), changed);
    expect(a.transfer.rows.at(-1)?.reason).toBe('older');
    expect(a.responses[0]?.choice).toBeUndefined();
    expect(a.responses[0]?.note).toBe('verify y');
  });
  it('recomputes the assessment when saved findings were edited', () => {
    const data = input();
    data.analysis.findings[0]!.status = 'supported';
    const result = preview(readRecord(data), changed);
    expect(result.analysis.findings[0]?.status).toBe('counterexample');
    expect(result.responses[0]?.choice).toBeUndefined();
  });
  it('rejects unsupported or malformed files before applying anything', () => {
    const data = input();
    const mismatched = input();
    mismatched.analysis.marks![0]!.at.line++;
    const bad = input();
    bad.analysis.findings[0]!.at.start++;
    for (const value of [
      null,
      [],
      {},
      bad,
      mismatched,
      { ...data, source: 'x=y' },
      { ...data, kind: 'unknown' },
      { ...data, responses: { 8: data.responses[0] } },
      { ...data, responses: { 0: { choice: 'go', note: '', replacement: 'a' } } },
      { ...data, analysis: { ...data.analysis, marks: [data.analysis.marks![0], data.analysis.marks![0]] } },
    ]) {
      expect(() => readRecord(value)).toThrow();
    }
  });
});

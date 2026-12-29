import { describe, expect, it } from 'vitest';
import {
  groupRows,
  groupSample,
  planGroup,
  location,
  impactReport,
  type GroupInput,
  type GroupPlan,
  type Choices,
} from '../scripts/first-review/paperGroup';
import { reviewManuscript, report, recheck, revised, type Responses } from '../scripts/first-review/paperAnalysis';
import { markable, type Mark } from '../scripts/first-review/paperMarks';
import { preview, readRecord } from '../scripts/first-review/paperContinuity';
import { peerContent } from '../scripts/first-review/paperPeer';
import { quickTargets } from '../scripts/first-review/quickTargets';
import { passage } from '../scripts/first-review/paperContext';
import { bindings } from '../scripts/first-review/paperBindings';
const kind = 'identity';
function input(source = groupSample, given: string[] = [], marks: Mark[] = []): GroupInput {
  const targets = [markable(source).at(-1)!.start];
  const analysis = reviewManuscript(
    kind,
    source,
    false,
    marks,
    'unknown',
    [],
    given.length ? { targets, given } : undefined,
  );
  return { source, analysis, independent: false, responses: {} };
}
const last = (q: GroupInput) => q.analysis.findings.at(-1)!.at;
function apply(q: GroupInput, picks: Choices = {}, at = last(q)): GroupPlan {
  const result = planGroup(q, at, picks);
  if (Array.isArray(result)) throw Error(result[1]);
  return result;
}
const aliases = '$a=x+y$\n$b=x-y$\n$(a-b)^2=3y^2$';
const simple = '$x=y$\n$x^2=y^2$';
const sample = input();
describe('approve one local block of roles', () => {
  it('previews the two decisions against the unchanged source and uses the usual quick entry', () => {
    const before = JSON.stringify(sample);
    const rows = groupRows(groupSample, sample.analysis, last(sample));
    expect(rows.map(r => r.role)).toEqual(['definition', 'definition', 'given', 'check', 'check']);
    expect(quickTargets(groupSample).targets.at(-1)?.at.start).toBe(last(sample).start);
    const plan = apply(sample);
    expect(JSON.stringify(sample)).toBe(before);
    expect(plan.analysis.findings.map(f => f.assessment?.outcome)).toEqual(['example', 'proved']);
    expect(plan.impact.map(row => row.at.line)).toEqual([1, 2, 3, 4, 5]);
    expect(plan.analysis.findings[0]?.point).toEqual({ x: '2', y: '3', a: '5', b: '-1' });
    expect(plan.analysis.findings[1]?.premises?.map(p => p.source?.line)).toEqual([1, 2, 3]);
  });
  it('shows changes beyond the last selected step in the same section only', () => {
    const q = input(groupSample + '\n\\section{Other}\n$x=x$');
    const p = apply(q, {}, q.analysis.findings[3]!.at);
    expect(p.impact.map(c => c.at.line)).toContain(5);
    expect(p.analysis.findings.at(-1)).toEqual(q.analysis.findings.at(-1));
    expect(groupRows(q.source, q.analysis, last(q))).toEqual([]);
  });
  it('distinguishes an assumed premise from a second claim on the same source', () => {
    const q = input(simple, ['x>2']);
    expect(Array.isArray(planGroup(q, last(q)))).toBe(true);
    const given = apply(q, { 1: 'given' });
    const separate = apply(q, { 1: 'check' });
    expect(given.analysis.findings.at(-1)?.assessment?.outcome).toBe('proved');
    expect(separate.analysis.findings.at(-1)?.point).toEqual({ x: '3', y: '0' });
    expect(separate.analysis.findings.at(-1)?.premises).toEqual([]);
  });
  it('distinguishes repeated occurrences on one line with CRLF, comments and non-BMP text', () => {
    const q = input('% 🖋\r\n$a=x+y,\\quad b=x-y,\\quad (a-b)^2=3y^2,\\quad (a-b)^2=3y^2$');
    const p = apply(q);
    const steps = p.analysis.findings;
    expect(steps).toHaveLength(2);
    expect(steps[0]?.at.text).toBe(steps[1]?.at.text);
    expect(location(q.source, steps[0]!.at)).not.toBe(location(q.source, steps[1]!.at));
    expect(p.focus.start).toBe(last(q).start);
  });
  it('keeps prior markers and local ranges, requiring a fresh assignment for a reused name', () => {
    const src = '$a=x+y$\n$b=a^2$\n$b=x^2+xy+y^2$';
    const spans = markable(src);
    const q = input(
      src,
      [],
      [
        { at: spans[0]!, role: 'definition' },
        { at: spans[2]!, role: 'check', range: 'x>1' },
      ],
    );
    expect(Array.isArray(planGroup(q, last(q)))).toBe(true);
    const p = apply(q, { [spans[1]!.start]: 'definition' });
    expect(p.marks[0]).toEqual(q.analysis.marks![0]);
    expect(p.marks[2]).toMatchObject({ group: true, range: 'x>1' });
    expect(p.analysis.findings[0]?.assessment?.outcome).toBe('example');
  });
  it('withholds a cyclic or duplicate binding and rejects stale anchors', () => {
    for (const src of ['$a=b+x$\n$b=a-y$\n$a+b=1$', '$a=x+y$\n$a=x-y$\n$a^2=1$']) {
      const q = input(src);
      expect(Array.isArray(planGroup(q, last(q)))).toBe(true);
    }
    expect(Array.isArray(planGroup(sample, { ...last(sample), text: 'x=y' }))).toBe(true);
  });
  it('asks about a new symbol that a later line uses before treating a definition as a claim', () => {
    const q = input(aliases);
    const target = q.analysis.findings[1]!.at;
    expect(groupRows(q.source, q.analysis, target).at(-1)?.nextUse).toEqual(last(q));
    expect(Array.isArray(planGroup(q, target))).toBe(true);
    expect(apply(q, { [target.start]: 'check' }, target).focus).toEqual(target);
    expect(apply(q).analysis.findings[0]?.point?.b).toBe('-1');
  });
  it('does not cite a verbatim definition as independent evidence', () => {
    const q = input('$a=x+y$\n$a=x+y$');
    expect(apply(q, { 1: 'definition' }).analysis.findings[0]?.assessment?.outcome).toBe('open');
  });
  it('bounds the block and honors TeX scope boundaries', () => {
    const q = input('$x=x$\n'.repeat(9) + '$y=y$');
    expect(groupRows(q.source, q.analysis, last(q))).toEqual([]);
    const other = input('$x=y$\n\\section{A}\n$a=x+y$\n$a^2=1$');
    expect(apply(other).marks.map(m => m.at.line)).toEqual([3, 4]);
  });
});
describe('recompute over independent variables and reconstruct defined names', () => {
  it('expands a bound on a defined variable and checks the original equality with four names', () => {
    const p = apply(input(aliases, ['a>5']));
    const f = p.analysis.findings[0]!;
    expect(f.status).toBe('counterexample');
    expect(Number(f.point?.a)).toBeGreaterThan(5);
    expect(f.assessment?.details.flat().join(' ')).toContain('a>5 → (x+y)>5');
  });
  it('rejects an empty feasible region even when the expanded equality is true', () => {
    const q = input(aliases.replace('3y', '4y'), ['a>0', 'x+y<0']);
    expect(apply(q).analysis.findings[0]?.assessment?.outcome).toBe('inconsistent');
  });
  it('keeps strict and closed endpoints in two-sided bounds', () => {
    expect(apply(input('$0<q<1$\n$q^2=q$', ['q>1/2'])).analysis.findings[0]?.point).toEqual({ q: '3/4' });
    expect(apply(input('$1>=q>=0$\n$q=2$', ['q=0'])).analysis.findings[0]?.point).toEqual({ q: '0' });
    expect(apply(input('$0<q<1$\n$q=2$', ['q=0'])).analysis.findings[0]?.assessment?.outcome).toBe('inconsistent');
  });
  it('leaves nonlinear restrictions open even after roles are known', () => {
    const p = apply(input('$qr\\geq 1$\n$q=r$', ['q>2']));
    expect(p.analysis.findings[0]?.assessment?.outcome).toBe('open');
    const q = input('$a=x^2$\n$a=x+1$', ['a>2']);
    const f = apply(q, { 1: 'definition' }).analysis.findings[0]!;
    expect(f.status).toBe('gap');
    expect(f.point).toBeUndefined();
  });
  it('restores nested bindings and rejects an inconsistent user-supplied value', () => {
    const scope = bindings();
    for (const at of markable('$a=x+y$\n$b=a^2$')) expect(scope.add(at)).toBe(true);
    expect(scope.restore({ x: '1/3', y: '2/3' })).toEqual({ x: '1/3', y: '2/3', a: '1', b: '1' });
    expect(scope.restore({ x: '1', y: '1', a: '0' })).toBeUndefined();
  });
  it('does not promote a repeated assumption into an independent proof', () => {
    const q = input('$x+y=1$\n$x+y=1$');
    expect(apply(q, { 1: 'given' }).analysis.findings[0]?.assessment?.outcome).toBe('open');
  });
});
describe('author decisions and continuation', () => {
  it('never discards a prior note and invalidates changed decisions only', () => {
    const q = input(groupSample + '\n\\section{Z}\n$z=z$');
    const target = q.analysis.findings[4]!.at;
    q.responses[0] = { note: 'review', replacement: 'a=x+y' };
    expect(Array.isArray(planGroup(q, target))).toBe(true);
    q.responses = {
      3: { choice: 'revise', note: 'coefficient', replacement: '(a-b)^2=4y^2' },
      5: { choice: 'agree', note: 'other', replacement: 'z=z' },
    };
    const p = apply(q, {}, target);
    expect(p.responses[0]).toMatchObject({ choice: undefined, note: 'coefficient', replacement: '(a-b)^2=4y^2' });
    expect(p.responses[2]).toEqual(q.responses[5]);
    expect(p.impact.find(c => c.at.line === 4)?.reset).toBe(true);
  });
  it('applies quoted and typed conditions together without detaching the quote', () => {
    const src = 'Zero. $a=x+y$\n$a^2=1$';
    const q = input(src);
    const target = last(q).start;
    const quote = passage(src, 0, 5)!;
    q.analysis = reviewManuscript(kind, src, false, [], 'unknown', [{ target, quote, reading: 'x=0' }], {
      given: ['x>0'],
      targets: [target],
    });
    const f = apply(q).analysis.findings[0]!;
    expect(f.assessment?.outcome).toBe('inconsistent');
    expect(f.premises?.at(-1)?.source?.text).toBe('Zero.');
  });
  it('rechecks a corrected draft, restores the group from JSON and asks again on changed prose', () => {
    const p = apply(sample);
    const responses: Responses = { 0: { choice: 'revise', note: '4', replacement: '(a-b)^2=4y^2' } };
    const updated = revised(groupSample, p.analysis, responses)!;
    const next = recheck(kind, updated, p.analysis, responses, false);
    expect(next.findings.map(f => f.status)).toEqual(['supported', 'supported']);
    const raw = JSON.parse(JSON.stringify({ ...sample, kind, analysis: p.analysis, responses }));
    const saved = readRecord(raw);
    expect(preview(saved, groupSample).analysis).toEqual(p.analysis);
    expect(preview(saved, '% note\n' + groupSample).analysis.findings[0]?.status).toBe('counterexample');
    expect(preview(saved, 'Altered. ' + groupSample).analysis.findings.some(f => f.assessment)).toBe(false);
    raw.analysis.marks[0].group = true;
    expect(() => readRecord(raw)).toThrow();
  });
  it('limits peer material to premises, exports the transitions and recomputes a forged answer', () => {
    const p = apply(sample);
    const info = { ...sample, kind, analysis: p.analysis } as const;
    const packet = peerContent(info, p.analysis.findings[1]!);
    expect(packet.references.map(r => r.line)).toEqual([1, 2, 3]);
    expect(JSON.stringify(packet)).not.toContain('3y^2');
    const md = report(kind, groupSample, p.analysis, {}, z => z) + impactReport(groupSample, p.impact, z => z);
    expect(md).toContain('36 ≠ 27');
    expect(md).toContain('L5:2');
    const raw = JSON.parse(JSON.stringify(info));
    raw.analysis.findings[0].status = 'supported';
    expect(preview(readRecord(raw), groupSample).analysis.findings[0]?.status).toBe('counterexample');
  });
});

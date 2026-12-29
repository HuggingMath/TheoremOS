import { describe, it, expect } from 'vitest';
import {
  challengeSample as source,
  parseConditions,
  sampleConditions,
  canChallenge,
} from '../scripts/first-review/paperChallenge';
import { reviewManuscript, report, revised, recheck, type Responses } from '../scripts/first-review/paperAnalysis';
import { preview, readRecord } from '../scripts/first-review/paperContinuity';
import { remapResponses, markable } from '../scripts/first-review/paperMarks';
import { peerContent } from '../scripts/first-review/paperPeer';
import { quickTargets } from '../scripts/first-review/quickTargets';
import { passage } from '../scripts/first-review/paperContext';
import { traceChain } from '../scripts/first-review/paperChain';
const kind = 'identity';
const before = reviewManuscript(kind, source);
const targets = before.findings.slice(0, 2).map(f => f.at.start);
const given = parseConditions(sampleConditions)!;
const analysis = reviewManuscript(kind, source, false, [], 'unknown', [], { targets, given });
const input = { kind, source, analysis, independent: false } as const;
const responses: Responses = {
  0: { choice: 'agree', note: 'sum', replacement: '(x+y)^2=1' },
  1: { choice: 'revise', note: 'square', replacement: 'x^2+2xy+y^2=1' },
  2: { choice: 'agree', note: 'other', replacement: 'z+z=2z' },
};
const record = () => JSON.parse(JSON.stringify({ ...input, responses }));
function step(text: string, raw = sampleConditions) {
  const at = reviewManuscript(kind, text).findings.at(-1)!.at;
  return reviewManuscript(kind, text, false, [], 'unknown', [], {
    given: parseConditions(raw)!,
    targets: [at.start],
  }).findings.at(-1)!;
}
describe('a correction to the assumptions of a selected equation', () => {
  it('accepts explicit linear relations and rejects partial input', () => {
    expect(parseConditions(' x>0， y>0; x+y=1  ')).toEqual(given);
    expect(parseConditions('2x <= 3/4\r\ny ≥ 1')).toEqual(['2x <= 3/4', 'y ≥ 1']);
    for (const bad of [
      '',
      'x<y<z',
      'x+y=',
      '2x*y=2',
      'x=1/0',
      'x=1,',
      'x>0,x>0',
      'a+b+c+d=0',
      'x>0,???',
      Array.from({ length: 9 }, (_, i) => 'x>' + i).join(','),
    ])
      expect(parseConditions(bad)).toBeUndefined();
  });
  it('keeps selection neutral, withdraws the same old point for both steps', () => {
    expect(quickTargets(source).targets.map(i => i.at.start)).toEqual(before.findings.map(f => f.at.start));
    for (const f of analysis.findings.slice(0, 2)) {
      expect(f.assessment?.prior).toEqual({ x: '2', y: '3' });
      expect(f.assessment?.details.flat().join(' ')).toContain('5 = 1');
      expect(f.conditional).toBeUndefined();
      expect(traceChain(f)).toBeUndefined();
    }
    expect(analysis.findings[2]).toEqual(before.findings[2]);
  });
  it('shows substitution and computes the two sides at a valid point', () => {
    const [a, b] = analysis.findings;
    expect(a?.status).toBe('supported');
    expect(a?.assessment?.outcome).toBe('proved');
    expect(a?.point).toBeUndefined();
    expect(b?.point).toEqual({ x: '1/2', y: '1/2' });
    expect(b?.status).toBe('counterexample');
    const md = report(kind, source, analysis, {}, z => z);
    for (const s of ['撤回原取值', 'x = 1-y', '1/2 ≠ 1', 'x+y=1']) expect(md).toContain(s);
  });
  it('looks beyond a midpoint that happens to agree', () => {
    const f = step('$x=y$');
    expect(f.status).toBe('counterexample');
    expect(Object.values(f.point!).sort()).toEqual(['1/4', '3/4']);
  });
  it('retains a compatible point and uses exact rational bounds', () => {
    const f = step('x=y', 'x>0,y>0');
    expect(f.point).toEqual(f.assessment?.prior);
    expect(step('x=0', 'x>0,x<1/3').point).toEqual({ x: '1/6' });
  });
  it('never certifies a vacuous or circular claim', () => {
    for (const a of ['x>0,x<=0', 'x+y=1,x>1,y>0', 'x=x+1'])
      expect(step('x=x', a).assessment?.outcome).toBe('inconsistent');
    expect(step('x=y', 'y=x').status).toBe('gap');
  });
  it('keeps coincident samples and unsupported elimination open', () => {
    expect(step('2x=1', 'x>=1/2,x<=1/2').assessment?.outcome).toBe('open');
    expect(step('x^3=x', 'x>-2,x<2').status).toBe('gap');
  });
  it('enforces source bounds and keeps ambiguous prior roles open', () => {
    expect(step('$x>1$\n$x=2$', 'x<0').assessment?.outcome).toBe('inconsistent');
    expect(step('$x=y$\n$x^2=y^2$', 'x>0').assessment?.outcome).toBe('open');
    const text = '$x=y$\n$x^2=y^2$';
    const [a, b] = markable(text);
    const f = reviewManuscript(kind, text, false, [{ at: a!, role: 'given' }], 'unknown', [], {
      given: ['x>0'],
      targets: [b!.start],
    }).findings[0]!;
    expect(f.status).toBe('supported');
    expect(f.premises?.[0]?.source?.text).toBe('x=y');
  });
  it('retains quoted restrictions even if the old point was rejected', () => {
    const text = 'Positive. $x=2$';
    const target = text.indexOf('x');
    const quote = passage(text, 0, 9)!;
    const f = reviewManuscript(kind, text, false, [], 'unknown', [{ target, quote, reading: 'x>0' }], {
      given: ['x<0'],
      targets: [target],
    }).findings[0]!;
    expect(f.assessment?.outcome).toBe('inconsistent');
    expect(f.premises?.[0]?.reading).toBe('x>0');
  });
  it('does not reinterpret fractions, chains or expansions as plain polynomials', () => {
    for (const text of ['$\\frac{x}{x}=\\frac{1}{x}$', '$x=y=2$', 'Let $a=x+y$. $a^2=1$'])
      expect(canChallenge(reviewManuscript(kind, text).findings.at(-1)!)).toBe(false);
  });
});
describe('review history under added conditions', () => {
  it('requires fresh decisions only on changed steps, keeping draft notes and edits', () => {
    const kept = remapResponses(before, analysis, responses)!;
    expect(kept[0]?.choice).toBeUndefined();
    expect(kept[1]).toEqual({ ...responses[1], choice: undefined });
    expect(kept[2]).toEqual(responses[2]);
    const removed = remapResponses(analysis, before, kept)!;
    expect(removed[1]?.replacement).toBe(responses[1]?.replacement);
    expect(reviewManuscript(kind, source)).toEqual(before);
  });
  it('moves anchors in a revised draft and detects a split', () => {
    const edits: Responses = { ...responses, 0: { choice: 'revise', note: '', replacement: '(x+y)^3+1=2' } };
    const text = revised(source, analysis, edits)!;
    const next = recheck(kind, text, analysis, edits, false);
    expect(next.findings.slice(0, 2).map(f => f.assessment?.outcome)).toEqual(['proved', 'proved']);
    const split: Responses = { 0: { ...edits[0]!, replacement: 'x=y$ $y=x' } };
    expect(recheck(kind, revised(source, analysis, split)!, analysis, split, false).issue).toBeTruthy();
  });
  it('shares the condition before a peer decision, keeping other targets private', () => {
    const packet = peerContent(input, analysis.findings[1]!);
    expect(packet.assumptions.flat().join(' ')).toContain('x+y=1');
    expect(packet.opinion.expression).toBeUndefined();
    expect(packet.opinion.conditional?.flat().join(' ')).toContain('1/2 ≠ 1');
    expect(JSON.stringify(packet)).not.toContain('z+z');
  });
  it('replays the original, shifts past comments, and asks again after changed prose', () => {
    const saved = readRecord(record());
    expect(preview(saved, source).analysis).toEqual(analysis);
    const shifted = preview(saved, '% note\n' + source);
    expect(shifted.analysis.challenge?.targets).toEqual(targets.map(n => n + 7));
    expect(shifted.responses[0]?.choice).toBe('agree');
    const edited = preview(saved, 'Different. ' + source);
    expect(edited.analysis.challenge).toBeUndefined();
    expect(edited.responses[0]?.choice).toBeUndefined();
  });
  it('declines malformed targets and ignores a forged finding', () => {
    for (const data of [
      { targets: [1, 1], given },
      { targets: [3], given },
      { targets, given: ['xy=0'] },
      { targets, given: [] },
    ]) {
      const r = record();
      r.analysis.challenge = data;
      expect(() => readRecord(r)).toThrow();
    }
    const r = record();
    r.analysis.findings[0].status = 'counterexample';
    const p = preview(readRecord(r), source);
    expect(p.responses[0]?.choice).toBeUndefined();
    expect(p.analysis.findings[0]?.status).toBe('supported');
  });
  it('accepts earlier records without a condition set', () => {
    expect(preview(readRecord({ ...input, analysis: before, responses: {} }), source).analysis).toEqual(before);
  });
});

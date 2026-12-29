import { describe, it, expect } from 'vitest';
import {
  impactOriginal,
  impactSample,
  impactShift,
  impactIndex,
  reviewImpact,
  type Substitutions,
} from '../scripts/first-review/citationImpact';
import {
  canCompare,
  choicesEarlier,
  choicesReport,
  choicesSample,
  compareRepairs,
} from '../scripts/first-review/repairChoices';
import { lemmaSample, conclusionSample } from '../scripts/first-review/lemmaSource';
import { applyChanges } from '../scripts/first-review/fixedMesh';
import type { Translate } from '../scripts/first-review/frame';
const zh: Translate = s => s;
const en: Translate = (_, s) => s;
const get = (
  source = impactSample,
  old = impactOriginal,
  t = zh,
  overrides: Substitutions = {},
  key = '#lem:shift',
) => {
  const index = impactIndex(source, old, t);
  if (typeof index === 'string') throw Error(index);
  const v = reviewImpact(index, key, overrides, t);
  const rows = v.entries.filter(canCompare);
  const compare = (i = 0) => compareRepairs(index, rows[i]!, overrides, t)!;
  return { v, index, rows, compare };
};
const base = () => get().compare();
const methods = (source = impactSample, old = impactOriginal) =>
  get(source, old)
    .compare()
    .plans.map(p => p.method);
const full = () => get(choicesSample, choicesEarlier).compare();
const plan = (method: string, source = impactSample) =>
  get(source)
    .compare()
    .plans.find(p => p.method === method)!;
const use = 'By Lemma~\\ref{lem:shift}, $1+y\\geq 0$.';
const alias = '\\ref{lem:shift}';
const extra =
  '\n\\begin{theorem}[T]\\label{last}\nIf $w\\geq -1$, then $1+w\\geq 0$.\n\\end{theorem}\n\\begin{proof}\nBy Corollary~\\ref{cor:half}, $1+w\\geq 0$.\n\\end{proof}';

describe('cost of changing a proof or a statement', () => {
  it('compares four distinct edits against the same current manuscript', () => {
    const c = base();
    expect(c.at.line).toBe(17);
    expect(c.before[0]).toContain('L24:16');
    expect(c.downstream).toBe(1);
    expect(c.plans.map(p => [p.method, p.count, p.extra, p.lost.length, p.remaining])).toEqual([
      ['direct', 1, 0, 0, 0],
      ['split', 1, 1, 0, 0],
      ['narrow', 1, 0, 1, 1],
      ['cascade', 2, 0, 2, 0],
    ]);
  });
  it('preserves the original statement and keeps tracking the detached proposition', () => {
    const p = plan('direct');
    expect(p.source).toContain('From $y \\geq -1$');
    expect(p.source).not.toContain(use);
    expect(p.checks[0]?.text).toContain('L24:16');
    expect(get(p.source, '', zh, {}, '#prop:edge').v.entries[0]?.status).toBe('ready');
  });
  it('separately checks the equality case with a shifted downstream offset', () => {
    const p = plan('split');
    expect(p.evidence.join(' ')).toContain('等号处另证 · y = -1');
    expect(p.checks[0]?.text).toContain('L25:16');
    expect(p.checks[0]?.prior.line).toBe(24);
    expect(get(p.source).v.counts.needsReview).toBe(0);
  });
  it('rejects a different equality threshold on reimport', () => {
    const s = plan('split').source.replace('y = -1', 'y = -2');
    expect(get(s).v.entries[1]?.status).toBe('manual');
  });
  it('rejects an edited endpoint goal and a missing case', () => {
    const s = plan('split').source;
    for (const after of [s.replace('For $y = -1$, $1+y', 'For $y = -1$, $2+y'), s.replace(/For \$y = -1[^\n]+/u, '')])
      expect(get(after).v.entries[1]?.status).toBe('manual');
  });
  it('checks the two cases cover the whole premise', () => {
    const s = plan('split').source.replace('y\\geq -1', 'y\\geq -2');
    expect(get(s).v.entries[1]?.status).toBe('manual');
  });
  it('detects a bad equality case even when the strict branch is valid', () => {
    const s = plan('split').source.replaceAll('1+y\\geq 0', '1+y>0').replace('1+u\\geq 0', '1+u>0');
    expect(get(s).v.entries[1]?.status).toBe('manual');
  });
  it('reports that the first tightening moves the gap to the corollary', () => {
    const p = plan('narrow');
    expect(p.changed[0]?.at.line).toBe(14);
    expect(p.lost[0]).toMatchObject({ point: 'y = -1', edge: true });
    expect(p.checks[0]?.text).toContain('z > -1');
    expect(get(p.source).v.entries.map(e => e.status)).toEqual(get(impactShift).v.entries.map(e => e.status));
  });
  it('shows the two excluded endpoints despite clearing the warnings', () => {
    const p = plan('cascade');
    expect(p.lost.map(x => x.point)).toEqual(['y = -1', 'z = -1']);
    expect(p.changed.map(c => c.at.line)).toEqual([14, 21]);
    expect(get(p.source).v.counts.needsReview).toBe(0);
  });
  it('supports more than one hop and counts each edited statement once', () => {
    const p = plan('cascade', impactSample + extra);
    expect(p.lost.map(x => x.point)).toEqual(['y = -1', 'z = -1', 'w = -1']);
    expect(p.checks.length).toBe(2);
    expect(p.remaining).toBe(0);
  });
  it('does not silently tighten a preexisting gap', () => {
    const p = plan('narrow', impactSample.replace('z\\geq -1', 'z\\geq -2'));
    expect(p.remaining).toBe(1);
    expect(methods(p.source.replace('y > -1', 'y\\geq -1'))).not.toContain('cascade');
  });
  it('leaves a false final claim visible even when a local step holds', () => {
    const s = impactSample.replace('then $1+y\\geq 0', 'then $1+y>0');
    const p = plan('direct', s);
    expect(p.claimFails).toBe(true);
    expect(p.notes[0]).toContain('目标');
    expect(p.remaining).toBe(1);
  });
  it('checks all recorded edits against the exact original text', () => {
    for (const p of full().plans) {
      expect(applyChanges(choicesSample, p.changed)).toBe(p.source);
      expect(() => applyChanges(' ' + choicesSample, p.changed)).toThrow();
    }
  });
});
describe('recovering hypotheses and references', () => {
  it('prints the entire lost interval with the correct endpoint signs', () => {
    const restore = full().plans.find(p => p.method === 'restore')!;
    expect(restore.lost[0]?.interval).toBe('y ∈ [-1, 0)');
    const narrower = plan('narrow', impactSample.replace('u>-1', 'u>0').replace('x\\geq 0', 'x>0'));
    expect(narrower.lost[0]?.interval).toBe('y ∈ [-1, 0]');
    const weight = get(conclusionSample, '', zh, {}, '#lem:weights').compare();
    expect(weight.plans.find(p => p.method === 'narrow')?.lost[0]?.interval).toBe('t ∈ (1, ∞)');
  });
  it('offers all six plans when the source and previous draft justify them', () => {
    expect(full().plans.map(x => x.method)).toEqual(['direct', 'split', 'swap', 'restore', 'narrow', 'cascade']);
  });
  it('distinguishes the interval removed by the earlier premise from a single boundary', () => {
    const p = full().plans.find(p => p.method === 'restore')!;
    expect(p.lost[0]).toMatchObject({ condition: 'y ≥ 0', point: 'y = -1/2', edge: false });
    expect(p.remaining).toBe(1);
    expect(p.evidence[0]).toContain('上版题设');
  });
  it('only replaces the selected reference and checks the new conclusion', () => {
    const p = full().plans.find(p => p.method === 'swap')!;
    expect(p.changed[0]?.before).toBe(alias);
    expect(p.source).toContain('\\ref{lem:add}');
    expect(p.evidence.join(' ')).toContain('2+2y');
    expect(p.remaining).toBe(0);
  });
  it('rejects a false or insufficient alternative lemma', () => {
    for (const formula of ['2+2u>0', '2+2u\\geq -2'])
      expect(methods(choicesSample.replace('2+2u\\geq 0', formula), choicesEarlier)).not.toContain('swap');
  });
  it('does not borrow an earlier hypothesis after a changed goal or without a baseline', () => {
    expect(methods(choicesSample, '')).not.toContain('restore');
    expect(methods(choicesSample, choicesEarlier.replace('then $1+y', 'then $2+y'))).not.toContain('restore');
  });
  it('keeps ambiguous references and forward uses for human review', () => {
    const s = impactSample.replace(use, 'By \\cref{lem:shift,thm:inside}, $1+y\\geq 0$.');
    expect(get(s).rows).toHaveLength(0);
    const loop = impactSample.replace(alias, '\\ref{cor:half}');
    expect(get(loop, '', zh, {}, '#cor:half').rows.some(r => r.status === 'forward')).toBe(false);
  });
  it('never gives the edited proof credit for an unrelated unresolved citation in the same proof', () => {
    const s = impactSample.replace(use, use + '\nBy Lemma~\\ref{lost}, $1+y\\geq 0$.');
    const p = plan('direct', s);
    expect(p.notes.join(' ')).toContain('未找到');
    expect(p.remaining).toBe(1);
  });
  it('retains two selectable gaps with independent witnesses', () => {
    const source = impactSample.replace('x\\geq 0', 'x\\geq -1');
    const g = get(source);
    expect(g.rows).toHaveLength(2);
    expect(g.compare(0).issue).toBe('x > -1');
    expect(g.compare(1).issue).toBe('y > -1');
    expect(g.compare(0).downstream).toBe(0);
  });
  it('declines a direct proof and a split if the original line is false', () => {
    expect(methods(impactSample.replace('y\\geq -1', 'y\\geq -2'))).toEqual(['narrow']);
  });
  it('never introduces inconsistent assumptions', () => {
    const s = impactSample.replace('y\\geq -1', 'y\\leq -1');
    const c = get(s).compare();
    expect(c.plans).toHaveLength(0);
    expect(c.limitations.length).toBeGreaterThan(0);
  });
});
describe('source fidelity and report', () => {
  it('keeps a BOM, indentation, CRLF and comments around the edited line', () => {
    const s = '\uFEFF% 中文\r\n' + impactSample.replace(use, '  ' + use + ' % preserve').replaceAll('\n', '\r\n');
    const p = plan('split', s);
    expect(p.source).toContain('\r\n  For $y = -1$');
    expect(p.source).toContain('. % preserve\r\n');
    expect(p.source[0]).toBe('\uFEFF');
    expect(p.changed[0]?.at.line).toBe(18);
    expect(p.source.replaceAll('\r\n', '')).not.toContain('\n');
  });
  it('retains prose in mixed lines by omitting destructive rewrites', () => {
    const s = impactSample.replace(use, 'Proof detail. ' + use);
    expect(methods(s)).toEqual(['narrow', 'cascade']);
  });
  it('handles printed numbers and Chinese citations', () => {
    const s = impactSample.replace(use, '由引理 2.1，可得$1+y\\geq 0$。');
    const p = plan('split', s);
    expect(p.source).toContain('当$y = -1$时');
    expect(get(p.source).v.counts.needsReview).toBe(0);
  });
  it('handles a strict upper endpoint with reversed direction', () => {
    const s = impactSample
      .replace('u>-1', 'u<1')
      .replaceAll('\\geq -1', '\\leq 1')
      .replaceAll('1+', '1-')
      .replace('x\\geq 0', 'x\\leq 0');
    expect(plan('narrow', s).lost[0]?.point).toBe('y = 1');
    expect(plan('split', s).source).toContain('For $y = 1$');
  });
  it('uses the selected multi-variable substitution across rechecks', () => {
    const s = lemmaSample.replace('v \\ge 2', 'v>2');
    const at = s.indexOf('\\ref{lem:bound}');
    const mapped = get(s, '', zh, { [at]: { u: 'x', v: 'y' } }, '#lem:bound').compare();
    expect(mapped.issue).toBe('y > 2');
    expect(mapped.plans.map(p => p.method)).toContain('split');
    expect(mapped.plans.some(p => p.lost[0]?.condition === 'y > 2')).toBe(true);
  });
  it('adds a conjunct without erasing the original assumption', () => {
    const c = get(conclusionSample, '', zh, {}, '#lem:weights').compare();
    const p = c.plans.find(p => p.method === 'narrow')!;
    expect(p.source).toContain('\\land');
    expect(p.lost[0]?.condition).toBe('t ≤ 1');
    expect(p.lost[0]?.edge).toBe(false);
  });
  it('excludes already applicable citations and stale selections', () => {
    const g = get();
    expect(get(impactOriginal).rows.length).toBe(0);
    expect(compareRepairs(get().index, g.rows[0]!, {}, zh)).toBeUndefined();
  });
  it('exports all plans with original and revised line references', () => {
    const report = choicesReport(base(), zh);
    for (const cue of ['L14:5', 'L17:1', 'L25:16', '排除端点 z = -1', 'z > -1', '后文待核 1'])
      expect(report).toContain(cue);
  });
  it('supports an English comparison without translating the source', () => {
    const c = get(impactSample, '', en).compare();
    const report = choicesReport(c, en);
    expect(report).toContain('Excluded boundary y = -1');
    expect(report).toContain('Dependent citations after');
    expect(c.plans.map(p => p.source)).toEqual(base().plans.map(p => p.source));
  });
});

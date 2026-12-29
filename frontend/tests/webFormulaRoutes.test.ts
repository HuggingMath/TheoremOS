import { describe, it, expect } from 'vitest';
import { quickTargets, asDefinitions } from '../scripts/first-review/quickTargets';
import { reviewManuscript, roleSample, samplePaper } from '../scripts/first-review/paperAnalysis';
import { groupSample, groupRows, planGroup } from '../scripts/first-review/paperGroup';
import { formulaLetters } from '../scripts/first-review/formulaRoutes';
import { reviewStart } from '../scripts/first-review/paperTriage';
import { markable } from '../scripts/first-review/paperMarks';
import { gapExample } from '../scripts/first-review/gapExamples';

function guide(source: string) {
  const list = quickTargets(source);
  if (!list.guide) throw Error('expected a notation guide');
  return list.guide;
}

const row = '$a=x+y,\\quad b=x-y,\\quad (a-b)^2=3y^2$';

describe('locating a check before committing the roles of earlier equations', () => {
  it('suggests the first downstream equation using names and keeps every source target', () => {
    const { targets, guide: g } = quickTargets(groupSample);
    expect(targets.map(t => t.at.line)).toEqual([1, 2, 4, 5]);
    expect(g?.suggested).toBe(targets[2]);
    expect(g?.links.map(l => [l.name, l.role, l.uses.map(t => t.at.line)])).toEqual([
      ['a', 'possible', [4, 5]],
      ['b', 'possible', [4, 5]],
    ]);
    for (const link of g!.links)
      for (const t of link.uses) {
        expect(targets).toContain(t);
        expect(t).not.toHaveProperty('status');
        expect(t).not.toHaveProperty('reason');
        expect(t).not.toHaveProperty('previewRoles');
      }
  });
  it('does not rank the wrong coefficient above the first occurrence', () => {
    const g = guide(groupSample.replace('3y^2', '5y^2').replace('4y^2', '3y^2').replace('5y^2', '4y^2'));
    expect(g.suggested.at.line).toBe(4);
    expect(g.suggested.text).toBe('(a-b)^2=4y^2');
  });
  it('uses exact columns for a one-line group and two identical later equations', () => {
    const source = '\uFEFF% 🖋\r\n\r\n' + row + ' $(a-b)^2=3y^2$';
    const g = guide(source);
    expect(g.links.map(l => l.at.column)).toEqual([2, 14]);
    expect(g.links[1]!.uses.map(t => t.at.column)).toEqual([26, row.length + 3]);
    const a = reviewManuscript('identity', source);
    for (const l of g.links) {
      expect(source.slice(l.at.start, l.at.end)).toBe(l.text);
      for (const t of l.uses) {
        expect(t.at.line).toBe(3);
        const selected = a.findings[reviewStart(a, t.at.start).selected]!;
        expect(selected.at.start).toBe(t.at.start);
        expect(selected.at.text).toBe(t.text);
      }
    }
  });
  it('stops at another left side of the same name and lets the author resolve the two readings', () => {
    const s = '$a=x+y$\n$b=a^2$\n$b=x^2+xy+y^2$\n$b^2=0$';
    const g = guide(s);
    expect(g.links.map(l => l.uses.map(t => t.at.line))).toEqual([[2], [3]]);
    expect(g.suggested.at.line).toBe(3);
    expect(g.repeated.has(g.suggested.at.start)).toBe(true);
    const analysis = reviewManuscript('identity', s);
    const input = { source: s, analysis, independent: false, responses: {} };
    const target = analysis.findings[2]!.at;
    expect(Array.isArray(planGroup(input, target))).toBe(true);
    const plan = planGroup(input, target, { [g.links[1]!.at.start]: 'definition' });
    if (Array.isArray(plan)) throw Error(plan[1]);
    expect(plan.focus.start).toBe(target.start);
    expect(plan.analysis.findings[0]!.assessment?.outcome).toBe('example');
  });
  it('keeps x=y unresolved even if x occurs in the next equation', () => {
    const source = '$x=y$\n$x^2=y^2$';
    const g = guide(source);
    expect(g.links[0]!.role).toBe('unclear');
    const a = reviewManuscript('identity', source);
    expect(groupRows(source, a, a.findings[1]!.at)[0]?.role).toBeUndefined();
  });
  it('retains the explicit question for an uppercase definition list', () => {
    const g = guide(roleSample);
    expect(g.links.map(l => l.name)).toEqual(['A', 'B', 'C']);
    const t = g.suggested;
    if (t.kind !== 'identity' || !t.definitions) throw Error('missing author decision');
    const a = reviewManuscript(t.kind, roleSample, false, asDefinitions(t.definitions));
    expect(a.findings[reviewStart(a, t.at.start).selected]!.at.text).toBe(t.text);
  });
  it('locates explicit declarations even when the declaration has no target button', () => {
    const src = '$a:=x+y$\n$b:=x-y$\n$(a-b)^2=4y^2$';
    const g = guide(src);
    expect(g.links.map(l => l.role)).toEqual(['declared', 'declared']);
    expect(quickTargets(src).targets).toHaveLength(1);
    expect(g.suggested.at.line).toBe(3);
  });
  it('omits unused names, self reference and previously used variables', () => {
    for (const s of ['$a=x+y$ $x+x=2x$', '$a=a+y$ $a+a=2a$', '$a>0$ $a=x+y$ $a+a=2a$'])
      expect(quickTargets(s).guide).toBeUndefined();
  });
  it('stops at section boundaries and respects a fresh definition in the new section', () => {
    const src = '$a=x+y$\n\\section{Next}\n$a=x-y$\n$a+a=2a$';
    expect(guide(src).links.map(l => l.at.line)).toEqual([3]);
    expect(quickTargets('$a=x+y$\\subsection{New}$a+a=2a$').guide).toBeUndefined();
  });
  it('ignores a comment containing a fake use or a fake new section', () => {
    const src = '$a=x+y$ % $a=0$ \\section{Ignored}\n$a+a=2a$';
    expect(guide(src).links[0]?.uses.map(t => t.at.line)).toEqual([2]);
  });
  it('does not read a TeX command, text, subscript or function as a symbol', () => {
    for (const src of ['$\\frac{x}{y}=1$', '$\\text{a}=1$', '$a_1=2$', '$a(x)=1$'])
      expect(formulaLetters(markable(src)[0]!)).toBeUndefined();
    expect([...formulaLetters(markable('$\\left(a+b\\right)^2=4y^2$')[0]!)!]).toEqual(['a', 'b', 'y']);
  });
  it('ignores a literal a in frac when finding the next use in the group editor', () => {
    const s = '$b=x-y$\n$a=x+y$\n$\\frac{x}{x+1}=\\frac{x+1}{x+1}$\n$a+b=2x$';
    const a = reviewManuscript('identity', s);
    expect(groupRows(s, a, a.findings[1]!.at).at(-1)?.nextUse?.line).toBe(4);
    expect(
      guide(s)
        .links.find(l => l.name === 'a')
        ?.uses.map(t => t.at.line),
    ).toEqual([4]);
  });
  it('leaves proof, mesh, macro and malformed inputs with their own entry', () => {
    for (const s of [gapExample, samplePaper('mesh'), '\\newcommand{\\q}{2}' + row, row.slice(1)])
      expect(quickTargets(s).guide).toBeUndefined();
  });
  it('keeps every direct later occurrence available without widening the eight-formula group', () => {
    const s = '$a=x+y$\n' + '$a+a=2a$\n'.repeat(10);
    const g = guide(s);
    expect(g.links[0]!.uses).toHaveLength(10);
    const a = reviewManuscript('identity', s);
    expect(groupRows(s, a, a.findings.at(-1)!.at)).toHaveLength(0);
  });
});

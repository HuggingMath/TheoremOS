import { describe, it, expect } from 'vitest';
import { pairChoices } from '../scripts/first-review/stepPair';
import { pointText } from '../scripts/first-review/affine';
import {
  exampleRoles,
  openSteps,
  proofRoleSample,
  reviewProofRoles,
  roleRecord,
  roleReport,
  type ProofRole,
  type RoleAssignments,
} from '../scripts/first-review/proofRoles';

const zh = (s: string) => s;
const en = (_: string, s: string) => s;
function assign(text: string, roles: (ProofRole | null)[]) {
  const choices = pairChoices(text);
  expect(choices.length).toBe(roles.length);
  const picks: RoleAssignments = {};
  roles.forEach((role, i) => {
    if (role) picks[choices[i]!.at.start] = role;
  });
  return picks;
}
function run(text: string, ...roles: (ProofRole | null)[]) {
  const picks = assign(text, roles);
  const result = reviewProofRoles(text, picks, text === proofRoleSample, zh);
  const english = reviewProofRoles(text, picks, text === proofRoleSample, en);
  if (typeof result === 'string' || typeof english === 'string') throw Error(String(result));
  expect(roleRecord(english)).toEqual(roleRecord(result));
  return result;
}
function rejected(text: string, ...roles: ProofRole[]) {
  const result = reviewProofRoles(text, assign(text, roles), false, zh);
  expect(typeof result).toBe('string');
  return result;
}
const sample = (role: ProofRole | null) => run(proofRoleSample, 'definition', 'given', 'step', role, 'goal');
describe('source-ordered formula roles', () => {
  it('reduces a polynomial difference before checking the cited bound', () => {
    const r = sample('citation');
    expect(roleRecord(r).current.map(c => c.role)).toEqual(Object.values(exampleRoles(pairChoices(proofRoleSample))));
    expect(r.rows[2]!.local?.status).toBe('valid');
    expect(r.rows[2]!.withExternal).toBeUndefined();
    const goal = r.rows.at(-1)!;
    expect(pointText(goal.local!.point!)).toBe('x = 3');
    expect(goal.withExternal?.status).toBe('valid');
    expect(goal.withExternal?.lines).toContain('x ≤ 2  ⇒  2x ≤ 4  ⇒  2x+1 ≤ 5');
    expect(roleReport(r, undefined, zh)).toContain('违反外引 L4:2');
    expect(openSteps(r, zh)).toBeUndefined();
  });
  it('does not use a failed step to prove the goal', () => {
    const r = sample('step');
    expect(openSteps(r, zh)).toContain('L4:2');
    expect(r.rows.slice(3).map(c => c.local?.status)).toEqual(['false', 'false']);
    expect(r.rows.at(-1)!.withExternal).toBeUndefined();
    expect(sample('given').rows.at(-1)!.local?.status).toBe('valid');
    expect(sample(null).rows.at(-1)!.local?.status).toBe('false');
  });
  it('asks about a fresh name without silently reclassifying a claim', () => {
    const source = '$a=x+y$\n$b=x-y$\n$(a-b)^2=4y^2$';
    const before = run(source, 'definition', 'goal', null);
    expect(before.rows[1]!.possibleDefinition).toBe('b');
    expect(before.rows[1]!.local?.status).toBe('false');
    expect(roleReport(before, undefined, zh)).toContain('是否在定义 b');
    expect(roleRecord(before).current[1]!.role).toBe('goal');
    expect(run(source, 'definition', 'definition', 'goal').rows[2]!.local?.status).toBe('valid');
    expect(run('$x>0$\n$x=2$', 'given', 'goal').rows[1]!.possibleDefinition).toBeUndefined();
  });
  it('keeps a conditional step out of the local premises', () => {
    const r = run('$x<0$\n$x<1$\n$x<2$', 'citation', 'step', 'goal');
    expect(r.rows.slice(1).map(c => [c.local?.status, c.withExternal?.status])).toEqual([
      ['false', 'valid'],
      ['false', 'valid'],
    ]);
  });
  it('distinguishes a wrong step from an independently true claim', () => {
    const r = run(
      '$a=x+y$\n$b=x-y$\n$y>0$\n$(a-b)^2=3y^2$\n$(a-b)^2=4y^2$',
      'definition',
      'definition',
      'given',
      'step',
      'goal',
    );
    expect(r.rows[3]!.local?.status).toBe('false');
    expect(r.rows[4]!.local?.status).toBe('valid');
    const report = roleReport(r, undefined, zh);
    expect(report).toContain('请回看中间推导 L4:2');
    expect(report).toContain('36 ≠ 27');
  });
  it('checks steps using only the preceding context', () => {
    const r = run('$x>0$\n$x>1$\n$x>0$', 'step', 'given', 'goal');
    expect(r.rows[0]!.local?.status).toBe('false');
    expect(r.rows[2]!.local?.status).toBe('valid');
  });
  it('reports conflicting assumptions and conflicting external claims', () => {
    const text = '$x>0$\n$x<=0$\n$x>0$';
    const r = run(text, 'given', 'citation', 'goal').rows.at(-1)!;
    expect([r.local?.status, r.withExternal?.status]).toEqual(['valid', 'empty']);
    expect(run(text, 'given', 'given', 'goal').rows.at(-1)!.local?.status).toBe('empty');
  });
  it('checks numeric claims after substitution with zero variables', () => {
    for (const [value, status] of [
      [5, 'valid'],
      [6, 'false'],
    ] as const) {
      const r = run('$f(t)=t^2+1$\n$f(2)=' + value + '$', 'definition', 'goal');
      expect(r.rows[1]!.local?.status).toBe(status);
    }
    expect(run('$2<2$\n$2=2$', 'given', 'goal').rows[1]!.local?.status).toBe('empty');
  });
  it('keeps the parameter of a function local and substitutes scalars at its call site', () => {
    const r = run('$x:=y+1$\n$f(x)=x^2$\n$f(z)=z^2$\n$f(x)=(y+1)^2$', 'definition', 'definition', 'step', 'goal');
    expect(r.rows.slice(2).map(c => c.local?.status)).toEqual(['valid', 'valid']);
  });
  it('rejects redefinition, cycles, prior use and unsupported function definitions', () => {
    for (const text of ['$a=x$\n$a=y$', '$a=b$\n$b=a$', '$a=a+1$\n$b=x$', '$f(x)=x+y$\n$b=x$'])
      expect(rejected(text + '\n$a=0$', 'definition', 'definition', 'goal')).toContain('无法展开');
    expect(rejected('$x>0$\n$x=1$\n$x>1$', 'given', 'definition', 'goal')).toContain('L2:2');
  });
  it('declines ambiguous syntax and unbound function calls', () => {
    for (const expr of ['f(x)2', 'f(f(x))', 'f(f)', 'g(x)', 'f(1 2)', 'xf(x)', 'foo', 'x2', '1/0'])
      expect(run('$f(x)=1$\n$' + expr + '=1$', 'definition', 'goal').rows[1]!.local?.status).toBe('manual');
  });
  it('leaves constrained nonlinear cases open when the grid finds no valid witness', () => {
    expect(run('$x=1$\n$x^2=1$', 'given', 'goal').rows[1]!.local?.status).toBe('manual');
    const r = run('$x>3$\n$x^2=0$', 'given', 'goal');
    expect(pointText(r.rows[1]!.local!.point!)).toBe('x = 4');
  });
  it('rechecks a nonlinear witness against the cited row', () => {
    const r = run('$x=1$\n$x^2=1$', 'citation', 'goal');
    expect(r.rows[1]!.local!.lines.join(' ')).toContain('违反外引 L1:2');
    expect(r.rows[1]!.withExternal?.status).toBe('manual');
  });
  it('blocks an unreadable premise without discarding it', () => {
    for (const role of ['given', 'citation'] as const)
      expect(rejected('$xy=1$\n$x=1$', role, 'goal')).toContain('线性');
    const r = run('$xy>1$\n$x>0$', 'step', 'goal');
    expect(r.rows.map(c => c.local?.status)).toEqual(['manual', 'false']);
  });
  it('honors the variable and formula limits', () => {
    expect(run('$a+b+c+d=1$', 'goal').rows[0]!.local?.status).toBe('manual');
    expect(rejected(Array(10).fill('$x=1$').join('\n'), ...Array<ProofRole>(9).fill('given'), 'goal')).toContain('九');
  });
  it('requires exactly one goal at the end of a single passage', () => {
    const text = '$x=1$\n$x<2$';
    expect(rejected(text, 'given', 'given')).toContain('待证结论');
    expect(rejected(text, 'goal', 'goal')).toContain('待证结论');
    expect(rejected(text, 'goal', 'given')).toContain('后文');
    expect(rejected('$x=1$\n\\section{Next}\n$x<2$', 'given', 'goal')).toContain('边界');
    expect(reviewProofRoles(text, { 999: 'goal' }, false, zh)).toContain('不匹配');
  });
  it('retains both locations of a repeated formula', () => {
    const r = run('\ufeff$x+y=6$\r\n$x-y=2$\r\n$x-y=2$\r\n$x=4$', 'given', 'given', 'step', 'goal');
    expect(roleRecord(r).current.map(c => c.at)).toEqual(
      [1, 2, 3, 4].map(line => ({ line, column: line === 1 ? 3 : 2 })),
    );
    expect(r.rows.slice(2).map(c => c.local?.status)).toEqual(['valid', 'valid']);
  });
  it('separates recorded roles and verdicts from the source-bearing report', () => {
    const a = sample('citation'),
      b = sample('step');
    const record = roleRecord(b, a, 'partly');
    expect(record.current[3]!.role).toBe('step');
    expect(record.previous![3]!.role).toBe('citation');
    expect(record.feedback).toBe('partly');
    expect(roleRecord(a, b).feedback).toBeNull();
    expect(JSON.stringify(record)).not.toMatch(/x\+1|f\(|x = 3|lines|point|clause/u);
    const report = roleReport(b, a, en);
    expect(report).toContain('Previous check');
    expect(report).toContain('f(x+1)-f(x)');
  });
});

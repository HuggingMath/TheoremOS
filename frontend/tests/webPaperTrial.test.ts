import { describe, expect, it } from 'vitest';
import { ReviewClock } from '../scripts/author-study/ReviewTimer';
import { markable, type Mark } from '../scripts/first-review/paperMarks';
import { inspectOwn, inspectTask, taskSource } from '../scripts/first-review/paperTrialTask';
import {
  beforeHint,
  changed,
  codes,
  coefficient,
  collect,
  continued,
  independent,
  startProgress,
  statistics,
  trialRecord,
  version,
  type TrialRecord,
} from '../scripts/first-review/paperTrialRecords';

const good: TrialRecord = {
  version,
  code: 'R01',
  activeMs: 42000,
  changes: 1,
  hint: null,
  repair: { ms: 9000, changes: 1 },
  inEffect: true,
  first: { ms: 21000, verdict: 'keep' },
  second: 'dispute',
  repeats: 0,
  unsupported: 0,
  evidence: 'conflict',
  outsideHelp: 'no',
  ownSource: 'yes',
};
const early: TrialRecord = {
  ...good,
  ...startProgress,
  code: 'R02',
  activeMs: 700,
  first: null,
  second: 'unavailable',
  ownSource: null,
};

describe('same suggestion, different manuscript decisions', () => {
  it('balances versions and checks the actual reading rather than the coefficient alone', () => {
    expect(codes.map(coefficient)).toEqual([4, 3, 3, 4, 3, 4, 4, 3]);
    for (const code of codes) {
      const { target, fixed } = inspectTask(code, []);
      expect(fixed).toBe(false);
      expect(target?.reason[1]).toContain('a = 2 · b = 3 · y = 4');
      const marks: Mark[] = markable(taskSource(code))
        .slice(0, 2)
        .map(at => ({ at, role: 'definition' }));
      expect(inspectTask(code, marks.slice(0, 1)).fixed).toBe(false);
      const after = inspectTask(code, marks);
      expect(after.fixed).toBe(true);
      expect(after.target?.uses.map(u => u.text).sort()).toEqual(['a=x+y', 'b=x-y']);
      if (coefficient(code) === 4) expect(after.target?.status).toBe('supported');
      else expect(after.target?.reason[1]).toContain('x = 2 · y = 3 · 36 ≠ 27');
      expect(inspectTask(code, [...marks, { at: markable(taskSource(code))[2]!, role: 'given' }]).fixed).toBe(false);
    }
  });
  it('remembers the first repair across undo, and separates a later hint', () => {
    const fixed = changed(changed(startProgress, false, 10), true, 20);
    const undo = changed(fixed, false, 30);
    const restored = changed(undo, true, 35);
    expect(undo).toMatchObject({ inEffect: false, repair: { ms: 20, changes: 2 }, changes: 3 });
    expect(restored).toMatchObject({ inEffect: true, repair: fixed.repair, changes: 4 });
    expect(independent({ ...good, ...undo })).toBe(false);
    expect(beforeHint({ ...good, ...fixed, hint: { ms: 20, changes: 1 } })).toBe(false);
    expect(beforeHint({ ...good, ...fixed, hint: { ms: 20, changes: 2 } })).toBe(true);
  });
  it('excludes time while paused and preserves the earlier interval', () => {
    const c = new ReviewClock();
    c.resume(50);
    c.pause(2250);
    c.pause(2300);
    c.resume(7800);
    c.resume(8100);
    expect(c.read(8500).seconds).toBe(2.9);
  });
  it('rejects repeated tasks, including different delimiters or reversed sides', () => {
    for (const text of [taskSource('demo'), '4y^{2} = (a-b)^2', '$ (a - b)^{2} = 3y^2 $', 'x+y=a', 'b=x-y'])
      expect(inspectOwn(text).action).toBe('repeat');
  });
  it('accepts a new checkable equation and keeps unsupported attempts separate', () => {
    for (const text of ['', 'f(x)=x', 'x^2=2\ny=1', 'x^2>0', 'x=y=z', '$x=y', 'x=y=z=a', 'w+x+y=z'])
      expect(inspectOwn(text).action).toBe('unsupported');
    expect(inspectOwn('$(p+q)^2=p^2+2pq+q^2$ % draft').result?.status).toBe('supported');
    expect(inspectOwn('x^2=x').result?.status).toBe('counterexample');
  });
});

describe('privacy and outcome accounting for a local trial', () => {
  it('rejects unissued codes, invalid time order, extraneous fields and impossible transitions', () => {
    for (const patch of [
      { source: 'private' },
      { code: 'R09' },
      { version: 'old' },
      { changes: 0 },
      { inEffect: false },
      { activeMs: 20999 },
      { first: null },
      { second: 'end' },
      { ownSource: null },
      { first: { ...good.first, note: 'private' } },
      { repair: { ms: 31000, changes: 1 } },
      { hint: { ms: 19000, changes: 0 } },
      { hint: { ms: 900, changes: 1 } },
      { second: 'repeat', ownSource: null },
      { second: 'unsupported', ownSource: null },
      { second: 'opened', ownSource: null, repeats: 1 },
      { first: { ms: 1.2, verdict: 'edit' } },
      { repair: null },
      { activeMs: Infinity },
    ]) {
      expect(trialRecord.safeParse({ ...good, ...patch }).success, JSON.stringify(patch)).toBe(false);
    }
    expect(trialRecord.parse(early)).toEqual(early);
  });
  it('requires an independent first verdict, a retained correction and recognition of the invalid example', () => {
    expect(independent(good)).toBe(true);
    for (const patch of [
      { hint: { ms: 0, changes: 0 } },
      { outsideHelp: 'yes' as const },
      { evidence: 'unknown' as const },
      { code: 'R02' as const },
    ])
      expect(independent({ ...good, ...patch })).toBe(false);
  });
  it('requires a different self-supplied input and an actual decision, including disagreement', () => {
    for (const second of ['end', 'opened', 'repeat', 'unsupported', 'checked', 'unsure'] as const)
      expect(continued({ ...good, second })).toBe(false);
    expect(continued({ ...good, ownSource: 'unknown' })).toBe(false);
    expect(continued({ ...good, outsideHelp: 'yes' })).toBe(false);
    expect(continued({ ...good, second: 'agree', repeats: 1, unsupported: 1 })).toBe(true);
    expect(continued(good)).toBe(true);
  });
  it('excludes both practices, invalid data, duplicates and conflicting codes without losing missing slots', () => {
    const result = collect([
      null,
      { ...good, code: 'demo' },
      { ...good, code: 'demo2' },
      early,
      good,
      { ...good },
      { ...good, evidence: 'valid' },
    ]);
    expect(result).toMatchObject({
      invalid: 1,
      demos: 2,
      duplicates: 1,
      conflicts: ['R01'],
      rows: [early],
      missing: codes.slice(2),
    });
    expect(collect([good, early]).rows).toEqual([good, early]);
  });
  it('keeps a real stop in the denominator and unknown medians empty', () => {
    expect(statistics([])).toMatchObject({ decisionMs: null, repairMs: null, changes: null });
    expect(statistics([early])).toMatchObject({
      total: 1,
      decided: 0,
      opened: 0,
      checked: 0,
      decisionMs: null,
      repairMs: null,
    });
    const third: TrialRecord = {
      ...good,
      code: 'R03',
      first: { ms: 11000, verdict: 'unsure' },
      second: 'repeat',
      ownSource: null,
      repeats: 1,
    };
    expect(statistics(collect([good, early, third]).rows)).toMatchObject({
      total: 3,
      decided: 2,
      correct: 1,
      unsure: 1,
      independent: 1,
      opened: 2,
      checked: 1,
      continued: 1,
      independentContinued: 1,
      decisionMs: 16000,
      repeated: 1,
      unsupported: 0,
    });
  });
});

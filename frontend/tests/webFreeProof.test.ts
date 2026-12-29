import { describe, expect, it } from 'vitest';
import { lessons, mySource } from '../scripts/first-review/sets';
import { fromGuided, initialLesson, leanWebLink, submission, typeDifference } from '../scripts/first-review/proofDraft';
import { interpret, validateBody } from '../scripts/first-review/checkProof';
import { setHandler } from '../scripts/first-review/serveSets';

const lesson = lessons[1]!;
const body = 'apply le_antisymm\n· intro x hx\n  exact hx.2 (Or.inr hx.1)\n· exact Set.empty_subset _';
const draft = submission(lesson, body);

function message(line: number, data: string, severity = 'error') {
  return JSON.stringify({ pos: { line, column: 0 }, fileName: '<stdin>', severity, data });
}
function result(stdout: string, exitCode = 0) {
  return interpret(lesson, draft, {
    started: true,
    stdout,
    stderr: '',
    exitCode,
    timedOut: false,
    aborted: false,
    signal: null,
    durationMs: 23,
  });
}
const axiomReport = "'SetSteps.empty_right' depends on axioms: [propext, Quot.sound]";

describe('free proof editor', () => {
  it('carries a line unknown to the guide into the correct declaration exactly once', () => {
    const line = 'apply le_antisymm';
    const input = fromGuided(lesson, [], line);
    expect(input).toBe(line);
    expect(submission(lesson, input).source).toEqual(mySource(lesson, [], line));
    const steps = ['ext x', 'apply hn', 'left'];
    const pending = fromGuided(lesson, steps, 'exact ha');
    expect(submission(lesson, pending).source).toEqual(mySource(lesson, steps, 'exact ha'));
    expect(pending).toContain('  left\n  exact ha');
  });

  it('uses the same proof body for the file, local check and explicit Lean Web link', () => {
    expect(submission(lesson, body.replaceAll('\n', '\r\n'))).toEqual(draft);
    expect(draft.source).toBe(draft.check.replace('#print axioms empty_right\n', ''));
    const link = new URL(leanWebLink(draft.source + '-- x & y + # ='));
    expect(link.origin).toBe('https://live.lean-lang.org');
    expect(link.search).toBe('');
    expect(new URLSearchParams(link.hash.slice(1)).get('code')).toBe(draft.source + '-- x & y + # =');
  });

  it('keeps the normal guided entry and opens question two for the local checker', () => {
    expect(initialLesson('', false)).toEqual({ index: 0, free: false });
    expect(initialLesson('?exercise=8', true)).toEqual({ index: 1, free: true });
    expect(initialLesson('?mode=free&exercise=4', false)).toEqual({ index: 3, free: true });
  });

  it('maps errors to editor lines and treats open goals as unfinished work', () => {
    const goals = 'unsolved goals\n⊢ A ⊆ B';
    expect(result(message(draft.firstLine - 1, goals), 1)).toEqual({ kind: 'goals', messages: [{ text: '⊢ A ⊆ B' }] });
    const mismatch = 'Type mismatch\n  ha\nhas type\n  x ∈ A\nbut is expected to have type\n  x ∈ B';
    expect(typeDifference(mismatch)).toEqual({ term: 'ha', given: 'x ∈ A', goal: 'x ∈ B' });
    const diagnostics = message(draft.firstLine - 1, goals) + '\n' + message(draft.firstLine + 2, mismatch);
    expect(result(diagnostics, 1)).toEqual({ kind: 'error', messages: [{ text: mismatch, line: 3 }] });
  });

  it('requires an axiom report for the exercise at the expected location', () => {
    expect(result(message(draft.reportLine, axiomReport, 'information')).kind).toBe('complete');
    expect(result('').kind).toBe('unavailable');
    expect(result(message(draft.reportLine - 1, axiomReport, 'information')).kind).toBe('unavailable');
    expect(
      result(message(draft.reportLine, axiomReport.replace('empty_right', 'empty_left'), 'information')).kind,
    ).toBe('unavailable');
    expect(result(message(draft.reportLine, axiomReport.replace('propext', 'sorryAx'), 'information')).kind).toBe(
      'error',
    );
  });

  it('checks exercise bounds while allowing comments about placeholders', () => {
    expect(validateBody('-- sorry\n' + body)).toBeUndefined();
    expect(validateBody('ext x\n  sorry')).toEqual({ kind: 'restricted', line: 2 });
    expect(validateBody('admit')?.kind).toBe('restricted');
    expect(validateBody('字'.repeat(4001))?.kind).toBe('limit');
  });

  it('only runs a known lesson on request and releases the checker after a failed check', async () => {
    const origin = 'http://127.0.0.1:18476';
    let calls = 0;
    const dispatch = setHandler("<head>default-src 'none';</head>", origin, async (chosen, tactics) => {
      calls++;
      if (calls === 1) throw Error('offline');
      return { kind: 'goals', messages: [{ text: chosen.name + tactics }] };
    });
    const request = (name: string) =>
      dispatch(
        new Request(origin + '/check', {
          method: 'POST',
          headers: { host: '127.0.0.1:18476', origin, 'Content-Type': 'application/json' },
          body: JSON.stringify({ lesson: name, body }),
        }),
      );
    expect((await request('unknown')).status).toBe(400);
    expect(calls).toBe(0);
    expect(await (await request(lesson.name)).json()).toEqual({ kind: 'unavailable' });
    expect(await (await request(lesson.name)).json()).toEqual({
      kind: 'goals',
      messages: [{ text: lesson.name + body }],
    });
  });
});

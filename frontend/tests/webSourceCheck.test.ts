import { describe, expect, it } from 'vitest';
import type { StatementSanity, WebPrecheck } from '../apps/web/shared';
import { SourceCheck } from '../apps/web/client/sourceCheck';

describe('submission after an independent counterexample check', () => {
  it('only blocks the exact refuted draft and never offers to ignore the proof', async () => {
    const draft = { environment: 'standard' as const, source: 'theorem positive (n : Nat) : 0 < n := by sorry' };
    const sanity: StatementSanity = {
      phase: 'initial',
      targets: 1,
      risks: [],
      search: 'refuted',
      refutations: [
        {
          target: 'positive',
          witness: '0',
          proof: 'by intro h; exact Nat.lt_irrefl 0 (h 0)',
          opens: [],
          axioms: [],
          line: 1,
          column: 0,
        },
      ],
    };
    const result: WebPrecheck = {
      status: 'ready',
      environment: 'standard',
      targets: 1,
      sorries: 1,
      diagnostics: [],
      sanity,
    };
    const check = new SourceCheck({
      input: () => draft,
      enabled: () => true,
      render: () => {},
      post: async () => result,
      message: String,
    });
    await check.run();
    expect(check.blocking()).toMatchObject({
      code: 'lean_task_statement_refuted',
      line: 1,
      column: 8,
      endColumn: 16,
      name: 'positive',
    });
    expect(check.dismissible()).toBe(false);
    check.dismiss();
    expect(check.blocking()).toBeDefined();
    draft.source = 'theorem positive (n : Nat) : 0 < n + 1 := by sorry';
    expect(check.stale()).toBe(true);
    expect(check.current()).toBeUndefined();
    expect(check.blocking()).toBeUndefined();
    result.sanity = {
      ...sanity,
      search: 'inconclusive',
      refutations: [],
      risks: [{ kind: 'derivative', symbol: 'f', name: 'positive', line: 1, column: 12 }],
    };
    await check.run();
    expect(check.current()?.sanity?.risks).toHaveLength(1);
    expect(check.blocking()).toBeUndefined();
    draft.source = 'import Mathlib\n𝓝 x, deriv f x';
    expect(check.statementRange({ line: 2, column: 5 })).toEqual({ line: 2, column: 5, endLine: 2, endColumn: 10 });
  });
});

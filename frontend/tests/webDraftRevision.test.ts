import { describe, expect, it } from 'vitest';
import type { WebFormalization } from '../apps/web/formalizationTypes';
import {
  revisedDraft,
  suggestedHeaders,
  restoreRevision,
  revisionText,
  revisionNames,
  revisionChoices,
} from '../apps/web/client/draftRevision';
import { formalizationHeaderRanges } from '../src/math/formalizationSource';

const source = [
  'import Mathlib',
  'namespace Demo',
  '-- 🧮 trapezoidal_error q 0 1 N',
  'def untouched := 3',
  'lemma t03 : untouched = 3 := by rfl',
  'theorem t11 (q : ℝ → ℝ) (N : ℕ) : trapezoidal_error q 0 1 N = 0 := by sorry',
  'theorem t12 (x : ℕ) : x = 0 ↔ x ≤ 1 := by sorry',
  'end Demo',
  '',
].join('\r\n');
const revisionTargets = formalizationHeaderRanges(source);
const issue = (leanFragment: string, replacement?: string | null) => ({
  aspect: 'conclusions' as const,
  originalFragment: 'Original',
  leanFragment,
  explanation: 'Impact',
  replacement,
});
function item(...issues: ReturnType<typeof issue>[]): WebFormalization {
  return {
    id: 'draft',
    original: 'Original',
    fixedDraft: source,
    revisionTargets,
    status: 'audited',
    createdAt: '',
    updatedAt: '',
    environment: 'mathlib',
    model: 'reviewer',
    effort: 'high',
    draftReview: {
      verdict: 'changes_requested',
      summary: 'Two local differences',
      issues,
      questions: ['Which direction?'],
      checks: {
        domains: true,
        assumptions: true,
        conclusions: false,
        definitions: false,
        quantifierScope: true,
        instanceCoherence: true,
      },
    },
  };
}

describe('author-controlled statement revisions', () => {
  it('applies either edit or both in any order while retaining comments, proofs and CRLF', () => {
    const first = issue('trapezoidal_error q 0 1 N', 'trapezoidal_error q N 0 1');
    const second = issue('x = 0 ↔ x ≤ 1', 'x = 0 → x ≤ 1');
    const record = item(first, second);
    const headers = suggestedHeaders(record);
    expect([...headers.keys()]).toEqual(['Demo.t11', 'Demo.t12']);
    expect(headers.get('Demo.t11')?.issues).toEqual([first]);
    expect(headers.get('Demo.t12')?.issues).toEqual([second]);
    const edits = [...headers].map(([name, { header }]) => ({ name, header }));
    const one = source.replace(' : trapezoidal_error q 0 1 N', ' : trapezoidal_error q N 0 1');
    expect(revisedDraft(record, [])).toBe(source);
    expect(revisedDraft(record, edits.slice(0, 1))).toBe(one);
    expect(revisedDraft(record, edits.reverse())).toBe(one.replace('↔', '→'));
    expect(record.fixedDraft).toBe(source);
  });

  it('offers only unambiguous, disjoint header edits, including with historical reviews', () => {
    const record = item(
      issue('x = 0'),
      issue('x ≤ 1', null),
      issue('3', '4'),
      issue('rfl', 'sorry'),
      issue('untouched := 3', 'untouched := 0'),
      issue('expanded type', 'a'),
    );
    expect(suggestedHeaders(record).size).toBe(0);
    expect(suggestedHeaders(item(issue('x ≤ 1', 'x ≤ 2'), issue('≤ 1', '< 3'))).size).toBe(0);
    expect(suggestedHeaders(item(issue('x ≤ 1', 'x ≤ 2'), issue('x = 0', 'x = 1'))).get('Demo.t12')?.header).toContain(
      'x = 1 ↔ x ≤ 2',
    );
  });

  it('allows manual revisions of generated statements without requiring model suggestions', () => {
    const record = {
      ...item(),
      fixedDraft: undefined,
      compiled: { source, digest: '', sourceSha256: '', round: 1 },
    };
    const header = 'lemma t03 : 3 = untouched';
    expect(revisedDraft(record, [{ name: 'Demo.t03', header }])).toBe(source.replace('untouched = 3', '3 = untouched'));
    expect(() => revisedDraft(record, [{ name: 't03', header }])).toThrow();
  });

  it('restores all headers or applies the bound proof alone, including on reload', () => {
    const draft = source.replace('x = 0 ↔', 'x = 0 →');
    const record = { ...item(), fixedDraft: draft, revisionTargets: formalizationHeaderRanges(draft) };
    const name = 'Demo.t03';
    const start = draft.indexOf('by rfl');
    const digest = 'b'.repeat(64);
    const ok = { status: 'checked' as const, line: 5, deps: [] };
    const [t03, t11, t12] = revisionTargets;
    const repair = {
      name,
      start,
      end: start + 6,
      proof: 'by simp +contextual [Demo.untouched]',
      sha256: digest,
      proofs: [ok, ok, ok],
    };
    record.draftImpact = {
      status: 'checked',
      baseId: crypto.randomUUID(),
      baseSha256: digest,
      draftSha256: digest,
      snapshotDigest: digest,
      targets: [t12!.name],
      changes: [
        { name: t12!.name, before: source.slice(t12!.start, t12!.end), after: draft.slice(t12!.start, t12!.end) },
      ],
      rows: [
        {
          name: t03!.name,
          kind: 'theorem',
          before: ok,
          after: { ...ok, status: 'failed', error: { kind: 'goals', line: 5, column: 1 } },
        },
        ...[t11!, t12!].map(target => ({ name: target.name, kind: 'theorem' as const, before: ok, after: ok })),
      ],
      repair,
    };
    const [undo, fix] = revisionChoices(record);
    expect(revisionText(record, undo!)).toBe(source);
    expect(revisionNames(undo!)).toEqual([t12!.name]);
    expect(revisionNames(fix!)).toEqual([name]);
    expect(revisionText(record, restoreRevision(fix, record.id)!)).toBe(draft.replace('by rfl', repair.proof));
    expect(restoreRevision({ ...fix, edits: undo!.edits }, record.id)).toBeUndefined();
    expect(restoreRevision(fix, 'other')).toBeUndefined();
    expect(() => revisionText({ ...record, id: 'other' }, fix!)).toThrow();
    record.draftImpact.repair = undefined;
    expect(() => revisionText(record, fix!)).toThrow();
    expect(revisionChoices(record)).toEqual([undo]);
    record.draftImpact.changes = undefined;
    expect(revisionChoices(record)).toEqual([]);
  });

  it('restores only a valid selection for the same record', () => {
    const edit = { name: 'Demo.t11', header: 'edited' };
    const value = { baseId: 'draft', edits: [edit] };
    expect(restoreRevision(value, 'draft')).toEqual(value);
    expect(restoreRevision(value, 'other')).toBeUndefined();
    for (const edits of [[], [null], [{ ...edit, header: 42 }], [edit, edit]])
      expect(restoreRevision({ ...value, edits }, 'draft')).toBeUndefined();
  });
});

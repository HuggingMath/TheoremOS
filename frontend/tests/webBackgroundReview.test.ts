import type { ComponentChildren, VNode } from 'preact';
import { describe, expect, it } from 'vitest';
import {
  BackgroundReview,
  DraftReview,
  backgroundReviewLabel,
  backgroundReviewPending,
  type BackgroundReviewState,
} from '../apps/web/client/backgroundReview';
import { DraftDiagnosisPanel, DraftImpactPanel } from '../apps/web/client/draftImpact';
import type { DraftDiagnosis, DraftImpact } from '../src/math/formalizationImpactProtocol';
import { formalize, proofReason } from '../apps/web/i18n/formalize';

const statuses: BackgroundReviewState['status'][] = [
  'queued',
  'running',
  'approved',
  'changes_requested',
  'unknown',
  'error',
  'cancelled',
  'interrupted',
];
const review = (
  status: BackgroundReviewState['status'],
  result?: BackgroundReviewState['result'],
): BackgroundReviewState => ({
  status,
  evidenceSha256: 'a'.repeat(64),
  sourceSha256: 'b'.repeat(64),
  queuedAt: '2026-11-09T04:00:00Z',
  ...(result ? { result } : {}),
});
const result: NonNullable<BackgroundReviewState['result']> = {
  schema: 'theorem-os.formalization-audit.v1',
  evidenceSha256: 'a'.repeat(64),
  sourceSha256: 'b'.repeat(64),
  snapshotDigest: 'c'.repeat(64),
  originalSha256: 'd'.repeat(64),
  environmentDigest: 'e'.repeat(64),
  model: 'test-model',
  effort: 'max',
  startedAt: '2026-11-09T04:00:01Z',
  finishedAt: '2026-11-09T04:00:02Z',
  session: {
    threadId: 'independent-review-fixture',
    turnId: 'review-turn',
    status: 'completed',
    inputDigest: 'f'.repeat(64),
    outputDigest: '0'.repeat(64),
    usage: {},
  },
  review: {
    verdict: 'changes_requested',
    summary: 'The statement omits the characteristic-zero assumption.',
    checks: {
      domains: true,
      assumptions: false,
      conclusions: true,
      definitions: true,
      quantifierScope: true,
      instanceCoherence: true,
    },
    issues: [
      {
        aspect: 'assumptions',
        originalFragment: 'Let K have characteristic 0.',
        leanFragment: 'variable (K : Type*) [Field K]',
        explanation: 'The Lean statement also permits fields of positive characteristic.',
      },
    ],
  },
};

/** Inspect the Preact output without a browser or a server/model fixture. */
function nodes(children: ComponentChildren): VNode[] {
  if (Array.isArray(children)) return children.flatMap(nodes);
  if (children === null || children === undefined || typeof children !== 'object') return [];
  const node = children as VNode<{ children?: ComponentChildren }>;
  return [node, ...nodes(node.props.children)];
}
function text(children: ComponentChildren): string {
  if (Array.isArray(children)) return children.map(text).join(' ');
  if (children === null || children === undefined || typeof children === 'boolean') return '';
  if (typeof children !== 'object') return String(children);
  return text((children as VNode<{ children?: ComponentChildren }>).props.children);
}

describe('fixed draft review UI', () => {
  it('shows the failing term, an open goal, an explicit placeholder and the downstream path on a first submission', () => {
    const ok = { line: 1, deps: [], status: 'checked' as const };
    const source = '  /- 🧮 -/ exact le_rfl';
    const column = Array.from('  /- 🧮 -/ exact ').length + 1;
    const draft = [source, 'dependent', 'next', 'theorem openGoal : True := by', '  sorry', 'independent'].join('\r\n');
    const diagnosis: DraftDiagnosis = {
      draftSha256: 'a'.repeat(64),
      snapshotDigest: 'b'.repeat(64),
      status: 'checked',
      rows: [
        {
          name: 'seed',
          kind: 'theorem',
          proof: {
            ...ok,
            status: 'failed',
            error: {
              line: 1,
              column,
              endColumn: column + 6,
              kind: 'mismatch',
              types: { actual: '0 ≤ 0', expected: '0 < 0' },
            },
          },
        },
        { name: 'dependent', kind: 'theorem', proof: { line: 2, status: 'blocked', deps: [0], blockedBy: 0 } },
        { name: 'next', kind: 'theorem', proof: { line: 3, status: 'blocked', deps: [1], blockedBy: 1 } },
        {
          name: 'openGoal',
          kind: 'theorem',
          proof: { line: 4, status: 'failed', deps: [], error: { line: 4, column: 28, kind: 'goals', goal: 'True' } },
        },
        {
          name: 'future',
          kind: 'theorem',
          proof: { line: 5, status: 'placeholder', deps: [], placeholder: { line: 5, column: 3 } },
        },
        { name: 'independent', kind: 'theorem', proof: { ...ok, line: 6 } },
      ],
    };
    const panel = DraftDiagnosisPanel({ diagnosis, draft });
    const rendered = text(panel);
    for (const label of [
      '1 / 6',
      '首处报错',
      '这一步给出',
      '0 ≤ 0',
      '此处需要',
      '0 < 0',
      'seed → dependent → next',
      '首个未完成的目标',
      'True',
      '第 5 行 · 第 3 列',
      'independent',
    ])
      expect(rendered).toContain(label);
    expect(
      nodes(panel)
        .filter(node => node.type === 'mark')
        .map(text),
    ).toEqual(['le_rfl', 'sorry']);
    expect(rendered).not.toContain('修订后');
    const review = { ...result.review, verdict: 'approved' as const, issues: [], questions: [] };
    const view = DraftReview({ result: review, draft, diagnosis });
    expect(nodes(view).some(node => node.type === DraftDiagnosisPanel)).toBe(true);
    expect(text(view)).toContain('题意一致');
    for (const status of ['timed_out', 'unavailable'] as const) {
      const offline = { ...diagnosis, status, rows: [] };
      expect(text(DraftDiagnosisPanel({ diagnosis: offline, draft }))).toContain(
        status === 'timed_out' ? '超时' : '不可用',
      );
      expect(text(DraftReview({ result: review, draft, diagnosis: offline }))).not.toContain(
        '已有证明由 Lean 另行检查',
      );
    }
  });

  it('explains recognized Lean failures in each language without exposing worker messages', () => {
    for (const kind of ['rfl', 'rewrite', 'identifier', 'tactic', 'mismatch', 'goals'] as const) {
      const error = { kind, line: 1, column: 1 };
      expect(proofReason(error, 'zh')).toMatch(/[\p{Script=Han}]/u);
      expect(proofReason(error, 'en')).toMatch(/[a-z]/u);
    }
  });

  it('shows the original dependency path after Lean recovery and keeps placeholder counts separate', () => {
    const digest = 'd'.repeat(64);
    const ok = { line: 1, deps: [], status: 'checked' as const };
    const impact: DraftImpact = {
      baseId: crypto.randomUUID(),
      baseSha256: digest,
      draftSha256: digest,
      snapshotDigest: digest,
      status: 'checked',
      targets: ['seed'],
      rows: [
        { name: 'seed', kind: 'theorem', before: ok, after: ok },
        {
          name: 'direct',
          kind: 'theorem',
          before: { ...ok, deps: [0] },
          after: { line: 2, deps: [], status: 'failed', error: { line: 3, column: 3, kind: 'mismatch' } },
        },
        {
          name: 'next',
          kind: 'theorem',
          before: { ...ok, deps: [1] },
          after: { line: 4, deps: [1], status: 'blocked', blockedBy: 1 },
        },
        {
          name: 'future',
          kind: 'theorem',
          before: { ...ok, status: 'placeholder' },
          after: { ...ok, status: 'placeholder' },
        },
      ],
    };
    const draft = 'header\r\nproof\r\n  exact seed n\r\nnext';
    const message = text(DraftImpactPanel({ impact, draft }));
    for (const label of [
      '原稿有 3 条证明',
      '其中 1 条仍通过',
      '原稿引用链',
      'seed → direct → next',
      '类型不匹配',
      '第 3 行 · 第 3 列',
      'exact seed n',
      '首处新增错误',
      '先检查 direct',
      '含占位证明',
    ])
      expect(message).toContain(label);
    const repaired = { ...impact, rows: impact.rows.map(row => ({ ...row, before: row.after, after: row.before })) };
    expect(text(DraftImpactPanel({ impact: repaired, draft }))).toContain(
      '修订后新增 2 条通过，共 3 / 4 条证明通过 Lean 检查。',
    );
    const placeholders = { ...impact, targets: ['future'], rows: impact.rows.slice(-1) };
    expect(text(DraftImpactPanel({ impact: placeholders, draft }))).toContain('全部使用占位证明');
    const timed = text(DraftImpactPanel({ impact: { ...impact, status: 'timed_out', rows: [] }, draft }));
    expect(timed).toContain('超时');
    expect(timed).not.toContain('仍通过');
  });

  it('can show agreement and a verified refutation together without promoting an inconclusive search', () => {
    const review = { ...result.review, verdict: 'approved' as const, issues: [], questions: [] };
    const search = {
      status: 'checked' as const,
      sourceSha256: 'b'.repeat(64),
      snapshotDigest: 'c'.repeat(64),
      targets: ['Study.bound'],
      statement: 'theorem Study.bound : False := by sorry',
      refutations: [{ target: 'Study.bound', proof: 'by decide', witness: '', opens: [], axioms: [] }],
    };
    const rendered = DraftReview({ result: review, search });
    expect(text(rendered)).toContain('题意一致');
    expect(text(rendered)).toContain('Lean 已验证 1 个目标的反例');
    expect(text(rendered)).toContain('¬ type_of% @Study.bound');
    const link = nodes(rendered).find(node => node.type === 'a');
    expect(decodeURIComponent((link?.props as { href: string }).href)).toContain(search.statement);
    for (const status of ['timed_out', 'unavailable', 'checked'] as const) {
      const view = DraftReview({ result: review, search: { ...search, status, refutations: [] } });
      expect(text(view)).toContain(status === 'timed_out' ? '超时' : status === 'unavailable' ? '不可用' : '仍待证明');
      expect(nodes(view).some(node => node.type === 'a')).toBe(false);
    }
  });

  it('shows both excerpts, the impact and author questions without proof actions', () => {
    const question = 'Should the field have characteristic zero?';
    const review = { ...result.review, questions: [question] };
    const rendered = DraftReview({ result: review });
    const output = text(rendered);
    expect(output).toContain('发现差异');
    expect(output).toContain('本次复核未验证命题真伪或证明');
    expect(output).toContain('定义与参数顺序');
    expect(output).toContain(review.issues[0]!.originalFragment);
    expect(output).toContain(review.issues[0]!.leanFragment);
    expect(output).toContain('数学影响');
    expect(output).toContain(review.issues[0]!.explanation);
    expect(output).toContain(question);
    expect(nodes(rendered).some(node => node.type === 'button' || node.type === 'a')).toBe(false);
    const unknown = DraftReview({ result: { ...review, verdict: 'unknown', issues: [] } });
    expect(text(unknown)).toContain('假设 待确认');
    expect(text(unknown)).not.toContain('未通过');
  });
});

describe('background formalization review UI', () => {
  it('keeps polling only queued or running reviews', () => {
    expect(backgroundReviewPending()).toBe(false);
    expect(statuses.filter(status => backgroundReviewPending(review(status)))).toEqual(['queued', 'running']);
  });

  it('updates a compact running snapshot with a later request for changes', () => {
    const running = BackgroundReview({ review: review('running'), compact: true });
    const changed = BackgroundReview({ review: review('changes_requested', result), compact: true });
    expect(running?.props['data-background-review']).toBe('running');
    expect(text(running)).toContain('后台审核中');
    expect(text(running)).toContain('代码已可使用，审核在后台同步进行。');
    expect(changed?.props['data-background-review']).toBe('changes_requested');
    expect(text(changed)).toContain('后台审核：需修改');
    expect(text(changed)).toContain(result.review.summary);
    expect(text(changed)).not.toContain('后台审核中');
    expect(text(changed)).not.toContain('审核在后台同步进行');
    expect(nodes(changed).some(node => node.type === 'button')).toBe(false);
  });

  it('shows all six checks and the cited problem and Lean fragments in the single review', () => {
    const rendered = BackgroundReview({ review: review('changes_requested', result) });
    const output = text(rendered);
    expect(output).toContain('后台单次审核');
    expect(output).toContain('代码下载和证明可继续使用');
    const checks = nodes(rendered).filter(node => node.type === 'li');
    expect(checks).toHaveLength(6);
    expect(checks.map(text)).toContain('假设 未通过');
    expect(checks.filter(node => text(node).endsWith(' 未通过'))).toHaveLength(1);
    expect(checks.filter(node => text(node).endsWith(' 通过'))).toHaveLength(5);
    expect(output).toContain(result.review.issues[0]!.originalFragment);
    expect(output).toContain(result.review.issues[0]!.leanFragment);
    expect(output).toContain(result.review.issues[0]!.explanation);
    expect(output).not.toContain('回译');
    expect(nodes(rendered).filter(node => node.type === 'pre')).toHaveLength(1);
  });

  it('provides distinct localized labels for every state and omits absent reviews', () => {
    const labels = statuses.map(status => backgroundReviewLabel(review(status)));
    expect(new Set(labels).size).toBe(statuses.length);
    expect(labels.every(label => Boolean(formalize[label]))).toBe(true);
    expect(BackgroundReview({})).toBeNull();
  });

  it('explains failures without displaying internal error codes', () => {
    for (const [reason, explanation] of [
      ['formalization_audit_session_incomplete', '后台审核未完成，已编译代码仍可使用。'],
      ['formalization_time_limit', '后台审核已达到设置的时间上限。'],
      ['formalization_token_limit', '后台审核已用完设置的 Token 预算。'],
    ]) {
      const output = text(BackgroundReview({ review: { ...review('error'), reason } }));
      expect(output).toContain(explanation);
      expect(output).not.toContain(reason);
    }
  });
});

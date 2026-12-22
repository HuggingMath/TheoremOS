import { useId, useRef, useState } from 'preact/hooks';
import type { WebCommandResult } from '../../collaboration';
import { localizeText, t } from '../../i18n';
import type { WebRun } from '../../shared';
import { commandId, errorText, type WebApi } from '../collaborationUi';

export type LeadComposer = {
  run: WebRun;
  api: WebApi;
  context: string;
  open: boolean;
  onOpen(context?: string): void;
  onClose(): void;
};
type Props = Pick<LeadComposer, 'run' | 'api' | 'context'> & { embedded?: boolean; onClearNode?(): void };
type Draft = {
  open: boolean;
  text: string;
  busy?: boolean;
  receipt?: Pick<WebCommandResult, 'id' | 'status' | 'reason'>;
  error?: string;
};
const labels: Record<string, string> = {
  queued: t('等待 Lead 下一轮接收'),
  deferred: t('等待确认 Lead 已开始本轮工作'),
  delivered: t('已送达 Lead，是否采纳由 Agent 决定'),
  failed: t('失败'),
  rejected: t('已拒绝'),
  unknown: t('结果尚未确认'),
};

export function LeadGuidance(props: Props) {
  const { run, context } = props;
  const solverRunId = run.observation?.solverRunId;
  if (!solverRunId || run.status !== 'running' || run.researchMode !== 'skill' || !context.trim()) return null;
  return <GuidanceDraft key={`${run.id}:${solverRunId}`} {...props} solverRunId={solverRunId} />;
}

function GuidanceDraft({ run, context, api, solverRunId, embedded, onClearNode }: Props & { solverRunId: string }) {
  const id = `lead-guidance-${embedded ? 'chat' : 'detail'}-${useId()}`;
  const drafts = useRef(new Map<string, Draft>());
  const [, redraw] = useState(0);
  const draft: Draft = drafts.current.get(context) ?? { open: false, text: '' };
  const update = (values: Partial<Draft>) => {
    drafts.current.set(context, Object.assign(draft, values));
    redraw(count => count + 1);
  };
  const node = t('路线节点：{0}', context.length > 400 ? `${context.slice(0, 399)}…` : context);
  const limit = 2000 - node.length - 1;
  const base = `/api/runs/${encodeURIComponent(run.id)}`;
  const receipt = draft.receipt;
  const observed = receipt && run.observation?.guidance?.find(item => item.id === receipt.id);
  const latest =
    observed &&
    (['delivered', 'failed'].includes(observed.status) ||
      (observed.status === 'deferred' && receipt?.status !== 'delivered') ||
      (receipt?.status === 'unknown' && observed.status === 'queued'))
      ? observed
      : receipt;
  const pending = latest?.status === 'queued' || latest?.status === 'deferred';
  const accepted = pending || latest?.status === 'delivered';
  const uncertain = latest?.status === 'unknown';

  async function request(refresh: boolean) {
    if (draft.busy || (refresh && !receipt) || (!refresh && (accepted || !draft.text.trim()))) return;
    const identity = receipt && (refresh || uncertain) ? receipt.id : commandId();
    const read = async (path: string, init?: RequestInit) => {
      const { receipt: result } = await api<{ receipt: WebCommandResult }>(base + path, init);
      if (result.id !== identity || (result.guidance && result.guidance.id !== identity))
        throw new Error(t('指导回执身份不匹配'));
      const { status, reason } = result.guidance ?? result;
      return { id: identity, status: Object.hasOwn(labels, status) ? status : 'unknown', reason };
    };
    update({ busy: true, error: undefined });
    try {
      if (!refresh) {
        try {
          const result = await read('/lead-guidance', {
            method: 'POST',
            body: JSON.stringify({ id: identity, solverRunId, text: `${node}\n${draft.text.trim()}` }),
          });
          if (result.status !== 'unknown') {
            update({ receipt: result });
            return;
          }
        } catch (error) {
          const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
          if (!uncertain && typeof status === 'number' && status >= 400 && status < 500) {
            update({ receipt: undefined, error: t('{0}；指导未提交，草稿已保留', errorText(error)) });
            return;
          }
        }
      }
      const result = await read(`/commands/${identity}`);
      if (!accepted || result.status !== 'unknown') update({ receipt: result });
    } catch (error) {
      update({
        receipt: refresh ? receipt : { id: identity, status: 'unknown' },
        error: t('回执核对失败：{0}；原提交与草稿已保留', errorText(error)),
      });
    } finally {
      update({ busy: false });
    }
  }

  return (
    <div class="lead-guidance" data-lead-guidance>
      {!embedded && (
        <button
          type="button"
          class="button"
          aria-expanded={draft.open}
          aria-controls={id}
          onClick={() => update({ open: !draft.open })}
        >
          {t('指导 Agent')}
        </button>
      )}
      <div id={id} hidden={!embedded && !draft.open}>
        <p id={`${id}-node`} class="collab-help">
          <strong>{t('接收者')} · Lead</strong>
          {embedded && ` · ${t('下一轮接收')}`}
          {onClearNode && (
            <button type="button" class="text-button" onClick={onClearNode}>
              {t('改为指导整题')}
            </button>
          )}
          <span class="lead-guidance-context">{node}</span>
        </p>
        <textarea
          key={context}
          aria-label={t('指导内容')}
          aria-describedby={`${id}-node ${id}-count`}
          rows={3}
          value={draft.text}
          placeholder={t('建议下一步尝试什么？')}
          maxLength={limit}
          readOnly={accepted || uncertain || draft.busy}
          onInput={event => update({ text: event.currentTarget.value, error: undefined, receipt: undefined })}
        />
        <div class="collab-form-footer">
          <span id={`${id}-count`} class="collab-help">
            {draft.text.length} / {limit}
          </span>
          {(uncertain || pending) && (
            <button type="button" class="button" disabled={draft.busy} onClick={() => void request(true)}>
              {t('核对指导回执')}
            </button>
          )}
          {accepted ? (
            <button
              type="button"
              class="button"
              disabled={draft.busy}
              onClick={() => update({ text: '', receipt: undefined, error: undefined })}
            >
              {t('再写一条')}
            </button>
          ) : (
            <button
              type="button"
              class="button button-primary"
              disabled={draft.busy || !draft.text.trim() || draft.text.length > limit}
              onClick={() => void request(false)}
            >
              {uncertain ? t('重试原提交') : t('发送指导')}
            </button>
          )}
        </div>
        <div class="collab-help" role="status" aria-busy={draft.busy}>
          {latest &&
            t(
              '回执 {0} · {1}{2}',
              latest.id,
              labels[latest.status],
              latest.reason ? ` · ${localizeText(latest.reason)}` : '',
            )}
          {draft.error && <p>{draft.error}</p>}
        </div>
      </div>
    </div>
  );
}

import { render } from 'preact';
import { useState } from 'preact/hooks';
import { locale, t } from '../../i18n';
import type { ResearchProblemDraft } from '../researchProblemDraft';
import { ChatMessageContent } from './ChatMessageContent';

type Props = {
  loading?: boolean;
  candidate?: ResearchProblemDraft;
  error?: string;
  onInclude(): void;
  onAppend(): void;
  onDerive?(): Promise<void>;
  onDismiss(): void;
  onRetry(): void;
};
function ResearchProblemDraftView(props: Props) {
  const [deriving, setDeriving] = useState(false);
  const [deriveFailed, setDeriveFailed] = useState(false);
  const [copied, setCopied] = useState(false),
    [copyError, setCopyError] = useState(false);
  const { candidate } = props;
  const openProblem = candidate?.openProblem;
  return (
    <section
      class="chat-problem-draft"
      data-problem-draft-candidate
      data-open-problem={openProblem || undefined}
      aria-labelledby="problem-draft-heading"
      aria-busy={props.loading}
    >
      {openProblem ? (
        <h1 id="problem-draft-heading" translate={false}>
          {candidate.title}
        </h1>
      ) : (
        <h2 id="problem-draft-heading">{candidate?.focus ? t('围绕所选步骤研究') : t('从这道题开始研究')}</h2>
      )}
      {props.loading && <p role="status">{t('正在读取固定版本的原题…')}</p>}
      {props.error && (
        <div class="chat-error" role="alert">
          <p>{props.error}</p>
          <button type="button" class="text-button" onClick={props.onRetry}>
            {t('重试')}
          </button>
        </div>
      )}
      {candidate && (
        <>
          {!openProblem && <h3 translate={false}>{candidate.title}</h3>}
          {candidate.focus && (
            <div class="chat-problem-draft-focus" data-problem-draft-focus>
              <ChatMessageContent text={candidate.focus.text} />
            </div>
          )}
          <ChatMessageContent text={candidate.statement} />
          <p class="chat-problem-draft-help">
            {openProblem
              ? locale === 'zh'
                ? '独立草稿会保留首页输入。编辑后由你发送。'
                : 'A separate draft keeps your current input. Edit it before sending.'
              : t('默认单独保存这道题的研究草稿，首页问题会保留。已有同题草稿时会恢复你的修改；修改后再由你发送。')}
          </p>
          {candidate.source && !candidate.sourceIncluded && (
            <p class="chat-problem-draft-help">
              {t('完整 Lean 原题超过输入框容量，将加入题目说明、全部目标和固定来源。完整源码可在下方展开或复制。')}
            </p>
          )}
          <a href={candidate.sourceUrl} target="_blank" rel="noopener noreferrer">
            {openProblem ? 'HuggingMath ↗' : t('查看题目来源')}
          </a>
          {candidate.upstream && props.onDerive && (
            <details class="chat-problem-draft-source">
              <summary>{locale === 'zh' ? '派生到我的推导本' : 'Fork into my notebook'}</summary>
              <p>{candidate.upstream.credit}</p>
              <p class="chat-problem-draft-digest" translate={false}>
                SHA-256: {candidate.upstream.version}
              </p>
              <button
                type="button"
                class="text-button"
                disabled={deriving}
                onClick={async () => {
                  if (deriving) return;
                  setDeriving(true);
                  setDeriveFailed(false);
                  try {
                    await props.onDerive?.();
                  } catch {
                    setDeriveFailed(true);
                  } finally {
                    setDeriving(false);
                  }
                }}
              >
                {locale === 'zh' ? '保留署名，创建本机副本' : 'Create local copy with attribution'}
              </button>
              {deriveFailed && (
                <p role="alert">
                  {locale === 'zh'
                    ? '无法确认上游版本或保存本机副本，请重新载入并检查存储空间。'
                    : 'Could not verify or save the source. Reload and check browser storage.'}
                </p>
              )}
            </details>
          )}
          {candidate.source && (
            <details class="chat-problem-draft-source">
              <summary>{t('完整 Lean 原题与版本')}</summary>
              <p class="chat-problem-draft-digest" translate={false}>
                SHA-256: {candidate.sourceDigest}
              </p>
              <button
                type="button"
                class="text-button"
                data-problem-draft-copy
                onClick={() => {
                  setCopyError(false);
                  void (navigator.clipboard?.writeText(candidate.source) ?? Promise.reject()).then(
                    () => setCopied(true),
                    () => setCopyError(true),
                  );
                }}
              >
                {copied ? t('代码已复制') : t('复制代码')}
              </button>
              {copyError && <p role="status">{t('复制失败，请选择代码复制。')}</p>}
              <pre data-problem-draft-source tabIndex={0} translate={false}>
                <code>{candidate.source}</code>
              </pre>
            </details>
          )}
        </>
      )}
      <div class="chat-task-actions">
        {candidate && (
          <>
            <button type="button" class="button button-primary" data-problem-draft-include onClick={props.onInclude}>
              {t('新建独立研究草稿')}
            </button>
            <button type="button" class="text-button" data-problem-draft-append onClick={props.onAppend}>
              {t('追加到首页草稿')}
            </button>
          </>
        )}
        <button type="button" class="text-button" data-problem-draft-dismiss onClick={props.onDismiss}>
          {t('暂不加入')}
        </button>
      </div>
    </section>
  );
}
export function renderResearchProblemDraft(root: HTMLElement, props?: Props) {
  render(props ? <ResearchProblemDraftView {...props} /> : null, root);
}

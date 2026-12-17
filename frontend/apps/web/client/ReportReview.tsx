import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { ReportEdition, ResearchReport } from '../communityTypes';
import { loginHref } from '../shared';
import { editionLink, notesLink, type ReportPick, type ReportTarget } from './proofReviews';
import { Rich } from './richText';

export type ReportCollaboration = {
  reports: ResearchReport[];
  viewerId?: string;
  signed: boolean;
  busy: boolean;
  identity: ComponentChildren;
  write: (input: Record<string, unknown>, publishing?: boolean) => Promise<unknown>;
};

type Props = {
  collaboration: ReportCollaboration;
  publication?: ResearchReport;
  edition?: ReportEdition;
  language: 'zh' | 'en';
  base: string;
  picks: ReportPick[];
  editing: boolean;
  complete: boolean;
  number: (id: string) => string;
};

export function ReportReview({
  collaboration,
  publication,
  edition,
  language,
  base,
  picks,
  editing,
  complete,
  number,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { signed, viewerId, busy, identity, write } = collaboration;
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('objection');
  const signIn = (
    <a href={loginHref(`/community.html?lang=${language}${location.hash}`)}>
      {tx('登录后参与', 'Sign in to participate')}
    </a>
  );
  const target: ReportTarget | undefined =
    publication && edition ? { reportId: publication.id, editionId: edition.id } : undefined;
  const latest = publication?.editions.at(-1);
  const current = edition === latest;
  const editor = !!viewerId && publication?.editor.id === viewerId;
  const openProposal = edition?.feedback.some(
    item => item.kind === 'revision' && !item.decision && item.author.id === viewerId,
  );
  const changed =
    !edition ||
    picks.length !== edition.picks.length ||
    picks.some((pick, index) => pick.sectionId !== edition.picks[index]?.sectionId);
  const submit = async () => {
    const input = !target
      ? { action: 'publishReport', title, body, picks }
      : editing
        ? { action: 'proposeReport', ...target, body, picks }
        : { action: 'reviewReport', ...target, body, kind };
    if (await write(input, true)) setBody('');
  };
  const form = signed ? (
    <form
      class="research-form proof-editor report-form"
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      {identity}
      {!target && (
        <label>
          {tx('报告标题', 'Report title')}
          <input required maxLength={120} value={title} onInput={event => setTitle(event.currentTarget.value)} />
        </label>
      )}
      {target && !editing && (
        <label>
          {tx('意见类型', 'Feedback type')}
          <select value={kind} onChange={event => setKind(event.currentTarget.value)}>
            <option value="objection">{tx('提出异议', 'Objection')}</option>
            <option value="suggestion">{tx('增补建议', 'Suggestion')}</option>
          </select>
        </label>
      )}
      <label>
        {!target
          ? tx('编者按', 'Editorial note')
          : editing
            ? tx('修订说明', 'Revision rationale')
            : tx('评阅意见', 'Review')}
        <textarea
          rows={3}
          required
          maxLength={2000}
          value={body}
          onInput={event => setBody(event.currentTarget.value)}
          placeholder={tx(
            '说明涉及的假设、论证或参考文献，可用 $…$。',
            'Identify assumptions, arguments or references. Use $…$ for math.',
          )}
        />
      </label>
      {body.trim() && (
        <div class="research-prose">
          <Rich text={body} />
        </div>
      )}
      <button
        class="primary"
        disabled={busy || !body.trim() || (!target && !title.trim()) || (editing && (!complete || !changed))}
      >
        {!target
          ? tx('公开发布报告', 'Publish report')
          : editing
            ? tx('提交修订提议', 'Submit revision')
            : tx('发表评阅', 'Post review')}
      </button>
    </form>
  ) : (
    signIn
  );
  if (!publication || !edition || !target)
    return complete ? (
      <details class="report-publish">
        <summary>{tx('发布报告，邀请同行评阅', 'Publish for peer review')}</summary>
        {form}
      </details>
    ) : null;
  const link = (item: ReportEdition) => editionLink(base, { ...target, editionId: item.id });
  const version = publication.editions.indexOf(edition) + 1;
  const previous = publication.editions[version - 2];
  const sequence = (items: ReportPick[]) => items.map(item => number(item.sectionId)).join(' → ');
  const changes = (before: ReportPick[], after: ReportPick[]) => (
    <div class="report-diff">
      <p>
        {tx('原顺序', 'Before')}　{sequence(before)}
      </p>
      <p>
        {tx('修订后', 'After')}　
        {after.map((pick, index) => (
          <span key={pick.sectionId}>
            {index > 0 && ' → '}
            <a href={notesLink(base, pick.rootId, pick.sectionId)}>{number(pick.sectionId)}</a>
          </span>
        ))}
      </p>
    </div>
  );
  if (editing)
    return (
      <div class="report-proposal">
        <a href={link(edition)}>
          ← {tx('返回报告', 'Return to report')} v{version}
        </a>
        {!current && latest ? (
          <p>
            <a href={link(latest)}>{tx('报告已有新版，请在新版上修订。', 'Open the latest edition to revise.')}</a>
          </p>
        ) : editor ? (
          <p>{tx('编者不能评阅自己的报告。', 'Editors cannot review their own report.')}</p>
        ) : openProposal ? (
          <p>{tx('你的修订正在等待处理。', 'Your proposal is pending.')}</p>
        ) : (
          <>
            {changed ? (
              changes(edition.picks, picks)
            ) : (
              <p>{tx('请先调整篇目或顺序。', 'Change the selection or order first.')}</p>
            )}
            {form}
          </>
        )}
      </div>
    );
  return (
    <section class="report-review">
      <div class="ms-line">
        <strong>
          {tx('编者', 'Editor')} · <bdi>{publication.editor.name}</bdi>
        </strong>
        <nav class="ms-tools" aria-label={tx('版本历史', 'Version history')}>
          {publication.editions.map((item, index) => (
            <a key={item.id} href={link(item)} aria-current={item === edition ? 'page' : undefined}>
              v{index + 1}
            </a>
          ))}
        </nav>
      </div>
      <div class="ms-credit">
        {previous ? tx('修订提议', 'Revision by') : tx('编者按', 'Editorial note')} · <bdi>{edition.author.name}</bdi> ·{' '}
        {edition.createdAt.slice(0, 10)}
      </div>
      <div class="research-prose">
        <Rich text={edition.body} />
      </div>
      {previous && (
        <details>
          <summary>{tx('对照上一版', 'Compare with previous edition')}</summary>
          {changes(previous.picks, edition.picks)}
        </details>
      )}
      {!current && latest && (
        <p class="ms-warning">
          {tx('这里保留旧版及当时的评阅。', 'Earlier edition with its reviews.')}{' '}
          <a href={link(latest)}>{tx('查看新版', 'Read latest')} →</a>
        </p>
      )}
      <details
        class="report-feedback"
        open={current && editor && edition.feedback.some(item => item.picks && !item.decision)}
      >
        <summary>
          {tx('本版同行评阅', 'Peer review')} · {edition.feedback.length}
        </summary>
        {edition.feedback.map(item => {
          const ref = { ...target, feedbackId: item.id };
          const decide = (decision: 'accepted' | 'declined') =>
            void write({ action: 'decideReport', ...ref, decision });
          const status =
            item.decision === 'accepted'
              ? tx('已采纳', 'Accepted')
              : item.decision === 'declined'
                ? tx('未采纳', 'Declined')
                : current
                  ? tx('待编者处理', 'Pending')
                  : tx('已归档', 'Archived');
          return (
            <article class="ms-note" key={item.id}>
              <div class="ms-credit">
                <strong>
                  {item.picks
                    ? tx('修订提议', 'Revision')
                    : item.kind === 'objection'
                      ? tx('异议', 'Objection')
                      : tx('增补建议', 'Suggestion')}
                </strong>
                <bdi>{item.author.name}</bdi> · {item.createdAt.slice(0, 10)} {item.picks && status}
              </div>
              <div class="research-prose">
                <Rich text={item.body} />
              </div>
              {item.picks && changes(edition.picks, item.picks)}
              {!item.decision && (
                <div class="ms-tools">
                  {item.picks && current && editor && (
                    <>
                      <button disabled={busy} onClick={() => decide('accepted')}>
                        {tx('采纳并生成新版', 'Accept and publish revision')}
                      </button>
                      <button disabled={busy} onClick={() => decide('declined')}>
                        {tx('不采纳', 'Decline')}
                      </button>
                    </>
                  )}
                  {item.author.id === viewerId && (
                    <button disabled={busy} onClick={() => void write({ action: 'withdrawReportFeedback', ...ref })}>
                      {tx('撤回', 'Withdraw')}
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
        {current && !editor && form}
        {!edition.feedback.length && (editor || !current) && (
          <p>{tx('本版暂无评阅。', 'No reviews for this edition.')}</p>
        )}
      </details>
      {current && signed && !editor && !openProposal && (
        <a class="report-propose" href={editionLink(base, target, picks)}>
          {tx('提议调整篇目', 'Propose a revision')} →
        </a>
      )}
    </section>
  );
}

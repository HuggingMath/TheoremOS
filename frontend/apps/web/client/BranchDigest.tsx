import { useState } from 'preact/hooks';
import { branchProgress, type Branch } from './branchProgress';
import type { HistoryEntry } from './proofHistory';
import { exchangeLabel, reviewLabel, reviewLink, timelineLink, treeLink } from './proofReviews';
import type { useProofTracking } from './proofTracking';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  base: string;
  numbers: Map<string, number>;
  branch: Branch;
  root: string;
  tracking: ReturnType<typeof useProofTracking>;
};

function readReply(id: string) {
  const reply = document.getElementById('branch-reply-' + id);
  const group = reply?.closest('details');
  if (group) group.open = true;
  reply?.focus({ preventScroll: true });
  reply?.scrollIntoView({ block: 'center' });
}

export function BranchProgress({ language, base, numbers, branch, root, tracking }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [limit, setLimit] = useState(3);
  const { history, counts, unread, busy } = tracking;
  if (!history) return null;
  const { updates, pending, objections, next } = branchProgress(branch, history.events, unread);
  const following = counts.has(root);
  const fresh = pending.length > 0;
  const entries = fresh ? pending : updates;
  const shown = entries.slice(0, limit);
  const kind = (event: HistoryEntry) => {
    if (event.type === 'gapResolution') return tx('提出者确认回应', 'Reply confirmed by questioner');
    if ('outcome' in event.record) return exchangeLabel(event.record.outcome, language);
    if (event.review)
      return event.review.verdict === 'sound'
        ? tx('支持意见', 'Supporting review')
        : reviewLabel(event.review, language);
    if (event.step.originalId) return tx('修订', 'Revision');
    if (event.step.reviewBranch) return tx('发起研究分支', 'Research branch');
    if (event.step.subproblem) return tx('引出子问题', 'Follow-up question');
    return {
      step: tx('论证', 'Argument'),
      lemma: tx('候选引理', 'Proposed lemma'),
      reference: tx('文献', 'Reference'),
      counterexample: tx('候选反例', 'Proposed counterexample'),
      gap: tx('论证缺口', 'Proof gap'),
      approach: tx('研究路线', 'Approach'),
    }[event.step.kind];
  };
  const renderEvent = (event: HistoryEntry) => {
    const { step, review, record } = event;
    const id = 'replyId' in record ? record.replyId : step.id;
    const label = (
      <>
        {kind(event)} · #{numbers.get(id)} · <bdi>{record.author.name}</bdi>
      </>
    );
    const href = review
      ? reviewLink(base, 'all', step.id, review.author.id)
      : (step.subproblem || step.reviewBranch) && event.type === 'contribution'
        ? treeLink(base, 'all', step.id)
        : undefined;
    return (
      <div key={event.key} class="digest-row">
        <time dateTime={record.createdAt}>{record.createdAt.slice(0, 10)}</time>
        {href ? (
          <a href={href}>{label} ↗</a>
        ) : (
          <button type="button" onClick={() => readReply(id)}>
            {label} ↓
          </button>
        )}
      </div>
    );
  };
  return (
    <section class="branch-digest" aria-label={tx('分支进展', 'Branch progress')}>
      <header>
        <strong>{tx('分支进展', 'Branch progress')}</strong>
        {following ? (
          <a href={timelineLink(base, { category: 'all', oldest: false }, root)}>
            {tx('路线时间线', 'Approach timeline')} →
          </a>
        ) : (
          <button type="button" disabled={busy} onClick={() => void tracking.follow(root, true)}>
            {tx('关注整条路线', 'Follow this approach')}
          </button>
        )}
      </header>
      {tracking.temporary && !tracking.account && (
        <p>{tx('阅读记录仅在本页保留。', 'Reading progress lasts only for this session.')}</p>
      )}
      {objections.length > 0 && (
        <div class="digest-objections">
          <strong>{tx(`未解决的异议 · ${objections.length}`, `Open objections · ${objections.length}`)}</strong>
          {objections.map(({ step, review, text }) => (
            <details key={step.id + review.author.id}>
              <summary>
                #{numbers.get(step.id)} · <bdi>{review.author.name}</bdi> · {reviewLabel(review, language)}
              </summary>
              <div class="research-prose">
                <Rich text={text} />
              </div>
              <a href={reviewLink(base, 'all', step.id, review.author.id)}>
                {tx('查看评议往来', 'Read review exchange')} →
              </a>
            </details>
          ))}
        </div>
      )}
      {next && (
        <div class="digest-next">
          <strong>{tx('可继续核对', 'Next to check')}</strong>{' '}
          <a href={next.gap ? treeLink(base, 'all', next.id) : reviewLink(base, 'all', next.step.id)}>
            #{numbers.get(next.step.id)} · <Rich inline text={next.condition ?? next.title} /> →
          </a>
        </div>
      )}
      <div class="digest-status" role="status">
        {fresh
          ? tx(`本分支有 ${pending.length} 条未读`, `Unread in this branch: ${pending.length}`)
          : following
            ? tx('本分支暂无未读更新', 'No unread updates in this branch')
            : tx('关注后可追踪新回应与评议。', 'Follow to track new replies and reviews.')}
      </div>
      {shown.map(renderEvent)}
      <footer>
        {entries.length > limit && (
          <button type="button" onClick={() => setLimit(limit + 5)}>
            {tx('展开更多', 'Show more')}
          </button>
        )}
        {fresh && (
          <button type="button" disabled={busy} onClick={() => tracking.markRead(shown)}>
            {tx(`将以上 ${shown.length} 条标为已读`, `Mark displayed updates as read (${shown.length})`)}
          </button>
        )}
      </footer>
    </section>
  );
}

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { historyGroups } from './proofHistory';
import {
  atlasLink,
  comparisonLink,
  exchangeLabel,
  manuscriptLink,
  reviewLink,
  timelineFilters,
  timelineLink,
  type TimelineView,
} from './proofReviews';
import type { useProofTracking } from './proofTracking';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  base: string;
  view: TimelineView;
  id?: string;
  tracking: ReturnType<typeof useProofTracking>;
  numbers: Map<string, number>;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
  draft?: string;
};

const pageSize = 15;

export function ProofTimeline({ language, base, view, id, tracking, numbers, source, draft }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [limit, setLimit] = useState(pageSize);
  const { history, counts, unread, temporary, follow, markRead } = tracking;
  if (!history) return null;
  const { routes, selected } = history;
  const following = !!selected && counts.has(selected.id);
  const total = selected ? (counts.get(selected.id) ?? 0) : unread.size;
  const groups = view.unread ? historyGroups(history.groups.all.filter(event => unread.has(event))) : history.groups;
  const entries = groups[view.category];
  const visible = entries.slice(0, limit);
  const pending = visible.filter(event => unread.has(event));
  const date = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'short', day: 'numeric' });
  const clock = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hour12: false });
  const labels = {
    all: view.unread ? tx('全部未读', 'All unread') : tx('全部记录', 'All entries'),
    discussion: tx('缺口、评议与批注', 'Discussion'),
    checks: tx('协作复核', 'Checks'),
    revisions: tx('作者修订', 'Revisions'),
  };
  const kinds = {
    approach: tx('发起路线', 'New approach'),
    lemma: tx('候选引理', 'Proposed lemma'),
    step: tx('接续推导', 'Argument'),
    gap: tx('指出缺口', 'Gap raised'),
    reference: tx('补充文献', 'Reference'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
  };
  const verdicts = {
    resolved: exchangeLabel('resolved', language),
    missing: tx('质疑条件', 'Assumption questioned'),
    counterexample: tx('提出反例', 'Counterexample raised'),
    sound: tx('支持该步', 'Supporting review'),
  };
  const routeName = (root: ProofStep) => tx(`路线 #${numbers.get(root.id)}`, `Approach #${numbers.get(root.id)}`);
  const option = ({ root, title }: (typeof routes)[number]) => {
    const count = counts.get(root.id);
    return (
      <option key={root.id} value={root.id}>
        {routeName(root)}
        {count ? tx(` · ${count} 条未读`, ` · ${count} unread`) : ''}
        {title ? ` · ${title}` : ''}
      </option>
    );
  };
  return (
    <div class="proof-history">
      <header class="review-banner history-banner">
        <div>
          <h2>{tx('研究进展时间线', 'Research timeline')}</h2>
          <p>
            {tx(
              '评议显示最新文本，作者回应与复核意见逐条保留。',
              'Reviews show the latest text. Responses and follow-up decisions appear separately.',
            )}
          </p>
          <a class="atlas-priority-link" href="#research-inbox">
            {tx('我的研究动态', 'My research updates')} →
          </a>
        </div>
        <nav aria-label={tx('按进展类型筛选', 'Filter by activity')}>
          {timelineFilters.map(category => (
            <a
              key={category}
              href={timelineLink(base, { ...view, category }, id)}
              aria-current={category === view.category ? 'page' : undefined}
            >
              <strong>{groups[category].length}</strong>
              {labels[category]}
            </a>
          ))}
        </nav>
      </header>
      {draft && <a href={draft}>{tx('继续编辑之前的草稿', 'Resume your earlier draft')}</a>}
      <div class="history-controls">
        <select
          aria-label={tx('按证明路线筛选', 'Filter by approach')}
          value={selected?.id ?? id ?? ''}
          onChange={event => {
            const root = event.currentTarget.value;
            const unread = view.unread && (!root || counts.has(root));
            location.hash = timelineLink(base, { ...view, unread }, root || undefined);
          }}
        >
          <option value="">{tx('全部证明路线', 'All approaches')}</option>
          {id && !selected && <option value={id}>{tx('路线不可用', 'Unavailable approach')}</option>}
          {counts.size ? (
            <>
              <optgroup label={tx('已关注', 'Following')}>
                {routes.filter(route => counts.has(route.root.id)).map(option)}
              </optgroup>
              {routes.length > counts.size && (
                <optgroup label={tx('其他路线', 'Other approaches')}>
                  {routes.filter(route => !counts.has(route.root.id)).map(option)}
                </optgroup>
              )}
            </>
          ) : (
            routes.map(option)
          )}
        </select>
        {selected && (
          <button
            class="history-follow"
            aria-pressed={following}
            disabled={tracking.busy}
            onClick={async () => {
              const current = location.hash;
              const saved = await follow(selected.id, !following);
              if (saved && view.unread && current === location.hash) {
                location.hash = timelineLink(base, { ...view, unread: false }, id);
              }
            }}
          >
            {following ? tx('取消关注', 'Unfollow') : tx('＋ 关注这条路线', '+ Follow approach')}
          </button>
        )}
        <a href={timelineLink(base, { ...view, oldest: !view.oldest }, id)}>
          {view.oldest ? tx('↓ 最新在前', '↓ Newest first') : tx('↑ 从最早读起', '↑ Oldest first')}
        </a>
      </div>
      {!!routes.length && (!id || selected) && (
        <div class="history-tracking">
          <span role="status">
            {selected
              ? following
                ? tx(`已关注 · ${total} 条未读`, `Following · ${total} unread`)
                : tx('关注后，从此刻开始记录新进展。', 'Follow to track future updates.')
              : counts.size
                ? tx(`已关注 ${counts.size} 条路线 · ${total} 条未读`, `Following ${counts.size} · ${total} unread`)
                : tx('选择一条路线，关注后续进展。', 'Choose an approach to follow its progress.')}
            <small>
              {tracking.account
                ? tracking.busy
                  ? tx('正在同步…', 'Syncing…')
                  : tx('已同步至账号', 'Synced to account')
                : temporary
                  ? tx('仅本次有效', 'Temporary only')
                  : tx('仅在此浏览器保存', 'Saved in this browser')}
            </small>
          </span>
          {tracking.importCount > 0 && (
            <button class="community-link" disabled={tracking.busy} onClick={() => void tracking.importLocal()}>
              {tx(`导入本机关注的 ${tracking.importCount} 条路线`, `Import local follows (${tracking.importCount})`)}
            </button>
          )}
          {(view.unread || (selected ? following : counts.size > 0)) && (
            <a class="history-filter" href={timelineLink(base, { ...view, unread: !view.unread }, id)}>
              {view.unread ? tx('显示已读', 'Include read') : tx('只看未读', 'Unread only')}
            </a>
          )}
          {!!pending.length && (
            <button class="community-link history-mark" disabled={tracking.busy} onClick={() => markRead(pending)}>
              {tx(`将当前 ${pending.length} 条标为已读`, `Mark ${pending.length} shown as read`)}
            </button>
          )}
        </div>
      )}
      {!entries.length && (
        <p class="review-empty" role="status">
          {id && !selected
            ? tx('该路线已撤回或不存在。', 'This approach is no longer available.')
            : view.unread
              ? tx('当前筛选下没有未读进展。', 'No unread updates for this selection.')
              : tx('此范围内暂无公开记录。', 'No public entries for this selection.')}{' '}
          {id || view.category !== 'all' || view.unread ? (
            <a href={timelineLink(base)}>{tx('查看全部记录', 'Show all entries')}</a>
          ) : (
            <a href={base}>{tx('返回问题', 'Back to problem')}</a>
          )}
        </p>
      )}
      <ol class="history-stream">
        {visible.map((event, index) => {
          const { step, record, key, type, previous, root } = event;
          const time = new Date(record.createdAt);
          const day = date.format(time);
          const newDay = !index || day !== date.format(new Date(entries[index - 1]!.record.createdAt));
          const revision = type === 'contribution' && !!step.originalId;
          const entryLabel =
            'verdict' in record
              ? record.rechecked && record.verdict !== 'resolved'
                ? exchangeLabel('upheld', language)
                : verdicts[record.verdict]
              : type === 'request'
                ? tx('发起复核', 'Check requested')
                : revision
                  ? tx('修订推导', 'Revision')
                  : step.checkId
                    ? tx('独立论证', 'Independent argument')
                    : kinds[step.kind];
          const annotationLabel =
            'decision' in record
              ? record.decision === 'resolved'
                ? tx('批注复核 · 已解决', 'Annotation reassessed · Resolved')
                : tx('批注复核 · 仍有异议', 'Annotation reassessed · Still open')
              : 'annotationId' in record
                ? tx('作者回应批注', 'Author replied to an annotation')
                : tx('同行批注', 'Annotation');
          const label =
            'replyId' in record
              ? tx(
                  `缺口提出者确认了回应 #${numbers.get(record.replyId)}`,
                  `Questioner confirmed reply #${numbers.get(record.replyId)}`,
                )
              : type === 'annotation'
                ? annotationLabel
                : 'outcome' in record
                  ? exchangeLabel(record.outcome, language)
                  : entryLabel;
          const destination =
            type === 'annotation'
              ? 'decision' in record
                ? comparisonLink(base, root.id, step.id, record.annotationId)
                : manuscriptLink(base, root.id, step.id, 'annotationId' in record ? record.annotationId : key)
              : type === 'request'
                ? atlasLink(base, 'bottlenecks', step.id)
                : type === 'review' || revision
                  ? reviewLink(base, 'all', step.id, event.review?.author.id)
                  : `${base}@${step.kind === 'gap' ? 'gap-' : ''}${step.id}`;
          return (
            <li key={key} data-entry={type} data-day={newDay || undefined}>
              <time dateTime={record.createdAt} title={time.toLocaleString(language)}>
                {newDay && <strong>{day}</strong>} {clock.format(time)}
              </time>
              <article>
                <header>
                  <strong>{label}</strong>
                  {unread.has(event) && <span class="history-new">{tx('未读', 'Unread')}</span>}
                  <bdi>{record.author.name}</bdi>
                  {!selected && <a href={timelineLink(base, view, root.id)}>{routeName(root)}</a>}
                </header>
                {type === 'contribution' && step.title && <h3>{step.title}</h3>}
                <div class="research-prose">
                  <Rich text={revision && step.changeSummary ? step.changeSummary : record.body} />
                </div>
                {revision && step.changeSummary && (
                  <details>
                    <summary>{tx('展开新版推导', 'Read revised argument')}</summary>
                    <div class="research-prose">
                      <Rich text={step.body} />
                    </div>
                  </details>
                )}
                {revision && step.adopts && (
                  <a href={comparisonLink(base, root.id, step.id)}>
                    {tx(
                      `采纳了 ${step.adopts.annotationIds.length} 条批注`,
                      `Annotations adopted: ${step.adopts.annotationIds.length}`,
                    )}{' '}
                    →
                  </a>
                )}
                {revision && step.respondsTo && (
                  <a href={destination}>
                    {tx(
                      `回应了 ${step.respondsTo.objections.length} 条质疑`,
                      `Objections addressed: ${step.respondsTo.objections.length}`,
                    )}{' '}
                    →
                  </a>
                )}
                {'reference' in record && source(record)}
                <footer>
                  {previous && (
                    <a href={comparisonLink(base, root.id, step.id)}>
                      {tx('对比前版', 'Compare with')} #{numbers.get(previous.id)}
                    </a>
                  )}
                  {!revision && type === 'contribution' && step.parentId && (
                    <a href={`${base}@${step.parentId}`}>
                      {tx('回应', 'Reply to')} #{numbers.get(step.parentId)}
                    </a>
                  )}
                  <a href={destination}>
                    {type === 'review'
                      ? tx('查看评议', 'Read reviews')
                      : type === 'request'
                        ? tx('参与复核', 'View request')
                        : tx('查看原文', 'Read entry')}{' '}
                    #{numbers.get(step.id)} →
                  </a>
                  {step.supersededBy && (
                    <a href={reviewLink(base, 'all', step.supersededBy)}>
                      {tx('最新版', 'Latest')} #{numbers.get(step.supersededBy)}
                    </a>
                  )}
                </footer>
              </article>
            </li>
          );
        })}
      </ol>
      {entries.length > limit && (
        <button class="community-link history-more" onClick={() => setLimit(limit + pageSize)}>
          {tx(`继续阅读 · 还剩 ${entries.length - limit} 条`, `Read more · ${entries.length - limit} left`)}
        </button>
      )}
    </div>
  );
}

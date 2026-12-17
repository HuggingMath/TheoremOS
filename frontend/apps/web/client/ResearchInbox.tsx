import { useEffect, useState } from 'preact/hooks';
import type { ProofInboxRoute, ProofUpdate } from '../communityTypes';
import { inboxGroups, loadInbox, type InboxFilter } from './inboxModel';
import { openProblems } from './openProblems';
import { atlasLink, comparisonLink, exchangeLabel, manuscriptLink, reviewLink, timelineLink } from './proofReviews';
import { trackingKey } from './proofTracking';
import type { ProofCall } from './PublicProofRoom';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  filter: InboxFilter;
  account: boolean;
  signed: boolean;
  owner?: string;
  call: ProofCall;
};

const titles = new Map(openProblems.map(problem => [problem.id, problem.title]));
const known = new Set(titles.keys());

function destination(base: string, rootId: string, update: ProofUpdate) {
  const { kind, stepId } = update;
  if (kind === 'gapResolution' || kind === 'gapFollowUp') return `${base}@gap-${stepId}`;
  if (kind === 'annotationResolved' || kind === 'annotationUpheld' || (kind === 'revision' && update.annotationId))
    return comparisonLink(base, rootId, stepId, update.annotationId);
  if (update.annotationId || kind === 'annotation') return manuscriptLink(base, rootId, stepId, update.annotationId);
  if (kind === 'request') return atlasLink(base, 'bottlenecks', stepId);
  if (update.reviewerId || kind === 'revision' || kind === 'missing' || kind === 'challenge' || kind === 'sound')
    return reviewLink(base, 'all', stepId, update.reviewerId);
  return `${base}@${kind === 'gap' ? 'gap-' : ''}${stepId}`;
}

export function ResearchInbox({ language, filter, account, signed, owner, call }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const prefix = trackingKey('', signed, owner);
  const [routes, setRoutes] = useState<ProofInboxRoute[]>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let generation = 0;
    const load = async () => {
      const request = ++generation;
      try {
        const result = await loadInbox(call, known, account, prefix);
        if (request !== generation) return;
        setRoutes(result.routes);
        setFailed(result.failed);
      } catch {
        if (request === generation) setFailed(true);
      }
    };
    const refresh = () => {
      if (!document.hidden) void load();
    };
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(prefix)) refresh();
    };
    void load();
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    if (!account) window.addEventListener('storage', changed);
    return () => {
      generation++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('storage', changed);
    };
  }, [account, prefix, call, revision]);

  const groups = inboxGroups(routes ?? [], filter);
  const filters: [InboxFilter, string, number][] = [
    ['all', tx('关注路线', 'Following'), routes?.length ?? 0],
    ['unread', tx('未读进展', 'Unread'), routes?.reduce((sum, route) => sum + route.unread, 0) ?? 0],
    ['reviews', tx('待回应', 'To address'), routes?.reduce((sum, route) => sum + route.objections.length, 0) ?? 0],
  ];
  const labels = {
    approach: tx('发起路线', 'New approach'),
    step: tx('接续推导', 'Argument'),
    lemma: tx('候选引理', 'Proposed lemma'),
    gap: tx('指出缺口', 'Gap raised'),
    reference: tx('补充文献', 'Reference'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
    challenge: tx('提出反例', 'Counterexample raised'),
    missing: tx('质疑条件', 'Assumption questioned'),
    sound: tx('支持该步', 'Supporting review'),
    revision: tx('修订推导', 'Revision'),
    request: tx('发起复核', 'Check requested'),
    annotation: tx('同行批注', 'Annotation'),
    annotationResponse: tx('作者回应批注', 'Author replied to an annotation'),
    annotationResolved: tx('批注复核 · 已解决', 'Annotation reassessed · Resolved'),
    annotationUpheld: tx('批注复核 · 仍有异议', 'Annotation reassessed · Still open'),
    gapResolution: tx('缺口提出者已确认回应', 'Questioner confirmed a reply'),
    gapFollowUp: tx('核对缺口回应', 'Review gap replies'),
    response: exchangeLabel('response', language),
    upheld: exchangeLabel('upheld', language),
    resolved: exchangeLabel('resolved', language),
  };
  const time = new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <section class="research-inbox">
      <div class="lesson-bar">
        <a href="#research">
          <Icon name="arrow-left" /> {tx('开放问题', 'Open problems')}
        </a>
        <span>{account ? tx('账号同步', 'Synced to account') : tx('仅在此浏览器保存', 'Saved in this browser')}</span>
      </div>
      <header class="review-banner">
        <div>
          <h1>{tx('我的研究动态', 'My research updates')}</h1>
          <p>
            {filter === 'reviews'
              ? tx(
                  '在你关注的路线中，哪些质疑等你回应，哪些作者答复等你复核。标为已读后仍保留。',
                  'Objections awaiting your response and replies awaiting your review on followed approaches.',
                )
              : filter === 'unread'
                ? tx(
                    '每条路线展示最近一条未读进展。打开时间线可逐条阅读。',
                    'The latest unread entry per approach. Open its timeline to read the rest.',
                  )
                : tx(
                    '按问题汇总你关注的证明路线，最近有进展的排在前面。',
                    'Followed approaches, grouped by problem and ordered by latest activity.',
                  )}
          </p>
        </div>
        <nav aria-label={tx('筛选研究动态', 'Filter research updates')}>
          {filters.map(([id, label, count]) => (
            <a
              key={id}
              href={id === 'all' ? '#research-inbox' : `#research-inbox-${id}`}
              aria-current={filter === id ? 'page' : undefined}
            >
              <strong>{routes ? count : '–'}</strong>
              {label}
            </a>
          ))}
        </nav>
      </header>
      {failed && (
        <p class="community-notice" role="alert">
          {tx('部分研究动态未能更新。', 'Some research updates could not be loaded.')}{' '}
          <button class="community-link" onClick={() => setRevision(revision + 1)}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      )}
      {!failed && !groups.length && (
        <div class="inbox-empty" role="status">
          {!routes ? (
            tx('正在读取研究动态…', 'Loading research updates…')
          ) : !routes.length ? (
            <>
              <h2>{tx('还没有关注的路线', 'No followed approaches yet')}</h2>
              <p>
                {tx(
                  '在问题的时间线中选择一条证明路线，点击「关注路线」即可追踪后续进展。',
                  'Select an approach on a problem’s timeline and follow it to track new work.',
                )}
              </p>
              <a href="#research-open-goldbach@timeline">
                {tx('查看强哥德巴赫猜想时间线', 'Explore the Goldbach timeline')} →
              </a>
            </>
          ) : (
            <>
              <p>
                {filter === 'reviews'
                  ? tx('当前没有待回应的评议。', 'No outstanding challenges.')
                  : tx('已读完关注路线的进展。', 'You’re up to date.')}
              </p>
              <a href="#research-inbox">{tx('查看全部关注路线', 'See all followed approaches')} →</a>
            </>
          )}
        </div>
      )}
      {groups.map(([problemId, rows]) => {
        const base = `#research-open-${problemId}`;
        return (
          <section class="inbox-problem" key={problemId}>
            <h2>
              <a href={base}>
                {titles.get(problemId)![language]} <Icon name="arrow-right" />
              </a>
            </h2>
            <div>
              {rows.map(({ route, updates }) => {
                const timeline = timelineLink(base, undefined, route.rootId);
                const unread = timelineLink(base, { category: 'all', oldest: false, unread: true }, route.rootId);
                return (
                  <article key={route.rootId}>
                    <h3>
                      <a href={timeline}>
                        <span>
                          {tx('路线', 'Approach')} #{route.number}
                        </span>{' '}
                        {route.title || tx('查看时间线', 'Open timeline')}
                      </a>
                    </h3>
                    {updates.map(update => (
                      <div
                        class="inbox-update"
                        key={`${update.stepId}:${update.annotationId ?? update.reviewerId ?? update.author}`}
                      >
                        <div>
                          <bdi>{update.author}</bdi>
                          <a href={destination(base, route.rootId, update)}>
                            {update.kind === 'revision' && update.annotationId
                              ? tx('复核采纳的批注', 'Reassess adopted annotation')
                              : update.kind === 'revision' && update.reviewerId
                                ? tx('复核新版推导', 'Reassess revision')
                                : filter === 'reviews' && update.kind === 'response'
                                  ? tx('复核作者回应', 'Review reply')
                                  : labels[update.kind]}{' '}
                            · #{update.number}
                          </a>
                          <time dateTime={update.createdAt}>{time.format(new Date(update.createdAt))}</time>
                        </div>
                        {update.excerpt && (
                          <div class="research-prose">
                            <Rich text={update.excerpt} />
                          </div>
                        )}
                      </div>
                    ))}
                    <footer>
                      {route.unread > 0 && (
                        <a href={unread}>{tx(`${route.unread} 条未读`, `${route.unread} unread`)} →</a>
                      )}
                      {filter !== 'reviews' && route.objections.length > 0 && (
                        <a class="inbox-review" href="#research-inbox-reviews">
                          {tx(`${route.objections.length} 条待回应`, `${route.objections.length} to address`)}
                        </a>
                      )}
                      <a href={timeline}>{tx('完整时间线', 'Full timeline')}</a>
                    </footer>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </section>
  );
}

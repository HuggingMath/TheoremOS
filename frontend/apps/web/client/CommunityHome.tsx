import { useEffect, useRef, useState } from 'preact/hooks';
import type { PracticeActivity, PracticeHome, PracticeInbox, PracticeOverview } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
type Call = <Result>(path: string, body?: unknown) => Promise<Result>;
type Common = { language: Language; problems: PracticeOverview['problems'] };
const translate = (language: Language) => (zh: string, en: string) => (language === 'zh' ? zh : en);
const message = (failure: unknown) => localizeMessage((failure as Error).message);
const timestamp = (at: string, language: Language) => (
  <time dateTime={at}>
    {new Date(at).toLocaleString(language, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
  </time>
);

function Refresh({ language, reload, disabled }: { language: Language; reload: () => void; disabled?: boolean }) {
  const tx = translate(language);
  const label = tx('刷新', 'Refresh');
  return (
    <button class="community-link" aria-label={label} title={label} disabled={disabled} onClick={reload}>
      <Icon name="refresh-cw" />
    </button>
  );
}

export function CommunityHome({
  language,
  problems,
  call,
  refresh,
  contributors,
}: Common & { call: Call; refresh: () => void; contributors?: boolean }) {
  const tx = translate(language);
  const [home, setHome] = useState<PracticeHome>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<PracticeActivity['kind'] | 'all'>('all');
  const reload = () => {
    refresh();
    setRevision(value => value + 1);
  };
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const data = await call<PracticeHome>('/api/community/practice/home');
        if (disposed) return;
        setHome(data);
        setError('');
      } catch (failure) {
        if (!disposed) setError(message(failure));
      }
      if (!disposed) timer = setTimeout(load, 60_000);
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [call, revision]);
  const notice = error && (
    <p class="community-notice" role="alert">
      {error}{' '}
      <button class="community-link" onClick={reload}>
        {tx('重试', 'Retry')}
      </button>
    </p>
  );
  if (!home) return notice || <p role="status">{tx('正在读取社区动态…', 'Loading community activity…')}</p>;
  const indexed = new Map(problems.map(problem => [problem.id, problem]));
  const filters = [
    ['all', tx('全部', 'All')],
    ['problem', tx('投稿', 'Problems')],
    ['discussion', tx('讨论', 'Discussions')],
    ['solution', tx('题解', 'Solutions')],
  ] as const;
  const activity = home.activity
    .filter(item => indexed.has(item.taskId) && (filter === 'all' || item.kind === filter))
    .slice(0, 10);
  const featured = problems.filter(problem => !problem.contribution || problem.contribution.featured);
  const remaining = featured.filter(problem => !problem.solved);
  const hot = home.hot.filter(item => indexed.has(item.taskId));
  const recommendations = (remaining.length ? remaining : featured)
    .slice(0, 5)
    .map(problem => ({ taskId: problem.id, solvers: 0 }));
  const eventLabel = (item: PracticeActivity) => {
    if (item.kind === 'problem') return tx('发布了新题', 'published a problem');
    if (item.kind === 'solution')
      return item.reply ? tx('回复了题解', 'replied to a solution') : tx('写了题解', 'posted a solution');
    return item.reply ? tx('回复了讨论', 'replied to a discussion') : tx('发起了讨论', 'started a discussion');
  };
  return (
    <div class="practice-home">
      {notice}
      <div class="home-grid">
        <section class="home-feed">
          <div class="lesson-bar">
            <h2>{tx('近期动态', 'Recent activity')}</h2>
            <span>
              {tx('近 7 天', 'Last 7 days')} <Refresh language={language} reload={reload} />
            </span>
          </div>
          <div class="home-filters" role="group" aria-label={tx('动态类型', 'Activity type')}>
            {filters.map(([kind, label]) => (
              <button key={kind} aria-pressed={filter === kind} onClick={() => setFilter(kind)}>
                {label}
              </button>
            ))}
          </div>
          {!activity.length && (
            <div class="home-muted" role="status">
              {tx('近 7 天暂无相关动态。', 'No matching activity in the last seven days.')}{' '}
              {filter === 'all' ? (
                <a href="#practice-new">{tx('发布新题', 'Create a problem')}</a>
              ) : (
                <button class="community-link" onClick={() => setFilter('all')}>
                  {tx('全部动态', 'All activity')}
                </button>
              )}
            </div>
          )}
          {activity.map(item => {
            const problem = indexed.get(item.taskId)!;
            const href = item.kind === 'problem' ? `#problem-${item.taskId}` : `#problem-${item.taskId}-${item.postId}`;
            return (
              <a class="home-event" key={href} href={href}>
                <Icon
                  name={
                    item.kind === 'problem'
                      ? 'plus'
                      : item.reply
                        ? 'corner-down-left'
                        : item.kind === 'solution'
                          ? 'book-open'
                          : 'message-square'
                  }
                />
                <span>
                  <span class="home-byline">
                    <bdi>{item.author}</bdi> {eventLabel(item)} {timestamp(item.createdAt, language)}
                  </span>
                  <strong>
                    {problem.id} · {problem.title[language]}
                  </strong>
                </span>
              </a>
            );
          })}
        </section>
        <aside>
          <section class="home-contests">
            <div class="lesson-bar">
              <h3>{tx('近期周赛', 'Weekly contests')}</h3>
              <a href="#practice-contests">
                {tx('赛程', 'Schedule')}
                <Icon name="arrow-right" />
              </a>
            </div>
            {!home.contests.length && <p class="home-muted">{tx('暂无周赛安排。', 'No contests scheduled.')}</p>}
            {home.contests.map(contest => (
              <a key={contest.id} href={`#practice-contest-${contest.id}`}>
                <strong>{contest.title}</strong>
                <span class="home-byline">
                  <span class={contest.phase === 'live' ? 'lesson-success' : undefined}>
                    {contest.phase === 'live'
                      ? tx('进行中', 'Live')
                      : contest.phase === 'ended'
                        ? tx('已结束', 'Ended')
                        : tx('即将开始', 'Upcoming')}
                  </span>
                  {contest.rated ? tx('计分', 'Rated') : tx('不计分', 'Unrated')}
                  {timestamp(contest.startsAt, language)}
                </span>
              </a>
            ))}
          </section>
          <section class="home-problems">
            <div class="lesson-bar">
              <h3>{hot.length ? tx('热门题目', 'Popular problems') : tx('精选推荐', 'Featured picks')}</h3>
              {hot.length ? (
                <span>{tx('近 7 天首过人数', 'First solves · 7 days')}</span>
              ) : (
                <span>{tx('难度', 'Difficulty')}</span>
              )}
            </div>
            {(hot.length ? hot : recommendations).map(({ taskId, solvers }) => {
              const problem = indexed.get(taskId)!;
              return (
                <a key={taskId} href={`#problem-${taskId}`}>
                  <span>
                    {taskId} · {problem.title[language]}
                  </span>
                  <strong>{solvers || problem.difficulty}</strong>
                </a>
              );
            })}
          </section>
          <section class="home-authors">
            <div class="lesson-bar">
              <h3>{tx('活跃贡献者', 'Active contributors')}</h3>
              {contributors ? (
                <a href="#practice-contributors">
                  {tx('近 7 天贡献榜', '7-day rankings')}
                  <Icon name="arrow-right" />
                </a>
              ) : (
                <span>{tx('近 7 天参与题数', 'Problems · 7 days')}</span>
              )}
            </div>
            {!home.contributors.length && (
              <p class="home-muted">{tx('近 7 天暂无公开贡献。', 'No public contributions in the last seven days.')}</p>
            )}
            {home.contributors.map(item => (
              <div class="home-author" key={item.name}>
                <bdi>{item.name}</bdi>
                <strong>
                  {tx(`${item.problems} 题`, `${item.problems} ${item.problems === 1 ? 'problem' : 'problems'}`)}
                </strong>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function usePracticeInbox(call: Call, enabled: boolean, viewing: boolean) {
  const [data, setData] = useState<PracticeInbox>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const saving = useRef(false);
  const update = async (ids?: string[]) => {
    if (!enabled || saving.current) return;
    const current = ++request.current;
    if (ids) {
      saving.current = true;
      setBusy(true);
    }
    try {
      const result = await call<PracticeInbox>('/api/community/practice/notifications', ids ? { ids } : undefined);
      if (request.current !== current) return;
      setData(result);
      setError('');
    } catch (failure) {
      if (request.current === current) setError(message(failure));
    } finally {
      if (ids) {
        saving.current = false;
        setBusy(false);
      }
    }
  };
  useEffect(() => {
    if (!enabled) {
      request.current++;
      setData(undefined);
      setError('');
      return;
    }
    void update();
    const timer = setInterval(() => {
      if (!document.hidden) void update();
    }, 60_000);
    return () => clearInterval(timer);
  }, [enabled, viewing, call]);
  return { data, error, busy, update };
}

export function CommunityInbox({
  language,
  problems,
  signed,
  inbox,
}: Common & { signed: boolean; inbox: ReturnType<typeof usePracticeInbox> }) {
  const tx = translate(language);
  const { data, busy, error, update } = inbox;
  if (!signed)
    return (
      <p class="community-empty">
        <a class="button primary" href={loginHref(`/community.html?lang=${language}#practice-inbox`)}>
          {tx('登录查看通知', 'Sign in to view notifications')}
          <Icon name="arrow-right" />
        </a>
      </p>
    );
  const indexed = new Map(problems.map(problem => [problem.id, problem]));
  const mark = tx('标为已读', 'Mark as read');
  return (
    <section class="practice-inbox">
      <div class="lesson-bar">
        <h2>{tx('个人通知', 'Notifications')}</h2>
        <span>
          {data && <span role="status">{tx(`${data.unread} 条未读`, `${data.unread} unread`)}</span>}
          {!!data?.unread && (
            <button
              class="community-link"
              disabled={busy}
              onClick={() => void update(data.items.filter(item => !item.read).map(item => item.id))}
            >
              <Icon name="check-check" />
              {tx('全部已读', 'Mark all as read')}
            </button>
          )}
          <Refresh language={language} disabled={busy} reload={() => void update()} />
        </span>
      </div>
      {error && (
        <p role="alert" class="community-notice">
          {error}{' '}
          <button class="community-link" onClick={() => void update()}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      )}
      {!data && !error && <p role="status">{tx('正在读取通知…', 'Loading notifications…')}</p>}
      {data && !data.items.length && <p class="home-muted">{tx('暂无通知。', 'No notifications yet.')}</p>}
      {data?.items.map(item => {
        if (item.kind === 'group')
          return (
            <div key={item.id} class={`inbox-row${item.read ? '' : ' is-unread'}`}>
              <a
                class="home-event"
                href={item.research ? '#research' : '#practice-groups'}
                onClick={() => {
                  if (!item.read) void update([item.id]);
                }}
              >
                <Icon name="users" />
                <span>
                  <span class="home-byline">
                    <bdi>{item.author}</bdi>{' '}
                    {item.research
                      ? tx('邀请你加入研究组', 'invited you to a research group')
                      : tx('邀请你加入小组', 'invited you to a group')}{' '}
                    {timestamp(item.createdAt, language)}
                  </span>
                  <strong>{item.title}</strong>
                </span>
              </a>
              {!item.read && (
                <button class="community-link" disabled={busy} onClick={() => void update([item.id])}>
                  {tx('标为已读', 'Mark as read')}
                </button>
              )}
            </div>
          );
        if (item.kind === 'contest') {
          const action =
            item.action === 'invited'
              ? tx('邀请你参赛', 'invited you to a contest')
              : item.action === 'changed'
                ? tx('更新了赛程', 'updated the schedule')
                : tx('取消了比赛', 'cancelled the contest');
          return (
            <div key={item.id} class={`inbox-row${item.read ? '' : ' is-unread'}`}>
              <a
                class="home-event"
                href={`#practice-contest-${item.contestId}`}
                onClick={() => {
                  if (!item.read) void update([item.id]);
                }}
              >
                <Icon name="clock-3" />
                <span>
                  <span class="home-byline">
                    <bdi>{item.author}</bdi> {action} {timestamp(item.createdAt, language)}
                  </span>
                  <strong>{item.title}</strong>
                </span>
              </a>
              {!item.read && (
                <button class="community-link" disabled={busy} onClick={() => void update([item.id])}>
                  {tx('标为已读', 'Mark as read')}
                </button>
              )}
            </div>
          );
        }
        const problem = indexed.get(item.taskId);
        const solution = item.postKind === 'solution';
        const event =
          item.kind === 'reply'
            ? solution
              ? tx('回复了你的题解', 'replied to your solution')
              : tx('回复了你的讨论', 'replied to your discussion')
            : tx('赞了你的发言', 'liked your post');
        return (
          <div key={item.id} class={`inbox-row${item.read ? '' : ' is-unread'}`}>
            <a
              class="home-event"
              href={`#problem-${item.taskId}-${item.postId}`}
              onClick={() => {
                if (!item.read) void update([item.id]);
              }}
            >
              <Icon name={item.kind === 'reply' ? 'corner-down-left' : 'thumbs-up'} />
              <span>
                <span class="home-byline">
                  <bdi>{item.author || tx('匿名', 'Anonymous')}</bdi> {event} {timestamp(item.createdAt, language)}
                </span>
                <strong>
                  {item.taskId}
                  {problem && ` · ${problem.title[language]}`}
                </strong>
              </span>
            </a>
            {!item.read && (
              <button
                class="community-link"
                disabled={busy}
                title={mark}
                aria-label={mark}
                onClick={() => void update([item.id])}
              >
                <Icon name="check" />
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}

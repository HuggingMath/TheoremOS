import { useEffect, useState } from 'preact/hooks';
import type { CommunityFollowing as FollowingData, FollowingActivity, PracticeOverview } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { playerLink, RatingBoard, RatingDelta } from './CommunityRatings';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  signed: boolean;
  problems: PracticeOverview['problems'];
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
};

export function CommunityFollowing({ language, signed, problems, call }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [data, setData] = useState<FollowingData>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');
  const [saveError, setSaveError] = useState('');
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<'all' | FollowingActivity['kind']>('all');
  useEffect(() => {
    if (!signed || saving) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const result = await call<FollowingData>('/api/community/following');
        if (disposed) return;
        setData(result);
        setError('');
      } catch (failure) {
        if (disposed) return;
        setError(localizeMessage((failure as Error).message));
      }
      timer = setTimeout(load, 30000);
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [call, signed, revision, saving]);
  const unfollow = async (id: string) => {
    if (saving) return;
    setSaving(id);
    setSaveError('');
    try {
      await call(`/api/community/members/${id}/follow`, { following: false });
      setData(undefined);
    } catch (failure) {
      setSaveError(localizeMessage((failure as Error).message));
    } finally {
      setSaving('');
    }
  };
  if (!signed)
    return (
      <p class="community-empty">
        <a class="button primary" href={loginHref(`/community.html?lang=${language}#practice-following`)}>
          {tx('登录查看关注动态', 'Sign in to see your feed')}
        </a>
      </p>
    );
  const names = new Map(data?.members.map(member => [member.id, member.name]));
  const titles = new Map(problems.map(task => [task.id, task.title[language]]));
  const events = data?.activity.filter(item => filter === 'all' || item.kind === filter) ?? [];
  const labels = {
    all: tx('全部', 'All'),
    problem: tx('投稿', 'Problems'),
    solution: tx('题解', 'Solutions'),
    contest: tx('周赛', 'Contests'),
  };
  const date = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric', year: 'numeric' });
  return (
    <div class="following ratings lesson-standings">
      <div class="lesson-bar">
        <h2>{tx('关注动态', 'Following')}</h2>
        <span class="lesson-meta">{tx('关注名单仅自己可见', 'Only you can see who you follow')}</span>
      </div>
      {error && (
        <p role="alert" class="community-notice">
          {error}{' '}
          <button class="community-link" onClick={() => setRevision(value => value + 1)}>
            {tx('重新加载', 'Retry')}
          </button>
        </p>
      )}
      {!data && !error && <p role="status">{tx('正在读取动态…', 'Loading your feed…')}</p>}
      {data &&
        (!data.members.length ? (
          <div class="community-empty">
            <p>{tx('还没有关注任何成员。', 'You’re not following anyone yet.')}</p>
            <a class="button" href="#practice-ratings">
              {tx('查看等级分榜', 'Browse ratings')} <Icon name="arrow-right" />
            </a>{' '}
            <a class="button" href="#practice-shared">
              {tx('浏览社区投稿', 'Browse problems')}
            </a>
          </div>
        ) : (
          <div class="following-grid">
            <section>
              <div class="following-filters" role="group" aria-label={tx('动态类型', 'Activity type')}>
                {(['all', 'problem', 'solution', 'contest'] as const).map(kind => (
                  <button
                    type="button"
                    key={kind}
                    class="community-link"
                    aria-pressed={filter === kind}
                    onClick={() => setFilter(kind)}
                  >
                    {labels[kind]}
                  </button>
                ))}
              </div>
              {!events.length && <p class="community-empty">{tx('暂无相关动态。', 'No matching activity yet.')}</p>}
              {events.map(item => {
                const contest = item.kind === 'contest' ? item.contest : undefined;
                const link =
                  item.kind === 'contest'
                    ? `#practice-contest-${item.contest.id}`
                    : `#problem-${item.taskId}${item.kind === 'solution' ? `-${item.postId}` : ''}`;
                return (
                  <article class="following-event" key={`${item.authorId}:${link}`}>
                    <div>
                      <a href={playerLink(item.authorId)}>{names.get(item.authorId)}</a>
                      <span>
                        {contest
                          ? tx('参加了周赛', 'competed in')
                          : item.kind === 'solution'
                            ? tx('发布了题解', 'posted a solution')
                            : tx('发布了题目', 'published a problem')}
                      </span>
                      <time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString(language)}>
                        {date.format(new Date(item.createdAt))}
                      </time>
                    </div>
                    <a href={link}>
                      {item.kind === 'contest'
                        ? item.contest.title
                        : `${item.taskId} · ${titles.get(item.taskId) ?? labels[item.kind]}`}
                    </a>
                    {contest && (
                      <div>
                        <span>
                          #{contest.rank} / {contest.participants}
                        </span>
                        <span>
                          {tx('等级分', 'Rating')} <strong>{contest.after}</strong>{' '}
                          <RatingDelta value={contest.delta} />
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
            <aside>
              <div class="lesson-bar">
                <h3>{tx('好友榜', 'Friends’ ratings')}</h3>
                <a href="#practice-ratings">
                  {tx('总榜', 'All players')} <Icon name="arrow-right" />
                </a>
              </div>
              {data.players.length ? (
                <div class="following-scroll">
                  <RatingBoard players={data.players} language={language} />
                </div>
              ) : (
                <p class="lesson-meta">{tx('暂无已结算的周赛成绩。', 'No settled ratings yet.')}</p>
              )}
              <h3>
                {tx('我的关注', 'Following')} · {data.members.length}
              </h3>
              {saveError && (
                <p role="alert" class="community-notice">
                  {saveError}
                </p>
              )}
              <div class="following-scroll">
                {data.members.map(member => (
                  <div class="following-person" key={member.id}>
                    <a href={playerLink(member.id)}>{member.name}</a>
                    <button
                      class="community-link"
                      type="button"
                      disabled={!!saving}
                      onClick={() => unfollow(member.id)}
                      aria-label={tx(`取消关注 ${member.name}`, `Unfollow ${member.name}`)}
                    >
                      {saving === member.id ? tx('保存中…', 'Saving…') : tx('取消关注', 'Unfollow')}
                    </button>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        ))}
    </div>
  );
}

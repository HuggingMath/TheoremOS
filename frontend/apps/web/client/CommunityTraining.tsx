import type { PracticeOverview, PracticeTraining } from '../communityTypes';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';
import { PracticeAchievements } from './CommunityRewards';

type Props = {
  language: 'zh' | 'en';
  training: PracticeTraining;
  rewards?: PracticeOverview['rewards'];
  showInsights: boolean;
  showPlan: boolean;
  trackId?: string;
  problems: PracticeOverview['problems'];
  attempts: PracticeOverview['attempts'];
};
export const trainingLink = (target: string) => `#practice-training-${target}`;

export function CommunityTraining({
  language,
  training,
  rewards,
  showInsights,
  showPlan,
  trackId,
  problems,
  attempts,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { stats, next, daily, date } = training;
  const indexed = new Map(problems.map(problem => [problem.id, problem]));
  const tracks = training.tracks
    .map(track => {
      const tasks = track.taskIds.map(id => indexed.get(id)).filter(problem => !!problem);
      return {
        id: track.id,
        name: tasks[0]?.topic[language],
        tasks,
        solved: tasks.filter(problem => problem.solved).length,
      };
    })
    .filter(track => track.tasks.length);
  const active =
    tracks.find(track => track.id === trackId) ??
    tracks.find(track => track.tasks.some(problem => problem.id === next?.taskId)) ??
    tracks[0];
  const lessons = tracks.flatMap(track => track.tasks);
  const solved = lessons.filter(problem => problem.solved).length;
  const levels = [...new Set(lessons.map(problem => problem.difficulty))].sort((left, right) => left - right);
  const peak = Math.max(1, ...(stats?.days.map(day => day.solved) ?? []));
  const queue = new Set(
    attempts.filter(item => item.status === 'checking' || item.status === 'queued').map(item => item.taskId),
  );
  const problemLabel = (id: string) => {
    const problem = indexed.get(id);
    return (
      problem && (
        <a class="training-jump" href={trainingLink(id)}>
          <strong>
            {id} · {problem.title[language]}
          </strong>
          <Icon name="arrow-right" />
        </a>
      )
    );
  };
  return (
    <section class="practice-training">
      <div class="lesson-bar">
        <div class="lesson-controls">
          <h2>{tx('专题训练', 'Training tracks')}</h2>
          <span>
            {tx(
              `${tracks.length} 个专题 · ${lessons.length} 题`,
              `${tracks.length} tracks · ${lessons.length} problems`,
            )}
          </span>
        </div>
        <div class="lesson-controls">
          {showPlan && (
            <a href="#practice-plan">
              <Icon name="list-checks" />
              {tx('本周计划', 'Weekly plan')}
            </a>
          )}
          {showInsights && (
            <a href="#practice-insights">
              <Icon name="activity" />
              {tx('个人能力画像', 'Training insights')}
              <Icon name="chevron-right" />
            </a>
          )}
        </div>
      </div>
      <PracticeAchievements rewards={rewards} language={language} />
      <div class="training-picks">
        <section>
          <h3>
            <Icon name="list-checks" />
            {tx('下一题推荐', 'Up next')}
          </h3>
          {next ? (
            <>
              {problemLabel(next.taskId)}
              <p class="lesson-meta">
                {next.reason === 'resume'
                  ? tx('继续上次未通过的题', 'Retry an unfinished problem')
                  : next.reason === 'topic'
                    ? tx('巩固上次练习的专题', 'Continue your last topic')
                    : tx('从当前未通过的最低难度开始', 'Easiest unsolved problem')}
                {' · '}
                {indexed.get(next.taskId)?.difficulty}
              </p>
            </>
          ) : solved === lessons.length ? (
            <a class="training-jump" href="#practice-shared">
              {tx('专题已全部通过，去看社区投稿', 'All tracks solved. Browse community problems')}
              <Icon name="arrow-right" />
            </a>
          ) : (
            <p role="status">{tx('其余题目正在校验', 'Remaining proofs are being checked')}</p>
          )}
        </section>
        <section>
          <h3>
            <Icon name="activity" />
            {tx('每日挑战', 'Daily challenge')}
          </h3>
          {problemLabel(daily)}
          <p class="lesson-meta">
            <time dateTime={date}>{date}</time> UTC+8 · {indexed.get(daily)?.difficulty}
            {stats &&
              (stats.dailyCompleted ? (
                <strong class="lesson-success"> · {tx('今日已完成', 'Completed today')}</strong>
              ) : queue.has(daily) ? (
                tx(' · 校验中', ' · Checking')
              ) : indexed.get(daily)?.solved ? (
                tx(' · 今日待重做', ' · Solve again today')
              ) : (
                tx(' · 今日待通过', ' · Not solved today')
              ))}
          </p>
        </section>
      </div>
      <div class="training-layout">
        {active && (
          <section>
            <nav class="training-topics" aria-label={tx('训练专题', 'Training topics')}>
              {tracks.map(track => (
                <a
                  key={track.id}
                  href={trainingLink(track.id)}
                  aria-current={track.id === active.id ? 'page' : undefined}
                >
                  {track.name}{' '}
                  <span>
                    {stats ? `${track.solved}/` : ''}
                    {track.tasks.length}
                  </span>
                </a>
              ))}
            </nav>
            <div class="lesson-bar training-heading">
              <h3>{active.name}</h3>
              {stats && (
                <span>
                  {active.solved === active.tasks.length
                    ? tx('专题已完成', 'Track complete')
                    : tx(
                        `已通过 ${active.solved} / ${active.tasks.length}`,
                        `${active.solved} / ${active.tasks.length} solved`,
                      )}
                </span>
              )}
            </div>
            {active.tasks.map(problem => (
              <a class="training-task" key={problem.id} data-problem={problem.id} href={trainingLink(problem.id)}>
                <span>{problem.id}</span>
                <strong>{problem.title[language]}</strong>
                <span>{problem.difficulty}</span>
                <span class={problem.solved ? 'lesson-success' : undefined}>
                  {problem.solved
                    ? tx('已通过', 'Solved')
                    : queue.has(problem.id)
                      ? tx('校验中', 'Checking')
                      : problem.lastAttemptAt
                        ? tx('尝试中', 'Attempted')
                        : tx('未尝试', 'Untried')}
                </span>
              </a>
            ))}
          </section>
        )}
        <aside class="training-stats">
          <div class="lesson-bar">
            <h3>{tx('我的训练', 'My training')}</h3>
            {stats && <strong>{tx(`连续 ${stats.streak} 天`, `${stats.streak}-day streak`)}</strong>}
          </div>
          {stats ? (
            <>
              <div class="training-week" aria-label={tx('近 7 天每日通过题数', 'Daily solves for the last 7 days')}>
                {stats.days.map(day => (
                  <div key={day.date} title={day.date}>
                    <strong>{day.solved}</strong>
                    <span>
                      <i style={{ height: `${(100 * day.solved) / peak}%` }} />
                    </span>
                    <time dateTime={day.date}>{day.date.slice(5).replace('-', '/')}</time>
                  </div>
                ))}
              </div>
              <p class="lesson-meta">
                {tx('每日通过题数 · 同日同题计一次', 'Daily solves · once per problem per day')}
              </p>
              <div class="lesson-bar training-heading">
                <h3>{tx('难度进度', 'Progress by difficulty')}</h3>
                <strong>
                  {solved} / {lessons.length}
                </strong>
              </div>
              {levels.map(level => {
                const group = lessons.filter(problem => problem.difficulty === level);
                const count = group.filter(problem => problem.solved).length;
                return (
                  <div class="training-level" key={level}>
                    <span>{level}</span>
                    <progress aria-label={`${tx('难度', 'Difficulty')} ${level}`} max={group.length} value={count} />
                    <span>
                      {count} / {group.length}
                    </span>
                  </div>
                );
              })}
            </>
          ) : (
            <a
              class="training-jump"
              href={loginHref(
                `/community.html?lang=${language}${active ? trainingLink(active.id) : '#practice-training'}`,
              )}
            >
              {tx('登录查看训练记录', 'Sign in to see your progress')} <Icon name="arrow-right" />
            </a>
          )}
        </aside>
      </div>
    </section>
  );
}

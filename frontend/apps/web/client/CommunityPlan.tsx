import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import {
  practiceDifficulties,
  type PracticeOverview,
  type PracticePlan,
  type PracticePlanItem,
} from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import type { ReviewSession } from './CommunityReview';
import { Icon } from './ui/Icon';

type Problem = PracticeOverview['problems'][number];
type Props = Pick<PracticeOverview, 'plan' | 'problems'> & {
  language: 'zh' | 'en';
  problemId?: string;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
  saved: (plan: PracticePlan) => void;
  workspace: (
    problem: Problem,
    next: Problem | undefined,
    series: {
      back: string;
      label: string;
      link: (id: string) => string;
      review?: ReviewSession;
    },
  ) => ComponentChildren;
};

const home = '#practice-plan';
const link = (id: string) => `${home}-${id}`;
const completed = (items: PracticePlanItem[]) => items.filter(item => item.state === 'done').length;

export function CommunityPlan({ language, plan, problems, problemId, workspace, call, saved }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [selected, select] = useState(plan?.date);
  const levels = practiceDifficulties.filter(
    level => level === plan?.target || problems.some(problem => !problem.contribution && problem.difficulty === level),
  );
  const [target, setTarget] = useState(plan?.target ?? levels[0]);
  const [daily, setDaily] = useState(plan?.daily ?? 2);
  const [editing, setEditing] = useState(!plan?.active);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = tx('本周训练计划', 'Weekly training plan');
  if (!plan)
    return (
      <section class="practice-plan">
        <h2>{title}</h2>
        <p class="community-empty">
          <a
            class="button primary"
            href={loginHref(`/community.html?lang=${language}${problemId ? link(problemId) : home}`)}
          >
            {tx('登录查看训练计划', 'Sign in to see your plan')} <Icon name="arrow-right" />
          </a>
        </p>
      </section>
    );

  const { days, date, active, revision } = plan;
  const catalog = new Map(problems.map(problem => [problem.id, problem]));
  const all = days.flatMap(day => day.items);
  const day = days.find(entry => entry.date === selected) ?? days[0]!;
  const upcoming = all.find(item => item.state === 'open' && item.taskId !== problemId);
  const kinds = {
    retry: tx('重做', 'Retry'),
    review: tx('间隔复习', 'Review'),
    focus: tx('专题巩固', 'Reinforce'),
    learn: tx('新题', 'New'),
  };
  const status = {
    open: tx('待完成', 'To do'),
    pending: tx('校验中', 'Checking'),
    locked: tx('未到期', 'Not due'),
    done: tx('已完成', 'Done'),
  };
  if (problemId) {
    const item = all.find(entry => entry.taskId === problemId);
    const problem = catalog.get(problemId);
    const back = tx('返回周计划', 'Back to plan');
    return (
      <>
        <div class="lesson-bar">
          <a href={home}>
            <Icon name="arrow-left" />
            {back}
          </a>
          {item && (
            <span>
              {kinds[item.kind]} · {status[item.state]}
            </span>
          )}
        </div>
        {!item || !problem ? (
          <p role="alert">{tx('这道题不在本周计划中。', 'This problem is not in your weekly plan.')}</p>
        ) : item.state === 'locked' ? (
          <p class="community-empty">{tx('还未到复习日期。', 'This review is not due yet.')}</p>
        ) : (
          workspace(problem, upcoming && catalog.get(upcoming.taskId), {
            back: home,
            label: back,
            link,
            review:
              item.kind === 'retry' || item.kind === 'review' ? { date, active: item.state !== 'done' } : undefined,
          })
        )}
      </>
    );
  }
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      saved(await call<PracticePlan>('/api/community/practice/plan', { date, revision, target, daily }));
    } catch (failure) {
      setError(localizeMessage((failure as Error).message));
    } finally {
      setBusy(false);
    }
  };
  const weekdays = [
    tx('一', 'Mon'),
    tx('二', 'Tue'),
    tx('三', 'Wed'),
    tx('四', 'Thu'),
    tx('五', 'Fri'),
    tx('六', 'Sat'),
    tx('日', 'Sun'),
  ];
  return (
    <section class="practice-plan">
      <div class="lesson-bar">
        <h2>{title}</h2>
        <a href="#practice-training">
          <Icon name="arrow-left" />
          {tx('返回训练', 'Back to training')}
        </a>
      </div>
      <div class="lesson-meta">
        {days[0]!.date} – {days[6]!.date} · UTC+8 · {tx('仅自己可见', 'Private')}
      </div>
      {editing ? (
        <form
          class="plan-settings"
          onSubmit={event => {
            event.preventDefault();
            void save();
          }}
        >
          <div class="lesson-controls">
            <label>
              {tx('难度上限', 'Difficulty limit')}
              <select value={target} disabled={busy} onChange={event => setTarget(Number(event.currentTarget.value))}>
                {levels.map(value => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tx('每日题量', 'Problems per day')}
              <select value={daily} disabled={busy} onChange={event => setDaily(Number(event.currentTarget.value))}>
                {[1, 2, 3].map(value => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <button class="button primary" disabled={busy} type="submit">
              <Icon name="list-checks" />
              {busy
                ? tx('正在排题…', 'Scheduling…')
                : active
                  ? tx('更新计划', 'Update plan')
                  : tx('生成本周计划', 'Create weekly plan')}
            </button>
            {active && (
              <button
                type="button"
                class="button"
                disabled={busy}
                onClick={() => {
                  setTarget(plan.target);
                  setDaily(plan.daily);
                  setError('');
                  setEditing(false);
                }}
              >
                {tx('取消', 'Cancel')}
              </button>
            )}
          </div>
          <p class="lesson-meta">
            {active
              ? tx(
                  '保留过去日期、已完成和校验中的任务。',
                  'Past days, completed tasks and pending checks stay on the plan.',
                )
              : tx(
                  '从今天到周日，优先安排错题和到期复习。',
                  'From today through Sunday, starting with retries and due reviews.',
                )}
          </p>
          {error && <p role="alert">{error}</p>}
        </form>
      ) : (
        <div class="lesson-bar plan-summary">
          <div>
            <strong>
              {tx('本周完成', 'Completed')} {completed(all)} / {all.length}
            </strong>
            <div class="lesson-meta">
              {tx(
                `每天最多 ${plan.daily} 题 · 难度 ≤ ${plan.target}`,
                `Up to ${plan.daily} per day · Difficulty ≤ ${plan.target}`,
              )}
            </div>
          </div>
          <div class="lesson-controls">
            <button class="community-link" onClick={() => setEditing(true)}>
              {tx('调整目标', 'Edit goals')}
            </button>
            {upcoming && (
              <a class="button primary" href={link(upcoming.taskId)}>
                {tx('继续练习', 'Continue')} · {upcoming.taskId} <Icon name="arrow-right" />
              </a>
            )}
          </div>
        </div>
      )}
      {active && (
        <>
          <div class="plan-week" role="group" aria-label={tx('每日进度', 'Daily progress')}>
            {days.map((entry, index) => {
              const done = completed(entry.items);
              return (
                <button
                  key={entry.date}
                  aria-pressed={entry === day}
                  aria-current={entry.date === date ? 'date' : undefined}
                  onClick={() => select(entry.date)}
                >
                  <span>{entry.date === date ? tx('今天', 'Today') : weekdays[index]}</span>
                  <time dateTime={entry.date}>{Number(entry.date.slice(-2))}</time>
                  <strong class={done && done === entry.items.length ? 'lesson-success' : undefined}>
                    {entry.items.length ? `${done}/${entry.items.length}` : '–'}
                  </strong>
                </button>
              );
            })}
          </div>
          {!all.length ? (
            <p class="community-empty">
              {tx('当前难度下没有可安排的专题题。', 'No eligible tasks at this difficulty.')}{' '}
              <a href="#practice-shared">{tx('社区投稿', 'Community problems')}</a>
            </p>
          ) : (
            <div class="plan-day" aria-live="polite">
              <div class="lesson-bar">
                <h3>{day.date === date ? tx('今日任务', 'Today’s tasks') : day.date}</h3>
                <span>
                  {tx('已完成', 'Done')} {completed(day.items)} / {day.items.length}
                </span>
              </div>
              {!day.items.length && <p class="community-empty">{tx('当天没有安排。', 'No tasks for this day.')}</p>}
              {day.items.map(item => {
                const task = catalog.get(item.taskId)!;
                const locked = item.state === 'locked';
                return (
                  <a
                    class="review-row"
                    key={item.taskId}
                    data-problem={item.taskId}
                    href={locked ? undefined : link(item.taskId)}
                    aria-disabled={locked || undefined}
                  >
                    <span class="lesson-meta">{item.taskId}</span>
                    <div>
                      <strong>{task.title[language]}</strong>
                      <div class="lesson-meta">
                        {kinds[item.kind]} · {task.topic[language]} · {task.difficulty}
                      </div>
                    </div>
                    <span class={item.state === 'done' ? 'lesson-success' : 'lesson-meta'}>{status[item.state]}</span>
                    <Icon name={locked ? 'clock-3' : item.state === 'done' ? 'circle-check' : 'chevron-right'} />
                  </a>
                );
              })}
            </div>
          )}
        </>
      )}
      <div class="lesson-bar plan-links">
        <a href="#practice-insights">
          <Icon name="activity" />
          {tx('个人能力画像', 'Training insights')}
        </a>
        <a href="#practice-review">
          {tx('错题本', 'Review')}
          <Icon name="arrow-right" />
        </a>
      </div>
    </section>
  );
}

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { PracticeOverview, PracticeReview, PracticeReviewItem } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';

type Problem = PracticeOverview['problems'][number];
export type ReviewSession = { date: string; active: boolean };
type ReviewProps = Pick<PracticeOverview, 'problems' | 'attempts'> & {
  language: 'zh' | 'en';
  signed: boolean;
  review: PracticeReview;
  problemId?: string;
  workspace: (
    problem: Problem,
    next: Problem | undefined,
    series: {
      back: string;
      label: string;
      link: (id: string) => string;
      review: ReviewSession;
    },
  ) => ComponentChildren;
};
const home = '#practice-review';
export const reviewLink = (id: string) => `${home}-${id}`;
const active = (item: PracticeReviewItem) => item.state === 'retry' || item.state === 'due';

export function CommunityReview({ language, signed, review, problems, attempts, problemId, workspace }: ReviewProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [filter, setFilter] = useState<'today' | 'scheduled' | 'mastered'>('today');
  const [topic, setTopic] = useState('');
  const back = tx('返回错题本', 'Back to review');
  if (!signed)
    return (
      <section class="practice-review">
        <h2>{tx('我的错题本', 'My review')}</h2>
        <p class="community-empty">
          <a
            class="button primary"
            href={loginHref(`/community.html?lang=${language}${problemId ? reviewLink(problemId) : home}`)}
          >
            {tx('登录查看错题本', 'Sign in to review')}
            <Icon name="arrow-right" />
          </a>
        </p>
      </section>
    );
  const catalog = new Map(problems.map(problem => [problem.id, problem]));
  const pending = new Set(
    attempts.filter(item => item.status === 'queued' || item.status === 'checking').map(item => item.taskId),
  );
  const rows = review.items.flatMap(item => {
    const problem = catalog.get(item.lastFailure.taskId);
    return problem ? [{ item, problem }] : [];
  });
  const topics = [...new Set(rows.map(row => row.problem.topic[language]))];
  const selected = topics.includes(topic) ? topic : '';
  const filtered = rows.filter(row => !selected || row.problem.topic[language] === selected);
  const groups = {
    today: filtered.filter(row => active(row.item)),
    scheduled: filtered.filter(row => row.item.state === 'scheduled'),
    mastered: filtered.filter(row => row.item.state === 'mastered'),
  };
  const next = groups.today.find(row => !pending.has(row.problem.id) && row.problem.id !== problemId)?.problem;
  const status = (item: PracticeReviewItem) => {
    if (pending.has(item.lastFailure.taskId)) return tx('校验中', 'Checking');
    if (item.state === 'retry') return tx('待重做', 'Retry');
    if (item.state === 'mastered') return tx('已掌握', 'Mastered');
    if (item.state === 'due') return tx(`第 ${item.completed + 1} 次复习`, `Review ${item.completed + 1} of 3`);
    return tx(`下次复习 ${item.nextDate}`, `Next review ${item.nextDate}`);
  };
  const failureCount = (count: number) =>
    tx(`未通过 ${count} 次`, `${count} failed ${count === 1 ? 'attempt' : 'attempts'}`);
  if (problemId) {
    const current = rows.find(row => row.problem.id === problemId);
    const failure = current?.item.lastFailure;
    return (
      <>
        <div class="lesson-bar">
          <a href={home}>
            <Icon name="arrow-left" />
            {back}
          </a>
          {current && (
            <span>
              {failureCount(current.item.failures)} · {status(current.item)}
            </span>
          )}
        </div>
        {failure && (
          <details class="review-diagnostic">
            <summary>
              {tx('上次未通过', 'Last failed attempt')} ·{' '}
              <time dateTime={failure.submittedAt}>{new Date(failure.submittedAt).toLocaleString(language)}</time>
            </summary>
            {failure.reason && (
              <pre>
                {failure.line && tx(`第 ${failure.line} 行：`, `Line ${failure.line}: `)}
                {localizeMessage(failure.reason)}
              </pre>
            )}
          </details>
        )}
        {current ? (
          workspace(current.problem, next, {
            back: home,
            label: back,
            link: reviewLink,
            review: { date: review.date, active: active(current.item) },
          })
        ) : (
          <p role="alert">{tx('这道题不在你的错题本中。', 'This problem is not in your review history.')}</p>
        )}
      </>
    );
  }
  const tabs = [
    ['today', tx('今日任务', 'Today')],
    ['scheduled', tx('已安排', 'Upcoming')],
    ['mastered', tx('已掌握', 'Mastered')],
  ] as const;
  const earliest = groups.scheduled[0]?.item.nextDate;
  return (
    <section class="practice-review">
      <div class="lesson-intro">
        <div>
          <h2>{tx('我的错题本', 'My review')}</h2>
          <div class="lesson-meta">
            <time dateTime={review.date}>{review.date}</time> UTC+8 · {tx('仅自己可见', 'Private')}
          </div>
        </div>
        {next && (
          <a class="button primary" href={reviewLink(next.id)}>
            {tx('开始复习', 'Start review')} · {next.id}
            <Icon name="arrow-right" />
          </a>
        )}
      </div>
      {rows.length ? (
        <>
          <div class="lesson-bar review-filters">
            <div class="lesson-controls">
              {tabs.map(([key, label]) => (
                <button class="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                  {label} {groups[key].length}
                </button>
              ))}
            </div>
            <select
              aria-label={tx('筛选专题', 'Filter topic')}
              value={selected}
              onChange={event => setTopic(event.currentTarget.value)}
            >
              <option value="">{tx('全部专题', 'All topics')}</option>
              {topics.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          {groups[filter].map(({ item, problem }) => (
            <a class="review-row" key={problem.id} data-problem={problem.id} href={reviewLink(problem.id)}>
              <span class="lesson-meta">{problem.id}</span>
              <div>
                <strong>{problem.title[language]}</strong>
                <div class="lesson-meta">
                  {problem.topic[language]} · {problem.difficulty} · {failureCount(item.failures)}
                </div>
              </div>
              <span class={item.state === 'mastered' ? 'lesson-success' : 'lesson-meta'}>{status(item)}</span>
              <Icon name="chevron-right" />
            </a>
          ))}
          {!groups[filter].length && (
            <p class="community-empty">
              {filter === 'today'
                ? tx('今日没有待复习的题目。', 'Nothing due today.')
                : filter === 'scheduled'
                  ? tx('暂无后续安排。', 'No upcoming reviews.')
                  : tx('暂无已掌握的题目。', 'No mastered problems yet.')}
              {filter === 'today' && earliest && (
                <button class="community-link" onClick={() => setFilter('scheduled')}>
                  {tx('下次复习', 'Next review')} · {earliest}
                </button>
              )}
            </p>
          )}
        </>
      ) : (
        <p class="community-empty">
          {tx('还没有错题。', 'No mistakes yet.')}{' '}
          <a href="#practice-training">
            {tx('去训练', 'Training')}
            <Icon name="arrow-right" />
          </a>
        </p>
      )}
    </section>
  );
}

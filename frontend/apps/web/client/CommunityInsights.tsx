import { useState } from 'preact/hooks';
import type { PracticeInsights, PracticeOverview } from '../communityTypes';
import { loginHref } from '../shared';
import { reviewLink } from './CommunityReview';
import { trainingLink } from './CommunityTraining';
import { Icon } from './ui/Icon';

type Props = Pick<PracticeOverview, 'insights' | 'problems'> & { language: 'zh' | 'en' };
type Translate = (zh: string, en: string) => string;

function GrowthChart({ days, total, tx }: Pick<PracticeInsights, 'days'> & { total: number; tx: Translate }) {
  const [date, setDate] = useState('');
  const latest = days.at(-1)!;
  const active = days.find(day => day.date === date) ?? latest;
  const index = days.indexOf(active);
  const added = days.reduce((sum, day) => sum + day.added, 0);
  const horizontal = (position: number) => (position * 100) / (days.length - 1);
  const vertical = (solved: number) => 100 - (solved * 100) / Math.max(1, latest.solved);
  const path = days
    .map((day, position) =>
      position === 0 ? `M0 ${vertical(day.solved)}` : `H${horizontal(position)} V${vertical(day.solved)}`,
    )
    .join(' ');
  const reading = tx(`首过 +${active.added} · 累计 ${active.solved}`, `+${active.added} new · ${active.solved} total`);
  return (
    <figure class="insights-growth">
      <figcaption class="lesson-bar">
        <h3>
          {tx('累计通过', 'Problems solved')}{' '}
          <strong>
            {latest.solved} / {total}
          </strong>
        </h3>
        <span>
          {tx('近 30 天', 'Last 30 days')} <strong class="lesson-success">+{added}</strong>
        </span>
      </figcaption>
      {latest.solved ? (
        <>
          <div class="insights-plot">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={`${path} V100 H0 Z`} fill="currentColor" opacity="0.09" />
              <path d={path} fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
            </svg>
            <span class="insights-cursor" style={{ left: `${horizontal(index)}%` }}>
              <i style={{ top: `${vertical(active.solved)}%` }} />
            </span>
            <input
              type="range"
              min={0}
              max={days.length - 1}
              value={index}
              aria-label={tx('查看日期', 'Inspect date')}
              aria-valuetext={`${active.date} · ${reading}`}
              onInput={event => setDate(days[event.currentTarget.valueAsNumber]!.date)}
            />
          </div>
          <div class="insights-dates lesson-meta">
            {[days[0]!, days[10]!, days[20]!, latest].map(day => (
              <time key={day.date} dateTime={day.date}>
                {day.date.slice(5)}
              </time>
            ))}
          </div>
          <output class="lesson-meta">
            <time dateTime={active.date}>{active.date}</time> · {reading}
          </output>
        </>
      ) : (
        <p class="community-empty">{tx('还没有专题首过记录。', 'No training problems solved yet.')}</p>
      )}
    </figure>
  );
}

function NextProblem({ insights, problems, language, tx }: Props & { insights: PracticeInsights; tx: Translate }) {
  const { next, tracks } = insights;
  const problem = problems.find(item => item.id === next?.taskId);
  if (!next || !problem)
    return tracks.every(track => track.solved === track.total) ? (
      <a class="training-jump" href="#practice-shared">
        {tx('专题已全部通过，去看社区投稿', 'All tracks solved. Browse community problems')}
        <Icon name="arrow-right" />
      </a>
    ) : (
      <p role="status">{tx('其余题目正在校验', 'Remaining proofs are being checked')}</p>
    );
  const review = next.reason === 'retry' || next.reason === 'due';
  const reasons = {
    retry: tx('上次证明未通过，先重做这道题。', 'Your last proof failed. Try this problem again.'),
    due: tx('已到复习时间，重新证明一次。', 'This problem is due for review.'),
    reinforce: tx('本专题还有题目在复习中，建议再练一道同类题。', 'Practice another problem in a topic under review.'),
    resume: tx('继续上次未通过的题。', 'Retry an unfinished problem.'),
    topic: tx('继续上次通过的专题。', 'Continue your last solved topic.'),
    level: tx('从尚未通过的最低难度开始。', 'Start with the easiest unsolved problem.'),
  };
  return (
    <aside class="insights-next">
      <div class="lesson-bar">
        <h3>{tx('推荐练习', 'Recommended')}</h3>
        <span>
          {problem.topic[language]} · {problem.difficulty}
        </span>
      </div>
      <strong>{problem.title[language]}</strong>
      <p class="lesson-meta">{reasons[next.reason]}</p>
      <a class="button primary" href={review ? reviewLink(problem.id) : trainingLink(problem.id)}>
        {next.reason === 'due' ? tx('复习', 'Review') : review ? tx('重做', 'Retry') : tx('练习', 'Solve')} ·{' '}
        {problem.id}
        <Icon name="arrow-right" />
      </a>
    </aside>
  );
}

export function CommunityInsights({ language, insights, problems, showPlan }: Props & { showPlan: boolean }) {
  const tx: Translate = (zh, en) => (language === 'zh' ? zh : en);
  const title = tx('个人能力画像', 'Training insights');
  if (!insights)
    return (
      <section class="practice-insights">
        <h2>{title}</h2>
        <p class="community-empty">
          <a class="button primary" href={loginHref(`/community.html?lang=${language}#practice-insights`)}>
            {tx('登录查看个人能力画像', 'Sign in to see your insights')} <Icon name="arrow-right" />
          </a>
        </p>
      </section>
    );
  const { tracks, days, levels } = insights;
  const levelColumns = Math.max(1, ...levels.map(level => level.total));
  const total = tracks.reduce((sum, track) => sum + track.total, 0);
  const due = tracks.reduce((sum, track) => sum + track.due, 0);
  const status = (track: PracticeInsights['tracks'][number]) => {
    if (!track.attempted) return tx('未尝试', 'Untried');
    if (track.due) return tx(`${track.due} 题待复习`, `${track.due} due`);
    if (track.reviewing) return tx(`${track.reviewing} 题待巩固`, `${track.reviewing} in review`);
    if (track.solved === track.total) return tx('全部通过', 'Complete');
    return tx('练习中', 'In progress');
  };
  return (
    <section class="practice-insights">
      <div class="lesson-bar">
        <h2>{title}</h2>
        <div class="lesson-controls">
          {showPlan && (
            <a href="#practice-plan">
              <Icon name="list-checks" />
              {tx('本周计划', 'Weekly plan')}
            </a>
          )}
          <a href="#practice-training">
            <Icon name="arrow-left" />
            {tx('返回训练', 'Back to training')}
          </a>
        </div>
      </div>
      <div class="lesson-meta">
        {tx('仅自己可见 · 专题训练 · 不计入等级分', 'Private · Training only · Unrated')} · UTC+8
      </div>
      <div class="training-picks">
        <GrowthChart days={days} total={total} tx={tx} />
        <NextProblem insights={insights} language={language} problems={problems} tx={tx} />
      </div>
      <div class="training-layout">
        <section>
          <div class="lesson-bar">
            <h3>{tx('专题进度', 'By topic')}</h3>
            {due > 0 && (
              <a href="#practice-review">
                {tx(`待复习 ${due} 题`, `${due} due for review`)}
                <Icon name="arrow-right" />
              </a>
            )}
          </div>
          {tracks.map(track => (
            <a class="insights-track" key={track.id} href={trainingLink(track.id)}>
              <div>
                <strong>{track.topic[language]}</strong>
                <span class={track.reviewing ? 'lesson-level' : 'lesson-meta'}>{status(track)}</span>
                {track.attempted > 0 && (
                  <div class="lesson-meta">
                    {tx(
                      `尝试 ${track.attempted} 题 · 未通过 ${track.failures} 次`,
                      `${track.attempted} tried · ${track.failures} failed ${track.failures === 1 ? 'attempt' : 'attempts'}`,
                    )}
                    {track.peak && tx(` · 最高 ${track.peak}`, ` · Peak ${track.peak}`)}
                  </div>
                )}
              </div>
              <progress max={track.total} value={track.solved} aria-label={tx('通过题数', 'Solved')} />
              <span>
                {track.solved} / {track.total}
              </span>
              <Icon name="chevron-right" />
            </a>
          ))}
        </section>
        <section>
          <h3>{tx('难度分布', 'By difficulty')}</h3>
          <div class="insights-legend lesson-meta">
            <span>
              <i class="is-solved" />
              {tx('已通过', 'Solved')}
            </span>
            <span>
              <i class="is-tried" />
              {tx('尝试未过', 'Unsolved')}
            </span>
            <span>
              <i />
              {tx('未尝试', 'Untried')}
            </span>
          </div>
          {levels.map(level => {
            const counts = `${level.solved} / ${level.total}`;
            const label = tx(
              `通过 ${counts}，尝试未过 ${level.attempted - level.solved}，未尝试 ${level.total - level.attempted}`,
              `${counts} solved, ${level.attempted - level.solved} attempted but unsolved, ${level.total - level.attempted} untried`,
            );
            return (
              <div class="insights-level" key={level.difficulty} title={label}>
                <strong>{level.difficulty}</strong>
                <div
                  role="img"
                  aria-label={label}
                  style={{ gridTemplateColumns: `repeat(${levelColumns}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: level.total }, (_, index) => (
                    <i
                      key={index}
                      class={index < level.solved ? 'is-solved' : index < level.attempted ? 'is-tried' : undefined}
                    />
                  ))}
                </div>
                <span aria-hidden="true">{counts}</span>
              </div>
            );
          })}
        </section>
      </div>
    </section>
  );
}

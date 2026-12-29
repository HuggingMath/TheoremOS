import { useMemo, useState } from 'preact/hooks';
import {
  firstSolveXp,
  practiceBadgeGoals,
  practiceRewardRules,
  type PracticeBadge,
  type PracticeOverview,
  type PracticeReceipt,
  type PracticeRewards,
} from '../communityTypes';
import { projectFirstSolve } from '../practiceRewards';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
const { regular, advanced, advancedFrom, dailyBonus, dailyGoal, goalBonus } = practiceRewardRules;
const goals = practiceBadgeGoals;
const badges = Object.keys(goals) as PracticeBadge[];

function badgeText(language: Language) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return {
    first: {
      icon: 'star',
      name: tx('第一份证明', 'First proof'),
      goal: tx('通过第一道题', 'Solve your first problem'),
    },
    comeback: {
      icon: 'rotate-ccw',
      name: tx('迎难而上', 'Comeback'),
      goal: tx('判错后改对，首次通过', 'Earn a first solve after a rejection'),
    },
    advanced: {
      icon: 'gauge',
      name: tx('难题突破', 'High bar'),
      goal: tx(`通过初始难度 ${advancedFrom} 的题`, `Solve a problem rated ${advancedFrom} at launch`),
    },
    explorer: {
      icon: 'network',
      name: tx('跨界探索', 'Explorer'),
      goal: tx(`在 ${goals.explorer} 个专题中各解一题`, `Solve in ${goals.explorer} different tracks`),
    },
    specialist: {
      icon: 'locate-fixed',
      name: tx('专题深耕', 'Specialist'),
      goal: tx(`同一专题通过 ${goals.specialist} 题`, `Solve ${goals.specialist} problems in one track`),
    },
    ten: {
      icon: 'list-checks',
      name: tx('十题达成', 'First ten'),
      goal: tx(`累计通过 ${goals.ten} 题`, `Solve ${goals.ten} different problems`),
    },
    sevenDays: {
      icon: 'sun',
      name: tx('七日积累', 'Seven days'),
      goal: tx(`累计 ${goals.sevenDays} 天解出新题`, `Solve new problems on ${goals.sevenDays} different days`),
    },
    hundred: {
      icon: 'book-open',
      name: tx('百题成卷', 'A hundred proofs'),
      goal: tx(`累计通过 ${goals.hundred} 题`, `Solve ${goals.hundred} different problems`),
    },
  };
}

type Props = { language: Language; rewards: PracticeRewards };

function LevelProgress({ rewards, language }: Props) {
  const { xp, level, nextLevel, levelStart } = rewards;
  const gap = nextLevel - xp;
  return (
    <span class="practice-xp">
      <span class="practice-metric">
        <strong>Lv. {level}</strong>
        <span>{xp.toLocaleString(language)} XP</span>
      </span>
      <progress
        value={xp - levelStart}
        max={nextLevel - levelStart}
        aria-label={language === 'zh' ? '升级进度' : 'Level progress'}
      />
      <span>{language === 'zh' ? `还差 ${gap} XP 升至 Lv. ${level + 1}` : `${gap} XP to Lv. ${level + 1}`}</span>
    </span>
  );
}

function DailyGoal({ language, rewards }: Props) {
  const { solved, xp } = rewards.today;
  const complete = solved >= dailyGoal;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return (
    <span class={complete ? 'practice-daily is-complete' : 'practice-daily'}>
      <span class="practice-metric">
        <Icon name={complete ? 'circle-check' : 'sun'} />
        <strong>{complete ? tx('今日达标', 'Goal met') : tx('今日首过', 'Daily goal')}</strong>{' '}
        <span>{complete ? tx(`${solved} 题`, `${solved} today`) : `${solved} / ${dailyGoal}`}</span>
      </span>
      <span class="practice-steps" aria-hidden="true">
        {Array.from({ length: dailyGoal }, (_, index) => (
          <span key={index} class={index < solved ? 'is-done' : ''} />
        ))}
      </span>
      <span>
        {complete
          ? tx(`今日共获得 ${xp} XP`, `${xp} XP earned today`)
          : tx(`再解 ${dailyGoal - solved} 道新题`, `${dailyGoal - solved} more for`)}
        {!complete && <b> +{goalBonus} XP</b>}
      </span>
    </span>
  );
}

function Medal({ badge, earned, icon }: { badge: PracticeBadge; earned: boolean; icon: string }) {
  return (
    <span class="practice-medal" data-badge={earned ? badge : undefined} aria-hidden="true">
      <Icon name={icon} />
    </span>
  );
}

// The intersections of the rotated ellipses form a rosette around the level emblem.
export function PracticeSeal({ icon }: { icon?: string }) {
  return (
    <span class="practice-seal" aria-hidden="true">
      {Array.from({ length: 15 }, (_, index) => (
        <i key={index} style={{ transform: `rotate(${index * 12}deg)` }} />
      ))}
      {icon && (
        <span>
          <Icon name={icon} />
        </span>
      )}
    </span>
  );
}

type Catalog = Pick<PracticeOverview, 'problems' | 'rewards'> & { checking: ReadonlySet<string> };

// Only offer a shortcut when the same preview used by the editor confirms the unlock.
function badgeTargets({ problems, checking, rewards }: Catalog) {
  const targets = new Map<PracticeBadge, string>();
  if (!rewards?.today) return targets;
  const retries = new Set(rewards.retries);
  const possible = badges.filter(
    key =>
      goals[key] - rewards.progress[key] === 1 &&
      (key !== 'comeback' || retries.size > 0) &&
      (key !== 'sevenDays' || rewards.today.solved === 0),
  );
  if (possible.length === 0) return targets;
  for (const problem of problems) {
    if (problem.solved || problem.contribution || checking.has(problem.id)) continue;
    const { receipt } = projectFirstSolve(rewards, problem, rewards.today.solved, retries.has(problem.id));
    for (const key of receipt.badges) {
      if (!targets.has(key)) targets.set(key, problem.id);
    }
    if (targets.size === possible.length) break;
  }
  return targets;
}

export function PracticeAchievements({
  language,
  rewards,
  problems,
  checking,
  link,
}: Catalog & {
  language: Language;
  link: (id: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const targets = useMemo(
    () => (open ? badgeTargets({ rewards, problems, checking }) : undefined),
    [open, rewards, problems, checking],
  );
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels = badgeText(language);
  const earned = (badge: PracticeBadge) => rewards?.progress[badge] === goals[badge];
  const count = badges.filter(earned).length;
  return (
    <details class="practice-achievements" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary class={rewards?.today ? 'practice-overview' : 'practice-overview is-guest'}>
        <span class="practice-rank">
          <PracticeSeal icon="star" />
          {rewards ? (
            <LevelProgress rewards={rewards} language={language} />
          ) : (
            <span class="practice-invite">
              <strong>{tx('解锁你的第一枚徽章', 'Earn your first badge')}</strong>
              {tx('登录后解出新题，积累经验并升级。', 'Sign in and solve new problems to earn XP and level up.')}
            </span>
          )}
        </span>
        {rewards?.today && <DailyGoal language={language} rewards={rewards} />}
        <span class="practice-collection">
          <span class="practice-metric">
            <strong>{tx('解题成就', 'Achievements')}</strong>
            <span>{rewards ? `${count} / ${badges.length}` : tx('查看徽章', 'View badges')}</span>
            <Icon name="chevron-down" />
          </span>
          <span class="practice-medals" aria-hidden="true">
            {badges.map(key => (
              <Medal key={key} badge={key} icon={labels[key].icon} earned={earned(key)} />
            ))}
          </span>
        </span>
      </summary>
      <ul>
        {badges.map(key => {
          const { icon, name, goal } = labels[key];
          const value = rewards?.progress[key];
          const unlock = rewards?.unlocked?.[key];
          const target = targets?.get(key);
          const inProgress = !earned(key) && value !== undefined && goals[key] > 1;
          return (
            <li key={key} class={earned(key) ? 'is-earned' : ''}>
              <Medal badge={key} icon={icon} earned={earned(key)} />
              <span class="practice-badge-info">
                <strong>
                  {name}
                  {earned(key) && (
                    <span class="practice-unlocked" title={tx('已解锁', 'Earned')}>
                      <Icon name="circle-check" />
                      <span class="sr-only">{tx('已解锁', 'Earned')}</span>
                    </span>
                  )}
                </strong>
                <span>{goal}</span>
                {target ? (
                  <a class="practice-challenge" href={link(target)}>
                    {inProgress && (
                      <span>
                        {value}/{goals[key]}
                      </span>
                    )}
                    <span class="sr-only">{name} · </span>
                    {tx(`挑战 ${target}`, `Try ${target}`)}
                    <Icon name="arrow-right" />
                  </a>
                ) : (
                  inProgress && (
                    <span class="practice-badge-progress">
                      <progress aria-label={name} value={value} max={goals[key]} />
                      {value}/{goals[key]}
                    </span>
                  )
                )}
                {unlock && (
                  <a class="practice-origin" href={link(unlock.taskId)}>
                    <span class="sr-only">{tx(`解锁「${name}」的题目`, `Problem that earned ${name}`)} </span>
                    <span>
                      {unlock.taskId} <Icon name="arrow-up-right" />
                    </span>
                    <time dateTime={unlock.date}>{unlock.date}</time>
                  </a>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p>
        {tx(
          `内置题首过 +${regular} XP，初始难度 ${advancedFrom} 的题 +${advanced} XP。每天第 1 道新题额外 +${dailyBonus} XP，第 ${dailyGoal} 道额外 +${goalBonus} XP。按提交时的北京时间结算。`,
          `Earn ${regular} XP for a new built-in solve, or ${advanced} XP at an initial difficulty of ${advancedFrom}. Daily bonuses are ${dailyBonus} XP for your first and ${goalBonus} XP for reaching ${dailyGoal}, based on submission time (UTC+8).`,
        )}
        {rewards?.today && rewards.today.solved > 0 && rewards.today.solved < dailyGoal && (
          <strong> {tx(`今日已获得 ${rewards.today.xp} XP`, `${rewards.today.xp} XP earned today`)}</strong>
        )}
      </p>
    </details>
  );
}

export function PracticeOffer({
  language,
  rewards,
  problem,
  upNext,
}: {
  language: Language;
  rewards?: PracticeRewards;
  problem: PracticeOverview['problems'][number];
  upNext?: boolean;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = firstSolveXp(problem.calibration?.baseline ?? problem.difficulty);
  const preview = rewards?.today && projectFirstSolve(rewards, problem).receipt;
  const milestones: string[] = [];
  if (preview?.levelUp) milestones.push(tx(`升至 Lv. ${preview.levelUp}`, `reach Lv. ${preview.levelUp}`));
  if (preview?.badges.length) {
    const labels = badgeText(language);
    const names = preview.badges.map(key => labels[key].name).join(tx('」「', ', '));
    milestones.push(tx(`解锁「${names}」`, `unlock ${names}`));
  }
  return (
    <span class="practice-offer">
      {upNext && <span class="practice-next-title">{problem.title[language]}</span>}
      {tx('首次通过', 'First solve')} <b>+{base} XP</b>
      {!rewards?.bonusClaimed && tx(` · 今日首道新题 +${dailyBonus} XP`, ` · First new solve today +${dailyBonus} XP`)}
      {preview?.goalBonus && tx(` · 今日达标 +${goalBonus} XP`, ` · Daily goal +${goalBonus} XP`)}
      {milestones.length > 0 && (
        <strong>
          {tx('通过即可', 'Solve to ')}
          {milestones.join(tx('并', ' and '))}
        </strong>
      )}
    </span>
  );
}

export function SolveReward({
  language,
  rewards,
  receipt,
  fresh,
}: Props & {
  receipt: PracticeReceipt;
  fresh: boolean;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels = badgeText(language);
  const bonus = receipt.dailyBonus ? dailyBonus : receipt.goalBonus ? goalBonus : 0;
  return (
    <div class={fresh ? 'practice-receipt is-new' : 'practice-receipt'}>
      <div class="practice-gain">
        <strong class="lesson-success">
          <Icon name="circle-check" />
          {tx('通过', 'Accepted')} <span>+{receipt.xp} XP</span>
        </strong>
        {receipt.levelUp && (
          <strong class="practice-level-up">
            <Icon name="arrow-up" />
            {tx('升至', 'Level up to')} Lv. {receipt.levelUp}
          </strong>
        )}
      </div>
      {bonus > 0 && (
        <div>
          {tx('首次通过', 'First solve')} +{receipt.xp - bonus} XP ·{' '}
          {receipt.goalBonus ? tx('每日目标达成', 'Daily goal reached') : tx('当日首道新题', 'Daily bonus')} +{bonus} XP
        </div>
      )}
      {receipt.badges.length > 0 && (
        <div class="practice-badge-wins">
          <span>{tx('解锁徽章', 'Badges earned')}</span>
          {receipt.badges.map(key => (
            <strong key={key}>
              <Medal badge={key} icon={labels[key].icon} earned />
              <span>{labels[key].name}</span>
            </strong>
          ))}
        </div>
      )}
      <div class="practice-progress">
        <LevelProgress language={language} rewards={rewards} />
        {fresh && rewards.today && <DailyGoal language={language} rewards={rewards} />}
      </div>
    </div>
  );
}

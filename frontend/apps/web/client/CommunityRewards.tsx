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
      goal: tx('修改未通过的证明，拿下首过', 'Solve a new problem after a failed attempt'),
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
      <strong>Lv. {level}</strong>
      <span>{xp} XP</span>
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
      <span class="practice-steps" aria-hidden="true">
        {Array.from({ length: dailyGoal }, (_, index) => (
          <span key={index} class={index < solved ? 'is-done' : ''}>
            {index < solved && <Icon name="check" />}
          </span>
        ))}
      </span>
      {complete
        ? tx(`今日达标 · ${solved} 题共 ${xp} XP`, `Goal met · ${solved} today · ${xp} XP`)
        : tx(
            `今日首过 ${solved} / ${dailyGoal} · 达标 +${goalBonus} XP`,
            `Today ${solved} / ${dailyGoal} · Goal +${goalBonus} XP`,
          )}
    </span>
  );
}

export function PracticeAchievements({ language, rewards }: { language: Language; rewards?: PracticeRewards }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels = badgeText(language);
  const count = badges.filter(key => rewards?.progress[key] === goals[key]).length;
  return (
    <details class="practice-achievements">
      <summary>
        <strong>
          <Icon name="star" />
          {tx('解题成就', 'Achievements')}
        </strong>
        {rewards ? (
          <LevelProgress rewards={rewards} language={language} />
        ) : (
          <span>
            {tx('登录后每通过一道新题即可积累经验、解锁徽章', 'Sign in to earn XP and unlock badges as you solve.')}
          </span>
        )}
        {rewards?.today && <DailyGoal language={language} rewards={rewards} />}
        <span class="practice-badge-count">
          {rewards
            ? tx(`徽章 ${count} / ${badges.length}`, `${count} / ${badges.length} badges`)
            : tx('查看徽章', 'View badges')}
          <Icon name="chevron-down" />
        </span>
      </summary>
      <p>
        {tx(
          `每道内置题首次通过获得 ${regular} XP，初始难度 ${advancedFrom} 的题获得 ${advanced} XP。每天首次解出新题加 ${dailyBonus} XP，解出第 ${dailyGoal} 道新题再加 ${goalBonus} XP。按提交时的北京时间结算。`,
          `Earn ${regular} XP for each new built-in problem, or ${advanced} XP for an initial difficulty of ${advancedFrom}. Earn ${dailyBonus} extra XP for your first new solve of the day and ${goalBonus} more when you reach ${dailyGoal}. We use the submission date (UTC+8).`,
        )}
        {rewards?.today && rewards.today.solved > 0 && rewards.today.solved < dailyGoal && (
          <strong> {tx(`今日已获得 ${rewards.today.xp} XP`, `${rewards.today.xp} XP earned today`)}</strong>
        )}
      </p>
      <ul>
        {badges.map(key => {
          const { icon, name, goal } = labels[key];
          const value = rewards?.progress[key];
          const earned = value === goals[key];
          const unlock = rewards?.unlocked?.[key];
          return (
            <li key={key} class={earned ? 'is-earned' : ''}>
              <span class="practice-medal">
                <Icon name={icon} />
              </span>
              <span>
                <strong>{name}</strong>
                {earned ? (
                  <span class="practice-unlocked"> {tx('已解锁', 'Earned')}</span>
                ) : (
                  value !== undefined && goals[key] > 1 && ` · ${value}/${goals[key]}`
                )}
                <span class="practice-condition">{goal}</span>
                {unlock && (
                  <a class="practice-origin" href={`#problem-${unlock.taskId}`}>
                    <span class="sr-only">{tx(`解锁「${name}」的题目`, `Problem that earned ${name}`)} </span>
                    {unlock.taskId} · <time dateTime={unlock.date}>{unlock.date}</time> <Icon name="arrow-up-right" />
                  </a>
                )}
              </span>
            </li>
          );
        })}
      </ul>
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
      {tx('首次通过', 'First solve')} +{base} XP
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
          {tx('通过', 'Accepted')} +{receipt.xp} XP
        </strong>
        {receipt.levelUp && (
          <strong>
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
          {tx('解锁徽章', 'Badges earned')}
          {receipt.badges.map(key => (
            <strong key={key}>
              <Icon name={labels[key].icon} />
              {labels[key].name}
            </strong>
          ))}
        </div>
      )}
      <LevelProgress language={language} rewards={rewards} />
      {fresh && rewards.today && <DailyGoal language={language} rewards={rewards} />}
    </div>
  );
}

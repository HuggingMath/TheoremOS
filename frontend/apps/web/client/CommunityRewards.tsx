import {
  firstSolveXp,
  practiceBadgeGoals,
  practiceRewardRules,
  type PracticeBadge,
  type PracticeRewards,
} from '../communityTypes';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
const { regular, advanced, advancedFrom, dailyBonus } = practiceRewardRules;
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
        <span class="practice-badge-count">
          {rewards
            ? tx(`徽章 ${count} / ${badges.length}`, `${count} / ${badges.length} badges`)
            : tx('查看徽章', 'View badges')}
          <Icon name="chevron-down" />
        </span>
      </summary>
      <p>
        {tx(
          `每道内置题首次通过获得 ${regular} XP，初始难度 ${advancedFrom} 的题获得 ${advanced} XP。每天首道新题额外获得 ${dailyBonus} XP，按提交时间（北京时间）结算。`,
          `Earn ${regular} XP for each new built-in problem, or ${advanced} XP for an initial difficulty of ${advancedFrom}. Your first new solve each day adds ${dailyBonus} XP, based on submission time (UTC+8).`,
        )}
        {rewards?.bonusClaimed && <strong> {tx('今日加成已领取', 'Daily bonus earned')}</strong>}
      </p>
      <ul>
        {badges.map(key => {
          const { icon, name, goal } = labels[key];
          const value = rewards?.progress[key];
          const earned = value === goals[key];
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
  baseline,
  retry,
}: {
  language: Language;
  rewards?: PracticeRewards;
  baseline: number;
  retry: boolean;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = firstSolveXp(baseline);
  const bonus = rewards?.bonusClaimed ? 0 : dailyBonus;
  let milestone: string | undefined;
  if (rewards) {
    const { progress, xp, nextLevel, level } = rewards;
    const labels = badgeText(language);
    if (xp + base + bonus >= nextLevel) {
      milestone = tx(`通过即可升至 Lv. ${level + 1}`, `Solve to reach Lv. ${level + 1}`);
    } else {
      let badge: PracticeBadge | undefined;
      if (retry && !progress.comeback) badge = 'comeback';
      else if (!progress.first) badge = 'first';
      else if (baseline >= advancedFrom && !progress.advanced) badge = 'advanced';
      if (badge) milestone = tx(`通过可解锁「${labels[badge].name}」`, `Solve to unlock “${labels[badge].name}”`);
    }
  }
  return (
    <span class="practice-offer">
      {tx('首次通过', 'First solve')} +{base} XP
      {bonus > 0 && tx(` · 今日首道新题 +${bonus} XP`, ` · First new solve today +${bonus} XP`)}
      {milestone && <strong>{milestone}</strong>}
    </span>
  );
}

export function SolveReward({
  language,
  rewards,
  receipt,
  fresh,
}: Props & {
  receipt: PracticeRewards['recent'][string];
  fresh: boolean;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels = badgeText(language);
  const base = receipt.xp - (receipt.dailyBonus ? dailyBonus : 0);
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
      {receipt.dailyBonus && (
        <div>
          {tx(
            `首次通过 +${base} XP · 当日首道新题 +${dailyBonus} XP`,
            `First solve +${base} XP · Daily bonus +${dailyBonus} XP`,
          )}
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
    </div>
  );
}

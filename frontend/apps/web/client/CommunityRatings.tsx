import { useEffect, useState } from 'preact/hooks';
import type { CommunityMember, PracticeOverview, RatingEvent, RatingPlayer, RatingProfile } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';
import { ContributionTotals } from './CommunityDiscussion';

type Language = 'zh' | 'en';
type Props = {
  language: Language;
  playerId?: string;
  signed: boolean;
  practice: PracticeOverview;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
};
const endpoint = '/api/community/ratings';
const translate = (language: Language) => (zh: string, en: string) => (language === 'zh' ? zh : en);
export const playerLink = (id: string) => `#practice-player-${id}`;
const tiers = [
  { min: 0, zh: '入门', en: 'Beginner' },
  { min: 1000, zh: '学徒', en: 'Apprentice' },
  { min: 1200, zh: '进阶', en: 'Specialist' },
  { min: 1400, zh: '熟练', en: 'Expert' },
  { min: 1600, zh: '大师', en: 'Master' },
  { min: 1900, zh: '宗师', en: 'Grandmaster' },
];
function Tier({ rating, language }: { rating: number; language: Language }) {
  const tier = tiers.filter(entry => entry.min <= rating).at(-1)!;
  return (
    <span class="rating-tier" data-tier={tier.min}>
      {tier[language]}
    </span>
  );
}

export function RatingDelta({ value }: { value: number }) {
  return (
    <span class={value > 0 ? 'rating-up' : value < 0 ? 'rating-down' : ''}>
      {value > 0 ? '+' : ''}
      {value}
    </span>
  );
}

function RatingRules({ language }: { language: Language }) {
  const tx = translate(language);
  return (
    <details class="contest-rules rating-rules">
      <summary>{tx('等级分与段位规则', 'Rating and tier rules')}</summary>
      <p>
        {tx(
          '仅计分周赛影响等级分。首次参赛以 1200 为计算基准，结算后才上榜。至少两人有有效提交且有人通过才结算。只遇到校验中断的选手不计入。',
          'Only rated contests count. Your first result uses 1200 as a baseline. A round needs two eligible players and a solve. Players with only interrupted checks are excluded.',
        )}
      </p>
      <p>
        {tx(
          '逐一与同场选手比较名次：胜得 1，平得 0.5，负得 0。实际得分减去赛前预期，取平均后乘以 64，四舍五入。战胜高分对手涨分更多。',
          'Against each rival, a win scores 1, a tie 0.5 and a loss 0. The change is 64 times the average difference from expected scores, rounded to an integer. Beating higher-rated rivals earns more.',
        )}
      </p>
      <ul>
        {tiers.map((tier, index) => (
          <li key={tier.min}>
            <Tier rating={tier.min} language={language} />
            {tier.min}
            {tiers[index + 1] ? `–${tiers[index + 1]!.min - 1}` : '+'}
          </li>
        ))}
      </ul>
    </details>
  );
}

function RatingChart({ history, language }: { history: RatingEvent[]; language: Language }) {
  const tx = translate(language);
  const points = [history[0]!.before, ...history.map(event => event.after)];
  const low = Math.floor((Math.min(...points) - 10) / 20) * 20;
  const high = Math.ceil((Math.max(...points) + 10) / 20) * 20;
  const position = (score: number, index: number) => ({
    cx: 10 + (580 * index) / history.length,
    cy: 10 + (120 * (high - score)) / (high - low),
  });
  const coords = points.map(position);
  return (
    <figure class="rating-chart">
      <figcaption>{tx('等级分走势', 'Rating history')}</figcaption>
      <div class="rating-plot">
        <div class="rating-axis">
          {[high, (low + high) / 2, low].map(value => (
            <span key={value}>{value}</span>
          ))}
        </div>
        <svg
          viewBox="0 0 600 140"
          preserveAspectRatio="none"
          role="img"
          aria-label={tx(
            `从 ${points[0]} 到 ${points.at(-1)}，共 ${history.length} 场`,
            `From ${points[0]} to ${points.at(-1)} across ${history.length} contests`,
          )}
        >
          {[10, 70, 130].map(height => (
            <line
              key={height}
              x1="0"
              x2="600"
              y1={height}
              y2={height}
              stroke="var(--gray-200)"
              vector-effect="non-scaling-stroke"
            />
          ))}
          <polyline
            points={coords.map(point => `${point.cx},${point.cy}`).join(' ')}
            fill="none"
            stroke="var(--blue-600)"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
          {coords.map((point, index) => (
            <circle key={index} {...point} r="3.5" fill={index ? 'var(--blue-600)' : 'var(--gray-500)'}>
              <title>
                {index ? history[index - 1]!.title : tx('基准', 'Baseline')} · {points[index]}
              </title>
            </circle>
          ))}
        </svg>
      </div>
      <div class="rating-axis-labels">
        <span>
          {tx('起点', 'Baseline')} · {points[0]}
        </span>
        <strong>
          {history.at(-1)!.id} · {points.at(-1)}
        </strong>
      </div>
    </figure>
  );
}

function Player({ data, language }: { data: RatingProfile; language: Language }) {
  const tx = translate(language);
  const { player, history } = data;
  return (
    <>
      <div class="rating-heading">
        <h2>{player.name}</h2>
        <Tier rating={player.rating} language={language} />
      </div>
      <dl class="rating-facts">
        <div>
          <dt>{tx('当前等级分', 'Rating')}</dt>
          <dd>
            {player.rating}{' '}
            <small>
              <RatingDelta value={player.delta} />
            </small>
          </dd>
        </div>
        <div>
          <dt>{tx('最高', 'Peak')}</dt>
          <dd>{player.peak}</dd>
        </div>
        <div>
          <dt>{tx('排名', 'Rank')}</dt>
          <dd>#{player.rank}</dd>
        </div>
        <div>
          <dt>{tx('计分场次', 'Rated rounds')}</dt>
          <dd>{player.games}</dd>
        </div>
      </dl>
      <RatingChart language={language} history={history} />
      {data.contributions && <ContributionTotals language={language} counts={data.contributions} />}
      <table class="rating-history">
        <thead>
          <tr>
            <th>{tx('比赛', 'Contest')}</th>
            <th>{tx('名次', 'Rank')}</th>
            <th>{tx('通过', 'Solved')}</th>
            <th>{tx('变化', 'Delta')}</th>
            <th>{tx('赛后', 'Rating')}</th>
          </tr>
        </thead>
        <tbody>
          {[...history].reverse().map(event => (
            <tr key={event.id}>
              <td>
                <a href={`#practice-contest-${event.id}`}>{event.title}</a>
                <time dateTime={event.endsAt}>{new Date(event.endsAt).toLocaleDateString(language)}</time>
              </td>
              <td>
                {event.rank}/{event.participants}
              </td>
              <td>{event.solved}</td>
              <td>
                <RatingDelta value={event.delta} />
              </td>
              <td>
                <strong>{event.after}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

type MemberProps = Pick<Props, 'language' | 'practice'> & { member: CommunityMember };

function MemberPractice({ member, practice, language }: MemberProps) {
  const tx = translate(language);
  const [selected, setSelected] = useState('');
  const catalog = practice.problems.filter(problem => !problem.contribution);
  const solved = new Set(member.solved);
  const tracks = (practice.training?.tracks ?? [])
    .map(track => {
      const ids = track.taskIds.filter(id => solved.has(id));
      return {
        id: track.id,
        name: catalog.find(task => task.id === track.taskIds[0])?.topic[language],
        ids,
        total: track.taskIds.length,
      };
    })
    .filter(track => track.ids.length)
    .sort(
      (left, right) =>
        right.ids.length / right.total - left.ids.length / left.total || right.ids.length - left.ids.length,
    );
  const active = tracks.find(track => track.id === selected);
  const visible = catalog.filter(task => (active ? active.ids.includes(task.id) : solved.has(task.id)));
  return (
    <section class="member-practice">
      <div class="lesson-bar">
        <h3>{tx('专题通过进度', 'Training progress')}</h3>
        <strong>
          {solved.size} / {catalog.length}
        </strong>
      </div>
      {tracks.length > 0 && (
        <div class="member-tracks">
          {tracks.map(track => (
            <button
              type="button"
              key={track.id}
              aria-pressed={active?.id === track.id}
              onClick={() => setSelected(active?.id === track.id ? '' : track.id)}
            >
              <span>{track.name}</span>
              <span>
                {track.ids.length} / {track.total}
              </span>
              <progress aria-label={track.name} max={track.total} value={track.ids.length} />
            </button>
          ))}
        </div>
      )}
      <div class="lesson-bar member-solved-heading">
        <h4>
          {tx('已通过题目', 'Solved problems')}
          {active && ` · ${active.name}`}
        </h4>
        {active && (
          <button type="button" class="community-link" onClick={() => setSelected('')}>
            {tx('显示全部', 'Show all')}
          </button>
        )}
      </div>
      {visible.length ? (
        <div class="member-solves">
          {visible.map(task => (
            <a
              key={task.id}
              href={`#problem-${task.id}`}
              title={`${task.title[language]} · ${task.difficulty}`}
              aria-label={`${task.id} ${task.title[language]}`}
            >
              {task.id}
            </a>
          ))}
        </div>
      ) : (
        <p class="lesson-meta">{tx('还没有通过内置题。', 'No training problems solved yet.')}</p>
      )}
    </section>
  );
}

function Member({
  member,
  practice,
  language,
  saving,
  onVisibility,
}: MemberProps & {
  saving: boolean;
  onVisibility: (showSolved: boolean) => void;
}) {
  const tx = translate(language);
  const published = new Set(member.published);
  const tasks = practice.problems.filter(problem => published.has(problem.id));
  return (
    <div class="member-profile">
      {member.mine && (
        <div class="member-visibility">
          <label>
            <input
              type="checkbox"
              disabled={saving}
              checked={saving ? !member.solved : !!member.solved}
              onChange={event => onVisibility(event.currentTarget.checked)}
            />
            {tx('公开已通过的内置题和专题进度', 'Show solved training problems and topic progress publicly')}
          </label>
          <span class="lesson-meta" role="status">
            {saving ? tx('保存中…', 'Saving…') : member.solved ? tx('已公开', 'Public') : tx('未公开', 'Private')}
          </span>
        </div>
      )}
      {member.rating ? (
        <Player language={language} data={member.rating} />
      ) : (
        <div class="rating-heading">
          <h2>{member.name}</h2>
          <span class="lesson-meta">{tx('暂无计分战绩', 'Unrated')}</span>
        </div>
      )}
      {member.solved && <MemberPractice member={member} practice={practice} language={language} />}
      <section class="member-contributions">
        <h3>{tx('社区贡献', 'Community contributions')}</h3>
        <ContributionTotals language={language} counts={member.contributions} />
        {tasks.map(task => (
          <a class="member-publication" key={task.id} href={`#problem-${task.id}`}>
            <span>{task.id}</span>
            <strong>{task.title[language]}</strong>
            <span>{task.difficulty}</span>
            <Icon name="chevron-right" />
          </a>
        ))}
      </section>
    </div>
  );
}

export function RatingBoard({ language, players }: { language: Language; players: RatingPlayer[] }) {
  const tx = translate(language);
  return (
    <table class="rating-board">
      <thead>
        <tr>
          <th>{tx('名次', 'Rank')}</th>
          <th>{tx('选手', 'Player')}</th>
          <th>{tx('等级分', 'Rating')}</th>
          <th>{tx('最近变化', 'Delta')}</th>
          <th>{tx('场次', 'Rounds')}</th>
        </tr>
      </thead>
      <tbody>
        {players.map(row => (
          <tr key={row.id} class={row.mine ? 'is-mine' : ''}>
            <td>#{row.rank}</td>
            <td>
              <a href={playerLink(row.id)}>{row.name}</a>
              <Tier rating={row.rating} language={language} />
            </td>
            <td>
              <strong>{row.rating}</strong>
            </td>
            <td>
              <RatingDelta value={row.delta} />
            </td>
            <td>{row.games}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type RatingsData = CommunityMember | RatingProfile | { players: RatingPlayer[] };

export function CommunityRatings({ language, playerId, signed, call, practice }: Props) {
  const tx = translate(language);
  const [data, setData] = useState<RatingsData>();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [copied, setCopied] = useState('');
  const memberPath = playerId && practice.members ? `/api/community/members/${playerId}` : undefined;
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const updateMember = async (change: { showSolved: boolean } | { following: boolean }) => {
    if (!memberPath || saving || !data || !('published' in data)) return;
    setSaving(true);
    setSaveError('');
    try {
      if ('following' in change) {
        const result = await call<{ following: boolean }>(`${memberPath}/follow`, change);
        setData({ ...data, following: result.following });
      } else {
        setData(await call<CommunityMember>(`${memberPath}/visibility`, change));
      }
    } catch (failure) {
      setSaveError(localizeMessage((failure as Error).message));
    } finally {
      setSaving(false);
    }
  };
  const copyProfile = async () => {
    if (!playerId) return;
    const url = new URL(`/community.html?lang=${language}${playerLink(playerId)}`, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(tx('已复制链接', 'Link copied'));
    } catch {
      setCopied(url);
    }
  };
  useEffect(() => {
    if (saving) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const result = await call<RatingsData>(memberPath ?? (playerId ? `${endpoint}/${playerId}` : endpoint));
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
  }, [playerId, call, revision, memberPath, saving]);
  const players = data && 'players' in data ? data.players : [];
  const mine = players.find(row => row.mine);
  const shown = players.filter(row => row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return (
    <section class="ratings lesson-standings">
      {playerId ? (
        <div class="lesson-bar">
          <a href="#practice-ratings">
            <Icon name="arrow-left" />
            {tx('等级分榜', 'Ratings')}
          </a>
          {memberPath && data && (
            <div class="lesson-controls member-copy">
              <span class="lesson-meta" role="status">
                {copied}
              </span>
              <button type="button" class="community-link" onClick={copyProfile}>
                <Icon name="copy" />
                {tx('复制主页链接', 'Copy profile link')}
              </button>
              {practice.following &&
                'published' in data &&
                !data.mine &&
                (signed ? (
                  <button
                    type="button"
                    class={data.following ? 'button' : 'button primary'}
                    disabled={saving}
                    onClick={() => updateMember({ following: !data.following })}
                  >
                    <Icon name={data.following ? 'minus' : 'plus'} />
                    {saving
                      ? tx('保存中…', 'Saving…')
                      : data.following
                        ? tx('取消关注', 'Unfollow')
                        : tx('关注', 'Follow')}
                  </button>
                ) : (
                  <a class="button" href={loginHref(`/community.html?lang=${language}${playerLink(playerId)}`)}>
                    {tx('登录后关注', 'Sign in to follow')}
                  </a>
                ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div class="lesson-bar">
            <h2>{tx('等级分榜', 'Contest ratings')}</h2>
            {mine ? (
              <a href={playerLink(mine.id)}>
                {tx('我的战绩', 'My results')} · {mine.rating} <Icon name="arrow-right" />
              </a>
            ) : (
              <a href="#practice-contests">
                {tx('查看赛程', 'Contests')}
                <Icon name="arrow-right" />
              </a>
            )}
          </div>
          <p class="community-hint">
            {tx('允许 AI 辅助 · 只统计已结算的计分周赛', 'AI allowed · Settled rated contests only')}
          </p>
          <RatingRules language={language} />
        </>
      )}
      {saveError && (
        <p class="community-notice" role="alert">
          {saveError}
        </p>
      )}
      {error && (
        <p class="community-notice" role="alert">
          {error}{' '}
          <button class="community-link" onClick={() => setRevision(value => value + 1)}>
            {tx('重新加载', 'Retry')}
          </button>
        </p>
      )}
      {!data && !error && (
        <p role="status">
          {memberPath ? tx('正在读取主页…', 'Loading profile…') : tx('正在读取等级分…', 'Loading ratings…')}
        </p>
      )}
      {data &&
        ('published' in data ? (
          <Member
            member={data}
            practice={practice}
            language={language}
            saving={saving}
            onVisibility={showSolved => updateMember({ showSolved })}
          />
        ) : 'player' in data ? (
          <Player language={language} data={data} />
        ) : players.length ? (
          <>
            <div class="lesson-bar rating-search">
              <input
                type="search"
                aria-label={tx('搜索选手', 'Search players')}
                placeholder={tx('搜索选手', 'Search players')}
                value={query}
                onInput={event => setQuery(event.currentTarget.value)}
              />
              {signed && !mine && <span>{tx('我还没有计分记录', 'No rated results yet')}</span>}
            </div>
            {shown.length ? (
              <RatingBoard language={language} players={shown} />
            ) : (
              <p class="community-empty">{tx('没有匹配的选手。', 'No matching players.')}</p>
            )}
          </>
        ) : (
          <p class="community-empty">{tx('暂无已结算的计分周赛。', 'No rated contests have settled yet.')}</p>
        ))}
    </section>
  );
}

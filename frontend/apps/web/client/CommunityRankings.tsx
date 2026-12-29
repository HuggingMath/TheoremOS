import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { researchStandings, type ResearchCategory } from './researchStandings';
import type {
  CommunityPlace,
  PracticeContributionFilter,
  ResearchContributors,
  ResearchCredit,
} from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { PracticeSeal } from './CommunityRewards';
import { researcherLink } from './ResearchProfile';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
type Call = <T>(path: string) => Promise<T>;
const translate = (language: Language) => (zh: string, en: string) => (language === 'zh' ? zh : en);
type Period = 'all' | 'week';
type Ranking = 'solved' | 'participation' | PracticeContributionFilter | ResearchCategory;

const isResearch = (key: Ranking) => key === 'arguments' || key === 'reviews' || key === 'verified';

export function boardHash(key: Ranking, period: Period) {
  if (key === 'solved') return period === 'week' ? '#practice-board-week' : '#practice-board';
  const scope = isResearch(key) ? 'research' : 'practice';
  const category = key === 'participation' || key === 'arguments' ? '' : '-' + key;
  return `#${scope}-contributors${category}${period === 'all' ? '-all' : ''}`;
}

export function useRankingData<Result>(language: Language, call: Call, path: string) {
  const tx = translate(language);
  const [data, setData] = useState<Result>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    call<Result>(`/api/community/${path}`)
      .then(result => {
        if (active) {
          setData(result);
          setError('');
        }
      })
      .catch(failure => {
        if (active) setError(localizeMessage((failure as Error).message));
      });
    return () => {
      active = false;
    };
  }, [call, path, revision]);
  const reload = () => setRevision(value => value + 1);
  const notice = error ? (
    <p role="alert">
      {error}{' '}
      <button class="community-link" onClick={reload}>
        {tx('重试', 'Retry')}
      </button>
    </p>
  ) : (
    !data && <p role="status">{tx('正在读取…', 'Loading…')}</p>
  );
  return { data, notice, reload };
}

type HeaderProps = {
  language: Language;
  ranking: Ranking;
  period: Period;
  title: string;
  signed: boolean;
  canSwitch?: boolean;
  contributors?: boolean;
  me?: CommunityPlace & { problems: number };
  children?: ComponentChildren;
  refresh: () => void;
};

export function RankingsHeader({
  language,
  ranking,
  title,
  signed,
  canSwitch,
  contributors,
  period,
  me,
  refresh,
  children,
}: HeaderProps) {
  const tx = translate(language);
  const research = isResearch(ranking);
  const tabs: [Ranking, string][] = research
    ? [
        ['arguments', tx('公开推导', 'Arguments')],
        ['reviews', tx('评议与复核', 'Peer review')],
        ['verified', tx('引理首证', 'First proofs')],
      ]
    : [
        ['solved', tx('解题榜', 'Solves')],
        ['participation', tx('参与榜', 'Overall')],
        ['liked', tx('获赞榜', 'Likes')],
        ['solutions', tx('题解榜', 'Solutions')],
        ['discussions', tx('讨论榜', 'Threads')],
        ['published', tx('出题榜', 'Authors')],
      ];
  const lead = (row: NonNullable<HeaderProps['me']>) => {
    const count = row.problems;
    const gap = row.ahead && row.ahead.problems - count;
    if (row.ahead && gap) {
      if (ranking === 'verified')
        return tx(
          `距第 ${row.ahead.rank} 名还差 ${gap} 条引理`,
          `${gap} more ${gap === 1 ? 'lemma' : 'lemmas'} to tie #${row.ahead.rank}`,
        );
      return ranking === 'liked'
        ? tx(
            `再有 ${gap} 题获赞，追平第 ${row.ahead.rank} 名`,
            `Likes on ${gap} more ${gap === 1 ? 'problem' : 'problems'} to tie #${row.ahead.rank}`,
          )
        : tx(
            `距第 ${row.ahead.rank} 名还差 ${gap} 题`,
            `${gap} more ${gap === 1 ? 'problem' : 'problems'} to tie #${row.ahead.rank}`,
          );
    }
    if (ranking === 'verified')
      return tx(`首证 ${count} 条引理，位居榜首`, `Leading with ${count} ${count === 1 ? 'lemma' : 'lemmas'}`);
    return tx(`共 ${count} 题，位居榜首`, `Leading with ${count} ${count === 1 ? 'problem' : 'problems'}`);
  };
  const jump = () => {
    const anchor = document.querySelector<HTMLAnchorElement>('.contributor-board tr.is-mine a');
    anchor?.focus({ preventScroll: true });
    anchor?.scrollIntoView({ block: 'center' });
  };
  return (
    <>
      <a class="ranking-back" href={research ? '#research' : '#practice'}>
        <Icon name="arrow-left" />
        {research ? tx('开放研究', 'Research') : tx('练习题库', 'Practice library')}
      </a>
      <header class="contributor-summary">
        <h2>{title}</h2>
        <div class="contributor-goal" aria-live="polite">
          {!signed ? (
            <a href={loginHref(`/community.html?lang=${language}${boardHash(ranking, period)}`)}>
              {tx('登录查看我的排名', 'Sign in for your rank')}
            </a>
          ) : me ? (
            <span>
              <button type="button" onClick={jump}>
                {tx('我的排名', 'Your rank')} <strong>#{me.rank}</strong>
                <Icon name="arrow-down" />
              </button>{' '}
              <small>{lead(me)}</small>
            </span>
          ) : (
            children
          )}
        </div>
      </header>
      {canSwitch && (
        <nav class="ranking-domains" aria-label={tx('排行榜范围', 'Ranking scope')}>
          <a href={boardHash(research ? 'solved' : ranking, period)} aria-current={!research ? 'true' : undefined}>
            <PracticeSeal />
            <span>
              {tx('练习题', 'Practice')}
              <small>{tx('个人首过与社区贡献', 'First solves and contributions')}</small>
            </span>
            <Icon name={research ? 'arrow-up-right' : 'check'} />
          </a>
          <a href={boardHash(research ? ranking : 'arguments', period)} aria-current={research ? 'true' : undefined}>
            <span class="research-orbit" aria-hidden="true">
              {Array.from({ length: 4 }, (_, i) => (
                <i key={i} style={{ transform: `rotate(${i * 45}deg)` }} />
              ))}
            </span>
            <span>
              {tx('未解难题', 'Open problems')}
              <small>{tx('公开推导、同行评议与引理首证', 'Arguments, reviews and lemmas')}</small>
            </span>
            <Icon name={research ? 'check' : 'arrow-up-right'} />
          </a>
        </nav>
      )}
      <div class="contributor-tools">
        {(ranking !== 'solved' || contributors) && (
          <div class="contributor-views" role="group" aria-label={tx('榜单类型', 'Ranking type')}>
            {tabs.map(([key, label]) => (
              <a key={key} href={boardHash(key, period)} aria-current={ranking === key ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </div>
        )}
        <div class="lesson-controls" role="group" aria-label={tx('统计时段', 'Time range')}>
          {(['week', 'all'] as const).map(key => (
            <button
              key={key}
              class="button"
              aria-pressed={period === key}
              onClick={() => {
                location.hash = boardHash(ranking, key);
              }}
            >
              {key === 'all' ? tx('累计', 'All time') : tx('最近 7 天', 'Last 7 days')}
            </button>
          ))}
        </div>
        <button class="community-link" aria-label={tx('刷新排行榜', 'Refresh rankings')} onClick={refresh}>
          <Icon name="refresh-cw" />
        </button>
      </div>
    </>
  );
}

export function RankPlace({ rank }: { rank: number }) {
  return (
    <span class="contributor-place" data-place={rank <= 3 ? rank : undefined}>
      {rank}
    </span>
  );
}

type Evidence = ReturnType<typeof researchStandings>[number]['entries'][number];

function ResearchEvidence({ entry, language }: { entry: Evidence; language: Language }) {
  const tx = translate(language);
  const { item, problem, href } = entry;
  const labels: Record<Exclude<ResearchCredit['kind'], 'verified'>, string> = {
    approach: tx('证明路线', 'Approach'),
    lemma: tx('候选引理', 'Proposed lemma'),
    joint: tx('合著手稿', 'Joint work'),
    review: tx('公开评议', 'Review'),
    check: tx('独立复核', 'Check'),
    step: tx('推导', 'Derivation'),
    gap: tx('论证缺口', 'Proof gap'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
  };
  if (item.kind === 'verified') {
    const title = language === 'en' ? (item.englishTitle ?? item.title) : item.title;
    return (
      <a href={href} title={title}>
        <span>{item.taskId}</span> <bdi>{title}</bdi>
        <small>{problem.title[language]}</small>
      </a>
    );
  }
  return (
    <a href={href}>
      <span>{labels[item.kind]}</span> <bdi>{problem.title[language]}</bdi>
    </a>
  );
}

type ResearchProps = {
  language: Language;
  call: Call;
  signed: boolean;
  canSwitch: boolean;
  ranking: ResearchCategory;
  period: Period;
};

export function ResearchBoard({ language, call, signed, canSwitch, ranking, period }: ResearchProps) {
  const tx = translate(language);
  const { data, notice, reload } = useRankingData<ResearchContributors>(language, call, 'research/contributors');
  const rows = useMemo(() => (data ? researchStandings(data, ranking, period) : []), [data, ranking, period]);
  const [expanded, setExpanded] = useState<string>();
  const [limit, setLimit] = useState(5);
  const selected = {
    arguments: {
      title: tx('研究贡献榜', 'Research contributions'),
      join: tx('公开一条推导即可上榜', 'Share a public argument to join'),
      latest: tx('最近的推导', 'Latest contribution'),
      total: tx('参与问题数', 'Problems'),
      rule: tx(
        '按参与推导的难题数排名。同一题的多条推导、引理、缺口和反例只计一次。',
        'Each open problem counts once per contributor, including joint work, gaps and proposed counterexamples.',
      ),
      empty: tx('这段时间还没有公开推导。', 'No public arguments in this period.'),
    },
    reviews: {
      title: tx('同行评议榜', 'Peer review'),
      join: tx('完成一次评议或独立复核即可上榜', 'Complete a review or check to join'),
      latest: tx('最近的评议或复核', 'Latest review or check'),
      total: tx('评议问题数', 'Problems'),
      rule: tx(
        '按公开评议或完成独立复核的未解难题数排名。同题多次评议只计一次。',
        'Ranked by distinct open problems with a published peer review or completed independent check.',
      ),
      empty: tx('这段时间还没有公开评议或独立复核。', 'No public reviews or independent checks in this period.'),
    },
    verified: {
      title: tx('引理首证榜', 'First lemma proofs'),
      join: tx('率先证明一条研究引理即可上榜', 'Be the first to prove a lemma to join'),
      latest: tx('最近核验的引理', 'Latest verified lemma'),
      total: tx('首证引理数', 'Lemmas'),
      rule: tx(
        '每条引理只奖励首份通过 Lean 核验的证明。核验仅覆盖该引理，所属难题仍然开放。',
        'Only the first Lean-verified proof of each lemma counts. The parent problem remains open.',
      ),
      empty: tx('这段时间还没有通过 Lean 核验的引理首证。', 'No first proofs verified by Lean in this period.'),
    },
  }[ranking];
  const hasOlder = period === 'week' && !rows.length && data && researchStandings(data, ranking, 'all').length > 0;
  useLayoutEffect(() => setExpanded(undefined), [ranking, period]);
  const me = rows.find(row => row.mine);
  return (
    <section class="contributor-board research-ranking" data-ranking={ranking}>
      <RankingsHeader
        language={language}
        ranking={ranking}
        title={selected.title}
        signed={signed}
        canSwitch={canSwitch}
        period={period}
        me={me}
        refresh={() => {
          setExpanded(undefined);
          reload();
        }}
      >
        {!notice && rows.length > 0 && (
          <a href="#research">
            {selected.join} <Icon name="arrow-up-right" />
          </a>
        )}
      </RankingsHeader>
      <p class="rank-criterion">{selected.rule}</p>
      {notice ||
        (rows.length ? (
          <>
            <table aria-label={selected.title}>
              <thead>
                <tr>
                  <th scope="col">{tx('名次', 'Rank')}</th>
                  <th scope="col">{tx('研究者', 'Researcher')}</th>
                  <th scope="col" class="contributor-latest">
                    {selected.latest}
                  </th>
                  <th scope="col">{selected.total}</th>
                </tr>
              </thead>
              {rows.map(row => {
                const open = expanded === row.playerId;
                const detail = tx(
                  `${row.name} 的研究记录，${row.problems} 项`,
                  `Research record for ${row.name}, ${row.problems} ${row.problems === 1 ? 'entry' : 'entries'}`,
                );
                return (
                  <tbody key={row.playerId}>
                    <tr class={row.mine ? 'is-mine' : ''}>
                      <td>
                        <RankPlace rank={row.rank} />
                      </td>
                      <th scope="row">
                        <a href={researcherLink(row.playerId)}>
                          <bdi>{row.name}</bdi>
                        </a>
                        {row.mine && <small>{tx('我', 'You')}</small>}
                      </th>
                      <td class="contributor-latest">
                        <ResearchEvidence entry={row.entries[0]!} language={language} />
                      </td>
                      <td class="contributor-total">
                        <button
                          aria-label={detail}
                          aria-expanded={open}
                          onClick={() => {
                            setExpanded(open ? undefined : row.playerId);
                            setLimit(5);
                          }}
                        >
                          <strong>{row.problems}</strong>
                          <Icon name={open ? 'chevron-up' : 'chevron-down'} />
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr class="contributor-expanded">
                        <td colSpan={4}>
                          <div class="contributor-details">
                            {row.entries.slice(0, limit).map(entry => (
                              <div class="contribution-item" key={entry.href}>
                                <ResearchEvidence entry={entry} language={language} />
                                <time dateTime={entry.item.createdAt}>
                                  {new Date(entry.item.createdAt).toLocaleDateString(language)}
                                </time>
                              </div>
                            ))}
                            {limit < row.entries.length && (
                              <button class="community-link" onClick={() => setLimit(limit + 5)}>
                                {tx('显示更多', 'Show more')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
            </table>
            {rows.length >= 50 && (
              <p class="lesson-meta">{tx('显示前 50 名及本人。', 'Showing the top 50 ranks and your own.')}</p>
            )}
          </>
        ) : (
          <div class="community-empty">
            <p>{selected.empty}</p>
            <a class="community-link" href={hasOlder ? boardHash(ranking, 'all') : '#research'}>
              {hasOlder ? tx('查看累计排名', 'See all time') : tx('查看开放问题', 'Browse open problems')}{' '}
              <Icon name="arrow-right" />
            </a>
          </div>
        ))}
    </section>
  );
}

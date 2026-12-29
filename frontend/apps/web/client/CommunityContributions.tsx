import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { practiceDifficulties } from '../communityTypes';
import type {
  PracticeContributionFilter,
  PracticeContributionPage,
  PracticeContributors,
  PracticeContributor,
  PracticeDraft,
  PracticeFields,
  PracticeOverview,
  PracticeReport,
  PracticeStandings,
} from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { playerLink } from './CommunityRatings';
import { PracticeSeal } from './CommunityRewards';
import { Icon } from './ui/Icon';

type Common = {
  language: 'zh' | 'en';
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
};
const translate = (language: Common['language']) => (zh: string, en: string) => (language === 'zh' ? zh : en);
const message = (error: unknown) => localizeMessage((error as Error).message);
const endpoint = '/api/community/practice';
const draftsEndpoint = `${endpoint}/drafts`;
const checking = (draft?: PracticeDraft) => draft?.check?.status === 'queued' || draft?.check?.status === 'checking';

type BoardProps = Common & { signed: boolean; handle?: string };
type Period = 'all' | 'week';
type Ranking = 'participation' | PracticeContributionFilter;
const boardHash = (ranking: Ranking, period: Period) =>
  `#practice-contributors${ranking === 'participation' ? '' : `-${ranking}`}${period === 'all' ? '-all' : ''}`;

function contributionBoards(language: Common['language'], period: Period) {
  const tx = translate(language);
  return [
    {
      key: 'participation',
      label: tx('参与榜', 'Overall'),
      title: tx('贡献排行榜', 'Contributor rankings'),
      detail: tx('贡献明细', 'Contributions'),
      total: tx('参与题数', 'Problems'),
      join: tx('参与 1 道题即可上榜', 'Contribute to one problem to join'),
      empty: tx('这段时间还没有公开贡献。', 'No public contributions in this period.'),
      href: '#practice',
      action: tx('选题参与讨论', 'Pick a problem to discuss'),
      rule: tx(
        '每题只计一次，回复计入讨论。题数相同则并列。',
        'Each public problem counts once. Replies count as discussion. Equal totals share a rank.',
      ),
    },
    {
      key: 'liked',
      label: tx('获赞榜', 'Likes'),
      title: tx('获赞排行榜', 'Most liked contributors'),
      detail: tx('获赞明细', 'Liked posts'),
      total: tx('获赞题数', 'Liked problems'),
      join: tx('收到他人的赞即可上榜', 'Earn a like to join the board'),
      empty: tx('这段时间发布的题解和讨论还没有收到赞。', 'No posts from this period have likes yet.'),
      href: boardHash('participation', period),
      action: tx('查看参与榜', 'See participation'),
      rule: tx(
        '按发帖时间筛选。同一题获赞只计一次，回复计入讨论，点赞人数按账号去重。',
        'Each problem with a liked post counts once, by post date. Replies count as discussion. Each supporter counts once.',
      ),
    },
    {
      key: 'solutions',
      label: tx('题解榜', 'Solutions'),
      title: tx('题解排行榜', 'Solution authors'),
      detail: tx('题解明细', 'Solutions'),
      latest: tx('最新题解', 'Latest solution'),
      total: tx('讲解题数', 'Explained'),
      join: tx('公开发布一篇题解即可上榜', 'Publish a solution to join'),
      empty: tx('这段时间还没有公开题解。', 'No solutions published in this period.'),
      href: '#practice',
      action: tx('选题写题解', 'Pick a problem to explain'),
      rule: tx(
        '同一题的多篇题解只计一次。题解下的回复计入讨论榜。',
        'Multiple solutions to one problem count once. Replies count toward the discussion ranking.',
      ),
    },
    {
      key: 'discussions',
      label: tx('讨论榜', 'Threads'),
      title: tx('讨论排行榜', 'Discussion leaders'),
      detail: tx('讨论明细', 'Discussions'),
      latest: tx('最新讨论', 'Latest discussion'),
      total: tx('讨论题数', 'Discussed'),
      join: tx('发起讨论或回复即可上榜', 'Start a discussion or reply to join'),
      empty: tx('这段时间还没有讨论或回复。', 'No discussions or replies in this period.'),
      href: '#practice',
      action: tx('选题参与讨论', 'Pick a problem to discuss'),
      rule: tx(
        '发起讨论、回复讨论或回复题解都算参与讨论。同一题只计一次。',
        'Discussions and replies, including replies to solutions, count once per problem.',
      ),
    },
    {
      key: 'published',
      label: tx('出题榜', 'Authors'),
      title: tx('出题排行榜', 'Problem authors'),
      detail: tx('出题明细', 'Problems published'),
      latest: tx('最新出题', 'Latest problem'),
      total: tx('出题数', 'Published'),
      join: tx('发布一道新题即可上榜', 'Publish a problem to join'),
      empty: tx('这段时间还没有新题发布。', 'No problems published in this period.'),
      href: '#practice-new',
      action: tx('发布一道新题', 'Publish a problem'),
      rule: tx(
        '按发布时间统计仍在公开的题目。草稿和已撤下的题目不计入。',
        'Only public problems count, by publication date. Drafts and withdrawn problems are excluded.',
      ),
    },
  ] as const;
}

function usePracticeData<Result>(language: Common['language'], call: Common['call'], path: string) {
  const tx = translate(language);
  const [data, setData] = useState<Result>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    call<Result>(`${endpoint}/${path}`)
      .then(result => {
        if (active) {
          setData(result);
          setError('');
        }
      })
      .catch(failure => {
        if (active) setError(message(failure));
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

function PeriodPicker({
  language,
  period,
  setPeriod,
}: {
  language: Common['language'];
  period: Period;
  setPeriod: (period: Period) => void;
}) {
  const tx = translate(language);
  return (
    <div class="lesson-controls" role="group" aria-label={tx('统计时段', 'Time range')}>
      {(['all', 'week'] as const).map(key => (
        <button key={key} class="button" aria-pressed={period === key} onClick={() => setPeriod(key)}>
          {key === 'all' ? tx('累计', 'All time') : tx('最近 7 天', 'Last 7 days')}
        </button>
      ))}
    </div>
  );
}

function contributionLabels(language: Common['language']) {
  const tx = translate(language);
  return [
    ['published', tx('出题', 'Authored')],
    ['solutions', tx('题解', 'Solutions')],
    ['discussions', tx('讨论', 'Discussions')],
  ] as const;
}

type Problems = PracticeOverview['problems'];

function ContributionDetails({
  language,
  call,
  player,
  period,
  ranking,
  titles,
}: Common & {
  player: PracticeContributor;
  period: Period;
  ranking: Ranking;
  titles: ReadonlyMap<string, string>;
}) {
  const tx = translate(language);
  const [page, setPage] = useState(1);
  const { data, notice } = usePracticeData<PracticeContributionPage>(
    language,
    call,
    `contributors/${player.playerId}/${period}/${page}${ranking === 'participation' ? '' : `/${ranking}`}`,
  );
  const categories = contributionLabels(language);
  return (
    <div class="contributor-details" aria-live="polite">
      {notice ||
        (data && (
          <>
            {data.items.length === 0 && (
              <p>
                {ranking === 'liked'
                  ? tx('这段时间已没有获赞的帖子。', 'No liked posts remain for this period.')
                  : tx('这段时间还没有公开贡献。', 'No public contributions in this period.')}
              </p>
            )}
            {data.items.map(item => {
              const href = `#problem-${item.taskId}`;
              const date = new Date(item.createdAt);
              return (
                <div class="contribution-item" key={item.taskId}>
                  <a href={href}>
                    <span>{item.taskId}</span> <bdi>{titles.get(item.taskId)}</bdi>
                  </a>
                  <div>
                    {categories.map(([key, label]) => {
                      const target = item[key];
                      const likes = key !== 'published' && item.likes?.[key];
                      return (
                        target && (
                          <a key={key} href={target === true ? href : `${href}-${target}`}>
                            {label}
                            {likes && (
                              <span
                                class="contribution-likes"
                                aria-label={tx(`${likes} 个赞`, `${likes} ${likes === 1 ? 'like' : 'likes'}`)}
                              >
                                <Icon name="thumbs-up" />
                                {likes}
                              </span>
                            )}
                          </a>
                        )
                      );
                    })}
                  </div>
                  <time dateTime={item.createdAt} title={date.toLocaleString(language)}>
                    {date.toLocaleDateString(language)}
                  </time>
                </div>
              );
            })}
            {data.pages > 1 && (
              <div class="contribution-pages">
                <button
                  class="community-link"
                  aria-label={tx('上一页', 'Previous page')}
                  disabled={data.page === 1}
                  onClick={() => setPage(data.page - 1)}
                >
                  <Icon name="chevron-left" />
                </button>
                {data.page} / {data.pages}
                <button
                  class="community-link"
                  aria-label={tx('下一页', 'Next page')}
                  disabled={data.page === data.pages}
                  onClick={() => setPage(data.page + 1)}
                >
                  <Icon name="chevron-right" />
                </button>
              </div>
            )}
          </>
        ))}
    </div>
  );
}

export function ContributorBoard({
  language,
  call,
  signed,
  problems,
  view = 'contributors',
}: BoardProps & { problems: Problems; view?: string }) {
  const tx = translate(language);
  const period = view.endsWith('-all') ? 'all' : 'week';
  const boards = contributionBoards(language, period);
  const selected = boards.find(item => item.key === view.split('-')[1]) ?? boards[0];
  const { key: ranking, title, detail: detailLabel } = selected;
  const liked = ranking === 'liked';
  const [expanded, setExpanded] = useState<string>();
  const { data, notice, reload } = usePracticeData<PracticeContributors>(language, call, 'contributors');
  const standings = ranking === 'participation' ? data : data?.[ranking];
  const rows = standings?.[period] ?? [];
  useLayoutEffect(() => setExpanded(undefined), [view]);
  const myLink = useRef<HTMLAnchorElement>(null);
  const me = rows.find(row => row.mine);
  const titles = useMemo(
    () => new Map(problems.map(problem => [problem.id, problem.title[language]])),
    [problems, language],
  );
  const suggestions = liked ? data?.next : standings?.next;
  const next = signed && !notice ? suggestions?.[period] : undefined;
  const task = next && titles.get(next.taskId);
  const actions = {
    reply: {
      icon: 'message-circle-question',
      reason: tx('暂无回复', 'No replies yet'),
      label: tx('查看讨论', 'Open thread'),
      suffix: next?.kind === 'reply' ? `-${next.postId}` : '',
    },
    solution: {
      icon: 'book-open',
      reason: tx('还没有题解', 'No solution yet'),
      label: tx('写首篇题解', 'Write a solution'),
      suffix: '-solution',
    },
    challenge: {
      icon: 'trophy',
      reason: tx('每日挑战', 'Daily challenge'),
      label: tx('挑战后写题解', 'Solve and share'),
      suffix: '',
    },
  } as const;
  const action = next && actions[next.kind];
  const lead = (row: PracticeContributor) => {
    if (row.ahead) {
      const gap = row.ahead.problems - row.problems;
      return liked
        ? tx(
            `再有 ${gap} 题获赞，追平第 ${row.ahead.rank} 名`,
            `Likes on ${gap} more ${gap === 1 ? 'problem' : 'problems'} to tie #${row.ahead.rank}`,
          )
        : tx(
            `距第 ${row.ahead.rank} 名还差 ${gap} 题`,
            `${gap} more ${gap === 1 ? 'problem' : 'problems'} to tie #${row.ahead.rank}`,
          );
    }
    const count = `${row.problems} ${row.problems === 1 ? 'problem' : 'problems'}`;
    return liked
      ? tx(`${row.problems} 题获赞，位居榜首`, `Leading with likes on ${count}`)
      : tx(`共 ${row.problems} 题，位居榜首`, `Leading with ${count}`);
  };
  const goal = () => {
    if (!signed)
      return (
        <a href={loginHref(`/community.html?lang=${language}${boardHash(ranking, period)}`)}>
          {tx('登录查看我的排名', 'Sign in for your rank')}
        </a>
      );
    if (notice) return null;
    if (!me) {
      if (!rows.length) return null;
      return task || liked ? <span>{selected.join}</span> : <a href={selected.href}>{selected.join}</a>;
    }
    const jumpToRank = () => {
      myLink.current?.focus({ preventScroll: true });
      myLink.current?.scrollIntoView({ block: 'center' });
    };
    return (
      <span>
        <button type="button" onClick={jumpToRank}>
          {tx('我的排名', 'Your rank')} <strong>#{me.rank}</strong>
          <Icon name="arrow-down" />
        </button>{' '}
        <small>{lead(me)}</small>
      </span>
    );
  };
  const categories = liked
    ? ([
        ['solutions', tx('题解', 'Solutions')],
        ['discussions', tx('讨论', 'Discussions')],
        ['supporters', tx('点赞人数', 'Supporters')],
      ] as const)
    : contributionLabels(language);
  const latestLabel = 'latest' in selected ? selected.latest : undefined;
  return (
    <section class="contributor-board" data-ranking={ranking}>
      <header class="contributor-summary">
        <h2>
          <PracticeSeal />
          {title}
        </h2>
        <div class="contributor-goal" aria-live="polite">
          {goal()}
        </div>
      </header>
      <div class="contributor-tools">
        <div class="contributor-views" role="group" aria-label={tx('榜单类型', 'Ranking type')}>
          {boards.map(({ key, label }) => (
            <a key={key} href={boardHash(key, period)} aria-current={ranking === key ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </div>
        <PeriodPicker
          language={language}
          period={period}
          setPeriod={key => {
            location.hash = boardHash(ranking, key);
          }}
        />
        <button
          class="community-link"
          aria-label={tx('刷新排行榜', 'Refresh rankings')}
          onClick={() => {
            setExpanded(undefined);
            reload();
          }}
        >
          <Icon name="refresh-cw" />
        </button>
      </div>
      {action && next && task && (
        <a class="contributor-next" href={`#problem-${next.taskId}${action.suffix}`}>
          <Icon name={action.icon} />
          <span>{action.reason}</span>
          <strong>
            <span>{next.taskId}</span> <bdi>{task}</bdi>
          </strong>
          <span>
            {action.label} <Icon name="arrow-right" />
          </span>
        </a>
      )}
      {notice ||
        (rows.length ? (
          <>
            <table aria-label={title}>
              <thead>
                <tr>
                  <th scope="col">{tx('名次', 'Rank')}</th>
                  <th scope="col">{tx('贡献者', 'Contributor')}</th>
                  {latestLabel ? (
                    <th scope="col" class="contributor-latest">
                      {latestLabel}
                    </th>
                  ) : (
                    categories.map(([key, label]) => (
                      <th scope="col" class="contributor-stat" key={key}>
                        {label}
                      </th>
                    ))
                  )}
                  <th scope="col">{selected.total}</th>
                </tr>
              </thead>
              {rows.map(row => {
                const open = expanded === row.playerId;
                const label = tx(
                  `${row.name} 的${detailLabel}，${row.problems} 题`,
                  `${detailLabel} by ${row.name}, ${row.problems} ${row.problems === 1 ? 'problem' : 'problems'}`,
                );
                return (
                  <tbody key={row.playerId}>
                    <tr class={row.mine ? 'is-mine' : ''}>
                      <td>
                        <span class="contributor-place" data-place={row.rank <= 3 ? row.rank : undefined}>
                          {row.rank}
                        </span>
                      </td>
                      <th scope="row">
                        <a href={playerLink(row.playerId)} ref={row.mine ? myLink : undefined}>
                          <bdi>{row.name}</bdi>
                        </a>
                        {row.mine && <small>{tx('我', 'You')}</small>}
                      </th>
                      {row.latest ? (
                        <td class="contributor-latest">
                          <a href={`#problem-${row.latest.taskId}${row.latest.postId ? `-${row.latest.postId}` : ''}`}>
                            <span>{row.latest.taskId}</span> <bdi>{titles.get(row.latest.taskId)}</bdi>
                          </a>
                        </td>
                      ) : (
                        categories.map(([key, label]) => (
                          <td key={key} class="contributor-stat">
                            <span>{label} </span>
                            {row[key]}
                          </td>
                        ))
                      )}
                      <td class="contributor-total">
                        <button
                          aria-expanded={open}
                          aria-label={label}
                          title={label}
                          onClick={() => setExpanded(open ? undefined : row.playerId)}
                        >
                          <strong>{row.problems}</strong>
                          <Icon name={open ? 'chevron-up' : 'chevron-down'} />
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr class="contributor-expanded">
                        <td colSpan={latestLabel ? 4 : 6}>
                          <ContributionDetails
                            language={language}
                            call={call}
                            player={row}
                            period={period}
                            ranking={ranking}
                            titles={titles}
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
            </table>
            <p class="lesson-meta">
              {selected.rule}
              {rows.length >= 50 && tx(' 显示前 50 名及本人。', ' Showing the top 50 ranks and your own.')}
            </p>
          </>
        ) : (
          <div class="community-empty">
            <p>{selected.empty}</p>
            {!task && (
              <a class="community-link" href={selected.href}>
                {selected.action} <Icon name="arrow-right" />
              </a>
            )}
          </div>
        ))}
    </section>
  );
}

export function PracticeBoard({ language, call, signed, handle }: BoardProps) {
  const tx = translate(language);
  const [period, setPeriod] = useState<Period>('all');
  const { data, notice } = usePracticeData<PracticeStandings>(language, call, 'standings');
  return (
    <section class="lesson-standings">
      <div class="lesson-intro">
        <div>
          <h2>{tx('精选练习榜', 'Featured standings')}</h2>
          <p class="lesson-meta">
            {tx(
              '按首次通过的精选题数排名，允许 AI 辅助。',
              'Ranked by first solves of featured problems. AI assistance allowed.',
            )}
          </p>
        </div>
        <PeriodPicker language={language} period={period} setPeriod={setPeriod} />
      </div>
      {signed && !handle && (
        <p class="community-notice">
          <a href="#join">{tx('设置公开名称后进入练习榜', 'Set a public handle to appear in the standings')}</a>
        </p>
      )}
      {notice ||
        (data && data[period].length ? (
          <table>
            <thead>
              <tr>
                <th>{tx('名次', 'Rank')}</th>
                <th>{tx('解题者', 'Solver')}</th>
                <th>{tx('通过题数', 'Solved')}</th>
              </tr>
            </thead>
            <tbody>
              {data[period].map(row => (
                <tr key={row.name} class={row.mine ? 'is-mine' : ''}>
                  <td>#{row.rank}</td>
                  <td>
                    {row.playerId ? (
                      <a class="community-link" href={playerLink(row.playerId)}>
                        {row.name}
                      </a>
                    ) : (
                      row.name
                    )}{' '}
                    {row.mine && <small>{tx('我', 'You')}</small>}
                  </td>
                  <td>{row.solved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p class="community-empty">
            {tx('本时段还没有公开的通过记录。', 'No public solves for this period.')}{' '}
            <a href="#practice">{tx('去练习', 'Practice')}</a>
          </p>
        ))}
    </section>
  );
}

export function ContributionActions({
  problem,
  language,
  call,
  admin,
  signed,
  refresh,
}: Common & {
  problem: PracticeOverview['problems'][number];
  admin?: boolean;
  signed: boolean;
  refresh: () => void;
}) {
  const tx = translate(language);
  const info = problem.contribution!;
  const [mode, setMode] = useState<'report' | 'withdraw'>();
  const [reason, setReason] = useState<PracticeReport>('statement');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const reasons: Record<PracticeReport, string> = {
    statement: tx('题意不符', 'Statement mismatch'),
    duplicate: tx('重复题目', 'Duplicate'),
    rights: tx('来源或许可', 'Source or license'),
    other: tx('其他问题', 'Other'),
  };
  const act = async (action: 'copy' | 'report' | 'withdraw' | 'feature') => {
    setBusy(true);
    setNotice('');
    try {
      if (action === 'copy') {
        await navigator.clipboard.writeText(location.href);
        setNotice(tx('链接已复制', 'Link copied'));
        return;
      }
      await call(
        `${endpoint}/${problem.id}/${action}`,
        action === 'feature' ? { featured: !info.featured } : action === 'report' ? { reason } : {},
      );
      setMode(undefined);
      if (action === 'withdraw') location.hash = info.mine ? 'practice-mine' : 'practice-shared';
      if (action === 'report') setNotice(tx('举报已送达维护者。', 'Report sent to moderators.'));
      refresh();
    } catch (failure) {
      setNotice(action === 'copy' ? location.href : message(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="lesson-actions">
      <div class="lesson-bar">
        <span>
          {info.authorId ? (
            <a class="community-link" href={playerLink(info.authorId)}>
              @{info.author}
            </a>
          ) : (
            `@${info.author}`
          )}{' '}
          · {tx('作者自估', 'Author estimate')} {problem.calibration?.baseline ?? problem.difficulty} ·{' '}
          {tx(`${problem.solvers} 人通过`, `${problem.solvers} solvers`)}
        </span>
        <div class="lesson-controls">
          <button class="community-link" disabled={busy} onClick={() => act('copy')}>
            <Icon name="copy" />
            {tx('复制链接', 'Copy link')}
          </button>
          {info.mine && (
            <a href={`#practice-edit-${problem.id}`}>
              <Icon name="square-pen" />
              {tx('编辑题面', 'Edit')}
            </a>
          )}
          {!info.mine &&
            (signed ? (
              <button class="community-link" disabled={busy || info.reported} onClick={() => setMode('report')}>
                {info.reported ? tx('已举报', 'Reported') : tx('举报', 'Report')}
              </button>
            ) : (
              <a href={loginHref(`/community.html?lang=${language}#problem-${problem.id}`)}>
                {tx('登录举报', 'Sign in to report')}
              </a>
            ))}
          {admin && (
            <button class="community-link" disabled={busy} onClick={() => act('feature')}>
              {info.featured ? tx('移出精选', 'Unfeature') : tx('加入精选', 'Feature')}
            </button>
          )}
          {(info.mine || admin) && (
            <button class="community-link" disabled={busy} onClick={() => setMode('withdraw')}>
              {tx('撤下', 'Withdraw')}
            </button>
          )}
        </div>
      </div>
      {!!info.reports?.length && (
        <p class="community-notice">
          {tx('举报记录', 'Reports')} · {info.reports.map(entry => reasons[entry]).join(' / ')}
        </p>
      )}
      {mode && (
        <div class="lesson-controls">
          {mode === 'report' ? (
            <select
              aria-label={tx('举报原因', 'Reason')}
              value={reason}
              onChange={event => setReason(event.currentTarget.value as PracticeReport)}
            >
              {Object.entries(reasons).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          ) : (
            <span>
              {tx('撤下后将停止提交并移出榜单。', 'This closes submissions and removes the problem from standings.')}
            </span>
          )}
          <button class="button primary" disabled={busy} onClick={() => act(mode)}>
            {mode === 'report' ? tx('提交举报', 'Send report') : tx('确认撤下', 'Confirm withdrawal')}
          </button>
          <button class="community-link" onClick={() => setMode(undefined)}>
            {tx('取消', 'Cancel')}
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

type StudioProps = Common & { view: string; checker: boolean; handle?: string; refresh: () => void };
export function AuthorStudio(props: StudioProps) {
  const { language, view, call } = props;
  const tx = translate(language);
  const [drafts, setDrafts] = useState<PracticeDraft[]>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (view === 'new') return;
    let active = true;
    call<{ drafts: PracticeDraft[] }>(draftsEndpoint)
      .then(result => {
        if (active) {
          setDrafts(result.drafts);
          setError('');
        }
      })
      .catch(failure => {
        if (active) setError(message(failure));
      });
    return () => {
      active = false;
    };
  }, [view, call, revision]);
  if (view === 'new') return <ProblemForm {...props} />;
  if (error)
    return (
      <p role="alert">
        {error}{' '}
        <button class="community-link" onClick={() => setRevision(value => value + 1)}>
          {tx('重试', 'Retry')}
        </button>
      </p>
    );
  if (!drafts) return <p role="status">{tx('正在读取草稿…', 'Loading drafts…')}</p>;
  if (view.startsWith('edit-')) {
    const draft = drafts.find(item => item.id === view.slice(5));
    return draft && !draft.contestId && draft.status !== 'withdrawn' ? (
      <ProblemForm {...props} initial={draft} />
    ) : (
      <p role="alert">{tx('没有可编辑的题目。', 'Problem unavailable.')}</p>
    );
  }
  const labels = {
    draft: tx('草稿', 'Draft'),
    published: tx('已发布', 'Published'),
    withdrawn: tx('已撤下', 'Withdrawn'),
  };
  return (
    <section class="lesson-mine">
      <div class="lesson-intro">
        <h2>{tx('我的出题', 'My problems')}</h2>
      </div>
      {!drafts.length && (
        <p class="community-empty">
          {tx('还没有草稿或已发布的题目。', 'No drafts or published problems yet.')}{' '}
          <a href="#practice-new">{tx('创建第一题', 'Create your first problem')}</a>
        </p>
      )}
      {drafts.map(draft => (
        <div class="lesson-bar" key={draft.id}>
          <span>
            {draft.contestId ? tx('赛题已锁定', 'Contest locked') : labels[draft.status]} · {draft.id}
          </span>
          <strong>{draft.title || tx('未命名', 'Untitled')}</strong>
          <time dateTime={draft.updatedAt}>{new Date(draft.updatedAt).toLocaleDateString(language)}</time>
          {draft.contestId ? (
            <a href={`#practice-contest-${draft.contestId}`}>
              {tx('查看周赛', 'View contest')} <Icon name="arrow-right" />
            </a>
          ) : (
            draft.status !== 'withdrawn' && (
              <a href={draft.status === 'draft' ? `#practice-edit-${draft.id}` : `#problem-${draft.id}`}>
                {draft.status === 'draft' ? tx('继续编辑', 'Edit draft') : tx('查看题目', 'View problem')}
                <Icon name="arrow-right" />
              </a>
            )
          )}
        </div>
      ))}
    </section>
  );
}

const empty: PracticeFields = {
  title: '',
  description: '',
  topic: '',
  difficulty: 800,
  source: '',
  hint: '',
  environment: 'standard',
  prelude: '',
  statement: '',
  proof: '',
};
function ProblemForm({ initial, language, handle, checker, call, refresh }: StudioProps & { initial?: PracticeDraft }) {
  const tx = translate(language);
  const published = initial?.status === 'published';
  const [draft, setDraft] = useState(initial);
  const [fields, setFields] = useState<PracticeFields>(() => {
    if (!initial) return empty;
    const { id, revision, status, check, updatedAt, ...values } = initial;
    return values;
  });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(!published && initial?.check?.status === 'accepted');
  const [acknowledged, setAcknowledged] = useState(false);
  const [name, setName] = useState('');
  const waiting = checking(draft);
  const checked = !dirty && draft?.check?.status === 'accepted';
  const update = (changes: Partial<PracticeFields>) => {
    setFields(old => ({ ...old, ...changes }));
    setDirty(true);
    setAcknowledged(false);
    setError('');
    setNotice('');
  };
  useEffect(() => {
    if (!waiting || !draft) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const { drafts } = await call<{ drafts: PracticeDraft[] }>(draftsEndpoint);
        if (!active) return;
        const latest = drafts.find(item => item.id === draft.id);
        if (!latest || latest.revision !== draft.revision) {
          setDraft({ ...draft, check: undefined });
          setError(tx('草稿已在其他页面更新，请重新打开。', 'Draft changed in another tab. Reopen it.'));
          return;
        }
        setError('');
        if (!checking(latest)) {
          setDraft(latest);
          setPreview(latest.check?.status === 'accepted');
          return;
        }
      } catch (failure) {
        if (!active) return;
        setError(message(failure));
      }
      timer = setTimeout(poll, 1500);
    };
    timer = setTimeout(poll, 750);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [draft, waiting, call]);
  const run = async (action: 'save' | 'check' | 'publish') => {
    if (busy || waiting) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (action === 'publish') {
        if (!draft || !checked || !acknowledged) return;
        if (!handle) await call('/api/community/profile', { handle: name.trim() });
        await call(`${endpoint}/${draft.id}/publish`, { revision: draft.revision, acknowledged });
        refresh();
        location.hash = `problem-${draft.id}`;
        return;
      }
      let saved = draft;
      if (!saved || dirty) {
        const result = await call<{ draft: PracticeDraft }>(draftsEndpoint, {
          ...fields,
          id: draft?.id,
          revision: draft?.revision,
        });
        saved = result.draft;
        setDraft(saved);
        setDirty(false);
        if (!draft && location.hash === '#practice-new') history.replaceState(null, '', `#practice-edit-${saved.id}`);
      }
      if (action === 'check') {
        const result = await call<{ draft: PracticeDraft }>(`${endpoint}/${saved.id}/check`, {
          revision: saved.revision,
        });
        setDraft(result.draft);
        setPreview(result.draft.check?.status === 'accepted');
      } else {
        setNotice(published ? tx('题面已更新', 'Problem updated') : tx('已保存到我的出题', 'Saved to My problems'));
        if (published) refresh();
      }
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section class="lesson-studio">
      <div class="lesson-intro">
        <h2>
          {published ? tx('编辑题面', 'Edit problem') : tx('创建练习题', 'Create a problem')}{' '}
          {draft && <small>{draft.id}</small>}
        </h2>
        <div class="lesson-controls">
          <button class="button" onClick={() => setPreview(!preview)}>
            <Icon name={preview ? 'square-pen' : 'eye'} />
            {preview ? tx('返回编辑', 'Edit') : tx('预览题面', 'Preview')}
          </button>
        </div>
      </div>
      {preview ? (
        <article class="lesson-preview">
          <div class="lesson-meta">
            {handle || name || tx('未设置公开名称', 'No handle')} · {fields.topic} · {fields.difficulty} ·{' '}
            {fields.environment === 'standard' ? 'Lean core' : 'Mathlib'}
          </div>
          <h2>{fields.title || tx('未命名', 'Untitled')}</h2>
          <p class="lesson-description">{fields.description}</p>
          {fields.prelude && (
            <>
              <h3>{tx('前置定义', 'Definitions')}</h3>
              <pre>{fields.prelude}</pre>
            </>
          )}
          <h3>{tx('目标命题', 'Goal')}</h3>
          <pre>{fields.statement}</pre>
          {fields.hint && (
            <details class="lesson-hint">
              <summary>{tx('提示', 'Hint')}</summary>
              <p>{fields.hint}</p>
            </details>
          )}
          <p class="lesson-meta">
            {tx('来源与许可', 'Source and license')} · {fields.source}
          </p>
        </article>
      ) : (
        <fieldset class="lesson-form" disabled={busy || waiting}>
          <div>
            <label>
              {tx('标题', 'Title')}
              <input
                value={fields.title}
                maxLength={120}
                onInput={event => update({ title: event.currentTarget.value })}
              />
            </label>
            <label>
              {tx('题意', 'Description')}
              <textarea
                value={fields.description}
                rows={4}
                maxLength={4000}
                onInput={event => update({ description: event.currentTarget.value })}
              />
            </label>
            <div class="lesson-pair">
              <label>
                {tx('主题', 'Topic')}
                <input
                  value={fields.topic}
                  maxLength={64}
                  onInput={event => update({ topic: event.currentTarget.value })}
                />
              </label>
              <label>
                {tx('预估难度', 'Difficulty')}
                <select
                  disabled={published}
                  value={fields.difficulty}
                  onChange={event => update({ difficulty: Number(event.currentTarget.value) })}
                >
                  {practiceDifficulties.map(level => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              {tx('提示（选填）', 'Hint (optional)')}
              <textarea
                value={fields.hint}
                rows={2}
                maxLength={1000}
                onInput={event => update({ hint: event.currentTarget.value })}
              />
            </label>
            <label>
              {tx('来源与许可', 'Source and license')}
              <input
                disabled={published}
                value={fields.source}
                maxLength={300}
                onInput={event => update({ source: event.currentTarget.value })}
              />
            </label>
          </div>
          <div>
            <label>
              {tx('环境', 'Environment')}
              <select
                disabled={published}
                value={fields.environment}
                onChange={event => update({ environment: event.currentTarget.value as PracticeFields['environment'] })}
              >
                <option value="standard">Lean core</option>
                <option value="mathlib">Mathlib</option>
              </select>
            </label>
            <label>
              {tx('前置定义（选填）', 'Definitions (optional)')}
              <textarea
                disabled={published}
                class="lesson-code"
                spellcheck={false}
                rows={3}
                value={fields.prelude}
                onInput={event => update({ prelude: event.currentTarget.value })}
              />
            </label>
            <label>
              {tx('目标命题 · Goal : Prop :=', 'Goal : Prop :=')}
              <textarea
                disabled={published}
                class="lesson-code"
                spellcheck={false}
                rows={3}
                value={fields.statement}
                onInput={event => update({ statement: event.currentTarget.value })}
              />
            </label>
            <label>
              {tx('私有参考证明', 'Private reference proof')} · by
              <textarea
                class="lesson-code"
                disabled={published}
                spellcheck={false}
                rows={6}
                value={fields.proof}
                onInput={event => update({ proof: event.currentTarget.value })}
              />
            </label>
          </div>
        </fieldset>
      )}
      <div aria-live="polite" class="lesson-feedback">
        {error && <p role="alert">{error}</p>}
        {notice && <p>{notice}</p>}
        {!published &&
          (waiting ? (
            tx('正在校验目标和参考证明…', 'Checking the goal and reference proof…')
          ) : checked ? (
            <strong class="lesson-success">
              <Icon name="circle-check" />
              {tx('参考证明已通过', 'Reference proof accepted')}
            </strong>
          ) : (
            !dirty && draft?.check?.reason && <pre>{localizeMessage(draft.check.reason)}</pre>
          ))}
      </div>
      {!published && checked && preview && (
        <div class="lesson-publish">
          {!handle && (
            <label>
              {tx('公开名称', 'Public handle')}
              <input value={name} maxLength={24} onInput={event => setName(event.currentTarget.value)} />
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={event => setAcknowledged(event.currentTarget.checked)}
            />
            {tx(
              '我确认有权发布这道题，且公开题面不包含私有证明。',
              'I have permission to publish this problem and the public text contains no private proof.',
            )}
          </label>
        </div>
      )}
      <div class="lesson-submit">
        <button class="button" disabled={busy || waiting || (!dirty && !!draft)} onClick={() => run('save')}>
          <Icon name="check" />
          {published ? tx('更新题面', 'Update problem') : tx('保存草稿', 'Save draft')}
        </button>
        {published ? (
          <a class="button primary" href={`#problem-${initial.id}`}>
            {tx('查看题目', 'View problem')}
          </a>
        ) : checked && preview ? (
          <button
            class="button primary"
            disabled={busy || !checker || !acknowledged || !(handle || name.trim())}
            onClick={() => run('publish')}
          >
            <Icon name="send" />
            {tx('发布到社区', 'Publish to community')}
          </button>
        ) : (
          <button
            class="button primary"
            disabled={busy || waiting || !checker || !fields.proof.trim()}
            onClick={() => (checked ? setPreview(true) : run('check'))}
          >
            <Icon name="shield-check" />
            {checked ? tx('确认预览', 'Review') : tx('校验参考证明', 'Check reference proof')}
          </button>
        )}
      </div>
    </section>
  );
}

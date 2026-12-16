import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { ContestDetail, ContestSummary, PracticeDraft, PracticeOverview } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';
import { RatingDelta, playerLink } from './CommunityRatings';
import { HostedManagement, HostedResults } from './CommunityHosted';

type Props = {
  language: 'zh' | 'en';
  view: string;
  admin: boolean;
  ratings: boolean;
  catalog?: PracticeOverview['problems'];
  virtualContests: boolean;
  history: (items: ContestDetail['attempts']) => ComponentChildren;
  signed: boolean;
  checker: boolean;
  handle?: string;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
  refresh: () => void;
  editor: (contest: ContestDetail, problem: ContestDetail['problems'][number], reload: () => void) => ComponentChildren;
};
const endpoint = '/api/community/contests';
const hostedEndpoint = '/api/community/hosted-contests';
const link = (id: string) => `#practice-contest-${id}`;
const virtualLink = (id: string) => `#practice-virtual-${id}`;
const message = (error: unknown) => localizeMessage((error as Error).message);
const translate = (language: Props['language']) => (zh: string, en: string) => (language === 'zh' ? zh : en);

function Countdown({ contest }: { contest: ContestDetail }) {
  const target = Date.parse(contest.phase === 'upcoming' ? contest.startsAt : contest.endsAt);
  const [remaining, setRemaining] = useState(target - Date.parse(contest.serverTime));
  useEffect(() => {
    const deadline = Date.now() + target - Date.parse(contest.serverTime);
    const tick = () => setRemaining(deadline - Date.now());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [target, contest.serverTime]);
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  return (
    <strong role="timer">
      {[Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map(value => String(value).padStart(2, '0'))
        .join(':')}
    </strong>
  );
}

function VirtualEntry({
  contest,
  language,
  call,
  signed,
  checker,
}: Pick<Props, 'language' | 'call' | 'signed' | 'checker'> & { contest: ContestDetail }) {
  const tx = translate(language);
  const [confirming, setConfirming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const start = async () => {
    if (starting) return;
    setStarting(true);
    setError('');
    try {
      await call(`${endpoint}/${contest.id}/virtual`, { confirmed: true });
      if (location.hash === link(contest.id)) location.hash = virtualLink(contest.id);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setStarting(false);
    }
  };
  const minutes = (Date.parse(contest.endsAt) - Date.parse(contest.startsAt)) / 60000;
  return (
    <section class="virtual-entry">
      <div>
        <h3>{tx('虚拟赛', 'Virtual contest')}</h3>
        <p class="lesson-meta">
          {tx(`${minutes} 分钟 · 仅自己可见 · 不计等级分`, `${minutes} min · Private · Unrated`)}
        </p>
        {confirming && !contest.replay && (
          <p>
            {tx(
              '每人限一次。确认后立即计时，离开页面不暂停。',
              'One attempt per person. The clock starts on confirmation and keeps running if you leave.',
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {contest.replay ? (
        <a class="button" href={virtualLink(contest.id)}>
          {contest.replay === 'live' ? tx('继续虚拟赛', 'Resume virtual contest') : tx('虚拟赛成绩', 'Virtual results')}
          <Icon name="arrow-right" />
        </a>
      ) : contest.pending ? (
        <span role="status">{tx('等待原赛校验完成', 'Waiting for original verdicts')}</span>
      ) : contest.problems.length !== contest.problemCount ? (
        <span>{tx('部分赛题已撤下', 'Some problems were withdrawn')}</span>
      ) : !signed ? (
        <a class="button" href={loginHref(`/community.html?lang=${language}${link(contest.id)}`)}>
          {tx('登录参加虚拟赛', 'Sign in to replay')}
          <Icon name="arrow-right" />
        </a>
      ) : confirming ? (
        <div class="virtual-actions">
          <button
            class="button"
            disabled={starting}
            onClick={() => {
              setConfirming(false);
              setError('');
            }}
          >
            {tx('取消', 'Cancel')}
          </button>
          <button class="button primary" disabled={!checker || starting} onClick={() => void start()}>
            {starting ? tx('开始中…', 'Starting…') : tx('确认开赛', 'Confirm start')}
            <Icon name="arrow-right" />
          </button>
        </div>
      ) : (
        <button class="button" disabled={!checker} onClick={() => setConfirming(true)}>
          {tx('开始虚拟赛', 'Start virtual contest')}
          <Icon name="arrow-right" />
        </button>
      )}
    </section>
  );
}

export function CommunityContests(props: Props) {
  const { language, call, view, signed, handle, admin } = props;
  const tx = translate(language);
  const [mode, id, problemId] = view.split('-');
  const hosted = mode === 'hosted' || !!id?.startsWith('H');
  const virtualView = mode === 'virtual';
  const currentLink = virtualView ? virtualLink : link;
  const [revision, setRevision] = useState(0);
  const reload = () => setRevision(value => value + 1);
  const [list, setList] = useState<ContestSummary[]>();
  const [contest, setContest] = useState<ContestDetail>();
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [copied, setCopied] = useState('');
  const [scope, setScope] = useState('all');
  const copyLink = async () => {
    if (!id) return;
    const url = new URL(`/community.html?lang=${language}${link(id)}`, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(tx('链接已复制', 'Link copied'));
    } catch {
      setCopied(url);
    }
  };
  useEffect(() => {
    if (changing || (virtualView && !signed)) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      let delay = 30000;
      try {
        if (id) {
          const detail = await call<ContestDetail>(`${endpoint}/${id}${virtualView ? '/virtual' : ''}`);
          if (disposed) return;
          setContest(detail);
          const boundary = detail.phase === 'upcoming' ? detail.startsAt : detail.endsAt;
          delay = detail.pending || detail.ratingState === 'waiting' ? 1500 : detail.phase === 'live' ? 10000 : 30000;
          if (detail.phase !== 'ended')
            delay = Math.min(delay, Date.parse(boundary) - Date.parse(detail.serverTime) + 100);
        } else {
          const result = await call<{ contests: ContestSummary[] }>(hosted ? hostedEndpoint : endpoint);
          if (disposed) return;
          setList(result.contests);
        }
        setError('');
      } catch (failure) {
        if (disposed) return;
        setError(message(failure));
        delay = 5000;
      }
      timer = setTimeout(load, delay);
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [id, call, revision, problemId, signed, virtualView, hosted, changing]);
  const visible = list?.filter(
    item =>
      !hosted ||
      scope === 'all' ||
      (scope === 'mine'
        ? item.hosted?.mine
        : scope === 'registered'
          ? item.hosted?.registered
          : item.hosted?.visibility === 'private' && !item.hosted.mine),
  );
  const audience = (item: ContestSummary) =>
    item.hosted?.visibility === 'private' ? tx('私人赛', 'Private') : tx('公开赛', 'Public');
  const phase = { upcoming: tx('未开始', 'Upcoming'), live: tx('进行中', 'Live'), ended: tx('已结束', 'Ended') };
  const when = (item: ContestSummary) => (
    <time dateTime={item.startsAt}>
      {new Date(item.startsAt).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
      {(Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60000} {tx('分钟', 'min')}
    </time>
  );
  const rules = (
    <p class="community-hint">
      {tx(
        '允许 AI 辅助。先比通过题数，再比总用时。每题按首次通过的提交时间计整分钟，此前每次答错加 20 分钟。未通过的题和校验中断不罚时。',
        'AI allowed. Most solves wins, then lowest total time. Each solve costs the full minutes from the start to the first correct submission, plus 20 minutes per prior wrong attempt. No penalty for unsolved problems or interrupted checks.',
      )}
    </p>
  );
  const notice = error && (
    <p role="alert" class="community-notice">
      {error}{' '}
      <button class="community-link" onClick={reload}>
        {tx('重试', 'Retry')}
      </button>
    </p>
  );
  if (!id)
    return (
      <section class="contest">
        <div class="lesson-bar">
          <div class="lesson-controls">
            <h2>{hosted ? tx('自办赛', 'Community contests') : tx('周赛', 'Weekly contests')}</h2>
            {props.catalog && (
              <a href={hosted ? '#practice-contests' : '#practice-hosted'}>
                {hosted ? tx('官方周赛', 'Weekly contests') : tx('自办赛', 'Community contests')}{' '}
                <Icon name="arrow-right" />
              </a>
            )}
          </div>
          {hosted && !signed ? (
            <a class="button" href={loginHref(`/community.html?lang=${language}#practice-hosted`)}>
              {tx('登录办赛', 'Sign in to host')}
            </a>
          ) : (
            (hosted || admin) && (
              <button class="button" aria-expanded={creating} onClick={() => setCreating(!creating)}>
                <Icon name={creating ? 'x' : 'plus'} />
                {creating
                  ? tx('收起', 'Close')
                  : hosted
                    ? tx('创建比赛', 'Host a contest')
                    : tx('安排周赛', 'Schedule contest')}
              </button>
            )
          )}
        </div>
        {rules}
        {notice}
        {creating && (hosted ? <HostedSchedule {...props} /> : <Schedule {...props} />)}
        {hosted && signed && (
          <div class="hosted-scopes" role="group" aria-label={tx('赛程范围', 'Contest filter')}>
            {(
              [
                ['all', tx('全部', 'All')],
                ['mine', tx('我主办的', 'Hosting')],
                ['registered', tx('已报名', 'Registered')],
                ['invited', tx('受邀参赛', 'Invited')],
              ] as const
            ).map(([value, label]) => (
              <button class="community-link" key={value} aria-pressed={scope === value} onClick={() => setScope(value)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {!list && !error && <p role="status">{tx('正在读取赛程…', 'Loading contests…')}</p>}
        {visible?.length === 0 && !creating && (
          <div class="community-empty">
            <p>
              {hosted
                ? tx('暂无符合条件的自办赛。', 'No matching community contests.')
                : tx('还没有安排周赛。', 'No contests scheduled yet.')}
            </p>
            <a href="#practice">
              {tx('去精选题库', 'Browse featured problems')} <Icon name="arrow-right" />
            </a>
          </div>
        )}
        {visible?.map(item => (
          <a class="contest-row" key={item.id} href={link(item.id)}>
            <span class={item.phase === 'live' ? 'lesson-success' : ''}>
              {item.hosted?.cancelled ? tx('已取消', 'Cancelled') : phase[item.phase]}
            </span>
            <strong>
              {item.title}{' '}
              <small class="contest-mode">
                {item.hosted && `${audience(item)} · @${item.hosted.host} · `}
                {item.rated ? tx('计分', 'Rated') : tx('不计分', 'Unrated')}
                {item.hosted?.registered && !item.hosted.cancelled && tx(' · 已报名', ' · Registered')}
              </small>
              {item.replay && (
                <small class="contest-mode">
                  {' '}
                  ·{' '}
                  {item.replay === 'live'
                    ? tx('虚拟赛进行中', 'Virtual contest live')
                    : tx('虚拟赛已结束', 'Virtual contest ended')}
                </small>
              )}
            </strong>
            {when(item)}
            <span>
              {item.problemCount} {tx('题', item.problemCount === 1 ? 'problem' : 'problems')}
            </span>
            <Icon name="chevron-right" />
          </a>
        ))}
      </section>
    );
  const back = (
    <a href={problemId ? currentLink(id) : virtualView ? link(id) : hosted ? '#practice-hosted' : '#practice-contests'}>
      <Icon name="arrow-left" />
      {problemId
        ? tx('赛题与排名', 'Problems and standings')
        : virtualView
          ? tx('原周赛', 'Original contest')
          : hosted
            ? tx('全部自办赛', 'Community contests')
            : tx('全部周赛', 'All contests')}
    </a>
  );
  if (virtualView && !signed)
    return (
      <div class="lesson-bar">
        {back}
        <a class="button" href={loginHref(`/community.html?lang=${language}#practice-${view}`)}>
          {tx('登录查看虚拟赛', 'Sign in to view your virtual contest')}
          <Icon name="arrow-right" />
        </a>
      </div>
    );
  if (!contest)
    return (
      <div class="lesson-bar">
        {back}
        {notice || <span role="status">{tx('正在读取比赛…', 'Loading contest…')}</span>}
        {hosted && error && !signed && (
          <a class="button" href={loginHref(`/community.html?lang=${language}#practice-${view}`)}>
            {tx('登录查看邀请', 'Sign in to view invitation')}
          </a>
        )}
      </div>
    );
  const live = contest.phase === 'live';
  if (contest.hosted?.cancelled)
    return (
      <section class="contest">
        <div class="lesson-bar">
          {back}
          <strong role="status">{tx('比赛已取消', 'Contest cancelled')}</strong>
        </div>
        <div class="contest-head">
          <h2>{contest.title}</h2>
          {when(contest)}
          <span>@{contest.hosted.host}</span>
        </div>
        {notice}
      </section>
    );
  const virtual = contest.virtual;
  const upcoming = contest.phase === 'upcoming';
  const selected = contest.problems.find(problem => problem.id === problemId);
  const saveProfile = async (form: HTMLFormElement) => {
    setSaving(true);
    setProfileError('');
    try {
      await call('/api/community/profile', { handle: new FormData(form).get('handle') });
      props.refresh();
    } catch (failure) {
      setProfileError(message(failure));
    } finally {
      setSaving(false);
    }
  };
  return (
    <section class="contest">
      <div class="lesson-bar">
        {back}
        <span class="contest-clock">
          {upcoming ? tx('距开赛', 'Starts in') : live ? tx('剩余时间', 'Time left') : phase.ended}{' '}
          {(live || upcoming) && <Countdown contest={contest} />}
        </span>
      </div>
      {notice}
      <div class="contest-head">
        <h2>
          {virtual && tx('虚拟赛 · ', 'Virtual · ')}
          {contest.title}
        </h2>
        {when(contest)}
        <span>
          {contest.rated ? tx('计分 · 允许 AI', 'Rated · AI allowed') : tx('不计分 · 允许 AI', 'Unrated · AI allowed')}
        </span>
      </div>
      {contest.hosted && !problemId && (
        <div class="lesson-bar hosted-info">
          <span>
            {audience(contest)} · {tx('主办人', 'Host')} @{contest.hosted.host}
          </span>
          <div class="lesson-controls">
            <span role="status">{copied}</span>
            <button class="community-link" onClick={copyLink}>
              <Icon name="copy" />
              {tx('复制比赛链接', 'Copy contest link')}
            </button>
          </div>
          {contest.invitees && (
            <span class="lesson-meta">
              {tx('已邀请', 'Invited')} · {contest.invitees.join(', ')}
            </span>
          )}
        </div>
      )}
      {contest.team && contest.rosters && !problemId && (
        <section class="group-rosters">
          <a href={`#practice-groups-${contest.team.groupId}`}>
            <Icon name="users" /> {tx('小组团队赛', 'Group match')}
          </a>
          {(['A', 'B'] as const).map(side => (
            <div key={side} class={contest.team?.side === side ? 'lesson-success' : ''}>
              <strong>{tx(`${side} 队`, `Team ${side}`)}</strong> · {contest.rosters![side].join(', ')}
            </div>
          ))}
        </section>
      )}
      {!problemId && upcoming && contest.hosted?.revision && (
        <HostedManagement
          key={contest.hosted.revision}
          contest={contest}
          language={language}
          signed={signed}
          handle={handle}
          busy={changing}
          change={async input => {
            setChanging(true);
            try {
              if (!handle && input.handle) {
                await call('/api/community/profile', { handle: input.handle });
                props.refresh();
              }
              const detail = await call<ContestDetail>(`${hostedEndpoint}/${contest.id}`, {
                ...input.change,
                revision: contest.hosted?.revision,
              });
              setContest(detail);
            } finally {
              setChanging(false);
            }
          }}
        />
      )}
      {contest.hosted && !upcoming && contest.problems.length !== contest.problemCount && (
        <p class="community-notice" role="status">
          {tx(
            '部分赛题已撤下或版本已变更，停止接收这些题的提交。',
            'Withdrawn or changed problems no longer accept submissions.',
          )}
        </p>
      )}
      {!hosted &&
        !problemId &&
        !virtual &&
        props.virtualContests &&
        !contest.organizer &&
        contest.phase === 'ended' && (
          <VirtualEntry contest={contest} language={language} call={call} signed={signed} checker={props.checker} />
        )}
      {virtual &&
        (virtual.incomplete ? (
          <p role="alert" class="community-notice">
            {tx(
              '赛题已撤下或版本已更新，虚拟赛不可用。',
              'A problem was withdrawn or changed. This virtual contest is unavailable.',
            )}
          </p>
        ) : (
          <div class="virtual-score" role="status">
            <strong>
              {tx(
                `通过 ${virtual.solved} / ${contest.problemCount}`,
                `Solved ${virtual.solved} / ${contest.problemCount}`,
              )}
            </strong>
            <span>{tx(`总用时 ${virtual.penalty} 分钟`, `Total time ${virtual.penalty} min`)}</span>
            {contest.pending ? (
              <span>{tx(`${contest.pending} 份提交校验中`, `${contest.pending} pending`)}</span>
            ) : live ? (
              <span>{tx('仅自己可见', 'Private')}</span>
            ) : virtual.rank ? (
              <strong class="lesson-success">
                {tx(
                  `模拟第 ${virtual.rank} 名 · 原赛 ${virtual.field} 人`,
                  `Virtual rank #${virtual.rank} · ${virtual.field} original entrants`,
                )}
              </strong>
            ) : (
              <span>
                {virtual.field === 0
                  ? tx('原赛没有参赛记录', 'No original entrants')
                  : tx('无有效提交，不排名', 'No valid submission, unranked')}
              </span>
            )}
          </div>
        ))}
      {contest.rated && (
        <p class="community-hint" role="status">
          {contest.ratingState === 'settled'
            ? tx('等级分已结算。', 'Ratings updated.')
            : contest.ratingState === 'waiting'
              ? tx('等待本场或更早场次的校验完成。', 'Waiting for verdicts in this or an earlier round.')
              : contest.ratingState === 'insufficient'
                ? tx(
                    '有效参赛者不足两人或无人通过，本场不计分。',
                    'No rating changes: fewer than two eligible players or no solves.',
                  )
                : tx(
                    '提交即参赛。至少两人有有效提交且有人通过，才会更新等级分。',
                    'Submitting enters you in this round. Rating requires two eligible players and at least one solve.',
                  )}{' '}
          <a href="#practice-ratings">{tx('等级分榜', 'Ratings')}</a>
        </p>
      )}
      {!problemId && (
        <details class="contest-rules">
          <summary>{tx('排名规则', 'Scoring rules')}</summary>
          {rules}
        </details>
      )}
      {upcoming && (
        <p class="community-empty">
          {tx(
            `共 ${contest.problemCount} 题，开赛后公布。`,
            `Problems: ${contest.problemCount}. Statements open at the start.`,
          )}
        </p>
      )}
      {live &&
        !virtual &&
        (contest.organizer ? (
          <p>
            {hosted
              ? tx('主办人只能观赛。', 'The host can only spectate.')
              : tx('管理员与出题人仅可观赛。', 'Organizers and authors are spectators.')}
          </p>
        ) : !signed && !problemId ? (
          <a class="button primary" href={loginHref(`/community.html?lang=${language}${link(id)}`)}>
            {tx('登录参赛', 'Sign in to compete')}
            <Icon name="arrow-right" />
          </a>
        ) : (
          signed &&
          !handle && (
            <form
              class="lesson-publish"
              onSubmit={event => {
                event.preventDefault();
                void saveProfile(event.currentTarget);
              }}
            >
              <label>
                {tx('参赛公开名称', 'Public contest handle')}{' '}
                <input required name="handle" minLength={2} maxLength={24} />
              </label>
              <button class="button" disabled={saving}>
                {tx('保存名称', 'Save handle')}
              </button>
              {profileError && <p role="alert">{profileError}</p>}
            </form>
          )
        ))}
      {!upcoming &&
        !virtual?.incomplete &&
        (problemId && !(virtual && !live) ? (
          selected ? (
            live ? (
              props.editor(contest, selected, reload)
            ) : (
              <a class="button primary" href={`#problem-${selected.id}`}>
                {tx('赛后练习', 'Practice after contest')} · {selected.title[language]}
                <Icon name="arrow-right" />
              </a>
            )
          ) : (
            <p role="alert">{tx('未找到该赛题。', 'Problem unavailable.')}</p>
          )
        ) : (
          <>
            <div class="contest-problems">
              {contest.problems.map((problem, index) => (
                <a
                  class="contest-row"
                  key={problem.id}
                  href={live ? `${currentLink(id)}-${problem.id}` : `#problem-${problem.id}`}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  <strong>{problem.title[language]}</strong>
                  <span class={problem.solved ? 'lesson-success' : ''}>
                    {problem.solved
                      ? tx('已通过', 'Solved')
                      : live
                        ? problem.lastAttemptAt
                          ? tx('尝试中', 'Attempted')
                          : tx('未尝试', 'Untried')
                        : tx('补题', 'Practice')}
                  </span>
                  <span>
                    {virtual ? (
                      tx(
                        `${contest.attempts.filter(item => item.taskId === problem.id).length} 次提交`,
                        `Attempts: ${contest.attempts.filter(item => item.taskId === problem.id).length}`,
                      )
                    ) : (
                      <>
                        {problem.solvers}{' '}
                        {contest.team
                          ? tx('队通过', 'teams solved')
                          : tx('人通过', problem.solvers === 1 ? 'solver' : 'solvers')}
                      </>
                    )}
                  </span>
                  <Icon name="chevron-right" />
                </a>
              ))}
            </div>
            {virtual && contest.attempts.length > 0 && props.history(contest.attempts)}
            {contest.statistics && <HostedResults contest={contest} language={language} />}
            {(!virtual || (!live && !contest.pending && contest.standings.length > 0)) && (
              <section class="lesson-standings">
                <div class="lesson-bar">
                  <h3>
                    {virtual
                      ? tx('原赛最终排名', 'Original standings')
                      : live || contest.pending
                        ? tx('实时排名', 'Live standings')
                        : tx('最终排名', 'Final standings')}
                  </h3>
                  {contest.pending > 0 && (
                    <span role="status">{tx(`${contest.pending} 份提交校验中`, `${contest.pending} pending`)}</span>
                  )}
                </div>
                {contest.standings.length ? (
                  <table>
                    <thead>
                      <tr>
                        <th>{tx('名次', 'Rank')}</th>
                        <th>{contest.team ? tx('队伍', 'Team') : tx('选手', 'Handle')}</th>
                        <th>{tx('通过', 'Solved')}</th>
                        <th>{tx('用时（分）', 'Time (min)')}</th>
                        {contest.ratingState === 'settled' && <th>{tx('变化', 'Delta')}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {contest.standings.map(row => (
                        <tr key={row.name} class={row.mine ? 'is-mine' : ''}>
                          <td>#{row.rank}</td>
                          <td>{row.playerId ? <a href={playerLink(row.playerId)}>{row.name}</a> : row.name}</td>
                          <td>{row.solved}</td>
                          <td>{row.penalty}</td>
                          {contest.ratingState === 'settled' && (
                            <td>{row.change ? <RatingDelta value={row.change.delta} /> : '–'}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p class="community-empty">{tx('暂无参赛提交。', 'No entries yet.')}</p>
                )}
              </section>
            )}
          </>
        ))}
    </section>
  );
}

function HostedSchedule({ language, catalog = [], handle, call, refresh }: Props) {
  const tx = translate(language);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<{ id: string; digest: string }[]>([]);
  const [privateRoom, setPrivateRoom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [start] = useState(() => {
    const date = new Date(Date.now() + 15 * 60000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const matches = catalog.filter(problem =>
    `${problem.id} ${problem.title[language]} ${problem.topic[language]} ${problem.difficulty}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const remove = (id: string) => setSelected(current => current.filter(task => task.id !== id));
  const create = async (form: HTMLFormElement) => {
    if (busy || !selected.length) return;
    const fields = new FormData(form);
    setBusy(true);
    setError('');
    try {
      if (!handle) {
        await call('/api/community/profile', { handle: fields.get('handle') });
        refresh();
      }
      const { id } = await call<{ id: string }>(hostedEndpoint, {
        title: fields.get('title'),
        startsAt: new Date(String(fields.get('start'))).toISOString(),
        minutes: Number(fields.get('minutes')),
        visibility: privateRoom ? 'private' : 'public',
        invitees: privateRoom
          ? String(fields.get('invitees'))
              .split(/[\s,，]+/u)
              .filter(Boolean)
          : [],
        problems: selected,
        acknowledged: fields.has('acknowledged'),
      });
      location.hash = link(id);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      class="contest-schedule hosted-schedule"
      onSubmit={event => {
        event.preventDefault();
        void create(event.currentTarget);
      }}
    >
      <fieldset class="lesson-form" disabled={busy}>
        <div>
          {!handle && (
            <label>
              {tx('公开名称', 'Public handle')}
              <input name="handle" required minLength={2} maxLength={24} />
            </label>
          )}
          <label>
            {tx('比赛名称', 'Contest title')}
            <input name="title" required maxLength={100} />
          </label>
          <label>
            {tx('开赛时间（本地时间）', 'Start (local time)')}
            <input type="datetime-local" name="start" defaultValue={start} required />
          </label>
          <label>
            {tx('时长（分钟）', 'Duration (minutes)')}
            <input type="number" name="minutes" min="15" max="180" defaultValue="60" required />
          </label>
          <label>
            {tx('参赛范围', 'Access')}
            <select
              value={privateRoom ? 'private' : 'public'}
              onChange={event => setPrivateRoom(event.currentTarget.value === 'private')}
            >
              <option value="public">{tx('公开赛', 'Public')}</option>
              <option value="private">{tx('私人赛 · 仅限受邀成员', 'Private · Invite only')}</option>
            </select>
          </label>
          {privateRoom && (
            <label>
              {tx('受邀成员的公开名称', 'Invitee handles')}
              <input
                name="invitees"
                required
                maxLength={1300}
                placeholder={tx('逗号分隔，最多 50 人', 'Comma-separated, up to 50')}
              />
            </label>
          )}
        </div>
        <div>
          <label>
            {tx('搜索题库', 'Find problems')}
            <input
              type="search"
              value={query}
              onInput={event => setQuery(event.currentTarget.value)}
              placeholder={tx('题号、标题、专题或难度', 'ID, title, topic or difficulty')}
            />
          </label>
          <div class="hosted-picker">
            {matches.map(problem => {
              const checked = selected.some(item => item.id === problem.id);
              return (
                <label key={problem.id} class="contest-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && selected.length === 6}
                    onChange={() =>
                      checked
                        ? remove(problem.id)
                        : setSelected(current => [...current, { id: problem.id, digest: problem.digest }])
                    }
                  />
                  <span>
                    {problem.id} · {problem.title[language]}
                  </span>
                  <small>{problem.difficulty}</small>
                </label>
              );
            })}
            {!matches.length && <p class="lesson-meta">{tx('没有匹配的题目。', 'No matching problems.')}</p>}
          </div>
          <div class="lesson-controls hosted-selection">
            <strong>
              {tx('已选', 'Selected')} {selected.length} / 6
            </strong>
            {selected.map(({ id }, index) => (
              <button
                class="community-link"
                type="button"
                key={id}
                onClick={() => remove(id)}
                aria-label={tx(`移除 ${id}`, `Remove ${id}`)}
              >
                {String.fromCharCode(65 + index)} · {id} <Icon name="x" />
              </button>
            ))}
          </div>
          <label class="contest-check">
            <input type="checkbox" required name="acknowledged" />
            {tx(
              '确认排期后锁定选题和参赛范围，主办人不参赛，本场不计等级分。',
              'Problems and access are locked on creation. Hosts cannot compete. This contest is unrated.',
            )}
          </label>
          {error && (
            <p role="alert" class="community-notice">
              {error}
            </p>
          )}
          <button class="button primary" disabled={!selected.length || busy}>
            <Icon name="check" />
            {busy ? tx('正在创建…', 'Creating…') : tx('确认创建', 'Create contest')}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function Schedule({ language, handle, checker, call, refresh, ratings }: Props) {
  const tx = translate(language);
  const [drafts, setDrafts] = useState<PracticeDraft[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void call<{ drafts: PracticeDraft[] }>('/api/community/practice/drafts')
      .then(result =>
        setDrafts(
          result.drafts.filter(
            draft => draft.status === 'draft' && !draft.contestId && draft.check?.status === 'accepted',
          ),
        ),
      )
      .catch(failure => setError(message(failure)));
  }, [call]);
  const schedule = async (form: HTMLFormElement) => {
    const data = new FormData(form);
    const selected = data.getAll('problem');
    const problems = drafts?.filter(draft => selected.includes(draft.id)).map(({ id, revision }) => ({ id, revision }));
    if (!problems?.length || problems.length > 6)
      return setError(tx('请选择 1 至 6 道赛题。', 'Choose 1 to 6 problems.'));
    setBusy(true);
    setError('');
    try {
      if (!handle) {
        await call('/api/community/profile', { handle: data.get('handle') });
        refresh();
      }
      const { id } = await call<{ id: string }>(endpoint, {
        title: data.get('title'),
        startsAt: new Date(String(data.get('start'))).toISOString(),
        minutes: Number(data.get('minutes')),
        ...(ratings ? { rated: data.has('rated') } : {}),
        problems,
        acknowledged: data.has('acknowledged'),
      });
      location.hash = link(id);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      class="contest-schedule"
      onSubmit={event => {
        event.preventDefault();
        void schedule(event.currentTarget);
      }}
    >
      {error && <p role="alert">{error}</p>}
      {!drafts && !error && <p role="status">{tx('正在读取草稿…', 'Loading drafts…')}</p>}
      {drafts &&
        (drafts.length === 0 ? (
          <p>
            {tx('没有已通过校验的未公开草稿。', 'No checked private drafts.')}{' '}
            <a href="#practice-new">{tx('新建赛题', 'Create a problem')}</a>
          </p>
        ) : (
          <fieldset class="lesson-form" disabled={busy || !checker}>
            <div>
              {!handle && (
                <label>
                  {tx('公开名称', 'Public handle')}
                  <input name="handle" required minLength={2} maxLength={24} />
                </label>
              )}
              <label>
                {tx('比赛名称', 'Contest title')}
                <input name="title" required maxLength={100} />
              </label>
              <label>
                {tx('开赛时间（本地时间）', 'Start (local time)')}
                <input type="datetime-local" name="start" step="1" required />
              </label>
              <label>
                {tx('时长（分钟）', 'Duration (minutes)')}
                <input type="number" name="minutes" min="15" max="180" defaultValue="90" required />
              </label>
            </div>
            <div>
              <strong>{tx('已校验的草稿 · 选 1 至 6 道', 'Checked drafts · Choose 1 to 6')}</strong>
              {drafts.map(draft => (
                <label class="contest-check" key={draft.id}>
                  <input name="problem" type="checkbox" value={draft.id} />
                  {draft.id} · {draft.title}
                </label>
              ))}
              {ratings && (
                <label class="contest-check">
                  <input name="rated" type="checkbox" />
                  {tx('计入个人等级分（排期后不可更改）', 'Rated contest (locked after scheduling)')}
                </label>
              )}
              <label class="contest-check">
                <input required name="acknowledged" type="checkbox" />
                {tx(
                  '我确认有权发布，题目从未公开。排期后锁题，赛后自动发布到社区。',
                  'I can publish these unseen problems. Scheduling locks them until automatic publication after the contest.',
                )}
              </label>
              <button class="button primary">
                <Icon name="shield-check" />
                {tx('确认排期', 'Confirm schedule')}
              </button>
            </div>
          </fieldset>
        ))}
    </form>
  );
}

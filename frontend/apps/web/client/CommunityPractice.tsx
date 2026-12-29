import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  practiceCalibrationRules,
  type PracticeRewards,
  type PracticeAttempt,
  type PracticeOverview,
  type PracticeRefresh,
} from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref, type WebSession } from '../shared';
import { Icon } from './ui/Icon';
import { AuthorStudio, ContributionActions, ContributorBoard, PracticeBoard } from './CommunityContributions';
import { CommunityContests } from './CommunityContests';
import { CommunityRatings, playerLink } from './CommunityRatings';
import { CommunityFollowing } from './CommunityFollowing';
import { CommunityGroups } from './CommunityGroups';
import { PracticeDiscussion, PersonalLibrary } from './CommunityDiscussion';
import { CommunityHome, CommunityInbox, usePracticeInbox } from './CommunityHome';
import { CommunityTraining, trainingLink } from './CommunityTraining';
import { CommunityInsights } from './CommunityInsights';
import { PracticeAchievements, PracticeOffer, SolveReward } from './CommunityRewards';
import { CommunityPlan } from './CommunityPlan';
import { CommunityLists } from './CommunityLists';
import { CommunityReview, type ReviewSession } from './CommunityReview';

type Problem = PracticeOverview['problems'][number];
type Series = { back: string; label: string; link: (id: string) => string; review?: ReviewSession };
type Props = {
  language: 'zh' | 'en';
  session: WebSession;
  checker: boolean;
  problemId?: string;
  postId?: string;
  writeSolution?: boolean;
  view?: string;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
};
const pending = (attempt: PracticeAttempt) => attempt.status === 'queued' || attempt.status === 'checking';
const problemLink = (id: string) => `#problem-${id}`;
const message = (error: unknown) => localizeMessage((error as Error).message);
const translate = (language: Props['language']) => (zh: string, en: string) => (language === 'zh' ? zh : en);

function Difficulty({ problem, language }: { problem: Problem; language: Props['language'] }) {
  const tx = translate(language);
  const { difficulty, calibration } = problem;
  const baseline = calibration?.baseline ?? difficulty;
  const changed = baseline !== difficulty;
  const label = changed
    ? tx(`难度由 ${baseline} 调整为 ${difficulty}`, `Difficulty adjusted from ${baseline} to ${difficulty}`)
    : tx(`难度 ${difficulty}`, `Difficulty ${difficulty}`);
  return (
    <span class="lesson-level" title={label}>
      <span class="sr-only">{label}</span>
      <span aria-hidden="true">
        {difficulty}
        {changed && (difficulty > baseline ? ' ↑' : ' ↓')}
      </span>
    </span>
  );
}

function DifficultyDetails({ problem, language }: { problem: Problem; language: Props['language'] }) {
  const { difficulty, calibration } = problem;
  if (!calibration) return null;
  const { baseline, sample } = calibration;
  const { minimum, raiseAt, lowerAt } = practiceCalibrationRules;
  const tx = translate(language);
  const result = !sample
    ? tx('样本不足', 'Collecting data')
    : baseline === difficulty
      ? tx(`维持 ${difficulty}`, `Unchanged at ${difficulty}`)
      : `${baseline} → ${difficulty}`;
  const rate =
    sample && ((sample.firstPasses / sample.participants) * 100).toLocaleString(language, { maximumFractionDigits: 1 });
  return (
    <details class="lesson-calibration">
      <summary>
        {tx('难度校准', 'Difficulty calibration')} <strong>{result}</strong>
      </summary>
      <div class="lesson-meta">
        {problem.contribution ? tx('作者自估', 'Author estimate') : tx('初始难度', 'Initial difficulty')} {baseline}
        {sample && (
          <>
            <div class="calibration-rate">
              <span>{tx('首次提交通过率', 'First-attempt pass rate')}</span>
              <strong>
                {rate}% · {sample.firstPasses} / {sample.participants}
              </strong>
            </div>
            <progress
              aria-label={tx('首次提交通过率', 'First-attempt pass rate')}
              value={sample.firstPasses}
              max={sample.participants}
            />
          </>
        )}
        <p>
          {tx(
            `每人只计本版本首次有效练习提交。满 ${minimum} 人后，通过率不高于 ${raiseAt}% 上调一档，不低于 ${lowerAt}% 下调一档，其余保持初始难度。`,
            `Only the first valid practice attempt per person on this version counts. From ${minimum} people, a pass rate of ${raiseAt}% or less raises the initial level by one step; ${lowerAt}% or more lowers it by one. Otherwise it stays unchanged.`,
          )}
        </p>
        <p>
          {tx(
            '难度范围 800 至 2000。作者自测、比赛和中断的校验不计入，练习不影响等级分。',
            'Levels stay within 800–2000. Author tests, contests and interrupted checks are excluded. Practice does not affect ratings.',
          )}
        </p>
      </div>
    </details>
  );
}

const pageSize = 80;

// Keep immutable problems only. Every refresh supplies the current account's full progress and publications.
function catalogBase(problem: Problem): Problem {
  if (!problem.solvers && !problem.lastAttemptAt && !problem.calibration?.sample) return problem;
  const baseline = problem.calibration?.baseline ?? problem.difficulty;
  return {
    ...problem,
    difficulty: baseline,
    calibration: { baseline },
    solvers: 0,
    solved: false,
    lastAttemptAt: undefined,
  };
}

export function CommunityPractice(props: Props) {
  const { language, problemId, call } = props;
  const tx = translate(language);
  const [data, setData] = useState<PracticeOverview>();
  const checking = useMemo(() => new Set(data?.attempts.filter(pending).map(item => item.taskId)), [data?.attempts]);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('');
  const [topic, setTopic] = useState('');
  const [page, setPage] = useState(0);
  const catalog = useRef<{ version: string; problems: Problem[] }>();
  const filtersRef = useRef<HTMLDivElement>(null);
  const signed = !!props.session.account || props.session.auth === 'none';
  const inbox = usePracticeInbox(call, signed && !!data?.home, props.view === 'inbox');
  const previous = useRef<string>();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: Event) => {
      if (menu.current?.open && event.target instanceof Node && !menu.current.contains(event.target))
        menu.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, []);
  const refresh = () => setRevision(current => current + 1);
  const submitted = (attempt: PracticeAttempt) => {
    setData(
      current =>
        current && { ...current, attempts: [attempt, ...current.attempts.filter(item => item.id !== attempt.id)] },
    );
    refresh();
  };
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const cached = catalog.current;
        const endpoint = '/api/community/practice';
        const result = await call<PracticeOverview | PracticeRefresh>(
          cached ? `${endpoint}/updates/${cached.version}` : endpoint,
        );
        if (disposed) return;
        if ('problems' in result) {
          catalog.current = result.catalogVersion
            ? {
                version: result.catalogVersion,
                problems: result.problems.filter(problem => !problem.contribution).map(catalogBase),
              }
            : undefined;
          setData(result);
        } else if (cached && result.catalogVersion === cached.version) {
          const { progress, published, ...overview } = result;
          const updates = new Map(progress.map(item => [item.id, item]));
          const builtIn = cached.problems.map(problem => {
            const update = updates.get(problem.id);
            return update ? { ...problem, ...update } : problem;
          });
          setData({ ...overview, problems: builtIn.concat(published) });
        } else {
          catalog.current = undefined;
          return void load();
        }
        setError('');
        timer = setTimeout(load, result.attempts.some(pending) ? 1200 : 30000);
      } catch (failure) {
        if (disposed) return;
        catalog.current = undefined;
        setError(message(failure));
        timer = setTimeout(load, 5000);
      }
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [call, revision, problemId]);
  useEffect(() => {
    if (!data) return;
    if (problemId && !props.postId && !props.writeSolution && previous.current !== problemId) {
      document.querySelector<HTMLElement>('.lesson-title')?.focus();
    } else if (!problemId && previous.current) {
      document.querySelector<HTMLElement>(`[data-problem="${previous.current}"]`)?.focus({ preventScroll: true });
    }
    previous.current = problemId;
  }, [problemId, data]);
  const notice = error && (
    <div class="community-notice" role="alert">
      {error}{' '}
      <button class="community-link" onClick={refresh}>
        {tx('重新加载', 'Retry')}
      </button>
    </div>
  );
  if (!data) return notice || <p role="status">{tx('正在读取练习题…', 'Loading exercises…')}</p>;
  const { attempts } = data;
  const virtualView = props.view?.startsWith('virtual-');
  const hostedView = props.view === 'hosted' || props.view?.startsWith('contest-H');
  const groupsView = props.view?.startsWith('groups');
  const contestView = props.view?.startsWith('contest') || virtualView || hostedView;
  const ratingView = props.view === 'ratings' || props.view?.startsWith('player-');
  const trainingView = props.view?.startsWith('training') || props.view === 'insights' || props.view === 'plan';
  const showInsights = !signed || !!data.insights;
  const showPlan = !signed || !!data.plan;
  const listsView = props.view?.startsWith('lists');
  const contributorView = props.view?.startsWith('contributors');
  const view =
    data.contributions &&
    (!contestView || data.contests) &&
    (!hostedView || data.hostedContests) &&
    (!groupsView || data.studyGroups) &&
    (!virtualView || data.virtualContests) &&
    (!ratingView || data.ratings) &&
    (props.view !== 'following' || data.following) &&
    (!contributorView || data.contributors) &&
    (!trainingView || data.training) &&
    (props.view !== 'insights' || showInsights) &&
    (props.view !== 'plan' || showPlan) &&
    (props.view !== 'review' || data.review) &&
    (!listsView || data.lists) &&
    ((props.view !== 'home' && props.view !== 'inbox') || data.home) &&
    (props.view !== 'library' || data.social)
      ? contributorView
        ? 'contributors'
        : props.view
      : undefined;
  const current = data.problems.find(problem => problem.id === problemId);
  const track =
    trainingView && problemId ? data.training?.tracks.find(item => item.taskIds.includes(problemId)) : undefined;
  const shared = current ? !!current.contribution && !current.contribution.featured : view === 'shared';
  const problems = data.problems.filter(problem =>
    shared ? !!problem.contribution : !problem.contribution || problem.contribution.featured,
  );
  const sections = [
    ['practice-home', tx('首页', 'Home')],
    ['practice-following', tx('关注', 'Following')],
    ['practice-groups', tx('小组', 'Groups')],
    ['practice', tx('精选', 'Featured')],
    ['practice-training', tx('训练', 'Training')],
    ['practice-review', tx('错题本', 'Review')],
    ['practice-lists', tx('题单', 'Lists')],
    ['practice-shared', tx('社区投稿', 'Community')],
    ['practice-contributors', tx('贡献榜', 'Contributors')],
    ['practice-contests', tx('周赛', 'Contests')],
    ['practice-ratings', tx('等级分', 'Ratings')],
    ['practice-board', tx('练习榜', 'Standings')],
    ['practice-mine', tx('我的出题', 'My problems')],
    ['practice-library', tx('收藏与贡献', 'Library')],
    ['practice-inbox', tx('通知', 'Inbox')],
  ] as const;
  const active =
    view && groupsView
      ? 'practice-groups'
      : view && listsView
        ? 'practice-lists'
        : view && trainingView
          ? 'practice-training'
          : view && ratingView
            ? 'practice-ratings'
            : contestView
              ? 'practice-contests'
              : view === 'new' || view?.startsWith('edit-')
                ? 'practice-mine'
                : view
                  ? `practice-${view}`
                  : 'practice';
  const destinations = sections.filter(
    ([hash]) =>
      ((hash !== 'practice-home' && hash !== 'practice-inbox') || data.home) &&
      (hash !== 'practice-training' || data.training) &&
      (hash !== 'practice-review' || data.review) &&
      (hash !== 'practice-lists' || data.lists) &&
      (hash !== 'practice-contests' || data.contests) &&
      (hash !== 'practice-ratings' || data.ratings) &&
      (hash !== 'practice-following' || data.following) &&
      (hash !== 'practice-contributors' || data.contributors) &&
      (hash !== 'practice-groups' || data.studyGroups) &&
      (hash !== 'practice-library' || data.social),
  );
  const mainLinks = ['practice', 'practice-training', 'practice-lists', 'practice-shared', 'practice-contributors'];
  const otherGroups = [
    [tx('我的练习', 'Personal'), ['practice-home', 'practice-review', 'practice-mine', 'practice-library']],
    [tx('竞赛', 'Competition'), ['practice-contests', 'practice-ratings', 'practice-board']],
    [tx('社区', 'Community'), ['practice-following', 'practice-groups', 'practice-inbox']],
  ] as const;
  const profileActive = view === 'player-' + data.memberId;
  const moreLabel = profileActive
    ? tx('我的主页', 'My profile')
    : !mainLinks.includes(active)
      ? destinations.find(([hash]) => hash === active)?.[1]
      : undefined;
  const resetFilters = () => {
    setQuery('');
    setLevel('');
    setTopic('');
    setStatus('');
    if (menu.current) menu.current.open = false;
  };
  const destination = ([hash, label]: (typeof sections)[number]) => (
    <a
      href={'#' + hash}
      key={hash}
      aria-current={hash === active && !profileActive ? 'page' : undefined}
      onClick={resetFilters}
    >
      {hash === 'practice-inbox' ? (
        <span class="inbox-link">
          <Icon name={inbox.data?.unread ? 'bell-ring' : 'bell'} />
          {label}
          {!!inbox.data?.unread && <strong>{inbox.data.unread}</strong>}
        </span>
      ) : (
        label
      )}
    </a>
  );
  const nav = data.contributions && (
    <nav class="lesson-nav" aria-label={tx('练习栏目', 'Practice sections')}>
      <div>{destinations.filter(([hash]) => mainLinks.includes(hash)).map(destination)}</div>
      <details
        ref={menu}
        class="lesson-more"
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary class={moreLabel ? 'is-current' : ''}>
          <span>{moreLabel ?? tx('更多', 'More')}</span>
          {!!inbox.data?.unread && <strong>{inbox.data.unread}</strong>}
          <Icon name="chevron-down" />
        </summary>
        <div>
          {otherGroups.map(([name, hashes], position) => {
            const items = destinations.filter(([hash]) => hashes.some(id => id === hash));
            if (!items.length && !(position === 0 && data.memberId)) return null;
            return (
              <div key={name}>
                <strong>{name}</strong>
                {items.map(destination)}
                {position === 0 && data.memberId && (
                  <a
                    href={playerLink(data.memberId)}
                    onClick={resetFilters}
                    aria-current={profileActive ? 'page' : undefined}
                  >
                    {tx('我的主页', 'My profile')}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </details>
      {view !== 'new' && (
        <a class="button" href="#practice-new">
          <Icon name="plus" />
          {tx('出题', 'Create problem')}
        </a>
      )}
    </nav>
  );
  const workspace = (problem: Problem, next?: Problem, series?: Series) => {
    const editor = (
      <PracticeEditor
        {...props}
        key={`${series?.review ? 'review' : 'practice'}-${problem.digest}`}
        problem={problem}
        next={next}
        series={series}
        attempts={attempts.filter(attempt => attempt.taskId === problem.id)}
        submitted={submitted}
        rewards={problem.contribution ? undefined : data.rewards}
      />
    );
    return (
      <>
        {problem.contribution && (
          <ContributionActions
            key={problem.id}
            problem={problem}
            language={language}
            call={call}
            admin={data.admin}
            signed={signed}
            refresh={refresh}
          />
        )}
        {data.social ? (
          <PracticeDiscussion
            key={problem.digest}
            language={language}
            problem={problem}
            signed={signed}
            postId={props.postId}
            writeSolution={props.writeSolution}
            admin={data.admin}
            handle={data.handle}
            call={call}
            refresh={refresh}
          >
            {editor}
          </PracticeDiscussion>
        ) : (
          editor
        )}
      </>
    );
  };
  if (view === 'plan')
    return (
      <>
        {!problemId && nav}
        {notice}
        <CommunityPlan
          key={`${props.session.draftOwner}-${data.plan?.date}-${data.plan?.revision}`}
          language={language}
          plan={signed ? data.plan : undefined}
          problems={data.problems}
          problemId={problemId}
          workspace={workspace}
          call={call}
          saved={plan => {
            setData(current => current && { ...current, plan });
            refresh();
          }}
        />
      </>
    );
  if (view === 'insights')
    return (
      <>
        {nav}
        {notice}
        <CommunityInsights
          language={language}
          insights={signed ? data.insights : undefined}
          problems={data.problems}
          showPlan={showPlan}
        />
      </>
    );
  if (view === 'review' && data.review)
    return (
      <>
        {!problemId && nav}
        {notice}
        <CommunityReview
          language={language}
          signed={signed}
          review={data.review}
          problems={data.problems}
          attempts={attempts}
          problemId={problemId}
          workspace={workspace}
        />
      </>
    );
  if (view && listsView)
    return (
      <>
        {!/-P\d+$/u.test(view) && nav}
        {notice}
        <CommunityLists
          key={`${props.session.draftOwner}-${view}`}
          view={view}
          language={language}
          data={data}
          signed={signed}
          call={call}
          workspace={workspace}
        />
      </>
    );
  if (view && trainingView && !problemId && data.training)
    return (
      <>
        {nav}
        {notice}
        <CommunityTraining
          language={language}
          training={data.training}
          rewards={data.rewards}
          showInsights={showInsights}
          showPlan={showPlan}
          problems={data.problems}
          trackId={view.split('-')[1]}
          checking={checking}
        />
      </>
    );
  if (view === 'home' || view === 'inbox')
    return (
      <>
        {nav}
        {notice}
        {view === 'home' ? (
          <CommunityHome
            language={language}
            problems={data.problems}
            contributors={data.contributors}
            call={call}
            refresh={refresh}
          />
        ) : (
          <CommunityInbox language={language} problems={data.problems} signed={signed} inbox={inbox} />
        )}
      </>
    );
  if (view && groupsView)
    return (
      <>
        {nav}
        {notice}
        <CommunityGroups
          key={view}
          id={view.split('-')[1]}
          language={language}
          signed={signed}
          practice={data}
          call={call}
          refresh={refresh}
        />
      </>
    );
  if (view === 'following')
    return (
      <>
        {nav}
        {notice}
        <CommunityFollowing language={language} signed={signed} problems={data.problems} call={call} />
      </>
    );
  if (view === 'library')
    return (
      <>
        {nav}
        {notice}
        <PersonalLibrary language={language} signed={signed} problems={data.problems} call={call} />
      </>
    );
  if (view && ratingView)
    return (
      <>
        {nav}
        {notice}
        <CommunityRatings
          key={view}
          language={language}
          call={call}
          playerId={view.split('-')[1]}
          signed={signed}
          practice={data}
        />
      </>
    );
  if (view && contestView)
    return (
      <>
        {nav}
        {notice}
        <CommunityContests
          key={view.split('-').slice(0, 2).join('-')}
          catalog={data.hostedContests ? data.problems : undefined}
          virtualContests={!!data.virtualContests}
          history={items => <PracticeHistory attempts={items} call={call} language={language} />}
          ratings={!!data.ratings}
          view={view}
          signed={signed}
          admin={!!data.admin}
          handle={data.handle}
          language={language}
          call={call}
          checker={props.checker}
          refresh={refresh}
          editor={(contest, problem, reload) => (
            <PracticeEditor
              {...props}
              key={problem.digest}
              problem={problem}
              attempts={contest.attempts.filter(attempt => attempt.taskId === problem.id)}
              contestId={contest.id}
              virtual={!!contest.virtual}
              checker={
                props.checker && !contest.organizer && !!(contest.virtual || data.handle) && contest.phase === 'live'
              }
              submitted={reload}
            />
          )}
        />
      </>
    );
  if (view === 'board' || view === 'contributors') {
    const Board = view === 'contributors' ? ContributorBoard : PracticeBoard;
    return (
      <>
        {nav}
        <Board
          language={language}
          call={call}
          handle={data.handle}
          signed={signed}
          problems={data.problems}
          view={props.view}
        />
      </>
    );
  }
  if (view && view !== 'shared' && !trainingView)
    return (
      <>
        {nav}
        {signed ? (
          <AuthorStudio
            key={view}
            view={view}
            language={language}
            call={call}
            handle={data.handle}
            checker={props.checker}
            refresh={refresh}
          />
        ) : (
          <p class="community-empty">
            <a class="button primary" href={loginHref(`/community.html?lang=${language}#practice-${view}`)}>
              {tx('登录后出题', 'Sign in to create a problem')}
              <Icon name="arrow-right" />
            </a>
          </p>
        )}
      </>
    );
  const trackIds = track && new Set(track.taskIds);
  const eligible = problems.filter(problem => !problem.contribution?.mine && (!trackIds || trackIds.has(problem.id)));
  const completed = eligible.filter(problem => problem.solved).length;
  const progress = `${completed} / ${eligible.length}`;
  const available = (problem: Problem) => !problem.solved && problem.id !== problemId && !checking.has(problem.id);
  if (problemId) {
    const byId = track && new Map(eligible.map(problem => [problem.id, problem]));
    const ordered = track ? track.taskIds.map(id => byId!.get(id)).filter(problem => !!problem) : eligible;
    const position = ordered.findIndex(problem => problem.id === problemId);
    const following =
      ordered.find((problem, index) => index > position && available(problem)) ?? ordered.find(available);
    const trainingBack = track && trainingLink(track.id);
    return (
      <>
        {notice}
        <div class="lesson-bar">
          <a href={trainingBack ?? (shared ? '#practice-shared' : '#practice')}>
            <Icon name="arrow-left" />
            {trainingBack ? tx('返回专题', 'Back to track') : tx('返回题库', 'All problems')}
          </a>
          {track && data.training?.daily === problemId && (
            <strong class={data.training.stats?.dailyCompleted ? 'lesson-success' : undefined}>
              {tx('每日挑战', 'Daily challenge')} · {data.training.date} ·{' '}
              {data.training.stats?.dailyCompleted
                ? tx('今日已完成', 'Completed today')
                : tx('今日待通过', 'Not solved today')}
            </strong>
          )}
          <span>
            {track
              ? current?.topic[language]
              : shared
                ? tx('社区进度', 'Community progress')
                : tx('精选进度', 'Progress')}{' '}
            · {progress}
          </span>
        </div>
        {current ? (
          workspace(
            current,
            following,
            trainingBack
              ? { back: trainingBack, label: tx('返回专题', 'Back to track'), link: trainingLink }
              : undefined,
          )
        ) : (
          <p role="alert">{tx('没有找到这道题，可能已撤下。', 'Problem not found or withdrawn.')}</p>
        )}
      </>
    );
  }
  const next = eligible
    .filter(available)
    .reduce<Problem | undefined>(
      (latest, problem) => (!latest || (problem.lastAttemptAt ?? '') > (latest.lastAttemptAt ?? '') ? problem : latest),
      undefined,
    );
  const filters = [
    {
      label: tx('全部难度', 'All levels'),
      value: level,
      change: setLevel,
      options: [...new Set([...problems.map(problem => problem.difficulty), ...(level ? [Number(level)] : [])])]
        .sort((left, right) => left - right)
        .map(String),
    },
    {
      label: tx('全部主题', 'All topics'),
      value: topic,
      change: setTopic,
      options: [...new Set(problems.map(problem => problem.topic[language]))],
    },
    {
      label: tx('全部状态', 'All statuses'),
      value: status,
      change: setStatus,
      options: [tx('未尝试', 'Untried'), tx('尝试中', 'Attempted'), tx('已通过', 'Solved')],
    },
  ];
  const state = (problem: Problem) =>
    problem.solved
      ? tx('已通过', 'Solved')
      : problem.lastAttemptAt
        ? tx('尝试中', 'Attempted')
        : tx('未尝试', 'Untried');
  const search = query.trim().toLowerCase();
  const shown = problems.filter(
    problem =>
      (!level || String(problem.difficulty) === level) &&
      (!topic || problem.topic[language] === topic) &&
      (!status || state(problem) === status) &&
      (!search ||
        `${problem.id} ${problem.title.zh} ${problem.title.en} ${problem.source ?? ''} ${problem.contribution?.author ?? ''}`
          .toLowerCase()
          .includes(search)),
  );
  const pages = Math.ceil(shown.length / pageSize);
  const at = Math.max(0, Math.min(page, pages - 1));
  const offset = at * pageSize;
  const changePage = (target: number) => {
    setPage(target);
    filtersRef.current?.scrollIntoView({ block: 'start' });
  };
  const pagination = pages > 1 && (
    <nav class="community-pager lesson-pager" aria-label={tx('题目分页', 'Problem pages')}>
      <button disabled={!at} aria-label={tx('首页', 'First page')} onClick={() => changePage(0)}>
        «
      </button>
      <button disabled={!at} aria-label={tx('上一页', 'Previous page')} onClick={() => changePage(at - 1)}>
        ‹
      </button>
      <span aria-live="polite">
        {offset + 1}–{Math.min(offset + pageSize, shown.length)} / {shown.length}
      </span>
      <button disabled={at === pages - 1} aria-label={tx('下一页', 'Next page')} onClick={() => changePage(at + 1)}>
        ›
      </button>
      <button disabled={at === pages - 1} aria-label={tx('末页', 'Last page')} onClick={() => changePage(pages - 1)}>
        »
      </button>
    </nav>
  );
  return (
    <>
      {notice}
      {nav}
      {!shared && (
        <PracticeAchievements
          rewards={data.rewards}
          language={language}
          problems={data.problems}
          checking={checking}
          link={problemLink}
        />
      )}
      <div class={shared ? 'lesson-intro' : 'lesson-intro practice-catalog'}>
        <div>
          <h2>{shared ? tx('社区投稿', 'Community problems') : tx('精选练习', 'Featured exercises')}</h2>
          {shared ? (
            <p class="lesson-meta">
              {tx(
                `共 ${problems.length} 题 · ${completed} 已通过`,
                `${problems.length} problems · ${completed} solved`,
              )}
            </p>
          ) : (
            <div class="community-progress">
              <progress
                class="sr-only"
                aria-label={tx('精选进度', 'Progress')}
                value={completed}
                max={eligible.length || 1}
              />
              <Icon name="circle-check" />
              <span>
                {tx(
                  `已通过 ${completed} / ${eligible.length.toLocaleString(language)}`,
                  `${completed} / ${eligible.length.toLocaleString(language)} solved`,
                )}
              </span>
            </div>
          )}
        </div>
        {shared ? null : next ? (
          <a class="button primary" href={problemLink(next.id)}>
            {problems.some(problem => problem.lastAttemptAt) ? tx('继续练习', 'Continue') : tx('开始练习', 'Start')} ·{' '}
            {next.id} <Icon name="arrow-right" />
          </a>
        ) : completed < eligible.length ? (
          <span role="status">{tx('其余题目正在校验', 'Remaining proofs are being checked')}</span>
        ) : (
          problems.length > 0 && (
            <strong class="lesson-success">
              <Icon name="circle-check" />
              {tx('全部通过', 'All solved')}
            </strong>
          )
        )}
      </div>
      <div class="lesson-tools">
        <div class="lesson-filters" ref={filtersRef}>
          <label>
            <Icon name="search" />
            <input
              type="search"
              value={query}
              aria-label={tx('搜索题目', 'Search problems')}
              placeholder={tx('搜索题号、标题或来源', 'Search by ID, title or source')}
              onInput={event => {
                setPage(0);
                setQuery(event.currentTarget.value);
              }}
            />
          </label>
          {filters.map(filter => (
            <select
              key={filter.label}
              aria-label={filter.label}
              value={filter.value}
              onChange={event => {
                setPage(0);
                filter.change(event.currentTarget.value);
              }}
            >
              <option value="">{filter.label}</option>
              {filter.options.map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ))}
        </div>
        {pagination}
      </div>
      <div class="lesson-columns lesson-labels" aria-hidden="true">
        <span>{tx('状态', 'Status')}</span>
        <span>{tx('题目', 'Problem')}</span>
        <span>{tx('主题', 'Topic')}</span>
        <span>{tx('当前难度', 'Difficulty')}</span>
        <span>{tx('通过人数', 'Solvers')}</span>
      </div>
      <ol
        class="lesson-list"
        start={offset + 1}
        aria-label={shared ? tx('社区投稿', 'Community problems') : tx('精选练习', 'Featured exercises')}
      >
        {shown.slice(offset, offset + pageSize).map(problem => (
          <li key={problem.id}>
            <a class="lesson-columns" data-problem={problem.id} href={problemLink(problem.id)}>
              <span class={`lesson-state${problem.solved ? ' lesson-success' : ''}`}>
                <Icon name={problem.solved ? 'circle-check' : problem.lastAttemptAt ? 'circle-dot' : 'circle-dashed'} />
                {state(problem)}
              </span>
              <span class="lesson-name">
                <span>{problem.id}</span>
                <strong>
                  {problem.title[language]}
                  {problem.source && <small>{problem.source}</small>}
                  {problem.contribution && (
                    <small>
                      @{problem.contribution.author}
                      {problem.contribution.featured && tx(' · 精选', ' · Featured')}
                      {!!problem.contribution.reports?.length &&
                        tx(
                          ` · ${problem.contribution.reports.length} 条举报`,
                          ` · ${problem.contribution.reports.length} reports`,
                        )}
                    </small>
                  )}
                </strong>
              </span>
              <span class="lesson-topic">{problem.topic[language]}</span>
              <Difficulty problem={problem} language={language} />
              <span class="lesson-count">
                <Icon name="users" />
                <span class="sr-only">{tx('通过人数', 'Solvers')}</span>
                {problem.solvers}
              </span>
              <Icon name="chevron-right" />
            </a>
          </li>
        ))}
      </ol>
      {pagination}
      {!shown.length && (
        <p class="community-empty">
          {problems.length ? (
            <>
              {tx('没有符合条件的题目。', 'No matching problems.')}{' '}
              <button
                class="community-link"
                onClick={() => {
                  setPage(0);
                  setQuery('');
                  filters.forEach(filter => filter.change(''));
                }}
              >
                {tx('清除筛选', 'Clear filters')}
              </button>
            </>
          ) : (
            tx('还没有练习题。', 'No exercises yet.')
          )}
        </p>
      )}
      <PracticeHistory attempts={attempts} call={call} language={language} rewards={data.rewards} />
    </>
  );
}

function PracticeEditor({
  problem,
  next,
  series,
  attempts,
  session,
  language,
  call,
  checker,
  submitted,
  rewards,
  contestId,
  virtual,
}: Props & {
  problem: Problem;
  contestId?: string;
  virtual?: boolean;
  series?: Series;
  next?: Problem;
  attempts: PracticeAttempt[];
  submitted: (attempt: PracticeAttempt) => void;
  rewards?: PracticeRewards;
}) {
  const tx = translate(language);
  const signed = Boolean(session.account) || session.auth === 'none';
  const review = series?.review;
  const [sentId, setSentId] = useState<string>();
  const key = virtual
    ? `theoremos.virtual.${contestId}.${problem.digest}.`
    : contestId?.startsWith('H')
      ? `theoremos.hosted.${contestId}.${problem.digest}.`
      : review
        ? `theoremos.review.${review.date}.${problem.digest}.`
        : `theoremos.practice.${problem.digest}.`;
  const guest = `${key}guest`;
  const draft = signed ? `${key}${session.draftOwner}` : guest;
  const [proof, setProof] = useState(() => {
    try {
      return sessionStorage.getItem(guest) ?? sessionStorage.getItem(draft) ?? '';
    } catch {
      return '';
    }
  });
  const [storageError, setStorageError] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const latest = review?.active && attempts[0]?.status === 'accepted' ? undefined : attempts[0];
  const contestLink = contestId ? `#practice-${virtual ? 'virtual' : 'contest'}-${contestId}` : undefined;
  const editorLink =
    series?.link(problem.id) ?? (contestLink ? `${contestLink}-${problem.id}` : problemLink(problem.id));
  const nextLink = next ? (series?.link(next.id) ?? problemLink(next.id)) : series?.back;
  const waiting = sending || attempts.some(pending);
  const accepted = !!rewards && !waiting && !error && latest?.status === 'accepted';
  const receipt = accepted ? rewards.recent[latest.id] : undefined;
  const fresh = !!receipt && latest?.id === sentId;
  const feedback = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!fresh || !feedback.current) return;
    const { top, bottom } = feedback.current.getBoundingClientRect();
    if (top <= window.innerHeight + 12 && bottom > window.innerHeight - 16)
      feedback.current.scrollIntoView({ block: 'nearest' });
  }, [fresh]);
  const nextAction = problem.solved && !review?.active && (
    <a
      class={accepted && next ? 'button primary' : undefined}
      href={
        contestLink ??
        nextLink ??
        (problem.contribution && !problem.contribution.featured ? '#practice-shared' : '#practice')
      }
    >
      {contestId
        ? virtual
          ? tx('返回虚拟赛', 'Virtual contest overview')
          : contestId.startsWith('H')
            ? tx('返回自办赛', 'Contest overview')
            : tx('返回周赛', 'Contest overview')
        : next
          ? `${tx('下一题', 'Next')} · ${next.id}`
          : (series?.label ?? tx('返回题库', 'All problems'))}
      <Icon name="arrow-right" />
    </a>
  );
  useLayoutEffect(() => {
    try {
      if (proof) sessionStorage.setItem(draft, proof);
      else sessionStorage.removeItem(draft);
      if (signed) sessionStorage.removeItem(guest);
    } catch {
      setStorageError(true);
    }
  }, [proof, draft]);
  const submit = async () => {
    if (!signed || waiting || !checker || !proof.trim()) return;
    setSending(true);
    setError('');
    try {
      const result = await call<{ submission: PracticeAttempt }>(
        contestId
          ? `/api/community/contests/${contestId}${virtual ? '/virtual' : ''}/submissions`
          : '/api/community/practice/submissions',
        {
          taskId: problem.id,
          digest: problem.digest,
          proof,
        },
      );
      setSentId(result.submission.id);
      submitted(result.submission);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setSending(false);
    }
  };
  return (
    <>
      <div class="lesson-workspace">
        <section>
          <div class="lesson-meta">
            {problem.id} · {problem.topic[language]} · {problem.difficulty}
          </div>
          <h2 class="lesson-title" tabIndex={-1}>
            {problem.title[language]}
          </h2>
          <p class="lesson-description">{problem.description[language]}</p>
          {problem.prelude && (
            <>
              <h3>{tx('前置定义', 'Definitions')}</h3>
              <pre dir="ltr">{problem.prelude}</pre>
            </>
          )}
          <h3>{tx('目标命题', 'Goal')}</h3>
          <pre class="lesson-goal" dir="ltr">
            <code>{problem.statement}</code>
          </pre>
          {problem.hint[language] && (
            <details class="lesson-hint">
              <summary>{tx('提示', 'Hint')}</summary>
              <p>{problem.hint[language]}</p>
            </details>
          )}
          {!contestId && <DifficultyDetails problem={problem} language={language} />}
          {!problem.contribution && !contestId && (
            <p class="lesson-meta">
              {tx('来源', 'Source')} · {problem.source ?? tx('TheoremOS 原创', 'TheoremOS original')}
            </p>
          )}
          {problem.contribution && (
            <p class="lesson-meta">
              {tx('来源与许可', 'Source and license')} · {problem.contribution.source}
            </p>
          )}
          {problem.contribution?.mine && (
            <p class="lesson-meta">
              {tx('作者自测，不计入通过人数或榜单。', 'Author tests do not count toward solves or rankings.')}
            </p>
          )}
          {nextAction && !accepted && (
            <div class="lesson-bar">
              <strong class="lesson-success">
                <Icon name="circle-check" />
                {tx('已通过', 'Solved')}
              </strong>
              {nextAction}
            </div>
          )}
        </section>
        <section class="lesson-editor">
          <div class="lesson-bar">
            <label for="lesson-proof">{tx('我的证明', 'My proof')}</label>
            <span>{problem.environment === 'mathlib' ? 'Mathlib' : 'Lean core'}</span>
          </div>
          <div class="lesson-source">
            <code dir="ltr">theorem solution : {problem.statement} := by</code>
            <textarea
              id="lesson-proof"
              dir="ltr"
              rows={8}
              wrap="off"
              spellcheck={false}
              value={proof}
              autoCapitalize="off"
              autoComplete="off"
              placeholder="intro …"
              onInput={event => {
                setProof(event.currentTarget.value);
                setError('');
              }}
            />
          </div>
          {storageError && (
            <p role="alert">
              {tx('草稿未保存，离开前请复制证明。', 'Draft not saved. Copy your proof before leaving.')}
            </p>
          )}
          <div class="lesson-submit">
            {!problem.solved && !problem.contribution && !contestId && (rewards || !signed) && (
              <PracticeOffer language={language} rewards={rewards} problem={problem} />
            )}
            {signed ? (
              <button
                class={accepted && next ? 'button' : 'button primary'}
                disabled={!checker || waiting || !proof.trim()}
                onClick={submit}
              >
                <Icon name="shield-check" />
                {waiting
                  ? tx('等待校验…', 'Checking…')
                  : contestId
                    ? virtual
                      ? tx('提交虚拟赛', 'Submit to virtual contest')
                      : tx('提交赛题', 'Submit to contest')
                    : tx('提交校验', 'Submit proof')}
              </button>
            ) : (
              <a class="button primary" href={loginHref(`/community.html?lang=${language}${editorLink}`)}>
                {tx('登录并提交', 'Sign in to submit')} <Icon name="arrow-right" />
              </a>
            )}
          </div>
          <div ref={feedback} class="practice-result">
            <div role="status" class="lesson-feedback">
              {error ? (
                <p role="alert">{error}</p>
              ) : waiting ? (
                tx('正在等待 Lean 校验…', 'Waiting for Lean…')
              ) : receipt && rewards ? (
                <SolveReward language={language} rewards={rewards} receipt={receipt} fresh={fresh} />
              ) : (
                latest && (
                  <>
                    <strong class={latest.status === 'accepted' ? 'lesson-success' : ''}>
                      {attemptLabel(latest, language)}
                    </strong>
                    {latest.status === 'accepted' && rewards && problem.solved && (
                      <span> · {tx('这道题的首过经验已领取', 'First-solve XP already earned')}</span>
                    )}
                    {latest.reason && (
                      <pre>
                        {latest.line && `${tx('第 ', 'Line ')}${latest.line}${tx(' 行：', ': ')}`}
                        {localizeMessage(latest.reason)}
                      </pre>
                    )}
                  </>
                )
              )}
            </div>
            {accepted && nextAction && (
              <div class="practice-continue">
                {next && !next.solved && !next.contribution && (
                  <PracticeOffer language={language} rewards={rewards} problem={next} upNext />
                )}
                {nextAction}
              </div>
            )}
          </div>
        </section>
      </div>
      <PracticeHistory attempts={attempts} language={language} call={call} rewards={rewards} />
    </>
  );
}

function attemptLabel(item: PracticeAttempt, language: Props['language']) {
  const tx = translate(language);
  if (item.interrupted) return tx('校验中断，可重试', 'Check interrupted. Retry.');
  if (pending(item)) return item.status === 'queued' ? tx('排队中', 'Queued') : tx('校验中', 'Checking');
  return item.status === 'accepted' ? tx('通过', 'Accepted') : tx('未通过', 'Not accepted');
}

function PracticeHistory({
  attempts,
  language,
  call,
  rewards,
}: Pick<Props, 'language' | 'call'> & { attempts: PracticeAttempt[]; rewards?: PracticeRewards }) {
  const tx = translate(language);
  const [sources, setSources] = useState<Record<string, string>>({});
  if (!attempts.length) return null;
  const show = async (id: string) => {
    if (sources[id]) return;
    try {
      const { submission } = await call<{ submission: { source: string } }>(`/api/community/submissions/${id}`);
      setSources(current => ({ ...current, [id]: submission.source }));
    } catch (failure) {
      setSources(current => ({ ...current, [id]: message(failure) }));
    }
  };
  return (
    <section class="lesson-history">
      <h3>{tx('我的提交', 'My submissions')}</h3>
      {attempts.map(item => (
        <details
          key={item.id}
          onToggle={event => {
            if (event.currentTarget.open) void show(item.id);
          }}
        >
          <summary>
            <span>{item.taskId}</span>{' '}
            <strong class={item.status === 'accepted' ? 'lesson-success' : ''}>{attemptLabel(item, language)}</strong>{' '}
            {rewards?.recent[item.id] && <span class="lesson-success">+{rewards.recent[item.id]!.xp} XP</span>}{' '}
            <time dateTime={item.submittedAt}>{new Date(item.submittedAt).toLocaleString(language)}</time>
          </summary>
          {item.reason && <pre>{localizeMessage(item.reason)}</pre>}
          <pre>{sources[item.id] ?? tx('正在读取证明…', 'Loading proof…')}</pre>
        </details>
      ))}
    </section>
  );
}

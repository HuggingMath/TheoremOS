import { useEffect, useRef, useState } from 'preact/hooks';
import type { CommunitySubmission, ResearchDesk as Desk, ResearchLemma } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import type { LiteraturePaper } from './goldbachSources';
import type { ProofCall } from './PublicProofRoom';
import type { OpenProblem } from './openProblems';
import type { PaperActivity, PaperThread } from './paperDiscussions';
import { CommunityResearchBrief } from './CommunityResearchBrief';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  signed: boolean;
  proofOwner?: string;
  lemma?: string;
  paper?: LiteraturePaper;
  readingPaper?: LiteraturePaper;
  activity?: PaperActivity;
  overview: boolean;
  hidden: boolean;
  call: ProofCall;
  refresh: () => void;
};
type Detail = {
  submissions: Pick<CommunitySubmission, 'id' | 'status' | 'submittedAt' | 'reason'>[];
  solution?: { who: string; source: string };
};
const api = '/api/community';
const labels = (language: Props['language']) => (zh: string, en: string) => (language === 'zh' ? zh : en);
const message = (failure: unknown) => localizeMessage((failure as Error).message);
const text = (task: ResearchLemma, language: Props['language']) =>
  language === 'en' && task.research.english
    ? task.research.english
    : { title: task.title, description: task.description, route: task.research.route };
const link = (id: string, task: string) => `#research-open-${id}@lemma-${task.toLowerCase()}`;
const state = (item: ResearchLemma) =>
  item.status === 'solved' ? 'verified' : item.workers.length ? 'working' : 'available';

export function MapJump({ language, back }: Pick<Props, 'language'> & { back?: string }) {
  const tx = labels(language);
  return (
    <button
      class="community-link desk-map-jump"
      onClick={() => {
        if (back) location.hash = `#research-open-${back}`;
        requestAnimationFrame(() => {
          const map = document.querySelector<HTMLElement>('.research-desk');
          map?.focus({ preventScroll: true });
          map?.scrollIntoView({ block: 'start' });
        });
      }}
    >
      <Icon name="network" />
      {back ? tx('返回地图', 'Back to map') : tx('直达研究地图', 'Jump to map')}
    </button>
  );
}

type Draft = { source: string; body: string; saved: boolean };

function readDraft(key: string, source: string): Draft | undefined {
  try {
    const stored = sessionStorage.getItem(key);
    const draft = stored && JSON.parse(stored);
    if (draft?.source === source && typeof draft.body === 'string') return { source, body: draft.body, saved: true };
  } catch {
    return undefined;
  }
}

function LemmaWork({
  task,
  desk,
  language,
  signed,
  call,
  refresh,
  problem,
  lemma,
  proofOwner,
  drafts,
}: Props & { task: ResearchLemma; desk: Desk; drafts: Map<string, Draft> }) {
  const tx = labels(language);
  const [detail, setDetail] = useState<Detail>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const template = `import ${task.module}\n\ntheorem solution : ${task.module}.Goal := by\n  `;
  const storageKey = `theoremos.community.lean:${proofOwner}:${problem.id}:${task.id}`;
  const [edit, setEdit] = useState(() => {
    const current = drafts.get(task.id);
    if (current?.source === task.source) return current;
    return signed && proofOwner ? readDraft(storageKey, task.source) : undefined;
  });
  const draft = edit?.body ?? template;
  const save = (body: string) => {
    const changed = body !== template;
    let saved = false;
    if (proofOwner) {
      try {
        if (changed) sessionStorage.setItem(storageKey, JSON.stringify({ source: task.source, body }));
        else sessionStorage.removeItem(storageKey);
        saved = true;
      } catch {
        saved = false;
      }
    }
    const next = { source: task.source, body, saved };
    drafts.set(task.id, next);
    setEdit(next);
  };
  const [revision, setRevision] = useState(0);
  const [handle, setHandle] = useState('');
  const [prompt, setPrompt] = useState('');
  const mine = task.workers.find(person => person.mine);
  const info = text(task, language);
  const target = link(problem.id, task.id);
  const endpoint = `${api}/tasks/${task.id}`;
  const statuses = {
    queued: tx('排队中', 'Queued'),
    checking: tx('核验中', 'Checking'),
    accepted: tx('核验通过', 'Accepted'),
    rejected: tx('未通过', 'Rejected'),
    late: tx('已结题', 'Closed'),
  };
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const result = await call<Detail>(endpoint);
        if (disposed) return;
        setDetail(result);
        if (result.submissions.some(item => item.status === 'queued' || item.status === 'checking'))
          timer = setTimeout(load, 3500);
        if (result.solution && task.status !== 'solved') refresh();
      } catch (failure) {
        if (!disposed) setError(message(failure));
      }
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [endpoint, task.status, task.submissions, revision]);
  const act = async (action: 'claim' | 'release' | 'submit') => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!desk.handle) {
        await call(`${api}/profile`, { handle: handle.trim() });
        window.dispatchEvent(new Event('community-profile-change'));
      }
      if (action === 'submit') {
        await call(`${api}/submissions`, { taskId: task.id, source: draft });
        setNotice(tx('已提交，核验结果见下方记录。', 'Submitted. See checks below.'));
      } else await call(`${endpoint}/${action}`, {});
      setRevision(value => value + 1);
      refresh();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  const copyTask = async () => {
    const body = [
      `${problem.title[language]} · ${task.id} · ${info.title}`,
      info.description,
      tx(
        `只证明以下固定的 Lean 命题，保留所有假设，不使用 sorry 或新增公理。返回完整的 Submission.lean 供我检查。`,
        'Prove only the frozen Lean goal below, retaining all assumptions. No sorry or new axioms. Return a complete Submission.lean for review.',
      ),
      new URL(target, location.href).href,
      task.file,
      task.source,
      'Submission.lean',
      template.trimEnd(),
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(body);
      setNotice(tx('已复制命题和证明模板，可粘贴给研究助手。', 'Copied the target and proof template for your agent.'));
    } catch {
      setPrompt(body);
    }
  };
  const dependencies = desk.tasks.filter(item => task.research.dependsOn.includes(item.id));
  const downstream = desk.tasks.filter(item => item.research.dependsOn.includes(task.id));
  const relations = (items: ResearchLemma[], label: string) =>
    !!items.length && (
      <div class="desk-relations">
        <span>{label}</span>
        {items.map(item => (
          <a key={item.id} href={link(problem.id, item.id)} title={text(item, language).title}>
            {item.id}
            {item.status === 'solved' && <Icon name="check" />}
          </a>
        ))}
      </div>
    );
  return (
    <section class="lemma-work" tabIndex={-1} aria-label={task.id}>
      <div class="desk-line">
        <a href={target}>{task.id}</a>
        <span>{task.environment === 'mathlib' ? 'Mathlib' : 'Lean 4'}</span>
        <MapJump language={language} back={problem.id} />
      </div>
      <h4>{info.title}</h4>
      <div class="research-prose">
        <Rich text={info.description} />
      </div>
      {relations(dependencies, tx('前置引理', 'Prerequisites'))}
      {dependencies.length > 0 && (
        <p class="desk-muted">
          {tx('前提已核验', 'Prerequisites verified:')} {dependencies.filter(item => item.status === 'solved').length} /{' '}
          {task.research.dependsOn.length}
          {tx('。核验本节点不会同时证明前提。', '. Checking this goal does not prove its assumptions.')}
        </p>
      )}
      {relations(downstream, tx('用于', 'Used by'))}
      <details class="lemma-source">
        <summary>
          {tx('固定命题', 'Frozen goal')} · <code>{task.statement}</code>
        </summary>
        <small>{task.file}</small>
        <pre class="community-code">{task.source}</pre>
      </details>
      {detail?.solution && (
        <details open>
          <summary>
            {tx('查看核验证明', 'Verified proof')} · {detail.solution.who}
          </summary>
          <pre class="community-code">{detail.solution.source}</pre>
        </details>
      )}
      {task.status === 'open' && (
        <>
          {task.workers.length > 0 && (
            <p class="desk-muted">
              {tx('正在研究：', 'Working: ')}
              {task.workers.map(person => person.name).join(' · ')}
            </p>
          )}
          {mine && (
            <p class="desk-muted">
              {tx('我的认领到期：', 'Claim expires: ')}
              {new Date(mine.expiresAt).toLocaleString(language)}
            </p>
          )}
          {!signed ? (
            <a class="button primary" href={loginHref(`/community.html?lang=${language}${target}`)}>
              {tx('登录认领引理', 'Sign in to claim')}
            </a>
          ) : (
            <>
              {!desk.handle && (
                <label class="desk-field">
                  {tx('首次参与请设置公开署名', 'Choose a public handle to participate')}
                  <input maxLength={24} value={handle} onInput={event => setHandle(event.currentTarget.value)} />
                </label>
              )}
              <div class="desk-actions">
                <button
                  class="button primary"
                  disabled={busy || (!desk.handle && handle.trim().length < 2)}
                  onClick={() => void act('claim')}
                >
                  {mine ? tx('续期认领', 'Renew claim') : tx('认领引理', 'Claim lemma')}
                </button>
                {mine && (
                  <button class="community-link" disabled={busy} onClick={() => void act('release')}>
                    {tx('释放认领', 'Release')}
                  </button>
                )}
                <button class="community-link" onClick={() => void copyTask()}>
                  <Icon name="copy" />
                  {tx('复制给 Agent', 'Copy for agent')}
                </button>
              </div>
              {prompt && (
                <textarea
                  aria-label={tx('研究任务', 'Research task')}
                  readOnly
                  rows={4}
                  value={prompt}
                  onFocus={event => event.currentTarget.select()}
                />
              )}
              <p class="desk-muted">
                {tx('认领不排他，可以并行尝试。', 'Claims are non-exclusive. Parallel attempts are welcome.')}
              </p>
              <details class="desk-submit">
                <summary>
                  {tx('提交 Lean 证明', 'Submit a Lean proof')}
                  {draft !== template && <small> · {tx('有草稿', 'Draft')}</small>}
                </summary>
                <textarea
                  aria-label={tx('引理证明', 'Lemma proof')}
                  value={draft}
                  rows={8}
                  onInput={event => save(event.currentTarget.value)}
                  spellcheck={false}
                />
                {edit && (draft !== template || !edit.saved) && (
                  <div class="desk-line desk-draft">
                    <small role="status">
                      {edit.saved
                        ? tx('草稿已保存在此标签页，刷新后可恢复。', 'Saved in this tab. Refreshing keeps your draft.')
                        : tx(
                            '浏览器存储不可用，刷新前请复制证明。',
                            'Storage unavailable. Copy your proof before reloading.',
                          )}
                    </small>
                    {draft !== template && (
                      <button
                        class="community-link"
                        onClick={() => {
                          if (
                            window.confirm(
                              tx('清除此引理的草稿并恢复模板？', 'Discard this draft and restore the template?'),
                            )
                          )
                            save(template);
                        }}
                      >
                        {tx('恢复模板', 'Restore template')}
                      </button>
                    )}
                  </div>
                )}
                {desk.checker ? (
                  <button
                    class="button primary"
                    disabled={busy || !draft.trim() || (!desk.handle && handle.trim().length < 2)}
                    onClick={() => void act('submit')}
                  >
                    {tx('提交核验', 'Submit for checking')}
                  </button>
                ) : (
                  <p class="desk-muted">
                    {tx('此服务暂未连接 Lean 核验器。', 'Lean checking is unavailable on this server.')}
                  </p>
                )}
              </details>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!!detail?.submissions.length && (
        <details open>
          <summary>
            {tx('最近核验记录', 'Recent checks')} · {task.submissions}
          </summary>
          {detail.submissions.slice(0, 5).map(item => (
            <div key={item.id} class="desk-muted">
              {new Date(item.submittedAt).toLocaleString(language)} · {statuses[item.status]}
              {item.reason && <pre class="community-code">{item.reason}</pre>}
            </div>
          ))}
        </details>
      )}
      <button
        class="community-link"
        onClick={() => {
          if (lemma !== task.id) location.hash = target;
          requestAnimationFrame(() => {
            const room = document.querySelector<HTMLElement>('.proof-room');
            room?.focus({ preventScroll: true });
            room?.scrollIntoView({ block: 'start' });
          });
        }}
      >
        <Icon name="message-square" />
        {tx('讨论这条引理', 'Discuss this lemma')} <Icon name="arrow-down" />
      </button>
    </section>
  );
}

function PublishLemma({ desk, problem, language, call, refresh }: Props & { desk: Desk }) {
  const tx = labels(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <details class="desk-publish">
      <summary>{tx('发布研究引理', 'Publish a lemma')}</summary>
      <form
        class="research-form"
        onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const fields = new FormData(form);
          setBusy(true);
          setError('');
          try {
            const result = await call<{ task: { id: string } }>(`${api}/tasks`, {
              title: fields.get('title'),
              description: fields.get('description'),
              statement: fields.get('statement'),
              prelude: fields.get('prelude'),
              environment: fields.get('environment'),
              research: { problemId: problem.id, route: fields.get('route'), dependsOn: fields.getAll('dependsOn') },
            });
            form.reset();
            form.closest('details')?.removeAttribute('open');
            refresh();
            location.hash = link(problem.id, result.task.id);
          } catch (failure) {
            setError(message(failure));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy || !desk.checker}>
          <label>
            {tx('研究路线（可新建）', 'Route (existing or new)')}
            <input required name="route" list="desk-routes" maxLength={64} />
          </label>
          <datalist id="desk-routes">
            {[...new Set(desk.tasks.map(task => task.research.route))].map(route => (
              <option key={route} value={route} />
            ))}
          </datalist>
          <label>
            {tx('引理标题', 'Lemma title')}
            <input required name="title" maxLength={120} />
          </label>
          <label>
            {tx('数学说明与假设', 'Statement and hypotheses')}
            <textarea name="description" required maxLength={4000} />
          </label>
          <label>
            {tx('环境', 'Environment')}
            <select name="environment">
              <option value="standard">Lean 4</option>
              <option value="mathlib">Mathlib</option>
            </select>
          </label>
          <label>
            {tx('前置定义（可选）', 'Definitions (optional)')}
            <textarea name="prelude" />
          </label>
          <label>
            {tx('固定 Lean 命题（Prop）', 'Frozen Lean proposition')}
            <textarea name="statement" required />
          </label>
          {!!desk.tasks.length && (
            <div>
              {tx(
                '路线依赖（须在命题中显式写明用到的假设）',
                'Dependencies (state assumptions explicitly in the goal)',
              )}
              {desk.tasks.map(task => (
                <label class="desk-check" key={task.id}>
                  <input type="checkbox" name="dependsOn" value={task.id} />
                  {task.id} · {text(task, language).title}
                </label>
              ))}
            </div>
          )}
          <button class="button primary">{tx('编译并发布', 'Compile and publish')}</button>
        </fieldset>
      </form>
      {!desk.checker && <p>{tx('需连接 Lean 核验器。', 'Lean checking is required.')}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

function PaperDiscussion({
  problem,
  language,
  activity,
  thread,
}: Pick<Props, 'problem' | 'language' | 'activity'> & { thread?: PaperThread }) {
  const tx = labels(language);
  if (!thread) {
    return (
      <p class="paper-empty">
        {activity?.unavailable
          ? tx('暂时无法读取讨论。', 'Discussion unavailable.')
          : activity?.threads
            ? tx('还没有公开讨论引用这篇论文。', 'No public contributions cite this paper yet.')
            : tx('正在读取讨论…', 'Loading discussion…')}
      </p>
    );
  }
  return (
    <details class="paper-thread" open>
      <summary>
        {tx(`${thread.citations} 条引用`, `Citations: ${thread.citations}`)}
        {!!thread.gaps && <span>{tx(` · ${thread.gaps} 处缺口标注`, ` · Gaps flagged: ${thread.gaps}`)}</span>}
      </summary>
      <div>
        {thread.entries.map(({ step, number, citation }) => (
          <a
            key={step.id}
            href={`#research-open-${problem.id}@${step.kind === 'gap' ? 'gap-' : ''}${step.id}`}
            onClick={event => {
              if (location.hash === event.currentTarget.hash) {
                const post = document.getElementById(`proof-${step.id}`);
                post?.focus({ preventScroll: true });
                post?.scrollIntoView({ block: 'center' });
              }
            }}
          >
            <span>
              #{number} · <bdi>{step.author.name}</bdi>
              {step.kind === 'gap' && <strong>{tx('指出缺口', 'Flagged a gap')}</strong>}
              {number !== citation && tx(` · 引用见 #${citation}`, ` · Cited in #${citation}`)}
            </span>
            <span>{step.title || step.body}</span>
            <Icon name="arrow-right" />
          </a>
        ))}
      </div>
    </details>
  );
}

export function ResearchDesk(props: Props) {
  const { problem, language, lemma, call } = props;
  const tx = labels(language);
  const [desk, setDesk] = useState<Desk>();
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [list, setList] = useState(false);
  const [sourceUrl, setSourceUrl] = useState(props.readingPaper?.url ?? '');
  const selectPaper = (paper?: LiteraturePaper) => {
    setSourceUrl(paper?.url ?? '');
    if (props.readingPaper) location.hash = `#research-open-${problem.id}${paper ? `@paper-${paper.id}` : ''}`;
  };
  const [revision, setRevision] = useState(0);
  const drafts = useRef(new Map<string, Draft>());
  const sheet = useRef<HTMLElement>(null);
  const refresh = () => setRevision(value => value + 1);
  useEffect(() => {
    let disposed = false;
    const load = async () => {
      try {
        const result = await call<Desk>(`${api}/research/${problem.id}/desk`);
        if (!disposed) {
          setDesk(result);
          setError('');
        }
      } catch (failure) {
        if (!disposed) setError(message(failure));
      }
    };
    void load();
    window.addEventListener('community-profile-change', refresh);
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 15000);
    return () => {
      disposed = true;
      window.removeEventListener('community-profile-change', refresh);
      clearInterval(timer);
    };
  }, [revision, problem.id, call]);
  const tasks = desk?.tasks ?? [];
  const active = tasks.find(item => item.id === lemma);
  useEffect(() => {
    if (props.paper) {
      setSourceUrl(props.paper.url);
      return;
    }
    if (!lemma || !active) return;
    const frame = requestAnimationFrame(() => {
      const work = sheet.current?.querySelector<HTMLElement>('.lemma-work');
      if (!work) return;
      const mobile = window.matchMedia('(max-width: 760px)').matches;
      const bounds = work.getBoundingClientRect();
      if (mobile || bounds.top < 0 || bounds.top > window.innerHeight / 2) {
        (mobile ? work : sheet.current)?.scrollIntoView({ block: 'start' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [lemma, active?.id, props.paper]);
  const routes = [...new Set(tasks.map(item => item.research.route))];
  const done = tasks.filter(item => item.status === 'solved');
  const workers = new Set(tasks.flatMap(item => item.workers.map(person => person.name)));
  const credits = new Map<string, number>();
  for (const item of done) if (item.solver) credits.set(item.solver, (credits.get(item.solver) ?? 0) + 1);
  const events = {
    published: tx('发布', 'Published'),
    claimed: tx('认领', 'Claimed'),
    released: tx('释放', 'Released'),
    submitted: tx('提交证明', 'Submitted'),
    accepted: tx('核验通过', 'Verified'),
    rejected: tx('未通过', 'Rejected'),
    late: tx('结题后提交', 'Late'),
  };
  const statuses = {
    available: tx('可认领', 'Available'),
    working: tx('研究中', 'In progress'),
    verified: tx('已核验', 'Verified'),
  };
  const matches = tasks.filter(item => {
    const info = text(item, language);
    const include =
      filter === 'all' || filter === state(item) || (filter === 'mine' && item.workers.some(person => person.mine));
    return (
      include &&
      `${item.id} ${info.title} ${info.route} ${info.description}`.toLowerCase().includes(query.trim().toLowerCase())
    );
  });
  const byId = new Map(tasks.map(item => [item.id, item]));
  const hasEdges = tasks.some(item => item.research.dependsOn.length);
  const diagram = hasEdges && !list;
  const atlas =
    diagram &&
    !lemma &&
    routes.length === 2 &&
    routes.every(
      route => tasks.filter(item => item.research.route === route && item.research.dependsOn.length).length === 1,
    ) &&
    problem.mapGoal;
  const branch = atlas && atlas.branches.find(item => item.papers.some(paper => paper.url === sourceUrl));
  const source = branch && branch.papers.find(paper => paper.url === sourceUrl);
  const related = branch && byId.get(branch.lemma);
  useEffect(() => {
    if (!props.readingPaper) return;
    setList(false);
    setSourceUrl(props.readingPaper.url);
  }, [props.readingPaper]);
  useEffect(() => {
    if (!source || source !== props.readingPaper) return;
    const frame = requestAnimationFrame(() => {
      const note = sheet.current?.querySelector<HTMLElement>('#paper-note');
      note?.focus({ preventScroll: true });
      note?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [source, props.readingPaper]);
  const shared = new Set<string>();
  const usedBy = new Map<string, string>();
  for (const item of tasks) {
    for (const id of item.research.dependsOn) {
      if (usedBy.has(id) && usedBy.get(id) !== item.research.route) shared.add(id);
      usedBy.set(id, item.research.route);
    }
  }
  const node = (item: ResearchLemma) => (
    <a
      key={item.id}
      class="desk-node"
      href={link(problem.id, item.id)}
      data-state={state(item)}
      title={statuses[state(item)]}
      aria-current={active?.id === item.id ? 'true' : undefined}
    >
      <code>{item.id}</code>
      <span>
        {text(item, language).title}
        {shared.has(item.id) && <em>{tx('共用', 'Shared')}</em>}
        {!diagram && item.research.dependsOn.length > 0 && (
          <small>
            {item.research.dependsOn.join(' + ')} → {item.id}
          </small>
        )}
      </span>
      {(!diagram || atlas || state(item) !== 'available') && <small>{statuses[state(item)]}</small>}
    </a>
  );
  const drawRoute = (entries: ResearchLemma[]) => {
    const targets = entries.filter(item => item.research.dependsOn.length > 0);
    const inputs = new Set(targets.flatMap(item => item.research.dependsOn));
    return (
      <>
        {targets.map(target => (
          <div key={target.id} class="desk-join" data-target={target.id}>
            <div
              class="desk-inputs"
              role="group"
              aria-label={tx(`${target.id} 的前置引理`, `Prerequisites for ${target.id}`)}
            >
              {atlas && (
                <svg class="desk-wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {target.research.dependsOn.map((id, index, ids) => {
                    const start = ((index + 0.5) * 100) / ids.length;
                    return <path key={id} d={`M0 ${start} C52 ${start} 48 50 100 50`} />;
                  })}
                </svg>
              )}
              {target.research.dependsOn.map(id => {
                const item = byId.get(id);
                return (
                  <div class="desk-input" key={id}>
                    {item ? (
                      node(item)
                    ) : (
                      <small>
                        {id} · {tx('不可用', 'Unavailable')}
                      </small>
                    )}
                  </div>
                );
              })}
            </div>
            <div class="desk-output">
              {node(target)}
              {atlas && (
                <div class="desk-tally">
                  {tx('前提已核验', 'Premises checked')}{' '}
                  {target.research.dependsOn.filter(id => byId.get(id)?.status === 'solved').length} /{' '}
                  {target.research.dependsOn.length}
                </div>
              )}
            </div>
          </div>
        ))}
        {entries.filter(item => !inputs.has(item.id) && !item.research.dependsOn.length).map(node)}
      </>
    );
  };
  const map = (
    <section
      ref={sheet}
      hidden={props.hidden}
      class="research-desk"
      tabIndex={-1}
      aria-label={tx('共证研究台', 'Research desk')}
    >
      {error && (
        <p role="alert">
          {error}{' '}
          <button class="community-link" onClick={refresh}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      )}
      {!desk && !error && <p role="status">{tx('正在读取研究路线…', 'Loading research routes…')}</p>}
      {desk && (
        <>
          <header class="desk-line desk-heading">
            <h3>
              <Icon name="network" />
              {tx('研究地图', 'Research map')}
              {atlas && (
                <small>
                  {tx(
                    `${routes.length} 条路线 · ${tasks.length} 条引理`,
                    `${routes.length} routes · ${tasks.length} lemmas`,
                  )}
                </small>
              )}
            </h3>
            {atlas && (
              <button
                class="community-link desk-reading"
                aria-pressed={!!source}
                onClick={() => selectPaper(source ? undefined : atlas.branches[0]!.papers[0])}
              >
                <Icon name={source ? 'network' : 'book-open'} />
                {source ? tx('引理依赖图', 'Lemma map') : tx('文献路线', 'Literature')}
              </button>
            )}
            {hasEdges && (
              <button
                class="community-link desk-mode"
                onClick={() => {
                  setList(diagram);
                  selectPaper();
                  setFilter('all');
                  setQuery('');
                }}
              >
                <Icon name={diagram ? 'search' : 'network'} />
                {diagram ? tx('搜索与筛选', 'Search & filter') : tx('返回依赖图', 'Show map')}
              </button>
            )}
            <a class="community-link" href={`#research-open-${problem.id}@atlas`}>
              <Icon name="network" /> {tx('全题证明图谱', 'Proof atlas')}
            </a>
            <a class="community-link desk-reviews" href={`#research-open-${problem.id}@reviews`}>
              <Icon name="git-branch" />
              {tx('争议地图', 'Review map')}
              {!!props.activity?.disputed && (
                <span>{tx(`${props.activity.disputed} 处异议`, `${props.activity.disputed} disputed`)}</span>
              )}
            </a>
            <a class="community-link desk-gaps" href={`#research-open-${problem.id}@gaps`}>
              <Icon name="message-circle-question" />
              {tx('论证缺口', 'Proof gaps')}
              {!!props.activity?.unanswered && (
                <span>{tx(`${props.activity.unanswered} 待回应`, `${props.activity.unanswered} unanswered`)}</span>
              )}
            </a>
            <button
              class="community-link"
              onClick={() => {
                const room = document.querySelector<HTMLElement>('.proof-room');
                room?.focus({ preventScroll: true });
                room?.scrollIntoView({ block: 'start' });
              }}
            >
              <Icon name="message-square" />
              {lemma ? tx('引理讨论', 'Lemma discussion') : tx('共证讨论', 'Discussion')}
            </button>
            {atlas && document.fullscreenEnabled && (
              <button
                class="community-link"
                onClick={() => void sheet.current?.querySelector('.desk-atlas')?.requestFullscreen()}
              >
                <Icon name="maximize-2" />
                {tx('全屏', 'Full screen')}
              </button>
            )}
          </header>
          {desk.admin && <PublishLemma {...props} desk={desk} refresh={refresh} />}
          {!tasks.length ? (
            <p class="desk-muted">
              {tx(
                '尚未发布固定命题。可在下方提出路线、候选引理与依赖关系，供研究负责人拆题。',
                'No frozen goals yet. Propose an approach, candidate lemmas and dependencies in the discussion below.',
              )}
            </p>
          ) : (
            <>
              <div class="desk-columns">
                <div class="route-map">
                  {!diagram && (
                    <div class="desk-filters">
                      <input
                        type="search"
                        value={query}
                        aria-label={tx('搜索引理', 'Search lemmas')}
                        placeholder={tx('搜索路线、引理或编号', 'Search routes, lemmas or IDs')}
                        onInput={event => setQuery(event.currentTarget.value)}
                      />
                      <select
                        aria-label={tx('引理状态', 'Lemma status')}
                        value={filter}
                        onChange={event => setFilter(event.currentTarget.value)}
                      >
                        <option value="all">{tx('全部状态', 'All states')}</option>
                        {Object.entries(statuses).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                        {props.signed && <option value="mine">{tx('我的认领', 'My claims')}</option>}
                      </select>
                    </div>
                  )}
                  {!matches.length && (
                    <p class="desk-muted">
                      {tx('没有符合条件的引理。', 'No matching lemmas.')}{' '}
                      <button
                        class="community-link"
                        onClick={() => {
                          setFilter('all');
                          setQuery('');
                        }}
                      >
                        {tx('重置', 'Reset')}
                      </button>
                    </p>
                  )}
                  <div
                    class={atlas ? 'desk-routes desk-atlas' : 'desk-routes'}
                    data-reading={source ? 'true' : undefined}
                    onClick={event => {
                      if (
                        document.fullscreenElement === event.currentTarget &&
                        (event.target as Element).closest('a[href^="#"]')
                      ) {
                        void document.exitFullscreen();
                      }
                    }}
                  >
                    {atlas && (
                      <>
                        <button class="community-link atlas-exit" onClick={() => void document.exitFullscreen()}>
                          <Icon name="minimize-2" />
                          {tx('退出全屏', 'Exit full screen')}
                        </button>
                        {branch && source ? (
                          <>
                            <div class="paper-lanes">
                              {atlas.branches.map(lane => (
                                <section class="paper-lane" key={lane.name.en}>
                                  <h4>{lane.name[language]}</h4>
                                  <div>
                                    {lane.papers.map(paper => (
                                      <button
                                        key={paper.url}
                                        aria-pressed={paper === source}
                                        aria-controls="paper-note"
                                        onClick={() => {
                                          selectPaper(paper);
                                          if (window.matchMedia('(max-width: 900px)').matches) {
                                            document.getElementById('paper-note')?.scrollIntoView({ block: 'nearest' });
                                          }
                                        }}
                                      >
                                        <time>{paper.year}</time>
                                        {paper.label[language]}
                                        {props.activity?.threads?.has(paper.id) && (
                                          <span class="paper-mentions">
                                            <Icon name="message-square" />
                                            {props.activity.threads.get(paper.id)!.citations}
                                            {tx(' 条引用', ' cited')}
                                          </span>
                                        )}
                                      </button>
                                    ))}
                                  </div>
                                </section>
                              ))}
                            </div>
                            <article id="paper-note" tabIndex={-1} aria-live="polite">
                              <h4>{source.label[language]}</h4>
                              <a href={source.url} target="_blank" rel="noopener noreferrer">
                                {source.title} ({source.year}) <Icon name="arrow-up-right" />
                              </a>
                              <div class="research-prose">
                                <Rich text={source.result[language]} />
                              </div>
                              <strong>{tx('与猜想的距离', 'What remains')}</strong>
                              <div class="research-prose">
                                <Rich text={source.gap[language]} />
                              </div>
                              <PaperDiscussion
                                key={source.id}
                                problem={problem}
                                language={language}
                                activity={props.activity}
                                thread={props.activity?.threads?.get(source.id)}
                              />
                              {related && (
                                <div class="paper-target">
                                  <a href={link(problem.id, related.id)}>
                                    {related.id} · {text(related, language).title} <Icon name="arrow-right" />
                                  </a>
                                  <a class="paper-discuss" href={`#research-open-${problem.id}@cite-${source.id}`}>
                                    <Icon name="message-square" />
                                    {tx('引用并讨论', 'Cite and discuss')}
                                  </a>
                                </div>
                              )}
                            </article>
                          </>
                        ) : (
                          <div class="desk-goal">
                            <strong>{tx('待证目标', 'Open goal')}</strong>
                            <div class="desk-equation">
                              <Rich inline text={atlas.formula} />
                            </div>
                            <Rich inline text={atlas.caption[language]} />
                          </div>
                        )}
                      </>
                    )}
                    {(source ? [] : routes).map(route => {
                      const entries = matches.filter(task => task.research.route === route);
                      if (!entries.length) return null;
                      const focus =
                        diagram &&
                        !active &&
                        problem.startingPoints?.find(point => entries.some(item => item.id === point.focus?.id))?.focus;
                      return (
                        <section key={route} class="desk-route">
                          <h4>
                            <span>{text(entries[0]!, language).route}</span>
                            {focus && (
                              <a class="desk-focus" href={link(problem.id, focus.id)}>
                                {focus.id} · {focus.label[language]}
                                <Icon name="arrow-right" />
                              </a>
                            )}
                          </h4>
                          {focus && (
                            <div class="desk-question research-prose">
                              <Rich text={focus.summary[language]} />
                            </div>
                          )}
                          {diagram ? drawRoute(entries) : entries.map(node)}
                        </section>
                      );
                    })}
                  </div>
                  <p class="desk-muted desk-legend">
                    {source
                      ? tx(
                          '按研究方法选读。年份为所引版本的发表或首次提交年份，文献不计入 Lean 核验进度。',
                          'Grouped by method. Years refer to publication or first posting. Papers do not count as Lean verifications.',
                        )
                      : tx(
                          '箭头从前提指向结论。核验条件归约只证明蕴含关系，各条前提仍需分别证明。',
                          'Arrows run from premises to conclusions. Verifying a conditional reduction proves the implication; each premise still needs its own proof.',
                        )}
                  </p>
                </div>
                {active ? (
                  <LemmaWork
                    key={`${active.id}:${active.source}`}
                    {...props}
                    drafts={drafts.current}
                    desk={desk}
                    task={active}
                    refresh={refresh}
                  />
                ) : (
                  lemma && (
                    <p role="status">
                      {tx('该引理不属于本题或已撤下。', 'This lemma is unavailable for this problem.')}
                    </p>
                  )
                )}
              </div>
              <details class="desk-history">
                <summary>{tx('研究动态与统计', 'Activity and statistics')}</summary>
                <div class="desk-line">
                  <dl class="desk-figures">
                    {[
                      [tx('路线', 'Routes'), routes.length],
                      [tx('引理已核验', 'Verified lemmas'), `${done.length} / ${tasks.length}`],
                      [tx('可认领', 'Available'), tasks.filter(item => state(item) === 'available').length],
                      [tx('参与者', 'Researchers'), workers.size],
                    ].map(([name, value]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <button class="community-link" onClick={refresh}>
                    <Icon name="refresh-cw" />
                    {tx('刷新', 'Refresh')}
                  </button>
                </div>
                <div class="desk-columns desk-log">
                  <section>
                    <h4>{tx('研究现场', 'Activity')}</h4>
                    {desk.activity.length === 0 && (
                      <p class="desk-muted">
                        {tx('认领、提交与核验结果将在这里显示。', 'Claims, submissions and checks will appear here.')}
                      </p>
                    )}
                    {desk.activity.slice(0, 6).map((event, index) => (
                      <a class="desk-event" key={index} href={link(problem.id, event.taskId)}>
                        <time dateTime={event.at}>
                          {new Date(event.at).toLocaleString(language, {
                            month: 'numeric',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                        <span>
                          {event.who} · {events[event.kind]}
                        </span>
                        <code>{event.taskId}</code>
                      </a>
                    ))}
                  </section>
                  <section>
                    <h4>{tx('首证贡献', 'First verified proofs')}</h4>
                    {!credits.size && (
                      <p class="desk-muted">
                        {tx('首份通过核验的证明将按引理署名。', 'First verified proofs will be credited by lemma.')}
                      </p>
                    )}
                    {[...credits]
                      .sort((left, right) => right[1] - left[1])
                      .map(([author, total]) => (
                        <div key={author} class="desk-line">
                          <bdi>{author}</bdi>
                          <strong>{total}</strong>
                        </div>
                      ))}
                  </section>
                </div>
              </details>
            </>
          )}
        </>
      )}
    </section>
  );
  return (
    <>
      {props.overview && (
        <CommunityResearchBrief
          problem={problem}
          language={language}
          activity={props.activity}
          tasks={error ? undefined : desk?.tasks}
        />
      )}
      {map}
    </>
  );
}

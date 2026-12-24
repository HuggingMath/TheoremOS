import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale, localeTag } from '../i18nLocale';
import type { ResearchFeedback, ResearchProjectDetail, ResearchStatementVersion } from '../researchProjectTypes';
import { isP057, publicTopics } from './theoremParticipation';
import {
  actions,
  openWork,
  publicContributions,
  discussionThreads,
  readerAttempts,
  postHash,
  workHash,
  subproblemProgress,
  isProblemKey,
  type Subproblem,
  supportedWork,
  trackFor,
  workLabel,
  type Contribution,
  type Track,
  type Work,
} from './readerThreads';
import {
  ResearchRoadmap,
  VersionRoadmap,
  StepDetail,
  SubproblemDetail,
  SubproblemList,
  labelFor,
  isStep,
  routes,
} from './ReaderResearchRoadmap';
import {
  pendingComment,
  PostBody,
  ReplyContext,
  ReaderComposer,
  type CommentInsert,
  type Intent,
} from './ReaderComposer';
import { ReaderLemmas, lemmaList, lemmaStatus, LemmaDetail } from './ReaderLemmas';
import { ExampleGraph, VertexStart } from './p057Materials';
import { RichProse } from './richText';
import { GuideNotes, DeclarationGuide } from './ReaderGuide';
import type { GuideTask } from './guideSources';
import type { ReadingDeclaration } from './readingGuide';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);
const date = new Intl.DateTimeFormat(localeTag, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const target = (work: Work) => '#work-' + work;

export function CopyLink({ url, label }: { url: string; label?: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }
  if (status === 'manual')
    return (
      <input
        type="text"
        readOnly
        value={url}
        aria-label={label || tr('版本链接', 'Version link')}
        onFocus={event => event.currentTarget.select()}
        ref={field => field?.focus()}
      />
    );
  return (
    <button type="button" onClick={copy} aria-live="polite">
      {status === 'copied' ? tr('链接已复制', 'Link copied') : label || tr('复制版本链接', 'Copy version link')}
    </button>
  );
}

function describe(work: Track, rows: Contribution[]) {
  const ongoing = openWork(rows);
  const names = [...new Set(ongoing.map(row => row.entry.author.displayName))];
  if (names.length)
    return names.slice(0, 2).join(', ') + (names.length > 2 ? ' +' + (names.length - 2) : '') + tr(' 在做', ' working');
  const last = rows.at(-1);
  if (last?.action === 'handoff') return tr('可以接手', 'Ready to hand over');
  if (last?.action === 'result') return tr('有结果待复核', 'Result to review');
  if (last) return rows.length + tr(' 条记录', ' updates');
  if (work === 'graph') return tr('选一个顶点', 'Pick a vertex');
  if (work === 'lean') return tr('选一行源码', 'Pick a line');
  return tr('加入讨论', 'Join in');
}

type BoardProps = {
  project: ResearchProjectDetail;
  version: ResearchStatementVersion;
  permalink: string;
  refresh: (id: string) => Promise<ResearchProjectDetail | undefined>;
};
export function ReaderCollaboration({
  project,
  version,
  permalink,
  refresh,
  outline,
}: BoardProps & { outline: ReadingDeclaration[] }) {
  const p057 = isP057(version);
  const [feedback, setFeedback] = useState(project.feedback);
  const [sync, setSync] = useState<'idle' | 'busy' | 'error'>('idle');
  const [posted, setPosted] = useState('');
  const revision = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  function selection() {
    const match = workHash.exec(location.hash);
    const key = match?.[1];
    return { work: key !== undefined && supportedWork(key, version) ? key : undefined, post: match?.[2] };
  }
  const [{ work: selected, post }, setSelected] = useState(selection);
  const topics = publicTopics({ ...project, feedback }, version, en);
  const { rows: contributions, problems } = publicContributions(feedback, version, topics);
  const lemmas = lemmaList(p057, problems.values(), outline);
  const [proposing, setProposing] = useState(false);
  const declaration = outline.find(item => 'L' + item.line === selected);
  const scope = selected ?? 'discussion';
  const occupied = new Set(openWork(contributions).map(row => row.key));
  for (const row of contributions) if (row.action === 'result') occupied.add(row.key);
  // Use the same candidates and claim status as the public board. Keep claimed tasks for
  // resolving links in older guides, but offer only available ones during generation.
  const tasks: GuideTask[] = [];
  for (const item of lemmas) {
    if (item.review || item.source || item.key === scope) continue;
    if (scope !== 'discussion' && item.step !== scope && !(scope === 'lean' && item.key.startsWith('L'))) continue;
    tasks.push({
      key: item.key,
      title: item.title,
      summary: item.details ?? item.summary,
      lines: item.lines,
      available: !occupied.has(item.key),
    });
  }
  for (const item of problems.values()) {
    if (item.parent !== scope) continue;
    tasks.push({
      key: item.key,
      title: item.title,
      summary: item.question + '\n' + item.deliverable,
      available: !occupied.has(item.key),
    });
  }
  const [insert, setInsert] = useState<CommentInsert>();
  function discuss(text: string, question = false) {
    setInsert({ text, question, consumed: () => setInsert(undefined) });
  }
  const attempts = readerAttempts(contributions, scope, version.id);
  const notes = { project, version, rows: contributions, published, tasks, discuss, attempts };
  const lemma = lemmas.find(item => item.key === selected);
  const discussion = contributions.filter(row => row.key === 'discussion');
  const progress = subproblemProgress(problems, contributions);
  const scanReference = selected === 'scan' && sourceFor('graph');
  const [splitFrom, setSplitFrom] = useState<Work>();
  const track = selected && trackFor(selected);
  const problem = selected && isProblemKey(selected) ? problems.get(selected) : undefined;
  const tracks: ('graph' | 'lean' | 'discussion')[] = p057 ? ['graph', 'lean'] : ['discussion'];
  if (!p057 && version.source) tracks.push('lean');
  const titles = {
    graph: tr('复核图上的一个顶点', 'Check one target vertex'),
    lean: p057 ? tr('检查一条 Lean 推导', 'Audit a Lean step') : tr('核对 Lean 源码', 'Check the Lean source'),
    discussion: tr('补充想法或提出问题', 'Share an idea or ask a question'),
  };
  async function update() {
    const request = ++revision.current;
    setSync('busy');
    try {
      const next = await refresh(project.id);
      if (request !== revision.current) return;
      if (!next?.versions.some(v => v.id === version.id && v.sourceDigest === version.sourceDigest)) throw Error();
      setFeedback(next.feedback);
      setSync('idle');
    } catch {
      if (request === revision.current) setSync('error');
    }
  }
  useEffect(() => {
    function onHash() {
      if (
        location.hash === '#collaborate' ||
        location.hash === '#explanations' ||
        (!p057 && location.hash === '#gap') ||
        location.hash === '#roadmap' ||
        location.hash === '#lemmas' ||
        location.hash.startsWith('#work-')
      ) {
        setSplitFrom(undefined);
        setProposing(false);
        setInsert(undefined);
        setSelected(selection());
        setPosted('');
      }
    }
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useLayoutEffect(() => {
    if (selected && (!post || (track === 'problem' && !problem))) panel.current?.scrollIntoView({ block: 'start' });
    else if (['#roadmap', '#collaborate', '#lemmas', '#explanations', '#gap'].includes(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [selected, post]);
  useEffect(() => {
    if (!selected && !lemmas.length) return;
    const visible = () => {
      if (!document.hidden) void update();
    };
    const timer = window.setInterval(visible, 60000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [Boolean(selected), Boolean(lemmas.length)]);
  function published(item: ResearchFeedback) {
    revision.current++;
    setSync('idle');
    setFeedback(before => (before.some(row => row.id === item.id) ? before : [...before, item]));
    setPosted(item.id);
  }
  function sourceFor(work: Work) {
    if (isProblemKey(work)) return problems.get(work)?.entry;
    const group = trackFor(work);
    const focus = group === 'gap' ? 'construction' : group === 'graph' ? 'graph' : undefined;
    return focus ? topics.find(t => t.focus === focus)?.source : undefined;
  }
  function created(item: ResearchFeedback) {
    published(item);
    if (selection().work !== selected) return;
    setSplitFrom(undefined);
    setProposing(false);
    if (isProblemKey(item.id)) location.hash = target(item.id);
  }
  const choices: Work[] = p057
    ? ['discussion', 'boundary', 'gap', 'lift', 'scan', 'exhaust', 'graph', 'lean']
    : [...tracks];
  return (
    <section id="collaborate" class="reader-work">
      <div id="explanations">
        {!selected && (
          <div class="reader-invitation">
            {p057 && (
              <>
                <h2>{tr('从哪一步参与？', 'Where can I contribute?')}</h2>
                <p>
                  {tr(
                    '可以先核对 10 号点。试一次发放，写下哪个点还欠几枚筹码，就能给下一位读者留下一个具体问题。',
                    'Start with vertex 10. Try one firing and report which vertices owe chips and how many. Another reader can pick up from there.',
                  )}
                </p>
                <div class="reader-links">
                  <a href="#work-q10">{tr('试算 10 号点', 'Try vertex 10')} →</a>
                  <a href="#example">{tr('看 37 号点的计算', 'See the calculation at vertex 37')} ↑</a>
                  <a href="#gap">{tr('为什么多出一枚？', 'Why the extra chip?')} ↑</a>
                </div>
              </>
            )}
            <GuideNotes
              {...notes}
              work="discussion"
              subject={project.title}
              url={permalink + '#explanations'}
              details={[
                version.id === project.currentStatementVersionId ? project.description : '',
                ...topics.filter(t => t.focus && t.source?.statementVersionId === version.id).map(t => t.source?.text),
              ]
                .filter(Boolean)
                .join('\n')}
            />
            <ReaderComposer
              intent={{ action: 'comment' }}
              insert={insert}
              work="discussion"
              projectId={project.id}
              versionId={version.id}
              subject={p057 ? tr('P057 · 有限图上的 Baker 猜想', 'P057 · Baker’s gonality conjecture') : project.title}
              hint=""
              url={permalink + '#collaborate'}
              done={item => {
                if (item) published(item);
              }}
            />
            {discussion.length > 0 && (
              <div class="quick-updates">
                {discussion.some(row => row.entry.id === posted) && (
                  <span role="status">{tr('已公开发布', 'Posted publicly')} · </span>
                )}
                <a href="#work-discussion">
                  {tr('查看讨论', 'View discussion')} · {discussion.length} →
                </a>
              </div>
            )}
          </div>
        )}
      </div>
      <div id="lemmas">
        {!selected && (
          <>
            <ReaderLemmas
              lemmas={lemmas}
              proposing={proposing}
              propose={() => {
                setSplitFrom(undefined);
                setProposing(!proposing);
              }}
              rows={contributions}
              projectId={project.id}
              versionId={version.id}
              permalink={permalink}
              published={published}
              update={update}
              busy={sync === 'busy'}
              posted={posted}
            />
            {proposing && (
              <ReaderComposer
                work="discussion"
                intent={{ action: 'split', proposeLemma: true }}
                projectId={project.id}
                versionId={version.id}
                subject={project.title}
                hint=""
                url={permalink + '#lemmas'}
                done={item => (item ? created(item) : setProposing(false))}
              />
            )}
          </>
        )}
      </div>
      <div class="work-bar" id="roadmap">
        <h2>{tr('研究路线图', 'Research roadmap')}</h2>
        {!selected && (
          <button
            type="button"
            class="road-split"
            aria-expanded={!!splitFrom}
            onClick={() => {
              setProposing(false);
              setSplitFrom(splitFrom ? undefined : 'discussion');
            }}
          >
            {splitFrom ? tr('取消拆分', 'Cancel split') : tr('＋ 拆分子问题', '＋ Add subproblem')}
          </button>
        )}
        <button type="button" disabled={sync === 'busy'} onClick={() => void update()}>
          {sync === 'busy' ? tr('更新中…', 'Refreshing…') : tr('刷新进展', 'Refresh')}
        </button>
      </div>
      {sync === 'error' && (
        <div role="status">
          {tr('暂时无法刷新，显示上次的记录。', 'Refresh failed. Showing the last available updates.')}
        </div>
      )}
      {!selected || !track ? (
        <>
          {splitFrom && (
            <div class="road-create">
              <label class="road-field">
                {tr('所属问题或步骤', 'Parent question or step')}
                <select value={splitFrom} onChange={e => setSplitFrom(e.currentTarget.value as Work)}>
                  {[...choices, ...problems.keys()].map(choice => (
                    <option key={choice} value={choice}>
                      {choice === 'discussion' ? tr('主命题', 'Main question') : labelFor(choice, problems)}
                    </option>
                  ))}
                </select>
              </label>
              <ReaderComposer
                key={splitFrom}
                work={splitFrom}
                intent={{ action: 'split' }}
                projectId={project.id}
                versionId={version.id}
                source={sourceFor(splitFrom)?.id}
                subject={labelFor(splitFrom, problems)}
                hint=""
                url={permalink + target(splitFrom)}
                done={item => (item ? created(item) : setSplitFrom(undefined))}
              />
            </div>
          )}
          {p057 ? (
            <ResearchRoadmap rows={contributions} progress={progress} />
          ) : (
            <VersionRoadmap outline={outline} rows={contributions} problems={problems} />
          )}
          {tracks.map(id => {
            const rows = contributions.filter(r => trackFor(r.key) === id);
            return (
              <a key={id} class="work-choice" href={target(id)}>
                <strong>{titles[id]}</strong>
                <span>{describe(id, rows)}</span>
                <b aria-hidden="true">→</b>
              </a>
            );
          })}
          <SubproblemList problems={problems} rows={contributions} progress={progress} />
        </>
      ) : (
        <div ref={panel} class="work-open" id={'work-' + selected}>
          <div class="work-bar">
            <a href={lemma ? '#lemmas' : '#roadmap'}>
              ← {lemma ? tr('返回引理清单', 'Back to lemmas') : tr('返回路线图', 'Back to roadmap')}
            </a>
            <CopyLink
              key={selected}
              url={permalink + target(selected)}
              label={tr('复制这一步的链接', 'Copy link to this step')}
            />
          </div>
          {track === 'problem' && !problem ? (
            <p role="status">{tr('这个版本中找不到该子问题。', 'Subproblem unavailable in this version.')}</p>
          ) : (
            <>
              <h3>
                {lemma?.title ??
                  problem?.title ??
                  (track === 'graph' || track === 'lean' || track === 'discussion'
                    ? titles[track]
                    : labelFor(selected, problems))}
              </h3>
              {lemma && <LemmaDetail lemma={lemma} discuss={discuss} attempts={attempts} />}
              {declaration && <DeclarationGuide item={declaration} />}
              {isStep(selected) && <StepDetail work={selected} />}
              {scanReference && (
                <details>
                  <summary>
                    {tr('展开两遍扫描的规则与实验记录', 'Read the two-pass rules and experimental record')}
                  </summary>
                  <RichProse text={scanReference.text} />
                </details>
              )}
              {problem && <SubproblemDetail problem={problem} problems={problems} />}
              <GuideNotes
                key={selected}
                {...notes}
                work={selected}
                subject={lemma?.title ?? problem?.title ?? declaration?.qualifiedName ?? labelFor(selected, problems)}
                details={
                  problem
                    ? [labelFor(problem.parent, problems), problem.question, problem.deliverable].join('\n')
                    : isStep(selected)
                      ? [routes[selected].current, routes[selected].need].join('\n')
                      : (lemma?.details ?? lemma?.summary ?? sourceFor(selected)?.text)
                }
                lines={isStep(selected) ? routes[selected].evidence : lemma?.lines}
                source={sourceFor(selected)?.id}
                url={permalink + target(selected)}
              />
              <SubproblemList parent={selected} problems={problems} rows={contributions} progress={progress} />
              <Topic
                post={post}
                insert={insert}
                discuss={discuss}
                key={selected}
                work={selected}
                startLine={outline.find(item => item.target)?.line}
                track={track}
                rows={contributions.filter(row => trackFor(row.key) === track)}
                project={project}
                version={version}
                permalink={permalink}
                source={sourceFor(selected)}
                lemma={lemma}
                published={published}
                created={created}
                problem={problem}
                posted={posted}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}

type TopicProps = Omit<BoardProps, 'refresh'> & {
  insert?: CommentInsert;
  post?: string;
  discuss: (text: string, question?: boolean) => void;
  work: Work;
  track: Track;
  startLine?: number;
  rows: Contribution[];
  source?: ResearchFeedback;
  published: (item: ResearchFeedback) => void;
  created: (item: ResearchFeedback) => void;
  problem?: Subproblem;
  lemma?: ReturnType<typeof lemmaList>[number];
  posted: string;
};
function Topic({
  post,
  insert,
  discuss,
  work,
  track,
  startLine,
  rows,
  project,
  version,
  permalink,
  source,
  published,
  posted,
  created,
  lemma,
  problem,
}: TopicProps) {
  const [intent, setIntent] = useState<Intent | undefined>(() => {
    const id = pendingComment(permalink + target(work))?.parent;
    const reply = id && rows.find(row => row.key === work && row.entry.id === id);
    return reply ? { action: 'comment', reply } : undefined;
  });
  const [count, setCount] = useState(6);
  const editor = useRef<HTMLDivElement>(null);
  const active = openWork(rows);
  const selected = work !== track;
  const history = selected ? rows.filter(row => row.key === work) : rows;
  const { byId, threads } = discussionThreads(history);
  const focused = post ? byId.get(post) : undefined;
  const thread = post && focused?.key === work ? threads.get(post) : undefined;
  const feed = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!post) return;
    const destination = feed.current?.querySelector<HTMLElement>('[aria-current="location"]') ?? feed.current;
    const frame = requestAnimationFrame(() => destination?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(frame);
  }, [post, Boolean(thread)]);
  const working = selected ? active.filter(row => row.key === work) : active;
  const statusText = lemma && lemmaStatus(rows, work);
  const hints: Partial<Record<Track, string>> = {
    gap: tr(
      '给出交换前后的配置、成立条件和各目标的发放方案，或指出第一个失败的目标。',
      'Give both placements, hypotheses and the firing scripts, or the first failing target.',
    ),
    graph: tr(
      '写出发放向量、各点最终余额和目标点的筹码数，或指出卡住的一步。',
      'Give the firing vector, final balances and chips at the target, or where your check stalls.',
    ),
    lean: tr(
      '写下所用假设、检查环境和结论，附上需要修改的代码。',
      'List assumptions, the environment and your findings, with any suggested edit.',
    ),
    discussion: tr('你发现了什么？还需要别人核对哪一步？', 'What did you find? What needs checking next?'),
  };
  const line = work.startsWith('L') ? Number(work.slice(1)) : undefined;
  const vertex = work.startsWith('q') ? Number(work.slice(1)) : undefined;
  const lines = version.source.split('\n');
  const defaultLine = isP057(version) ? 157 : (startLine ?? 1);
  const graphResults = new Set(rows.filter(r => r.action === 'result' && r.key.startsWith('q')).map(r => r.key));
  const status = (key: Work) =>
    graphResults.has(key)
      ? tr('有结果', 'Result')
      : active.some(r => r.key === key)
        ? tr('有人在做', 'In progress')
        : '';
  const [replyKey, setReplyKey] = useState<Work>(work);
  useLayoutEffect(() => {
    if (insert) {
      setReplyKey(work);
      setIntent(undefined);
    }
  }, [insert]);
  function edit(next: Intent, key: Work = work) {
    setReplyKey(key);
    setIntent(next);
    requestAnimationFrame(() => {
      editor.current?.scrollIntoView({ block: 'nearest' });
      if (next.action === 'comment') editor.current?.querySelector('textarea')?.focus();
    });
  }
  return (
    <>
      {track === 'graph' && (
        <>
          <p>
            {tr(
              '点图中的顶点 q，从同一个 D 出发，让 q 至少得到一枚筹码，且所有点余额非负。',
              'Pick a vertex q. Starting with D, reach at least one chip at q with all balances nonnegative.',
            )}
          </p>
          {vertex !== undefined ? <VertexStart vertex={vertex} discuss={discuss} /> : <ExampleGraph />}
          <div class="work-bar">
            <label>
              {tr('目标', 'Target')}{' '}
              <select value={work} onChange={e => (location.hash = target(e.currentTarget.value as Work))}>
                <option value="graph">{tr('所有顶点', 'All vertices')}</option>
                {Array.from({ length: 38 }, (_, i) => {
                  const key: Work = `q${i}`;
                  return (
                    <option key={key} value={key}>
                      q = {i} {status(key)}
                    </option>
                  );
                })}
              </select>
            </label>
            <span>
              {graphResults.size} / 38 {tr('个顶点已提交结果', 'vertices with reported results')}
            </span>
          </div>
        </>
      )}
      {track === 'lean' && (
        <>
          <form
            class="work-bar"
            onSubmit={event => {
              event.preventDefault();
              const n = Number(new FormData(event.currentTarget).get('line'));
              if (n >= 1 && n <= lines.length) location.hash = '#work-L' + n;
            }}
          >
            <label>
              {tr('源码行号', 'Source line')}{' '}
              <input type="number" name="line" required min={1} max={lines.length} defaultValue={line ?? defaultLine} />
            </label>
            <button type="submit">{tr('定位并讨论', 'Discuss line')}</button>
            {line && <a href="#work-lean">{tr('所有行', 'All lines')}</a>}
          </form>
          {line ? (
            <>
              <pre class="work-code" tabIndex={0}>
                {lines.slice(line - 1, line + 3).map((text, i) => (
                  <span key={i}>
                    {line + i} {text}
                    {'\n'}
                  </span>
                ))}
              </pre>
              <a href={'#L' + line}>{tr('查看完整上下文', 'Read in context')} ↓</a>
            </>
          ) : (
            <a href={'#work-L' + defaultLine}>
              {tr('从这里开始', 'Start here')} · L{defaultLine} →
            </a>
          )}
        </>
      )}
      {track === 'discussion' && (
        <p>
          {tr(
            '题目中的疑问、补充引理、相关文献都可以在这里讨论。',
            'Discuss a question, a useful lemma or a related reference here.',
          )}{' '}
          <a href="#claim">{tr('阅读命题', 'Statement')} ↓</a>
        </p>
      )}
      {source && !problem && (
        <details>
          <summary>
            {tr('阅读发起人的完整问题', 'Read the opening question')} · {source.author.displayName}
          </summary>
          <RichProse text={source.text} />
        </details>
      )}
      {working.length > 0 && !lemma && (
        <div class="work-people">
          {tr('正在尝试', 'Working on this')} ·{' '}
          {working.map(row => (
            <a key={row.entry.id} href={target(row.key)}>
              {row.entry.author.displayName} {!problem && workLabel(row.key, en)}
            </a>
          ))}
        </div>
      )}
      <div ref={editor} class="work-editor">
        <ReaderComposer
          key={replyKey + (intent?.action ?? 'comment') + (intent?.reply?.entry.id ?? '')}
          insert={!intent && replyKey === work ? insert : undefined}
          intent={intent ?? { action: 'comment' }}
          work={replyKey}
          projectId={project.id}
          versionId={version.id}
          source={source?.id}
          subject={lemma?.title ?? problem?.title ?? (isStep(work) ? routes[work].title : workLabel(replyKey, en))}
          hint={
            problem?.deliverable ??
            lemma?.summary ??
            hints[track] ??
            (isStep(work) ? routes[work].need : hints.discussion!)
          }
          url={permalink + target(replyKey)}
          done={item => {
            setIntent(undefined);
            setReplyKey(work);
            if (item) {
              if (intent?.action === 'split') created(item);
              else {
                published(item);
                if (post && !intent?.reply && location.hash === target(work) + '/post/' + post)
                  location.hash = target(work);
              }
            }
          }}
        />
        {!intent && (
          <div class="work-actions">
            {(['start', 'result', 'handoff', 'split'] as const).map(action =>
              action === 'start' && lemma ? (
                statusText ? (
                  <span key={action}>{statusText}</span>
                ) : (
                  <button key={action} type="button" class="lemma-claim" onClick={() => edit({ action, claim: true })}>
                    {lemma.review ? tr('认领复核', 'Claim review') : tr('认领引理', 'Claim lemma')}
                  </button>
                )
              ) : (
                <button key={action} type="button" onClick={() => edit({ action })}>
                  {actions[action][en ? 1 : 0]}
                </button>
              ),
            )}
          </div>
        )}
      </div>
      {(history.length > 0 || post) && (
        <div ref={feed} class="work-feed">
          <div class="work-bar">
            <strong>
              {thread ? tr('这组讨论', 'This conversation') : tr('公开进展', 'Public updates')} ·{' '}
              {(thread ?? history).length}
            </strong>
            {post ? (
              <a
                href={target(work)}
                onClick={event => {
                  if (!event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey)
                    requestAnimationFrame(() => feed.current?.scrollIntoView({ block: 'start' }));
                }}
              >
                {tr('查看全部进展', 'All updates')}
              </a>
            ) : (
              selected &&
              track !== 'problem' && <a href={target(track)}>{tr('查看本方向全部记录', 'All updates in this topic')}</a>
            )}
          </div>
          {post && !thread && (
            <p role="status">
              {tr('这条留言在当前版本的这一步中不可用。', 'This post is unavailable for this step in this version.')}
            </p>
          )}
          {(thread ?? history.slice(-count).reverse()).map(row => {
            const parent = row.parent && byId.get(row.parent.id);
            const related = threads.get(row.entry.id)!;
            return (
              <div
                key={row.entry.id}
                class="work-post"
                id={postHash(row).slice(1)}
                aria-current={thread && row === focused ? 'location' : undefined}
              >
                <div class="work-bar">
                  <strong>{row.entry.author.displayName}</strong>
                  <time dateTime={row.entry.createdAt}>{date.format(new Date(row.entry.createdAt))}</time>
                </div>
                <div class="post-topic">
                  <a href={target(row.key)}>{problem?.title ?? workLabel(row.key, en)}</a>
                  {row.action !== 'comment' && <> · {actions[row.action][en ? 1 : 0]}</>}
                </div>
                {parent?.key === row.key && <ReplyContext row={parent} />}
                {row.body && <PostBody row={row} />}
                {posted === row.entry.id && <span role="status">{tr('已公开发布', 'Posted publicly')}</span>}
                <div class="work-actions">
                  <button type="button" onClick={() => edit({ action: 'comment', reply: row }, row.key)}>
                    {tr('回复', 'Reply')}
                  </button>
                  {related.length > 1 && (!thread || (row.entry.id === post && related[0] !== row)) && (
                    <a href={postHash(related[0]!)}>
                      {tr('从头读讨论', 'Read conversation')} · {related.length}
                    </a>
                  )}
                  <CopyLink url={permalink + postHash(row)} label={tr('复制留言链接', 'Copy post link')} />
                </div>
              </div>
            );
          })}
          {!thread && history.length > count && (
            <button type="button" onClick={() => setCount(c => c + 10)}>
              {tr('查看更早的记录', 'Load earlier updates')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

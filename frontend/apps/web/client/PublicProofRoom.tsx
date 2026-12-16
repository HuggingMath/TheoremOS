import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ProofStep, PublicProof } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { playerLink } from './CommunityRatings';
import type { LiteraturePaper } from './goldbachSources';
import type { OpenProblem } from './openProblems';
import { paperIndex, proofActivity, type PaperActivity } from './paperDiscussions';
import { ProofGaps } from './ProofGaps';
import { paperLink, type Milestone } from './researchTimeline';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

export type ProofCall = <Result>(path: string, body?: unknown) => Promise<Result>;
type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  signed: boolean;
  stepId?: string;
  showGaps: boolean;
  lemma?: string;
  paper?: LiteraturePaper;
  onPaperActivity?: (activity: PaperActivity) => void;
  proofOwner?: string;
  citation?: Milestone;
  call: ProofCall;
  refresh: () => void;
};
type ReplyKind = Exclude<ProofStep['kind'], 'approach'>;
type Target = { parentId?: string; kind: ReplyKind; title?: string };
type Branch = { entries: ProofStep[]; helpful: number; latest: number; gaps: number };

function collectBranches(steps: ProofStep[]) {
  const branches: Branch[] = [];
  const byId = new Map<string, Branch>();
  steps.forEach((step, index) => {
    const branch = step.parentId && byId.get(step.parentId);
    const current: Branch = branch || { entries: [], helpful: 0, latest: index, gaps: 0 };
    if (!branch) branches.push(current);
    byId.set(step.id, current);
    current.entries.push(step);
    current.helpful += step.helpful;
    if (step.body) current.latest = index;
    if (step.body && step.kind === 'gap') current.gaps++;
  });
  return branches.filter(branch => branch.entries.some(item => item.body));
}

function readNote(key: string) {
  if (!key) return;
  try {
    const { title, body, reference } = JSON.parse(sessionStorage.getItem(key) ?? '{}');
    if (typeof title === 'string' && typeof body === 'string' && typeof reference === 'string') {
      return { title, body, reference };
    }
  } catch {
    return;
  }
}

export function PublicProofRoom({
  problem,
  language,
  signed,
  stepId,
  showGaps,
  citation,
  call,
  refresh,
  lemma,
  paper,
  onPaperActivity,
  proofOwner,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const kinds: Record<ReplyKind, string> = {
    step: tx('接续推导', 'Continue the argument'),
    lemma: tx('候选引理', 'Proposed lemma'),
    gap: tx('指出缺口', 'Flag a gap'),
    counterexample: tx('候选反例', 'Possible counterexample'),
    reference: tx('补充文献', 'Add a reference'),
  };
  const endpoint = `/api/community/research/${problem.id}/proof`;
  const base = `#research-open-${problem.id}`;
  const link = (id: string) => `${base}@${id}`;
  const lemmaLink = (id: string) => `${base}@lemma-${id.toLowerCase()}`;
  const origin = paper ? `${base}@cite-${paper.id}` : stepId ? link(stepId) : lemma ? lemmaLink(lemma) : base;
  const signIn = loginHref(`/community.html?lang=${language}${showGaps ? `${base}@gaps` : origin}`);
  const noteKey = signed && proofOwner && paper ? `theoremos.note:${proofOwner}:${origin}` : '';
  const [draft] = useState(() => readNote(noteKey));
  const initialTitle = paper && `${lemma} · ${paper.label[language]}`;
  const findPaper = useMemo(() => paperIndex(problem.mapGoal?.branches ?? []), [problem]);
  const [proof, setProof] = useState<PublicProof>();
  const activity = useMemo(() => proof && proofActivity(proof.steps, findPaper), [proof, findPaper]);
  const [target, setTarget] = useState<Target | undefined>(
    signed && paper ? { kind: 'step', title: draft?.title ?? initialTitle } : undefined,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState('active');
  const [confirm, setConfirm] = useState('');
  const [copied, setCopied] = useState('');
  const [revision, setRevision] = useState(0);
  const request = useRef(0);
  const writing = useRef(false);
  const room = useRef<HTMLElement>(null);
  const [body, setBody] = useState(draft?.body ?? '');
  const [preview, setPreview] = useState(false);
  const [reference, setReference] = useState(draft?.reference ?? paper?.url ?? '');
  const [stored, setStored] = useState<boolean>();
  const [handle, setHandle] = useState('');

  useEffect(() => {
    if (!onPaperActivity) return;
    onPaperActivity({
      problemId: problem.id,
      threads: activity?.threads,
      unanswered: activity?.pending.length,
      unavailable: !activity && !!error,
    });
  }, [activity, !!error, problem.id, onPaperActivity]);

  useEffect(() => {
    if (!paper || !proof) return;
    const frame = requestAnimationFrame(() => {
      room.current?.scrollIntoView({ block: 'start' });
      room.current?.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [paper, !!proof]);

  useEffect(() => {
    if (!noteKey || !target || target.parentId) return;
    const changed = body !== '' || target.title !== initialTitle || reference !== paper?.url;
    try {
      if (changed) sessionStorage.setItem(noteKey, JSON.stringify({ title: target.title, body, reference }));
      else sessionStorage.removeItem(noteKey);
      setStored(changed ? true : undefined);
    } catch {
      setStored(false);
    }
  }, [noteKey, target, initialTitle, body, reference, paper]);

  useEffect(() => {
    const load = async () => {
      const version = ++request.current;
      try {
        const result = await call<PublicProof>(endpoint);
        if (version === request.current) {
          setProof(result);
          setError('');
        }
      } catch (failure) {
        if (version === request.current) setError(localizeMessage((failure as Error).message));
      }
    };
    const updateProfile = () => {
      if (!writing.current) void load();
    };
    window.addEventListener('community-profile-change', updateProfile);
    void load();
    const timer = setInterval(() => {
      if (!document.hidden && !writing.current && !room.current?.querySelector('form')) void load();
    }, 30000);
    return () => {
      ++request.current;
      window.removeEventListener('community-profile-change', updateProfile);
      clearInterval(timer);
    };
  }, [endpoint, call, revision]);

  const steps = proof?.steps ?? [];
  const numbers = new Map(steps.map((item, index) => [item.id, index + 1]));
  const scoped = lemma ? steps.filter(step => step.taskId === lemma) : steps;
  const active = scoped.filter(step => step.body);
  const people = new Set(active.map(step => step.author.id)).size;
  const branches = collectBranches(scoped);
  const visible = branches.filter(branch => order !== 'gaps' || branch.gaps);
  visible.sort((left, right) => (order === 'helpful' ? right.helpful - left.helpful : 0) || right.latest - left.latest);
  const selected = steps.find(item => item.id === stepId);
  const parent = steps.find(item => item.id === target?.parentId);
  const focus = (id: string) => {
    const node = document.getElementById(`proof-${id}`);
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: 'center' });
  };
  useEffect(() => {
    if (!stepId || !proof) return;
    setOrder(previous => (previous === 'gaps' ? 'active' : previous));
    const frame = requestAnimationFrame(() => focus(stepId));
    return () => cancelAnimationFrame(frame);
  }, [stepId, !!proof]);

  const start = (next: Target) => {
    setTarget(next);
    setConfirm('');
    setError('');
    requestAnimationFrame(() => {
      const form = room.current?.querySelector('form');
      form?.scrollIntoView({ block: 'nearest' });
      form?.querySelector<HTMLElement>(next.parentId || next.title ? 'textarea' : '[name=title]')?.focus();
    });
  };
  const close = () => {
    if (noteKey) {
      try {
        sessionStorage.removeItem(noteKey);
      } catch {
        setStored(false);
      }
    }
    setBody('');
    setReference('');
    setPreview(false);
    setTarget(undefined);
    setError('');
  };
  const write = async (data: Record<string, unknown>, publishing = false) => {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setError('');
    const version = ++request.current;
    try {
      if (publishing && !proof?.handle) {
        await call('/api/community/profile', { handle: handle.trim() });
        window.dispatchEvent(new Event('community-profile-change'));
        refresh();
      }
      const saved = await call<PublicProof>(endpoint, data);
      if (request.current !== version) return;
      setProof(saved);
      setConfirm('');
      if (publishing) {
        close();
        setOrder('active');
        location.hash = link(saved.steps.at(-1)!.id);
      }
    } catch (failure) {
      setError(localizeMessage((failure as Error).message));
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const copy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(new URL(link(id), location.href).href);
      setCopied(id);
    } catch {
      location.hash = link(id);
      setError(tx('请复制地址栏中的步骤链接。', 'Copy the step link from the address bar.'));
    }
  };

  const editor = target && (
    <form
      class="research-form proof-editor"
      onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const action = target.parentId
          ? { action: 'reply', parentId: target.parentId, kind: form.get('kind') }
          : { action: 'approach', title: form.get('title'), taskId: lemma };
        void write({ ...action, body, reference }, true);
      }}
    >
      <fieldset disabled={busy}>
        <div class="proof-bar">
          <strong>
            {parent
              ? tx(
                  `接在 #${numbers.get(parent.id)} · ${parent.author.name} 之后`,
                  `Reply to #${numbers.get(parent.id)} · ${parent.author.name}`,
                )
              : lemma
                ? tx(`讨论引理 ${lemma}`, `Discuss ${lemma}`)
                : tx('发起一条证明路线', 'Start a proof approach')}
          </strong>
          <button
            type="button"
            onClick={() => {
              close();
              if (paper && lemma) location.hash = lemmaLink(lemma);
            }}
          >
            {tx('取消', 'Cancel')}
          </button>
        </div>
        {!proof?.handle && (
          <label>
            {tx('公开署名', 'Public handle')}
            <input
              required
              minLength={2}
              maxLength={24}
              value={handle}
              onInput={event => setHandle(event.currentTarget.value)}
            />
          </label>
        )}
        {target.parentId ? (
          <select name="kind" aria-label={tx('贡献类型', 'Contribution type')}>
            {Object.entries(kinds).map(([kind, name]) => (
              <option key={kind} value={kind} selected={target.kind === kind}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <label>
            {tx('路线标题', 'Approach title')}
            <input
              name="title"
              required
              maxLength={160}
              value={target.title ?? ''}
              onInput={event => setTarget({ ...target, title: event.currentTarget.value })}
            />
          </label>
        )}
        <label>
          {tx('推导或问题', 'Argument or question')}
          <textarea
            required
            maxLength={8000}
            rows={5}
            value={body}
            onInput={event => setBody(event.currentTarget.value)}
            placeholder={tx(
              '写出用到的假设、这一步的推导和待证明之处。支持 $…$ 和 $$…$$。',
              'State assumptions, your reasoning and what remains open. Use $…$ or $$…$$ for math.',
            )}
          />
        </label>
        {preview && (
          <div class="research-prose research-preview">
            <Rich text={body} />
          </div>
        )}
        <label>
          {tx('出处或引文（可选）', 'Source or citation (optional)')}
          <input maxLength={1000} value={reference} onInput={event => setReference(event.currentTarget.value)} />
        </label>
        {!!problem.timeline?.length && (
          <select
            aria-label={tx('从文献进展引用', 'Cite from timeline')}
            value=""
            onChange={event => setReference(event.currentTarget.value)}
          >
            <option value="" disabled>
              {tx('从文献进展引用…', 'Cite from timeline…')}
            </option>
            {problem.timeline.map(item => (
              <option key={item.arxiv} value={paperLink(item)}>
                {item.authors} · {item.arxiv}
                {item === citation ? ' ✓' : ''}
              </option>
            ))}
          </select>
        )}
        <small>
          {tx(
            `将以「${proof?.handle || handle || '公开署名'}」发布，任何人均可阅读。`,
            `Public post by ${proof?.handle || handle || 'your handle'}. Anyone can read it.`,
          )}
        </small>
        {error && <p role="alert">{error}</p>}
        {stored !== undefined && (
          <small role="status">
            {stored
              ? tx('草稿已保存到当前标签页。', 'Draft saved in this tab.')
              : tx('无法保存草稿，离开前请复制正文。', 'Draft storage unavailable. Copy your text before leaving.')}
          </small>
        )}
        <div class="proof-bar">
          <button type="button" class="community-link" aria-pressed={preview} onClick={() => setPreview(!preview)}>
            {preview ? tx('关闭预览', 'Hide preview') : tx('预览公式', 'Preview math')}
          </button>
          <button class="button primary" disabled={!body.trim() || (!!parent && !parent.body)}>
            <Icon name="send" />
            {tx('公开发布', 'Publish')}
          </button>
        </div>
      </fieldset>
    </form>
  );

  const renderStep = (step: ProofStep) => {
    const number = numbers.get(step.id);
    const cited = step.reference && findPaper(step.reference);
    const reply = !!step.parentId;
    const ancestor = step.parentId && steps[numbers.get(step.parentId)! - 1];
    return (
      <article
        class={`proof-step${reply ? ' is-reply' : ''}`}
        key={step.id}
        id={`proof-${step.id}`}
        tabIndex={-1}
        data-kind={step.kind}
        aria-current={stepId === step.id ? 'true' : undefined}
      >
        <div class="proof-byline">
          <a class="proof-number" href={link(step.id)} onClick={() => focus(step.id)}>
            #{number}
          </a>
          {step.body && (
            <>
              <a class="proof-author" href={playerLink(step.author.id)}>
                <bdi>{step.author.name}</bdi>
              </a>
              <strong>
                {step.kind === 'approach'
                  ? tx('证明路线', 'Approach')
                  : step.kind === 'gap'
                    ? tx('论证缺口', 'Gap')
                    : kinds[step.kind]}
              </strong>
            </>
          )}
          {ancestor && (
            <a href={link(ancestor.id)} onClick={() => focus(ancestor.id)}>
              {tx('接续', 'After')} #{numbers.get(ancestor.id)} <bdi>{ancestor.author.name}</bdi>
            </a>
          )}
          {step.taskId && <a href={lemmaLink(step.taskId)}>{step.taskId}</a>}
          <time dateTime={step.createdAt}>
            {new Date(step.createdAt).toLocaleString(language, { dateStyle: 'short', timeStyle: 'short' })}
          </time>
        </div>
        {!step.body ? (
          <p class="lesson-meta">{tx('这一步已撤回。', 'This step was withdrawn.')}</p>
        ) : (
          <>
            {step.title && <h4>{step.title}</h4>}
            <div class="research-prose">
              <Rich text={step.body} />
            </div>
            {step.reference && (
              <p class="research-reference">
                {tx('出处：', 'Source: ')}
                {cited ? (
                  <>
                    <a target="_blank" rel="noopener noreferrer" href={cited.url}>
                      {cited.title}
                    </a>{' '}
                    <a class="paper-return" href={`${base}@paper-${cited.id}`}>
                      <Icon name="book-open" /> {tx('在地图中查看', 'View on map')}
                    </a>
                  </>
                ) : /^https:\/\/(?:arxiv\.org\/(?:abs|pdf)\/|doi\.org\/)\S+$/u.test(step.reference) ? (
                  <a target="_blank" rel="noopener noreferrer" href={step.reference}>
                    {step.reference}
                  </a>
                ) : (
                  step.reference
                )}
              </p>
            )}
            <div class="proof-actions">
              <button
                disabled={busy || !signed || step.mine}
                aria-pressed={step.endorsed}
                onClick={() => void write({ action: 'helpful', id: step.id, enabled: !step.endorsed })}
              >
                <Icon name="arrow-up" />
                {tx('有启发', 'Helpful')} {step.helpful}
              </button>
              {signed && !target && (
                <>
                  <button disabled={busy} onClick={() => start({ parentId: step.id, kind: 'step' })}>
                    <Icon name="corner-down-left" />
                    {tx('接着推导', 'Continue')}
                  </button>
                  <button disabled={busy} onClick={() => start({ parentId: step.id, kind: 'gap' })}>
                    {kinds.gap}
                  </button>
                </>
              )}
              <button onClick={() => void copy(step.id)}>
                <Icon name={copied === step.id ? 'check' : 'copy'} />
                {copied === step.id ? tx('已复制', 'Copied') : tx('分享', 'Share')}
              </button>
              {step.canWithdraw &&
                !target &&
                (confirm === step.id ? (
                  <>
                    <button disabled={busy} onClick={() => void write({ action: 'withdraw', id: step.id })}>
                      {tx('确认撤回', 'Confirm withdrawal')}
                    </button>
                    <button disabled={busy} onClick={() => setConfirm('')}>
                      {tx('取消', 'Cancel')}
                    </button>
                  </>
                ) : (
                  <button disabled={busy} onClick={() => setConfirm(step.id)}>
                    {tx('撤回', 'Withdraw')}
                  </button>
                ))}
            </div>
          </>
        )}
        {target?.parentId === step.id && editor}
      </article>
    );
  };

  const starts = lemma
    ? (problem.startingPoints?.filter(point => point.focus?.id === lemma) ?? [])
    : (problem.startingPoints ?? [{ title: undefined, question: problem.direction }]);
  const discussion = (
    <section class="proof-room" ref={room} tabIndex={-1} aria-label={tx('多人共证', 'Collaborative proof')}>
      <header class="proof-bar">
        <h3>
          <Icon name="git-branch" />
          {lemma ? tx(`${lemma} · 引理讨论`, `${lemma} · Discussion`) : tx('多人共证', 'Collaborative proof')}
        </h3>
        {!signed ? (
          <a class="button primary" href={signIn}>
            {tx('登录参与共证', 'Sign in to contribute')}
          </a>
        ) : (
          !target && (
            <button class="button primary" disabled={!proof || busy} onClick={() => start({ kind: 'step' })}>
              <Icon name="plus" />
              {lemma ? tx('写研究笔记', 'Write a note') : tx('发起路线', 'New approach')}
            </button>
          )
        )}
      </header>
      {lemma && <a href={base}>{tx('查看全题讨论', 'View all discussions')}</a>}
      {!proof && !error && <p role="status">{tx('正在读取共证记录…', 'Loading contributions…')}</p>}
      {error && !target && (
        <p role="alert">
          {error}{' '}
          <button class="community-link" onClick={() => setRevision(value => value + 1)}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      )}
      {proof && (
        <>
          <div class="proof-stats">
            <span>
              {tx(
                `${people} 人参与 · ${branches.length} 条路线 · ${active.length} 条贡献`,
                `${people} contributor${people === 1 ? '' : 's'} · ${branches.length} approach${branches.length === 1 ? '' : 'es'} · ${active.length} contribution${active.length === 1 ? '' : 's'}`,
              )}
            </span>
            <button
              disabled={busy}
              aria-label={tx('刷新共证', 'Refresh contributions')}
              onClick={() => setRevision(value => value + 1)}
            >
              <Icon name="refresh-cw" />
            </button>
          </div>
          <p class="lesson-meta">
            {tx('公开讨论中的推导均待核查。', 'Contributions are public and await verification.')}
          </p>
          {stepId && !selected?.body && (
            <p role="status">{tx('此步骤已撤回或不存在。', 'Step unavailable or withdrawn.')}</p>
          )}
          {paper && (
            <aside class="proof-paper">
              <a href={paper.url} target="_blank" rel="noopener noreferrer">
                <Icon name="book-open" /> {paper.title} ({paper.year}) <Icon name="arrow-up-right" />
              </a>
              <div class="research-prose">
                <Rich text={paper.gap[language]} />
              </div>
            </aside>
          )}
          {target && !target.parentId && editor}
          <details
            class="proof-starts"
            hidden={!starts.length}
            open={!showGaps && !active.length && !target && !!starts.length}
          >
            <summary>{tx('可讨论的问题 · 编辑建议', 'Questions for discussion · Editorial suggestions')}</summary>
            {starts.map(point => (
              <div class="proof-origin" key={point.question.en}>
                {point.title && <h4>{point.title[language]}</h4>}
                <div class="research-prose">
                  <Rich text={point.question[language]} />
                </div>
                {signed && !target && (
                  <button
                    class="community-link"
                    onClick={() => start({ kind: 'step', title: point.title?.[language] })}
                  >
                    <Icon name="git-branch-plus" />
                    {tx('从这里发起', 'Start here')}
                  </button>
                )}
              </div>
            ))}
          </details>
          {!!active.length && (
            <>
              <div class="proof-sort">
                {(
                  [
                    ['active', tx('最近活跃', 'Recently active')],
                    ['helpful', tx('最多启发', 'Most helpful')],
                    ['gaps', tx('含缺口的路线', 'With gaps')],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} aria-pressed={order === key} disabled={!!target} onClick={() => setOrder(key)}>
                    {label}
                  </button>
                ))}
              </div>
              {!visible.length && (
                <p class="community-empty">{tx('还没有标注缺口的路线。', 'No gaps have been flagged.')}</p>
              )}
              {visible.map(branch => (
                <div key={branch.entries[0]!.id} class="proof-branch">
                  {branch.entries.map(renderStep)}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
  return (
    <>
      {showGaps && activity && (
        <ProofGaps
          language={language}
          base={base}
          branches={problem.mapGoal?.branches}
          steps={steps}
          numbers={numbers}
          pending={activity.pending}
          responded={activity.responded}
          discuss={() => {
            room.current?.focus({ preventScroll: true });
            room.current?.scrollIntoView({ block: 'start' });
          }}
          reply={
            signed && !target && !busy
              ? parentId => {
                  setOrder('active');
                  start({ parentId, kind: 'step' });
                }
              : undefined
          }
        />
      )}
      {discussion}
    </>
  );
}

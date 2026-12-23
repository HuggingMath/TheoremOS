import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18nLocale';
import type { ResearchFeedback } from '../researchProjectTypes';
import type { openDiscussion } from './readerSession';
import {
  actions,
  heading,
  workLabel,
  splitBody,
  attemptBody,
  attemptParts,
  reviewText,
  postHash,
  type Contribution,
  type Work,
  type Action,
} from './readerThreads';
import { GuideDraftEditor } from './GuideDraftEditor';
import { guideComplete, type GuideContext, type GuideDraft } from './guideDraft';
import { RichProse } from './richText';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);
type Session = Awaited<ReturnType<typeof openDiscussion>>;
export type Intent = { action: Action; reply?: Contribution; claim?: boolean; proposeLemma?: boolean };

export type CommentInsert = { text: string; question?: boolean; consumed: () => void };
type Props = {
  intent: Intent;
  insert?: CommentInsert;
  guide?: GuideContext;
  work: Work;
  projectId: string;
  versionId: string;
  source?: string;
  subject?: string;
  hint: string;
  url: string;
  done: (posted?: ResearchFeedback) => void;
};

type Draft = GuideDraft & {
  requestId: string;
  question?: string;
  check?: string;
  title?: string;
  deliverable?: string;
  lemma?: boolean;
};
function newRequestId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
}
function emptyDraft(): Draft {
  return { text: '', requestId: newRequestId() };
}
function restore(key: string): Draft | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof saved?.text === 'string' && typeof saved.requestId === 'string') return saved;
  } catch {
    // Typing and copying also work when storage is unavailable.
  }
}
function save(key: string, draft: Draft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

// Carry the guest's words only in this tab. Login receives the public page URL.
const resumeKey = (url: string) => 'huggingmath.public.resume.' + url;
export function pendingComment(url: string): { draft: Draft; parent?: string } | undefined {
  try {
    const item = JSON.parse(sessionStorage.getItem(resumeKey(url)) ?? 'null');
    if (item && typeof item.draft?.text === 'string' && typeof item.draft.requestId === 'string') return item;
  } catch {
    /* Optional storage. */
  }
}

function CopyReply({ value }: { value: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  if (state === 'manual')
    return (
      <textarea
        readOnly
        aria-label={tr('复制回复和题目链接', 'Copy reply and problem link')}
        value={value}
        onFocus={event => event.currentTarget.select()}
        ref={field => field?.focus()}
      />
    );
  return (
    <button type="button" onClick={copy} aria-live="polite">
      {state === 'copied' ? tr('已复制，可发给分享者', 'Copied, ready to share') : tr('复制回复', 'Copy reply')}
    </button>
  );
}

// Remember which editors were used on this page, never their contents or owner.
const edited = new Set<string>();
const editedKey = (url: string) => 'huggingmath.public.edited.' + url;
function wasEdited(url: string) {
  if (edited.has(url)) return true;
  try {
    return sessionStorage.getItem(editedKey(url)) === '1';
  } catch {
    return false;
  }
}
function markEdited(url: string, active: boolean) {
  if (active) edited.add(url);
  else edited.delete(url);
  try {
    if (active) sessionStorage.setItem(editedKey(url), '1');
    else sessionStorage.removeItem(editedKey(url));
  } catch {
    // The in-memory hint still works while navigating between topics.
  }
}
export function ReviewQuestion({ check }: { check: string }) {
  return (
    <div class="review-question">
      <strong>{tr('请帮我核对', 'Please check')}</strong>
      <RichProse text={check} />
    </div>
  );
}

export function PostBody({ row }: { row: Contribution }) {
  const attempt = row.action === 'comment' && attemptParts(row.body);
  if (!attempt) return row.body ? <RichProse text={row.body} /> : <span>{actions[row.action][en ? 1 : 0]}</span>;
  return (
    <>
      <blockquote class="attempt-question">
        <strong>{tr('核对的问题', 'Question under review')}</strong>
        <RichProse text={attempt.question} />
      </blockquote>
      <RichProse text={attempt.answer} />
      {attempt.check && <ReviewQuestion check={attempt.check} />}
    </>
  );
}

export function ReplyContext({ row, composing }: { row: Contribution; composing?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <details class="reply-context" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        {composing
          ? tr('查看原文', 'Read original')
          : tr('回复 ', 'In reply to ') + row.entry.author.displayName + tr(' · 查看原文', ' · Read original')}
      </summary>
      {open && (
        <blockquote>
          <PostBody row={row} />
          <a href={postHash(row)}>{tr('定位原文', 'Go to original')} →</a>
        </blockquote>
      )}
    </details>
  );
}

export function ReaderComposer(props: Props) {
  const { intent, work } = props;
  const quick = intent.action === 'comment';
  const [requested, setRequested] = useState(
    () => !quick || !!intent.reply || !!pendingComment(props.url) || wasEdited(props.url),
  );
  const [session, setSession] = useState<Session>();
  const [failure, setFailure] = useState<'changed' | 'failed'>();
  const [attempt, setAttempt] = useState(0);
  const [ownerChange, setOwnerChange] = useState(0);
  useEffect(() => {
    if (!requested) return;
    let active = true;
    setFailure(undefined);
    const url = new URL(props.url);
    void import('./readerSession')
      .then(({ openDiscussion }) =>
        openDiscussion(url.pathname + url.search + url.hash, () => {
          if (active) {
            setSession(undefined);
            setOwnerChange(value => value + 1);
            setFailure('changed');
          }
        }),
      )
      .then(current => {
        if (active) setSession(current);
      })
      .catch(() => {
        if (active) setFailure('failed');
      });
    return () => {
      active = false;
    };
  }, [attempt, requested]);
  const checking = failure ? (
    <div role="status">
      {failure === 'changed' && (
        <p>
          {tr(
            '账号已变更。切回原账号后再读取，即可恢复本标签页暂存的草稿。',
            'Account changed. Switch back and reload your account to recover a draft saved in this tab.',
          )}
        </p>
      )}
      <button type="button" onClick={() => setAttempt(a => a + 1)}>
        {failure === 'changed'
          ? tr('重新读取当前账号', 'Reload account')
          : tr('登录信息读取失败，点击重试', 'Retry sign-in check')}
      </button>
    </div>
  ) : (
    requested && !session && <span role="status">{tr('正在确认署名…', 'Checking sign-in…')}</span>
  );
  return (
    <div class={quick ? 'quick-comment' : 'work-compose'}>
      {(!quick || intent.reply) && (
        <div class="work-bar">
          <strong>
            {intent.reply
              ? tr('回复 ', 'Reply to ') + intent.reply.entry.author.displayName
              : intent.proposeLemma
                ? tr('提出引理', 'Propose a lemma')
                : actions[intent.action][en ? 1 : 0]}{' '}
            · {props.subject ?? workLabel(work, en)}
          </strong>
          <button type="button" onClick={() => props.done()}>
            {tr('收起', 'Close')}
          </button>
        </div>
      )}
      {intent.reply && <ReplyContext row={intent.reply} composing />}
      {quick || session?.post ? (
        <ContributionForm
          key={ownerChange}
          {...props}
          session={session}
          request={() => setRequested(true)}
          checking={checking}
        />
      ) : session?.login ? (
        <a href={session.login}>
          {props.guide
            ? tr('登录后生成讲解草稿', 'Sign in to draft a guide')
            : intent.claim
              ? tr('登录后认领这条引理', 'Sign in to claim this lemma')
              : tr('登录后在这里公开参与', 'Sign in to contribute here')}{' '}
          →
        </a>
      ) : (
        checking
      )}
    </div>
  );
}

function ContributionForm({
  session,
  request,
  checking,
  insert,
  guide,
  intent,
  projectId,
  versionId,
  work,
  source,
  hint,
  done,
  url,
  subject,
}: Props & { session?: Session; request: () => void; checking: ComponentChildren }) {
  const parent = intent.reply?.entry.id ?? source;
  const quick = intent.action === 'comment';
  const draftKey = (id: string | null) =>
    'huggingmath.public.reply.' +
    JSON.stringify([
      id,
      projectId,
      versionId,
      work,
      parent,
      intent.proposeLemma ? 'propose-lemma' : intent.action,
      locale,
    ]);
  const key = session && draftKey(session.id ?? null);
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(), lemma: intent.proposeLemma }));
  const [saved, setSaved] = useState(false);
  const [other, setOther] = useState<Draft>();
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const lock = useRef(false);
  const typed = useRef(false);
  const comment = useRef<HTMLTextAreaElement>(null);
  const [restoredKey, setRestoredKey] = useState<string>();
  // Keep the same textarea mounted while the account loads. Never overwrite an edit with a late response.
  useLayoutEffect(() => {
    if (!key) return;
    setRestoredKey(key);
    const previous = restore(key);
    const resume = quick && pendingComment(url);
    const incoming = resume && resume.parent === parent ? resume.draft : undefined;
    const current = typed.current ? draft : (incoming ?? previous);
    if (!current) return;
    setDraft(current);
    if (
      (previous?.text || previous?.question) &&
      previous.requestId !== current.requestId &&
      (previous.text !== current.text || previous.question !== current.question || previous.check !== current.check)
    )
      setOther(previous);
    const stored = save(key, current);
    setSaved(stored && !!(current.text || current.title || current.deliverable));
    if (stored && incoming) {
      try {
        sessionStorage.removeItem(resumeKey(url));
        const guest = draftKey(null);
        if (session?.post && restore(guest)?.requestId === incoming.requestId) sessionStorage.removeItem(guest);
      } catch {
        /* Storage is optional. */
      }
    }
  }, [key]);
  const loginWarning = useRef(false);
  function beforeLogin(event: MouseEvent) {
    if (loginWarning.current) return;
    if (!draft.text && !draft.question && !intent.reply) return;
    try {
      sessionStorage.setItem(resumeKey(url), JSON.stringify({ draft, parent }));
    } catch {
      event.preventDefault();
      loginWarning.current = true;
      setError(
        tr(
          '浏览器无法暂存。请复制回复，再点一次登录。',
          'Storage unavailable. Copy your reply, then click sign in again.',
        ),
      );
    }
  }
  const prefix = heading(work, intent.action, en);
  const split = intent.action === 'split';
  const body = split
    ? splitBody(draft.title ?? '', draft.text, draft.deliverable ?? '', en, draft.lemma)
    : draft.question
      ? attemptBody(draft.question, draft.text.trim(), en, draft.check)
      : draft.text.trim();
  const text = [prefix, body].filter(Boolean).join('\n\n');
  const capacity = 4000 - prefix.length - 2;
  const room = capacity - (draft.question ? attemptBody(draft.question, '', en).length : 0);
  const checkOverhead = 2 + reviewText('', en).length;
  const max = room - (draft.check ? checkOverhead + draft.check.length : 0);
  const canCopy = quick && !pendingQuestion && Boolean(draft.text.trim());
  const optional = intent.action === 'start';
  const valid =
    !generating &&
    !pendingQuestion &&
    !insert &&
    (!guide || guideComplete(draft)) &&
    text.length <= 4000 &&
    (optional || Boolean(draft.text.trim())) &&
    (!split || Boolean(draft.title?.trim() && draft.deliverable?.trim()));
  const placeholder = draft.question
    ? tr('写下你的计算，或指出你卡在哪一步…', 'Show your calculation or point out where you got stuck…')
    : intent.reply
      ? tr('引用对方的某一步，写下推导、疑问或核查意见。', 'Quote a step and add a derivation, question or review.')
      : optional
        ? tr('可补充你准备尝试的方法，方便其他人一起做。', 'Optionally describe how you plan to approach it.')
        : intent.action === 'handoff'
          ? tr(
              '已试过什么？哪一步卡住了？下一位可以从哪里继续？',
              'What did you try? Where did you get stuck? What should the next person try?',
            )
          : intent.action === 'comment'
            ? tr('写一句疑问、想法，或贴一篇相关论文的链接…', 'Ask a question, share an idea or paste a paper link…')
            : hint;
  function change(
    next: string | boolean,
    field: 'title' | 'text' | 'deliverable' | 'lemma' | 'check' = 'text',
    only?: GuideDraft['only'],
  ) {
    updateDraft({ ...draft, [field]: next, only });
  }
  function updateDraft(next: Draft) {
    request();
    typed.current = true;
    loginWarning.current = false;
    if (quick) markEdited(url, !!(next.text || next.question));
    const value = { ...next, requestId: newRequestId() };
    setError('');
    setDraft(value);
    if (key) setSaved(save(key, value) && Boolean(value.text || value.title || value.deliverable));
  }
  useLayoutEffect(() => {
    if (!insert) return;
    request();
    comment.current?.focus({ preventScroll: true });
    comment.current?.scrollIntoView({ block: 'center' });
  }, [insert]);
  function attach(question: string) {
    setPendingQuestion('');
    if (attemptBody(question, draft.text, en, draft.check).length > capacity - (draft.text ? 0 : 1)) {
      setError(
        tr(
          '题目和草稿合计过长，请缩短草稿后再试。',
          'The question and draft are too long together. Shorten your draft first.',
        ),
      );
      return;
    }
    updateDraft({ ...draft, question });
    comment.current?.focus();
  }
  // Restore this account's draft before appending. A new request id belongs only to an actual edit.
  useLayoutEffect(() => {
    if (!insert || busy || !key || restoredKey !== key) return;
    const field = comment.current;
    setPendingQuestion('');
    if (insert.question) {
      if (insert.text !== draft.question) {
        if (draft.text.trim() || draft.question) setPendingQuestion(insert.text);
        else attach(insert.text);
      }
      insert.consumed();
      return;
    }
    const next = draft.text.includes(insert.text)
      ? draft.text
      : (draft.text ? draft.text + '\n\n' : '') + insert.text + '\n\n';
    if (next.length > max) {
      setError(tr('留言空间不足。请缩短草稿后再试。', 'Shorten the draft before adding this passage.'));
    } else if (next !== draft.text) {
      change(next);
    }
    insert.consumed();
    requestAnimationFrame(() => {
      if (field && field === document.activeElement) field.setSelectionRange(field.value.length, field.value.length);
    });
  }, [insert, key, restoredKey, busy]);
  async function send() {
    if (lock.current || !session?.post || !valid || !key) return;
    lock.current = true;
    save(key, draft);
    setBusy(true);
    setError('');
    try {
      const { item } = await session.post(projectId, {
        kind: 'discussion',
        requestId: draft.requestId,
        statementVersionId: versionId,
        visibility: 'public',
        text,
        ...(parent ? { sourceFeedbackId: parent } : {}),
      });
      if (
        item.visibility !== 'public' ||
        item.kind !== 'discussion' ||
        item.statementVersionId !== versionId ||
        item.sourceFeedbackId !== parent
      )
        throw Error(tr('请刷新并核对发布结果。', 'Refresh to check the published record.'));
      try {
        if (restore(key)?.requestId === draft.requestId) sessionStorage.removeItem(key);
      } catch {
        /* Storage is optional. */
      }
      typed.current = false;
      if (quick) markEdited(url, false);
      setPendingQuestion('');
      setDraft(emptyDraft());
      setSaved(false);
      done(item);
    } catch (cause) {
      setError(
        cause instanceof Error && !(cause instanceof TypeError)
          ? cause.message
          : tr('暂时无法发布，请重试。', 'Unable to post. Please retry.'),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        void send();
      }}
    >
      {pendingQuestion && (
        <div class="attempt-question" role="group" aria-label={tr('选择要核对的问题', 'Choose a question')}>
          <RichProse text={pendingQuestion} />
          <div class="work-bar">
            <button type="button" disabled={busy} onClick={() => attach(pendingQuestion)}>
              {tr('把当前草稿用于这道题', 'Use this draft for this question')}
            </button>
            <button type="button" onClick={() => setPendingQuestion('')}>
              {tr('保留原稿', 'Keep original draft')}
            </button>
          </div>
        </div>
      )}
      {draft.question && (
        <div class="attempt-question">
          <div class="work-bar">
            <strong>{tr('核对的问题', 'Question under review')}</strong>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const text = draft.check?.trim()
                  ? [draft.text, reviewText(draft.check.trim(), en)].filter(Boolean).join('\n\n')
                  : draft.text;
                updateDraft({ ...draft, text, question: undefined, check: undefined });
              }}
            >
              {tr('移除题目', 'Remove question')}
            </button>
          </div>
          <RichProse text={draft.question} />
        </div>
      )}
      {!quick && !guide && (
        <div>
          {tr('公开署名', 'Posting publicly')} · {session?.name || tr('当前研究账号', 'Current research account')}
        </div>
      )}
      {split && (
        <label class="road-field">
          {draft.lemma ? tr('引理名称', 'Lemma title') : tr('子问题标题', 'Subproblem title')}
          <input
            type="text"
            required
            maxLength={120}
            disabled={busy}
            value={draft.title ?? ''}
            placeholder={tr('用一句话写下需要解决的问题', 'A single question to solve')}
            onInput={e => change(e.currentTarget.value, 'title')}
          />
        </label>
      )}
      {guide && session ? (
        <GuideDraftEditor
          session={session}
          context={guide}
          draft={draft}
          saving={busy}
          generating={setGenerating}
          change={next => change(next.text, 'text', next.only)}
        />
      ) : (
        <label class={split ? 'road-field' : undefined}>
          {split && tr('问题与已知条件', 'Question and assumptions')}
          <textarea
            ref={comment}
            value={draft.text}
            rows={optional || (quick && !draft.question && !draft.text.includes('\n')) ? 2 : 4}
            onFocus={request}
            maxLength={Math.max(0, max)}
            disabled={busy}
            aria-label={
              split
                ? tr('问题与已知条件', 'Question and assumptions')
                : quick
                  ? tr('留言', 'Comment')
                  : tr('公开贡献内容', 'Public contribution')
            }
            onInput={e => change(e.currentTarget.value)}
            placeholder={
              split
                ? tr(
                    '写清对象和假设、想证明的结论，以及它能帮上哪一步。可写 LaTeX 公式。',
                    'Give the objects, assumptions, claim and how it helps the parent question. LaTeX is supported.',
                  )
                : placeholder
            }
          />
        </label>
      )}
      {draft.question && (
        <label class="review-field">
          <span>{tr('想请大家核对哪一步？（选填）', 'Which step needs a check? (optional)')}</span>
          <input
            type="text"
            value={draft.check ?? ''}
            disabled={busy}
            maxLength={Math.max(0, room - checkOverhead - Math.max(1, draft.text.length))}
            placeholder={tr('例如，这一步还需要哪个条件？', 'For example, which assumption does this step use?')}
            onInput={event => change(event.currentTarget.value, 'check')}
          />
        </label>
      )}
      {split && (
        <label class="road-field">
          {tr('完成条件', 'Expected result')}
          <input
            type="text"
            required
            maxLength={500}
            disabled={busy}
            value={draft.deliverable ?? ''}
            placeholder={tr(
              '例如，给出引理的证明或一个可复核的反例',
              'A proof of the lemma or a reproducible counterexample',
            )}
            onInput={e => change(e.currentTarget.value, 'deliverable')}
          />
        </label>
      )}
      {split && !intent.proposeLemma && (
        <label class="lemma-option">
          <input
            type="checkbox"
            checked={!!draft.lemma}
            disabled={busy}
            onChange={event => change(event.currentTarget.checked, 'lemma')}
          />
          {tr('这是待证引理，加入认领清单', 'List this as a candidate lemma to claim')}
        </label>
      )}
      {other && (
        <button
          type="button"
          onClick={() => {
            const before = draft;
            setPendingQuestion('');
            updateDraft(other);
            setOther(before);
          }}
        >
          {tr('切换到另一份草稿', 'Switch to the other draft')}
        </button>
      )}
      {!guide &&
        draft.text.trim() &&
        (!quick || draft.text.includes('$') || draft.text.includes('\\') || draft.check?.trim()) && (
          <details class="work-preview">
            <summary>{tr('预览公式和正文', 'Preview math and text')}</summary>
            <RichProse text={draft.text} />
            {draft.check?.trim() && <ReviewQuestion check={draft.check} />}
          </details>
        )}
      {error && <p role="alert">{error}</p>}
      {guide && draft.text && (
        <small>
          {tr('公开署名', 'Posting as')} · {session?.name}
        </small>
      )}
      {(!guide || draft.text) && (
        <div class="work-bar">
          {quick ? (
            <>
              {checking}
              {session?.post ? (
                <span>
                  {tr('公开署名', 'Posting as')} · {session.name || tr('当前研究账号', 'Current account')}
                </span>
              ) : (
                !checking && (
                  <span>
                    {canCopy
                      ? tr('可复制给分享者', 'Copy to share directly')
                      : tr('写一句就可以，免登录也能复制回复', 'A sentence is enough. Copy without signing in.')}
                  </span>
                )
              )}
              {canCopy && (
                <CopyReply
                  key={draft.requestId}
                  value={[
                    subject ?? workLabel(work, en),
                    body,
                    intent.reply ? new URL(postHash(intent.reply), url).href : url,
                  ].join('\n')}
                />
              )}
              {session?.login && (
                <a class="quick-login" href={session.login} onClick={beforeLogin}>
                  {tr('登录后发布', 'Sign in to post')} →
                </a>
              )}
            </>
          ) : (
            <small role={text.length > 4000 ? 'alert' : undefined}>
              {text.length > 4000
                ? tr('请缩短内容 · ', 'Shorten your text · ')
                : saved && tr('本标签页已暂存 · ', 'Draft in this tab · ')}
              {body.length} / {max}
            </small>
          )}
          {!session?.login && (
            <button type="submit" disabled={busy || !valid || !session?.post}>
              {busy
                ? tr('正在发布…', 'Posting…')
                : guide
                  ? draft.only
                    ? tr('公开发布这段', 'Publish section')
                    : tr('公开发布讲解', 'Publish guide')
                  : split
                    ? draft.lemma
                      ? tr('公开发布引理任务', 'Publish lemma task')
                      : tr('公开发布子问题', 'Publish subproblem')
                    : intent.claim
                      ? tr('确认认领', 'Confirm claim')
                      : tr('公开发布', 'Post publicly')}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

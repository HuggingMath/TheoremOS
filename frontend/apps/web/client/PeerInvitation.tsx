import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { GroupSummary, ProofStep } from '../communityTypes';
import type { PathInvitation } from './contributionPaths';
import { localizeMessage } from '../i18n';
import type { ProofCall } from './PublicProofRoom';
import type { OpenProblem } from './openProblems';
import { CrossPeers, suggestedMethod, sourceTitle, sourceLink, type Contact } from './CrossPeers';
import { peerMatches, type MatchReason } from './peerMatches';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  base: string;
  problem: OpenProblem;
  steps: ProofStep[];
  numbers: ReadonlyMap<string, number>;
  step?: ProofStep;
  call?: ProofCall;
  handle?: string;
  signed?: boolean;
  signIn?: string;
  brief?: PathInvitation;
  dismiss?: () => void;
};

export function PeerInvitation({
  language,
  base,
  problem,
  steps,
  numbers,
  step,
  call,
  handle,
  signed,
  signIn,
  brief,
  dismiss,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const drafts = useRef(new Map<string, string>());
  const [finding, setFinding] = useState(!!brief);
  const [task, setTask] = useState(brief?.initial);
  const [previousOffers, setPreviousOffers] = useState<GroupSummary[]>([]);
  const titleId = brief ? 'path-letter-title' : 'peer-letter-title';
  const matches = useMemo(() => (step ? peerMatches(steps, step, brief?.path) : []), [steps, step, brief]);
  const [recipient, setRecipient] = useState<Contact>();
  const [cross, setCross] = useState(!!brief && !matches.length);
  const [term, setTerm] = useState(() => suggestedMethod(step?.check?.body ?? step?.body ?? ''));
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready');
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(new Set<string>());
  const [error, setError] = useState('');
  useEffect(() => {
    if (brief) dialog.current?.showModal();
  }, [brief]);
  useEffect(() => {
    if (!brief || !signed || !call) return;
    let disposed = false;
    void call<{ groups: GroupSummary[] }>('/api/community/groups')
      .then(({ groups }) => {
        if (!disposed)
          setPreviousOffers(
            groups.filter(
              group =>
                group.role === 'owner' &&
                group.offer?.problemId === problem.id &&
                group.offer.stepId === brief.step.id &&
                group.offer.status !== 'withdrawn',
            ),
          );
      })
      .catch(failure => {
        if (!disposed) setError(localizeMessage((failure as Error).message));
      });
    return () => {
      disposed = true;
    };
  }, [brief, signed, call, problem.id]);
  const showOffers = () => {
    dialog.current?.close();
    document.querySelector<HTMLDialogElement>('.research-home .research-groups-dialog')?.showModal();
  };
  const reasons: Record<MatchReason, string> = {
    pathReply: tx('写下了这条路径中的回应', 'Wrote the reply on this path'),
    pathQuestion: tx('提出了这条路径的原问题', 'Started this path'),
    pathReview: tx('在复核中指出了这个问题', 'Raised this question during review'),
    premise: tx('提供了这一步引用的前提', 'Contributed a premise cited here'),
    uses: tx('在推导中引用了这一步', 'Cited this contribution'),
    shared: tx('引用了相同的前提', 'Cited a common premise'),
    parent: tx('写下了上一步推导', 'Wrote the preceding contribution'),
    response: tx('回应过这一步', 'Replied to this contribution'),
    task: tx('研究过同一子问题', 'Worked on the same subproblem'),
    route: tx('参与过同一证明路线', 'Worked on the same approach'),
    problem: tx('参与过本题的其他路线', 'Contributed to another approach'),
  };
  const visible = matches.filter(item => item.evidence.author.name.toLowerCase().includes(query.trim().toLowerCase()));
  const number = step && numbers.get(step.id);
  const title = problem.title[language] + (number ? ' · #' + number : '');
  const question = step?.check?.body ?? step?.body ?? problem.gap[language];
  const href = new URL(
    '/community.html?lang=' + language + base + (step ? '@collaboration-' + step.id : '@discussion'),
    location.href,
  ).href;
  const invite = step?.check
    ? tx('想请你独立复核这一步：', 'Could you independently check this step?')
    : step?.kind === 'gap'
      ? tx('想听听你对这个缺口的看法：', 'Could you take a look at this gap?')
      : tx('想邀请你一起讨论：', 'Could we discuss this problem?');
  const contactKey = recipient
    ? [recipient.author.id, recipient.cross?.problemId ?? problem.id, recipient.id, recipient.cross?.review].join(':')
    : '';
  const draftKey = task ? task.id + ':' + contactKey : contactKey;
  const reference = recipient?.cross ? sourceTitle(recipient.cross.problemId, language) : undefined;
  const greeting =
    recipient &&
    (reference
      ? tx(
          recipient.author.name +
            '，你好！我读了你在《' +
            reference +
            '》中的' +
            (recipient.cross?.review ? tx('评议', 'review') : tx('贡献', 'contribution')) +
            '。',
          'Hello ' +
            recipient.author.name +
            ', I read your ' +
            (recipient.cross?.review ? 'review' : 'contribution') +
            ' on ' +
            reference +
            '.',
        )
      : tx(
          `${recipient.author.name}，你好！我读了你在 #${numbers.get(recipient.id)} 中的贡献。`,
          `Hello ${recipient.author.name}, I read your contribution in #${numbers.get(recipient.id)}.`,
        ));
  const citation = step?.lemmaUse;
  const citedAuthor =
    citation &&
    step?.lemmaOrigin?.status === 'current' &&
    recipient?.cross?.problemId === citation.problemId &&
    recipient.id === citation.stepId &&
    !recipient.cross.review;
  const pending = citedAuthor && citation.conditions.find(item => !item.checked);
  const prompt = pending
    ? tx(
        '你看这条引理能否用于《' +
          problem.title[language] +
          '》？还需要核对的条件是「' +
          pending.assumption +
          '」。\n\n目前的说明：' +
          pending.basis,
        'Could we apply this lemma to ' +
          problem.title[language] +
          '? One hypothesis still needs checking: “' +
          pending.assumption +
          '”.\n\nCurrent reasoning: ' +
          pending.basis,
      )
    : step?.check
      ? tx('你愿意独立复核这一步吗？', 'Would you like to check this step independently?')
      : step?.kind === 'gap'
        ? tx('你愿意一起分析这个论证缺口吗？', 'Could we work through this gap together?')
        : tx(
            '想和你一起梳理这一步的论证。你看从哪里入手合适？',
            'Could we work through this argument together? Where would you start?',
          );
  const request = brief && task ? [task.label + ' · ' + brief.route, brief.subject, task.prompt].join('\n') : undefined;
  const content =
    drafts.current.get(draftKey) ??
    (recipient
      ? [greeting, request ?? prompt]
      : request
        ? [title, request, href]
        : [title, invite, question, href]
    ).join('\n\n');
  const existing = (id: string) => previousOffers.find(group => group.offer?.recipientId === id);
  const delivered = !!recipient && sent.has(recipient.author.id);
  const prior = recipient && existing(recipient.author.id);
  const canSend = recipient && signed && handle && call;
  const send = async () => {
    if (!call || !recipient || !step || !handle || !signed || sending || delivered || prior) return;
    const message = input.current?.value.trim();
    if (!message || message.length > 8000) {
      setError(tx('请填写邀请内容，最多 8000 字。', 'Enter an invitation of up to 8,000 characters.'));
      input.current?.focus();
      return;
    }
    setSending(true);
    setError('');
    try {
      const name =
        problem.title[language]
          .replace(/[<>\x00-\x1f\x7f]/gu, ' ')
          .trim()
          .slice(0, 52) +
        ' · #' +
        number;
      await call('/api/community/groups', {
        name,
        research: true,
        offer: {
          problemId: problem.id,
          stepId: step.id,
          checkId: step.check?.id,
          recipientId: recipient.author.id,
          evidenceId: recipient.id,
          cross: recipient.cross,
          message,
        },
      });
      setSent(previous => new Set(previous).add(recipient.author.id));
      window.dispatchEvent(new Event('research-invitation-sent'));
    } catch (failure) {
      setError(localizeMessage((failure as Error).message));
    } finally {
      setSending(false);
    }
  };
  const findLabel = tx('寻找合作者', 'Find collaborators');
  const general = tx('邀请同行', 'Invite a colleague');
  const origin = step?.lemmaOrigin;
  const author = origin?.author;
  const original =
    author &&
    citation &&
    origin.status === 'current' &&
    !origin.mine &&
    author.id !== step?.author.id &&
    author.id !== step?.joint?.coauthor.id &&
    author.id !== step?.check?.author.id &&
    !step?.check?.participants.some(person => person.id === author.id) &&
    !steps.some(
      result =>
        step?.check &&
        result.body &&
        result.author.id === author.id &&
        result.parentId === step.id &&
        result.checkId === step.check.id,
    )
      ? { id: citation.stepId, author, cross: { problemId: citation.problemId, review: false } }
      : undefined;
  const open = (search: boolean) => {
    if (sending) return;
    setQuery('');
    setCross(search && !matches.length);
    setError('');
    setRecipient(search ? undefined : original);
    setState('ready');
    setFinding(search);
    requestAnimationFrame(() => {
      dialog.current?.showModal();
      if (dialog.current) dialog.current.scrollTop = 0;
    });
  };
  const compose = (evidence?: Contact) => {
    setError('');
    setRecipient(evidence);
    setFinding(false);
    setState('ready');
    requestAnimationFrame(() => {
      if (dialog.current) dialog.current.scrollTop = 0;
      input.current?.focus({ preventScroll: true });
    });
  };
  const copy = async () => {
    const field = input.current;
    if (!field) return;
    try {
      await navigator.clipboard.writeText(recipient ? [field.value, title, href].join('\n\n') : field.value);
      setState('copied');
    } catch {
      field.focus();
      field.select();
      setState('manual');
    }
  };
  const progress = (group: GroupSummary) =>
    group.offer?.status === 'accepted' ? (
      <a class="community-link path-progress" href={'#research-' + group.id} onClick={() => dialog.current?.close()}>
        {tx('进入研究组', 'Open group')} <Icon name="arrow-right" />
      </a>
    ) : (
      <button type="button" class="community-link path-progress" onClick={showOffers}>
        {group.offer?.status === 'proposed'
          ? tx('确认分工', 'Review scope')
          : group.offer?.status === 'declined'
            ? tx('已拒绝', 'Declined')
            : tx('等待回应', 'Awaiting reply')}{' '}
        <Icon name="arrow-right" />
      </button>
    );
  return (
    <>
      {!brief && step && (
        <button type="button" class="community-link peer-find" aria-haspopup="dialog" onClick={() => open(true)}>
          <Icon name="search" />
          {findLabel}
        </button>
      )}
      {!brief && (
        <button type="button" class="community-link peer-invite" aria-haspopup="dialog" onClick={() => open(false)}>
          <Icon name="share-2" />
          {original ? tx('邀请引理作者', 'Invite lemma author') : general}
        </button>
      )}
      <dialog
        ref={dialog}
        class="peer-letter"
        data-path={!!brief}
        data-finding={finding}
        aria-labelledby={titleId}
        onClose={dismiss}
      >
        <header>
          <h3 id={titleId}>
            {finding ? (brief?.action ?? findLabel) : recipient ? tx('邀请 ', 'Invite ') : general}
            {!finding && recipient && <bdi>{recipient.author.name}</bdi>}
          </h3>
          <button
            type="button"
            class="community-link"
            aria-label={tx('关闭', 'Close')}
            onClick={() => dialog.current?.close()}
          >
            <Icon name="x" />
          </button>
        </header>
        {finding ? (
          <>
            {brief && task ? (
              <>
                <div class="finder-focus path-focus">
                  <strong>
                    {problem.title[language]}
                    <span>
                      <Icon name="git-branch" />
                      {brief.route}
                    </span>
                  </strong>
                  <div>
                    <Rich text={brief.subject} inline />
                  </div>
                  {brief.path.question.id !== step?.id && (
                    <details>
                      <summary>
                        {tx('查看目标原文', 'Read source')} #{number}
                      </summary>
                      <div>
                        <Rich text={question} />
                      </div>
                    </details>
                  )}
                </div>
                <div class="path-tasks" role="group" aria-label={tx('邀请任务', 'Research task')}>
                  {brief.tasks.length > 1 &&
                    brief.tasks.map(option => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={option.id === task.id}
                        onClick={() => setTask(option)}
                      >
                        {option.label}
                      </button>
                    ))}
                  <p aria-live="polite">{task.prompt}</p>
                </div>
              </>
            ) : (
              <div class="finder-focus">
                <strong>
                  {title} ·{' '}
                  {step?.check
                    ? tx('独立复核', 'Independent check')
                    : step?.kind === 'gap'
                      ? tx('论证缺口', 'Proof gap')
                      : tx('共同讨论', 'Discussion')}
                </strong>
                <div>
                  <Rich text={question} />
                </div>
              </div>
            )}
            {error && (
              <p class="community-notice" role="alert">
                {error}
              </p>
            )}
            {step && call && (
              <div class="finder-tabs" role="group" aria-label={tx('查找范围', 'Search scope')}>
                <button class="community-link" type="button" aria-pressed={!cross} onClick={() => setCross(false)}>
                  {tx('本题同行', 'This problem')}
                  <span>{matches.length}</span>
                </button>
                <button class="community-link" type="button" aria-pressed={cross} onClick={() => setCross(true)}>
                  <Icon name="network" />
                  {tx('跨题查找', 'Other problems')}
                </button>
              </div>
            )}
            {cross && step && call ? (
              <CrossPeers {...{ problem, language, call, term }} stepId={step.id} onTerm={setTerm} choose={compose} />
            ) : matches.length > 0 ? (
              <>
                {!brief && (
                  <p>
                    {tx(
                      '按本题公开贡献与这一步的关联排列。展开编号可读原文。',
                      'Ordered by links to this step in the public discussion. Expand a contribution to read it.',
                    )}
                  </p>
                )}
                {matches.length > (brief ? 6 : 4) && (
                  <input
                    class="finder-search"
                    type="search"
                    aria-label={tx('按署名查找', 'Search by name')}
                    placeholder={tx('按署名查找', 'Search by name')}
                    value={query}
                    onInput={event => setQuery(event.currentTarget.value)}
                  />
                )}
                <ul class="finder-people">
                  {visible.map(({ evidence, reason }) => (
                    <li key={evidence.id}>
                      <div class="finder-person">
                        <strong>
                          <bdi>{evidence.author.name}</bdi>
                        </strong>
                        {existing(evidence.author.id) ? (
                          progress(existing(evidence.author.id)!)
                        ) : (
                          <button
                            type="button"
                            class="community-link finder-write"
                            aria-label={tx('写邀请给 ', 'Invite ') + evidence.author.name}
                            onClick={() => compose(evidence)}
                          >
                            {tx('写邀请', 'Write invitation')}
                            <Icon name="arrow-right" />
                          </button>
                        )}
                      </div>
                      <details>
                        <summary>
                          <span>#{numbers.get(evidence.id)}</span>
                          {reasons[reason]}
                          <Icon name="chevron-down" />
                        </summary>
                        <div class="finder-source">
                          <Rich text={evidence.body} />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
                {!visible.length && <p role="status">{tx('没有匹配的署名。', 'No matching names.')}</p>}
              </>
            ) : (
              <p role="status">
                {step?.check
                  ? tx(
                      '本题目前没有其他可邀请的独立复核人。可以把邀请发给尚未参与的同行。',
                      'No other eligible reviewers here yet. You can invite someone outside this discussion.',
                    )
                  : tx(
                      '本题还没有其他可推荐的研究者。可以先写一封公开邀请。',
                      'No other contributors to suggest yet. You can still write an open invitation.',
                    )}
              </p>
            )}
            <footer>
              <button type="button" class="community-link finder-general" onClick={() => compose()}>
                <Icon name="share-2" />
                {tx('写通用邀请', 'Write an open invitation')}
              </button>
            </footer>
          </>
        ) : (
          <>
            {recipient ? (
              <div class="offer-context">
                <strong>{title}</strong>
                <div>
                  <Rich text={question} />
                </div>
                {recipient.cross && (
                  <a
                    class="cross-linked"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={sourceLink({ ...recipient.cross, stepId: recipient.id }, recipient.author.id)}
                  >
                    {tx('引用：', 'Citing ')}
                    {reference}
                    <Icon name="arrow-up-right" />
                  </a>
                )}
              </div>
            ) : (
              <p>
                {tx(
                  '编辑后复制给同行。链接指向公开页面，不会自动发送。',
                  'Edit and copy this invitation. The link is public. Nothing is sent automatically.',
                )}
              </p>
            )}
            {prior ? (
              progress(prior)
            ) : delivered ? (
              <div class="offer-sent" role="status">
                <Icon name="circle-check" />
                <strong>{tx('邀请已发出，等待对方回应。', 'Invitation sent. Awaiting a response.')}</strong>
                <button class="community-link" type="button" onClick={showOffers}>
                  {tx('查看合作邀请', 'View invitations')} <Icon name="arrow-right" />
                </button>
              </div>
            ) : (
              <>
                <textarea
                  key={draftKey}
                  ref={input}
                  aria-label={tx('邀请内容', 'Invitation text')}
                  rows={recipient ? 4 : 10}
                  maxLength={recipient ? 8000 : undefined}
                  disabled={sending}
                  value={content}
                  onInput={event => {
                    drafts.current.set(draftKey, event.currentTarget.value);
                    setState('ready');
                    setError('');
                  }}
                />
                {recipient && (
                  <p class="offer-privacy">
                    {canSend ? (
                      tx(
                        '仅双方可见，随信附上原文链接。接受后可进入双人研究组。',
                        'Private to the two of you. Includes the source link. Acceptance opens a shared group.',
                      )
                    ) : signed ? (
                      tx(
                        '请先在公开讨论中设置署名，或复制邀请自行发送。',
                        'Set a public handle in the discussion first, or copy the invitation.',
                      )
                    ) : (
                      <a href={signIn}>{tx('登录后可发送站内邀请', 'Sign in to send an invitation')}</a>
                    )}
                  </p>
                )}
                {error && (
                  <p class="community-notice" role="alert">
                    {error}
                  </p>
                )}
                <footer>
                  {step && (
                    <button
                      type="button"
                      class="community-link finder-back"
                      disabled={sending}
                      onClick={() => {
                        setFinding(true);
                        requestAnimationFrame(() =>
                          dialog.current?.querySelector<HTMLButtonElement>('.finder-write,.finder-general')?.focus(),
                        );
                      }}
                    >
                      <Icon name="arrow-left" />
                      {findLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    class={canSend ? 'community-link offer-copy' : 'button primary'}
                    disabled={sending}
                    onClick={() => void copy()}
                  >
                    <Icon name={state === 'copied' ? 'check' : 'copy'} />
                    <span role="status">
                      {state === 'copied' ? tx('邀请已复制', 'Invitation copied') : tx('复制邀请', 'Copy invitation')}
                    </span>
                  </button>
                  {canSend && (
                    <button
                      type="button"
                      class="button primary offer-send"
                      disabled={sending}
                      onClick={() => void send()}
                    >
                      <Icon name="send" />
                      {sending ? tx('发送中…', 'Sending…') : tx('发送站内邀请', 'Send invitation')}
                    </button>
                  )}
                </footer>
                {state === 'manual' && (
                  <p role="status">{tx('已选中文本，请手动复制。', 'Text selected. Copy it manually.')}</p>
                )}
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}

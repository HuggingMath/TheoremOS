import { useEffect, useState } from 'preact/hooks';
import type {
  ExternalInvitation,
  ExternalPacket,
  ExternalReview,
  ResearchQuestion,
  TeamLemma,
} from '../communityTypes';
import { routeSteps, type StudyGroup } from '../communityTypes';
import { ReviewRevision } from './ReviewRevision';
import { reviewHandoff } from './teamConsensus';
import { loginHref } from '../shared';
import { localizeMessage } from '../i18n';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { GapPeerPicker, findPeersOnEnter, type FindPeers } from './GapPeerPicker';

type Language = 'zh' | 'en';
type Props = {
  members?: StudyGroup['members'];
  onWriting?: (active: boolean) => void;
  language: Language;
  question: ResearchQuestion;
  lemma: TeamLemma;
  reviews: ExternalReview[];
  owner: boolean;
  busy: boolean;
  findPeers: FindPeers;
  write: (body: Record<string, unknown>) => Promise<boolean>;
};
export const externalLink = ({ groupId, id }: Pick<ExternalInvitation, 'groupId' | 'id'>) =>
  '#research-external-' + groupId + '-' + id;
function Material({
  statement,
  proof,
  language,
  focusStep,
}: {
  statement: string;
  proof: string;
  language: Language;
  focusStep?: number;
}) {
  return (
    <div class="external-material">
      <h3>{language === 'zh' ? '引理陈述' : 'Statement'}</h3>
      <div class="external-prose">
        <Rich text={statement} />
      </div>
      <h3>{language === 'zh' ? '待审证明' : 'Proof for review'}</h3>
      {focusStep ? (
        routeSteps(proof).map((body, index) => (
          <div class="external-step" key={index} data-focus={focusStep === index + 1 ? 'true' : undefined}>
            <span>§{index + 1}</span>
            <div class="external-prose">
              <Rich text={body} />
            </div>
          </div>
        ))
      ) : (
        <div class="external-prose">
          <Rich text={proof} />
        </div>
      )}
    </div>
  );
}
export function ExternalRequests({
  question,
  lemma,
  reviews,
  owner,
  busy,
  language,
  findPeers,
  write,
  members,
  onWriting,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const [focusStep, setFocusStep] = useState(0);
  const [handle, setHandle] = useState('');
  const [recipientId, setRecipientId] = useState<string>();
  const [expertise, setExpertise] = useState('');
  const [prompt, setPrompt] = useState('');
  const [notice, setNotice] = useState('');
  const current = lemma.versions.length;
  const recipient = handle.trim().replace(/^@/u, '');
  const stale = version !== current;
  const handoff = members ? reviewHandoff(lemma, members, reviews) : undefined;
  const steps = version ? routeSteps(lemma.versions[version - 1]!.body) : [];
  const activeReviews = reviews.filter(item => item.number === lemma.number && item.version === current);
  const latest = lemma.versions.at(-1);
  if (!current || (!owner && !reviews.length && !handoff?.noReader)) return null;
  if (
    handoff &&
    !editing &&
    !latest?.correction &&
    !handoff.noReader &&
    !latest?.blocks &&
    !activeReviews.length &&
    !version &&
    !notice
  )
    return null;
  const stop = () => {
    setVersion(0);
    setFocusStep(0);
    onWriting?.(false);
    setExpertise('');
    setPrompt('');
    setHandle('');
    setRecipientId(undefined);
  };
  const submit = async () => {
    if (busy || stale || !recipient || !prompt.trim()) return;
    if (
      await write({
        action: 'requestExternal',
        ...(focusStep ? { focusStep } : {}),
        questionId: question.id,
        number: lemma.number,
        version,
        handle: recipient,
        recipientId,
        prompt,
      })
    ) {
      setNotice(tx('外审邀请已发送给 @', 'Review requested from @') + recipient);
      stop();
    } else setNotice(tx('发送失败，请核对收件人和版本。', 'Not sent. Check the recipient and version.'));
  };
  return (
    <section
      class={handoff ? 'external-panel review-handoff' : 'external-panel'}
      data-gap={handoff?.noReader || undefined}
    >
      <div class="external-line">
        <h4>
          <Icon name="shield-check" />
          {handoff ? tx('独立复核', 'Independent review') : tx('组外复核', 'External review')}
          {handoff && (
            <span>
              L{lemma.number} / v{current}
            </span>
          )}
        </h4>
        {owner && !version && !editing && (
          <button
            type="button"
            class="community-link external-invite"
            disabled={busy}
            onClick={() => {
              setNotice('');
              setVersion(current);
              onWriting?.(true);
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLElement>('.external-panel .external-form')
                  ?.scrollIntoView({ block: 'nearest' }),
              );
            }}
          >
            <Icon name="send" />
            {tx('邀请外审', 'Invite reviewer')}
          </button>
        )}
      </div>
      {handoff && (
        <div class="review-availability">
          <div class="review-meter">
            <span>
              {tx('组内可复核', 'Eligible members')} <b>{handoff.eligible}</b>
            </span>
            <span>
              {tx('待回复', 'Pending')} <b>{handoff.pending}</b>
            </span>
            <span>
              {tx('已收意见', 'Reports')} <b>{handoff.reports}</b>
            </span>
          </div>
          {handoff.noReader && (
            <p>
              {owner
                ? tx(
                    '组内暂无独立复核人，可邀请组外同行评议本版。',
                    'No independent group reader is available. Invite an outside colleague.',
                  )
                : tx(
                    '组内暂无独立复核人，请组长邀请组外同行。',
                    'No independent group reader is available. The group owner can invite an external reviewer.',
                  )}
            </p>
          )}
          {handoff.disputed && (
            <p>
              {tx('外审指出了缺口，请核对下方意见。', 'An external reviewer flagged a gap. Check the report below.')}
            </p>
          )}
          <p>
            {tx(
              '外审意见仅供组内参考，正式复核仍需未参与撰写的组员完成。',
              'Reports are advisory. Formal review requires a group member who did not write the proof.',
            )}
          </p>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {!!version && (
        <form
          class="external-form"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <p>
            {tx(
              '受邀人将看到邀请人、引理陈述、完整证明和复核问题。组内路线、草稿与讨论不随邀请发送。',
              'The reviewer sees the inviter, statement, full proof and question. Group drafts, routes and discussions stay private.',
            )}
          </p>
          {steps.length > 1 && (
            <div class="review-target">
              <label>
                {tx('复核重点', 'Review focus')}
                <select
                  name="external-step"
                  disabled={busy || stale}
                  value={focusStep}
                  onChange={event => setFocusStep(Number(event.currentTarget.value))}
                >
                  <option value={0}>{tx('整篇证明', 'Entire proof')}</option>
                  {steps.map((part, index) => (
                    <option key={index} value={index + 1}>
                      §{index + 1} · {part.slice(0, 58)}
                    </option>
                  ))}
                </select>
              </label>
              {!!focusStep && (
                <div class="external-step" data-focus="true">
                  <span>§{focusStep}</span>
                  <div class="external-prose">
                    <Rich text={steps[focusStep - 1]!} />
                  </div>
                </div>
              )}
            </div>
          )}
          <details>
            <summary>
              {tx('核对发送内容', 'Check material')} · L{lemma.number} / v{version} · {lemma.title}
            </summary>
            <Material
              language={language}
              statement={lemma.statement}
              proof={lemma.versions[version - 1]!.body}
              focusStep={focusStep}
            />
          </details>
          <div class="external-recipient">
            <label>
              {tx('受邀人公开名称', 'Reviewer handle')}
              <input
                name="external-handle"
                required
                maxLength={40}
                placeholder="@handle"
                value={handle}
                disabled={busy}
                onInput={event => {
                  setHandle(event.currentTarget.value);
                  setRecipientId(undefined);
                }}
              />
            </label>
            <label>
              {tx('复核方法（可选）', 'Method to review (optional)')}
              <input
                name="external-expertise"
                maxLength={100}
                disabled={busy || stale}
                placeholder={tx('留空按当前引理匹配', 'Use the current lemma')}
                value={expertise}
                onInput={event => setExpertise(event.currentTarget.value)}
                onKeyDown={findPeersOnEnter}
              />
            </label>
          </div>
          <GapPeerPicker
            key={focusStep}
            question={question}
            number={lemma.number}
            language={language}
            intent="review"
            expertise={expertise}
            findPeers={query => findPeers(focusStep ? { ...query, focusStep } : query)}
            selected={recipientId}
            choose={person => {
              setHandle(person.name);
              setRecipientId(person.id);
            }}
            disabled={busy || stale}
          />
          <label>
            {tx('希望对方核对什么？', 'What should they check?')}
            <textarea
              name="external-prompt"
              required
              maxLength={800}
              rows={3}
              value={prompt}
              placeholder={tx(
                '例如：这个上界是否对所有尺度一致成立？',
                'For example, is the bound uniform across scales?',
              )}
              disabled={busy}
              onInput={event => setPrompt(event.currentTarget.value)}
            />
          </label>
          {stale && (
            <p role="alert">
              {tx('证明已更新，请重新核对新版。', 'The proof has changed. Reopen to review the new version.')}
            </p>
          )}
          <div class="external-actions">
            <button type="button" class="community-link" disabled={busy} onClick={stop}>
              {tx('取消', 'Cancel')}
            </button>
            <button type="submit" class="button primary" disabled={busy || stale || !prompt.trim() || !recipient}>
              {tx('发送外审邀请', 'Request review')}
            </button>
          </div>
        </form>
      )}
      {members && onWriting && !version && (
        <ReviewRevision
          {...{ lemma, reviews, members, owner, busy, language, write }}
          questionId={question.id}
          generation={question.board!.generation}
          onWriting={value => {
            setEditing(value);
            onWriting(value);
          }}
        />
      )}
      {[...(handoff ? activeReviews : reviews)].reverse().map(item => {
        const old = item.version !== current;
        const pending = !item.closed && !item.response && !old;
        const verdict = item.response?.verdict;
        const status =
          item.closed === 'declined'
            ? tx('已婉拒', 'Declined')
            : item.closed === 'withdrawn'
              ? tx('已撤回', 'Withdrawn')
              : verdict === 'dispute'
                ? tx('指出缺口', 'Gap found')
                : verdict === 'support'
                  ? tx('支持证明', 'Supports proof')
                  : old
                    ? tx('已失效', 'Expired')
                    : tx('待反馈', 'Awaiting review');
        return (
          <article key={item.id} class="external-record" data-verdict={old ? 'past' : verdict}>
            <div class="external-line">
              <bdi>{item.reviewer.name}</bdi>
              <span>
                v{item.version}
                {item.focusStep ? ' · §' + item.focusStep : ''}
                {old ? ' · ' + tx('旧版', 'Earlier version') : ''}
              </span>
              <strong>{status}</strong>
            </div>
            <details open={pending || (!!item.response && !old)}>
              <summary>{tx('复核问题', 'Review question')}</summary>
              <div class="external-prose">
                <Rich text={item.prompt} />
              </div>
            </details>
            {item.response && (
              <div class="external-prose external-opinion">
                <Rich text={item.response.body} />
              </div>
            )}
            {pending && owner && (
              <button
                type="button"
                class="community-link"
                disabled={busy}
                onClick={async () => {
                  setNotice(
                    (await write({ action: 'withdrawExternal', reviewId: item.id }))
                      ? tx('外审邀请已撤回。', 'Request withdrawn.')
                      : tx('状态已变化，请刷新。', 'Status changed. Refresh to continue.'),
                  );
                }}
              >
                {tx('撤回邀请', 'Withdraw request')}
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}

type ReaderProps = {
  groupId: string;
  id: string;
  language: Language;
  signed: boolean;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
};
export function ExternalReader({ groupId, id, language, signed, call }: ReaderProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const path = '/api/community/groups/' + groupId + '/external-reviews/' + id;
  const [packet, setPacket] = useState<ExternalPacket>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [verdict, setVerdict] = useState<'support' | 'dispute'>();
  const [body, setBody] = useState('');
  const [preview, setPreview] = useState(false);
  const [decline, setDecline] = useState(false);
  useEffect(() => {
    if (!signed) return;
    let active = true;
    call<ExternalPacket>(path)
      .then(data => {
        if (active) setPacket(data);
      })
      .catch(() => {
        if (active)
          setError(
            tx(
              '邀请已失效或当前账号并非受邀人。',
              'This invitation is no longer active or belongs to another account.',
            ),
          );
      });
    return () => {
      active = false;
    };
  }, [path, signed, call]);
  const send = async () => {
    if (busy || (!decline && (!verdict || !body.trim()))) return;
    setBusy(true);
    setError('');
    try {
      await call(path, decline ? { action: 'decline' } : { action: 'review', verdict, body });
      setPacket(undefined);
      setDone(
        decline
          ? tx('已婉拒本次邀请。', 'Invitation declined.')
          : tx('署名意见已送回研究组。', 'Your signed report was returned to the group.'),
      );
    } catch (failure) {
      setError(localizeMessage((failure as Error).message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <article class="external-reader">
      <a href="#research">
        <Icon name="arrow-left" />
        {tx('开放研究', 'Research')}
      </a>
      {!signed ? (
        <a href={loginHref('/community.html?lang=' + language + externalLink({ groupId, id }))}>
          {tx('登录查看外审邀请', 'Sign in to review')}
        </a>
      ) : done ? (
        <h2 role="status">{done}</h2>
      ) : !packet ? (
        !error && <p role="status">{tx('正在读取邀请…', 'Loading invitation…')}</p>
      ) : (
        <>
          <header>
            <div class="external-line">
              <span>{tx('组外复核', 'External review')}</span>
              <span>
                L{packet.number} / v{packet.version}
              </span>
            </div>
            <h1>{packet.title}</h1>
            <p>
              {tx('邀请人', 'Invited by')} · <bdi>@{packet.host}</bdi>
            </p>
          </header>
          <section class="external-focus">
            <h2>
              {tx('复核问题', 'Review question')}
              {packet.focusStep ? ' · §' + packet.focusStep : ''}
            </h2>
            <div class="external-prose">
              <Rich text={packet.prompt} />
            </div>
          </section>
          {packet.previous && (
            <section class="review-revision">
              <strong>
                {tx('修订复查', 'Follow-up review')} · v{packet.previous.version} → v{packet.version} · §
                {packet.previous.step}
              </strong>
              <div class="revision-comment">
                <b>{tx('你的原意见', 'Your previous report')}</b>
                <Rich text={packet.previous.opinion} />
              </div>
              <div class="revision-pair">
                <div>
                  <b>{tx('原文', 'Original')}</b>
                  <Rich text={packet.previous.body} />
                </div>
                <div>
                  <b>{tx('修订后', 'Revised')}</b>
                  <Rich text={routeSteps(packet.proof)[packet.previous.step - 1]!} />
                </div>
              </div>
            </section>
          )}
          <div class="external-spread">
            <Material
              language={language}
              statement={packet.statement}
              proof={packet.proof}
              focusStep={packet.focusStep}
            />
            <form
              class="external-form"
              onSubmit={event => {
                event.preventDefault();
                void send();
              }}
            >
              <h2>{tx('署名意见', 'Signed report')}</h2>
              <p>
                {tx(
                  '意见仅组内可见，署你的公开名称。组内复核仍由研究组完成。',
                  'Your public handle accompanies your report to the group. Formal review stays with its members.',
                )}
              </p>
              <fieldset disabled={busy || decline}>
                <legend>{tx('对这版证明的判断', 'Assessment of this version')}</legend>
                {(['support', 'dispute'] as const).map(option => (
                  <label key={option}>
                    <input
                      type="radio"
                      name="assessment"
                      value={option}
                      checked={verdict === option}
                      onChange={() => setVerdict(option)}
                    />
                    {option === 'support' ? tx('支持证明', 'Support proof') : tx('指出缺口', 'Flag a gap')}
                  </label>
                ))}
              </fieldset>
              <label>
                {tx('理由与依据', 'Reasoning')}
                <textarea
                  name="external-body"
                  disabled={busy || decline}
                  rows={5}
                  maxLength={3000}
                  placeholder={tx(
                    '说明适用条件，或写出需要补充的步骤。',
                    'State the assumptions or identify a missing step.',
                  )}
                  value={body}
                  onInput={event => setBody(event.currentTarget.value)}
                />
              </label>
              {!!body.trim() && (
                <button type="button" class="community-link" onClick={() => setPreview(!preview)}>
                  {preview ? tx('收起预览', 'Hide preview') : tx('预览公式', 'Preview math')}
                </button>
              )}
              {preview && (
                <div class="external-prose">
                  <Rich text={body} />
                </div>
              )}
              {decline && <p>{tx('婉拒后将无法再次查看材料。', 'Declining closes access to the material.')}</p>}
              <div class="external-actions">
                <button type="button" class="community-link" disabled={busy} onClick={() => setDecline(!decline)}>
                  {decline ? tx('取消', 'Cancel') : tx('婉拒', 'Decline')}
                </button>
                <button
                  type="submit"
                  class="button primary"
                  disabled={busy || (!decline && (!verdict || !body.trim()))}
                >
                  {decline ? tx('确认婉拒', 'Confirm decline') : tx('提交署名意见', 'Submit report')}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

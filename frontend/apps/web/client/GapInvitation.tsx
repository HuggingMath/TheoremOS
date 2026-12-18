import { useState } from 'preact/hooks';
import type { GapBrief, GroupSummary, StudyGroup, TeamLemma } from '../communityTypes';
import { Icon } from './ui/Icon';
import { Rich } from './richText';
import type { GapMap } from './teamGaps';
import { GapPeerPicker, findPeersOnEnter, type FindPeers } from './GapPeerPicker';

type Language = 'zh' | 'en';
type View = { language: Language; busy: boolean };
export type InvitationTarget = {
  lemma: TeamLemma;
  generation: number;
  paperGeneration: number;
  candidate?: { id: string; name: string; expertise: string };
};

function Brief({ brief, language }: { brief: GapBrief; language: Language }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return (
    <div class="brief-content">
      <div class="brief-title">
        <span>L{brief.number}</span>
        <b>{brief.title}</b>
        {!!brief.version && <small>v{brief.version}</small>}
      </div>
      <dl>
        <dt>{tx('需要的专长', 'Expertise sought')}</dt>
        <dd>{brief.expertise}</dd>
        <dt>{tx('已有进展', 'Progress')}</dt>
        <dd>
          <Rich text={brief.progress} />
        </dd>
        <dt>{tx('待解决的问题', 'Where you can help')}</dt>
        <dd>
          <Rich text={brief.obstacle} />
        </dd>
      </dl>
    </div>
  );
}

export function IncomingGapInvitation({
  group,
  language,
  busy,
  write,
}: View & {
  group: GroupSummary & { gapInvitation: NonNullable<GroupSummary['gapInvitation']> };
  write: (body: Record<string, unknown>, target: string) => Promise<boolean>;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const brief = group.gapInvitation;
  const reply = (accept: boolean) => write({ action: 'respond', accept, invitationId: brief.invitationId }, group.id);
  return (
    <article class="gap-letter gap-incoming">
      <div class="brief-heading">
        <Icon name="git-branch" />
        <strong>{group.name}</strong>
        <span>
          {tx('邀请人', 'Invited by')} <bdi>@{group.host}</bdi>
        </span>
      </div>
      <Brief brief={brief} language={language} />
      <p class="brief-scope">
        {tx(
          '接受后将加入整个研究组，打开这条引理的最新版本。负责人保持不变。',
          'Accept to join the entire group and open the latest lemma. The assignee stays the same.',
        )}
      </p>
      <div class="brief-actions">
        <button type="button" class="community-link brief-decline" disabled={busy} onClick={() => void reply(false)}>
          {tx('婉拒', 'Decline')}
        </button>
        <button type="button" class="button primary brief-accept" disabled={busy} onClick={() => void reply(true)}>
          {tx('加入并查看引理', 'Join and view lemma')}
          <Icon name="arrow-right" />
        </button>
      </div>
    </article>
  );
}

export function ComposeGapInvitation({
  target,
  findPeers,
  gap,
  group,
  busy,
  language,
  write,
  close,
}: View & {
  target: InvitationTarget;
  findPeers: FindPeers;
  gap: GapMap['items'][number] | undefined;
  group: StudyGroup;
  write: (body: Record<string, unknown>) => Promise<boolean>;
  close: (sent?: string) => void;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { generation, paperGeneration } = target;
  const lemma = gap?.lemma ?? target.lemma;
  const proof = lemma.versions.at(-1);
  const question = group.question!;
  const [handle, setHandle] = useState(target.candidate ? '@' + target.candidate.name : '');
  const [recipientId, setRecipientId] = useState(target.candidate?.id);
  const [expertise, setExpertise] = useState(target.candidate?.expertise ?? '');
  const [progress, setProgress] = useState('');
  const [obstacle, setObstacle] = useState('');
  const [preview, setPreview] = useState(false);
  const [failed, setFailed] = useState(false);
  const [base, setBase] = useState({ generation, paperGeneration });
  const stale =
    base.generation !== question.board?.generation || base.paperGeneration !== (question.paper?.generation ?? 0);
  const recipient = handle.trim().replace(/^@/u, '');
  const brief = {
    questionId: question.id,
    number: lemma.number,
    title: lemma.title,
    version: lemma.versions.length,
    expertise: expertise.trim(),
    progress: progress.trim(),
    obstacle: obstacle.trim(),
  };
  const ready = !!recipient && !!brief.expertise && !!brief.progress && !!brief.obstacle;
  return (
    <form
      class="gap-letter gap-compose"
      onSubmit={async event => {
        event.preventDefault();
        if (busy || stale || !gap || !ready) return;
        if (!preview) {
          setFailed(false);
          setPreview(true);
          return;
        }
        const invitation = {
          recipientId,
          questionId: brief.questionId,
          number: brief.number,
          ...base,
          expertise: brief.expertise,
          progress: brief.progress,
          obstacle: brief.obstacle,
        };
        if (await write({ action: 'invite', handle: recipient, gap: invitation })) close(recipient);
        else setFailed(true);
      }}
    >
      <div class="brief-heading">
        <Icon name="send" />
        <strong>{preview ? tx('邀请预览', 'Invitation preview') : tx('邀请同行', 'Invite a colleague')}</strong>
        <span>
          {preview ? (
            <bdi>@{recipient}</bdi>
          ) : (
            <>
              L{lemma.number} · {lemma.title}
            </>
          )}
        </span>
      </div>
      {!gap ? (
        <p role="alert">{tx('这处缺口已关闭，邀请未发送。', 'This gap has closed. No invitation was sent.')}</p>
      ) : (
        stale && (
          <div class="brief-changes">
            <strong role="alert">
              {tx('组内有更新，请核对后重新预览。', 'The group has updates. Review them before previewing again.')}
            </strong>
            <div class="brief-latest" tabIndex={0}>
              <b>
                {tx('仅组内可见', 'Group only')} · L{lemma.number}
                {proof && ' · v' + lemma.versions.length}
              </b>
              <div>
                <Rich text={proof?.body ?? lemma.statement} />
              </div>
              {gap.discussions.map(({ thread }) => (
                <div key={thread.number}>
                  <b>#{thread.number} </b>
                  <Rich text={thread.replies.at(-1)?.body ?? thread.body} />
                </div>
              ))}
            </div>
          </div>
        )
      )}
      {preview ? (
        <Brief brief={brief} language={language} />
      ) : (
        <div class="brief-fields">
          <label>
            {tx('受邀人公开名称', 'Public handle')}
            <input
              name="recipient"
              autoFocus
              required
              disabled={busy}
              maxLength={25}
              pattern="@?[\p{L}\p{N}_\-]{2,24}"
              placeholder="@handle"
              value={handle}
              onInput={event => {
                setHandle(event.currentTarget.value);
                setRecipientId(undefined);
              }}
            />
          </label>
          <label>
            {tx('需要的专长', 'Expertise sought')}
            <input
              name="expertise"
              required
              maxLength={100}
              disabled={busy}
              placeholder={tx('例如：调和分析、限制性估计', 'e.g. harmonic analysis')}
              value={expertise}
              onInput={event => setExpertise(event.currentTarget.value)}
              onKeyDown={findPeersOnEnter}
            />
          </label>
          {gap && !stale && (
            <GapPeerPicker
              question={question}
              number={lemma.number}
              language={language}
              intent="collaborate"
              expertise={expertise}
              findPeers={findPeers}
              selected={recipientId}
              disabled={busy}
              choose={person => {
                setHandle('@' + person.name);
                setRecipientId(person.id);
                if (!expertise.trim() && person.term && person.term.length <= 100) setExpertise(person.term);
                setFailed(false);
              }}
            />
          )}
          <label>
            {tx('已有进展', 'Progress')}
            <textarea
              name="progress"
              required
              rows={3}
              maxLength={800}
              disabled={busy}
              placeholder={tx('概括已经完成的推导，可使用 $…$ 输入公式。', 'Summarize the argument. Use $…$ for math.')}
              value={progress}
              onInput={event => setProgress(event.currentTarget.value)}
            />
          </label>
          <label>
            {tx('具体障碍', 'Open step')}
            <textarea
              name="obstacle"
              required
              rows={3}
              maxLength={800}
              disabled={busy}
              placeholder={tx('指出需要一起核对的条件或估计。', 'Which assumption or estimate needs work?')}
              value={obstacle}
              onInput={event => setObstacle(event.currentTarget.value)}
            />
          </label>
        </div>
      )}
      <p class="brief-scope">
        {tx(
          '对方将看到组名、邀请人、引理标题和这封邀请。接受后可访问整个研究组，不会自动接手引理。',
          'The recipient sees the group, inviter, lemma title and this brief. Acceptance grants access to the entire group without changing the assignee.',
        )}
      </p>
      {failed && !stale && gap && (
        <p role="alert">
          {tx(
            '未发送，输入已保留。请核对公开名称和邀请状态。',
            'Not sent. Your draft is saved here. Check the handle and invitation status.',
          )}
        </p>
      )}
      <div class="brief-actions">
        <button type="button" class="community-link brief-cancel" disabled={busy} onClick={() => close()}>
          {tx('取消', 'Cancel')}
        </button>
        {preview && !stale && gap && (
          <button class="community-link brief-edit" type="button" disabled={busy} onClick={() => setPreview(false)}>
            {tx('返回编辑', 'Edit')}
          </button>
        )}
        {stale && gap ? (
          <button
            class="button brief-recheck"
            type="button"
            disabled={busy}
            onClick={event => {
              event.preventDefault();
              setPreview(false);
              setFailed(false);
              setBase({ generation: question.board!.generation, paperGeneration: question.paper?.generation ?? 0 });
            }}
          >
            {tx('已核对，继续编辑', 'Reviewed, continue editing')}
          </button>
        ) : (
          <button type="submit" class="button primary brief-submit" disabled={!ready || busy || stale || !gap}>
            <Icon name={preview ? 'send' : 'book-open'} />
            {preview ? tx('发送邀请', 'Send invitation') : tx('预览邀请', 'Preview invitation')}
          </button>
        )}
      </div>
    </form>
  );
}

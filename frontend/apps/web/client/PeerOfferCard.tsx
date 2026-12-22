import { useState } from 'preact/hooks';
import type { GroupSummary, PeerOffer } from '../communityTypes';
import { sourceTitle, sourceLink } from './CrossPeers';
import { Icon } from './ui/Icon';

type Invitation = GroupSummary & { offer: PeerOffer };
type Props = {
  language: 'zh' | 'en';
  group: Invitation;
  busy: boolean;
  write: (body: Record<string, unknown>, id: string) => Promise<boolean>;
  inside?: boolean;
  draft?: string;
};

export function needsReply(group: GroupSummary) {
  return group.role === 'invited'
    ? !group.offer || group.offer.status === 'pending'
    : group.role === 'owner' && group.offer?.status === 'proposed';
}

export function PeerOfferCard({ language, group, busy, write, inside, draft }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [editing, setEditing] = useState(false);
  const [terms, setTerms] = useState('');
  const { offer } = group;
  const owner = group.role === 'owner';
  const active = offer.status === 'accepted';
  const pending = offer.status === 'pending';
  const proposed = offer.status === 'proposed';
  const statuses = {
    pending: owner ? tx('等待回应', 'Awaiting reply') : tx('邀请你合作', 'Invited you'),
    proposed: owner ? tx('待确认分工', 'Review proposal') : tx('等待对方确认分工', 'Awaiting confirmation'),
    accepted: tx('双人研究组', 'Shared group'),
    declined: tx('对方已拒绝', 'Declined'),
    withdrawn: tx('已撤回', 'Withdrawn'),
  };
  const source = '#research-open-' + offer.problemId + '@collaboration-' + offer.stepId;
  const respond = (accept: boolean) => write({ action: 'respond', accept }, group.id);
  const message = (
    <p class="offer-message" dir="auto">
      {offer.message}
    </p>
  );
  return (
    <article class="peer-offer" data-status={offer.status} data-reply={needsReply(group)}>
      <header>
        <strong>
          {inside ? (
            <>
              <Icon name="check-check" />
              {tx('合作约定', 'Agreement')}
            </>
          ) : (
            <>
              <Icon name="users" />
              <bdi>{owner ? offer.recipient : group.host}</bdi>
            </>
          )}
        </strong>
        {!inside && <span>{statuses[offer.status]}</span>}
      </header>
      <a class="offer-source" href={source} onClick={event => event.currentTarget.closest('dialog')?.close()}>
        {inside && tx('原文：', 'Source: ')}
        {group.name} <Icon name="arrow-up-right" />
      </a>
      {offer.source && (
        <a
          class="offer-source cross-linked"
          href={sourceLink(offer.source, offer.recipientId)}
          onClick={event => event.currentTarget.closest('dialog')?.close()}
        >
          {offer.source.review ? tx('引用评议：', 'Cited review: ') : tx('引用贡献：', 'Cited work: ')}
          {sourceTitle(offer.source.problemId, language)} <Icon name="arrow-up-right" />
        </a>
      )}
      {offer.terms && (inside || proposed) && (
        <section class="offer-terms">
          <strong>
            {active
              ? tx(`${offer.recipient} 提议 · 双方已确认`, `Proposed by ${offer.recipient} · Agreed`)
              : owner
                ? tx('对方建议的分工', 'Proposed scope')
                : tx('我的分工建议', 'My proposal')}
          </strong>
          <p dir="auto">{offer.terms}</p>
        </section>
      )}
      {pending
        ? message
        : (inside || proposed) && (
            <details>
              <summary>{tx(`${group.host} 的邀请原文`, `Invitation from ${group.host}`)}</summary>
              {message}
            </details>
          )}
      {pending && !owner && editing ? (
        <form
          onSubmit={async event => {
            event.preventDefault();
            if (terms.trim() && (await write({ action: 'proposeTerms', terms }, group.id))) setEditing(false);
          }}
        >
          <label>
            {tx('你愿意承担哪一部分？', 'What would you like to work on?')}
            <textarea
              required
              rows={3}
              maxLength={1200}
              autoFocus
              value={terms}
              onInput={event => setTerms(event.currentTarget.value)}
              placeholder={tx(
                '例如：我来核对引理的适用条件，请你补充端点情形。',
                'I can check the hypotheses if you handle the endpoint case.',
              )}
            />
          </label>
          <footer>
            <button class="button primary" disabled={busy || !terms.trim()}>
              {tx('发送分工建议', 'Send proposal')}
            </button>
            <button class="community-link" type="button" disabled={busy} onClick={() => setEditing(false)}>
              {tx('取消', 'Cancel')}
            </button>
          </footer>
        </form>
      ) : (
        (pending || proposed) && (
          <footer>
            {pending && !owner && (
              <>
                <button class="button primary" disabled={busy} onClick={() => void respond(true)}>
                  {tx('接受邀请', 'Accept invitation')}
                </button>
                <button class="community-link offer-propose" disabled={busy} onClick={() => setEditing(true)}>
                  {tx('提出分工', 'Propose scope')}
                </button>
              </>
            )}
            {proposed && owner && (
              <button
                class="button primary"
                disabled={busy}
                onClick={() => void write({ action: 'acceptTerms', terms: offer.terms }, group.id)}
              >
                {tx('确认分工并进入研究组', 'Agree and open group')}
              </button>
            )}
            <button class="community-link offer-dismiss" disabled={busy} onClick={() => void respond(false)}>
              {owner ? tx('撤回邀请', 'Withdraw') : tx('拒绝邀请', 'Decline')}
            </button>
          </footer>
        )
      )}
      {active && !inside && (
        <footer>
          <a class="button" href={'#research-' + group.id}>
            {tx('进入研究组', 'Open group')}
            <Icon name="arrow-right" />
          </a>
          {draft && <a href={draft}>{tx('起草讨论', 'Draft discussion')}</a>}
        </footer>
      )}
    </article>
  );
}

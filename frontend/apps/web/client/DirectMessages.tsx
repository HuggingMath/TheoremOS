import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { localeTag } from '../i18n';
import type { DirectMessage, MessagePeer, MessageSummary, MessageThread } from '../researchProjectTypes';
import { loginHref, researchContextHref } from '../shared';
import { Avatar } from './ProfileAvatar';
import { Icon } from './ui/Icon';
import {
  api,
  base,
  enc,
  ErrorBox,
  errorText,
  personHref,
  tx,
  useMutation,
  useResource,
  type Item,
  type ResearchContext,
} from './researchShared';

const endpoint = base + '/messages';
const members = researchContextHref('people.html', location.search);
export const messagesHref = (peer?: string) =>
  researchContextHref('people.html?messages=1' + (peer ? '&peer=' + enc(peer) : ''), location.search);

function Badge({ count }: { count: number }) {
  return count > 0 ? (
    <span class="dm-count" aria-label={tx(count + ' 条未读', count + ' unread')}>
      {count > 99 ? '99+' : count}
    </span>
  ) : null;
}

export function MessagesLink({ active }: { active: boolean }) {
  const { data } = useResource<Item<number>>(active ? undefined : endpoint + '/unread', 30000);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!active) return;
    const update = (event: Event) => setUnread((event as CustomEvent<number>).detail);
    window.addEventListener('inbox-unread', update);
    return () => window.removeEventListener('inbox-unread', update);
  }, [active]);
  return (
    <a
      class="topbar-control dm-link"
      href={messagesHref()}
      aria-current={active ? 'page' : undefined}
      title={tx('私信', 'Messages')}
    >
      <Icon name="mail" />
      <span>{tx('私信', 'Messages')}</span>
      <Badge count={active ? unread : (data?.item ?? 0)} />
    </a>
  );
}

function identity(peer: MessagePeer) {
  return { avatar: peer.avatar, displayName: peer.displayName || tx('成员 ', 'Member ') + peer.id.slice(-6) };
}

function MessageTime({ at }: { at: string }) {
  const date = new Date(at);
  const today = date.toDateString() === new Date().toDateString();
  return (
    <time dateTime={at} title={date.toLocaleString(localeTag)}>
      {date.toLocaleString(localeTag, {
        ...(!today && { month: 'short', day: 'numeric' }),
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })}
    </time>
  );
}

export function DirectMessages({ context }: { context: ResearchContext }) {
  const self = context.session.researcherId;
  const peerId = new URLSearchParams(location.search).get('peer');
  const selected = peerId && /^researcher-[a-f0-9]{32}$/u.test(peerId) && peerId !== self ? peerId : undefined;
  const inbox = useResource<{ items: MessageSummary[]; unread: number }>(self ? endpoint : undefined, 12000);
  useEffect(() => {
    if (inbox.data) window.dispatchEvent(new CustomEvent('inbox-unread', { detail: inbox.data.unread }));
  }, [inbox.data]);
  if (!self)
    return (
      <div class="dm-empty">
        <Icon name="mail" />
        <h1>{tx('私信', 'Messages')}</h1>
        <a class="button" href={loginHref(location.pathname + location.search)}>
          {tx('登录查看私信', 'Sign in to view messages')}
        </a>
      </div>
    );
  const conversations = inbox.data?.items;
  const empty = conversations?.length === 0;
  const find = (
    <a class="button dm-new" href={members}>
      <Icon name="square-pen" />
      {tx('找成员发私信', 'Find a member')}
    </a>
  );
  return (
    <section class={'direct-messages' + (selected ? ' dm-active' : '') + (empty && !selected ? ' dm-start' : '')}>
      {(!empty || selected) && (
        <aside class="dm-inbox">
          <header>
            <h1>{tx('私信', 'Messages')}</h1>
            {find}
          </header>
          <ErrorBox message={inbox.error} />
          {inbox.loading && <p role="status">{tx('正在加载…', 'Loading…')}</p>}
          {empty && <p>{tx('还没有私信', 'No messages yet')}</p>}
          <nav aria-label={tx('对话列表', 'Conversations')}>
            {conversations?.map(({ peer, latest, unread }) => {
              const person = identity(peer);
              return (
                <a key={peer.id} href={messagesHref(peer.id)} aria-current={peer.id === selected ? 'page' : undefined}>
                  <Avatar person={person} />
                  <span class="dm-preview">
                    <strong>{person.displayName}</strong>
                    <span>
                      {latest.sender === self && tx('我：', 'You: ')}
                      {latest.text}
                    </span>
                  </span>
                  <span class="dm-meta">
                    <MessageTime at={latest.createdAt} />
                    <Badge count={unread} />
                  </span>
                </a>
              );
            })}
          </nav>
        </aside>
      )}
      {selected ? (
        <Conversation key={selected} self={self} peerId={selected} refreshInbox={inbox.refresh} />
      ) : (
        <div class="dm-empty">
          <Icon name="messages-square" />
          {empty ? (
            <>
              <h1>{tx('还没有私信', 'No messages yet')}</h1>
              <p>
                {tx(
                  '在成员主页点击「发私信」，就能开始对话。',
                  'Open a member’s profile and choose Message to start a conversation.',
                )}
              </p>
              {find}
            </>
          ) : (
            <p>{tx('选择一个对话查看消息', 'Select a conversation to read your messages')}</p>
          )}
        </div>
      )}
    </section>
  );
}

type ConversationProps = { self: string; peerId: string; refreshInbox: () => void };
function Conversation({ self, peerId, refreshInbox }: ConversationProps) {
  const route = endpoint + '/' + enc(peerId);
  const { data, error, loading, refresh } = useResource<Item<MessageThread>>(route, 6000);
  const thread = data?.item;
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [olderBusy, setOlderBusy] = useState(false);
  const [olderError, setOlderError] = useState('');
  const [atEnd, setAtEnd] = useState(true);
  const stream = useRef<HTMLDivElement>(null);
  const restoreOffset = useRef<number>();
  const latest = messages.at(-1)?.sequence;
  const first = messages[0]?.sequence;
  useLayoutEffect(() => {
    if (!thread) return;
    setMessages(previous => {
      const last = previous.at(-1)?.sequence ?? 0;
      if ((thread.messages[0]?.sequence ?? 0) > last + 1) return thread.messages;
      const added = thread.messages.filter(message => message.sequence > last);
      return added.length ? previous.concat(added) : previous;
    });
  }, [thread]);
  useLayoutEffect(() => {
    const el = stream.current;
    if (!el) return;
    if (restoreOffset.current !== undefined) {
      el.scrollTop = el.scrollHeight - restoreOffset.current;
      restoreOffset.current = undefined;
    } else if (atEnd) el.scrollTop = el.scrollHeight;
  }, [first, latest, atEnd]);
  useEffect(() => {
    if (!atEnd || !thread?.unread || !latest || latest !== thread.messages.at(-1)?.sequence) return;
    const controller = new AbortController();
    const read = async () => {
      if (document.hidden) return;
      try {
        await api(route + '/read', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({ requestId: crypto.randomUUID(), through: latest }),
        });
        refreshInbox();
      } catch {
        // The next conversation poll retries while these messages are still visible.
      }
    };
    void read();
    document.addEventListener('visibilitychange', read);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', read);
    };
  }, [atEnd, thread, latest, refreshInbox, route]);
  async function loadEarlier() {
    if (!first || first <= 1 || olderBusy) return;
    setOlderBusy(true);
    setOlderError('');
    try {
      const result = await api<Item<MessageThread>>(route + '?before=' + first);
      const el = stream.current;
      if (!el) return;
      restoreOffset.current = el.scrollHeight - el.scrollTop;
      setMessages(previous => result.item.messages.concat(previous));
    } catch (cause) {
      setOlderError(errorText(cause));
    } finally {
      setOlderBusy(false);
    }
  }
  const peer = thread && identity(thread.peer);
  return (
    <section class="dm-conversation">
      <header>
        <a class="dm-back" href={messagesHref()} aria-label={tx('返回私信', 'Back to messages')}>
          <Icon name="arrow-left" />
        </a>
        {peer && (
          <>
            <Avatar person={peer} />
            {thread?.peer.displayName ? (
              <a href={personHref(peerId)}>{peer.displayName}</a>
            ) : (
              <strong>{peer.displayName}</strong>
            )}
          </>
        )}
      </header>
      {loading && <p role="status">{tx('正在加载…', 'Loading…')}</p>}
      <ErrorBox message={error} />
      {thread && (
        <>
          <div
            class="dm-stream"
            ref={stream}
            onScroll={event => {
              const el = event.currentTarget;
              setAtEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 36);
            }}
          >
            {first && first > 1 && (
              <button class="text-button" type="button" onClick={loadEarlier} disabled={olderBusy}>
                {olderBusy ? tx('正在加载…', 'Loading…') : tx('加载更早的消息', 'Load earlier messages')}
              </button>
            )}
            <ErrorBox message={olderError} />
            {!messages.length && (
              <div class="dm-empty">
                <Icon name="mail" />
                <p>{tx('发送第一条私信，开始对话。', 'Send a message to start the conversation.')}</p>
              </div>
            )}
            <div role="log" aria-label={tx('私信记录', 'Messages')}>
              {messages.map(message => (
                <div key={message.sequence} class={message.sender === self ? 'dm-bubble dm-mine' : 'dm-bubble'}>
                  <p dir="auto">{message.text}</p>
                  <MessageTime at={message.createdAt} />
                </div>
              ))}
            </div>
          </div>
          <Composer
            route={route}
            onSent={() => {
              setAtEnd(true);
              refresh();
              refreshInbox();
            }}
          />
        </>
      )}
    </section>
  );
}

function Composer({ route, onSent }: { route: string; onSent: () => void }) {
  const [draft, setDraft] = useState('');
  const action = useMutation();
  const field = useRef<HTMLTextAreaElement>(null);
  const submit = () => {
    if (!draft.trim() || action.busy) return;
    void action.run('POST', route, { text: draft.trim() }, () => {
      setDraft('');
      field.current?.focus({ preventScroll: true });
      onSent();
    });
  };
  return (
    <form
      class="dm-compose"
      onSubmit={event => {
        event.preventDefault();
        submit();
      }}
    >
      <ErrorBox message={action.error} />
      <textarea
        ref={field}
        rows={3}
        maxLength={4000}
        readOnly={action.busy}
        value={draft}
        aria-label={tx('私信内容', 'Message')}
        placeholder={tx('写一条私信…', 'Write a message…')}
        onInput={event => setDraft(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div>
        <small>
          {draft.length > 3500 ? draft.length + ' / 4000' : tx('Shift + Enter 换行', 'Shift + Enter for a new line')}
        </small>
        <button type="submit" class="button" disabled={!draft.trim() || action.busy}>
          <Icon name="send" />
          {action.busy ? tx('发送中…', 'Sending…') : tx('发送', 'Send')}
        </button>
      </div>
    </form>
  );
}

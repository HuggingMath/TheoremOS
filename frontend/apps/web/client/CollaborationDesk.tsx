import { useEffect, useRef, useState } from 'preact/hooks';
import type { CollaborationItem } from '../communityTypes';
import { loginHref } from '../shared';
import { localizeMessage } from '../i18n';
import {
  category,
  deskHash,
  deskLink,
  deskImpact,
  filters,
  lanes,
  matches,
  nextCollaboration,
  type DeskData,
  type DeskFilter,
} from './collaborationFeed';
import { Icon } from './ui/Icon';

type Props = {
  filter: DeskFilter | 'home';
  signed: boolean;
  language: 'zh' | 'en';
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
};
const actionIcon = {
  claim: 'git-branch',
  replyRoute: 'message-square-text',
  verifyRoute: 'check-check',
  checkCitation: 'git-compare',
  reviseCitation: 'square-pen',
  assignCorrection: 'git-branch',
  draftCorrection: 'square-pen',
  applyCorrection: 'git-compare',
  prove: 'file-pen',
  changes: 'square-pen',
  confirmed: 'circle-check',
  sources: 'git-branch',
  sign: 'file-pen',
  publish: 'check-check',
  published: 'book-open',
  progress: 'message-square-text',
  review: 'shield-check',
  recheck: 'refresh-cw',
  answer: 'message-square-text',
  verify: 'check-check',
  independent: 'shield-check',
  revision: 'git-compare',
} as const;

export function CollaborationDesk({ signed, language, call, filter }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [data, setData] = useState<DeskData>();
  const items = data?.items;
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [group, setGroup] = useState('');
  const [limit, setLimit] = useState(20);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const serial = useRef(0);
  const markRead = async (ids: string[]) => {
    if (!ids.length || !signed) return;
    const request = ++serial.current;
    setSaving(true);
    setSaveError('');
    try {
      const result = await call<DeskData>('/api/community/groups/desk', { ids });
      if (request === serial.current) setData(result);
    } catch (failure) {
      if (request === serial.current) setSaveError(localizeMessage((failure as Error).message));
    } finally {
      if (request === serial.current) setSaving(false);
    }
  };
  useEffect(() => {
    if (!signed) return;
    let disposed = false;
    let fetching = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      if (document.hidden || fetching) return;
      fetching = true;
      const request = serial.current;
      setLoading(true);
      try {
        const result = await call<DeskData>('/api/community/groups/desk');
        if (disposed || request !== serial.current) return;
        setData(result);
        setGroup(previous => (result.items.some(item => item.groupId === previous) ? previous : ''));
        setError('');
      } catch (failure) {
        if (disposed || request !== serial.current) return;
        setError(localizeMessage((failure as Error).message));
        setData(undefined);
      } finally {
        fetching = false;
        if (!disposed) {
          setLoading(false);
          if (!document.hidden) timer = setTimeout(load, 60000);
        }
      }
    };
    const resume = () => {
      clearTimeout(timer);
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', resume);
    void load();
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', resume);
      clearTimeout(timer);
    };
  }, [signed, call, refresh]);
  const labels = {
    all: tx('全部', 'All'),
    unread: tx('未读', 'Unread'),
    review: tx('复核', 'Review'),
    answer: tx('跟进', 'Tasks'),
    claim: tx('可认领', 'Open'),
    revision: tx('动态', 'News'),
  };
  const actions = {
    claim: tx('认领引理', 'Claim lemma'),
    replyRoute: tx('回应质疑', 'Reply to challenge'),
    verifyRoute: tx('核对释疑', 'Check reply'),
    checkCitation: tx('核对修订引用', 'Check revised citation'),
    reviseCitation: tx('处理引用异议', 'Address citation objection'),
    assignCorrection: tx('指派修订', 'Assign revision'),
    draftCorrection: tx('修订段落', 'Revise passage'),
    applyCorrection: tx('核对改稿', 'Check revision'),
    prove: tx('撰写证明', 'Write proof'),
    changes: tx('修订证明', 'Revise proof'),
    confirmed: tx('复核通过', 'Reviewed'),
    sources: tx('核对引理引用', 'Check sources'),
    sign: tx('核对并署名', 'Review & sign'),
    publish: tx('确认发布', 'Review release'),
    published: tx('已联合发布', 'Published'),
    progress: tx('查看讨论', 'Read note'),
    review: tx('复核证明', 'Review proof'),
    recheck: tx('重审引理', 'Recheck lemma'),
    answer: tx('回应评议', 'Respond'),
    verify: tx('核对回应', 'Check response'),
    independent: tx('独立复核批注', 'Independent review'),
    revision: tx('查看修订', 'Read revision'),
  };
  const groups = new Map(items?.map(item => [item.groupId, item.groupName]));
  const scoped = items?.filter(item => !group || group === item.groupId) ?? [];
  const count = (key: DeskFilter) => scoped.filter(item => matches(item, key)).length;
  const open = (event: MouseEvent, item: CollaborationItem) => {
    if (!item.read && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) void markRead([item.id]);
  };
  const subject = (item: CollaborationItem) => {
    if (item.target === 'manuscript') return tx('联合手稿', 'Joint manuscript') + ' · v' + item.version;
    if (item.target === 'progress') return tx('研究讨论', 'Research note') + ' #' + item.number;
    const title =
      item.section === 0
        ? tx('摘要', 'Abstract')
        : item.section === -1
          ? tx('结论与未决问题', 'Conclusions and open questions')
          : 'L' + item.section + ' · ' + item.lemmaTitle;
    if (item.target === 'annotation') return title + tx(' · 批注 #', ' · Annotation #') + item.number;
    if (item.target === 'thread') return title + tx(' · 评议 #', ' · Discussion #') + item.number;
    if (item.route) {
      const source = item.sourcePassage;
      const passage = source
        ? tx(' · 原路线 R', ' · Original R') + source.route + ' §' + source.step
        : item.step
          ? ' §' + item.step
          : '';
      const round = item.challengeRound
        ? tx(' · 第 ' + item.challengeRound + ' 轮', ' · Round ' + item.challengeRound)
        : '';
      return title + ' · R' + item.route + passage + ' / #' + item.challenge + round;
    }
    if (item.step) return title + ' · §' + item.step;
    return title;
  };
  const author = (item: CollaborationItem) => (
    <>
      <bdi>{item.author}</bdi>
      {item.version > 0 && item.target !== 'manuscript' && item.target !== 'progress' && ' · v' + item.version}
    </>
  );
  if (filter === 'home') {
    const focus = nextCollaboration(scoped);
    const unread = count('unread');
    const target =
      focus?.target === 'progress' || focus?.target === 'manuscript' ? focus.questionTitle : focus?.groupName;
    return (
      <>
        <nav class="brief-desk" aria-label={tx('个人研究协作', 'Personal research activity')}>
          <div>
            <a class="brief-title" href={deskHash('all')}>
              {tx('研究工作台', 'My desk')} <Icon name="arrow-up-right" />
            </a>
            {unread > 0 && (
              <a class="brief-unread" href={deskHash('unread')}>
                {unread} {tx('未读', 'unread')}
              </a>
            )}
          </div>
          {focus ? (
            <div class="brief-lanes">
              {(['review', 'answer'] as const).map(key => (
                <a key={key} href={deskHash(key)}>
                  {labels[key]} <b>{count(key)}</b>
                </a>
              ))}
            </div>
          ) : (
            <span role="status">
              {error
                ? tx('暂时无法更新', 'Updates unavailable')
                : items
                  ? tx('暂无待办或未读动态', 'All caught up')
                  : tx('正在读取…', 'Loading…')}
            </span>
          )}
        </nav>
        {focus && (
          <a
            class="brief-focus"
            href={deskLink(focus)}
            data-tone={category(focus)}
            onClick={event => open(event, focus)}
          >
            <span class="brief-icon">
              <Icon name={actionIcon[focus.kind]} />
            </span>
            <div>
              <strong>
                <span>{actions[focus.kind]}</span>
                <bdi>{subject(focus)}</bdi>
              </strong>
              <small>
                {author(focus)} · {target}
              </small>
            </div>
            <Icon name="arrow-right" />
          </a>
        )}
      </>
    );
  }
  const shown = scoped.filter(item => matches(item, filter));
  const visible = shown.slice(0, limit);
  const active = visible.find(item => item.id === selected) ?? nextCollaboration(visible) ?? visible[0];
  const impact = active && deskImpact(data?.boards, active);
  const unread = visible
    .filter(item => !item.read)
    .map(item => item.id)
    .slice(0, 100);
  const waiting = count('review') + count('answer');
  const stamp = new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <section class="collab-desk" aria-label={tx('个人协作中心', 'Collaboration desk')}>
      <div class="collab-bar">
        <a href="#research">
          <Icon name="arrow-left" />
          {tx('研究社区', 'Research community')}
        </a>
        {signed && (
          <div class="collab-tools">
            {!!items?.length && (
              <button
                class="community-link collab-seen"
                type="button"
                disabled={!unread.length || saving || loading}
                onClick={() => void markRead(unread)}
              >
                <Icon name="check-check" />
                {saving
                  ? tx('保存中…', 'Saving…')
                  : unread.length
                    ? tx('标为已读', 'Mark read') + ' · ' + unread.length
                    : tx('已读', 'All read')}
              </button>
            )}
            <button
              class="community-link"
              type="button"
              disabled={loading || saving}
              onClick={() => setRefresh(value => value + 1)}
            >
              <Icon name="refresh-cw" />
              {tx('刷新', 'Refresh')}
            </button>
          </div>
        )}
      </div>
      <header>
        <div>
          <h2>{tx('个人研究工作台', 'Research desk')}</h2>
          {items && (
            <p aria-live="polite">
              {group
                ? groups.get(group)
                : tx(groups.size + ' 个研究组', groups.size + (groups.size === 1 ? ' group' : ' groups'))}
              <span> · </span>
              {waiting} {tx('项待处理', 'awaiting action')} · {count('unread')} {tx('未读', 'unread')}
            </p>
          )}
        </div>
        {!!items?.length && (
          <div class="collab-overview">
            <div class="collab-track" aria-hidden="true">
              {lanes.map(key => count(key) > 0 && <span key={key} data-tone={key} style={{ flex: count(key) }} />)}
            </div>
            <div>
              {lanes.map(key => (
                <span data-tone={key} key={key}>
                  {labels[key]} <b>{count(key)}</b>
                </span>
              ))}
            </div>
          </div>
        )}
      </header>
      {saveError && (
        <p class="community-notice" role="alert">
          {saveError}
        </p>
      )}
      {!signed ? (
        <p class="collab-empty">
          <a href={loginHref('/community.html?lang=' + language + deskHash(filter))}>
            {tx('登录查看我的协作', 'Sign in to see your collaborations')}
          </a>
        </p>
      ) : error ? (
        <p class="community-notice" role="alert">
          {error}
        </p>
      ) : !items ? (
        <p class="collab-empty" role="status">
          {tx('正在读取研究组…', 'Loading research groups…')}
        </p>
      ) : !items.length ? (
        <div class="collab-empty">
          <Icon name="circle-check" />
          <strong>{tx('暂无待处理事项或相关修订', 'No pending actions or related revisions')}</strong>
          <p>
            {tx(
              '加入研究组后，可复核的引理、发给你的评议和你参与的修订都会出现在这里。',
              'Your groups’ proofs for review, discussion requests and related revisions will appear here.',
            )}
          </p>
        </div>
      ) : (
        <>
          <div class="collab-filter">
            <div role="group" aria-label={tx('筛选协作事项', 'Filter collaborations')}>
              {filters.map(key => (
                <button
                  key={key}
                  type="button"
                  data-filter={key}
                  aria-pressed={filter === key}
                  onClick={() => {
                    location.hash = deskHash(key);
                    setLimit(20);
                  }}
                >
                  {labels[key]} <span>{count(key)}</span>
                </button>
              ))}
            </div>
            {groups.size > 1 && (
              <select
                value={group}
                aria-label={tx('选择研究组', 'Choose a research group')}
                onChange={event => {
                  setGroup(event.currentTarget.value);
                  setLimit(20);
                }}
              >
                <option value="">{tx('全部研究组', 'All research groups')}</option>
                {[...groups].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {active && (
            <section class="desk-focus" data-tone={category(active)} aria-label={tx('当前事项', 'Selected item')}>
              <div class="desk-lead">
                <div class="desk-kicker">
                  <Icon name={actionIcon[active.kind]} />
                  {actions[active.kind]}
                  <span>{author(active)}</span>
                </div>
                <h3>{subject(active)}</h3>
                <p>{active.questionTitle}</p>
                <div class="desk-context">
                  <bdi>{active.groupName}</bdi>
                </div>
                <a class="button primary" href={deskLink(active)} onClick={event => open(event, active)}>
                  {actions[active.kind]} <Icon name="arrow-right" />
                </a>
              </div>
              {impact ? (
                <div class="desk-impact">
                  <div class="desk-caption">
                    {tx('引理依赖', 'Dependencies')}
                    <span>
                      {tx('影响下游 ', 'Downstream ')}
                      {impact.downstream.length}
                    </span>
                  </div>
                  {impact.direct.length || impact.parents.length ? (
                    <div class="desk-branches" data-incoming={!impact.direct.length || undefined}>
                      <a class="desk-origin" href={impact.base + impact.origin.number}>
                        <small>L{impact.origin.number}</small>
                        <bdi>{impact.origin.title}</bdi>
                      </a>
                      <div class="desk-twigs">
                        {(impact.direct.length ? impact.direct : impact.parents).slice(0, 3).map(lemma => (
                          <a key={lemma.number} href={impact.base + lemma.number} title={lemma.title}>
                            <small>L{lemma.number}</small>
                            <bdi>{lemma.title}</bdi>
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p>
                      {tx(
                        '这条引理暂时没有相连的前提或结论。',
                        'This lemma has no dependencies or downstream links yet.',
                      )}
                    </p>
                  )}
                  <a class="desk-jump" href={impact.base + impact.origin.number}>
                    {tx('查看完整图谱', 'Open full map')} <Icon name="arrow-up-right" />
                  </a>
                </div>
              ) : null}
            </section>
          )}
          {!shown.length ? (
            <p role="status" class="collab-empty">
              {tx('当前筛选下暂无事项。', 'No items match these filters.')}
            </p>
          ) : (
            <ol>
              {visible.map(item => {
                return (
                  <li key={item.id} data-unread={!item.read} data-active={item.id === active?.id}>
                    <button
                      type="button"
                      class="desk-inspect"
                      aria-pressed={item.id === active?.id}
                      aria-label={tx('预览', 'Preview') + ' · ' + actions[item.kind] + ' · ' + subject(item)}
                      onClick={() => {
                        setSelected(item.id);
                        document.querySelector('.desk-focus')?.scrollIntoView({ block: 'nearest' });
                      }}
                    >
                      <Icon name="git-branch" />
                    </button>
                    <a
                      href={deskLink(item)}
                      data-kind={item.kind}
                      data-tone={category(item)}
                      onClick={event => open(event, item)}
                    >
                      <span class="collab-action">
                        {!item.read && <span class="collab-dot" role="img" aria-label={labels.unread} />}
                        <Icon name={actionIcon[item.kind]} />
                        {actions[item.kind]}
                      </span>
                      <div class="collab-work">
                        <strong>{subject(item)}</strong>
                        <span>{item.questionTitle}</span>
                        <small>{item.groupName}</small>
                      </div>
                      <div class="collab-person">
                        <span>{author(item)}</span>
                        <time dateTime={item.updatedAt}>{stamp.format(new Date(item.updatedAt))}</time>
                      </div>
                      <Icon name="arrow-up-right" />
                    </a>
                  </li>
                );
              })}
            </ol>
          )}
          {shown.length > limit && (
            <button type="button" class="community-link" onClick={() => setLimit(value => value + 20)}>
              {tx('显示更多', 'Show more')}
            </button>
          )}
        </>
      )}
    </section>
  );
}

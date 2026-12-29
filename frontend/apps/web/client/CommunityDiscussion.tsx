import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type {
  ContributionCounts,
  PracticeLibrary,
  PracticeOverview,
  PracticePost,
  PracticeThread,
} from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { PracticeListRow } from './CommunityLists';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
type Problem = PracticeOverview['problems'][number];
type Common = { language: Language; signed: boolean; call: <Result>(path: string, body?: unknown) => Promise<Result> };
const endpoint = '/api/community/practice';
const translate = (language: Language) => (zh: string, en: string) => (language === 'zh' ? zh : en);
const message = (failure: unknown) => localizeMessage((failure as Error).message);
const postLink = (taskId: string, id: string) => `#problem-${taskId}-${id}`;

export function ContributionTotals({ language, counts }: { language: Language; counts: ContributionCounts }) {
  const tx = translate(language);
  return (
    <dl class="contribution-totals">
      <div>
        <dt>{tx('已发布题目', 'Published')}</dt>
        <dd>{counts.published}</dd>
      </div>
      <div>
        <dt>{tx('讨论与回复', 'Discussion posts')}</dt>
        <dd>{counts.discussions}</dd>
      </div>
      <div>
        <dt>{tx('题解', 'Solutions')}</dt>
        <dd>{counts.solutions}</dd>
      </div>
      <div>
        <dt>{tx('收到的赞', 'Likes received')}</dt>
        <dd>{counts.likes}</dd>
      </div>
    </dl>
  );
}

export function PersonalLibrary({ language, signed, problems, call }: Common & { problems: Problem[] }) {
  const tx = translate(language);
  const [library, setLibrary] = useState<PracticeLibrary>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!signed) return;
    let disposed = false;
    void call<PracticeLibrary>(`${endpoint}/library`)
      .then(result => {
        if (disposed) return;
        setLibrary(result);
        setError('');
      })
      .catch(failure => {
        if (!disposed) setError(message(failure));
      });
    return () => {
      disposed = true;
    };
  }, [signed, call, revision, problems]);
  const remove = async (problem: Problem) => {
    setBusy(true);
    try {
      await call(`${endpoint}/${problem.id}/discussion`, {
        digest: problem.digest,
        action: 'bookmark',
        enabled: false,
      });
      setRevision(value => value + 1);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  if (!signed)
    return (
      <p class="community-empty">
        <a class="button primary" href={loginHref(`/community.html?lang=${language}#practice-library`)}>
          {tx('登录查看收藏与贡献', 'Sign in to view your library')}
          <Icon name="arrow-right" />
        </a>
      </p>
    );
  const indexed = new Map(problems.map(problem => [problem.id, problem]));
  const saved = library?.bookmarks.map(id => indexed.get(id)).filter(problem => !!problem);
  return (
    <section class="practice-library">
      <h2>{tx('收藏与贡献', 'My library')}</h2>
      {error && (
        <p role="alert">
          {error}{' '}
          <button class="community-link" onClick={() => setRevision(value => value + 1)}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      )}
      {!library && !error && <p role="status">{tx('正在读取…', 'Loading…')}</p>}
      {library && (
        <>
          <ContributionTotals language={language} counts={library.counts} />
          {library.savedLists && (
            <>
              <div class="lesson-bar">
                <h3>
                  {tx('收藏的题单', 'Saved lists')} · {library.savedLists.length}
                </h3>
                <a href={library.savedLists.length ? '#practice-lists-saved' : '#practice-lists'}>
                  {library.savedLists.length ? tx('查看全部', 'View all') : tx('浏览题单', 'Browse lists')}
                  <Icon name="arrow-right" />
                </a>
              </div>
              {library.savedLists.slice(0, 3).map(entry => (
                <PracticeListRow key={entry.id} entry={entry} index={indexed} signed={signed} tx={tx} />
              ))}
            </>
          )}
          <div class="lesson-bar">
            <h3>
              {tx('我的收藏', 'Bookmarks')} · {saved?.length}
            </h3>
            <span>{tx('仅自己可见', 'Private')}</span>
          </div>
          {saved?.length ? (
            saved.map(problem => (
              <div class="saved-exercise" key={problem.id}>
                <a href={`#problem-${problem.id}`}>
                  {problem.id} · {problem.title[language]}
                </a>
                {problem.solved && <span class="lesson-success">{tx('已通过', 'Solved')}</span>}
                <button
                  class="community-link"
                  disabled={busy}
                  title={tx('取消收藏', 'Remove bookmark')}
                  aria-label={tx('取消收藏', 'Remove bookmark')}
                  onClick={() => void remove(problem)}
                >
                  <Icon name="bookmark-check" />
                </button>
              </div>
            ))
          ) : (
            <p class="community-empty">
              {tx('暂无收藏。', 'No bookmarks yet.')} <a href="#practice">{tx('去练习', 'Practice')}</a>
            </p>
          )}
          <div class="lesson-bar">
            <h3>{tx('我的发言', 'My posts')}</h3>
            <a href="#practice-mine">
              {tx('我的出题', 'My problems')}
              <Icon name="arrow-right" />
            </a>
          </div>
          {!library.posts.length && <p class="community-empty">{tx('暂无发言。', 'No posts yet.')}</p>}
          {library.posts.map(item => (
            <a class="library-post" key={item.id} href={postLink(item.taskId, item.id)}>
              <span>
                {item.parentId
                  ? tx('回复', 'Reply')
                  : item.kind === 'solution'
                    ? tx('题解', 'Solution')
                    : tx('讨论', 'Discussion')}{' '}
                · {item.taskId} · {indexed.get(item.taskId)?.title[language]}
              </span>
              <strong>{item.body}</strong>
              <span>
                <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(language)}</time> ·{' '}
                {tx(`${item.likes} 赞`, `${item.likes} likes`)}
              </span>
            </a>
          ))}
        </>
      )}
    </section>
  );
}

type DiscussionProps = Common & {
  problem: Problem;
  postId?: string;
  writeSolution?: boolean;
  admin?: boolean;
  handle?: string;
  refresh: () => void;
  children: ComponentChildren;
};
export function PracticeDiscussion({
  language,
  problem,
  postId,
  writeSolution,
  admin,
  handle,
  refresh,
  signed,
  call,
  children,
}: DiscussionProps) {
  const tx = translate(language);
  const url = `${endpoint}/${problem.id}/discussion`;
  const [thread, setThread] = useState<PracticeThread>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [kind, setKind] = useState<PracticePost['kind']>('discussion');
  const [reply, setReply] = useState<PracticePost>();
  const [confirm, setConfirm] = useState<string>();
  const [revision, setRevision] = useState(0);
  const request = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const focused = useRef<string>();
  const login = loginHref(`/community.html?lang=${language}#problem-${problem.id}`);
  const reload = () => setRevision(value => value + 1);
  useEffect(() => {
    if (busy) return;
    const current = ++request.current;
    void call<PracticeThread>(url)
      .then(result => {
        if (current === request.current) {
          setThread(result);
          setError('');
        }
      })
      .catch(failure => {
        if (current === request.current) setError(message(failure));
      });
    return () => {
      request.current++;
    };
  }, [url, revision, problem.solved, call]);
  useEffect(() => {
    if (writeSolution) {
      if (!thread || focused.current === 'solution') return;
      focused.current = 'solution';
      if (thread.canExplain && signed && !draft && !reply) {
        setKind('solution');
        composer.current?.focus();
      } else {
        heading.current?.focus();
      }
      return;
    }
    if (!postId) {
      focused.current = undefined;
      return;
    }
    if (!thread || focused.current === postId) return;
    const post = document.getElementById(postId);
    const details = post?.closest('details');
    if (details) details.open = true;
    (post ?? heading.current)?.focus();
    focused.current = postId;
  }, [postId, writeSolution, thread, signed, draft, reply]);
  const act = async (fields: Record<string, unknown>, form?: HTMLFormElement) => {
    if (busy) return;
    request.current++;
    setBusy(true);
    setError('');
    try {
      if (form && !handle) {
        await call('/api/community/profile', { handle: new FormData(form).get('handle') });
        refresh();
      }
      const result = await call<PracticeThread>(url, { digest: problem.digest, ...fields });
      setThread(result);
      setConfirm(undefined);
      if (form) {
        setDraft('');
        setReply(undefined);
        setKind('discussion');
      }
      if (fields.action === 'delete' && fields.id === reply?.id) setReply(undefined);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  const categoryRank = thread?.weeklyCategoryRank;
  const placement = thread?.weeklyRank ?? categoryRank;
  const boardLabel =
    categoryRank?.category === 'solutions'
      ? tx('题解榜', 'Solutions')
      : categoryRank
        ? tx('讨论榜', 'Discussions')
        : tx('参与榜', 'Participation');
  const posts = thread?.posts ?? [];
  const roots = posts.filter(post => !post.parentId).reverse();
  const replies = new Map<string, PracticePost[]>();
  for (const post of posts)
    if (post.parentId) {
      const group = replies.get(post.parentId) ?? [];
      group.push(post);
      replies.set(post.parentId, group);
    }
  const renderPost = (post: PracticePost) => (
    <article class="discussion-post" id={post.id} key={post.id} tabIndex={-1}>
      {!post.body ? (
        <p class="lesson-meta">{tx('原帖已删除', 'Post deleted')}</p>
      ) : (
        <>
          <header>
            <strong>{post.author}</strong>
            <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString(language)}</time>
            {!!post.reports && <span>{tx(`举报 ${post.reports}`, `Reports: ${post.reports}`)}</span>}
            <a
              href={postLink(problem.id, post.id)}
              title={tx('帖子链接', 'Permalink')}
              aria-label={tx('帖子链接', 'Permalink')}
            >
              <Icon name="share-2" />
            </a>
          </header>
          <div class="post-body" dir="auto">
            {post.body}
          </div>
          <footer>
            {signed && !post.mine ? (
              <button
                class="community-link"
                aria-pressed={post.liked}
                disabled={busy}
                onClick={() => void act({ action: 'like', id: post.id, enabled: !post.liked })}
              >
                <Icon name="thumbs-up" />
                {post.liked ? tx('已赞', 'Liked') : tx('点赞', 'Like')} {post.likes}
              </button>
            ) : (
              <span>
                <Icon name="thumbs-up" />
                {post.likes}
              </span>
            )}
            {signed && !post.parentId && (
              <button
                class="community-link"
                disabled={busy}
                onClick={() => {
                  setReply(post);
                  composer.current?.focus();
                }}
              >
                <Icon name="corner-down-left" />
                {tx('回复', 'Reply')}
              </button>
            )}
            {signed && !post.mine && (
              <button
                disabled={busy || post.reported}
                class="community-link"
                onClick={() => void act({ action: 'report', id: post.id })}
              >
                <Icon name="triangle-alert" />
                {post.reported ? tx('已举报', 'Reported') : tx('举报帖子', 'Report post')}
              </button>
            )}
            {(post.mine || admin) &&
              (confirm === post.id ? (
                <>
                  <button
                    disabled={busy}
                    class="community-link"
                    onClick={() => void act({ action: 'delete', id: post.id })}
                  >
                    {tx('确认删除', 'Confirm delete')}
                  </button>
                  <button class="community-link" onClick={() => setConfirm(undefined)}>
                    {tx('取消', 'Cancel')}
                  </button>
                </>
              ) : (
                <button class="community-link" onClick={() => setConfirm(post.id)}>
                  <Icon name="trash-2" />
                  {tx('删除', 'Delete')}
                </button>
              ))}
          </footer>
        </>
      )}
    </article>
  );
  return (
    <>
      <div class="discussion-tools">
        <button class="community-link" onClick={() => heading.current?.focus()}>
          <Icon name="message-square" />
          {tx('讨论与题解', 'Discussion')} {posts.filter(post => post.body).length}
        </button>
        {signed ? (
          <button
            class="community-link"
            aria-pressed={!!thread?.bookmarked}
            disabled={busy || !thread}
            onClick={() => void act({ action: 'bookmark', enabled: !thread?.bookmarked })}
          >
            <Icon name={thread?.bookmarked ? 'bookmark-check' : 'bookmark'} />
            {thread?.bookmarked ? tx('已收藏', 'Bookmarked') : tx('收藏', 'Bookmark')}
          </button>
        ) : (
          <a href={login}>
            <Icon name="bookmark" />
            {tx('登录收藏', 'Sign in to bookmark')}
          </a>
        )}
        {thread?.bookmarked && (
          <a href="#practice-library">
            {tx('我的收藏', 'My library')}
            <Icon name="arrow-right" />
          </a>
        )}
      </div>
      {children}
      <section class="discussion">
        <div class="lesson-bar">
          <h2 ref={heading} tabIndex={-1}>
            {tx('讨论与题解', 'Discussion and solutions')}
          </h2>
          <button
            class="community-link"
            disabled={busy}
            onClick={reload}
            title={tx('刷新讨论', 'Refresh discussion')}
            aria-label={tx('刷新讨论', 'Refresh discussion')}
          >
            <Icon name="refresh-cw" />
          </button>
        </div>
        {error && (
          <p role="alert" class="community-notice">
            {error}{' '}
            <button class="community-link" onClick={reload}>
              {tx('重试', 'Retry')}
            </button>
          </p>
        )}
        {!thread && !error && <p role="status">{tx('正在读取讨论…', 'Loading discussion…')}</p>}
        {thread && postId && !posts.some(item => item.id === postId) && (
          <p role="status">{tx('帖子不存在或已删除。', 'Post not found or deleted.')}</p>
        )}
        {thread &&
          (signed ? (
            <form
              onSubmit={event => {
                event.preventDefault();
                void act(
                  { action: 'post', kind: reply?.kind ?? kind, parentId: reply?.id, body: draft },
                  event.currentTarget,
                );
              }}
            >
              <div class="post-modes">
                {reply ? (
                  <>
                    <span>
                      {tx('回复', 'Reply to')} @{reply.author}
                    </span>
                    <button type="button" class="community-link" onClick={() => setReply(undefined)}>
                      {tx('取消回复', 'Cancel reply')}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" aria-pressed={kind === 'discussion'} onClick={() => setKind('discussion')}>
                      <Icon name="message-square" />
                      {tx('讨论', 'Discuss')}
                    </button>
                    <button
                      type="button"
                      disabled={!thread.canExplain}
                      title={
                        !thread.canExplain
                          ? tx('通过本题后可写题解', 'Solve this problem to post a solution')
                          : undefined
                      }
                      aria-pressed={kind === 'solution'}
                      onClick={() => setKind('solution')}
                    >
                      <Icon name="book-open" />
                      {tx('写题解', 'Write solution')}
                    </button>
                  </>
                )}
              </div>
              {!handle && (
                <label>
                  {tx('公开名称', 'Public handle')} <input required name="handle" minLength={2} maxLength={24} />
                </label>
              )}
              <textarea
                ref={composer}
                aria-label={tx('公开内容', 'Public post')}
                rows={kind === 'solution' ? 6 : 3}
                maxLength={6000}
                required
                disabled={busy}
                value={draft}
                onInput={event => setDraft(event.currentTarget.value)}
                placeholder={
                  reply
                    ? tx('写回复…', 'Write a reply…')
                    : kind === 'solution'
                      ? tx('解题思路与关键步骤…', 'Approach and proof steps…')
                      : tx('关于这道题的问题或想法…', 'Questions or ideas about this problem…')
                }
              />
              <div class="lesson-bar">
                <span>{draft.length} / 6000</span>
                <button class="button primary" disabled={busy || !draft.trim()}>
                  <Icon name="send" />
                  {reply
                    ? tx('发布回复', 'Post reply')
                    : kind === 'solution'
                      ? tx('公开发布题解', 'Publish solution')
                      : tx('发布讨论', 'Post discussion')}
                </button>
              </div>
            </form>
          ) : (
            <p>
              <a href={login}>{tx('登录参与讨论', 'Sign in to discuss')}</a>
            </p>
          ))}
        {thread?.weeklyCredit && (
          <div class="contribution-receipt" role="status">
            <Icon name={placement ? 'trophy' : 'circle-check'} />
            <div>
              <strong>
                {categoryRank
                  ? tx(`${boardLabel} +1 题`, `${boardLabel} · +1 problem`)
                  : thread.weeklyCredit === 'new'
                    ? tx('近 7 天贡献 +1 题', '+1 problem in the last 7 days')
                    : tx('本题已计入近 7 天贡献', 'Already counted in the last 7 days')}
              </strong>
              {placement && (
                <div class="contribution-placement">
                  {placement.previous === undefined ? tx('新上榜', 'New to the board') : boardLabel}
                  <b>#{placement.rank}</b>
                  {placement.previous && placement.previous > placement.rank && (
                    <strong>
                      <Icon name="arrow-up" />{' '}
                      {tx(
                        `上升 ${placement.previous - placement.rank} 名`,
                        `Up ${placement.previous - placement.rank}`,
                      )}
                    </strong>
                  )}
                  <span>
                    {categoryRank
                      ? tx(
                          `近 7 天共 ${placement.problems} 题`,
                          `${placement.problems} ${placement.problems === 1 ? 'problem' : 'problems'} in 7 days`,
                        )
                      : tx(
                          `已参与 ${placement.problems} 题`,
                          `${placement.problems} ${placement.problems === 1 ? 'problem' : 'problems'}`,
                        )}
                  </span>
                </div>
              )}
            </div>
            <a href={categoryRank ? `#practice-contributors-${categoryRank.category}` : '#practice-contributors'}>
              {tx('查看我的排名', 'View my rank')} <Icon name="arrow-right" />
            </a>
          </div>
        )}
        {thread && !roots.length && (
          <p class="community-empty">{tx('暂无讨论或题解。', 'No discussions or solutions yet.')}</p>
        )}
        {roots.map(root => {
          const responses = replies.get(root.id) ?? [];
          const content = (
            <>
              {renderPost(root)}
              {responses.length > 0 && <div class="post-replies">{responses.map(renderPost)}</div>}
            </>
          );
          return root.kind === 'solution' ? (
            <details key={root.id} class="solution-post">
              <summary>
                {tx('展开题解', 'Solution')} · {root.author || tx('原帖已删除', 'Post deleted')} ·{' '}
                {tx(`${responses.length} 条回复`, `${responses.length} replies`)}
              </summary>
              {content}
            </details>
          ) : (
            <div key={root.id} class="discussion-root">
              {content}
            </div>
          );
        })}
      </section>
    </>
  );
}

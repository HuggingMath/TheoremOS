import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { PracticeList, PracticeOverview } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';

type Problem = PracticeOverview['problems'][number];
type Translate = (zh: string, en: string) => string;
type Props = {
  language: 'zh' | 'en';
  data: PracticeOverview;
  signed: boolean;
  view: string;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
  workspace: (
    problem: Problem,
    next: Problem | undefined,
    series: { back: string; label: string; link: (id: string) => string },
  ) => ComponentChildren;
};
const endpoint = '/api/community/practice/lists';
const catalog = '#practice-lists';
const link = (id: string) => `${catalog}-${id}`;
const message = (failure: unknown) => localizeMessage((failure as Error).message);
const progress = (tasks: Problem[]) => {
  const eligible = tasks.filter(problem => !problem.contribution?.mine);
  return { total: eligible.length, solved: eligible.filter(problem => problem.solved).length };
};
const resolveTasks = (entry: PracticeList, index: ReadonlyMap<string, Problem>) =>
  entry.items.flatMap(item => {
    const problem = index.get(item.id);
    return problem?.digest === item.digest ? [problem] : [];
  });

export function PracticeListRow({
  entry,
  index,
  signed,
  tx,
}: {
  entry: PracticeList;
  index: ReadonlyMap<string, Problem>;
  signed: boolean;
  tx: Translate;
}) {
  const tasks = resolveTasks(entry, index);
  const { solved, total } = progress(tasks);
  const levels = tasks.map(task => task.difficulty);
  const range = [...new Set([Math.min(...levels), Math.max(...levels)])].join('–');
  return (
    <a class="list-entry" href={link(entry.id)}>
      <div>
        <strong>{entry.title}</strong>
        <div class="lesson-meta">
          {entry.published ? entry.author : tx('仅自己可见', 'Private')} ·{' '}
          {tx(`${tasks.length} 题`, `${tasks.length} problems`)}
          {!!tasks.length && ` · ${range}`}
        </div>
      </div>
      {entry.bookmarked && (
        <span class="list-mark" aria-label={tx('已收藏', 'Bookmarked')}>
          <Icon name="bookmark-check" />
        </span>
      )}
      {signed && total > 0 && (
        <span class={solved === total ? 'lesson-success' : 'lesson-meta'}>
          {solved} / {total}
        </span>
      )}
      <Icon name="chevron-right" />
    </a>
  );
}

export function CommunityLists({ language, data, signed, view, call, workspace }: Props) {
  const tx: Translate = (zh, en) => (language === 'zh' ? zh : en);
  const [, target, action] = view.split('-');
  const mine = target === 'mine';
  const saved = target === 'saved' && data.listActions;
  const id = mine || target === 'saved' ? undefined : target;
  const creating = id === 'new';
  const editing = creating || action === 'edit';
  const needsLogin = (editing || mine || saved) && !signed;
  const [lists, setLists] = useState<PracticeList[]>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [query, setQuery] = useState('');
  const [share, setShare] = useState('');
  const signIn = loginHref(`/community.html?lang=${language}#practice-${view}`);
  const back = (
    <a class="training-jump" href={catalog}>
      <Icon name="arrow-left" />
      {tx('全部题单', 'All lists')}
    </a>
  );
  useEffect(() => {
    if (creating || needsLogin) return;
    let disposed = false;
    const load = async () => {
      try {
        const result = id
          ? [await call<PracticeList>(`${endpoint}/${id}`)]
          : (await call<{ lists: PracticeList[] }>(endpoint)).lists;
        if (!disposed) {
          setLists(result);
          setError('');
        }
      } catch (failure) {
        if (!disposed) setError(message(failure));
      }
    };
    void load();
    return () => {
      disposed = true;
    };
  }, [view, retry, call, needsLogin, editing ? undefined : data.problems]);
  const list = lists?.[0];
  useEffect(() => {
    if (action?.startsWith('P') && list) document.querySelector<HTMLElement>('.lesson-title')?.focus();
  }, [action, list?.id]);
  if (needsLogin)
    return (
      <p class="community-empty">
        <a class="button primary" href={signIn}>
          {editing ? tx('登录后编排题单', 'Sign in to create lists') : tx('登录查看题单', 'Sign in to see your lists')}
        </a>
      </p>
    );
  if (error)
    return (
      <section>
        {back}
        <p role="alert">
          {error}{' '}
          <button class="community-link" onClick={() => setRetry(retry + 1)}>
            {tx('重试', 'Retry')}
          </button>
        </p>
      </section>
    );
  if (!creating && !lists) return <p role="status">{tx('正在读取题单…', 'Loading lists…')}</p>;
  if (editing) {
    if (!creating && !list?.mine)
      return (
        <section>
          {back}
          <p role="alert">{tx('只有创建者可以编辑这份题单。', 'Only the creator can edit this list.')}</p>
        </section>
      );
    return <ListEditor tx={tx} language={language} data={data} list={list} call={call} />;
  }
  const index = new Map(data.problems.map(problem => [problem.id, problem]));
  if (!id || !list) {
    const search = query.trim().toLowerCase();
    const matches = (lists ?? []).filter(
      entry =>
        (mine ? entry.mine : saved ? entry.bookmarked : entry.published && entry.items.length) &&
        [entry.title, entry.description, entry.author, ...entry.items.map(item => item.id)].some(value =>
          value?.toLowerCase().includes(search),
        ),
    );
    return (
      <section class="practice-lists">
        <div class="lesson-intro">
          <h2>{tx('社区题单', 'Problem lists')}</h2>
          <a
            class="button primary"
            href={signed ? link('new') : loginHref(`/community.html?lang=${language}${link('new')}`)}
          >
            <Icon name="plus" />
            {tx('新建题单', 'New list')}
          </a>
        </div>
        <div class="lesson-bar list-filters">
          <div class="lesson-controls list-scopes">
            <button class="button" aria-pressed={!mine && !saved} onClick={() => (location.hash = catalog)}>
              {tx('公开题单', 'Public')}
            </button>
            {signed && (
              <button class="button" aria-pressed={mine} onClick={() => (location.hash = link('mine'))}>
                {tx('我的题单', 'My lists')}
              </button>
            )}
            {signed && data.listActions && (
              <button class="button" aria-pressed={saved} onClick={() => (location.hash = link('saved'))}>
                {tx('已收藏', 'Saved')}
              </button>
            )}
          </div>
          <label class="list-search">
            <Icon name="search" />
            <input
              type="search"
              aria-label={tx('搜索题单', 'Search lists')}
              placeholder={tx('标题、作者或题号', 'Title, author or ID')}
              value={query}
              onInput={event => setQuery(event.currentTarget.value)}
            />
          </label>
        </div>
        {matches.map(entry => (
          <PracticeListRow key={entry.id} entry={entry} index={index} signed={signed} tx={tx} />
        ))}
        {!matches.length && (
          <p class="community-empty">
            {search
              ? tx('没有匹配的题单。', 'No lists match your search.')
              : saved
                ? tx('暂无收藏的题单。', 'No saved lists yet.')
                : mine
                  ? tx('你还没有创建题单。', 'You have no lists yet.')
                  : tx('还没有公开题单。', 'No public lists yet.')}
          </p>
        )}
      </section>
    );
  }
  const tasks = resolveTasks(list, index);
  const { solved, total } = progress(tasks);
  const waiting = new Set(
    data.attempts.filter(item => item.status === 'checking' || item.status === 'queued').map(item => item.taskId),
  );
  const ready = (problem: Problem) => !problem.solved && !problem.contribution?.mine && !waiting.has(problem.id);
  const taskLink = (taskId: string) => `${link(id)}-${taskId}`;
  const counts = signed && total > 0 && (
    <span class={solved === total ? 'lesson-success' : 'lesson-meta'}>
      {tx(`已通过 ${solved} / ${total}`, `${solved} / ${total} solved`)}
    </span>
  );
  if (action) {
    const position = tasks.findIndex(problem => problem.id === action);
    const problem = tasks[position];
    const next = tasks.slice(position + 1).find(ready) ?? tasks.slice(0, position).find(ready);
    const series = { back: link(id), label: tx('返回题单', 'Back to list'), link: taskLink };
    return (
      <>
        <div class="lesson-bar">
          <a href={series.back}>
            <Icon name="arrow-left" />
            {series.label}
          </a>
          <span>{list.title}</span>
          {counts}
        </div>
        {problem ? (
          workspace(problem, next, series)
        ) : (
          <p role="alert">{tx('这道题已不在题单中。', 'This problem is no longer on the list.')}</p>
        )}
      </>
    );
  }
  const next = tasks.find(ready);
  const manage = async (operation: 'bookmark' | 'copy') => {
    if (busy) return;
    setBusy(true);
    setActionError('');
    const route = `${endpoint}/${id}/${operation}`;
    try {
      if (operation === 'copy') {
        const result = await call<{ id: string }>(route, { revision: list.revision });
        if (location.hash === link(id)) location.hash = link(result.id);
      } else {
        const result = await call<{ bookmarked: boolean }>(route, { enabled: !list.bookmarked });
        setLists([{ ...list, bookmarked: result.bookmarked ? true : undefined }]);
        setRetry(current => current + 1);
      }
    } catch (failure) {
      setActionError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    const url = new URL(`/community.html?lang=${language}${link(id)}`, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setShare('copied');
    } catch {
      setShare(url);
    }
  };
  return (
    <section class="practice-lists">
      <div class="lesson-bar">
        {back}
        <div class="lesson-controls list-tools">
          {list.mine && (
            <a class="button" href={`${link(id)}-edit`}>
              <Icon name="list-ordered" />
              {tx('编辑题单', 'Edit list')}
            </a>
          )}
          {signed && data.listActions && list.published && !!tasks.length && (
            <>
              <button
                class="button"
                disabled={busy}
                aria-pressed={!!list.bookmarked}
                title={list.bookmarked ? tx('取消收藏', 'Remove bookmark') : tx('收藏题单', 'Bookmark list')}
                onClick={() => manage('bookmark')}
              >
                <Icon name={list.bookmarked ? 'bookmark-check' : 'bookmark'} />
                {list.bookmarked ? tx('已收藏', 'Bookmarked') : tx('收藏题单', 'Bookmark list')}
              </button>
              <button class="button" disabled={busy} onClick={() => manage('copy')}>
                <Icon name="copy-plus" />
                {tx('创建私有副本', 'Make private copy')}
              </button>
            </>
          )}
          {list.published && !!tasks.length && (
            <button class="button" onClick={copy}>
              <Icon name={share === 'copied' ? 'check' : 'copy'} />
              {share === 'copied' ? tx('已复制', 'Copied') : tx('复制链接', 'Copy link')}
            </button>
          )}
        </div>
      </div>
      {actionError && <p role="alert">{actionError}</p>}
      {share && share !== 'copied' && (
        <label class="list-search">
          {tx('分享链接', 'Share link')}
          <input readOnly value={share} onFocus={event => event.currentTarget.select()} />
        </label>
      )}
      <h2>{list.title}</h2>
      <div class="lesson-meta">
        {list.published ? list.author : tx('仅自己可见', 'Private')} ·{' '}
        {tx(`${tasks.length} 题`, `${tasks.length} problems`)} · {list.updatedAt.slice(0, 10)}
      </div>
      {list.description && <p class="lesson-description">{list.description}</p>}
      <div class="lesson-bar training-heading">
        {counts || <h3>{tx('题目', 'Problems')}</h3>}
        {next && (
          <a class="button primary" href={taskLink(next.id)}>
            {solved ? tx('继续练习', 'Continue') : tx('开始练习', 'Start practice')} · {next.id}
            <Icon name="arrow-right" />
          </a>
        )}
        {total > 0 && solved === total && (
          <strong class="lesson-success">
            <Icon name="circle-check" />
            {tx('题单已完成', 'List complete')}
          </strong>
        )}
      </div>
      {tasks.map(problem => (
        <a key={problem.id} data-problem={problem.id} class="training-task" href={taskLink(problem.id)}>
          <span>{problem.id}</span>
          <strong>{problem.title[language]}</strong>
          <span>{problem.difficulty}</span>
          <span class={problem.solved ? 'lesson-success' : undefined}>
            {problem.contribution?.mine ? (
              tx('作者自测', 'Self-test')
            ) : problem.solved ? (
              tx('已通过', 'Solved')
            ) : waiting.has(problem.id) ? (
              tx('校验中', 'Checking')
            ) : problem.lastAttemptAt ? (
              tx('尝试中', 'Attempted')
            ) : signed ? (
              tx('未尝试', 'Untried')
            ) : (
              <Icon name="chevron-right" />
            )}
          </span>
        </a>
      ))}
      {!tasks.length && <p class="community-empty">{tx('暂无可用题目。', 'No problems available.')}</p>}
      {!signed && (
        <a class="training-jump" href={signIn}>
          {tx('登录查看我的进度', 'Sign in to see your progress')}
          <Icon name="arrow-right" />
        </a>
      )}
    </section>
  );
}

function ListEditor({
  tx,
  language,
  data,
  list,
  call,
}: Pick<Props, 'language' | 'data' | 'call'> & { tx: Translate; list?: PracticeList }) {
  const [title, setTitle] = useState(list?.title ?? '');
  const [description, setDescription] = useState(list?.description ?? '');
  const [items, setItems] = useState(list?.items ?? []);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const selected = new Set(items.map(item => item.id));
  const index = new Map(data.problems.map(problem => [problem.id, problem]));
  const search = query.trim().toLowerCase();
  const choices = data.problems.filter(problem =>
    [
      problem.id,
      problem.title[language],
      problem.topic[language],
      String(problem.difficulty),
      problem.contribution?.author,
    ].some(value => value?.toLowerCase().includes(search)),
  );
  const move = (position: number, offset: number) => {
    const ordered = [...items];
    const [item] = ordered.splice(position, 1);
    if (item) ordered.splice(position + offset, 0, item);
    setItems(ordered);
  };
  const save = async (mode: 'private' | 'public' | 'delete') => {
    if (busy) return;
    const current = location.hash;
    setBusy(true);
    setError('');
    try {
      if (mode === 'delete' && list) {
        await call(`${endpoint}/${list.id}/delete`, { revision: list.revision });
        if (location.hash === current) location.hash = catalog;
      } else {
        const result = await call<{ id: string }>(list ? `${endpoint}/${list.id}` : endpoint, {
          revision: list?.revision,
          title,
          description,
          items,
          published: mode === 'public',
        });
        if (location.hash === current) location.hash = link(result.id);
      }
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  };
  const invalid = !title.trim() || items.some(item => index.get(item.id)?.digest !== item.digest);
  return (
    <section class="practice-lists">
      <div class="lesson-intro">
        <h2>{list ? tx('编辑题单', 'Edit list') : tx('新建题单', 'New list')}</h2>
        <a class="training-jump" href={list ? link(list.id) : catalog}>
          {tx('取消', 'Cancel')}
        </a>
      </div>
      <fieldset class="lesson-form list-editor" disabled={busy}>
        <div>
          <label>
            {tx('题单名称', 'List title')}
            <input required maxLength={64} value={title} onInput={event => setTitle(event.currentTarget.value)} />
          </label>
          <label>
            {tx('简介', 'Description')}
            <textarea
              rows={3}
              maxLength={600}
              value={description}
              onInput={event => setDescription(event.currentTarget.value)}
            />
          </label>
          <label>
            {tx('搜索题目', 'Find problems')}
            <input
              type="search"
              placeholder={tx('题号、标题、专题、难度或作者', 'ID, title, topic, level or author')}
              value={query}
              onInput={event => setQuery(event.currentTarget.value)}
            />
          </label>
          <div class="list-choices">
            {choices.map(problem => {
              const added = selected.has(problem.id);
              return (
                <button
                  class="list-choice"
                  key={problem.id}
                  disabled={added || items.length >= 50}
                  onClick={() => setItems([...items, { id: problem.id, digest: problem.digest }])}
                >
                  <span>
                    <strong>
                      {problem.id} · {problem.title[language]}
                    </strong>
                    <small>
                      {problem.topic[language]} · {problem.difficulty}
                    </small>
                  </span>
                  <Icon name={added ? 'check' : 'plus'} />
                </button>
              );
            })}
            {!choices.length && <p class="lesson-meta">{tx('没有匹配的题目。', 'No matching problems.')}</p>}
          </div>
        </div>
        <div>
          <div class="lesson-bar">
            <h3>{tx('练习顺序', 'Practice order')}</h3>
            <span>{items.length} / 50</span>
          </div>
          <ol class="list-order">
            {items.map((item, position) => {
              const problem = index.get(item.id);
              const up = tx(`上移 ${item.id}`, `Move ${item.id} up`);
              const down = tx(`下移 ${item.id}`, `Move ${item.id} down`);
              const remove = tx(`移除 ${item.id}`, `Remove ${item.id}`);
              return (
                <li key={item.id}>
                  <span>{position + 1}.</span>
                  <strong>
                    {problem?.digest === item.digest
                      ? `${item.id} · ${problem.title[language]}`
                      : tx('题目已失效，请移除', 'Unavailable, remove this problem')}
                  </strong>
                  <div>
                    <button aria-label={up} title={up} disabled={!position} onClick={() => move(position, -1)}>
                      <Icon name="arrow-up" />
                    </button>
                    <button
                      aria-label={down}
                      title={down}
                      disabled={position === items.length - 1}
                      onClick={() => move(position, 1)}
                    >
                      <Icon name="arrow-down" />
                    </button>
                    <button
                      aria-label={remove}
                      title={remove}
                      onClick={() => setItems(items.filter(other => other.id !== item.id))}
                    >
                      <Icon name="minus" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          {!data.handle && (
            <a class="training-jump" href="#join">
              {tx('发布前需设置公开名称', 'Set a public name to publish')}
              <Icon name="arrow-right" />
            </a>
          )}
          {error && <p role="alert">{error}</p>}
          <div class="lesson-controls">
            <button class="button" disabled={invalid} onClick={() => save('private')}>
              {list?.published ? tx('转为私有并保存', 'Save as private') : tx('保存私有题单', 'Save privately')}
            </button>
            <button
              class="button primary"
              disabled={invalid || !items.length || !data.handle}
              onClick={() => save('public')}
            >
              <Icon name="share-2" />
              {list?.published ? tx('更新公开题单', 'Update public list') : tx('发布题单', 'Publish list')}
            </button>
          </div>
          {list && (
            <div class="lesson-controls">
              {confirm ? (
                <>
                  <span class="lesson-meta">{tx('删除后无法恢复。', 'Deletion is permanent.')}</span>
                  <button class="button" onClick={() => setConfirm(false)}>
                    {tx('取消', 'Cancel')}
                  </button>
                  <button class="button" onClick={() => save('delete')}>
                    {tx('确认删除', 'Confirm deletion')}
                  </button>
                </>
              ) : (
                <button class="community-link" onClick={() => setConfirm(true)}>
                  <Icon name="trash-2" />
                  {tx('删除题单', 'Delete list')}
                </button>
              )}
            </div>
          )}
        </div>
      </fieldset>
    </section>
  );
}

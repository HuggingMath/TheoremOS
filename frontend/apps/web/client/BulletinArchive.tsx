import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { bulletinSource, bulletinSourceText, loginHref, type BulletinArchive, type BulletinEdition } from '../shared';
import { archivedEvidence, archivedComparison, comparisonSections, compareBulletins } from './bulletinComparison';
import { CopyCitation, ExportActions } from './ProofExportTools';
import { bulletinDigest } from './bulletinModel';
import { bulletinBookmark } from './bulletinBookmark';
import type { routeEvidence } from './consensusModel';
import type { paperIndex } from './paperDiscussions';
import { bulletinEditionLink, type BulletinView } from './proofReviews';
import type { ProofCall } from './PublicProofRoom';
import { Rich } from './richText';

type Route = { root: string; view: BulletinView; base: string; language: 'zh' | 'en' };
type ArchiveProps = Omit<Route, 'root'> & {
  root?: string;
  problem: string;
  steps: ProofStep[];
  findPaper: ReturnType<typeof paperIndex>;
  call: ProofCall;
};
type ArchiveState = ReturnType<typeof useBulletinArchive>;

export function useBulletinArchive({ root, problem, call, steps, findPaper, base, view, language }: ArchiveProps) {
  const endpoint = `/api/community/research/${problem}/bulletins/${root}`;
  const [editions, setEditions] = useState<BulletinEdition[]>();
  const [selected, setSelected] = useState<ReturnType<typeof routeEvidence>>();
  const [previous, setPrevious] = useState<ReturnType<typeof routeEvidence>>();
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const [source, setSource] = useState<{ steps: ProofStep[]; id: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (!root) return;
    let active = true;
    const fetchEdition = async (id: string) => {
      const edition = await call<BulletinArchive>(endpoint + '/' + id);
      const evidence = archivedEvidence(edition, root, findPaper);
      if (!evidence.route || edition.id !== id) throw Error('Invalid edition');
      return evidence;
    };
    void call<BulletinEdition[]>(endpoint).then(
      list => {
        if (active) setEditions(list);
      },
      () => {
        if (active) setUnavailable(true);
      },
    );
    if (view.archive)
      void fetchEdition(view.archive).then(
        data => {
          if (active) setSelected(data);
        },
        () => {
          if (active) setFailed(true);
        },
      );
    if (view.from)
      void fetchEdition(view.from).then(
        data => {
          if (active) setPrevious(data);
        },
        () => {
          if (active) setMissing(true);
        },
      );
    return () => {
      active = false;
    };
  }, [call, root, endpoint, findPaper, view.archive, view.from]);
  useEffect(() => {
    if (!root || view.archive) return;
    let active = true;
    const records = bulletinSource(steps, root);
    if (records)
      void bulletinDigest(bulletinSourceText(records)).then(
        id => {
          if (active) setSource({ steps, id });
        },
        () => {
          if (active) setUnavailable(true);
        },
      );
    return () => {
      active = false;
    };
  }, [root, view.archive, steps]);
  const digest = source?.steps === steps ? source.id : undefined;
  const save = async () => {
    if (!root || !digest || busy) return;
    const origin = location.href;
    setBusy(true);
    setError('');
    try {
      const edition = await call<BulletinEdition>(endpoint, { action: 'archiveBulletin', source: digest });
      if (location.href === origin) {
        const baseline = editions?.find(item => item.id === view.from);
        location.hash = bulletinEditionLink(
          base,
          root,
          view.period,
          edition.id,
          baseline && baseline.createdAt < edition.createdAt ? baseline.id : undefined,
        );
      }
    } catch (failure) {
      setError(
        language === 'zh'
          ? (failure as Error).message
          : 'Could not archive this edition. Refresh the discussion and try again.',
      );
    } finally {
      setBusy(false);
    }
  };
  return { editions, selected, previous, failed, missing, save, busy, error, digest, unavailable };
}

function BulletinBookmark({
  storageKey,
  archive,
  base,
  root,
  view,
  language,
}: Route & { storageKey: string; archive: ArchiveState }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const read = () => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };
  const [saved, setSaved] = useState(read);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setSaved(read());
    };
    addEventListener('storage', refresh);
    return () => removeEventListener('storage', refresh);
  }, [storageKey]);
  const update = (id: string | null) => {
    try {
      if (id) localStorage.setItem(storageKey, id);
      else localStorage.removeItem(storageKey);
      setSaved(id);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  if (!archive.editions) return null;
  const { current, marked, original, compare } = bulletinBookmark(
    base,
    root,
    view,
    archive.editions,
    saved,
    archive.digest,
  );
  if (!current && !saved) return null;
  return (
    <div class="bulletin-bookmark">
      <span aria-live="polite">
        {marked ? (
          <a href={original}>
            {tx('本机书签', 'Local bookmark')} ·{' '}
            <time dateTime={marked.createdAt}>{marked.createdAt.slice(0, 16).replace('T', ' ')} UTC</time>
          </a>
        ) : saved ? (
          tx('书签所指的公报已不可用。', 'The bookmarked edition is no longer available.')
        ) : (
          tx('仅保存在本机', 'Saved on this device only')
        )}
      </span>
      {compare && (
        <a class="bookmark-compare" href={compare}>
          {tx('与书签对比', 'Compare with bookmark')} →
        </a>
      )}
      {current && current.id !== saved && (
        <button type="button" onClick={() => update(current.id)}>
          {saved ? tx('将书签移到本期', 'Move bookmark here') : tx('记住这一期', 'Bookmark this edition')}
        </button>
      )}
      {saved && (
        <button type="button" onClick={() => update(null)}>
          {tx('移除书签', 'Remove bookmark')}
        </button>
      )}
      {failed && (
        <span role="alert">
          {tx('无法更新书签，请检查浏览器设置。', 'Could not update the bookmark. Check your browser settings.')}
        </span>
      )}
    </div>
  );
}

export function BulletinControls({
  archive,
  storageKey,
  root,
  base,
  language,
  view,
  signed,
}: Route & { archive: ArchiveState; signed: boolean; storageKey: string }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { editions = [], busy, digest, error, unavailable } = archive;
  const current = editions.find(entry => entry.id === (view.archive ?? digest));
  const earlier = view.archive ? editions.filter(item => current && item.createdAt < current.createdAt) : editions;
  const baseline = earlier.find(item => item.id === view.from);
  const keepBaseline = baseline && (!current || baseline.createdAt < current.createdAt) ? baseline.id : undefined;
  const link = (id?: string, from?: string) => bulletinEditionLink(base, root, view.period, id, from);
  const option = (edition: BulletinEdition) => (
    <option key={edition.id} value={edition.id}>
      {edition.createdAt.slice(0, 16).replace('T', ' ')} UTC · {edition.id.slice(0, 6)}
    </option>
  );
  return (
    <nav class="bulletin-archive" aria-label={tx('公报归档', 'Bulletin archive')}>
      <strong>{view.archive ? tx('归档原文', 'Archived edition') : tx('实时公报', 'Live bulletin')}</strong>
      {!!editions.length && (
        <label>
          {tx('查看期次', 'Edition')}
          <select
            value={view.archive ?? ''}
            onChange={event => {
              location.hash = link(event.currentTarget.value || undefined);
            }}
          >
            <option value="">{tx('最新讨论', 'Live discussion')}</option>
            {editions.map(option)}
          </select>
        </label>
      )}
      {!!earlier.length && (
        <label>
          {tx('对比基准', 'Compare with')}
          <select
            value={view.from ?? ''}
            onChange={event => {
              location.hash = link(view.archive, event.currentTarget.value || undefined);
            }}
          >
            <option value="">{tx('不对比', 'No comparison')}</option>
            {earlier.map(option)}
          </select>
        </label>
      )}
      {view.archive ? (
        <a href={link()}>{tx('返回实时公报', 'Back to live bulletin')} →</a>
      ) : current ? (
        <a href={link(current.id, keepBaseline)}>
          {keepBaseline
            ? tx('打开固定对比', 'Open archived comparison')
            : tx('查看已归档原文', 'Read archived edition')}{' '}
          →
        </a>
      ) : unavailable ? (
        <span role="status">{tx('暂时无法归档。', 'Archive unavailable.')}</span>
      ) : signed ? (
        <button disabled={busy || !digest} onClick={() => void archive.save()}>
          {keepBaseline ? tx('归档并保留对比', 'Archive and compare') : tx('归档本期', 'Archive this edition')}
        </button>
      ) : (
        <a href={loginHref(`/community.html?lang=${language}${link(undefined, keepBaseline)}`)}>
          {tx('登录后归档', 'Sign in to archive')}
        </a>
      )}
      {error && <span role="alert">{error}</span>}
      {storageKey && <BulletinBookmark key={storageKey} {...{ storageKey, archive, base, root, view, language }} />}
    </nav>
  );
}

export function BulletinChanges({
  problem,
  title,
  archive,
  root,
  base,
  language,
  view,
  selected,
  number,
}: Route & {
  problem: string;
  title: string;
  archive: ArchiveState;
  selected: ReturnType<typeof routeEvidence>;
  number: (id: string) => string;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const from = archive.editions?.find(entry => entry.id === view.from);
  const to = archive.editions?.find(entry => entry.id === view.archive);
  const invalid = archive.editions && (!from || (view.archive && (!to || to.createdAt <= from.createdAt)));
  const changes = useMemo(
    () => archive.previous && compareBulletins(archive.previous, selected, view.period, base, language),
    [archive.previous, selected, view.period, base, language],
  );
  const target = useRef<HTMLElement>(null);
  const ready = !!(changes && from && to);
  useEffect(() => {
    if (!view.item || !ready) return;
    const node = target.current;
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: 'start' });
  }, [view.item, ready]);
  if (invalid || archive.missing || archive.unavailable)
    return (
      <p class="bulletin-alert" role="status">
        {tx('无法对比，请选择同一路线中仍可读取的更早期次。', 'Choose an available earlier edition of this approach.')}
      </p>
    );
  if (!changes || !from) return <p role="status">{tx('正在对比两期公报…', 'Comparing editions…')}</p>;
  const sections = comparisonSections(changes, language);
  const record = to && archivedComparison(base, root, view.period, from, to, language);
  const cited = view.item && sections.find(section => section.entries.some(entry => entry.anchor === view.item));
  const source = (reference?: string) =>
    reference && (
      <div class="comparison-source">
        {tx('出处：', 'Reference: ')}
        <bdi>{reference}</bdi>
      </div>
    );
  const page = new URL(location.pathname, location.origin);
  page.searchParams.set('lang', language);
  return (
    <section class="bulletin-diff">
      <h3>{tx('逐期对比', 'Edition comparison')}</h3>
      <div class="comparison-editions">
        <a href={bulletinEditionLink(base, root, view.period, view.from)}>
          {tx('基准期原文', 'Earlier edition')} · {from.createdAt.slice(0, 16).replace('T', ' ')} UTC
        </a>
        {record && to && (
          <a href={record.later}>
            {tx('本期原文', 'Later edition')} · {to.createdAt.slice(0, 16).replace('T', ' ')} UTC
          </a>
        )}
      </div>
      {record ? (
        <ExportActions
          action={tx('复制对比引用', 'Copy comparison citation')}
          done={tx('已复制对比引用', 'Comparison citation copied')}
          manual={tx('手动复制对比引用', 'Copy comparison citation manually')}
          citation={record.citation(problem, title, page.href)}
          filename={'theoremos-' + record.filename}
          downloadLabel={tx('下载对比 Markdown', 'Download comparison Markdown')}
          markdown={() => record.markdown(problem, title, page.href, sections)}
        />
      ) : (
        <p class="ms-notice">
          {tx(
            '此处对比的是实时讨论。选取两期归档后，可引用或下载固定对比。',
            'This view includes live discussion. Choose two archives to cite or download their comparison.',
          )}
        </p>
      )}
      {record && view.item && !cited && (
        <aside class="bulletin-alert" role="status" ref={target} tabIndex={-1}>
          {tx('这两期公报中找不到所引条目。', 'The cited entry is unavailable in this comparison.')}{' '}
          <a href={record.href}>{tx('查看完整对比', 'View full comparison')} →</a>
        </aside>
      )}
      {sections.map(({ key, label, entries }) => (
        <details key={key} open={cited ? key === cited.key : key === 'confirmed' && !!entries.length}>
          <summary>
            {label} · {entries.length}
          </summary>
          {!entries.length && <p class="ms-notice">{tx('暂无记录。', 'No records.')}</p>}
          {entries.map(entry => (
            <article
              key={entry.anchor}
              ref={entry.anchor === view.item ? target : undefined}
              tabIndex={entry.anchor === view.item ? -1 : undefined}
              aria-current={entry.anchor === view.item ? 'true' : undefined}
            >
              {record && entry.anchor === view.item && (
                <div class="comparison-focus">
                  <strong>
                    {tx('所引条目', 'Cited entry')} · {label}
                  </strong>
                  <a href={record.href}>{tx('查看完整对比', 'View full comparison')} →</a>
                </div>
              )}
              <div class="ms-credit">
                <a href={entry.href}>
                  {number(entry.id)} · {entry.decision ? tx('原问题', 'Original question') : entry.label} →
                </a>
                <bdi>{entry.author.name}</bdi>
                {record && (
                  <>
                    <a href={record.itemHref(entry.anchor)} title={tx('此条记录的固定链接', 'Permalink to this entry')}>
                      <time dateTime={entry.createdAt}>{entry.createdAt.slice(0, 10)}</time>
                    </a>
                    <CopyCitation
                      action={tx('引用此条', 'Cite entry')}
                      done={tx('已复制条目引用', 'Entry citation copied')}
                      manual={tx('手动复制条目引用', 'Copy entry citation manually')}
                      citation={record.citation(problem, title, page.href, { label, entry })}
                    />
                  </>
                )}
              </div>
              <div class="research-prose">
                <Rich text={entry.body} />
              </div>
              {source(entry.reference)}
              {entry.context && (
                <div class="bulletin-context">
                  <Rich text={entry.context} />
                </div>
              )}
              {entry.decision?.response ? (
                <details class="comparison-response" open={entry.anchor === view.item}>
                  <summary>
                    <strong>
                      {entry.decision.replyId
                        ? tx('已确认的回应', 'Confirmed reply')
                        : tx('作者回应', 'Author response')}
                    </strong>
                    {' · '}
                    <bdi>{entry.decision.response.author.name}</bdi>
                    {' · '}
                    <time dateTime={entry.decision.response.createdAt}>
                      {entry.decision.response.createdAt.slice(0, 10)}
                    </time>
                  </summary>
                  <div class="research-prose">
                    <Rich text={entry.decision.response.body} />
                  </div>
                  {source(entry.decision.response.reference)}
                  <a href={entry.decision.replyId ? `${base}@${entry.decision.replyId}` : entry.decision.href}>
                    {entry.decision.replyId
                      ? tx('回应原帖', 'Original reply') + ' ' + number(entry.decision.replyId)
                      : tx('查看评议对话', 'View review thread')}{' '}
                    →
                  </a>
                </details>
              ) : entry.decision?.replyId ? (
                <p class="ms-notice">
                  {tx('本期未收录这条回应的正文。', 'The reply text is unavailable in this edition.')}
                </p>
              ) : null}
              {entry.decision && (
                <div class="bulletin-context">
                  <div class="ms-credit">
                    <a href={entry.decision.href}>{tx('查看确认依据', 'Read decision')} →</a>
                    <bdi>{entry.decision.name}</bdi>
                    <time dateTime={entry.decision.createdAt}>{entry.decision.createdAt.slice(0, 10)}</time>
                  </div>
                  <Rich text={entry.decision.body} />
                  {source(entry.decision.reference)}
                </div>
              )}
            </article>
          ))}
        </details>
      ))}
    </section>
  );
}

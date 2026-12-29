import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loginHref } from '../shared';
import { GoldbachArcs, GoldbachFigure } from './GoldbachFigure';
import { DistanceFigure, isDistanceProblem } from './DistanceFigure';
import { SourceTitle } from './ProblemPlate';
import { ClutterPackingCheck } from './ClutterPackingCheck';
import type { LiteraturePaper } from './goldbachSources';
import { fields, openProblems, parentProblem, relationKinds, type OpenProblem } from './openProblems';
import { researchTopics, topicsFor } from './researchTopics';
import { graphProblems } from './researchGraph';
import { ResearchMap } from './ResearchMap';
import { PublicProofRoom, type ProofCall } from './PublicProofRoom';
import { ResearchDesk } from './ResearchDesk';
import { ProblemNavigation, type ReadingPage } from './ProblemNavigation';
import type { PaperActivity } from './paperDiscussions';
import type { ReviewRoute } from './proofReviews';
import { paperLink, paperStatus, resultKinds, type Milestone } from './researchTimeline';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  researchContributors?: boolean;
  language: 'zh' | 'en';
  problemId?: string;
  readingPage?: ReadingPage;
  collaborationId?: string;
  reviewBranchId?: string;
  pendingInvites?: number;
  topicId?: string;
  graphId?: string;
  refute: boolean;
  problem?: OpenProblem;
  citation?: Milestone;
  signed: boolean;
  proofStep?: string;
  gapId?: string;
  showGaps: boolean;
  reviews?: ReviewRoute;
  lemma?: string;
  paper?: LiteraturePaper;
  readingPaper?: LiteraturePaper;
  desk?: boolean;
  proofOwner?: string;
  call?: ProofCall;
  refresh: () => void;
};

const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const fieldNames = new Map(
  Object.entries(fields).flatMap(([key, label]) => Object.values(label).map(name => [normalize(name), key] as const)),
);
const pageSize = 10;
const index = openProblems.map(item => ({
  item,
  text: normalize(
    [
      item.id,
      item.source.title,
      ...item.references.map(ref => ref.title),
      ...(item.timeline ?? []).flatMap(entry => [
        entry.authors,
        entry.arxiv,
        entry.posted,
        entry.summary,
        resultKinds[entry.kind],
      ]),
      fields[item.field],
      ...topicsFor(item).map(topic => topic.title),
      item.title,
      item.statement,
      item.known,
      item.gap,
      item.direction,
      item.parent?.explanation ?? '',
      parentProblem(item)?.title ?? '',
      ...[item.source, ...item.references].map(ref => ref.url),
    ]
      .flatMap(value => (typeof value === 'string' ? [value] : [value.zh, value.en]))
      .join(' '),
  ),
}));

export function ProblemSearch({ language }: { language: 'zh' | 'en' }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const modal = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [visible, setVisible] = useState(false);
  const show = () => {
    const dialog = modal.current;
    if (!dialog || dialog.open || document.querySelector('dialog[open]')) return;
    setCursor(0);
    setQuery('');
    setVisible(true);
    dialog.showModal();
    field.current?.focus();
  };
  useEffect(() => {
    const launch = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 'k'
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('textarea, input, select, [role=textbox]'))
      )
        return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      show();
    };
    const close = () => modal.current?.close();
    document.addEventListener('keydown', launch);
    window.addEventListener('hashchange', close);
    return () => {
      document.removeEventListener('keydown', launch);
      window.removeEventListener('hashchange', close);
    };
  }, []);
  const text = normalize(query.trim());
  const results = useMemo(() => {
    if (!visible) return [];
    if (!text) return index;
    const terms = text.split(/\s+/u);
    const titles: typeof index = [];
    const others: typeof index = [];
    for (const entry of index) {
      if (!terms.every(term => entry.text.includes(term))) continue;
      const title = normalize(entry.item.title.zh + ' ' + entry.item.title.en);
      if (terms.every(term => title.includes(term))) titles.push(entry);
      else others.push(entry);
    }
    return [...titles, ...others];
  }, [visible, text]);
  const matches = text ? results : results.slice(0, 8);
  const current = matches[cursor]?.item;
  useEffect(() => {
    if (visible) document.getElementById('finder-item-' + cursor)?.scrollIntoView({ block: 'nearest' });
  }, [visible, cursor, query]);
  const enter = (id: string) => {
    modal.current?.close();
    const hash = '#research-open-' + id;
    if (location.hash === hash) {
      document.getElementById('problem-title')?.focus();
      window.scrollTo({ top: 0 });
    } else location.hash = hash;
  };
  const label = tx('搜索研究问题', 'Search research problems');
  return (
    <>
      <button
        type="button"
        class="finder-trigger"
        aria-label={label}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={show}
      >
        <Icon name="search" />
        <span>{tx('搜索问题', 'Find problems')}</span>
        <kbd>{/Mac|iPhone|iPad/u.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      <dialog
        ref={modal}
        class="problem-finder"
        aria-label={label}
        onClose={() => setVisible(false)}
        onClick={event => {
          if (event.target === event.currentTarget) modal.current?.close();
        }}
      >
        <div class="finder-body">
          <div class="finder-query">
            <Icon name="search" />
            <input
              ref={field}
              type="text"
              role="combobox"
              aria-label={label}
              aria-autocomplete="list"
              aria-expanded={visible}
              aria-controls="finder-list"
              aria-activedescendant={current ? 'finder-item-' + cursor : undefined}
              autoComplete="off"
              spellcheck={false}
              placeholder={tx('输入问题、作者或文献', 'Problem, author, or reference')}
              value={query}
              onInput={event => {
                setQuery(event.currentTarget.value);
                setCursor(0);
              }}
              onKeyDown={event => {
                if (event.isComposing || !current) return;
                if (event.key === 'Enter') {
                  event.preventDefault();
                  enter(current.id);
                }
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  setCursor((cursor + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
                }
              }}
            />
            <button type="button" aria-label={tx('关闭搜索', 'Close search')} onClick={() => modal.current?.close()}>
              <Icon name="x" />
            </button>
          </div>
          <div class="finder-count" role="status">
            {text ? tx(`找到 ${results.length} 个问题`, `Results: ${results.length}`) : tx('开放问题', 'Open problems')}
          </div>
          <div id="finder-list" role="listbox" aria-label={label}>
            {matches.map(({ item }, position) => (
              <button
                key={item.id}
                type="button"
                role="option"
                tabIndex={-1}
                id={'finder-item-' + position}
                aria-selected={cursor === position}
                onClick={() => enter(item.id)}
              >
                <span>{fields[item.field][language]}</span>
                <strong>{item.title[language]}</strong>
                <Icon name="arrow-right" />
              </button>
            ))}
          </div>
          {!matches.length && (
            <p>{tx('换个关键词，或试试英文题名。', 'Try a different keyword or another spelling.')}</p>
          )}
          <footer>
            <span>{tx('↑ ↓ 选择', '↑ ↓ Navigate')}</span>
            <span>{tx('回车打开', 'Enter to open')}</span>
            <span>{tx('Esc 关闭', 'Esc to close')}</span>
          </footer>
        </div>
      </dialog>
    </>
  );
}

function SourceReader({
  problem,
  language,
  collaborative,
}: {
  problem: OpenProblem;
  language: Props['language'];
  collaborative: boolean;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = '#research-open-' + problem.id;
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState((problem.mapGoal && problem.references[0]?.url) || problem.source.url);
  const [copied, setCopied] = useState<{ url: string; success: boolean }>();
  const notes = new Map(
    problem.mapGoal?.branches.flatMap(branch => branch.papers.map(paper => [paper.url, { paper, branch }] as const)),
  );
  const entries = [problem.source, ...problem.references].map(source => {
    const note = notes.get(source.url);
    const label =
      source === problem.source
        ? tx('问题出处', 'Problem source')
        : (note?.branch.name[language] ?? tx('参考文献', 'Reference'));
    const name = note?.paper.label[language] ?? source.title.split(' · ')[0];
    return { source, note, label, name };
  });
  const terms = normalize(query.trim()).split(/\s+/u);
  const matches = entries.filter(({ source, note, label, name }) => {
    const haystack = normalize(
      [
        source.title,
        source.url,
        label,
        name,
        note?.paper.result[language],
        note?.paper.gap[language],
        note?.branch.lemma,
      ].join(' '),
    );
    return terms.every(term => haystack.includes(term));
  });
  const active = matches.find(entry => entry.source.url === selected) ?? matches[0];
  const paper = active?.note?.paper;
  const related =
    active && !paper && active.source !== problem.source
      ? openProblems.filter(
          item =>
            (item.parent?.id === problem.id ||
              problem.parent?.id === item.id ||
              (problem.parent && item.parent?.id === problem.parent.id)) &&
            item.source.url === active.source.url,
        )
      : [];
  const companion = related.length === 1 ? related[0] : undefined;
  const context = companion ?? problem;
  const result = companion || active?.source === problem.source;
  const milestone = problem.timeline?.find(entry => paperLink(entry) === active?.source.url);
  const [credit, ...parts] = active?.source.title.split(' · ') ?? [];
  const publication = parts.length ? parts.join(' · ') : credit;
  const citation = active && active.source.title + '\n' + active.source.url;
  const choose = (url: string) => {
    setSelected(url);
    setCopied(undefined);
  };
  const copy = async () => {
    if (!active) return;
    const url = active.source.url;
    try {
      await navigator.clipboard.writeText(citation);
      setCopied({ url, success: true });
    } catch {
      setCopied({ url, success: false });
    }
  };
  return (
    <section class="problem-sources" aria-labelledby="source-heading">
      <header>
        <h2 id="source-heading">{tx('文献选读', 'Selected reading')}</h2>
        <span>
          {tx('文献核对', 'Sources checked')} <time dateTime={problem.checked}>{problem.checked}</time>
        </span>
      </header>
      <div class="source-shelf">
        <div class="source-index">
          {entries.length > 4 && (
            <label class="source-search">
              <Icon name="search" />
              <input
                type="search"
                aria-label={tx('搜索文献', 'Search references')}
                placeholder={tx('搜索作者、年份或结论', 'Author, year or result')}
                value={query}
                onInput={event => {
                  setQuery(event.currentTarget.value);
                  setCopied(undefined);
                }}
              />
            </label>
          )}
          {!!active && (
            <>
              <select
                value={active.source.url}
                aria-label={tx('选择文献', 'Choose a reference')}
                onChange={event => choose(event.currentTarget.value)}
              >
                {matches.map(({ source, note, label, name }) => (
                  <option key={source.url} value={source.url}>
                    {label} · {note ? name + ' (' + note.paper.year + ')' : source.title}
                  </option>
                ))}
              </select>
              <nav aria-label={tx('文献目录', 'Reading list')}>
                {matches.map(({ source, note, label, name }) => (
                  <button
                    type="button"
                    key={source.url}
                    aria-current={active.source === source ? 'true' : undefined}
                    onClick={() => choose(source.url)}
                  >
                    <span>
                      {label}
                      {note && <time>{note.paper.year}</time>}
                    </span>
                    {note ? name : <SourceTitle title={source.title} />}
                  </button>
                ))}
              </nav>
            </>
          )}
        </div>
        {active ? (
          <article class="source-sheet" aria-live="polite" aria-atomic="true">
            <div class="source-section">
              <Icon name="book-open" />
              {active.label}
              {paper && <span>{paper.year}</span>}
            </div>
            <h3>{paper?.label[language] ?? publication}</h3>
            <a class="source-original" target="_blank" rel="noopener noreferrer" href={active.source.url}>
              {paper?.title ??
                [parts.length ? credit : '', new URL(active.source.url).hostname.replace(/^www\./u, '')]
                  .filter(Boolean)
                  .join(' · ')}{' '}
              <Icon name="arrow-up-right" />
            </a>
            {paper ? (
              <>
                <h4>{tx('论文结果', 'Result')}</h4>
                <div class="research-prose">
                  <Rich text={paper.result[language]} />
                </div>
                <div class="source-gap">
                  <h4>{tx('尚未解决', 'What remains open')}</h4>
                  <div class="research-prose">
                    <Rich text={paper.gap[language]} />
                  </div>
                </div>
              </>
            ) : (
              <>
                <h4>
                  {milestone
                    ? resultKinds[milestone.kind][language]
                    : result
                      ? tx('已知结果', 'Known results')
                      : tx('问题陈述', 'Problem statement')}
                </h4>
                <div class="research-prose">
                  <Rich
                    text={
                      milestone?.summary[language] ?? (result ? context.known[language] : problem.statement[language])
                    }
                  />
                </div>
                <div class="source-gap">
                  <h4>{tx('阅读时关注', 'Reading focus')}</h4>
                  <div class="research-prose">
                    <Rich text={context.gap[language]} />
                  </div>
                  {companion && (
                    <a class="source-related" href={'#research-open-' + companion.id}>
                      {companion.title[language]} <Icon name="arrow-right" />
                    </a>
                  )}
                </div>
              </>
            )}
            <div class="source-actions">
              {collaborative &&
                (paper ? (
                  <>
                    <a href={base + '@cite-' + paper.id}>
                      <Icon name="square-pen" />
                      {tx('引用并写推导', 'Cite in a note')}
                    </a>
                    <a href={base + '@paper-' + paper.id}>
                      {tx('相关讨论', 'Related discussion')}
                      <Icon name="arrow-right" />
                    </a>
                  </>
                ) : (
                  <a href={base + '@discussion'}>
                    <Icon name="message-square-text" />
                    {tx('参与共证', 'Join discussion')}
                  </a>
                ))}
              <button type="button" onClick={copy}>
                {copied?.url === active.source.url && copied.success ? (
                  <>
                    <Icon name="check" />
                    {tx('已复制', 'Copied')}
                  </>
                ) : (
                  <>
                    <Icon name="copy" />
                    {tx('复制引文', 'Copy citation')}
                  </>
                )}
              </button>
            </div>
            {copied?.url === active.source.url && !copied.success && (
              <label class="citation-copy">
                {tx('请选择并复制引文', 'Select and copy this citation')}
                <textarea readOnly value={citation} onFocus={event => event.currentTarget.select()} />
              </label>
            )}
          </article>
        ) : (
          <div class="source-missing" role="status">
            <p>{tx('没有匹配的文献。', 'No matching references.')}</p>
            <button class="community-link" type="button" onClick={() => setQuery('')}>
              {tx('查看全部文献', 'Show all references')}
            </button>
          </div>
        )}
      </div>
      <p class="lesson-meta">
        {tx(
          '开放状态以所列来源的核对日期为准。形式化陈述不等于已验证的证明。',
          'Status reflects the sources on the date shown. A formal statement is not a verified proof.',
        )}
      </p>
      {collaborative && <TopicLinks language={language} problem={problem} />}
    </section>
  );
}

function LiteratureTimeline({
  language,
  problem,
  citation,
  signed,
}: Pick<Props, 'language' | 'problem' | 'citation' | 'signed'>) {
  if (!problem?.timeline?.length) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = `#research-open-${problem.id}`;
  return (
    <section class="research-literature">
      <h3>{tx('文献进展', 'Research timeline')}</h3>
      <p class="lesson-meta">
        {tx('选录 · 按 arXiv 首次提交月份排列', 'Selected papers · Month of first submission to arXiv')}
      </p>
      <ol class="research-timeline">
        {problem.timeline.map(item => {
          const selected = citation === item;
          const href = `${base}@${item.arxiv}`;
          return (
            <li key={item.arxiv} aria-current={selected ? 'true' : undefined}>
              <div class="research-byline">
                <time dateTime={item.posted}>{item.posted}</time>
                <strong>{resultKinds[item.kind][language]}</strong>
                <span>{paperStatus[item.status][language]}</span>
              </div>
              <div class="research-prose">
                <Rich text={item.summary[language]} />
              </div>
              <div class="research-byline">
                <a href={paperLink(item)} target="_blank" rel="noopener noreferrer">
                  {item.authors} · arXiv:{item.arxiv}
                </a>
                {signed ? (
                  <a class="research-cite" href={selected ? base : href}>
                    <Icon name={selected ? 'x' : 'users'} />
                    {selected ? tx('取消引用', 'Remove citation') : tx('引用到组内讨论', 'Cite in group')}
                  </a>
                ) : (
                  <a href={loginHref(`/community.html?lang=${language}${href}`)}>
                    {tx('登录后引用', 'Sign in to cite')}
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ProblemRelations({ problem, language }: { problem: OpenProblem; language: Props['language'] }) {
  const parent = parentProblem(problem);
  const branches = openProblems.filter(item => item.parent?.id === problem.id);
  if (!parent && !branches.length) return null;
  return (
    <section class="research-relations">
      {parent && problem.parent && (
        <>
          <h3>{language === 'zh' ? '主问题' : 'Parent problem'}</h3>
          <a href={`#research-open-${parent.id}`}>
            <Icon name="arrow-left" />
            {parent.title[language]}
          </a>
          <div class="research-prose">
            <Rich text={problem.parent.explanation[language]} />
          </div>
        </>
      )}
      {branches.length > 0 && <h3>{language === 'zh' ? '相关研究问题' : 'Related research questions'}</h3>}
      {branches.map(
        branch =>
          branch.parent && (
            <div key={branch.id}>
              <a href={`#research-open-${branch.id}`}>
                <span>{relationKinds[branch.parent.kind][language]}</span>
                {branch.title[language]}
                <Icon name="arrow-right" />
              </a>
              <div class="research-prose">
                <Rich text={branch.parent.explanation[language]} />
              </div>
            </div>
          ),
      )}
    </section>
  );
}

function GoldbachStatement({ statement, language }: { statement: string; language: Props['language'] }) {
  const boundary = statement.search(/\p{Sentence_Terminal}/u);
  if (language !== 'zh' || boundary < 0 || boundary === statement.length - 1) return <Rich inline text={statement} />;
  return (
    <>
      <Rich inline text={statement.slice(0, boundary + 1)} />
      <span class="goldbach-qualifier">
        <Rich inline text={statement.slice(boundary + 1)} />
      </span>
    </>
  );
}

function ResearchFeature({ language, list }: Pick<Props, 'language'> & { list: ReadingList }) {
  const goldbach = openProblems.find(item => item.id === 'goldbach');
  if (!goldbach) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return (
    <section class="proof-feature" aria-labelledby="featured-problem">
      <div class="feature-copy">
        <span class="feature-label">
          {tx('多人共证', 'Collaborative proof')} <span>{fields[goldbach.field][language]}</span>
        </span>
        <h2 id="featured-problem" class="feature-title">
          {goldbach.title[language]}
        </h2>
        <div class="feature-statement">
          <GoldbachStatement statement={goldbach.statement[language]} language={language} />
        </div>
        <div class="feature-actions">
          <a class="feature-link" href="#research-open-goldbach">
            {tx('阅读问题', 'Read problem')} <Icon name="arrow-right" />
          </a>
          <a href="#research-open-goldbach@discussion">
            <Icon name="message-square-text" />
            {tx('参与讨论', 'Join discussion')}
          </a>
          <SaveProblem item={goldbach} language={language} list={list} />
        </div>
      </div>
      <GoldbachArcs language={language} />
    </section>
  );
}

type Shelf = 'problems' | 'collections' | 'saved';

const areas = Object.entries(fields)
  .map(([key, label]) => ({ key, label, total: openProblems.filter(item => item.field === key).length }))
  .sort((left, right) => right.total - left.total);
const collections = researchTopics.map(topic => {
  const problems = [...new Set(topic.sections.flatMap(section => section.problems))];
  const text = normalize(
    [
      topic.title,
      topic.introduction,
      ...topic.sections.map(section => section.title),
      ...problems.flatMap(item => [item.title, fields[item.field]]),
    ]
      .flatMap(label => [label.zh, label.en])
      .join(' '),
  );
  return { topic, problems, text };
});

function useReadingList(owner?: string) {
  const key = 'theoremos.reading-list:' + (owner || 'guest');
  const read = () => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return new Set(
        openProblems.filter(item => Array.isArray(stored) && stored.includes(item.id)).map(item => item.id),
      );
    } catch {
      return new Set<string>();
    }
  };
  const [list, update] = useState(() => ({ key, ids: read(), temporary: false }));
  const saved = list.key === key ? list.ids : read();
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === key) update({ key, ids: read(), temporary: false });
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);
  const toggle = (id: string) => {
    const ids = new Set(saved);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...ids]));
      update({ key, ids, temporary: false });
    } catch {
      update({ key, ids, temporary: true });
    }
  };
  return { saved, toggle, temporary: list.key === key && list.temporary };
}

type ReadingList = ReturnType<typeof useReadingList>;

function SaveProblem({ item, language, list }: { item: OpenProblem; language: Props['language']; list: ReadingList }) {
  const saved = list.saved.has(item.id);
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const action = saved ? tx('取消收藏', 'Remove from saved') : tx('收藏问题', 'Save problem');
  return (
    <button
      type="button"
      class="save-problem"
      title={action}
      aria-label={action + ' · ' + item.title[language]}
      aria-pressed={saved}
      onClick={() => list.toggle(item.id)}
    >
      <Icon name={saved ? 'bookmark-check' : 'bookmark'} />
    </button>
  );
}

function ProblemRow({
  item,
  language,
  list,
  remember,
}: {
  item: OpenProblem;
  language: Props['language'];
  list: ReadingList;
  remember?: (id: string) => void;
}) {
  return (
    <article class="journal-entry">
      <a
        class="research-row"
        href={`#research-open-${item.id}`}
        aria-label={item.title[language]}
        onClick={event => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) remember?.(item.id);
        }}
      >
        <div class="research-byline">
          <span>{fields[item.field][language]}</span>
          {item.parent && <span>{relationKinds[item.parent.kind][language]}</span>}
          {!!item.timeline?.length && (
            <span>
              {language === 'zh' ? '文献进展' : 'Timeline'} {item.timeline.length}
            </span>
          )}
        </div>
        <h3>{item.title[language]}</h3>
        <div class="research-summary">
          <Rich inline text={item.gap[language]} />
        </div>
        <div class="entry-credit">
          <Icon name="book-open" />
          {item.source.title.split(' · ')[0]}
        </div>
      </a>
      <SaveProblem item={item} language={language} list={list} />
    </article>
  );
}

function TopicLinks({ language, problem }: Pick<Props, 'language' | 'problem'>) {
  const topics = problem ? topicsFor(problem) : researchTopics;
  const mapped = !problem || graphProblems.includes(problem);
  if (!topics.length && !mapped) return null;
  const label = language === 'zh' ? '研究专题' : 'Collections';
  return (
    <nav class="research-topics" aria-label={label}>
      {mapped && (
        <a class="map-link" href={problem ? `#research-map-${problem.id}` : '#research-map'}>
          <Icon name="git-branch" /> {language === 'zh' ? '问题依赖图谱' : 'Implication map'}
        </a>
      )}
      {topics.length > 0 && (
        <details class="topic-index">
          <summary>
            {label} <span>{topics.length}</span> <Icon name="chevron-down" />
          </summary>
          <div>
            {topics.map(topic => (
              <a key={topic.id} href={`#research-topic-${topic.id}`}>
                {topic.title[language]} <Icon name="arrow-right" />
              </a>
            ))}
          </div>
        </details>
      )}
    </nav>
  );
}

export function OpenResearchProblems({
  researchContributors,
  language,
  problemId,
  readingPage,
  collaborationId,
  reviewBranchId,
  pendingInvites,
  problem,
  topicId,
  graphId,
  refute,
  signed,
  citation,
  proofStep,
  gapId,
  showGaps,
  reviews,
  lemma,
  paper,
  readingPaper,
  desk,
  proofOwner,
  call,
  refresh,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const list = useReadingList(proofOwner);
  const [shelf, setShelf] = useState<Shelf>('problems');
  const [expanded, setExpanded] = useState(false);
  const [collectionQuery, setCollectionQuery] = useState('');
  const returnPoint = useRef<string>();
  useEffect(() => {
    if (problemId || topicId || graphId || !returnPoint.current) return;
    const href = (shelf === 'collections' ? '#research-topic-' : '#research-open-') + returnPoint.current;
    returnPoint.current = undefined;
    const frame = requestAnimationFrame(() => {
      const link = [...document.querySelectorAll<HTMLAnchorElement>('.library-index a')].find(
        anchor => anchor.hash === href,
      );
      link?.focus({ preventScroll: true });
      link?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [problemId, topicId, graphId, shelf]);
  const [field, setField] = useState('');
  const [relation, setRelation] = useState('');
  const [withTimeline, setWithTimeline] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activity, setActivity] = useState<PaperActivity>();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const topic = researchTopics.find(item => item.id === topicId);
  const path = graphId
    ? `-map-${graphId}${refute ? '@contra' : ''}`
    : problem
      ? `-open-${problem.id}${citation ? `@${citation.arxiv}` : ''}`
      : topic
        ? `-topic-${topic.id}`
        : '';
  const groups = signed ? (
    <button
      class="community-link research-jump"
      aria-haspopup={
        (!problemId && !topicId && !graphId) || (desk && call && problem && !citation) ? 'dialog' : undefined
      }
      onClick={() => {
        const dialog = document.querySelector<HTMLDialogElement>('.research-home .research-groups-dialog');
        if (dialog) dialog.showModal();
        else document.querySelector<HTMLElement>('.research-home .study-groups')?.focus();
      }}
    >
      <Icon name="users" /> <span class="group-text">{tx('我的研究组', 'My research groups')}</span>
      {!!pendingInvites && (
        <span class="offer-count" aria-label={tx('待处理邀请：', 'Invitations needing a reply: ') + pendingInvites}>
          {pendingInvites}
        </span>
      )}
    </button>
  ) : (
    <a href={loginHref(`/community.html?lang=${language}#research${path}`)}>
      <Icon name="users" /> <span class="group-text">{tx('登录进入研究组', 'Sign in to research groups')}</span>
    </a>
  );
  const back = (
    <div class="lesson-bar">
      <a href="#research">
        <Icon name="arrow-left" />
        {tx('开放问题', 'Open problems')}
      </a>
      {groups}
    </div>
  );
  if (graphId)
    return (
      <article class="research-paper">
        {back}
        <ResearchMap language={language} problemId={graphId} refute={refute} />
      </article>
    );
  if (topicId) {
    const sources = new Map(
      topic?.sections.flatMap(section => section.problems.map(({ source }) => [source.url, source.title] as const)),
    );
    return (
      <article class="research-topic research-catalog">
        {back}
        {topic ? (
          <>
            <h2>{topic.title[language]}</h2>
            <div class="research-prose">
              <Rich text={topic.introduction[language]} />
            </div>
            {topic.sections.map(section => (
              <section key={section.title.en}>
                <h3>{section.title[language]}</h3>
                {section.problems.map(item => (
                  <ProblemRow key={item.id} item={item} language={language} list={list} />
                ))}
              </section>
            ))}
            {topic.id === 'clutter-packing' && <ClutterPackingCheck language={language} />}
            {topic.notes?.map(note => (
              <aside key={note.source.url} class="research-prose" aria-label={tx('文献核验说明', 'Literature note')}>
                <Rich text={note.text[language]} />
                <a href={note.source.url} target="_blank" rel="noopener noreferrer">
                  {note.source.title}
                </a>
              </aside>
            ))}
            <section class="topic-sources">
              <h3>{tx('专题选读', 'Selected reading')}</h3>
              <ul>
                {[...sources].map(([url, title]) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <p class="community-empty" role="status">
            {tx('目录中未找到该专题。', 'Collection not found.')}
          </p>
        )}
      </article>
    );
  }
  if (problemId) {
    const showcase = desk && call && problem?.mapGoal;
    const focusedProof = problem && desk && call && (gapId || reviews);
    const view =
      readingPage ??
      (proofStep || paper ? 'discussion' : lemma || readingPaper ? 'desk' : citation ? 'sources' : undefined);
    const overview = !!desk && !!call && !showGaps && !reviews && !view;
    const bibliography = !desk || !call || view === 'sources';
    const context = problem && !overview && (
      <section class="proof-context">
        <h3>{tx('已知结果', 'Known results')}</h3>
        <div class="research-prose">
          <Rich text={problem.known[language]} />
        </div>
        <h3>{tx('未解部分', 'What remains open')}</h3>
        <div class="research-prose">
          <Rich text={problem.gap[language]} />
        </div>
      </section>
    );
    const withFigure = overview && problem && isDistanceProblem(problem);
    const withSource = overview && !withFigure && problem?.id !== 'goldbach';
    const intro = problem && (overview || !desk || !call) && (
      <header class="problem-intro">
        <div>
          <div class="problem-heading">
            {desk ? (
              <h1 id="problem-title" tabIndex={-1}>
                {problem.title[language]}
              </h1>
            ) : (
              <h2>{problem.title[language]}</h2>
            )}
            <div class="research-byline">
              <span>{overview ? tx('开放问题', 'Open problem') : fields[problem.field][language]}</span>
              {problem.parent && <span>{relationKinds[problem.parent.kind][language]}</span>}
              {!withSource && (
                <span>
                  {overview ? tx('文献核对', 'Sources checked') : tx('未解决 · 文献核对', 'Open · Sources checked')}{' '}
                  <time dateTime={problem.checked}>{problem.checked}</time>
                </span>
              )}
            </div>
          </div>
          <div class="problem-abstract">
            <div class="research-prose">
              {problem.id === 'goldbach' ? (
                <GoldbachStatement statement={problem.statement[language]} language={language} />
              ) : (
                <Rich text={problem.statement[language]} />
              )}
            </div>
            {!overview && context}
          </div>
          {overview && (
            <div class="intro-actions">
              <a href={`#research-open-${problem.id}@discussion`}>
                <Icon name="message-square-text" />
                {tx('参与共证', 'Join discussion')}
              </a>
              <a href={`#research-open-${problem.id}@sources`}>
                <Icon name="book-open" /> {tx('查阅文献', 'Read sources')}
              </a>
              <SaveProblem item={problem} language={language} list={list} />
            </div>
          )}
        </div>
        {overview && problem.id === 'goldbach' && <GoldbachFigure language={language} interactive />}
        {withFigure && <DistanceFigure language={language} />}
        {withSource && (
          <aside class="problem-imprint">
            <span>
              <Icon name="book-open" />
              {tx('问题出处', 'Problem source')}
            </span>
            <a target="_blank" rel="noopener noreferrer" href={problem.source.url}>
              <SourceTitle title={problem.source.title} /> <Icon name="arrow-up-right" />
            </a>
            <span>
              {tx('文献核对', 'Sources checked')} <time dateTime={problem.checked}>{problem.checked}</time>
            </span>
          </aside>
        )}
        {!overview && <TopicLinks language={language} problem={problem} />}
      </header>
    );
    return (
      <article class={showcase ? 'research-paper research-detail research-stage' : 'research-paper research-detail'}>
        {problem && desk && call ? (
          <>
            <div class="problem-crumbs">
              <a href="#research">
                <Icon name="arrow-left" />
                {tx('开放问题', 'Open problems')}
              </a>
              <Icon name="chevron-right" />
              {overview ? (
                <span>{fields[problem.field][language]}</span>
              ) : (
                <h1 id={reviews ? 'review-heading' : gapId ? 'gap-heading' : 'problem-title'} tabIndex={-1}>
                  <a href={`#research-open-${problem.id}`}>{problem.title[language]}</a>
                </h1>
              )}
              <div class="problem-utilities">
                {!overview && <SaveProblem item={problem} language={language} list={list} />}
                {focusedProof ? (
                  <a class="inbox-entry" href="#research-inbox">
                    <Icon name="bell" /> <span class="group-text">{tx('研究动态', 'Updates')}</span>
                  </a>
                ) : (
                  groups
                )}
              </div>
            </div>
            {intro}
            <ProblemNavigation
              problem={problem}
              language={language}
              page={view}
              review={reviews}
              gaps={showGaps}
              activity={activity?.problemId === problem.id ? activity : undefined}
            />
          </>
        ) : (
          back
        )}
        {problem ? (
          <>
            {(!desk || !call) && intro}
            {desk && call && (
              <ResearchDesk
                key={`${proofOwner}:${signed}:${problem.id}`}
                problem={problem}
                language={language}
                signed={signed}
                proofOwner={proofOwner}
                call={call}
                refresh={refresh}
                lemma={lemma}
                paper={paper}
                readingPaper={readingPaper}
                activity={activity?.problemId === problem.id ? activity : undefined}
                overview={overview}
                hidden={showGaps || !!reviews || view !== 'desk'}
              />
            )}
            {call && (
              <PublicProofRoom
                key={`discussion:${proofOwner}:${signed}:${problem.id}:${lemma ?? ''}:${paper?.id ?? ''}`}
                problem={problem}
                onPaperActivity={desk ? setActivity : undefined}
                proofOwner={proofOwner}
                paper={paper}
                language={language}
                signed={signed}
                call={call}
                refresh={refresh}
                stepId={proofStep}
                readingPage={readingPage}
                collaborationId={collaborationId}
                reviewBranchId={reviewBranchId}
                overview={overview}
                hidden={!!desk && !lemma && (view === 'sources' || view === 'desk')}
                gapId={desk ? gapId : undefined}
                reviews={desk ? reviews : undefined}
                showGaps={!!desk && showGaps}
                lemma={desk ? lemma : undefined}
                citation={citation}
              />
            )}
            {bibliography && (
              <>
                {!citation && (
                  <SourceReader
                    key={problem.id}
                    language={language}
                    problem={problem}
                    collaborative={!!desk && !!call}
                  />
                )}
                <LiteratureTimeline problem={problem} language={language} signed={signed} citation={citation} />
                <ProblemRelations problem={problem} language={language} />
                {!call && (
                  <>
                    <h3>{tx('研究切入点', 'A possible direction')}</h3>
                    <div class="research-prose">
                      <Rich text={problem.direction[language]} />
                    </div>
                  </>
                )}
                {citation && (
                  <SourceReader
                    key={problem.id}
                    language={language}
                    problem={problem}
                    collaborative={!!desk && !!call}
                  />
                )}
              </>
            )}
          </>
        ) : (
          <p class="community-empty" role="status">
            {tx('目录中未找到该问题。', 'Problem not found in this collection.')}
          </p>
        )}
      </article>
    );
  }
  const collecting = shelf === 'collections';
  const search = collecting ? collectionQuery : query;
  const terms = normalize(search.trim()).split(/\s+/u);
  const namedField = fieldNames.get(terms.join(' '));
  const selectedTopics = collections.filter(entry => terms.every(term => entry.text.includes(term)));
  const matches = index.filter(
    ({ item, text }) =>
      (shelf !== 'saved' || list.saved.has(item.id)) &&
      (!field || field === item.field) &&
      (!namedField || namedField === item.field) &&
      (!relation || relation === item.parent?.kind) &&
      (!withTimeline || item.timeline?.length) &&
      terms.every(term =>
        /^#\d+$/u.test(term) || (terms.length === 1 && /^\d{1,3}$/u.test(term))
          ? item.id === 'erdos-' + term.replace(/^#/u, '')
          : text.includes(term),
      ),
  );
  const featured = call && shelf === 'problems' && !query.trim() && !field && !relation && !withTimeline;
  const rows = featured ? matches.filter(({ item }) => item.id !== 'goldbach') : matches;
  const count = collecting ? selectedTopics.length : rows.length;
  const pages = Math.ceil(count / pageSize);
  const currentPage = Math.max(0, Math.min(page, pages - 1));
  const start = currentPage * pageSize;
  const filterCount = [field, relation, withTimeline].filter(Boolean).length;
  const reset = () => {
    setField('');
    setRelation('');
    setWithTimeline(false);
    setPage(0);
  };
  const setSearch = (value: string) => {
    if (collecting) setCollectionQuery(value);
    else setQuery(value);
    setPage(0);
  };
  const returnToIndex = () =>
    requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>('.library-heading');
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start' });
    });
  const turnPage = (value: number) => {
    setPage(value);
    returnToIndex();
  };
  const shelves = [
    ['problems', tx('开放问题', 'Open problems'), openProblems.length],
    ['collections', tx('研究专题', 'Collections'), collections.length],
    ['saved', tx('我的收藏', 'Saved'), list.saved.size],
  ] as const;
  const remember = (id: string) => {
    returnPoint.current = id;
  };
  return (
    <>
      <h1 class="sr-only">{tx('数学研究社区', 'Mathematics research')}</h1>
      {call && <ResearchFeature language={language} list={list} />}
      <div class="library-heading" tabIndex={-1}>
        <nav class="journal-sections" aria-label={tx('研究目录', 'Research library')}>
          {shelves.map(([id, title, total]) => (
            <button
              type="button"
              key={id}
              aria-pressed={shelf === id}
              onClick={() => {
                if (shelf !== id) {
                  setShelf(id);
                  setPage(0);
                }
              }}
            >
              {title}
              {total > 0 && <span>{total}</span>}
            </button>
          ))}
        </nav>
        <div class="journal-personal">
          {researchContributors && (
            <a href="#research-contributors">
              <Icon name="trophy" />
              {tx('排行榜', 'Rankings')}
            </a>
          )}
          {call && (
            <a class="inbox-entry" href="#research-inbox">
              <Icon name="bell" />
              {tx('研究动态', 'Updates')}
            </a>
          )}
          {groups}
        </div>
      </div>
      <section class="library-index" aria-label={shelves.find(([key]) => key === shelf)?.[1]}>
        <div class="journal-toolbar">
          <label class="journal-query">
            <Icon name="search" />
            <input
              type="search"
              value={search}
              onInput={event => setSearch(event.currentTarget.value)}
              aria-label={
                collecting ? tx('搜索研究专题', 'Search collections') : tx('搜索开放问题', 'Search open problems')
              }
              placeholder={collecting ? tx('搜索专题', 'Find collections') : tx('搜问题、作者、文献', 'Search library')}
            />
          </label>
          {!collecting && (
            <button
              type="button"
              class="catalog-filter-switch"
              aria-controls="research-filter-fields"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <Icon name="sliders-horizontal" />
              {tx('筛选', 'Filters')}
              {filterCount > 0 && <span>{filterCount}</span>}
            </button>
          )}
          <a
            class="journal-map method-entry"
            href="#research-methods"
            aria-label={tx('跨问题方法图谱', 'Methods across problems')}
          >
            <Icon name="git-branch" />
            <span>{tx('方法图谱', 'Methods')}</span>
            <Icon name="arrow-up-right" />
          </a>
          <a class="journal-map" href="#research-map" aria-label={tx('问题依赖图谱', 'Implication map')}>
            <Icon name="network" />
            <span>{tx('问题依赖图谱', 'Implication map')}</span>
            <Icon name="arrow-up-right" />
          </a>
        </div>
        <div class="journal-layout" data-collections={collecting ? 'yes' : 'no'}>
          <div class="research-catalog">
            {!collecting && (
              <div id="research-filter-fields" hidden={!filtersOpen}>
                <select
                  aria-label={tx('研究领域', 'Research area')}
                  value={field}
                  onChange={event => {
                    setField(event.currentTarget.value);
                    setPage(0);
                  }}
                >
                  <option value="">{tx('全部领域', 'All areas')}</option>
                  {Object.entries(fields).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label[language]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={tx('问题关系', 'Problem relation')}
                  value={relation}
                  onChange={event => {
                    setRelation(event.currentTarget.value);
                    setPage(0);
                  }}
                >
                  <option value="">{tx('全部关系', 'All relations')}</option>
                  {Object.entries(relationKinds).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label[language]}
                    </option>
                  ))}
                </select>
                <label class="research-timeline-filter">
                  <input
                    type="checkbox"
                    checked={withTimeline}
                    onChange={event => {
                      setWithTimeline(event.currentTarget.checked);
                      setPage(0);
                    }}
                  />
                  {tx('有文献进展', 'With research timeline')}
                </label>

                <button class="community-link" disabled={!filterCount} onClick={reset}>
                  {tx('重置', 'Reset')}
                </button>
              </div>
            )}
            {list.temporary && (
              <p role="status" class="shelf-message">
                {tx(
                  '浏览器未能保存收藏。刷新后本次更改将丢失。',
                  'Browser storage unavailable. Changes last until you reload.',
                )}
              </p>
            )}
            <div
              class={search || (!collecting && filterCount) || shelf === 'saved' ? 'shelf-message' : 'sr-only'}
              role="status"
            >
              {search || (!collecting && filterCount) ? (
                <>
                  {tx('匹配', 'Matches')} {count}
                  {!collecting && field && <span> · {fields[field as keyof typeof fields][language]}</span>}{' '}
                  <button
                    type="button"
                    class="community-link"
                    onClick={() => {
                      setSearch('');
                      if (!collecting) reset();
                    }}
                  >
                    {tx('清除筛选', 'Clear filters')} <Icon name="x" />
                  </button>
                </>
              ) : shelf === 'saved' && !list.temporary ? (
                tx('收藏保存在当前浏览器。', 'Saved in this browser.')
              ) : (
                tx('共', 'Total') + ' ' + count
              )}
            </div>
            {collecting ? (
              <div class="collection-directory">
                {selectedTopics.slice(start, start + pageSize).map(({ topic, problems }) => (
                  <a key={topic.id} href={'#research-topic-' + topic.id} onClick={() => remember(topic.id)}>
                    <span>
                      {problems[0] && fields[problems[0].field][language]} ·{' '}
                      {tx(`${problems.length} 个问题`, `${problems.length} problem${problems.length === 1 ? '' : 's'}`)}
                      <Icon name="arrow-up-right" />
                    </span>
                    <h3>{topic.title[language]}</h3>
                    <div class="research-summary">
                      <Rich inline text={topic.introduction[language]} />
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              rows
                .slice(start, start + pageSize)
                .map(({ item }) => (
                  <ProblemRow key={item.id} item={item} language={language} list={list} remember={remember} />
                ))
            )}
            {!count && (
              <div class="journal-empty">
                <Icon name={shelf === 'saved' && !list.saved.size ? 'bookmark' : 'search'} />
                <h3>
                  {shelf === 'saved' && !list.saved.size
                    ? tx('还没有收藏的问题', 'No saved problems yet')
                    : collecting
                      ? tx('没有匹配的专题', 'No matching collections')
                      : tx('没有匹配的问题', 'No matching problems')}
                </h3>
                {shelf === 'saved' && !list.saved.size && (
                  <p>
                    {tx(
                      '用题目旁的书签，把想继续读的问题留在这里。',
                      'Use the bookmark beside a problem to return to it here.',
                    )}
                  </p>
                )}
                <button
                  type="button"
                  class="community-link"
                  onClick={() => {
                    setSearch('');
                    reset();
                    setShelf('problems');
                  }}
                >
                  {tx('浏览全部问题', 'Browse all problems')}
                  <Icon name="arrow-right" />
                </button>
              </div>
            )}
            {pages > 1 && (
              <nav class="community-pager" aria-label={tx('目录分页', 'Library pages')}>
                <button
                  disabled={currentPage === 0}
                  onClick={() => turnPage(currentPage - 1)}
                  aria-label={tx('上一页', 'Previous page')}
                >
                  <Icon name="arrow-left" />
                </button>
                <span aria-live="polite">
                  {currentPage + 1} / {pages}
                </span>
                <button
                  disabled={currentPage + 1 === pages}
                  onClick={() => turnPage(currentPage + 1)}
                  aria-label={tx('下一页', 'Next page')}
                >
                  <Icon name="arrow-right" />
                </button>
              </nav>
            )}
          </div>
          {!collecting && (shelf !== 'saved' || list.saved.size > 0) && (
            <aside class="journal-areas">
              <h2>{tx('按领域浏览', 'Browse by area')}</h2>
              {areas
                .filter(
                  area =>
                    shelf !== 'saved' || openProblems.some(item => list.saved.has(item.id) && item.field === area.key),
                )
                .filter((area, order) => shelf === 'saved' || expanded || order < 6 || area.key === field)
                .map(area => (
                  <button
                    key={area.key}
                    type="button"
                    aria-pressed={area.key === field}
                    onClick={() => {
                      setField(field === area.key ? '' : area.key);
                      setPage(0);
                      returnToIndex();
                    }}
                  >
                    {area.label[language]}
                    <span>
                      {shelf === 'saved'
                        ? openProblems.filter(item => list.saved.has(item.id) && item.field === area.key).length
                        : area.total}
                    </span>
                  </button>
                ))}
              {shelf === 'problems' && (
                <button
                  class="expand-areas"
                  type="button"
                  aria-expanded={expanded}
                  onClick={event => {
                    if (expanded) event.currentTarget.parentElement?.scrollIntoView({ block: 'nearest' });
                    setExpanded(!expanded);
                  }}
                >
                  {expanded ? tx('收起', 'Show less') : tx(`全部 ${areas.length} 个领域`, `All ${areas.length} areas`)}
                  <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
                </button>
              )}
            </aside>
          )}
        </div>
      </section>
    </>
  );
}

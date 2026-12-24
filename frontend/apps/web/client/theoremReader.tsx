import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ResearchProjectDetail, ResearchStatementVersion } from '../researchProjectTypes';
import { locale, localeTag } from '../i18nLocale';
import { publicTopics, isP057 } from './theoremParticipation';
import { ChipGuide } from './P057Guide';
import { Conjecture, P057Progress, P057Example, ReviewNotes, References } from './p057Reading';
import { NoteDownload, BibTeXDownload } from './p057Materials';
import { ReaderCollaboration, CopyLink } from './ReaderCollaboration';
import { workHash } from './readerThreads';
import { RichProse } from './richText';
import { ReadingGuide } from './ReaderGuide';
import { readingOutline } from './readingGuide';

const en = locale === 'en';
const languageNames = { zh: '中文', en: 'English' };
const tr = (zh: string, english: string) => (en ? english : zh);
const lineHash = /^#L([1-9]\d*)$/;

export function isReadingRoute(query: URLSearchParams) {
  return (
    !Array.from(query.keys()).some(key => !['id', 'lang', 'collection', 'view', 'version'].includes(key)) &&
    ((!query.has('view') && !query.has('version')) || query.get('view') === 'read') &&
    (!location.hash ||
      [
        '#guide',
        '#explanations',
        '#claim',
        '#gap',
        '#example',
        '#lean',
        '#references',
        '#cite',
        '#collaborate',
        '#roadmap',
        '#lemmas',
      ].includes(location.hash) ||
      workHash.test(location.hash) ||
      lineHash.test(location.hash))
  );
}

function Contents({ sections }: { sections: [string, string][] }) {
  const [current, setCurrent] = useState(sections[0]![0]);
  useEffect(() => {
    const elements = sections.map(([id]) => document.getElementById(id)!);
    function position() {
      const active = elements.filter(el => el.getBoundingClientRect().top <= 155).at(-1);
      const end = document.documentElement.getBoundingClientRect().bottom <= innerHeight + 1;
      setCurrent((end ? elements.at(-1) : active)?.id ?? sections[0]![0]);
    }
    position();
    document.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    return () => {
      document.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
    };
  }, [sections]);
  return (
    <nav aria-label={tr('本文目录', 'On this page')}>
      {sections.map(([id, title]) => (
        <a href={'#' + id} key={id} aria-current={current === id ? 'location' : undefined}>
          {title}
        </a>
      ))}
    </nav>
  );
}

function SourceCode({ version }: { version: ResearchStatementVersion }) {
  const file = useRef<HTMLDetailsElement>(null);
  const code = useRef<HTMLPreElement>(null);
  const [reviewLine, setReviewLine] = useState<number>();
  const lines = version.source.split('\n');
  const name = version.targets?.[0]?.proofPath?.split('/').at(-1) || 'Main.lean';
  const [download, setDownload] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(new Blob([version.source], { type: 'text/plain;charset=utf-8' }));
    setDownload(url);
    return () => URL.revokeObjectURL(url);
  }, [version.source]);
  useLayoutEffect(() => {
    const revealLine = () => {
      code.current?.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const number = Number(location.hash.match(lineHash)?.[1]);
      setReviewLine(number && number <= lines.length ? number : undefined);
      if (!number || number > lines.length || !file.current || !code.current) return;
      file.current.open = true;
      const row = document.getElementById('L' + number);
      if (!row) return;
      row.setAttribute('aria-current', 'location');
      file.current.scrollIntoView({ block: 'start' });
      code.current.scrollTop = row.offsetTop - 40;
      code.current.scrollLeft = 0;
      code.current.focus({ preventScroll: true });
    };
    revealLine();
    window.addEventListener('hashchange', revealLine);
    return () => window.removeEventListener('hashchange', revealLine);
  }, [lines.length]);
  return (
    <div class="reader-source">
      <div class="reader-file">
        <strong>{name}</strong>
        <span>
          {lines.length} {tr('行', 'lines')}
        </span>
        {reviewLine && (
          <a href={'#work-L' + reviewLine}>
            {tr('讨论', 'Discuss')} L{reviewLine}
          </a>
        )}
        {download && (
          <a download={name} href={download}>
            {tr('下载源码', 'Download source')} ↓
          </a>
        )}
      </div>
      <details
        ref={file}
        onToggle={event => {
          if (!event.currentTarget.open && lineHash.test(location.hash))
            history.replaceState(history.state, '', '#lean');
        }}
      >
        <summary>{tr('浏览完整源码', 'Browse source')}</summary>
        <pre tabIndex={0} aria-label={name} ref={code}>
          {lines.map((text, i) => (
            <span id={'L' + (i + 1)} key={i}>
              <a aria-label={tr('第 ' + (i + 1) + ' 行', 'Line ' + (i + 1))} href={'#L' + (i + 1)}>
                {i + 1}
              </a>
              {text}
              {'\n'}
            </span>
          ))}
        </pre>
      </details>
    </div>
  );
}

export function TheoremReader({
  project,
  version,
  refresh,
}: {
  refresh: (id: string) => Promise<ResearchProjectDetail | undefined>;
  project: ResearchProjectDetail;
  version: ResearchStatementVersion;
}) {
  const p057 = isP057(version);
  const topics = publicTopics(project, version, en);
  const outline = useMemo(() => (p057 ? [] : readingOutline(version)), [version]);
  const versionLink = (view: 'workspace' | 'read') =>
    new URL(
      'theorems.html?' + new URLSearchParams({ lang: locale, id: project.id, view, version: version.id }),
      location.href,
    );
  const workspace = versionLink('workspace').href;
  const permalink = versionLink('read').href;
  const otherLanguage = versionLink('read');
  otherLanguage.searchParams.set('lang', en ? 'zh' : 'en');
  const title = p057 ? tr('有限图上的 Baker 猜想', 'Baker’s gonality conjecture for finite graphs') : project.title;
  const index = project.versions.indexOf(version) + 1;
  const sections: [string, string][] = [];
  sections.push(['guide', p057 ? tr('三角图', 'Triangle') : tr('题目导读', 'Question')]);
  if (p057)
    sections.push(
      ['claim', tr('猜想', 'Conjecture')],
      ['example', tr('38 个点的算例', '38-vertex example')],
      ['gap', tr('证明难点', 'Proof gap')],
    );
  sections.push(
    ['explanations', tr('协作讲解', 'Explanations')],
    ['lemmas', tr('引理', 'Lemmas')],
    ['roadmap', tr('路线图', 'Roadmap')],
  );
  if (version.source) sections.push(['lean', tr('Lean 核验', 'Lean')]);
  if (p057) sections.push(['references', tr('文献', 'Sources')]);
  sections.push(['cite', tr('引用', 'Cite')]);
  useLayoutEffect(() => {
    document.title = title + ' · HuggingMath';
    document.documentElement.lang = localeTag;
    if (location.hash && !lineHash.test(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [title]);
  return (
    <>
      <header class="reader-top">
        <div>
          <a class="brand" href={'theorems.html?collection=research&lang=' + locale}>
            <img src="assets/mark.svg" alt="" width="25" height="25" />
            <span>
              Hugging<span class="brand-os">Math</span>
            </span>
          </a>
          <a
            href={otherLanguage.href}
            lang={en ? 'zh' : 'en'}
            onClick={event => {
              event.currentTarget.hash = location.hash;
            }}
          >
            {languageNames[en ? 'zh' : 'en']}
          </a>
          <a href={workspace}>{tr('协作空间', 'Workspace')} ↗</a>
        </div>
      </header>
      <div class="reader-layout">
        <header class="reader-title">
          <div class="reader-kicker">
            {p057 ? (
              <>
                LPBench P057 <span>·</span> {tr('图论', 'Graph theory')} <span>·</span> {tr('开放问题', 'Open problem')}
              </>
            ) : (
              project.fields.join(' · ')
            )}
          </div>
          <h1>{title}</h1>
          {p057 && !en && (
            <p class="reader-original" lang="en">
              Baker’s gonality conjecture for finite graphs
            </p>
          )}
          <div class="reader-byline">
            {tr('分享者', 'Shared by')} {project.owner.displayName} <span>·</span> v{index} <span>·</span>{' '}
            <time dateTime={version.createdAt}>
              {new Intl.DateTimeFormat(localeTag, { year: 'numeric', month: 'short', day: 'numeric' }).format(
                new Date(version.createdAt),
              )}
            </time>
          </div>
          <div class="reader-links reader-downloads">
            {p057 && <NoteDownload />}
            <CopyLink url={permalink} />
            <a href="#cite">{tr('引用', 'Cite')}</a>
          </div>
        </header>
        <aside>
          <Contents sections={sections} />
          <div class="reader-tools">
            <a
              class="button button-primary"
              href="#collaborate"
              onClick={event => {
                const field = document.querySelector<HTMLTextAreaElement>('.quick-comment textarea:not([readonly])');
                if (!field) return;
                event.preventDefault();
                field.focus({ preventScroll: true });
                field.closest('form')?.scrollIntoView({ block: 'center' });
              }}
            >
              {tr('写留言', 'Comment')}
            </a>
            <button type="button" onClick={() => window.print()}>
              {tr('打印此页', 'Print this page')}
            </button>
          </div>
        </aside>
        <article>
          {!p057 && <ReadingGuide project={project} version={version} outline={outline} />}
          {p057 && (
            <>
              <ChipGuide />
              <section id="claim">
                <h2>{tr('换一张图，需要多少枚筹码？', 'How many chips suffice on an arbitrary graph?')}</h2>
                <Conjecture />
                {version.assumptions?.length ? (
                  <>
                    <h3>{tr('前提与假设', 'Assumptions')}</h3>
                    {version.assumptions.map(item => (
                      <RichProse text={item} />
                    ))}
                  </>
                ) : null}
              </section>
              <P057Example topics={topics} />
              <P057Progress topics={topics} />
            </>
          )}
          <ReaderCollaboration
            project={project}
            version={version}
            outline={outline}
            permalink={permalink}
            refresh={refresh}
          />
          {version.source && (
            <section id="lean">
              <h2>{tr('Lean 核验', 'Lean verification')}</h2>
              {p057 && <ReviewNotes />}
              <SourceCode version={version} />
              <a class="reader-action" href="#work-lean">
                {tr('反馈 Lean 检查结果', 'Report a Lean check')} →
              </a>
            </section>
          )}
          {p057 && <References />}
          <section id="cite">
            <h2>{tr('引用此版本', 'Cite this version')}</h2>
            <p>
              {version.author.displayName} ({new Date(version.createdAt).getUTCFullYear()}).{' '}
              <i>{p057 ? 'Baker’s gonality conjecture for finite graphs' : title}</i>. {p057 && 'LPBench P057, '}v
              {index}. HuggingMath.
            </p>
            <div class="reader-links">
              <a href={permalink}>
                {tr('版本链接', 'Permalink')} · v{index}
              </a>
              {p057 && <BibTeXDownload />}
            </div>
          </section>
          <footer>
            <a href="#work-discussion">{tr('讨论这道题', 'Discuss the problem')} →</a>
            <a href="#claim">{tr('回到命题', 'Statement')} ↑</a>
          </footer>
        </article>
      </div>
    </>
  );
}

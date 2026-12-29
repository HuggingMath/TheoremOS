import { useEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import type { WebExplainAnswer, WebSession } from '../shared';
import type { CheckStep } from './informalProof';
import type { ChatProvider } from './ui/ChatWorkspace';
import { Icon } from './ui/Icon';
import { Rich } from './richText';
import { examplePaper, exampleHints } from './readingExample';
import { fromArxiv, pdfPaper, texPaper } from './readingFiles';
import { type Manuscript, type Excerpt, references, sectionTitle, sourceMarker } from './readingSource';
import { blankNotes, listBooks, savePaper, forgetPaper, library, type Book, type PageNotes } from './readingLibrary';
import { ReadingAssistant, type AskAction } from './ReadingAssistant';
import { NotebookEntry } from './NotebookEntry';
import { citation, noteHref } from './derivationNotebook';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
export type ReadingAccess = {
  owner: string;
  csrf: string;
  account?: boolean;
  providers: ChatProvider[];
  proofReading?: WebSession['proofReading'];
  providerId: string;
  model: string;
  hasKey: boolean;
  checkStep?: CheckStep;
  ask(data: Record<string, unknown>, signal: AbortSignal): Promise<WebExplainAnswer>;
  research(statement: string): void;
};
const modes = [
  ['solve', 'square-pen', tx('解题', 'Solve')],
  ['proof', 'file-code-2', tx('读证明', 'Read proofs')],
  ['read', 'book-open', tx('读论文', 'Read papers')],
  ['discuss', 'message-square', tx('讨论', 'Discuss')],
] as const;
const url = (mode: string, id?: string) =>
  '?' + new URLSearchParams({ lang: locale, ...(mode === 'solve' ? {} : { mode }), ...(id ? { paper: id } : {}) });
export function WorkModes({ mode }: { mode: string }) {
  return (
    <nav class="work-modes" aria-label={tx('工作方式', 'Workspace mode')}>
      {modes.map(([id, icon, label]) => (
        <a key={id} aria-current={mode === id ? 'page' : undefined} href={url(id)}>
          <Icon name={icon} />
          {label}
        </a>
      ))}
    </nav>
  );
}

export function WorkModeGuide({ section }: { section: 'proof' | 'start' }) {
  return (
    <a class="work-mode-guide" href={'guide.html?lang=' + locale + '#' + section} target="_blank" rel="noopener">
      {tx('使用步骤', 'Step-by-step guide')}
    </a>
  );
}

const failure = (e: unknown) => (e instanceof Error ? e.message : tx('操作失败，请重试。', 'Try again.'));
const storageError = tx('浏览器无法保存，请检查本地存储空间。', 'Check available browser storage.');

function ImportPaper({ access }: { access: ReadingAccess }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [source, setSource] = useState('');
  const [paste, setPaste] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void listBooks(access.owner)
      .then(items => setBooks(items.sort((a, b) => b.time - a.time)))
      .catch(() => setError(storageError));
  }, [access.owner]);
  async function open(file?: File) {
    if (busy) return;
    setBusy(tx('正在读取文稿…', 'Opening manuscript…'));
    setError('');
    try {
      let paper: Manuscript;
      if (file) {
        if (file.type === 'application/pdf' || /\.pdf$/iu.test(file.name))
          paper = await pdfPaper(file, file.name, setBusy);
        else if (/\.(tex|txt|latex|md)$/iu.test(file.name) && file.size <= 6_000_000)
          paper = texPaper(await file.text(), file.name);
        else throw new Error(tx('请上传 PDF 或 LaTeX 文稿。', 'Choose PDF or LaTeX.'));
      } else if (paste) paper = texPaper(source, tx('粘贴的文稿', 'Pasted manuscript'));
      else paper = await fromArxiv(source, access.csrf, setBusy);
      const id = crypto.randomUUID();
      await savePaper(access.owner, id, paper);
      location.assign(url('read', id));
    } catch (e) {
      setError(failure(e));
      setBusy('');
    }
  }
  return (
    <div class="reader-landing">
      <WorkModes mode="read" />
      <h1>{tx('今天读哪篇论文？', 'What are you reading?')}</h1>
      <div class="reader-import">
        <input
          type="file"
          hidden
          ref={input}
          accept=".pdf,.tex,.latex,.txt,.md"
          aria-label={tx('上传论文', 'Upload manuscript')}
          onChange={e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void open(file);
          }}
        />
        <button
          type="button"
          class="reader-drop"
          disabled={!!busy}
          data-drag={drag}
          onDragOver={e => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => {
            e.preventDefault();
            setDrag(false);
            const file = e.dataTransfer?.files[0];
            if (file) void open(file);
          }}
          onClick={() => input.current?.click()}
        >
          <Icon name="file-plus" />
          <strong>{busy || tx('选择文件或拖放到这里', 'Choose or drop a file')}</strong>
          <small>PDF · LaTeX · Markdown</small>
        </button>
        <form
          onSubmit={e => {
            e.preventDefault();
            void open();
          }}
        >
          <div class="reader-inline">
            <button
              type="button"
              aria-pressed={!paste}
              onClick={() => {
                setSource('');
                setPaste(false);
              }}
            >
              arXiv
            </button>
            <button
              type="button"
              aria-pressed={paste}
              onClick={() => {
                setSource('');
                setPaste(true);
              }}
            >
              {tx('粘贴原文', 'Paste text')}
            </button>
          </div>
          <div class="reader-import-field">
            {paste ? (
              <textarea
                rows={5}
                value={source}
                placeholder={tx('输入 LaTeX、定理或证明片段', 'Paste TeX or a proof excerpt')}
                onInput={e => setSource(e.currentTarget.value)}
              />
            ) : (
              <input
                value={source}
                placeholder={tx('arXiv 编号或链接', 'arXiv ID or URL')}
                onInput={e => setSource(e.currentTarget.value)}
              />
            )}
            <button type="submit" class="reader-primary" disabled={!source.trim() || !!busy}>
              {tx('导入', 'Import')}
              <Icon name="arrow-right" />
            </button>
          </div>
        </form>
      </div>
      {error && <p role="alert">{error}</p>}
      <a class="reader-sample" href={url('read', 'bessel')}>
        <Icon name="book-open" />
        {tx('试读示例 · 正交投影与贝塞尔不等式', 'Try a sample · Bessel’s inequality')}
        <Icon name="arrow-right" />
      </a>
      {books.length > 0 && (
        <section class="reader-books">
          <h2>{tx('本机文稿', 'On this device')}</h2>
          {books.map(book => (
            <div key={book.id}>
              <a href={url('read', book.id)}>{book.title}</a>
              <button
                title={tx('删除本机文稿和笔记', 'Remove local copy and notes')}
                onClick={async () => {
                  if (
                    !confirm(
                      tx('删除这篇本机文稿和对应的笔记与讨论？', 'Delete the local manuscript, notes and discussion?'),
                    )
                  )
                    return;
                  try {
                    await forgetPaper(access.owner, book.id);
                    setBooks(items => items.filter(b => b.id !== book.id));
                  } catch {
                    setError(storageError);
                  }
                }}
              >
                <Icon name="trash-2" />
              </button>
            </div>
          ))}
        </section>
      )}
      <small class="reader-privacy">
        {tx(
          '文稿保存在此浏览器。使用 AI 时，相关内容会发送到所选模型。',
          'Manuscripts stay in this browser. AI requests send relevant content to your model.',
        )}
      </small>
    </div>
  );
}

export function ReadingRoom({ access, mode }: { access: ReadingAccess; mode: 'read' | 'discuss' }) {
  const params = new URLSearchParams(location.search);
  const id = mode === 'discuss' ? 'discussion' : params.get('paper');
  const notebook = params.get('notebook');
  const [paper, setPaper] = useState<Manuscript>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!id || mode === 'discuss') return;
    if (id === 'bessel') {
      setPaper(examplePaper(locale));
      return;
    }
    let cancelled = false;
    void library<Manuscript | undefined>(false, tx => tx.objectStore('texts').get([access.owner, id]))
      .then(value => {
        if (cancelled) return;
        if (value) setPaper(value);
        else setError(tx('此浏览器中没有这篇文稿。', 'Manuscript unavailable in this browser.'));
      })
      .catch(() => setError(storageError));
    return () => {
      cancelled = true;
    };
  }, [id, access.owner, mode]);
  return (
    <div class="reading-room">
      {!id ? (
        <ImportPaper access={access} />
      ) : mode === 'discuss' || paper ? (
        <Study key={id} id={id} paper={paper} access={access} />
      ) : (
        <div class="reader-landing">
          <WorkModes mode={mode} />
          <p role="status">{error || tx('正在读取…', 'Loading…')}</p>
          {error && notebook && (
            <a href={noteHref(notebook, locale) + (params.get('from') === 'notebooks' ? '&from=notebooks' : '')}>
              {tx('单独打开推导本', 'Open notebook on its own')}
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function Original({
  paper,
  anchor,
  close,
  ask,
}: {
  paper: Manuscript;
  anchor: Excerpt;
  close: () => void;
  ask: (text: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pdf, setPdf] = useState('');
  const [position, setPosition] = useState(paper.pdf ? anchor.page : anchor.line);
  const [selection, setSelection] = useState('');
  useEffect(() => {
    dialog.current?.showModal();
    if (!paper.pdf) return;
    const blob = URL.createObjectURL(paper.pdf);
    setPdf(blob);
    return () => URL.revokeObjectURL(blob);
  }, [paper]);
  useEffect(() => {
    setSelection('');
    if (paper.pdf) dialog.current?.scrollTo(0, 0);
    else dialog.current?.querySelector('mark')?.scrollIntoView({ block: 'center' });
  }, [position, paper]);
  const source = paper.pdf ? paper.pages[position - 1]! : paper.pages[0]!;
  const lines = source.split('\n');
  const offset = paper.pdf ? 1 : Math.max(1, position - 35);
  const total = paper.pdf ? paper.pages.length : lines.length;
  const step = paper.pdf ? 1 : 80;
  const marker = paper.pdf ? 'p. ' : 'L. ';
  return (
    <dialog class="reader-original" ref={dialog} onClose={close}>
      <header>
        <strong>{tx('对照原文', 'Original')}</strong>
        <button
          disabled={position === 1}
          aria-label={tx('向前翻', 'Previous')}
          onClick={() => setPosition(Math.max(1, position - step))}
        >
          <Icon name="arrow-left" />
        </button>
        <label>
          {marker}
          <input
            type="number"
            min={1}
            max={total}
            value={position}
            aria-label={paper.pdf ? tx('页码', 'Page') : tx('行号', 'Line')}
            onChange={e => {
              const n = e.currentTarget.valueAsNumber;
              if (Number.isInteger(n) && n >= 1 && n <= total) setPosition(n);
              else e.currentTarget.value = String(position);
            }}
          />{' '}
          / {total}
        </label>
        <button
          disabled={position === total}
          aria-label={tx('向后翻', 'Next')}
          onClick={() => setPosition(Math.min(total, position + step))}
        >
          <Icon name="arrow-right" />
        </button>
        <button
          disabled={!selection}
          onClick={() => {
            dialog.current?.close();
            ask(tx('请解释这段原文', 'Explain this passage') + ' [' + marker + position + '] ' + selection);
          }}
        >
          {tx('追问选段', 'Ask about selection')}
        </button>
        {pdf && (
          <a href={pdf + '#page=' + position} target="_blank" rel="noopener noreferrer">
            {tx('打开 PDF', 'Open PDF')} ↗
          </a>
        )}
        <button aria-label={tx('关闭原文', 'Close original')} onClick={() => dialog.current?.close()}>
          <Icon name="x" />
        </button>
      </header>
      <pre onPointerUp={() => setSelection(window.getSelection()?.toString().trim().slice(0, 8000) || '')}>
        {lines.slice(offset - 1, paper.pdf ? undefined : position + 65).map((line, i) => {
          const n = i + offset;
          return (
            <div key={n}>
              <span>{n}</span>
              {!paper.pdf && n === position ? <mark>{line || ' '}</mark> : line}
            </div>
          );
        })}
      </pre>
    </dialog>
  );
}

const labels: Record<string, string> = {
  reading: tx('阅读中', 'Reading'),
  question: tx('有疑问', 'Questions'),
  pending: tx('待推导', 'To derive'),
  understood: tx('已理解', 'Understood'),
  derived: tx('已自行推导', 'Derived by me'),
};
const translateTitle = (title: string) => sectionTitle(title, locale);

function Study({ access, paper, id }: { access: ReadingAccess; paper?: Manuscript; id: string }) {
  const demo = id === 'bessel';
  const [index, setIndex] = useState(() => {
    const raw = Number(new URLSearchParams(location.search).get('section'));
    if (Number.isInteger(raw) && paper?.sections[raw - 1]) return raw - 1;
    return demo ? 1 : Math.max(0, paper?.sections.findIndex(section => /^(Theorem|定理)/iu.test(section.title)) ?? 0);
  });
  const [notes, setNotes] = useState<Record<number, PageNotes>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [practiceStart, setPracticeStart] = useState<number>();
  const practice = practiceStart !== undefined;
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [hints, setHints] = useState(0);
  const [original, setOriginal] = useState<Excerpt>();
  const [action, setAction] = useState<AskAction>();
  const [asking, setAsking] = useState(false);
  const [activeStep, setActiveStep] = useState<number>();
  const [settings, setSettings] = useState({ providerId: '', model: '', key: '' });
  const [query, setQuery] = useState('');
  const section = paper?.sections[index];
  const saved = notes[index] ?? blankNotes();
  const notesRef = useRef(notes);
  const assistantInput = useRef<HTMLTextAreaElement>(null);
  const practiceInput = useRef<HTMLTextAreaElement>(null);
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let live = true;
    void library<{ index: number; value: PageNotes }[]>(false, tx =>
      tx.objectStore('notes').getAll(IDBKeyRange.bound([access.owner, id], [access.owner, id, []])),
    )
      .then(records => {
        if (!live) return;
        notesRef.current = Object.fromEntries(records.map(item => [item.index, item.value]));
        setNotes(notesRef.current);
      })
      .catch(() => setError(storageError))
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, [access.owner, id]);
  function update(change: Partial<PageNotes>) {
    const value = { ...(notesRef.current[index] ?? blankNotes()), ...change };
    notesRef.current = { ...notesRef.current, [index]: value };
    setNotes(notesRef.current);
    writes.current = writes.current
      .then(async () => {
        await library(true, tx => tx.objectStore('notes').put({ index, value }, [access.owner, id, index]));
      })
      .catch(() => setError(storageError));
  }
  function choose(i: number) {
    if (i === index) return;
    setAsking(false);
    setIndex(i);
    setAction(undefined);
    setPracticeStart(undefined);
    setHints(0);
    setActiveStep(undefined);
    const link = new URL(location.href);
    link.searchParams.set('section', String(i + 1));
    history.replaceState(history.state, '', link);
    requestAnimationFrame(() => document.getElementById('reading-text')?.scrollIntoView({ block: 'start' }));
  }
  function prompt(next: AskAction, step?: number) {
    if (asking) return;
    setActiveStep(step);
    setAction(next);
    requestAnimationFrame(() => document.getElementById('reading-assistant')?.scrollIntoView({ block: 'nearest' }));
  }
  const assistant = (
    <ReadingAssistant
      key={index}
      bookId={id}
      input={assistantInput}
      sectionIndex={index}
      access={access}
      paper={paper}
      section={section}
      step={activeStep}
      clearStep={() => setActiveStep(undefined)}
      openSource={setOriginal}
      notes={saved}
      update={update}
      settings={settings}
      onSettings={setSettings}
      action={action}
      practice={practice}
      turns={practice ? saved.turns.slice(practiceStart) : saved.turns}
      onPending={setAsking}
      sampleGuide={demo && index === 1}
    />
  );
  if (!ready) return <p role="status">{tx('正在读取笔记…', 'Opening notes…')}</p>;
  if (!paper || !section)
    return (
      <div class="reader-standalone">
        <WorkModes mode="discuss" />
        {error && <p role="alert">{error}</p>}
        {assistant}
      </div>
    );
  const title = translateTitle(section.title);
  const dependencies = references(paper, section);
  const levels = Object.values(notes).filter(n => n.level === 'derived' || n.level === 'understood').length;
  const steps = section.proof;
  const sampleHints = demo ? exampleHints[index]?.map(hint => hint[locale]) : undefined;
  const reveal = () => {
    setPracticeStart(practice ? undefined : saved.turns.length);
    setVisibleSteps(0);
    setHints(0);
    setAction({ kind: 'question', text: '' });
    setActiveStep(undefined);
  };
  const showSource = (part: Excerpt) => (
    <button class="reader-marker" onClick={() => setOriginal(part)} title={tx('对照原文', 'Original passage')}>
      {sourceMarker(paper, part)} <Icon name="arrow-up-right" />
    </button>
  );
  return (
    <>
      <header class="reader-header">
        <a href={url('read')}>
          <Icon name="arrow-left" />
          {tx('我的文稿', 'Papers')}
        </a>
        <span>{paper.title}</span>
        <button class="reader-primary" onClick={() => access.research(section.statement.text)}>
          <Icon name="git-branch" />
          {tx('基于定理研究', 'Study theorem')}
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div class="reader-layout">
        <aside class="reader-outline">
          <h2>{tx('论文结构', 'Outline')}</h2>
          <div class="reader-progress">
            <span>{tx('已理解', 'Understood')}</span>
            <span>
              {levels} / {paper.sections.length}
            </span>
          </div>
          <progress max={paper.sections.length} value={levels} />
          <button
            class="reader-summary"
            disabled={asking || practice}
            onClick={() =>
              prompt({
                kind: 'outline',
                text: tx(
                  '总结核心定理、假设、证明主线和依赖引理，标注出处。',
                  'Summarize the main theorems, hypotheses, proofs and dependencies with sources.',
                ),
              })
            }
          >
            <Icon name="list-tree" />
            {tx('AI 梳理论文', 'AI overview')}
          </button>
          {paper.sections.length > 6 && (
            <input
              type="search"
              placeholder={tx('查找定理或引理', 'Find a theorem')}
              value={query}
              onInput={e => setQuery(e.currentTarget.value)}
            />
          )}
          <nav>
            {paper.sections.map((item, i) => {
              if (
                query &&
                !(translateTitle(item.title) + ' ' + item.statement.text).toLowerCase().includes(query.toLowerCase())
              )
                return null;
              const level = notes[i]?.level;
              return (
                <button key={i} aria-current={i === index ? 'location' : undefined} onClick={() => choose(i)}>
                  <Icon
                    name={
                      level === 'derived' || level === 'understood'
                        ? 'circle-check'
                        : level === 'question'
                          ? 'circle-help'
                          : i === index
                            ? 'circle-dot'
                            : 'circle'
                    }
                  />
                  <span>
                    {translateTitle(item.title)}
                    {item.title.match(/^(p|L)\./u) && <small>{item.statement.text.slice(0, 48)}</small>}
                  </span>
                </button>
              );
            })}
          </nav>
          {paper.arxiv && (
            <a href={'https://arxiv.org/abs/' + paper.arxiv} target="_blank" rel="noopener noreferrer">
              arXiv · {paper.arxiv} ↗
            </a>
          )}
        </aside>
        <article
          id="reading-text"
          class="reader-text"
          onClick={e => {
            if (!(e.target instanceof Element) || !window.getSelection()?.isCollapsed) return;
            const formula = e.target.closest<HTMLElement>('.math[title]');
            if (!formula) return;
            const step = formula.closest<HTMLElement>('[data-step]')?.dataset.step;
            prompt(
              {
                kind: 'question',
                text:
                  tx('请解释这个公式的含义和推导过程。', 'Explain this formula and its derivation.') +
                  '\n$' +
                  formula.title +
                  '$',
              },
              step === undefined ? undefined : Number(step),
            );
          }}
        >
          <div class="reader-section-line">
            <span>
              {demo
                ? tx('示例讲义', 'Sample note')
                : paper.pdf
                  ? tx('PDF 文本', 'PDF text')
                  : tx('原文摘录', 'Source excerpt')}
            </span>
            <select
              aria-label={tx('我的理解进度', 'My understanding')}
              value={saved.level}
              onChange={e => update({ level: e.currentTarget.value })}
            >
              {Object.entries(labels).map(([key, text]) => (
                <option value={key} key={key}>
                  {text}
                </option>
              ))}
            </select>
          </div>
          <h1>{title}</h1>
          <div class="reader-statement">
            <Rich text={section.statement.text} />
            {showSource(section.statement)}
          </div>
          {dependencies.length > 0 && (
            <div class="reader-deps">
              <Icon name="network" />
              {tx('用到', 'Uses')}{' '}
              {dependencies.map(item => (
                <button key={item.title} onClick={() => choose(paper.sections.indexOf(item))}>
                  {translateTitle(item.title)}
                </button>
              ))}
            </div>
          )}
          <div class="reader-proof-heading">
            <h2>
              {practice ? tx('自己推导', 'Your derivation') : steps.length ? tx('证明', 'Proof') : tx('推导', 'Derive')}
            </h2>
            <button onClick={reveal} disabled={asking}>
              <Icon name={practice ? 'eye' : 'square-pen'} />
              {practice ? tx('结束练习', 'End practice') : tx('自己推导', 'Try it yourself')}
            </button>
          </div>
          {practice ? (
            <div class="reader-practice">
              <p>
                {tx(
                  '先在纸上推导。可在下方粘贴照片，或写下步骤后打开「手写推导」逐行检查。',
                  'Paste a photo or type your steps below, then open Handwriting to check individual lines.',
                )}
              </p>
              {steps.slice(0, visibleSteps).map((step, i) => (
                <div key={i} class="reader-uncovered">
                  <strong>{tx(`原文第 ${i + 1} 步`, `Source step ${i + 1}`)}</strong> {showSource(step)}
                  <div>
                    <Rich text={step.text} />
                  </div>
                </div>
              ))}
              <textarea
                rows={6}
                ref={practiceInput}
                maxLength={11000}
                placeholder={tx('我的推导，支持 TeX…', 'Your argument, including TeX…')}
                value={saved.draft}
                onInput={e => update({ draft: e.currentTarget.value })}
              />
              {sampleHints?.slice(0, hints).map((hint, i) => (
                <p key={hint}>
                  {tx('提示', 'Hint')} {i + 1} <Rich text={hint} />
                </p>
              ))}
              <div class="reader-inline">
                <button
                  disabled={hints >= 3 || asking}
                  onClick={() => {
                    setHints(hints + 1);
                    if (!sampleHints)
                      prompt({
                        kind: 'hint',
                        text: [
                          tx('只提示应考虑的工具。', 'Suggest one tool.'),
                          tx('只提示证明的关键中间目标。', 'Suggest one intermediate goal.'),
                          tx(
                            '提示下一步具体操作，保留结论。',
                            'Give the next calculation, leaving the conclusion to me.',
                          ),
                        ][hints]!,
                      });
                  }}
                >
                  {tx('提示', 'Hint')} {Math.min(3, hints + 1)}/3
                </button>
                <NotebookEntry
                  access={access}
                  input={practiceInput}
                  otherInput={assistantInput}
                  disabled={asking}
                  settings={settings}
                  onSettings={setSettings}
                  context={{
                    scope: 'read:' + id + ':' + index,
                    title: section.title,
                    problem: section.statement.text,
                    initial: saved.draft,
                    source: citation(id, paper, index),
                  }}
                  insertLimit={11000}
                  insert={draft => update({ draft })}
                />
                {visibleSteps < steps.length && (
                  <button onClick={() => setVisibleSteps(visibleSteps + 1)}>
                    {tx(`看原文第 ${visibleSteps + 1} 步`, `Reveal step ${visibleSteps + 1}`)}
                  </button>
                )}
              </div>
            </div>
          ) : steps.length ? (
            <ol class="reader-steps">
              {steps.map((step, i) => (
                <li key={i} data-step={i} data-selected={activeStep === i}>
                  <div class="reader-step-body">
                    <Rich text={step.text} />
                  </div>
                  <div class="reader-step-links">
                    {showSource(step)}
                    <button
                      disabled={asking}
                      onClick={() => {
                        prompt(
                          {
                            kind: 'question',
                            text: tx(
                              '解释这一步，并指出所用引理的条件。',
                              'Explain this step and the hypotheses it uses.',
                            ),
                          },
                          i,
                        );
                      }}
                    >
                      <Icon name="message-square" />
                      {tx('解释这一步', 'Explain')}
                    </button>
                    <button
                      disabled={asking}
                      onClick={() => {
                        prompt(
                          {
                            kind: 'question',
                            text: tx('逐行展开这一步省略的计算和推理。', 'Fill in the omitted reasoning line by line.'),
                          },
                          i,
                        );
                      }}
                    >
                      {tx('展开推导', 'Expand')}
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p>{tx('这段原文没有识别出独立的证明段落。', 'No separate proof paragraph detected.')}</p>
          )}
          {index + 1 < paper.sections.length && (
            <button class="reader-next" onClick={() => choose(index + 1)}>
              {translateTitle(paper.sections[index + 1]!.title)}
              <Icon name="arrow-right" />
            </button>
          )}
        </article>
        {assistant}
      </div>
      {original && (
        <Original
          paper={paper}
          anchor={original}
          close={() => setOriginal(undefined)}
          ask={text => prompt({ kind: 'question', text })}
        />
      )}
    </>
  );
}

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18nLocale';
import { proofReadingMaxBytes } from '../shared';
import {
  positionFiles,
  projectPageSize,
  projectPosition,
  type ProjectPosition,
  type ProjectSearchResult,
} from './proofProjectSearch';
import { projectSuggestions, type GitHubLeanProject, type LocalLeanProject } from './leanProject';
import { assembleProof, MissingProofModules, type MissingModule } from './proofProject';
import { ProofTargetPicker } from './ProofTargetPicker';
import {
  parsePreviewRange,
  previewLines,
  previewPageSize,
  selectedTarget,
  targetForRange,
  type ProofRange,
  type ProofTarget,
} from './proofImport';
import { useProofIndex } from './useProofIndex';
import { Icon } from './ui/Icon';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);

type Props = {
  project: LocalLeanProject | GitHubLeanProject;
  initialTarget?: string;
  onImport(proof: string, path: string, target: string): void;
  onClose(): void;
};

export function ProofProjectDialog({ project: original, initialTarget = '', onImport, onClose }: Props) {
  const [additions, setAdditions] = useState<{ path: string; project: LocalLeanProject }[]>([]);
  const last = additions.at(-1);
  const project = last?.project ?? original;
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [byTheorem, setByTheorem] = useState(false);
  const [chosen, setChosen] = useState(initialTarget);
  const [path, setPath] = useState(project.targets.length === 1 ? project.targets[0]! : '');
  const [preview, setPreview] = useState<ReturnType<typeof assembleProof>>();
  const [error, setError] = useState<Error>();
  const [attempt, setAttempt] = useState(0);
  const github = 'revision' in project ? project : undefined;
  const [position, setPosition] = useState<ProjectPosition>();
  const range = github?.range ?? position?.range;
  const { targets, pending, lines, linked, offsets, owners } = useProofIndex(preview?.source ?? '', range);
  const target = range && !chosen && !linked ? undefined : selectedTarget(targets, chosen || linked || '');
  const searchPosition = !path && !byTheorem ? projectPosition(query) : undefined;
  const matches = path || byTheorem || searchPosition ? [] : projectSuggestions(project.targets, query.trim());
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function prepare() {
      try {
        const input = await project.prepare(path, signal);
        if (!signal.aborted) setPreview(assembleProof(input));
      } catch (err) {
        if (!signal.aborted)
          setError(err instanceof Error ? err : new Error(tx('无法读取项目。', 'Cannot read project.')));
      }
    }
    void prepare();
    return () => controller.abort();
  }, [project, path, attempt]);

  function select(value: string, theorem = '', location?: ProjectPosition) {
    setPosition(location);
    setChosen(theorem);
    setPreview(undefined);
    setError(undefined);
    setPath(value);
  }

  return (
    <dialog ref={dialog} class="proof-picker proof-project" aria-labelledby="proof-project-title" onClose={onClose}>
      <header>
        <h2 id="proof-project-title">
          {github ? tx('从 GitHub 导入', 'Import from GitHub') : tx('导入 Lean 项目', 'Import Lean project')}
        </h2>
        <button type="button" aria-label={tx('关闭', 'Close')} onClick={() => dialog.current?.close()}>
          <Icon name="x" />
        </button>
      </header>
      {!path && project.targets.length > 1 && (
        <div class="proof-search-modes">
          <button type="button" aria-pressed={!byTheorem} onClick={() => setByTheorem(false)}>
            <Icon name="file-code-2" />
            {tx('按文件', 'By file')}
          </button>
          <button type="button" aria-pressed={byTheorem} onClick={() => setByTheorem(true)}>
            <Icon name="book-open" />
            {tx('按定理', 'By theorem')}
          </button>
        </div>
      )}
      {byTheorem && 'targetFiles' in original && (
        <ProjectTheoremSearch project={original} select={select} hidden={!!path} />
      )}
      {!path && !byTheorem && (
        <>
          <label for="proof-project-path">
            {tx('选择包含目标定理的入口文件', 'Choose the file containing the target theorem')}
          </label>
          <input
            id="proof-project-path"
            type="search"
            autoFocus
            value={query}
            placeholder={tx(
              '搜索路径或粘贴 Lean 报错位置，如 Main.lean:42:3',
              'Search paths or paste a Lean location, e.g. Main.lean:42:3',
            )}
            onInput={e => setQuery(e.currentTarget.value)}
            onKeyDown={e => {
              if (e.key !== 'Enter' || e.isComposing) return;
              e.preventDefault();
              if (searchPosition) {
                const files = positionFiles(project.targets, searchPosition);
                if (files.length === 1) select(files[0]!, '', searchPosition);
              } else if (matches[0]) select(matches[0]);
            }}
          />
          {searchPosition ? (
            <PositionMatches paths={project.targets} position={searchPosition} select={select} />
          ) : (
            <div class="proof-matches">
              {matches.map(file => (
                <button type="button" key={file} onClick={() => select(file)}>
                  <Icon name="file-code-2" />
                  <span>{file}</span>
                  <Icon name="chevron-right" />
                </button>
              ))}
              {!matches.length && <p role="status">{tx('没有匹配的文件', 'No matching files')}</p>}
            </div>
          )}
          {matches.length === 40 && (
            <small>
              {tx(
                '显示前 40 项，输入更完整的路径可缩小范围。',
                'Showing the first 40 matches. Refine the path to narrow the list.',
              )}
            </small>
          )}
        </>
      )}
      {!!path && (
        <>
          {github && (
            <small>
              <code>
                {github.repository} @ {github.revision.slice(0, 10)}
              </code>
            </small>
          )}
          <div class="proof-project-entry">
            <code>
              {path}
              {range && positionSuffix(range, position?.column)}
            </code>
            {project.targets.length > 1 && (
              <button type="button" onClick={() => select('')}>
                {tx('重新选择', 'Change file')}
              </button>
            )}
          </div>
          {last && (
            <div class="proof-project-entry proof-added">
              <small>
                {tx('已补选', 'Added')} · <code>{last.path}</code>
              </small>
              <button
                type="button"
                onClick={() => {
                  select(path, chosen, position);
                  setAdditions(additions.slice(0, -1));
                }}
              >
                <Icon name="rotate-ccw" />
                {tx('撤回补选', 'Undo addition')}
              </button>
            </div>
          )}
          {error instanceof MissingProofModules && 'withDependency' in project ? (
            <MissingDependencies
              modules={error.modules}
              add={(modulePath, file) => {
                const next = project.withDependency(modulePath, file);
                select(path, chosen, position);
                setAdditions([...additions, { path: modulePath, project: next }]);
              }}
            />
          ) : error ? (
            <>
              <p role="alert">{error.message}</p>
              {github && (
                <footer>
                  <button type="button" onClick={() => dialog.current?.close()}>
                    {tx('修改链接', 'Edit URL')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(undefined);
                      setAttempt(current => current + 1);
                    }}
                  >
                    <Icon name="refresh-cw" />
                    {tx('重试', 'Retry')}
                  </button>
                </footer>
              )}
            </>
          ) : !preview || pending ? (
            <>
              <p role="status">
                {github
                  ? tx('正在读取 GitHub 源码和依赖…', 'Reading GitHub source and dependencies…')
                  : tx('正在读取定理和本地依赖…', 'Reading theorems and local dependencies…')}
              </p>
              {github && (
                <button type="button" onClick={() => dialog.current?.close()}>
                  {tx('取消导入', 'Cancel import')}
                </button>
              )}
            </>
          ) : (
            <>
              {targets.length > 0 ? (
                <>
                  {!target && range && (
                    <p role="alert">
                      {range.end > lines
                        ? tx(
                            '行号超出文件范围，请手动选择定理。',
                            'The line number exceeds the file length. Choose a theorem.',
                          )
                        : tx(
                            '所选行未指向单条定理，请手动选择。',
                            'The selected lines do not identify a single theorem. Choose one.',
                          )}
                    </p>
                  )}
                  {!target && chosen && (
                    <p role="alert">
                      {tx(
                        '未在入口文件中找到所选定理，请重新选择。',
                        'The selected theorem was not found in the entry file. Select it again.',
                      )}
                    </p>
                  )}
                  <ProofTargetPicker
                    id="proof-project-target"
                    targets={targets}
                    owners={owners}
                    selected={target}
                    disabled={false}
                    pending={pending}
                    choose={setChosen}
                  />
                  <ProofSourcePreview
                    key={target?.line ?? 0}
                    source={preview.source}
                    offsets={offsets}
                    lines={lines}
                    declaration={target?.line}
                    column={position?.column}
                    range={
                      range && range.end <= lines && (!target || linked === target.qualifiedName) ? range : undefined
                    }
                    targets={targets}
                    owners={owners}
                    choose={setChosen}
                  />
                </>
              ) : (
                <p role="alert">
                  {tx(
                    '入口文件中没有具名定理或引理，请选择定义定理的文件。',
                    'Choose a file that declares a named theorem or lemma.',
                  )}
                </p>
              )}
              {preview.files.length > 1 && (
                <details class="proof-merge-order">
                  <summary>{tx('查看源码合并顺序', 'View merge order')}</summary>
                  <ol>
                    {preview.files.map(file => (
                      <li key={file}>
                        <code>{file}</code>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              <footer>
                <small>
                  {tx(
                    preview.files.length + ' 个文件',
                    preview.files.length === 1 ? '1 file' : preview.files.length + ' files',
                  )}{' '}
                  · {Math.ceil(preview.bytes / 1024)} KiB
                </small>
                <button
                  type="button"
                  class="reader-primary"
                  disabled={!target}
                  onClick={() => {
                    if (target) onImport(preview.proof, path, target.qualifiedName);
                  }}
                >
                  {tx('导入源码', 'Import source')}
                  <Icon name="arrow-right" />
                </button>
              </footer>
            </>
          )}
        </>
      )}
    </dialog>
  );
}

function MissingDependencies({ modules, add }: { modules: MissingModule[]; add(path: string, file: File): void }) {
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const requested = useRef('');
  return (
    <>
      <p role="status">
        {tx('缺少本地依赖', 'Missing local dependencies')} · {modules.length}
      </p>
      {problem && <p role="alert">{problem}</p>}
      <input
        ref={input}
        type="file"
        hidden
        accept=".lean"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          try {
            add(requested.current, file);
          } catch (err) {
            setProblem(err instanceof Error ? err.message : tx('无法添加依赖', 'Cannot add dependency'));
          }
        }}
      />
      <div class="proof-matches proof-missing">
        {modules.map(({ path, importers }) => (
          <button
            type="button"
            key={path}
            onClick={() => {
              requested.current = path;
              input.current?.click();
            }}
          >
            <Icon name="file-plus" />
            <span>
              {path}
              <small>
                {tx('引用文件', 'Imported by')} · {importers.join(', ')}
              </small>
            </span>
            {tx('选择文件', 'Choose file')}
          </button>
        ))}
      </div>
    </>
  );
}

function ProofSourcePreview({
  source,
  offsets,
  lines,
  declaration,
  column,
  range,
  targets,
  owners,
  choose,
}: {
  source: string;
  offsets: number[];
  lines: number;
  declaration?: number;
  column?: number;
  range?: ProofRange;
  targets: ProofTarget[];
  owners: Uint32Array;
  choose(name: string): void;
}) {
  const [first, setFirst] = useState(Math.max(1, (range?.start ?? declaration ?? 1) - 1));
  const [input, setInput] = useState('');
  const [jump, setJump] = useState<ProofRange>();
  const [invalid, setInvalid] = useState(false);
  const highlight = jump ?? range;
  const candidate = jump && targetForRange(targets, owners, jump);
  function goTo(value: string) {
    const location = parsePreviewRange(value, lines);
    setInvalid(!location);
    if (!location) return;
    setJump(location);
    setFirst(Math.max(1, location.start - 1));
  }
  function navigate(line: number) {
    setFirst(line);
    setJump(undefined);
    setInvalid(false);
    setInput('');
  }
  const rows = previewLines(source, offsets, first);
  const last = first + rows.length - 1;
  const visible = (line: number) => first <= line && line <= last;
  const previous = tx('上一段源码', 'Previous lines');
  const next = tx('下一段源码', 'Next lines');
  return (
    <div class="proof-source-preview">
      <div class="proof-preview-nav">
        <small role="status">
          {tx('入口源码', 'Entry source')} · L{first}–{last} / {lines}
        </small>
        <div class="proof-jump">
          <input
            type="text"
            aria-label={tx('行号或范围', 'Line or range')}
            placeholder="L12-L18"
            value={input}
            aria-invalid={invalid}
            spellcheck={false}
            autoComplete="off"
            onInput={event => {
              setInput(event.currentTarget.value);
              setInvalid(false);
              setJump(undefined);
            }}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.isComposing) return;
              event.preventDefault();
              goTo(event.currentTarget.value);
            }}
          />
          <button type="button" onClick={() => goTo(input)}>
            {tx('跳转', 'Go')}
          </button>
        </div>
        {declaration && (!visible(declaration) || jump) && (
          <button type="button" onClick={() => navigate(declaration)}>
            {tx('回到声明', 'Declaration')}
          </button>
        )}
        {range && (!visible(range.start) || jump) && (
          <button type="button" onClick={() => navigate(range.start)}>
            {tx('原始位置', 'Original line')}
          </button>
        )}
        <button
          type="button"
          aria-label={previous}
          title={previous}
          disabled={first === 1}
          onClick={() => navigate(Math.max(1, first - previewPageSize))}
        >
          <Icon name="chevron-left" />
        </button>
        <button
          type="button"
          aria-label={next}
          title={next}
          disabled={last >= lines}
          onClick={() => navigate(last + 1)}
        >
          <Icon name="chevron-right" />
        </button>
      </div>
      {invalid && (
        <small role="alert">
          {tx(
            '请输入 1 到 ' + lines + ' 之间的行号或正序范围，如 L2-L5。',
            'Enter a line or ascending range between 1 and ' + lines + ', e.g. L2-L5.',
          )}
        </small>
      )}
      {jump && !invalid && (
        <div class="proof-jump-result" role="status">
          {candidate ? (
            <>
              <code>
                {candidate.qualifiedName} · L{candidate.line}
                {candidate.sorry && tx(' · 待补全', ' · Incomplete')}
              </code>
              {candidate.line !== declaration ? (
                <button type="button" onClick={() => choose(candidate.qualifiedName)}>
                  {tx('选为目标', 'Select theorem')}
                </button>
              ) : (
                <small>{tx('当前目标', 'Current target')}</small>
              )}
            </>
          ) : (
            <small>
              {tx(
                '此处未定位到单条定理，请手动选择。',
                'These lines do not identify one theorem. Choose a target manually.',
              )}
            </small>
          )}
        </div>
      )}
      <div
        class="proof-preview-code"
        key={first}
        tabIndex={0}
        role="region"
        aria-label={tx('源码预览', 'Source preview')}
        translate={false}
      >
        {rows.map(({ line, text }) => (
          <div
            key={line}
            class="proof-preview-line"
            data-declaration={line === declaration || undefined}
            data-linked={(highlight && line >= highlight.start && line <= highlight.end) || undefined}
          >
            <button
              type="button"
              aria-label={tx('查看第 ' + line + ' 行所属定理', 'Find theorem at line ' + line)}
              onClick={() => {
                setInput('L' + line);
                goTo(String(line));
              }}
            >
              {line}
            </button>
            <code>{!jump && line === range?.start && column !== undefined ? markColumn(text, column) : text}</code>
          </div>
        ))}
      </div>
    </div>
  );
}

// Lean counts Unicode code points, while JavaScript string offsets count UTF-16 units.
function markColumn(text: string, column: number) {
  const chars = Array.from(text);
  if (column >= chars.length) return text;
  return (
    <>
      {chars.slice(0, column).join('')}
      <mark>{chars[column]}</mark>
      {chars.slice(column + 1).join('')}
    </>
  );
}

function positionSuffix(range: ProofRange, column?: number) {
  if (column !== undefined) return ':' + range.start + ':' + column;
  return '#L' + range.start + (range.start === range.end ? '' : '-L' + range.end);
}

function PositionMatches({
  paths,
  position,
  select,
}: {
  paths: string[];
  position: ProjectPosition;
  select(path: string, theorem: string, location: ProjectPosition): void;
}) {
  const files = positionFiles(paths, position);
  return (
    <div class="proof-matches proof-position-results">
      {files.length === 0 && (
        <p role="status">
          {tx('项目中找不到这个文件，请核对相对路径。', 'File not found in the project. Check the relative path.')}
        </p>
      )}
      {files.length > 1 && (
        <small role="status">
          {tx('有多个同名文件，请选择路径。', 'Several files share this name. Choose a path.')}
        </small>
      )}
      {files.slice(0, 40).map(file => (
        <button type="button" key={file} onClick={() => select(file, '', position)}>
          <Icon name="file-code-2" />
          <span>
            {file}
            {positionSuffix(position.range, position.column)}
          </span>
          <Icon name="chevron-right" />
        </button>
      ))}
      {files.length > 40 && (
        <small>{tx('仅显示前 40 项，请补充目录名。', 'Showing the first 40 matches. Include a directory name.')}</small>
      )}
    </div>
  );
}

function ProjectTheoremSearch({
  project,
  select,
  hidden,
}: {
  project: LocalLeanProject;
  select(path: string, theorem: string, location?: ProjectPosition): void;
  hidden: boolean;
}) {
  const worker = useRef<Worker>();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState({ term: '', page: 0 });
  const position = projectPosition(query.term);
  const [response, setResponse] = useState<ProjectSearchResult>();
  const [failed, setFailed] = useState(false);
  const result = response?.term === query.term && response.page === query.page ? response : undefined;
  const count = project.targets.length;
  const start = query.page * projectPageSize;

  useEffect(() => {
    function stop() {
      worker.current?.terminate();
      worker.current = undefined;
    }
    function fail() {
      stop();
      setFailed(true);
    }
    try {
      const scan = new Worker(new URL('./proofImportWorker.js', document.baseURI));
      worker.current = scan;
      scan.onmessage = (event: MessageEvent<ProjectSearchResult>) => setResponse(event.data);
      scan.onmessageerror = fail;
      scan.onerror = fail;
      scan.postMessage({ files: project.targetFiles(), maxBytes: proofReadingMaxBytes });
    } catch {
      fail();
    }
    return stop;
  }, [project]);

  useEffect(() => {
    if (!position) worker.current?.postMessage(query);
  }, [query]);
  useLayoutEffect(() => {
    if (!hidden) input.current?.focus();
  }, [hidden]);

  if (hidden) return null;
  if (failed)
    return (
      <p role="alert">
        {tx('无法启动定理搜索，请按文件选择入口。', 'Theorem search is unavailable. Choose an entry by file.')}
      </p>
    );
  const scanned = response?.scanned ?? 0;
  const scanning = scanned < count;
  return (
    <>
      <input
        ref={input}
        type="search"
        aria-label={tx('搜索项目定理', 'Search project theorems')}
        placeholder={tx('定理名、命名空间、行号或 Lean 报错位置', 'Theorem, namespace, line or Lean diagnostic')}
        value={query.term}
        onInput={e => setQuery({ term: e.currentTarget.value, page: 0 })}
        onKeyDown={e => {
          if (position && e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            const files = positionFiles(project.targets, position);
            if (files.length === 1) select(files[0]!, '', position);
            return;
          }
          const first = result?.results[0];
          if (e.key === 'Enter' && !e.isComposing && first) {
            e.preventDefault();
            select(first.path, first.qualifiedName);
          }
        }}
      />
      {position ? (
        <PositionMatches paths={project.targets} position={position} select={select} />
      ) : (
        <>
          {scanning && (
            <small role="status">
              {tx('正在本地检索', 'Scanning locally')} · {scanned} / {count}
            </small>
          )}
          {!!response?.skipped.length && (
            <details class="proof-skipped">
              <summary>
                {tx('跳过的文件', 'Skipped files')} · {response.skipped.length}
              </summary>
              <small>{tx('文件过大、编码无效或无法读取。', 'Files are too large, invalid or unreadable.')}</small>
              <ol>
                {response.skipped.map(file => (
                  <li key={file}>
                    <code>{file}</code>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <div class="proof-matches proof-project-results" key={query.page}>
            {result?.results.map(item => (
              <button
                type="button"
                key={item.path + ':' + item.line}
                onClick={() => select(item.path, item.qualifiedName)}
              >
                <span>
                  {item.qualifiedName}
                  <small>
                    {item.path} · L{item.line}
                  </small>
                </span>
                {item.sorry && <small>{tx('待补全', 'Incomplete')}</small>}
                <Icon name="chevron-right" />
              </button>
            ))}
            {!scanning && result?.count === 0 && (
              <p role="status">{tx('没有匹配的定理或引理', 'No matching theorems or lemmas')}</p>
            )}
          </div>
          {!!result?.count && (
            <footer>
              <small role="status">
                {start + 1}–{start + result.results.length} / {result.count}
              </small>
              <button
                type="button"
                disabled={query.page === 0}
                onClick={() => setQuery({ ...query, page: query.page - 1 })}
              >
                <Icon name="chevron-left" />
                {tx('上一页', 'Previous')}
              </button>
              <button
                type="button"
                disabled={start + projectPageSize >= result.count}
                onClick={() => setQuery({ ...query, page: query.page + 1 })}
              >
                {tx('下一页', 'Next')}
                <Icon name="chevron-right" />
              </button>
            </footer>
          )}
        </>
      )}
    </>
  );
}

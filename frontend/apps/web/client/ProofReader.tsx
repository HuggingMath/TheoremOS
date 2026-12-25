import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { proofReadingMaxBytes, type WebExplanation, type WebProofReadingSummary, type WebEnvironment } from '../shared';
import { droppedFolders, readDroppedProject } from './leanDrop';
import { githubLeanProject, localLeanProject, type GitHubLeanProject, type LocalLeanProject } from './leanProject';
import { draftImports, draftProject } from './proofProject';
import { ProofProjectDialog } from './ProofProjectDialog';
import { pastedLeanSource, selectedTarget } from './proofImport';
import { ProofTargetPicker } from './ProofTargetPicker';
import { readLeanFile } from './sourceFile';
import { useProofIndex } from './useProofIndex';
import { WorkModeGuide, WorkModes, type ReadingAccess } from './ReadingRoom';
import { Icon } from './ui/Icon';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const languageNames = { zh: '中文', en: 'English' };
const sample = [
  'namespace Counting',
  '',
  'lemma double_add (n : Nat) : n + n = 2 * n := by',
  '  omega',
  '',
  'theorem sum_odds (n : Nat) : (∑ i ∈ Finset.range n, (2 * i + 1)) = n ^ 2 := by',
  '  induction n with',
  '  | zero => simp',
  '  | succ n ih =>',
  '    rw [Finset.sum_range_succ, ih, ← double_add]',
  '    ring',
  '',
  'end Counting',
].join('\n');
const example = 'import Mathlib\n\n' + sample + '\n';
const href = (id: string, target: string, language: string) =>
  'explain.html?' + new URLSearchParams({ run: id, target, language, lang: locale });
const labels: Record<WebExplanation['status'], string> = {
  queued: tx('排队中', 'Queued'),
  running: tx('生成中', 'In progress'),
  approved: tx('阅读讲解', 'Read'),
  cancelled: tx('已取消', 'Cancelled'),
  error: tx('查看原因', 'See issue'),
  exhausted: tx('已达上限', 'Limit reached'),
};
const failure = (e: unknown) => (e instanceof Error ? e.message : tx('操作失败，请重试。', 'Try again.'));

type ProofDraft = { proof: string; filename: string; target: string; environment: WebEnvironment };

function sourceProblem(source: string) {
  if (source.length > proofReadingMaxBytes || new TextEncoder().encode(source).length > proofReadingMaxBytes)
    return tx('源码超过 2 MiB 上限。', 'Lean source exceeds 2 MiB.');
  if (source.includes('\0')) return tx('源码中包含无效字符。', 'Lean source contains invalid characters.');
  return '';
}

export function ProofReader({ access }: { access: ReadingAccess }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const importJob = useRef<AbortController>();
  const [importProgress, setImportProgress] = useState('');
  useEffect(() => () => importJob.current?.abort(), []);
  const folderInput = useRef<HTMLInputElement>(null);
  const [project, setProject] = useState<LocalLeanProject | GitHubLeanProject>();
  const [draftTarget, setDraftTarget] = useState('');
  function closeProject() {
    setProject(undefined);
    setDraftTarget('');
  }
  const [githubUrl, setGithubUrl] = useState<string>();
  const [linkError, setLinkError] = useState('');
  const linkInput = useRef<HTMLInputElement>(null);
  function previewLink(url: string) {
    setGithubUrl(url);
    setLinkError('');
    setProblem('');
    try {
      setProject(githubLeanProject(url, { forReading: true }));
    } catch (error) {
      setLinkError(failure(error));
      linkInput.current?.focus();
    }
  }
  const editor = useRef<HTMLTextAreaElement>(null);
  const [previous, setPrevious] = useState<ProofDraft>();
  const [proof, setProof] = useState('');
  const [filename, setFilename] = useState('');
  const [target, setTarget] = useState('');
  const [language, setLanguage] = useState<'zh' | 'en'>(locale);
  const [environment, setEnvironment] = useState<WebEnvironment>('mathlib');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const historyVersion = useRef(0);
  const [history, setHistory] = useState<WebProofReadingSummary[]>([]);
  const [drag, setDrag] = useState(false);
  const invalid = useMemo(() => sourceProblem(proof), [proof]);
  const { targets, lines, pending, owners } = useProofIndex(invalid ? '' : proof);
  const imports = useMemo(() => (proof && !invalid && !pending ? draftImports(proof) : []), [proof, invalid, pending]);
  const selected = useMemo(() => selectedTarget(targets, target), [targets, target]);
  const provider = access.providers.find(item => item.id === access.proofReading?.providerId);
  const needsKey = provider?.key === 'required';
  function warningForProof() {
    if (invalid) return invalid;
    if (pending || !proof) return '';
    if (!targets.length)
      return tx(
        '没有找到具名定理或引理。请检查代码是否包含 theorem 或 lemma 声明及其证明。',
        'No theorem or lemma found. Include a named theorem or lemma and its complete proof.',
      );
    if (!selected)
      return tx('原目标已改名或删除，请重新选择定理。', 'The selected theorem was renamed or removed. Choose another.');
    if (selected.qualifiedName.length > 512)
      return tx(
        '目标全名超过 512 个字符，请选择其他定理。',
        'Choose a theorem with a full name of at most 512 characters.',
      );
    if (selected.sorry)
      return tx(
        '这条证明还含有 sorry 或 admit。请补全证明，或选择另一条定理。',
        'This proof still contains sorry or admit. Complete the proof or choose another theorem.',
      );
    return '';
  }
  const warning = warningForProof();

  function nextStep() {
    if (!provider || pending || warning) return '';
    if (!proof)
      return tx(
        '粘贴或上传完整的 Lean 4 证明，选好定理后点击「生成讲解」。',
        'Paste or upload a complete Lean 4 proof, choose a theorem, then click “Explain proof”.',
      );
    if (needsKey)
      return tx(
        '确认定理和讲解语言，填写 API Key 后点击「生成讲解」。',
        'Check the theorem and language, enter your API key, then click “Explain proof”.',
      );
    return tx(
      '确认下方的定理和讲解语言，然后点击「生成讲解」。',
      'Check the selected theorem and language below, then click “Explain proof”.',
    );
  }

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const version = historyVersion.current;
        const res = await fetch('/api/proof-readings', { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) return;
        const { readings } = (await res.json()) as { readings: WebProofReadingSummary[] };
        if (controller.signal.aborted) return;
        if (version !== historyVersion.current) {
          void refresh();
          return;
        }
        setHistory(
          readings.sort((a, b) =>
            (b.explanations.at(-1)?.createdAt ?? '').localeCompare(a.explanations.at(-1)?.createdAt ?? ''),
          ),
        );
        if (readings.some(r => r.explanations.some(item => item.status === 'running' || item.status === 'queued')))
          timer = setTimeout(refresh, 5000);
      } catch {
        /* Opening a new proof is independent of history. */
      }
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [access.owner]);
  function replace(text: string, name = '', initialTarget = '') {
    if (proof) setPrevious({ proof, filename, target, environment });
    setProof(text);
    setFilename(name);
    setTarget(initialTarget);
    setProblem('');
    editor.current?.scrollTo(0, 0);
  }
  function undo() {
    if (!previous) return;
    setProof(previous.proof);
    setFilename(previous.filename);
    setTarget(previous.target);
    setEnvironment(previous.environment);
    setPrevious(undefined);
    setProblem('');
  }
  async function load(files: FileList | null, folder = false, items?: DataTransferItemList) {
    if (!files || (!files.length && !items?.length) || busy || importJob.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    importJob.current = controller;
    setProblem('');
    setBusy(true);
    try {
      const roots = items && droppedFolders(items);
      const zipped =
        !folder &&
        (roots
          ? roots.some(entry => entry.isFile && /\.zip$/iu.test(entry.name))
          : Array.from(files).some(file => /\.zip$/iu.test(file.name)));
      if (zipped && (roots || files.length > 1))
        throw new Error(tx('请单独选择一个 ZIP 项目包。', 'Choose one ZIP archive at a time.'));
      if (roots) {
        const status = tx('正在扫描项目', 'Scanning project');
        setImportProgress(status + '…');
        const project = await readDroppedProject(roots, signal, count => {
          setImportProgress(status + ' · ' + tx(count + ' 个文件', count + ' files'));
        });
        if (!signal.aborted) setProject(project);
      } else if (zipped) {
        const file = files[0]!;
        setImportProgress(tx('正在读取 ZIP…', 'Reading ZIP…'));
        const { readLeanArchive } = await import('./leanArchive');
        const project = await readLeanArchive(file, signal, (done, total) => {
          setImportProgress(tx('正在解压', 'Extracting') + ' · ' + done + ' / ' + total);
        });
        if (!signal.aborted) setProject(project);
      } else if (folder || files.length > 1) {
        setProject(localLeanProject(files, { stripBOM: true }));
      } else if (files[0]) {
        const file = files[0];
        setImportProgress(tx('正在读取文件…', 'Reading file…'));
        const text = await readLeanFile(file, proofReadingMaxBytes);
        if (!signal.aborted) replace(text, file.name);
      } else {
        throw new Error(tx('请点击“导入项目”选择文件夹。', 'Use Import project to choose a folder.'));
      }
    } catch (error) {
      if (!signal.aborted) setProblem(failure(error));
    } finally {
      importJob.current = undefined;
      setImportProgress('');
      setBusy(false);
    }
  }
  function locate(line: number) {
    const input = editor.current;
    if (!input) return;
    const value = input.value;
    let start = 0;
    for (let i = 1; i < line; i++) start = value.indexOf('\n', start) + 1;
    const end = value.indexOf('\n', start);
    input.focus();
    input.setSelectionRange(start, end < 0 ? value.length : end);
    input.scrollLeft = 0;
    input.scrollTop = (line - 1) * parseFloat(getComputedStyle(input).lineHeight) - input.clientHeight / 3;
  }
  async function submit() {
    if (!selected || busy || warning || !provider) return;
    setBusy(true);
    setProblem('');
    try {
      const res = await fetch('/api/proof-readings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': access.csrf },
        body: JSON.stringify({ proof, target: selected.qualifiedName, environment, language, apiKey: key.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || tx('提交失败。', 'Submission failed.'));
      setKey('');
      location.assign(href(data.explanation.runId, selected.qualifiedName, language));
    } catch (e) {
      setProblem(failure(e));
      setBusy(false);
    }
  }
  async function remove(item: WebProofReadingSummary) {
    if (busy || !confirm(tx('删除这份 Lean 文件及其全部讲解？', 'Delete this Lean file and all its explanations?')))
      return;
    try {
      const res = await fetch('/api/proof-readings/' + item.id, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': access.csrf },
      });
      if (!res.ok) throw new Error((await res.json()).error);
      historyVersion.current++;
      setHistory(items => items.filter(row => row.id !== item.id));
    } catch (e) {
      setProblem(failure(e));
    }
  }
  return (
    <div class="reading-room proof-reader">
      <WorkModes mode="proof" />
      <header>
        <h1>{tx('把 Lean 证明转成文字讲解', 'Read a Lean proof in plain language')}</h1>
        <p>
          {nextStep()}{' '}
          {tx(
            '你可以对照代码阅读证明思路和关键推导。',
            'Follow the main idea and key steps with the Lean code for reference.',
          )}{' '}
          <WorkModeGuide section="proof" />
        </p>
      </header>
      <form
        onSubmit={event => {
          event.preventDefault();
          void submit();
        }}
      >
        <div
          class={'proof-input' + (drag ? ' is-dragging' : '')}
          onDragOver={e => {
            if (!e.dataTransfer?.types.includes('Files')) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = busy ? 'none' : 'copy';
            setDrag(!busy);
          }}
          onDragLeave={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
          }}
          onDrop={e => {
            if (!e.dataTransfer?.types.includes('Files')) return;
            e.preventDefault();
            e.stopPropagation();
            setDrag(false);
            void load(e.dataTransfer.files, false, e.dataTransfer.items);
          }}
        >
          <div class="proof-input-head">
            <label for="proof-source">
              <Icon name="file-code-2" />
              {filename || tx('Lean 4 代码', 'Lean 4 code')}
            </label>
            <input
              hidden
              type="file"
              accept=".lean,.zip"
              multiple
              ref={fileInput}
              onChange={e => {
                void load(e.currentTarget.files);
                e.currentTarget.value = '';
              }}
            />
            <input
              hidden
              type="file"
              ref={folderInput}
              {...{ webkitdirectory: true }}
              onChange={e => {
                void load(e.currentTarget.files, true);
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              disabled={busy}
              aria-expanded={githubUrl !== undefined}
              onClick={() => {
                setLinkError('');
                setGithubUrl(githubUrl === undefined ? '' : undefined);
              }}
            >
              <Icon name="git-branch" />
              GitHub
            </button>
            <button type="button" disabled={busy} onClick={() => folderInput.current?.click()}>
              <Icon name="folder-open" />
              {tx('导入项目', 'Import project')}
            </button>
            <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Icon name="file-plus" />
              {tx('上传文件', 'Upload file')}
            </button>
          </div>
          {githubUrl !== undefined && (
            <div class="proof-github">
              <label for="proof-github-url">{tx('GitHub 永久链接', 'GitHub permalink')}</label>
              <div>
                <input
                  id="proof-github-url"
                  ref={linkInput}
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellcheck={false}
                  disabled={busy}
                  autoFocus
                  aria-describedby="proof-github-help"
                  value={githubUrl}
                  placeholder="https://github.com/…/blob/…/Main.lean#L42"
                  onInput={e => {
                    setGithubUrl(e.currentTarget.value);
                    setLinkError('');
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.isComposing) {
                      e.preventDefault();
                      if (githubUrl.trim()) previewLink(githubUrl.trim());
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy || !githubUrl.trim()}
                  onClick={() => previewLink(githubUrl.trim())}
                >
                  {tx('预览', 'Preview')}
                  <Icon name="arrow-right" />
                </button>
              </div>
              <small id="proof-github-help">
                {tx(
                  '打开公开的 .lean 文件，按 Y 后复制地址。可先点行号指定定理。',
                  'Open a public .lean file, optionally select lines, then press Y and copy the URL.',
                )}
              </small>
              {linkError && <p role="alert">{linkError}</p>}
            </div>
          )}
          <textarea
            id="proof-source"
            ref={editor}
            wrap="off"
            value={proof}
            spellcheck={false}
            autoCapitalize="off"
            autoComplete="off"
            readOnly={busy}
            onPaste={event => {
              if (busy || !event.clipboardData) return;
              const input = event.currentTarget;
              if (input.selectionStart !== 0 || input.selectionEnd !== input.value.length) return;
              event.preventDefault();
              const clipboard = event.clipboardData.getData('text/plain');
              const url = clipboard.trim();
              if (
                /^https:\/\/(?:github\.com\/[^/\s]+\/[^/\s]+\/blob|raw\.githubusercontent\.com)\/\S+\.lean(?:[?#]\S*)?$/iu.test(
                  url,
                )
              ) {
                previewLink(url);
                return;
              }
              const text = pastedLeanSource(clipboard);
              const error = sourceProblem(text);
              if (error || !text.trim()) {
                setProblem(error || tx('剪贴板中的源码为空。', 'The clipboard contains no source code.'));
                return;
              }
              replace(text);
            }}
            onInput={e => {
              const value = e.currentTarget.value;
              if (!value) {
                replace('');
                return;
              }
              setProof(value);
              setPrevious(undefined);
              setProblem('');
            }}
            placeholder={tx('在这里粘贴 Lean 4 代码或 GitHub 永久链接', 'Paste Lean 4 code or a GitHub permalink')}
          />
          {!proof && !busy && (
            <div class="proof-example">
              {tx('没有现成的代码？', 'No code handy?')}
              <button
                type="button"
                onClick={() => {
                  setEnvironment('mathlib');
                  replace(example, 'Counting.lean');
                }}
              >
                {tx(
                  '载入示例「前 n 个正奇数的和等于 n²」',
                  'Load example · The first n positive odd numbers sum to n²',
                )}
                <Icon name="arrow-right" />
              </button>
            </div>
          )}
          <footer>
            <small role="status">
              {importProgress ||
                (pending
                  ? tx('正在识别定理…', 'Indexing theorems…')
                  : lines
                    ? tx(
                        lines + ' 行 · ' + targets.length + ' 条定理或引理',
                        (lines === 1 ? '1 line' : lines + ' lines') +
                          ' · ' +
                          (targets.length === 1 ? '1 theorem or lemma' : targets.length + ' theorems or lemmas'),
                      )
                    : tx(
                        '可拖入 .lean、文件夹或 ZIP，源码合计最多 2 MiB',
                        'Drop .lean files, a folder or a ZIP here. Up to 2 MiB of source in total.',
                      ))}
            </small>
            {importProgress && (
              <button type="button" onClick={() => importJob.current?.abort()}>
                {tx('取消导入', 'Cancel import')}
              </button>
            )}
            {!!imports.length && (
              <button
                type="button"
                class="proof-resolve"
                disabled={busy}
                onClick={() => {
                  setProject(draftProject(proof, filename, imports));
                  setDraftTarget(selected?.qualifiedName ?? target);
                }}
              >
                <Icon name="file-plus" />
                {tx('补选依赖', 'Add dependencies')} · {imports.length}
              </button>
            )}
            {previous && (
              <button type="button" disabled={busy} onClick={undo}>
                <Icon name="rotate-ccw" />
                {tx('撤销', 'Undo')}
              </button>
            )}
            {proof && (
              <button type="button" disabled={busy} onClick={() => replace('')}>
                {tx('清空', 'Clear')}
              </button>
            )}
          </footer>
        </div>
        <div class="proof-fields">
          <ProofTargetPicker
            targets={targets}
            owners={owners}
            selected={selected}
            pending={pending}
            disabled={busy}
            choose={name => {
              setTarget(name);
              setProblem('');
            }}
            locate={locate}
          />
          <label>
            {tx('Lean 环境', 'Lean environment')}
            <select
              disabled={busy}
              value={environment}
              onChange={event => setEnvironment(event.currentTarget.value as WebEnvironment)}
            >
              <option value="mathlib">Mathlib</option>
              <option value="standard">{tx('标准库', 'Standard library')}</option>
            </select>
          </label>
          <label>
            {tx('讲解语言', 'Explanation language')}
            <select
              disabled={busy}
              value={language}
              onChange={event => setLanguage(event.currentTarget.value as 'zh' | 'en')}
            >
              <option value="zh">{languageNames.zh}</option>
              <option value="en">{languageNames.en}</option>
            </select>
          </label>
        </div>
        {warning && !problem && <p role="alert">{warning}</p>}
        {needsKey && (
          <label class="proof-key">
            {provider?.name} API Key
            <input
              type="password"
              autoComplete="off"
              value={key}
              required
              minLength={8}
              maxLength={4096}
              disabled={busy}
              placeholder={tx('输入 API Key，仅用于本次讲解', 'Enter your API key for this explanation only')}
              onInput={e => setKey(e.currentTarget.value)}
            />
          </label>
        )}
        {problem && <p role="alert">{problem}</p>}
        <div class="proof-submit">
          <small>
            {provider && access.proofReading
              ? tx(
                  `Lean 会先检查证明。通过后，AI 模型 ${access.proofReading.model} 会撰写并复核讲解。`,
                  `Lean checks the proof first. If it passes, ${access.proofReading.model} writes and reviews the explanation.`,
                )
              : tx('当前工作台未启用证明讲解。', 'Proof explanations are unavailable in this workbench.')}
          </small>
          <button class="reader-primary" disabled={busy || !provider || !selected || !!warning} type="submit">
            {busy && !importProgress ? tx('正在提交…', 'Submitting…') : tx('生成讲解', 'Explain proof')}
            <Icon name="arrow-right" />
          </button>
        </div>
      </form>
      {project && (
        <ProofProjectDialog
          project={project}
          initialTarget={draftTarget}
          onClose={closeProject}
          onImport={(text, path, target) => {
            replace(text, path, target);
            setGithubUrl(undefined);
            closeProject();
          }}
        />
      )}
      {!!history.length && (
        <section class="proof-history">
          <h2>{tx('我的证明', 'My proofs')}</h2>
          {history.map(item => (
            <div key={item.id}>
              <div>
                {item.explanations.length ? (
                  item.explanations.map(e => (
                    <a key={e.id} href={href(item.id, e.target, e.language)}>
                      <Icon name="book-open" />
                      <span>{e.target}</span>
                      <small>
                        {languageNames[e.language]} · {labels[e.status]}
                      </small>
                    </a>
                  ))
                ) : (
                  <a href={href(item.id, item.title, locale)}>{item.title}</a>
                )}
              </div>
              <button
                type="button"
                title={tx('删除文件及讲解', 'Delete file and explanations')}
                aria-label={tx('删除文件及讲解', 'Delete file and explanations')}
                onClick={() => void remove(item)}
              >
                <Icon name="trash-2" />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

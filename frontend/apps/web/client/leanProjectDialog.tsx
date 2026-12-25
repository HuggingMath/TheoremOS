import { render } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import type { WebPrecheck } from '../shared';
import { githubLeanProject, localLeanProject, projectSuggestions, type LeanProject } from './leanProject';
import { tx } from './researchShared';
import { diagnosticText } from './sourceCheck';
import { StatementSanityPanel } from './StatementSanity';
import { Icon, Spinner } from './ui/Icon';

const title = tx('检查 Lean 项目', 'Check Lean project');
const statusText = {
  ready: tx('编译通过', 'Compiles'),
  complete: tx('编译通过', 'Compiles'),
  errors: tx('编译失败', 'Compilation failed'),
  invalid: tx('项目未通过预检', 'Project precheck failed'),
  timeout: t('检查超时'),
  busy: t('检查服务繁忙，本次未检查'),
  unavailable: t('检查服务暂不可用'),
};

type Api = (url: string, options: RequestInit & { timeoutMs: number }) => Promise<{ precheck: WebPrecheck }>;
type State =
  | { phase: 'preparing' | 'checking'; target: string }
  | { phase: 'failed'; message: string }
  | { phase: 'done'; target: string; result: WebPrecheck };

function Result({ target, result }: { target: string; result: WebPrecheck }) {
  const { status, diagnostics, sorries, modules } = result;
  const compiled = status === 'ready' || status === 'complete';
  const failed = status === 'errors' || status === 'invalid';
  const refuted = result.sanity?.refutations.length ?? 0;
  const detail = [
    modules !== undefined && tx(`模块数：${modules}`, `Modules: ${modules}`),
    compiled && tx(`Lean 报告的 sorry 警告：${sorries}`, `Lean sorry warnings: ${sorries}`),
    failed && t('{0} 个错误', diagnostics.filter(item => item.severity === 'error').length),
  ].filter(Boolean);
  return (
    <div class="source-check" data-tone={failed || refuted ? 'bad' : status === 'complete' ? 'good' : 'warn'}>
      <div class="source-check-head">
        <span class="source-check-icon">
          <Icon name={status === 'complete' && !refuted ? 'circle-check' : 'circle-alert'} />
        </span>
        <div class="source-check-copy">
          <p>
            {refuted ? t('Lean 已验证 {0} 个目标的反例', refuted) : statusText[status]} ·{' '}
            <code translate={false}>{target}</code>
          </p>
          {detail.length > 0 && <p>{detail.join(' · ')}</p>}
          {compiled && !refuted && <p>{tx('尚未验收证明。', 'Proof acceptance is pending.')}</p>}
        </div>
      </div>
      {result.sanity && <StatementSanityPanel sanity={result.sanity} />}
      {diagnostics.length > 0 && (
        <ol class="source-check-list" aria-label={t('检查结果')} tabIndex={0}>
          {diagnostics.map((diagnostic, index) => (
            <li key={index} data-severity={diagnostic.severity}>
              <span class="source-check-severity">{diagnostic.severity === 'error' ? t('错误') : t('警告')}</span>
              <code translate={false}>
                {diagnostic.file ?? target}:{diagnostic.line}:{diagnostic.column + 1}
              </code>
              <pre translate={diagnostic.code ? undefined : false}>{diagnosticText(diagnostic)}</pre>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ProjectDialog({ dialog, api }: { dialog: HTMLDialogElement; api: Api }) {
  const [github, setGithub] = useState(false);
  const [url, setUrl] = useState('');
  const [local, setLocal] = useState<{ name: string; project: LeanProject }>();
  const [target, setTarget] = useState('');
  const [state, setState] = useState<State>();
  const [checkScope] = useState(() => crypto.randomUUID());
  const folder = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController>();
  const paths = local?.project.targets ?? [];
  const options = projectSuggestions(paths, target);
  const busy = state?.phase === 'preparing' || state?.phase === 'checking';
  const ready = github ? Boolean(url.trim()) : paths.includes(target);

  useLayoutEffect(() => () => request.current?.abort(), []);

  function reset() {
    request.current?.abort();
    setState(undefined);
  }

  function fail(error: unknown) {
    setState({ phase: 'failed', message: error instanceof Error ? error.message : t('请求失败，请重试') });
  }

  function chooseFolder(input: HTMLInputElement) {
    const files = input.files;
    if (!files?.length) return;
    reset();
    try {
      const project = localLeanProject(files);
      setLocal({ name: files[0].webkitRelativePath.split('/')[0], project });
      setTarget(project.targets.length === 1 ? project.targets[0] : '');
    } catch (error) {
      setLocal(undefined);
      setTarget('');
      fail(error);
    }
    input.value = '';
  }

  async function check() {
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    try {
      const project = github ? githubLeanProject(url.trim()) : local?.project;
      if (!project) return;
      const path = github ? project.targets[0] : target;
      setState({ phase: 'preparing', target: path });
      const { paths, ...input } = await project.prepare(path, signal);
      if (signal.aborted) return;
      setState({ phase: 'checking', target: path });
      const { precheck } = await api('/api/precheck', {
        method: 'POST',
        body: JSON.stringify({ ...input, environment: 'mathlib', checkScope }),
        signal,
        timeoutMs: 930_000,
      });
      if (signal.aborted) return;
      const diagnostics = precheck.diagnostics.map(item =>
        item.file ? { ...item, file: paths.get(item.file) ?? item.file } : item,
      );
      setState({ phase: 'done', target: path, result: { ...precheck, diagnostics } });
    } catch (error) {
      if (!signal.aborted) fail(error);
    }
  }

  return (
    <>
      <header class="confirm-heading">
        <h2>{title}</h2>
        <button
          type="button"
          id="close-lean-project"
          class="icon-button"
          aria-label={t('关闭')}
          onClick={() => dialog.close()}
        >
          <Icon name="x" />
        </button>
      </header>
      <div class="confirm-content">
        <p class="field-note">
          {tx(
            '仅预检。检查时会把目标文件及其项目依赖发给服务器编译，不会修改草稿或发起求解。',
            'Precheck only. Checking sends the target and its project dependencies to the server to compile. Your draft stays unchanged and no run starts.',
          )}
        </p>
        <div class="segmented" role="group" aria-label={tx('项目来源', 'Project source')}>
          {[false, true].map(remote => (
            <label key={String(remote)}>
              <input
                type="radio"
                name="lean-project-source"
                id={remote ? 'lean-project-github' : 'lean-project-local'}
                checked={github === remote}
                onChange={() => {
                  reset();
                  setGithub(remote);
                }}
              />
              <span>
                <Icon name={remote ? 'git-branch' : 'folder-open'} />
                {remote ? 'GitHub' : tx('本地文件夹', 'Local folder')}
              </span>
            </label>
          ))}
        </div>
        {github ? (
          <div>
            <label for="lean-project-url">{tx('GitHub 上的 .lean 文件链接', 'GitHub .lean file URL')}</label>
            <input
              id="lean-project-url"
              type="url"
              value={url}
              placeholder="https://github.com/owner/repo/blob/<commit>/Main.lean"
              spellcheck={false}
              aria-describedby="lean-project-url-hint"
              onInput={event => {
                reset();
                setUrl(event.currentTarget.value);
              }}
            />
            <p id="lean-project-url-hint" class="field-note">
              {tx(
                '在 GitHub 文件页按 Y，复制含 40 位提交哈希的永久链接。',
                'Press Y on the GitHub file page and copy the permalink with the full 40-character commit hash.',
              )}
            </p>
          </div>
        ) : (
          <div>
            <div class="lean-project-folder">
              <input
                ref={folder}
                type="file"
                id="lean-project-folder"
                {...{ webkitdirectory: true }}
                multiple
                hidden
                onChange={event => chooseFolder(event.currentTarget)}
              />
              <button type="button" class="button" onClick={() => folder.current?.click()}>
                <Icon name="folder-open" />
                {tx('选择项目文件夹', 'Choose project folder')}
              </button>
              <span class="field-note">
                {local ? (
                  <>
                    <bdi translate={false}>{local.name}</bdi> ·{' '}
                    {tx(`Lean 文件数：${paths.length}`, `Lean files: ${paths.length}`)}
                  </>
                ) : (
                  tx('请选择 Lake 项目的根目录。', 'Select the root of a Lake project.')
                )}
              </span>
            </div>
            <label for="lean-project-target">{tx('目标文件（相对路径）', 'Target file (relative path)')}</label>
            <input
              id="lean-project-target"
              type="search"
              value={target}
              list="lean-project-paths"
              disabled={!local}
              autocomplete="off"
              spellcheck={false}
              placeholder={tx('搜索文件名或输入 .lean 文件路径', 'Search or enter a .lean file path')}
              onInput={event => {
                reset();
                setTarget(event.currentTarget.value);
              }}
            />
            <datalist id="lean-project-paths">
              {options.map(path => (
                <option key={path} value={path} />
              ))}
            </datalist>
            {target && !options.length && <p class="field-note">{tx('没有匹配的文件。', 'No matching files.')}</p>}
          </div>
        )}
        <div
          id="lean-project-result"
          role="status"
          data-status={state?.phase === 'done' ? state.result.status : state?.phase}
        >
          {state?.phase === 'failed' && <p class="inline-error">{state.message}</p>}
          {busy && (
            <p class="source-check">
              <Spinner />{' '}
              {state.phase === 'preparing'
                ? tx('正在读取项目依赖', 'Reading dependencies')
                : tx('正在编译', 'Compiling')}
              {' · '}
              <code translate={false}>{state.target}</code>
            </p>
          )}
          {state?.phase === 'done' && <Result target={state.target} result={state.result} />}
        </div>
      </div>
      <footer class="confirm-footer">
        {busy ? (
          <button type="button" id="cancel-lean-project" class="button" onClick={reset}>
            {tx('取消检查', 'Cancel check')}
          </button>
        ) : (
          <button type="button" id="check-lean-project" class="button button-primary" disabled={!ready} onClick={check}>
            {state ? t('重新检查') : tx('开始检查', 'Run precheck')}
          </button>
        )}
      </footer>
    </>
  );
}

export function setupLeanProjectDialog(
  button: HTMLElement,
  dialog: HTMLDialogElement,
  showDialog: (dialog: HTMLDialogElement) => void,
  api: Api,
) {
  button.textContent = title;
  button.addEventListener('click', () => {
    render(<ProjectDialog dialog={dialog} api={api} />, dialog);
    showDialog(dialog);
  });
  dialog.addEventListener('close', () => render(null, dialog));
}

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { proofReadingMaxBytes, type WebExplanation, type WebProofReadingSummary, type WebEnvironment } from '../shared';
import { leanOutline } from './leanOutline';
import { WorkModes, type ReadingAccess } from './ReadingRoom';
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

export function ProofReader({ access }: { access: ReadingAccess }) {
  const fileInput = useRef<HTMLInputElement>(null);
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
  const bytes = useMemo(() => new TextEncoder().encode(proof).length, [proof]);
  const large = bytes > proofReadingMaxBytes;
  const targets = useMemo(
    () => (large ? [] : leanOutline(proof, Infinity).filter(item => item.kind === 'theorem')),
    [proof, large],
  );
  const selected = targets.find(item => item.qualifiedName === target) ?? targets.at(-1);
  const provider = access.providers.find(item => item.id === access.proofReading?.providerId);
  const needsKey = provider?.key === 'required';
  const warning = large
    ? tx('文件超过 2 MiB。', 'The file exceeds 2 MiB.')
    : proof.trim() && !selected
      ? tx('请提供含有具名 theorem 或 lemma 的 Lean 文件。', 'Add a named theorem or lemma.')
      : selected?.sorry
        ? tx('目标中还有 sorry 或 admit，请先补全证明。', 'Complete the proof by replacing sorry or admit.')
        : '';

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
  function replace(text: string, name = '') {
    setProof(text);
    setFilename(name);
    setTarget('');
    setProblem('');
  }
  async function load(file?: File) {
    if (!file || busy) return;
    if (!/\.lean$/iu.test(file.name) || file.size > proofReadingMaxBytes) {
      setProblem(tx('请选择不超过 2 MiB 的 .lean 文件。', 'Choose a .lean file up to 2 MiB.'));
      return;
    }
    setBusy(true);
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      replace(text, file.name);
    } catch {
      setProblem(tx('文件读取失败，请使用 UTF-8 编码。', 'Use a UTF-8 encoded Lean file.'));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!selected || busy || warning) return;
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
        <h1>{tx('读懂一份 Lean 证明', 'Read a Lean proof')}</h1>
        <p>
          {tx(
            '选择定理，阅读证明思路与关键推导，逐段对照 Lean 源码。',
            'Choose a theorem to read the argument and trace each inference to its source.',
          )}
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
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => {
            e.preventDefault();
            setDrag(false);
            void load(e.dataTransfer?.files[0]);
          }}
        >
          <div class="proof-input-head">
            <label for="proof-source">
              <Icon name="file-code-2" />
              {filename || tx('Lean 源码', 'Lean source')}
            </label>
            <input
              hidden
              type="file"
              accept=".lean"
              ref={fileInput}
              onChange={e => {
                void load(e.currentTarget.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
            {!proof && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEnvironment('mathlib');
                  replace(example, 'Counting.lean');
                }}
              >
                {tx('载入示例', 'Load example')}
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Icon name="file-plus" />
              {tx('上传文件', 'Upload file')}
            </button>
          </div>
          <textarea
            id="proof-source"
            value={proof}
            spellcheck={false}
            autoCapitalize="off"
            autoComplete="off"
            readOnly={busy}
            onInput={e => {
              setProof(e.currentTarget.value);
              setProblem('');
            }}
            placeholder={tx('在此粘贴 Lean 4 代码，或拖入 .lean 文件', 'Paste Lean 4 code or drop a .lean file here')}
          />
          <footer>
            <small>
              {proof
                ? tx('识别到 ' + targets.length + ' 条定理或引理', targets.length + ' theorems or lemmas')
                : tx('单个 .lean 文件，最大 2 MiB', 'One .lean file, up to 2 MiB')}
            </small>
            {proof && (
              <button type="button" disabled={busy} onClick={() => replace('')}>
                {tx('清空', 'Clear')}
              </button>
            )}
          </footer>
        </div>
        <div class="proof-fields">
          <label>
            {tx('目标定理', 'Theorem')}
            <select
              value={selected?.qualifiedName ?? ''}
              onChange={e => {
                setTarget(e.currentTarget.value);
                setProblem('');
              }}
              disabled={busy || !targets.length}
            >
              {!targets.length && <option value="">{tx('等待输入代码', 'Enter Lean code')}</option>}
              {targets.map(item => (
                <option value={item.qualifiedName} key={item.qualifiedName}>
                  {item.qualifiedName} · L{item.line}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tx('依赖环境', 'Environment')}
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
            {tx('讲解语言', 'Language')}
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
              placeholder={tx('仅本次使用', 'For this request only')}
              onInput={e => setKey(e.currentTarget.value)}
            />
          </label>
        )}
        {(warning || problem) && <p role="alert">{problem || warning}</p>}
        <div class="proof-submit">
          <small>
            {provider && access.proofReading
              ? tx(
                  `通过 Lean 检查后，使用 ${access.proofReading.model} 撰写并复核。`,
                  `Lean checks the proof before ${access.proofReading.model} writes and reviews the explanation.`,
                )
              : tx('当前工作台未启用证明讲解。', 'Proof explanations are unavailable in this workbench.')}
          </small>
          <button class="reader-primary" disabled={busy || !provider || !selected || !!warning} type="submit">
            {busy ? tx('处理中…', 'Working…') : tx('生成讲解', 'Explain proof')}
            <Icon name="arrow-right" />
          </button>
        </div>
      </form>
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

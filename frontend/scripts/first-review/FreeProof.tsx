import { useEffect, useRef, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { prelude, type Lesson } from './sets';
import {
  leanWebLink,
  proofLimit,
  statement,
  submission,
  typeDifference,
  type CheckResult,
  type ProofMessage,
} from './proofDraft';

export type Draft = { body: string; result?: CheckResult };
const oversized = (body: string) => new TextEncoder().encode(body).length > proofLimit;

type FeedbackProps = { t: Translate; focus: (line: number) => void };

function Diagnostic({ message, t, focus }: FeedbackProps & { message: ProofMessage }) {
  const diff = typeDifference(message.text);
  const line = message.line;
  const targets = message.text.split('\n').filter(row => row.startsWith('⊢ '));
  const inclusions = targets.length === 2 && targets.every(row => row.includes(' ⊆ '));
  return (
    <div class="diagnostic">
      {line && (
        <button class="plain" onClick={() => focus(line)}>
          {t('定位第 ' + line + ' 行', 'Go to line ' + line)}
        </button>
      )}
      {diff && (
        <p>
          {t(
            diff.term + ' 证明的是 ' + diff.given + '，这里需要 ' + diff.goal + '。',
            diff.term + ' gives ' + diff.given + '. This goal requires ' + diff.goal + '.',
          )}
        </p>
      )}
      {inclusions && (
        <p>
          {t(
            '还需要证明两个方向的包含关系。每个目标可以从引入任意元素及其成员假设开始。',
            'Prove the two inclusions separately. For each one, start with an arbitrary element and its membership hypothesis.',
          )}
        </p>
      )}
      <pre>{message.text}</pre>
    </div>
  );
}

export function Feedback({ result, t, focus }: FeedbackProps & { result: CheckResult }) {
  switch (result.kind) {
    case 'complete':
      return (
        <>
          <h2>{t('Lean 已核验整份证明', 'Lean checked this proof')}</h2>
          <p>{t('全部目标已解决。', 'All goals closed.')}</p>
          <p>
            {t('公理依赖', 'Axioms used')} · {result.axioms.join(', ')}
          </p>
          {result.notes.map((message, i) => (
            <Diagnostic key={i} {...{ message, focus, t }} />
          ))}
        </>
      );
    case 'goals':
    case 'error':
      return (
        <>
          <h2>
            {result.kind === 'goals'
              ? t('继续证明这些目标', 'Goals left to prove')
              : t('检查这一处', 'Check this step')}
          </h2>
          {result.messages.map((message, i) => (
            <Diagnostic key={i} {...{ message, focus, t }} />
          ))}
        </>
      );
    case 'restricted':
      return (
        <>
          <h2>{t('这一行超出了练习范围', 'This line is outside the exercise')}</h2>
          <button class="plain" onClick={() => focus(result.line)}>
            {t('定位第 ' + result.line + ' 行', 'Go to line ' + result.line)}
          </button>
          <p>
            {t(
              '请填写 by 后的证明步骤，去掉 sorry、admit、顶层命令或元编程。',
              'Enter tactics after by. Remove placeholders such as sorry or admit, top-level commands and metaprogramming.',
            )}
          </p>
        </>
      );
    case 'busy':
      return (
        <p>
          {t('本机还在核验上一份证明，请稍后再试。', 'Lean is still checking another proof. Please try again shortly.')}
        </p>
      );
    case 'limit':
      return <p>{t('请将证明正文控制在 12,000 字节内。', 'Keep the proof body within 12,000 bytes.')}</p>;
    case 'timeout':
      return <p>{t('核验超时。可以缩短证明后重试。', 'The check timed out. Try a shorter proof.')}</p>;
    case 'unavailable':
      return (
        <p>
          {t(
            '本机核验没有返回可靠结果。请重试，或下载草稿在 Lean 中继续。',
            'No reliable result was returned. Retry or download the draft to continue in Lean.',
          )}
        </p>
      );
  }
}

export function useLeanCheck() {
  const running = useRef<AbortController | undefined>(undefined);
  const [pending, setPending] = useState(false);
  useEffect(
    () => () => {
      running.current?.abort();
      running.current = undefined;
    },
    [],
  );

  function cancel() {
    running.current?.abort();
    running.current = undefined;
    setPending(false);
  }
  async function run(lesson: Lesson, body: string, done: (feedback: CheckResult) => void) {
    if (running.current || oversized(body) || !body.trim()) return;
    const controller = new AbortController();
    running.current = controller;
    setPending(true);
    let feedback: CheckResult;
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch('/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson: lesson.name, body }),
        signal: controller.signal,
      });
      if (!response.ok) throw Error('Check unavailable');
      feedback = await response.json();
    } catch {
      feedback = { kind: controller.signal.aborted ? 'timeout' : 'unavailable' };
    }
    clearTimeout(timeout);
    if (running.current === controller) {
      running.current = undefined;
      setPending(false);
      done(feedback);
    }
  }
  return { pending, run, cancel };
}

export function FreeProof({
  lesson,
  draft,
  update,
  t,
  local,
}: {
  lesson: Lesson;
  draft: Draft;
  update: (draft: Draft) => void;
  t: Translate;
  local: boolean;
}) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const numbers = useRef<HTMLPreElement>(null);
  const { pending, run, cancel } = useLeanCheck();
  const { body, result } = draft;
  const { source } = submission(lesson, body);
  const tooLong = oversized(body);
  function edit(value: string) {
    cancel();
    update({ body: value });
  }
  function focus(line: number) {
    const input = editor.current!;
    const lines = body.split('\n');
    const start = lines.slice(0, line - 1).reduce((n, row) => n + row.length + 1, 0);
    input.focus();
    input.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
    input.scrollTop = Math.max(0, line - 3) * parseFloat(getComputedStyle(input).lineHeight);
  }
  function check() {
    if (!local || pending || tooLong || !body.trim()) return;
    update({ body });
    void run(lesson, body, result => update({ body, result }));
  }
  return (
    <div class="spread detail free-proof">
      <section class="sheet">
        <h2>{t('你的证明', 'Your proof')}</h2>
        <pre class="declaration">{prelude.split('\n').at(-1) + '\n' + statement(lesson)}</pre>
        <div class="row proof-label">
          <label for="tactics">{t('写下 by 后面的步骤', 'Write the tactics after by')}</label>
          <div class="symbols" aria-label={t('插入符号', 'Insert notation')}>
            {['· ', '⟨', '⟩', '∈', '∉', '⊆'].map(symbol => (
              <button
                key={symbol}
                title={t('插入 ', 'Insert ') + symbol}
                onClick={() => {
                  const input = editor.current!;
                  input.focus();
                  input.setRangeText(symbol, input.selectionStart, input.selectionEnd, 'end');
                  edit(input.value);
                }}
              >
                {symbol}
              </button>
            ))}
          </div>
        </div>
        <div class="code-box">
          <pre ref={numbers} class="numbers" aria-hidden="true">
            {body
              .split('\n')
              .map((_, i) => i + 1)
              .join('\n')}
          </pre>
          <textarea
            id="tactics"
            ref={editor}
            value={body}
            rows={8}
            wrap="off"
            spellcheck={false}
            autoCapitalize="off"
            autoComplete="off"
            onInput={e => edit(e.currentTarget.value)}
            onScroll={e => {
              numbers.current!.scrollTop = e.currentTarget.scrollTop;
            }}
            onKeyDown={e => {
              if (local && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void check();
              }
            }}
          />
        </div>
        {!body.trim() && (
          <div class="row starts">
            <span>{t('试试第一行', 'Start with')}</span>
            {['apply le_antisymm', 'ext x'].map(line => (
              <button
                key={line}
                onClick={() => {
                  edit(line);
                  editor.current?.focus();
                }}
              >
                <code>{line}</code>
              </button>
            ))}
          </div>
        )}
        <div class="row actions">
          {local ? (
            <button class="primary" disabled={pending || !body.trim() || tooLong} onClick={check}>
              {pending ? t('核验中…', 'Checking…') : t('用本机 Lean 核验', 'Check with local Lean')}
            </button>
          ) : (
            <button
              class="primary"
              disabled={tooLong}
              onClick={() => window.open(leanWebLink(source), '_blank', 'noopener,noreferrer')}
            >
              {t('在 Lean Web 打开这份代码 ↗', 'Open this code in Lean Web ↗')}
            </button>
          )}
          <button onClick={() => save(result?.kind === 'complete' ? 'MyProof.lean' : 'Draft.lean', source)}>
            {result?.kind === 'complete' ? t('下载我的证明', 'Download my proof') : t('下载草稿', 'Download draft')}
          </button>
        </div>
        <p class="where">
          {local
            ? t(
                'Ctrl / ⌘ + Enter 提交到本机 Lean 4.37.1。',
                'Ctrl / ⌘ + Enter checks with Lean 4.37.1 on this computer.',
              )
            : t(
                '点开后，live.lean-lang.org 会接收本题和这份代码，在新标签页中核验。',
                'Opening Lean Web sends this exercise and code to live.lean-lang.org for checking in a new tab.',
              )}
        </p>
      </section>
      <section class="paper" role="status" aria-live="polite">
        {tooLong ? (
          <Feedback result={{ kind: 'limit' }} {...{ t, focus }} />
        ) : pending ? (
          <h2>{t('Lean 正在检查证明…', 'Lean is checking your proof…')}</h2>
        ) : result ? (
          <Feedback {...{ result, t, focus }} />
        ) : (
          <>
            <h2>{local ? t('当前目标', 'Current goal') : t('在 Lean Web 里看结果', 'Read the result in Lean Web')}</h2>
            <div class="goal">⊢ {lesson.claim}</div>
            <p>
              {local
                ? t(
                    '可以只写一步就核验。Lean 会列出剩余目标，或指出需要修改的行。',
                    'Check even a single step to see remaining goals or find a line to revise.',
                  )
                : t(
                    '无需注册。将光标移到证明最后一行，在 Infoview 查看目标和报错。返回此页时，草稿还在。',
                    'No account required. Move the cursor to the last line and read the goals and errors in Infoview. Your draft stays here.',
                  )}
            </p>
          </>
        )}
      </section>
    </div>
  );
}

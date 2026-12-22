import { useEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { Icon } from './ui/Icon';
import { ChatMessageContent } from './ui/ChatMessageContent';
import type { ReadingAccess } from './ReadingRoom';
import { ReadingModel, modelChoice, type Settings } from './ReadingModel';
import { NotebookEntry } from './NotebookEntry';
import { citation } from './derivationNotebook';
import { sourceForAI, type Manuscript, type Proposition, type Excerpt } from './readingSource';
import type { PageNotes } from './readingLibrary';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
export type AskAction = { kind: 'question' | 'hint' | 'outline' | 'review'; text: string };

const intent = {
  question: tx('提问', 'Ask'),
  hint: tx('提示', 'Hint'),
  outline: tx('论文梳理', 'Overview'),
  review: tx('审查推导', 'Review'),
};
export function ReadingAssistant({
  access,
  bookId,
  input,
  sectionIndex,
  paper,
  section,
  step,
  clearStep,
  openSource,
  notes,
  turns,
  update,
  settings,
  onSettings,
  action,
  practice,
  onPending,
  sampleGuide,
}: {
  access: ReadingAccess;
  bookId: string;
  input: { current: HTMLTextAreaElement | null };
  sectionIndex: number;
  paper?: Manuscript;
  section?: Proposition;
  step?: number;
  clearStep: () => void;
  openSource: (part: Excerpt) => void;
  notes: PageNotes;
  turns: PageNotes['turns'];
  update: (change: Partial<PageNotes>) => void;
  settings: Settings;
  onSettings: (value: Settings) => void;
  action?: AskAction;
  practice: boolean;
  onPending: (active: boolean) => void;
  sampleGuide: boolean;
}) {
  const [tab, setTab] = useState<'ask' | 'note'>('ask');
  const [text, setText] = useState('');

  const [pending, setPending] = useState('');
  const [kind, setKind] = useState<AskAction['kind']>('question');
  const [error, setError] = useState('');
  const [config, setConfig] = useState(false);
  const controller = useRef<AbortController>();

  const history = useRef<HTMLDivElement>(null);
  const guide = sampleGuide && !practice;
  const { providerId, provider, model, needsKey } = modelChoice(access, settings);
  const questions = practice
    ? [tx('我这一步漏了什么条件？', 'Have I missed a condition?')]
    : guide
      ? [tx('交叉项为什么为零？', 'Why do the cross terms vanish?'), tx('等号何时成立？', 'When does equality hold?')]
      : paper
        ? [
            tx('这条定理用了哪些假设？', 'Which hypotheses matter?'),
            tx('证明的关键想法是什么？', 'What is the key idea?'),
            tx('举个简单的例子', 'Give a simple example'),
          ]
        : [tx('帮我检查下面的推导', 'Review my argument'), tx('帮我找出反例', 'Find a counterexample')];
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!action) return;
    setTab('ask');
    setText(action.text);

    setKind(action.kind);
    setError('');
    if (action.text || action.kind !== 'question')
      requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }, [action]);
  useEffect(() => {
    if (history.current && (turns.length || pending)) history.current.scrollTop = history.current.scrollHeight;
  }, [turns.length, pending, tab]);
  async function send() {
    if (controller.current) return;
    const question = text.trim();
    if (!question) return;
    if (!provider || !model || needsKey) {
      setConfig(true);
      setError(tx('请先配置可用的模型和 API Key。', 'Select a model and enter an API key.'));
      return;
    }
    const next = new AbortController();
    controller.current = next;
    setError('');
    setPending(question);
    onPending(true);
    setConfig(false);
    try {
      const answer = await access.ask(
        {
          providerId,
          model,
          apiKey: settings.key.trim(),
          kind,
          practice,
          question,
          language: locale,
          source: paper
            ? sourceForAI(
                paper,
                kind === 'outline' ? undefined : section,
                step === undefined ? undefined : section?.proof[step],
              )
            : '',

          history:
            kind === 'outline'
              ? []
              : turns.slice(-5).map(({ question, answer }) => ({ question, answer: answer.slice(0, 12000) })),
        },
        next.signal,
      );
      if (next.signal.aborted) return;
      const result =
        answer.answer +
        (answer.truncated ? tx('\n\n回答已截断，可以继续追问。', '\n\nAnswer truncated. Ask a follow-up.') : '');
      update({ turns: [...notes.turns, { kind, question, answer: result, step, model }] });
      setText('');

      setKind('question');
    } catch (e) {
      if (!next.signal.aborted) setError(e instanceof Error ? e.message : tx('问题发送失败。', 'Unable to send.'));
    } finally {
      controller.current = undefined;
      if (!next.signal.aborted || input.current) onPending(false);
      setPending('');
    }
  }
  return (
    <aside id="reading-assistant" class="reader-assistant" aria-busy={!!pending}>
      <header>
        <button aria-pressed={tab === 'ask'} onClick={() => setTab('ask')}>
          <Icon name="message-square" />
          {tx('AI 讨论', 'Ask AI')}
        </button>
        <button aria-pressed={tab === 'note'} onClick={() => setTab('note')}>
          <Icon name="file-pen" />
          {tx('我的笔记', 'My notes')}
        </button>
        <button
          class="reader-settings"
          title={tx('模型设置', 'Model settings')}
          aria-label={tx('模型设置', 'Model settings')}
          aria-expanded={config}
          onClick={() => {
            setConfig(!config);
            setTab('ask');
          }}
        >
          <Icon name="sliders-horizontal" />
        </button>
      </header>
      {tab === 'note' ? (
        <div class="reader-note">
          <textarea
            value={notes.note}
            onInput={e => update({ note: e.currentTarget.value })}
            placeholder={tx('记下自己的理解、疑问和待验证的步骤…', 'Record a question or a detail to check…')}
          />
          <small>{tx('自动保存到此浏览器', 'Saved in this browser')}</small>
        </div>
      ) : (
        <>
          {config && (
            <ReadingModel
              access={access}
              settings={settings}
              onSettings={onSettings}
              done={() => {
                setConfig(false);
                setError('');
              }}
            />
          )}
          <div class="reader-log" ref={history} aria-live="polite">
            {!turns.length && !pending && !config && (
              <div class="reader-prompts">
                {guide && paper ? (
                  <div class="reader-guide">
                    <h2>{tx('示例导读', 'Sample guide')}</h2>
                    <h3>{tx('假设与结论', 'Hypotheses and conclusion')}</h3>
                    <p>
                      {tx(
                        '在实内积空间中，向量沿一组标准正交方向的投影长度平方和，至多等于向量长度的平方。',
                        'In a real inner product space, squared lengths of projections onto orthonormal directions sum to at most the squared length of the vector.',
                      )}
                    </p>
                    <h3>{tx('证明主线', 'Proof strategy')}</h3>
                    <p>
                      {tx(
                        '由引理 1，投影与余项正交。勾股恒等式把长度平方拆成两项，舍去非负的余项就得到上界。',
                        'Lemma 1 makes the projection and residual orthogonal. Apply Pythagoras and discard the nonnegative residual term.',
                      )}
                    </p>
                    <Citations paper={paper} text="[L. 7] [L. 15] [L. 22] [L. 25]" open={openSource} />
                  </div>
                ) : (
                  <>
                    <Icon name="message-circle-question" />
                    <h2>
                      {paper
                        ? tx('想弄懂哪一步？', 'Where did you get stuck?')
                        : tx('想讨论什么数学问题？', 'What would you like to explore?')}
                    </h2>
                  </>
                )}
                {questions.map(q => (
                  <button
                    key={q}
                    onClick={() => {
                      setText(practice && notes.draft ? q + '\n' + notes.draft : q);
                      setKind(practice ? 'review' : 'question');
                      clearStep();
                      input.current?.focus();
                    }}
                  >
                    {q}
                    <Icon name="arrow-up-right" />
                  </button>
                ))}
              </div>
            )}
            {turns.map((turn, i) => (
              <div class="reader-turn" key={i}>
                <div class="reader-user">
                  <ChatMessageContent text={turn.question} />
                </div>
                <small>
                  {tx('AI 补充', 'AI response')} · {turn.model}
                  {turn.step !== undefined ? tx(` · 第 ${turn.step + 1} 步`, ` · Step ${turn.step + 1}`) : ''}
                </small>
                <ChatMessageContent text={turn.answer} />
                {paper && <Citations paper={paper} text={turn.answer} open={openSource} />}
              </div>
            ))}
            {pending && (
              <div class="reader-turn">
                <div class="reader-user">{pending}</div>
                <span class="spinner" /> {tx('正在思考…', 'Thinking…')}
              </div>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          <div class="reader-compose">
            {(step !== undefined || kind !== 'question') && (
              <div class="reader-target">
                {kind === 'outline'
                  ? intent.outline
                  : step !== undefined
                    ? tx(`证明 · 第 ${step + 1} 步`, `Proof · Step ${step + 1}`)
                    : intent[kind]}
                <button
                  disabled={!!pending}
                  aria-label={tx('取消引用', 'Clear context')}
                  onClick={() => {
                    clearStep();
                    setKind('question');
                    setText('');
                  }}
                >
                  <Icon name="x" />
                </button>
              </div>
            )}
            <textarea
              ref={input}
              maxLength={12000}
              rows={3}
              value={text}
              disabled={!!pending}
              onInput={e => setText(e.currentTarget.value)}
              onKeyDown={e => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.isComposing) void send();
              }}
              placeholder={
                practice
                  ? tx('写下推导或附上手写照片…', 'Type your steps or attach handwriting…')
                  : tx('写下问题或推导，支持 TeX…', 'Ask a question or write a proof in TeX…')
              }
            />
            <div>
              {!practice && (
                <NotebookEntry
                  access={access}
                  input={input}
                  disabled={!!pending}
                  settings={settings}
                  onSettings={onSettings}
                  context={{
                    scope: 'read:' + bookId + ':' + sectionIndex,
                    title: section?.title || tx('讨论手稿', 'Discussion notes'),
                    problem: section?.statement.text || text,
                    source: paper && section ? citation(bookId, paper, sectionIndex) : undefined,
                  }}
                  insertLimit={12000 - (text.trimEnd() ? text.trimEnd().length + 2 : 0)}
                  insert={work => setText([text.trimEnd(), work].filter(Boolean).join('\n\n'))}
                />
              )}
              <button class="reader-model" onClick={() => setConfig(!config)}>
                {model || tx('配置模型', 'Model')}
                <Icon name="chevron-down" />
              </button>
              {pending ? (
                <button class="reader-primary" onClick={() => controller.current?.abort()}>
                  {tx('停止', 'Stop')}
                </button>
              ) : (
                <button
                  class="reader-primary"
                  disabled={!text.trim()}
                  aria-label={tx('发送', 'Send')}
                  onClick={() => void send()}
                >
                  <Icon name="arrow-up" />
                </button>
              )}
            </div>
          </div>
          <footer>
            {tx('AI 意见仅供参考，Lean 验收见解题结果。', 'AI suggestions · Lean checks appear in Solve.')}
          </footer>
        </>
      )}
    </aside>
  );
}

function Citations({ paper, text, open }: { paper: Manuscript; text: string; open: (part: Excerpt) => void }) {
  const markers = text.matchAll(paper.pdf ? /\[p\.\s*(\d+)\]/giu : /\[L\.\s*(\d+)\]/giu);
  const numbers = new Set(Array.from(markers, match => Number(match[1])));
  if (!numbers.size) return null;
  const total = paper.pdf ? paper.pages.length : paper.pages[0]!.split('\n').length;
  return (
    <div class="reader-inline">
      {[...numbers]
        .filter(n => n >= 1 && n <= total)
        .map(n => (
          <button class="reader-marker" key={n} onClick={() => open({ line: n, page: n, text: '' })}>
            {paper.pdf ? 'p. ' : 'L. '}
            {n} <Icon name="arrow-up-right" />
          </button>
        ))}
    </div>
  );
}

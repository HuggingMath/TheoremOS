import { createContext } from 'preact';
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { WebExplanationDocument, WebExplanationLines, WebExplainTurn } from '../shared';
import {
  matchingPassages,
  proofPassages,
  type lemmaIndex,
  type PassageFilter,
  type ProofAnswer,
} from '../explanationPassages';
import { locale } from '../i18n';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

export type AskProof = (
  request: {
    section: number;
    step: number;
    question: string;
    turns: WebExplainTurn[];
    apiKey: string;
  },
  signal: AbortSignal,
) => Promise<ProofAnswer>;

type Reader = {
  document: WebExplanationDocument;
  lemmas: ReturnType<typeof lemmaIndex>;
  label: (lines: WebExplanationLines, file?: { file: string; offset: number }) => string;
  ask?: AskProof;
  needsKey: boolean;
};
export const QuestionContext = createContext<Reader | null>(null);
const zh = locale === 'zh';
const labels = zh
  ? {
      current: '本段',
      statement: '本节条件与结论',
      lemma: '本段引用的引理',
      definition: '定义',
      earlier: '用到的前文',
      later: '使用本段结论',
      application: '引用整条引理',
      neighbor: '相邻段落',
      why: '推理依据',
      motivation: '构造动机',
      calculation: '计算细节',
    }
  : {
      current: 'This paragraph',
      statement: 'Hypotheses and conclusion',
      lemma: 'Cited lemma',
      definition: 'Definition',
      earlier: 'Earlier result',
      later: 'Uses this paragraph',
      application: 'Cites the whole lemma',
      neighbor: 'Nearby paragraph',
      why: 'Reasoning',
      motivation: 'Motivation',
      calculation: 'Calculation',
    };
const shortcuts = zh
  ? { why: '依据是什么？', premises: '用了哪些条件？', uses: '后面哪里用到？' }
  : { why: 'Why does it hold?', premises: 'Which premises?', uses: 'Where is it used?' };

type Position = { section: number; step: number; topic?: boolean };
export function AskStep(props: Position) {
  const [open, setOpen] = useState<boolean>();
  const id = (props.topic ? 'ask-topic-' : 'ask-step-') + props.section + '-' + props.step;
  return (
    <div class="explain-ask">
      <div class="explain-questions">
        <button
          type="button"
          aria-controls={open ? id : undefined}
          aria-expanded={!!open}
          onClick={() => setOpen(!open)}
        >
          <Icon name="message-square" />
          {open ? (zh ? '收起问答' : 'Close discussion') : zh ? '问这一步' : 'Ask about this step'}
        </button>
      </div>
      {open !== undefined && <QuestionPanel id={id} open={open} {...props} />}
    </div>
  );
}

type Turn = ProofAnswer & { question: string; online: boolean };
function QuestionPanel({ id, section, step, open }: Position & { id: string; open: boolean }) {
  const reader = useContext(QuestionContext)!;
  const { document, lemmas, ask, needsKey } = reader;
  const passages = useMemo(() => proofPassages(document, section, step, lemmas), [document, lemmas, section, step]);
  const [history, setHistory] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const controller = useRef<AbortController>();
  const key = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) {
      controller.current?.abort();
      if (key.current) key.current.value = '';
    }
    return () => controller.current?.abort();
  }, [open]);
  useEffect(() => {
    if (history.length) result.current?.scrollIntoView({ block: 'nearest' });
  }, [history]);
  const remember = (turn: Turn) => {
    setHistory(previous => [...previous.slice(-5), turn]);
    setError('');
  };
  function lookup(question: string, filter?: PassageFilter) {
    if (!question || pending) return;
    const sources = matchingPassages(passages, question, filter).slice(0, 5);
    remember({ question, answer: '', sources, online: false });
    if (!filter) setDraft('');
  }
  async function send() {
    const question = draft.trim();
    if (!ask || !question || controller.current) return;
    if (key.current && !key.current.reportValidity()) return;
    const apiKey = key.current?.value.trim() ?? '';
    if (key.current) key.current.value = '';
    const next = new AbortController();
    controller.current = next;
    setError('');
    setPending(true);
    try {
      const turns = history
        .filter(turn => turn.online && turn.answer)
        .slice(-3)
        .map(({ question, answer }) => ({ question, answer }));
      const reply = await ask({ section, step, question, turns, apiKey }, next.signal);
      if (next.signal.aborted) return;
      remember({ ...reply, question, online: true });
      setDraft('');
    } catch (e) {
      if (!next.signal.aborted) setError(e instanceof Error ? e.message : zh ? '发送失败' : 'Request failed');
    } finally {
      if (controller.current === next) {
        controller.current = undefined;
        setPending(false);
      }
    }
  }
  const latest = history.at(-1);
  return (
    <div class="explain-ask-panel" id={id} hidden={!open}>
      <div class="explain-questions">
        {Object.entries(shortcuts).map(([kind, question]) => (
          <button key={kind} type="button" disabled={pending} onClick={() => lookup(question, kind as PassageFilter)}>
            {question}
          </button>
        ))}
      </div>
      {history.length > 1 && (
        <details>
          <summary>{zh ? '之前的问题' : 'Previous questions'}</summary>
          {history.slice(0, -1).map((turn, i) => (
            <Answer key={i} turn={turn} id={id + '-previous-' + i} reader={reader} />
          ))}
        </details>
      )}
      <div ref={result} aria-live="polite">
        {latest && <Answer turn={latest} id={id} reader={reader} />}
      </div>
      <form
        onSubmit={event => {
          event.preventDefault();
          lookup(draft.trim());
        }}
      >
        <input
          type="text"
          aria-label={zh ? '关于本段的问题' : 'Question about this paragraph'}
          maxLength={2000}
          value={draft}
          disabled={pending}
          autoComplete="off"
          placeholder={
            ask
              ? zh
                ? '输入问题或继续追问'
                : 'Ask a question or follow up'
              : zh
                ? '输入问题或关键词，查找相关原文'
                : 'Search passages by question or keyword'
          }
          onInput={event => setDraft(event.currentTarget.value)}
        />
        <button type="submit" class="button" disabled={pending || !draft.trim()}>
          {zh ? '查原文' : 'Find text'}
        </button>
      </form>
      {ask && (
        <div class="explain-ask-online">
          {needsKey && (
            <input
              type="password"
              aria-label="API Key"
              placeholder={zh ? '本次提问的 API Key' : 'API key for this question'}
              ref={key}
              autoComplete="off"
              minLength={8}
              maxLength={4096}
              required
              disabled={pending}
            />
          )}
          {pending ? (
            <button type="button" class="button" onClick={() => controller.current?.abort()}>
              {zh ? '停止回答' : 'Stop'}
            </button>
          ) : (
            <button type="button" class="button button-primary" disabled={!draft.trim()} onClick={send}>
              {zh ? '问 AI' : 'Ask AI'}
            </button>
          )}
        </div>
      )}
      {error && (
        <p class="inline-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Answer({ turn, id, reader }: { turn: Turn; id: string; reader: Reader }) {
  return (
    <div class="explain-ask-result">
      <strong>{turn.question}</strong>
      {turn.answer && (
        <>
          <small>{zh ? 'AI 回答 · 未经独立审阅' : 'AI answer · unreviewed'}</small>
          <p class="explain-rich">
            <Rich text={turn.answer} />
          </p>
        </>
      )}
      {!turn.sources.length && (
        <p>{zh ? '这一步的相关材料中没有找到足够依据。' : 'Insufficient evidence near this step.'}</p>
      )}
      {turn.sources.map((passage, i) => {
        const source = reader.document.sections[passage.section]!;
        const stage = id + '-' + i;
        const paragraph = passage.step === undefined ? undefined : passage.step + 1;
        return (
          <div key={stage} class="explain-ask-source">
            <small>
              {zh ? '原文' : 'Source'} · {labels[passage.kind]} · <Rich text={source.title || source.name} />
            </small>
            <p class="explain-rich">
              <Rich text={passage.text} />
            </p>
            <div class="explain-topic-links">
              <button
                type="button"
                class="text-button"
                data-action="mainline-jump"
                data-stage={stage}
                data-target={passage.section}
                data-paragraph={paragraph}
              >
                {paragraph
                  ? zh
                    ? '查看第 ' + paragraph + ' 段'
                    : 'Read paragraph ' + paragraph
                  : zh
                    ? '查看声明'
                    : 'Read statement'}
              </button>
              {passage.lines.map((lines, j) => (
                <button
                  key={j}
                  type="button"
                  class="text-button"
                  data-action="mainline-jump"
                  data-stage={stage + '-lean-' + j}
                  data-target={passage.section}
                  data-line={lines.start}
                >
                  Lean · {reader.label(lines, reader.lemmas.sourceFiles[passage.section])}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

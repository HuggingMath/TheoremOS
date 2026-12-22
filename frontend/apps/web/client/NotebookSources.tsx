import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import {
  anchorSteps,
  linesOf,
  matchesReview,
  plainMath,
  searchableSources,
  type Analysis,
  type Citation,
  type Notebook,
  type ResponseNote,
} from './derivationNotebook';
import { compareAssumptions, hypothesisReview, rankReferences, standardReferences } from './theoremTools';
import { hasTrial, trialFinding, trialScope } from './IntegerTrialPanel';
import { hypothesisLabels, stepName } from './NotebookTimeline';
import { Rich } from './richText';
import { ChatMessageContent } from './ui/ChatMessageContent';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const standards = standardReferences(locale);

export function HypothesisAnswer({
  response,
  work,
  focus,
  disabled,
}: {
  response: ResponseNote;
  work: Notebook;
  disabled: boolean;
  focus: (start: number, end: number) => void;
}) {
  const report = hypothesisReview(response);
  const end = linesOf(response.reviewPrefix ?? '').length - 1;
  const start = end - linesOf(response.selected).length + 1;
  const current = start >= 0 && start <= end && matchesReview(work, response);
  return (
    <div class="nb-assessment">
      {response.reviewPrefix && (
        <div class="nb-options">
          {current ? (
            <button disabled={disabled} onClick={() => focus(start, end)}>
              {stepName(start, end)}
            </button>
          ) : (
            <small>
              {tx('原推导或引用已修改，以下是当时的分析。', 'Earlier analysis of a different argument or citation.')}
            </small>
          )}
          <small>{tx('AI 建议，需自行核实', 'AI suggestion · check independently')}</small>
        </div>
      )}
      {response.kind === 'generalize' && <p class="nb-resume">{response.question}</p>}
      {report ? (
        <>
          <Rich text={report.application} />
          {report.checks.map((check, index) => (
            <article key={index}>
              <small>
                S{check.source + 1} · {response.citations[check.source]!.label}
              </small>
              <div class="nb-hypothesis" data-status={check.status}>
                <strong>{hypothesisLabels[check.status]}</strong>
                <Rich text={check.condition} />
              </div>
              <p>
                <Rich text={check.basis} />
              </p>
              <p>
                <Rich text={tx('下一步 · ', 'Next · ') + check.next} />
              </p>
            </article>
          ))}
        </>
      ) : (
        <ChatMessageContent text={response.answer} />
      )}
    </div>
  );
}

export function Source({ item }: { item: Citation }) {
  const params = new URLSearchParams({
    lang: locale,
    mode: 'read',
    paper: item.book,
    section: String(item.section + 1),
  });
  return (
    <div class="nb-source">
      {item.book.startsWith('standard:') ? (
        <strong>
          {item.label} <small>· {tx('常用定理', 'Reference')}</small>
        </strong>
      ) : (
        <a href={'?' + params} target="_blank" rel="noopener noreferrer">
          {item.label} ↗
        </a>
      )}
      {item.arxiv && (
        <a href={'https://arxiv.org/abs/' + item.arxiv} target="_blank" rel="noreferrer">
          arXiv · {item.arxiv}
        </a>
      )}
      <div>
        <Rich text={item.quote} />
      </div>
    </div>
  );
}

type AnalysisProps = {
  work: Notebook;
  change: (patch: Partial<Notebook>) => void;
  ask: (k: Analysis, question: string) => Promise<void>;
  disabled: boolean;
};

function Variation({ work, change, ask, disabled }: AnalysisProps) {
  const lines = linesOf(work.text);
  const start = work.start === work.end ? Math.max(0, work.start - 1) : work.start;
  const [before, setBefore] = useState(() => lines.slice(start, work.end).join(', '));
  const [after, setAfter] = useState('');
  const [tested, setTested] = useState(false);
  const goal = lines[work.end]!;
  const original = before.trim();
  const revised = after.trim();
  const valid = original && original !== revised && original.length <= 3000;
  const proposal =
    tx('原假设', 'Original') +
    ' · ' +
    original +
    '\n' +
    (revised ? tx('改为', 'Replace with') + ' · ' + revised : tx('删除这条假设', 'Remove this hypothesis'));
  const plan = stepName(work.start, work.end) + ' · ' + proposal;
  const next = [work.next, plan].filter(Boolean).join('\n');
  const planned = ('\n' + work.next + '\n').includes('\n' + plan + '\n');
  const comparison = useMemo(
    () => tested && compareAssumptions(original, revised, goal),
    [tested, original, revised, goal],
  );
  const anchor = anchorSteps(lines, { start, end: work.end });
  const pending = comparison
    ? [comparison.variant, comparison.original].filter(item => !hasTrial(work.experiments ?? [], anchor, item.trial))
    : [];
  return (
    <details class="nb-variation">
      <summary>{tx('改变假设，检验结论', 'Change a hypothesis')}</summary>
      <div class="nb-variant-fields">
        <label class="nb-label">
          {tx('原假设', 'Original hypothesis')}
          <textarea
            rows={2}
            maxLength={3000}
            value={before}
            disabled={disabled}
            placeholder={tx('从题设或定理中选一个条件', 'A premise from the problem or theorem')}
            onInput={e => {
              setBefore(e.currentTarget.value);
              setTested(false);
            }}
          />
        </label>
        <label class="nb-label">
          {tx('新假设', 'Replacement')}
          <textarea
            rows={2}
            maxLength={3000}
            value={after}
            disabled={disabled}
            placeholder={tx('留空表示去掉原假设', 'Leave empty to remove it')}
            onInput={e => {
              setAfter(e.currentTarget.value);
              setTested(false);
            }}
          />
        </label>
        <div class="nb-options">
          <button disabled={disabled || !valid} class="nb-main" onClick={() => void ask('generalize', proposal)}>
            {tx('AI 分析影响', 'Analyze with AI')}
          </button>
          <button disabled={disabled || !valid} onClick={() => setTested(true)}>
            {tx('对比整数样例', 'Test integers')}
          </button>
          <button disabled={disabled || !valid || next.length > 4000 || planned} onClick={() => change({ next })}>
            {planned ? tx('已记为下一步', 'Added to plan') : tx('记为下一步', 'Add to plan')}
          </button>
        </div>
        {original.length > 3000 && (
          <small>{tx('请将原假设缩短至 3000 字以内。', 'Shorten the original hypothesis to 3,000 characters.')}</small>
        )}
        {!planned && next.length > 4000 && (
          <small>{tx('下一步笔记最多保存 4000 字。', 'The next step can hold up to 4,000 characters.')}</small>
        )}
        {tested && (
          <div role="status" class="nb-comparison">
            {comparison ? (
              <>
                <small>
                  {tx('整数范围', 'Integer domain')} · {trialScope(comparison.original.trial)}
                </small>
                <p>
                  {tx('原假设', 'Original')} · {trialFinding(comparison.original.result)}
                </p>
                <p>
                  {tx('变更后', 'Variant')} · {trialFinding(comparison.variant.result)}
                </p>
                <button
                  disabled={disabled || !pending.length}
                  onClick={() => {
                    const now = Date.now();
                    change({
                      experiments: [
                        ...pending.map(item => ({ ...item, ...anchor, time: now })),
                        ...(work.experiments ?? []),
                      ],
                    });
                  }}
                >
                  {pending.length ? tx('记入研究记录', 'Record results') : tx('已记入时间线', 'In timeline')}
                </button>
              </>
            ) : (
              <p>
                {tx(
                  '整数对比支持 x 的多项式等式或不等式，多个条件用逗号隔开。其他假设可用 AI 分析。',
                  'Use polynomial relations in x, separated by commas, or use AI for other hypotheses.',
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

export function Sources({
  work,
  owner,
  change,
  ask,
  disabled,
  ready,
  back,
}: AnalysisProps & {
  owner: string;
  ready: boolean;
  back: () => void;
}) {
  const [query, setQuery] = useState('');
  const [refs, setRefs] = useState<Citation[]>();
  const [error, setError] = useState(false);
  const [limit, setLimit] = useState(0);
  const evidence = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void searchableSources(owner)
      .then(setRefs)
      .catch(() => setError(true));
  }, [owner]);
  const lines = linesOf(work.text);
  const selected = ready ? lines.slice(work.start, work.end + 1) : [];
  const focus = ready ? [lines[work.start - 1], ...selected].join(' ') : '';
  const { results, related } = useMemo(
    () => rankReferences([...(refs ?? []), ...standards], query, focus),
    [refs, query, focus],
  );
  const suggesting = ready && !query.trim() && !limit;
  const visible = suggesting ? Math.min(related, 3) : limit || 4;
  function cite(item: Citation) {
    change({ sources: [...work.sources, item] });
    if (matchMedia('(max-width: 850px)').matches)
      requestAnimationFrame(() => evidence.current?.scrollIntoView({ block: 'start' }));
  }
  return (
    <section class="nb-sources">
      <div>
        <div class="nb-row">
          <h2>{tx('查找定理', 'Find a theorem')}</h2>
          <a target="_blank" rel="noopener noreferrer" href={'?mode=read&lang=' + locale}>
            {tx('导入论文', 'Import paper')} ↗
          </a>
        </div>
        <input
          type="search"
          aria-label={tx('检索定理', 'Search theorems')}
          placeholder={tx('定理名、关键词、公式或 arXiv 编号', 'Theorem, keywords, TeX or arXiv ID')}
          value={query}
          onInput={e => {
            setQuery(e.currentTarget.value);
            setLimit(0);
          }}
        />
        <small>
          {tx('本机论文、示例讲义与常用定理', 'Local papers, sample and standard results')}
          {suggesting && related > 0 && tx(' · 选行匹配', ' · Matches for this step')}
        </small>
        {refs && suggesting && !related && (
          <small>
            {tx('未找到相似步骤，可输入定理名或关键词。', 'Try a theorem name or keyword to find more results.')}
          </small>
        )}
        {error && <p role="alert">{tx('暂时无法读取本机论文。', 'Local papers unavailable.')}</p>}
        {refs && !results.length && <p>{tx('未找到匹配的定理。', 'No matching theorems.')}</p>}
        <div class="nb-candidates">
          {results.slice(0, visible).map(item => {
            const used = work.sources.some(s => s.book === item.book && s.section === item.section);
            return (
              <article key={item.book + ':' + item.section}>
                <Source item={item} />
                <button disabled={used || disabled} onClick={() => cite(item)}>
                  {used ? tx('已引用', 'Cited') : tx('引用', 'Cite')}
                </button>
              </article>
            );
          })}
        </div>
        {results.length > visible && (
          <button onClick={() => setLimit(visible + 4)}>
            {suggesting && related <= visible
              ? tx('浏览其他定理', 'Browse other results')
              : tx('加载更多', 'Show more')}
          </button>
        )}
      </div>
      <div ref={evidence} class="nb-evidence">
        <div class="nb-row">
          <h2>{ready ? stepName(work.start, work.end) : tx('推导', 'Argument')}</h2>
          <button disabled={disabled} onClick={back}>
            {tx('返回推导', 'Back to steps')}
          </button>
        </div>
        {ready ? (
          <div class="nb-resume">
            {selected.map((line, i) => (
              <div key={i}>
                <Rich text={plainMath(line)} />
              </div>
            ))}
          </div>
        ) : (
          <small>{tx('请先在推导页核对文字。', 'Confirm the steps first.')}</small>
        )}
        {work.sources.length ? (
          <>
            {work.sources.map((item, i) => (
              <article key={item.book + ':' + item.section}>
                <div class="nb-row">
                  <small>
                    S{i + 1} · {tx('引用依据', 'Evidence')}
                  </small>
                  <button
                    disabled={disabled}
                    onClick={() => change({ sources: work.sources.filter((_, n) => n !== i) })}
                  >
                    {tx('移除', 'Remove')}
                  </button>
                </div>
                <Source item={item} />
              </article>
            ))}
            <div class="nb-options">
              <button class="nb-main" disabled={!ready || disabled} onClick={() => void ask('conditions', '')}>
                {tx('核对适用条件', 'Check hypotheses')}
              </button>
              <button disabled={!ready || disabled} onClick={() => void ask('compare', '')}>
                {tx('对比已有工作', 'Compare results')}
              </button>
            </div>
          </>
        ) : (
          <small>{tx('引用定理后，可逐项核对适用条件。', 'Cite a theorem to check its hypotheses.')}</small>
        )}
        {ready && <Variation work={work} disabled={disabled} ask={ask} change={change} />}
      </div>
    </section>
  );
}

import { Component, render } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { proofReadingId } from '../shared';
import type {
  WebExplanation,
  WebExplanationDocument,
  WebExplanationGoals,
  WebExplanationLines,
  WebExplanationLink,
  WebExplanationOverview,
  WebExplanationPhase,
  WebExplanationSection,
  WebExplanationUse,
} from '../shared';
import { effortLabels, formatDuration, formatTokens } from '../presentation';
import { locale, t } from '../i18n';
import {
  explanationEstimate,
  explanationStages,
  hasMainReading,
  hasProofBrief,
  lemmaIndex,
  sectionFolded,
  teachingSentences,
  type ProofDepth,
  type ReadingDetail,
  type StepRef,
} from './explainText';
import {
  explanationModelRequestFailuresText,
  explanationReasonText,
  explanationUnavailableText,
} from './explanationState';
import { ChosenBar, ProblemCard, type FragmentStep } from './correspondence';
import { LeanName, Rich, type RichLink } from './richText';
import { Icon, Spinner } from './ui/Icon';
import { fill } from './ui/Section';
import { topicIndex, topicReading, type ProofTopic, type TopicKind } from './explainTopics';
import { AskStep, QuestionContext, type AskProof } from './explainQuestions';
import { explanationSolutionRoute } from './explainSolutionRoute';
import { SolutionRouteGraph } from './ui/SolutionRouteGraph';

/** What explain.ts draws from; every button carries a data-action that explain.ts handles. */
export type ExplainView = {
  overview: WebExplanationOverview;
  target: string;
  language: 'zh' | 'en';
  pane: 'lean' | 'prose';
  sync: boolean;
  compare: boolean;
  explanation?: WebExplanation;
  ask?: AskProof;
  document?: WebExplanationDocument;
  documentError?: string;
  active?: StepRef;
  /** A Lean proof line the reader chose that no step quotes. */ gap?: number;
  /** The 原题 pairs the reader last chose (a fragment or a pair in its list). */ chosen?: ReadonlySet<number>;
  /** Where the last click on a 原题 fragment or pair stands, shown above the Lean on a phone. */ step?: FragmentStep;
  dialog?: 'generate' | 'cancel' | 'delete' | 'contents';
  busy: boolean;
  error?: string;
  now: number;
  /** An offline report: the Markdown is a blob URL, and nothing can be generated or deleted. */ report?: {
    href: string;
    filename: string;
  };
  /** A jump has a previous reading position to return to. */ canReturn?: boolean;
  /** Which declaration was in view when the contents dialog opened. */ readingSection?: number;
  onRouteOpen?: (target: string) => void;
  /** `outline` shows each declaration's statement only; `opened` are the sections whose steps the reader unfolded. */
  detail?: ReadingDetail;
  proofDepth?: ProofDepth;
  opened?: ReadonlySet<number>;
  /** The route node a link named or the reader chose, and where a choice is reported. */
  node?: string;
  onRouteSelect?: (id: string) => void;
  /** The optional graph stays mounted while the reader follows the prose. */
  routeOpen?: boolean;
  onRouteToggle?: (open: boolean) => void;
};

const kinds: Record<WebExplanationSection['kind'], string> = {
  theorem: t('引理'),
  definition: t('定义'),
  instance: t('实例'),
  opaque: t('定义'),
  axiom: t('公理'),
  inductive: t('归纳类型'),
  structure: t('结构'),
  class: t('类型类'),
};
const hours = (seconds: number) =>
  seconds === 0
    ? t('不限')
    : seconds >= 3600
      ? t('约 {0} 小时', (seconds / 3600).toFixed(1))
      : t('约 {0} 分钟', Math.max(1, Math.round(seconds / 60)));
export const linesLabel = (lines: readonly WebExplanationLines[]) =>
  t(
    '第 {0} 行',
    lines.map(item => (item.start === item.end ? String(item.start) : `${item.start}–${item.end}`)).join(', '),
  );
const Fact = (props: { label: string; value: string; mono?: boolean; wide?: boolean }) => (
  <div class={props.wide ? 'explain-fact-wide' : undefined}>
    <dt>{props.label}</dt>
    <dd class={props.mono ? 'mono' : undefined}>{props.value}</dd>
  </div>
);

/** The target, explanation language, and reading layout. */
function Toolbar(view: ExplainView) {
  const { targets } = view.overview;
  const language = (value: 'zh' | 'en', label: string) => (
    <button type="button" data-action="language" data-language={value} aria-pressed={view.language === value}>
      {label}
    </button>
  );
  const pane = (value: 'lean' | 'prose', label: string) => (
    <button type="button" data-action="pane" data-pane={value} aria-pressed={view.pane === value}>
      {label}
    </button>
  );
  return (
    <>
      {(targets.length > 1 || !view.document) && (
        <div class="explain-target">
          {targets.length > 1 ? (
            <>
              <label for="explain-target-select">{t('目标定理')}</label>
              <select id="explain-target-select" translate={false} value={view.target}>
                {targets.map(item => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <span class="explain-target-label">{t('目标定理')}</span>
              <code translate={false}>
                <LeanName name={view.target} />
              </code>
            </>
          )}
        </div>
      )}
      {!view.report && (
        <div class="source-switch explain-language-switch" role="group" aria-label={t('讲解语言')}>
          {language('zh', t('中文'))}
          {language('en', t('英文'))}
        </div>
      )}
      {view.document && (
        <div class="source-switch explain-layout-switch" role="group" aria-label={t('阅读布局')}>
          <button type="button" data-action="layout" data-layout="read" aria-pressed={!view.compare}>
            {t('单栏阅读')}
          </button>
          <button type="button" data-action="layout" data-layout="compare" aria-pressed={view.compare}>
            {t('Lean 对照')}
          </button>
        </div>
      )}
      <div class="source-switch explain-pane-switch" role="group" aria-label={t('显示的一侧')}>
        {pane('lean', 'Lean')}
        {pane('prose', t('讲解'))}
      </div>
    </>
  );
}

/** The saved document's reading controls and actions. */
function ProseHead(view: ExplainView) {
  const approved = view.explanation?.status === 'approved';
  const hasLemmas = view.document && hasMainReading(view.document);
  const canDelete = view.explanation && !view.report && !['queued', 'running'].includes(view.explanation.status);
  if (!view.document && !approved && !canDelete) return null;
  const query = new URLSearchParams({
    target: view.target,
    language: view.language,
  }).toString();
  return (
    <div class="explain-head-actions">
      {view.canReturn && (
        <button
          type="button"
          class="text-button explain-return"
          data-action="return"
          aria-label={t('返回阅读位置')}
          title={t('回到跳转前的位置，和浏览器的后退一样')}
        >
          <Icon name="arrow-left" />
          <span>{t('返回阅读位置')}</span>
        </button>
      )}
      {view.document && (
        <div class="source-switch explain-detail-switch" role="group" aria-label={t('讲解详略')}>
          <button type="button" data-action="detail" data-detail="outline" aria-pressed={view.detail === 'outline'}>
            {view.document.guide && hasProofBrief(view.document)
              ? locale === 'zh'
                ? '导读'
                : 'Guide'
              : hasProofBrief(view.document)
                ? locale === 'zh'
                  ? '速览'
                  : 'Brief'
                : t('概要')}
          </button>
          {hasLemmas && (
            <button type="button" data-action="detail" data-detail="main" aria-pressed={view.detail === 'main'}>
              {locale === 'zh' ? '主证明' : 'Main proof'}
            </button>
          )}
          <button
            type="button"
            data-action="detail"
            data-detail="steps"
            aria-pressed={view.detail !== 'outline' && !(hasLemmas && view.detail === 'main')}
          >
            {hasLemmas ? (locale === 'zh' ? '全部' : 'All') : t('逐步')}
          </button>
        </div>
      )}
      {view.document && (
        <select
          id="explain-proof-depth"
          aria-label={locale === 'zh' ? '讲解深度' : 'Explanation depth'}
          value={view.proofDepth ?? 'paper'}
        >
          <option value="paper">{locale === 'zh' ? '论文式证明' : 'Paper style'}</option>
          <option value="detailed">{locale === 'zh' ? '详细推导' : 'Detailed derivation'}</option>
          <option value="guided">{locale === 'zh' ? '逐步教学' : 'Guided reading'}</option>
        </select>
      )}
      {view.document && (
        <label class="explain-sync">
          <input type="checkbox" id="explain-sync" checked={view.sync} />
          <span>{t('同步滚动')}</span>
        </label>
      )}
      {view.document && view.document.sections.length > 1 && (
        <button
          type="button"
          class="icon-button explain-contents-button"
          data-action="contents"
          aria-haspopup="dialog"
          aria-label={t('证明目录')}
          title={t('证明目录')}
        >
          <Icon name="list" />
          <span>{t('证明目录')}</span>
        </button>
      )}
      {view.report ? (
        <a
          class="icon-button"
          href={view.report.href}
          download={view.report.filename}
          aria-label={t('下载 Markdown')}
          title={t('下载 Markdown')}
        >
          <Icon name="download" />
        </a>
      ) : (
        approved && (
          <a
            class="icon-button"
            href={`/api/runs/${encodeURIComponent(view.overview.run.id)}/explanations/markdown?${query}`}
            download
            aria-label={t('下载 Markdown')}
            title={t('下载 Markdown')}
          >
            <Icon name="download" />
          </a>
        )
      )}
      {canDelete && (
        <button type="button" class="icon-button" data-action="delete" aria-label={t('删除讲解')} title={t('删除讲解')}>
          <Icon name="trash-2" />
        </button>
      )}
    </div>
  );
}

/** The right pane: what can be generated, the progress of a generation, why it stopped, or the explanation itself. */
function Prose(view: ExplainView) {
  const { generation } = view.overview,
    explanation = view.explanation;
  const declarations = view.overview.targets.find(item => item.name === view.target)?.declarations ?? 1;
  if (explanation?.status === 'approved') {
    if (view.document)
      return (
        <DocumentView
          key={explanation.id}
          ask={view.ask}
          needsKey={generation.available && generation.key === 'required'}
          document={view.document}
          proof={view.overview.run.proof}
          runId={view.overview.run.id}
          active={view.active}
          gap={view.gap}
          chosen={view.chosen}
          onRouteOpen={view.onRouteOpen}
          detail={view.detail}
          proofDepth={view.proofDepth ?? 'paper'}
          opened={view.opened}
          node={view.node}
          onRouteSelect={view.onRouteSelect}
          routeOpen={view.routeOpen}
          onRouteToggle={view.onRouteToggle}
        />
      );
    return view.documentError ? (
      <div class="inline-error" role="alert">
        {view.documentError}
      </div>
    ) : (
      <p class="explain-state" role="status">
        <Spinner />
        {t('正在读取讲解…')}
      </p>
    );
  }
  if (explanation && (explanation.status === 'queued' || explanation.status === 'running'))
    return <ProgressView explanation={explanation} now={view.now} />;
  if ('reason' in generation)
    return (
      <div class="explain-card">
        {explanation && <StoppedView explanation={explanation} />}
        <div class="empty-state compact">
          <Icon name="book-open" />
          <p>{explanationUnavailableText(generation.reason)}</p>
        </div>
      </div>
    );
  // The reference run measures the concise workflow, not a planned and reader-reviewed article.
  const estimate = proofReadingId.test(view.overview.run.id)
    ? undefined
    : explanationEstimate(declarations, generation.reference, generation);
  return (
    <div class="explain-card">
      {explanation ? (
        <StoppedView explanation={explanation} />
      ) : (
        <>
          <h2>{t('还没有这份讲解')}</h2>
          <p>
            {t(
              '模型从 Lean 证明出发写出自然语言证明：每个声明一节，每一步注明它对应的 Lean 行与用到的引理，再由独立的审核模型逐步对照 Lean 检查。',
            )}
          </p>
        </>
      )}
      {estimate ? (
        <p class="explain-estimate">
          {t('预计{0}，约 {1} Token。', hours(estimate.seconds), formatTokens(estimate.tokens))}
        </p>
      ) : (
        <p class="explain-estimate">
          {locale === 'zh'
            ? '生成期间可查看已用时间和 Token 用量。'
            : 'Track elapsed time and token usage during generation.'}
        </p>
      )}
      <button type="button" class="button button-primary" data-action="generate">
        {fill(explanation ? t('{0}重新生成') : t('{0}生成讲解'), <Icon name={explanation ? 'rotate-ccw' : 'play'} />)}
      </button>
    </div>
  );
}

const phaseTitle: Record<WebExplanationPhase, string> = {
  waiting_review: t('等待原题含义审核'),
  queued: t('排队等待生成'),
  preparing: t('正在准备 Lean 环境'),
  extracting: t('正在提取证明结构'),
  planning: locale === 'zh' ? '正在梳理证明思路' : 'Planning the proof exposition',
  reading: locale === 'zh' ? '正在独立复核正文推理' : 'Reviewing the argument from the prose alone',
  writing: t('正在撰写讲解'),
  auditing: t('正在逐步审核'),
  revising: t('按审核意见修改'),
  retrying: t('模型调用失败，正在重试'),
  finishing: t('正在整理讲解'),
};
const phaseDescription: Partial<Record<WebExplanationPhase, string>> = {
  waiting_review: t('原题含义审核通过后会自动安排讲解。'),
  auditing: t('审核模型正在逐步对照讲解和 Lean 证明。'),
  retrying: t('正在重新连接模型服务。可以稍后回来看结果。'),
};
function ProgressView({ explanation, now }: { explanation: WebExplanation; now: number }) {
  const progress = explanation.progress,
    phase = progress?.phase ?? (explanation.status === 'queued' ? 'queued' : 'preparing');
  const elapsed = now - Date.parse(explanation.createdAt);
  const batches = progress?.batches ?? 0,
    approved = progress?.approvedBatches ?? 0;
  const hasFailures = (progress?.modelRequestFailures ?? 0) > 0;
  const phaseIcon = phase === 'retrying' ? 'rotate-ccw' : explanation.status === 'queued' ? 'clock-3' : undefined;
  return (
    <div class="explain-card explain-progress">
      <div class="explain-progress-heading" role="status">
        <span class="explain-progress-icon" aria-hidden="true">
          {phaseIcon ? <Icon name={phaseIcon} /> : <Spinner />}
        </span>
        <div>
          <h2>{phaseTitle[phase]}</h2>
          <p>{phaseDescription[phase] ?? t('生成在服务器上进行，可以关闭页面，稍后回来查看。')}</p>
        </div>
      </div>
      {batches > 0 && (
        <div class="explain-batch-progress">
          <div>
            <label for="explain-batches">{t('已通过批次')}</label>
            <span class="mono">
              {approved} / {batches}
            </span>
          </div>
          <progress id="explain-batches" value={approved} max={batches} />
        </div>
      )}
      <dl class="facts explain-facts explain-progress-facts">
        <Fact label={t('已用时间')} value={formatDuration(elapsed)} mono />
        {explanation.queue && <Fact label={t('排队位置')} value={t('前面 {0} 份', explanation.queue.ahead)} />}
        {progress?.round !== undefined && <Fact label={t('审核轮次')} value={t('第 {0} 轮', progress.round)} />}
        {hasFailures && <Fact label={t('模型请求失败次数')} value={String(progress?.modelRequestFailures)} mono />}
      </dl>
      <div class="explain-progress-actions">
        <details class="explain-disclosure">
          <summary>{t('用量与上限')}</summary>
          <dl class="facts explain-facts">
            <Fact
              label={t('Token 用量')}
              value={`${formatTokens(progress?.tokens ?? 0)} / ${explanation.maxTotalTokens ? formatTokens(explanation.maxTotalTokens) : t('不限')}`}
              mono
            />
            <Fact label={t('时间上限')} value={hours(explanation.maxRunSeconds)} />
          </dl>
        </details>
        <button type="button" class="button button-danger" data-action="cancel">
          {fill(t('{0}停止生成'), <Icon name="square" />)}
        </button>
      </div>
    </div>
  );
}
function StoppedView({ explanation }: { explanation: WebExplanation }) {
  const cancelled = explanation.status === 'cancelled';
  const needsReview = explanation.reason === 'explanation_statement_unreviewed';
  const modelRequestFailures = explanationModelRequestFailuresText(explanation.progress?.modelRequestFailures);
  return (
    <div class={`result-banner ${cancelled ? 'warning' : 'failed'}`}>
      <Icon name={cancelled ? 'square' : 'circle-alert'} />
      <div>
        <h2>
          {needsReview
            ? t('暂未生成讲解')
            : cancelled
              ? t('已停止生成')
              : explanation.status === 'exhausted'
                ? t('讲解没有完成')
                : t('生成失败')}
        </h2>
        <p>
          {cancelled && !explanation.reason ? t('已用的 Token 不会退回。') : explanationReasonText(explanation.reason)}
        </p>
        {modelRequestFailures && <p>{modelRequestFailures}</p>}
      </div>
    </div>
  );
}

/** The approved explanation: overview, then one section per declaration, each step tied to its Lean lines. */
const linkedDocument = (document: WebExplanationDocument) =>
  document.sections.some(section => section.statementLinks?.length || section.steps.some(step => step.links?.length));
/** A statement's or step's linked phrases, each pointing back at it so explain.ts finds the Lean spans. */
const richLinks = (
  links: readonly WebExplanationLink[] | undefined,
  at: Record<`data-${string}`, string | number>,
): RichLink[] =>
  (links ?? []).map((link, index) => ({
    start: link.start,
    end: link.end,
    attributes: { 'data-action': 'link', ...at, 'data-link': index },
    title: t('在 Lean 中标出'),
  }));
type LemmaIndex = ReturnType<typeof lemmaIndex>;
function DocumentView({
  ask,
  needsKey,
  document,
  proof,
  runId,
  active,
  gap,
  chosen,
  onRouteOpen,
  proofDepth,
  detail,
  opened,
  node,
  onRouteSelect,
  routeOpen,
  onRouteToggle,
}: {
  ask?: AskProof;
  needsKey: boolean;
  proofDepth: ProofDepth;
  document: WebExplanationDocument;
  proof: string;
  runId: string;
  active?: StepRef;
  gap?: number;
  chosen?: ReadonlySet<number>;
  onRouteOpen?: (target: string) => void;
  detail?: ReadingDetail;
  opened?: ReadonlySet<number>;
  node?: string;
  onRouteSelect?: (id: string) => void;
  routeOpen?: boolean;
  onRouteToggle?: (open: boolean) => void;
}) {
  const [graphMounted, setGraphMounted] = useState(false);
  const loadGraph = Boolean(routeOpen || graphMounted);
  const route = useMemo(
    () =>
      loadGraph
        ? explanationSolutionRoute(document, proof, `${runId}:explanation:${document.target}:${document.language}`)
        : undefined,
    [loadGraph, document, proof, runId],
  );
  const lemmas = useMemo(() => lemmaIndex(document), [document]);
  const { owned } = lemmas;
  const mode = detail === 'main' && !hasMainReading(document) ? 'steps' : (detail ?? 'steps');
  const brief = mode === 'outline' && hasProofBrief(document);
  const stages = useMemo(() => explanationStages(document), [document]);
  const headings = useMemo(() => {
    const titles = new Map<number, string>();
    for (const stage of stages) {
      if (stage.paragraphs && stage.title) titles.set(stage.paragraphs.first - 1, stage.title);
    }
    return titles;
  }, [stages]);
  const mainline = stages.flatMap(stage => {
    const sections: number[] = [];
    for (const name of new Set(stage.declarations)) {
      const index = owned.get(name);
      if (index !== undefined) sections.push(index);
    }
    return sections.length && stage.claim.trim() ? [{ ...stage, sections }] : [];
  });
  const overview = document.overview.trim();
  const showOverview =
    document.readerReviewed ||
    headings.size > 0 ||
    !mainline.length ||
    !!document.definitionLesson ||
    !!document.definitionSites?.length;
  const targetIndex = document.sections.findIndex(section => section.target);
  const target = document.sections[targetIndex];
  const motivation = document.motivationParagraphs;
  const guide = document.articleGuide;
  const lesson = document.definitionLesson;
  const matched =
    lesson &&
    document.definitionSites?.find(
      site =>
        site.paragraph === lesson.paragraph &&
        document.sections[owned.get(site.declaration) ?? -1]?.title === lesson.name,
    );
  const Mainline = !brief && document.paragraphDependencies ? 'details' : 'section';
  const references = guide
    ? [
        ...guide.definitions.map(declaration => ({
          declaration,
          paragraph: document.definitionSites?.find(site => site.declaration === declaration)?.paragraph,
          application: undefined,
        })),
        ...guide.lemmas,
      ]
    : [];
  const article = (
    <article class="explain-document container" lang={document.language === 'en' ? 'en' : 'zh-CN'}>
      {target && (
        <header class="explain-lead">
          <h1 class="explain-lead-title">
            <Rich text={target.title || target.name} />
          </h1>
          <p class="explain-rich explain-lead-statement">
            <Rich text={target.statement} />
          </p>
          <button type="button" class="button explain-lead-jump" data-action="proof-jump" data-target={targetIndex}>
            {t('读主定理证明')}
            <Icon name="arrow-down" />
          </button>
        </header>
      )}
      {document.sourceIndex && (
        <button type="button" class="text-button explain-index-link" data-action="contents">
          <Icon name="search" />
          {locale === 'zh'
            ? '主线讲解 ' + document.sections.length + ' 个声明 · 查阅全部 ' + document.sourceIndex.length + ' 个声明'
            : document.sections.length + ' explained · Browse all ' + document.sourceIndex.length + ' declarations'}
        </button>
      )}
      {overview && showOverview && (
        <section class="explain-overview">
          {brief && document.guide ? (
            <div class="explain-guide">
              <h2>{locale === 'zh' ? '难点' : 'Obstacle'}</h2>
              <p class="explain-rich">
                <Rich text={document.guide.obstacle} />
              </p>
              <h2>{locale === 'zh' ? '关键思路' : 'Key idea'}</h2>
              <p class="explain-rich">
                <Rich text={document.guide.idea} />
              </p>
            </div>
          ) : (
            <>
              <h2>{t('证明思路')}</h2>
              <p class="explain-rich">
                <Rich text={document.overview} />
              </p>
            </>
          )}
          {target && !brief && motivation && (
            <ul class="explain-mainline-links">
              {[...new Set([motivation.introduce, motivation.usedBy])].map(paragraph => (
                <li key={paragraph}>
                  <button
                    type="button"
                    class="text-button"
                    data-action="mainline-jump"
                    data-stage={'motivation-' + paragraph}
                    data-paragraph={paragraph}
                    data-target={targetIndex}
                  >
                    <span>
                      {paragraph === motivation.introduce
                        ? locale === 'zh'
                          ? '为什么这样做'
                          : 'Why this works'
                        : locale === 'zh'
                          ? '在哪里用到'
                          : 'Where it is used'}
                      {locale === 'zh' ? ' · 第 ' + paragraph + ' 段' : ' · ¶' + paragraph}
                    </span>
                    <Icon name="arrow-down" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {target && !brief && (lesson || references.length > 0) && (
            <details class="explain-overview-detail explain-disclosure">
              <summary>{locale === 'zh' ? '记号与关键引理' : 'Notation and key lemmas'}</summary>
              <ul class="explain-mainline">
                {lesson && !matched && (
                  <li>
                    <p class="explain-rich">
                      <Rich text={lesson.sentences[1]!} />
                    </p>
                    <button
                      type="button"
                      class="text-button"
                      data-action="mainline-jump"
                      data-stage="definition-lesson"
                      data-target={targetIndex}
                      data-paragraph={lesson.paragraph}
                    >
                      {locale === 'zh'
                        ? '查看第 ' + lesson.paragraph + ' 段的应用'
                        : 'See application in paragraph ' + lesson.paragraph}
                      <Icon name="arrow-down" />
                    </button>
                  </li>
                )}
                {references.map(({ declaration, paragraph, application }) => {
                  const index = owned.get(declaration);
                  if (index === undefined) return null;
                  const source = document.sections[index]!;
                  return (
                    <li key={declaration}>
                      <p class="explain-rich">
                        <Rich text={source.statement} />
                      </p>
                      {application && <LemmaApplication {...application} />}
                      <ul class="explain-mainline-links">
                        <li>
                          <button
                            type="button"
                            class="text-button"
                            data-action="mainline-jump"
                            data-stage={'article-' + index}
                            data-target={index}
                          >
                            <span>
                              <Rich text={source.title || source.name} />
                            </span>
                            <Icon name="arrow-down" />
                          </button>
                        </li>
                        {paragraph !== undefined && (
                          <li>
                            <button
                              type="button"
                              class="text-button"
                              data-action="mainline-jump"
                              data-stage={'application-' + index}
                              data-target={targetIndex}
                              data-paragraph={paragraph}
                            >
                              <span>
                                {locale === 'zh'
                                  ? '查看第 ' + paragraph + ' 段的应用'
                                  : 'See application in paragraph ' + paragraph}
                              </span>
                              <Icon name="arrow-down" />
                            </button>
                          </li>
                        )}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </section>
      )}
      {document.sourceIndex && (
        <ProofTopics
          key={document.target + '-' + document.language}
          document={document}
          lemmas={lemmas}
          proofDepth={proofDepth}
        />
      )}
      {mainline.length > 0 && (
        <Mainline
          class={
            Mainline === 'details'
              ? 'explain-overview-detail explain-disclosure'
              : 'explain-overview explain-mainline-section'
          }
          aria-labelledby="explain-mainline-heading"
        >
          {Mainline === 'details' ? (
            <summary id="explain-mainline-heading">{t('证明主线')}</summary>
          ) : (
            <h2 id="explain-mainline-heading">{t('证明主线')}</h2>
          )}
          <ol class="explain-mainline">
            {mainline.map((stage, index) => {
              const range = stage.paragraphs;
              const numbers =
                range && (range.first === range.last ? String(range.first) : range.first + '–' + range.last);
              const firstExcerpt =
                brief && range && document.guide ? target?.steps[range.first - 1]?.lines[0] : undefined;
              const stageSections =
                brief && range
                  ? [
                      targetIndex,
                      ...lemmas.applications
                        .filter(item => item.paragraph >= range.first && item.paragraph <= range.last)
                        .map(item => item.index),
                    ]
                  : stage.sections;
              const links = (
                <ul class="explain-mainline-links">
                  {stageSections.map(section => {
                    const declaration = document.sections[section]!;
                    const jump = declaration.target && range;
                    const label =
                      locale === 'zh'
                        ? '查看第 ' + numbers + ' 段推导'
                        : (range?.first === range?.last ? 'Read paragraph ' : 'Read paragraphs ') + numbers;
                    return (
                      <li key={declaration.name}>
                        <button
                          type="button"
                          class="text-button"
                          data-action="mainline-jump"
                          data-stage={index}
                          data-paragraph={jump ? jump.first : undefined}
                          data-target={section}
                        >
                          <span>
                            {brief && !jump && (locale === 'zh' ? '引理 · ' : 'Lemma · ')}
                            {jump ? label : <Rich text={declaration.title || declaration.name} />}
                          </span>
                          <Icon name="arrow-down" />
                        </button>
                      </li>
                    );
                  })}
                  {firstExcerpt && (
                    <li>
                      <button
                        type="button"
                        class="text-button"
                        data-action="mainline-jump"
                        data-stage={'lean-' + index}
                        data-target={targetIndex}
                        data-line={firstExcerpt.start}
                      >
                        <span>Lean · {sourceLabel(firstExcerpt, lemmas.sourceFiles[targetIndex])}</span>
                        <Icon name="arrow-down" />
                      </button>
                    </li>
                  )}
                </ul>
              );
              return (
                <li key={index}>
                  {stage.title && (
                    <h3 class="explain-stage-title">
                      <Rich text={stage.title} />
                    </h3>
                  )}
                  <p class="explain-rich explain-mainline-claim">
                    <Rich text={stage.claim} />
                    {stage.reason && (
                      <>
                        {' '}
                        <Rich text={stage.reason} />
                      </>
                    )}
                  </p>
                  {!range && stage.sections.length > 3 ? (
                    <details class="explain-mainline-declarations">
                      <summary>{t('相关声明（{0}）', stage.sections.length)}</summary>
                      {links}
                    </details>
                  ) : (
                    links
                  )}
                </li>
              );
            })}
          </ol>
        </Mainline>
      )}
      <div class="explain-reading-options">
        {!showOverview && overview && (
          <details class="explain-overview-detail explain-disclosure">
            <summary>
              <Icon name="book-open" />
              {t('思路概述')}
            </summary>
            <p class="explain-rich">
              <Rich text={document.overview} />
            </p>
          </details>
        )}
        <details
          class="explain-route explain-disclosure"
          data-explain-route
          open={routeOpen}
          onToggle={event => {
            const open = event.currentTarget.open;
            if (open) setGraphMounted(true);
            onRouteToggle?.(open);
          }}
        >
          <summary>
            <Icon name="git-branch" />
            {t('依赖图')}
          </summary>
          {route && <SolutionRouteGraph model={route} onOpen={onRouteOpen} selection={node} onSelect={onRouteSelect} />}
        </details>
        <details class="explain-reviews explain-provenance explain-disclosure">
          <summary>
            <Icon name="shield-check" />
            {t('讲解来源与审阅')}
          </summary>
          <p>
            {document.auditors > 0
              ? t(
                  'Lean 已检查证明。讲解由模型撰写，{0} 个审核模型逐步对照 Lean 核对，未经人工审阅。',
                  document.auditors,
                )
              : locale === 'zh'
                ? 'Lean 已检查原证明。讲解样稿尚待独立审阅。'
                : 'Lean checked the proof. This draft awaits independent review.'}
          </p>
          {document.readerReviewed && (
            <p>
              {locale === 'zh'
                ? '独立模型会话仅根据主定理的陈述、思路与证明，检查推理是否完整、符号是否清楚。'
                : 'A separate model session checked the main argument for gaps and unclear notation using only the prose.'}
            </p>
          )}
          {document.guide && document.readerReviewed && (
            <p>
              {locale === 'zh'
                ? '另一次独立审阅只看定理陈述、证明思路和各阶段的论证，检查能否据此还原推理路线。'
                : 'A separate reader checked the strategy using only the theorem, overview and stages.'}
            </p>
          )}
          {linkedDocument(document) && (
            <p>
              {document.auditors > 0
                ? t('讲解中划虚线的短语各对应一段 Lean，点它标出那段 Lean；审核模型核对过每一对。')
                : locale === 'zh'
                  ? '点击讲解中的虚线短语，可标出对应的 Lean 源码。'
                  : 'Select an underlined phrase to highlight its Lean source.'}
            </p>
          )}
          <DocumentFacts document={document} />
        </details>
      </div>
      {document.problem && <ProblemCard {...document.problem} active={chosen} />}
      {!brief &&
        document.sections.map((section, index) => (
          <CachedSection
            key={section.name}
            section={section}
            sourceFile={lemmas.sourceFiles[index]}
            index={index}
            total={document.sections.length}
            next={document.sections[index + 1]}
            lemmas={lemmas}
            lesson={section.target ? lesson : undefined}
            linkedDefinition={section.target ? matched?.declaration : undefined}
            definitionSites={section.target ? document.definitionSites : undefined}
            headings={section.target ? headings : undefined}
            prerequisites={section.target ? document.paragraphDependencies : undefined}
            results={section.target ? document.paragraphResults : undefined}
            proofDepth={proofDepth}
            folded={sectionFolded(mode, section.target, !!opened?.has(index))}
            active={active?.section === index ? active : undefined}
            gap={active?.section === index ? gap : undefined}
          />
        ))}
    </article>
  );
  return (
    <QuestionContext.Provider value={{ document, lemmas, label: sourceLabel, ask, needsKey }}>
      {article}
    </QuestionContext.Provider>
  );
}
type SectionProps = {
  proofDepth: ProofDepth;
  section: WebExplanationSection;
  sourceFile?: { file: string; offset: number };
  index: number;
  total: number;
  next?: WebExplanationSection;
  lemmas: LemmaIndex;
  active?: StepRef;
  gap?: number;
  linkedDefinition?: string;
  lesson?: WebExplanationDocument['definitionLesson'];
  definitionSites?: WebExplanationDocument['definitionSites'];
  headings?: ReadonlyMap<number, string>;
  prerequisites?: number[][];
  results?: WebExplanationDocument['paragraphResults'];
  folded?: boolean;
};
/**
 * A section drawn again only when its props change: a click changes the active step, so a long proof redraws the
 * section it leaves and the one it reaches, not all of them.
 */
class CachedSection extends Component<SectionProps> {
  override shouldComponentUpdate(next: SectionProps) {
    const { section, index, total, next: following, lemmas, active, gap, folded } = this.props;
    return (
      next.proofDepth !== this.props.proofDepth ||
      next.sourceFile !== this.props.sourceFile ||
      next.headings !== this.props.headings ||
      next.prerequisites !== this.props.prerequisites ||
      next.results !== this.props.results ||
      next.folded !== folded ||
      next.section !== section ||
      next.index !== index ||
      next.lemmas !== lemmas ||
      next.gap !== gap ||
      next.total !== total ||
      next.next !== following ||
      next.active?.section !== active?.section ||
      next.active?.step !== active?.step ||
      next.active?.statement !== active?.statement
    );
  }
  override render() {
    return <SectionView {...this.props} />;
  }
}
function sourceLabel(lines: WebExplanationLines, file?: SectionProps['sourceFile']) {
  if (!file) return linesLabel([lines]);
  return file.file + ' · ' + linesLabel([{ start: lines.start - file.offset, end: lines.end - file.offset }]);
}
type LocalProofProps = {
  proofs: NonNullable<WebExplanationSection['localProofs']>;
  path: string;
  sourceFile?: SectionProps['sourceFile'];
};
function LocalProofs(props: LocalProofProps) {
  const { blocks, partial } = props.proofs;
  const [open, setOpen] = useState(false);
  const count = blocks.filter(block => block.note).length;
  const zh = locale === 'zh';
  return (
    <details class="explain-lemma explain-locals" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        <span class="explain-lemma-kind">{zh ? '局部推理' : 'Local reasoning'}</span>
        {blocks.length > 0 &&
          (zh ? '已讲解 ' + count + ' / ' + blocks.length + ' 项' : count + ' of ' + blocks.length + ' explained')}
        {partial && (zh ? ' · 部分覆盖' : ' · Partial coverage')}
      </summary>
      {open && (
        <div class="explain-lemma-body">
          {partial && (
            <p class="explain-lemma-role">
              {zh
                ? '这里只列出能提取的片段，完整证明见 Lean 源码。'
                : 'Only extracted blocks are listed. See the Lean source for the complete proof.'}
            </p>
          )}
          {blocks.map((block, index) => block.parent === null && <LocalBlock key={index} {...props} index={index} />)}
        </div>
      )}
    </details>
  );
}
function LocalBlock({ proofs, path, sourceFile, index }: LocalProofProps & { index: number }) {
  const { kind, lines, note, goals, status } = proofs.blocks[index]!;
  const [open, setOpen] = useState(false);
  const zh = locale === 'zh';
  const label = sourceLabel(lines, sourceFile);
  const kinds = zh
    ? {
        claim: '中间结论',
        calculation: '等式与不等式',
        split: '分解目标',
        induction: '归纳',
        case: '分支',
        subproof: '子证明',
      }
    : {
        claim: 'Claim',
        calculation: 'Calculation',
        split: 'Goal split',
        induction: 'Induction',
        case: 'Case',
        subproof: 'Subproof',
      };
  return (
    <details class="explain-lemma" data-local-block={index} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        <span class="explain-lemma-kind">{kinds[kind]}</span>
        {note ? <Rich text={note.title} /> : label}
      </summary>
      {open && (
        <div class="explain-lemma-body">
          {note ? (
            <>
              <p class="explain-rich">
                <Rich text={note.result} />
              </p>
              <p class="explain-rich">
                <Rich text={note.reason} />
              </p>
            </>
          ) : (
            <p class="explain-lemma-role">
              {status === 'oversize'
                ? zh
                  ? '此段超过单次讲解长度，请查阅源码。'
                  : 'This block exceeds the length limit. See the source.'
                : zh
                  ? '无法确定此处的局部假设与目标，请查阅源码。'
                  : 'Local hypotheses and goals are uncertain here. See the source.'}
            </p>
          )}
          <div class="explain-step-meta">
            <button
              type="button"
              class="explain-lines"
              data-action="proof-source"
              id={'local-lines-' + path + '-' + index}
              data-line={lines.start}
              title={t('在 Lean 中定位')}
            >
              {label}
            </button>
          </div>
          {goals && (
            <details class="explain-reviews">
              <summary>{zh ? '局部假设与目标' : 'Hypotheses and goals'}</summary>
              <div class="explain-evidence-body">
                {note && (
                  <pre class="explain-goal" tabIndex={0} translate={false}>
                    {note.quote}
                  </pre>
                )}
                <Goals goals={goals} label={label} />
              </div>
            </details>
          )}
          {proofs.blocks.map(
            (child, i) =>
              child.parent === index &&
              i > index && <LocalBlock key={i} proofs={proofs} index={i} path={path} sourceFile={sourceFile} />,
          )}
        </div>
      )}
    </details>
  );
}
function SectionView(props: SectionProps) {
  const { section, index, total, next, active, sourceFile } = props;
  const lineLabel = (lines: WebExplanationLines) => sourceLabel(lines, sourceFile);
  const whole = active && active.step === undefined && !active.statement;
  const summary = props.folded && !active?.statement ? section.summary : undefined;
  // A theorem's statement explains its signature; any other declaration's statement explains all of it.
  const split = section.signature.start !== section.lines.start || section.signature.end !== section.lines.end;
  const statement = (
    <>
      <p class="explain-rich explain-statement">
        <Rich
          text={section.statement}
          links={richLinks(section.statementLinks, {
            'data-section': index,
            'data-statement': '',
          })}
        />
      </p>
      {split && (
        <div class="explain-step-meta">
          <button
            type="button"
            class="explain-lines"
            data-action="lines"
            data-section={index}
            data-statement=""
            title={t('在 Lean 中定位定理的陈述')}
          >
            {t('陈述 · {0}', lineLabel(section.signature))}
          </button>
        </div>
      )}
    </>
  );
  return (
    <section
      class={`explain-section${section.target ? ' is-target' : ''}${whole ? ' is-active' : ''}`}
      data-reading-section={index}
      aria-labelledby={`explain-section-${index}`}
    >
      <div class={`explain-statement-block${active?.statement ? ' is-active' : ''}`} data-anchor={index}>
        <header class="explain-section-head">
          <h2 id={`explain-section-${index}`} tabIndex={-1}>
            <Rich text={section.title || section.name} />
          </h2>
          {total > 1 && (
            <span class="explain-section-position">
              <span aria-hidden="true">
                {index + 1} / {total}
              </span>
              <span class="sr-only">{t('第 {0} 节，共 {1} 节', index + 1, total)}</span>
            </span>
          )}
          <div class="explain-section-meta">
            <span class="explain-section-kind">{section.target ? t('主定理') : kinds[section.kind]}</span>
            <code translate={false}>
              <LeanName name={section.name} />
            </code>
            <button
              type="button"
              class="explain-lines"
              data-action="lines"
              data-section={index}
              title={t('在 Lean 中定位')}
            >
              {lineLabel(section.lines)}
            </button>
          </div>
        </header>
        {summary ? (
          <p class="explain-rich explain-summary">
            <Rich text={summary} />
          </p>
        ) : section.target ? (
          <details class="explain-reviews explain-statement-details">
            <summary>{t('定理陈述')}</summary>
            <div class="explain-evidence-body">
              {statement}
              <ReviewNotes notes={section.statementReviews} label />
            </div>
          </details>
        ) : (
          <>
            {statement}
            <ProofEvidence notes={section.statementReviews} />
          </>
        )}
      </div>
      {props.gap !== undefined && (
        <p class="explain-gap-note" role="status">
          <Icon name="circle-help" />
          <span>
            {t(
              '第 {0} 行没有单独的讲解步骤。可对照本声明的前后推导和 Lean 源码；现有记录无法确认这一行是否已被充分解释。',
              props.gap,
            )}
          </span>
        </p>
      )}
      {!props.folded && <LemmaSites lemmas={props.lemmas} index={index} />}
      {props.folded && (section.steps.length > 0 || section.summary) && (
        <button type="button" class="text-button explain-unfold" data-action="unfold" data-section={index}>
          {section.steps.length
            ? fill(t('{0}展开 {1} 步'), <Icon name="chevron-down" />, String(section.steps.length))
            : fill(t('{0}展开完整陈述'), <Icon name="chevron-down" />)}
        </button>
      )}
      {!props.folded && section.steps.length > 0 && (
        <ol class="explain-steps">
          {section.steps.map((step, stepIndex) => (
            <li
              key={stepIndex}
              class={active?.step === stepIndex ? 'is-active' : undefined}
              data-anchor={index}
              data-step={stepIndex}
              tabIndex={-1}
            >
              {props.headings?.has(stepIndex) && (
                <h3 class="explain-stage-title">
                  <Rich text={props.headings.get(stepIndex)!} />
                </h3>
              )}
              {props.lesson?.paragraph === stepIndex + 1 && (
                <div class="explain-rich" data-definition-introduction>
                  {props.lesson.sentences.map((text, i) => (
                    <p key={i}>
                      <Rich text={text} />
                    </p>
                  ))}
                </div>
              )}
              <ProofParagraph
                section={index}
                step={stepIndex}
                path={index + '-' + stepIndex}
                lemmas={props.lemmas}
                proofDepth={props.proofDepth}
                prerequisites={props.prerequisites?.[stepIndex]}
                results={props.results}
                links={richLinks(step.links, { 'data-section': index, 'data-step': stepIndex })}
              />
              {props.lesson?.paragraph === stepIndex + 1 && (
                <>
                  {props.lesson.exercise && (
                    <details class="explain-disclosure" data-definition-exercise>
                      <summary>
                        <Rich text={props.lesson.exercise.question} />
                      </summary>
                      <p class="explain-rich">
                        <Rich text={props.lesson.exercise.answer} />
                      </p>
                    </details>
                  )}
                  {!props.linkedDefinition && (
                    <button
                      type="button"
                      class="text-button"
                      data-action="definition-return"
                      data-stage="definition-lesson"
                    >
                      {locale === 'zh' ? '返回定义' : 'Back to definition'}
                    </button>
                  )}
                </>
              )}
              {props.definitionSites
                ?.filter(site => site.paragraph === stepIndex + 1)
                .map(site => {
                  const key = props.lemmas.owned.get(site.declaration);
                  if (key === undefined) return null;
                  return (
                    <button
                      type="button"
                      key={site.declaration}
                      class="text-button"
                      data-action="definition-return"
                      data-stage={'application-' + key}
                    >
                      {locale === 'zh' ? '返回定义 · ' : 'Back to definition · '}
                      <Rich text={props.lemmas.sections[key]!.title || site.declaration} />
                    </button>
                  );
                })}
              <AskStep section={index} step={stepIndex} />
              <div class="explain-step-meta">
                {(step.lines.length ? step.lines : [undefined]).map((range, excerpt) => (
                  <button
                    key={excerpt}
                    type="button"
                    class="explain-lines"
                    data-action="lines"
                    data-section={index}
                    data-step={stepIndex}
                    data-excerpt={excerpt}
                    title={t('在 Lean 中定位')}
                  >
                    {range ? lineLabel(range) : t('整个声明')}
                  </button>
                ))}
                {props.proofDepth !== 'guided' &&
                  !props.results &&
                  props.prerequisites?.[stepIndex]?.map(paragraph => (
                    <ParagraphJump key={paragraph} section={index} step={stepIndex} paragraph={paragraph} />
                  ))}
                {step.uses.length > 0 && (
                  <Uses uses={step.uses} lemmas={props.lemmas} section={index} step={stepIndex} />
                )}
              </div>
              {props.proofDepth !== 'guided' && props.results && !!props.prerequisites?.[stepIndex]?.length && (
                <EarlierResults
                  paragraphs={props.prerequisites[stepIndex]!}
                  results={props.results}
                  section={index}
                  step={stepIndex}
                />
              )}
              <LemmaReferences
                lemmas={props.lemmas}
                section={index}
                step={stepIndex}
                proofDepth={props.proofDepth}
                trail={[index]}
                path={String(index)}
              />
              <ProofEvidence
                notes={step.reviews}
                goals={step.goals}
                checked={step.goalsChecked}
                goalLabel={step.goals && lineLabel(step.goals.lines)}
              />
            </li>
          ))}
        </ol>
      )}
      {!props.folded && section.localProofs && (
        <LocalProofs proofs={section.localProofs} path={String(index)} sourceFile={sourceFile} />
      )}
      {!props.folded && next && (
        <button
          type="button"
          class="explain-section-next"
          data-action="section-next"
          data-section={index}
          data-target={index + 1}
        >
          <span class="explain-next-label">{t('下一节')}</span>
          <span class="explain-next-title">
            <Rich text={next.title || next.name} />
          </span>
          <Icon name="arrow-down" />
        </button>
      )}
    </section>
  );
}
/** Lean's goals around the quoted tactics. `checked` auditors compared the step with them. */
function Goals({ goals, checked, label }: { goals: WebExplanationGoals; checked?: number; label?: string }) {
  const state = (items: string[], total: number) =>
    total === 0 ? (
      <p class="explain-goal-none">{t('没有剩余目标')}</p>
    ) : (
      <>
        {items.map((goal, index) => (
          <pre key={index} class="explain-goal" tabIndex={0} translate={false}>
            {goal}
          </pre>
        ))}
        {total > items.length && <p class="explain-goal-none">{t('另有 {0} 个目标没有显示', total - items.length)}</p>}
      </>
    );
  return (
    <div class="explain-goals">
      <p class="explain-evidence-label">
        {t('Lean 目标 · {0}', label ?? linesLabel([goals.lines]))}
        {checked ? (
          <span class="explain-goal-checked" title={t('审核模型把这一步的讲解和这些目标逐个对照过，判断一致')}>
            {fill(t('{0}{1} 个审核模型对照过'), <Icon name="check" />, String(checked))}
          </span>
        ) : null}
      </p>
      <p class="explain-goal-label">{t('之前')}</p>
      {state(goals.before, goals.beforeCount)}
      <p class="explain-goal-label">{t('之后')}</p>
      {state(goals.after, goals.afterCount)}
    </div>
  );
}
function ReviewNotes({ notes, label }: { notes: string[]; label?: boolean }) {
  if (!notes.length) return null;
  return (
    <div class="explain-review-notes">
      {label && <p class="explain-evidence-label">{t('审核说明')}</p>}
      <ul>
        {notes.map((note, index) => (
          <li key={index} class="explain-rich">
            <Rich text={note} />
          </li>
        ))}
      </ul>
    </div>
  );
}
type TopicsProps = { document: WebExplanationDocument; lemmas: LemmaIndex; proofDepth: ProofDepth };
const topicLabels =
  locale === 'zh'
    ? { construction: '构造', estimate: '估计与计算', induction: '归纳', lemma: '引理' }
    : { construction: 'Constructions', estimate: 'Bounds and calculations', induction: 'Induction', lemma: 'Lemmas' };

function ProofTopics({ document, lemmas, proofDepth }: TopicsProps) {
  const { topics, callers } = useMemo(() => topicIndex(document, lemmas), [document, lemmas]);
  const kinds = (Object.keys(topicLabels) as TopicKind[]).filter(kind => topics[kind].length);
  const [kind, setKind] = useState<TopicKind>();
  const [selected, setSelected] = useState<ProofTopic>();
  const current = kind ?? kinds[0];
  if (!current) return null;
  const change = (button: HTMLButtonElement, topic?: ProofTopic) => {
    const container = button.closest('details')!;
    setSelected(topic);
    requestAnimationFrame(() => {
      const destination = topic
        ? container.querySelector<HTMLElement>('h2')
        : container.querySelector<HTMLElement>('[data-topic="' + selected?.section + '-' + selected?.first + '"]');
      destination?.focus({ preventScroll: true });
      destination?.scrollIntoView({ block: 'nearest' });
    });
  };
  return (
    <details class="explain-disclosure explain-topics">
      <summary>
        <Icon name="book-open" />
        {locale === 'zh' ? '按专题阅读' : 'Read by topic'}
      </summary>
      <div class="explain-topic-kinds" role="group" aria-label={locale === 'zh' ? '专题类别' : 'Topic categories'}>
        {kinds.map(item => (
          <button
            type="button"
            key={item}
            aria-pressed={current === item}
            onClick={() => {
              setKind(item);
              setSelected(undefined);
            }}
          >
            {topicLabels[item]}
          </button>
        ))}
      </div>
      {selected ? (
        <div key={selected.section + '-' + selected.first}>
          <button class="text-button explain-topic-back" type="button" onClick={event => change(event.currentTarget)}>
            <Icon name="arrow-left" />
            {locale === 'zh' ? '返回专题列表' : 'Back to topics'}
          </button>
          <TopicArticle
            document={document}
            lemmas={lemmas}
            callers={callers}
            topic={selected}
            proofDepth={proofDepth}
          />
        </div>
      ) : (
        <ul class="explain-topic-list">
          {topics[current].map(topic => {
            const id = topic.section + '-' + topic.first;
            return (
              <li key={id}>
                <button data-topic={id} type="button" onClick={event => change(event.currentTarget, topic)}>
                  <span>
                    <Rich text={topic.title} />
                  </span>
                  {current === 'lemma' && lemmas.applications.some(item => item.index === topic.section) && (
                    <small>{locale === 'zh' ? '关键引理' : 'Key lemma'}</small>
                  )}
                  <Icon name="chevron-right" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}

function TopicArticle({
  document,
  lemmas,
  callers,
  proofDepth,
  topic,
}: TopicsProps & { callers: ReturnType<typeof topicIndex>['callers']; topic: ProofTopic }) {
  const { prerequisites, earlier, uses, context } = topicReading(document, lemmas, callers, topic);
  const main = lemmas.owned.get(document.target)!;
  const focus = document.sections[topic.section]!;
  const zh = locale === 'zh';
  const jump = (section: number, step?: number, origin = 'topic') => {
    const source = document.sections[section]!;
    const lines = step === undefined ? source.signature : source.steps[step]!.lines[0];
    const key = origin + '-' + section + '-' + (step ?? 'statement');
    return (
      <div class="explain-topic-links">
        <button
          class="text-button"
          type="button"
          data-action="mainline-jump"
          data-stage={key}
          data-target={section}
          data-paragraph={step === undefined ? undefined : step + 1}
        >
          {step === undefined
            ? zh
              ? '查看引理证明'
              : 'Read lemma proof'
            : zh
              ? '查看原文第 ' + (step + 1) + ' 段'
              : 'Read paragraph ' + (step + 1)}
        </button>
        {lines && (
          <button
            type="button"
            class="text-button"
            data-action="mainline-jump"
            data-stage={key + '-lean'}
            data-target={section}
            data-line={lines.start}
          >
            Lean · {sourceLabel(lines, lemmas.sourceFiles[section])}
          </button>
        )}
      </div>
    );
  };
  return (
    <section class="explain-topic-article">
      <h2 tabIndex={-1}>
        <Rich text={topic.title} />
      </h2>
      {!focus.target && (
        <p class="explain-rich">
          <Rich text={focus.statement} />
        </p>
      )}
      {(prerequisites.length > 0 || earlier.length > 0) && (
        <section class="explain-topic-premises">
          <h3>{zh ? '用到的结论' : 'Prerequisites'}</h3>
          {earlier.map(step => (
            <div key={step}>
              <p class="explain-rich">
                <Rich text={document.paragraphResults?.[step + 1] ?? document.sections[main]!.steps[step]!.text} />
              </p>
              {jump(main, step)}
            </div>
          ))}
          {prerequisites.map(index => (
            <div key={'lemma-' + index}>
              <h4>
                <Rich text={document.sections[index]!.title} />
              </h4>
              <p class="explain-rich">
                <Rich text={document.sections[index]!.statement} />
              </p>
              {jump(index)}
            </div>
          ))}
        </section>
      )}
      <h3>{zh ? '推导' : 'Derivation'}</h3>
      {focus.steps.slice(topic.first, topic.last + 1).map((_, i) => {
        const index = topic.first + i;
        return (
          <div key={index} data-topic-step={index}>
            <ProofParagraph
              path={'topic-' + topic.section + '-' + index}
              section={topic.section}
              step={index}
              lemmas={lemmas}
              proofDepth={proofDepth}
            />
            <AskStep section={topic.section} step={index} topic />
            {jump(topic.section, index)}
          </div>
        );
      })}
      {uses.length > 0 && (
        <>
          <h3>{zh ? '后续推导' : 'How the proof uses this result'}</h3>
          <ol class="explain-topic-path">
            {uses.map(({ section, step }) => {
              const source = document.sections[section]!;
              return (
                <li key={section + '-' + step}>
                  <h4>
                    {source.target ? (
                      zh ? (
                        '主证明 · 第 ' + (step + 1) + ' 段'
                      ) : (
                        'Main proof · ¶' + (step + 1)
                      )
                    ) : (
                      <Rich text={source.title} />
                    )}
                  </h4>
                  {source.target ? (
                    <>
                      {context.has(step) && (
                        <details class="explain-lemma">
                          <summary>{zh ? '用到的前文结论' : 'Earlier results used here'}</summary>
                          {context.get(step)!.map(prior => (
                            <div class="explain-lemma-body" key={prior}>
                              <p class="explain-rich">
                                <Rich text={document.paragraphResults?.[prior + 1] ?? source.steps[prior]!.text} />
                              </p>
                              {jump(section, prior, 'context-' + step)}
                            </div>
                          ))}
                        </details>
                      )}
                      <p class="explain-rich">
                        <Rich text={source.steps[step]!.text} />
                      </p>
                    </>
                  ) : (
                    <TopicApplication source={source} step={step} />
                  )}
                  {jump(section, step)}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

/** Keep the citation in its original place when opening the surrounding argument. */
function TopicApplication({ source, step }: { source: WebExplanationSection; step: number }) {
  const [open, setOpen] = useState(false);
  const zh = locale === 'zh';
  return (
    <>
      <div class="explain-questions">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'chevron-down' : 'chevron-right'} />
          {open ? (zh ? '只看引用段落' : 'Show citation only') : zh ? '展开引理陈述与推导' : 'Show lemma and proof'}
        </button>
      </div>
      {open && (
        <p class="explain-rich">
          <Rich text={source.statement} />
        </p>
      )}
      {open ? (
        source.steps.map((passage, index) => (
          <p key={index} class={index === step ? 'explain-rich explain-topic-citation' : 'explain-rich'}>
            <Rich text={passage.text} />
          </p>
        ))
      ) : (
        <p class="explain-rich">
          <Rich text={source.steps[step]!.text} />
        </p>
      )}
    </>
  );
}

const detailLabels =
  locale === 'zh'
    ? { why: '为什么成立', calculation: '展开计算', motivation: '构造动机' }
    : {
        why: 'Why it works',
        calculation: 'Show calculation',
        motivation: 'Why this choice',
      };

type ProofParagraphProps = {
  section: number;
  step: number;
  path: string;
  lemmas: LemmaIndex;
  proofDepth: ProofDepth;
  links?: RichLink[];
  prerequisites?: number[];
  results?: WebExplanationDocument['paragraphResults'];
};

/** The three readings share a paragraph and its Lean anchors. Only the reader controls how much is visible. */
function ProofParagraph({
  section,
  step,
  path,
  lemmas,
  proofDepth,
  links,
  prerequisites,
  results,
}: ProofParagraphProps) {
  const source = lemmas.sections[section]!;
  const item = source.steps[step]!;
  const sourceFile = lemmas.sourceFiles[section];
  const guided = proofDepth === 'guided';
  const [count, setCount] = useState(1);
  const sentences = useMemo(
    () => (guided ? teachingSentences(item.text, links ?? []) : []),
    [guided, item.text, links],
  );
  const complete = count >= sentences.length;
  const zh = locale === 'zh';
  const id = 'reading-' + path;
  const applications =
    guided && source.target
      ? lemmas.applications.filter(entry => entry.paragraph === step + 1 && entry.application)
      : [];
  const notes = (before: boolean) =>
    item.details?.map(detail => {
      if ((detail.kind === 'motivation') !== before) return null;
      return (
        <div key={detail.kind} class="explain-answer explain-expanded-note" data-note={detail.kind}>
          <strong>{detailLabels[detail.kind]}</strong>
          <p class="explain-rich">
            <Rich text={detail.text} />
          </p>
          <button
            type="button"
            class="explain-lines"
            data-action="proof-source"
            id={id + '-' + detail.kind}
            data-line={detail.lines.start}
            title={t('在 Lean 中定位')}
          >
            {sourceLabel(detail.lines, sourceFile)}
          </button>
        </div>
      );
    });
  if (proofDepth === 'paper')
    return (
      <>
        <p class="explain-rich">
          <Rich text={item.text} links={links} />
        </p>
        {!!item.details?.length && <StepDetails details={item.details} path={path} sourceFile={sourceFile} />}
      </>
    );
  return (
    <>
      {guided && !!prerequisites?.length && (
        <div class="explain-teaching explain-premises">
          {prerequisites.map(paragraph => (
            <div key={paragraph}>
              <ParagraphJump section={section} step={step} paragraph={paragraph} />
              {results?.[paragraph] && (
                <p class="explain-rich">
                  <Rich text={results[paragraph]!} />
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      {notes(true)}
      {guided && sentences.length > 1 ? (
        <>
          <div class="explain-sentences" id={id} aria-live="polite" aria-relevant="additions">
            {sentences.slice(0, count).map((sentence, i) => (
              <p key={i} class="explain-rich">
                <Rich {...sentence} />
              </p>
            ))}
          </div>
          <div class="explain-teaching explain-questions">
            <span>
              {Math.min(count, sentences.length)} / {sentences.length}
            </span>
            {!complete && (
              <button type="button" aria-controls={id} onClick={() => setCount(count + 1)}>
                {zh ? '下一句' : 'Next sentence'}
                <Icon name="arrow-down" />
              </button>
            )}
            <button type="button" aria-controls={id} onClick={() => setCount(complete ? 1 : sentences.length)}>
              {complete ? (zh ? '从头读本段' : 'Restart paragraph') : zh ? '展开整段' : 'Show paragraph'}
            </button>
          </div>
        </>
      ) : (
        <p class="explain-rich">
          <Rich text={item.text} links={links} />
        </p>
      )}
      {complete && notes(false)}
      {complete &&
        applications.map(entry => (
          <div class="explain-teaching" key={entry.index}>
            <button
              type="button"
              class="text-button"
              data-action="mainline-jump"
              data-stage={id + '-application-' + entry.index}
              data-target={entry.index}
            >
              <Rich text={lemmas.sections[entry.index]!.title || entry.declaration} /> <Icon name="arrow-down" />
            </button>
            <LemmaApplication {...entry.application!} />
          </div>
        ))}
    </>
  );
}

type StepDetailsProps = {
  details: NonNullable<WebExplanationSection['steps'][number]['details']>;
  path: string;
  sourceFile?: SectionProps['sourceFile'];
};
function StepDetails({ details, path, sourceFile }: StepDetailsProps) {
  const [selected, setSelected] = useState<StepDetailsProps['details'][number]['kind']>();
  const answer = details.find(detail => detail.kind === selected);

  const id = 'step-detail-' + path;
  return (
    <div class="explain-step-details">
      <div class="explain-questions">
        {details.map(({ kind }) => (
          <button
            key={kind}
            id={id + '-' + kind}
            type="button"
            aria-controls={id}
            aria-expanded={selected === kind}
            onClick={() => setSelected(selected === kind ? undefined : kind)}
          >
            <Icon name={selected === kind ? 'chevron-down' : 'chevron-right'} />
            {detailLabels[kind]}
          </button>
        ))}
      </div>
      <div
        id={id}
        hidden={!answer}
        class="explain-answer"
        role="group"
        aria-labelledby={answer && id + '-' + answer.kind}
      >
        {answer && (
          <>
            <p class="explain-rich">
              <Rich text={answer.text} />
            </p>
            <button
              type="button"
              class="explain-lines"
              data-action="proof-source"
              id={id + '-source'}
              data-line={answer.lines.start}
              title={t('在 Lean 中定位')}
            >
              {sourceLabel(answer.lines, sourceFile)}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
/** Keep one disclosure per step. Goals and auditor notes are shown together when available. */
function ProofEvidence({
  notes,
  goals,
  checked,
  goalLabel,
}: {
  notes: string[];
  goals?: WebExplanationGoals;
  checked?: number;
  goalLabel?: string;
}) {
  if (!notes.length && !goals) return null;
  return (
    <details class="explain-reviews">
      <summary>{goals ? t('核对这一步') : t('审核说明')}</summary>
      <div class="explain-evidence-body">
        {goals && <Goals goals={goals} checked={checked} label={goalLabel} />}
        <ReviewNotes notes={notes} label={Boolean(goals)} />
      </div>
    </details>
  );
}
function ParagraphJump({ section, step, paragraph }: { section: number; step: number; paragraph: number }) {
  return (
    <button
      type="button"
      class="text-button"
      data-action="mainline-jump"
      data-stage={'prerequisite-' + step + '-' + paragraph}
      data-target={section}
      data-paragraph={paragraph}
    >
      {locale === 'zh' ? '依据第 ' + paragraph + ' 段' : 'Uses paragraph ' + paragraph}
    </button>
  );
}

function EarlierResults({
  paragraphs,
  results,
  section,
  step,
}: {
  paragraphs: number[];
  results: Record<number, string>;
  section: number;
  step: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details class="explain-lemma" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{locale === 'zh' ? '用到的前文结论' : 'Earlier results used here'}</summary>
      {paragraphs.map(paragraph => (
        <div key={paragraph} class="explain-lemma-body">
          <ParagraphJump section={section} step={step} paragraph={paragraph} />
          {open && results[paragraph] && (
            <p class="explain-rich">
              <Rich text={results[paragraph]!} />
            </p>
          )}
        </div>
      ))}
    </details>
  );
}

type LemmaPath = {
  proofDepth: ProofDepth;
  lemmas: LemmaIndex;
  section: number;
  step: number;
  trail: number[];
  path: string;
};

/** A repeated citation can have several independent reading positions. Only stop cycles on the current path. */
function LemmaReferences(props: LemmaPath) {
  const { lemmas, section, step, path, trail } = props;
  return (
    <>
      {[...lemmas.references[section]![step]!].map(([target, use]) => {
        const lemma = lemmas.sections[target]!;
        if (trail.includes(target))
          return (
            <button
              key={target}
              type="button"
              class="text-button explain-lemma-jump"
              data-action="lemma-ancestor"
              data-target={target}
            >
              {locale === 'zh' ? '回到上文的' : 'Return to '}
              <Rich text={lemma.title || lemma.name} />
            </button>
          );
        return (
          <LemmaPreview key={target} {...props} target={target} use={use} path={path + '-' + step + '-' + target} />
        );
      })}
    </>
  );
}

/** Render only opened proofs, without duplicating the main article's scroll anchors. */
function LemmaApplication(application: { conditions: string | null; result: string }) {
  return (
    <dl class="explain-application">
      {application.conditions && (
        <>
          <dt>{locale === 'zh' ? '适用依据' : 'Conditions'}</dt>
          <dd class="explain-rich">
            <Rich text={application.conditions} />
          </dd>
        </>
      )}
      <dt>{locale === 'zh' ? '代入结果' : 'Consequence'}</dt>
      <dd class="explain-rich">
        <Rich text={application.result} />
      </dd>
    </dl>
  );
}

function LemmaPreview({
  lemmas,
  target,
  section,
  step,
  use,
  path,
  trail,
  proofDepth,
}: LemmaPath & { target: number; use: number }) {
  const lemma = lemmas.sections[target]!;
  const citation = lemmas.sections[section]!.steps[step]!.uses[use]!;
  const source = lemmas.sourceFiles[target];
  const application = lemmas.sections[section]?.target
    ? lemmas.applications.find(item => item.index === target && item.paragraph === step + 1)?.application
    : undefined;
  const data = { 'data-section': section, 'data-step': step, 'data-use': use };
  // Keep the jump control available for history restoration, but typeset only visible citations.
  const [showLemma, setShowLemma] = useState(false);
  const [showProof, setShowProof] = useState(false);
  return (
    <details
      class="explain-lemma"
      data-lemma-target={target}
      onToggle={event => setShowLemma(event.currentTarget.open)}
    >
      <summary {...data} title={placeNote[citation.place]}>
        <span class="explain-lemma-kind">{t('引理')}</span>
        <Rich text={lemma.title || lemma.name} />
        {source && source.file !== lemmas.sourceFiles[section]?.file && (
          <span class="explain-lemma-origin" translate={false}>
            {sourceLabel(lemma.lines, source)}
          </span>
        )}
      </summary>
      <div class="explain-lemma-body">
        {showLemma && lemma.summary && lemma.summary !== lemma.statement && (
          <p class="explain-rich explain-lemma-role">
            <Rich text={lemma.summary} />
          </p>
        )}
        {showLemma && (
          <p class="explain-rich">
            <Rich text={lemma.statement} />
          </p>
        )}
        {showLemma && application && <LemmaApplication {...application} />}
        {lemma.steps.length > 0 && (
          <details class="explain-lemma-proof" onToggle={event => setShowProof(event.currentTarget.open)}>
            <summary>
              {locale === 'zh' ? '证明（' + lemma.steps.length + ' 步）' : 'Proof (' + lemma.steps.length + ' steps)'}
            </summary>
            {showLemma && showProof && (
              <ol class="explain-inline-steps">
                {lemma.steps.map((item, i) => (
                  <li key={i} data-inline-step="" data-section={target} data-step={i}>
                    <ProofParagraph
                      section={target}
                      step={i}
                      path={path + '-' + i}
                      lemmas={lemmas}
                      proofDepth={proofDepth}
                    />
                    <div class="explain-step-meta">
                      {(item.lines.length ? item.lines : [lemma.lines]).map((range, excerpt) => (
                        <button
                          key={excerpt}
                          type="button"
                          class="explain-lines"
                          data-action="proof-source"
                          id={'inline-lines-' + path + '-' + i + '-' + excerpt}
                          data-line={range.start}
                          title={t('在 Lean 中定位')}
                        >
                          {sourceLabel(range, source)}
                        </button>
                      ))}
                      {item.uses.length > 0 && (
                        <Uses uses={item.uses} lemmas={lemmas} section={target} step={i} path={path} />
                      )}
                    </div>
                    <LemmaReferences
                      lemmas={lemmas}
                      section={target}
                      step={i}
                      trail={[...trail, target]}
                      path={path}
                      proofDepth={proofDepth}
                    />
                    <ProofEvidence
                      notes={item.reviews}
                      goals={item.goals}
                      checked={item.goalsChecked}
                      goalLabel={item.goals && sourceLabel(item.goals.lines, source)}
                    />
                  </li>
                ))}
              </ol>
            )}
          </details>
        )}
        {showLemma && lemma.localProofs && <LocalProofs proofs={lemma.localProofs} path={path} sourceFile={source} />}
        <div class="explain-step-meta">
          <button
            type="button"
            class="text-button explain-lemma-jump"
            data-action="use"
            data-unfold=""
            id={'inline-full-' + path}
            {...data}
            data-target={target}
          >
            {locale === 'zh' ? '查看完整引理' : 'Go to full lemma'}
          </button>
          {citation.spans.length > 0 && (
            <button
              type="button"
              class="text-button explain-lemma-jump"
              data-action="proof-source"
              id={'inline-citation-' + path}
              data-line={citation.spans[0]!.line}
              {...data}
              title={placeNote[citation.place]}
            >
              {locale === 'zh' ? '在 Lean 中定位引用' : 'Show citation in Lean'}
            </button>
          )}
        </div>
      </div>
    </details>
  );
}

function LemmaSites({ lemmas, index }: { lemmas: LemmaIndex; index: number }) {
  const sites = lemmas.sites[index]!;
  if (!sites.length) return null;
  return (
    <details class="explain-lemma-sites">
      <summary>
        {locale === 'zh' ? '使用这条引理的段落（' + sites.length + '）' : 'Cited in (' + sites.length + ')'}
      </summary>
      <ul class="explain-mainline-links">
        {sites.map(({ section, step }) => {
          const source = lemmas.sections[section]!;
          return (
            <li key={section + '-' + step}>
              <button
                type="button"
                class="text-button"
                data-action="lemma-site"
                data-section={index}
                data-target={section}
                data-paragraph={step + 1}
              >
                <span>
                  <Rich text={source.target ? t('主定理') : source.title || source.name} /> ·{' '}
                  {locale === 'zh' ? '第 ' + (step + 1) + ' 段' : '¶' + (step + 1)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
const placeNote: Record<WebExplanationUse['place'], string> = {
  step: t('写在这一步引用的 Lean 里'),
  declaration: t('写在这个声明的其他行里'),
  implicit: t('Lean 源码里没有直接写出这个名字，通过记号或自动化（如 simp）用到'),
};
/** Cited names: owned ones jump to their section; a name written in the Lean is marked there on hover, focus or click. */
function Uses(props: { uses: WebExplanationUse[]; lemmas: LemmaIndex; section: number; step: number; path?: string }) {
  const previews = props.lemmas.references[props.section]![props.step]!;
  const { owned: names } = props.lemmas;
  const citations = props.uses
    .map((use, index) => ({ use, index }))
    .filter(({ use }) => !previews.has(names.get(use.name) ?? -1));
  if (!citations.length) return null;
  return (
    <span class="explain-uses">
      <span>{t('用到')}</span>
      {citations.map(({ use, index }) => {
        const owned = names.get(use.name),
          line = owned === undefined ? props.lemmas.sourceLines.get(use.name) : undefined,
          place = `explain-use place-${use.place}${owned === undefined ? ' external' : ''}`;
        const data = {
          id: 'cite-' + (props.path ?? props.section) + '-' + props.step + '-' + index,
          'data-section': props.section,
          'data-step': props.step,
          'data-use': index,
        };
        const hint = <span class="sr-only">{t('（{0}）', placeNote[use.place])}</span>;
        if (owned !== undefined || line !== undefined)
          return (
            <button
              key={use.name}
              type="button"
              class={place}
              data-action="use"
              {...data}
              data-target={owned}
              data-line={line}
              title={
                line !== undefined
                  ? locale === 'zh'
                    ? '查看 Lean 声明'
                    : 'View Lean declaration'
                  : `${t('跳到这个声明的讲解')} · ${placeNote[use.place]}`
              }
              translate={false}
            >
              {use.name}
              {hint}
            </button>
          );
        if (use.spans.length)
          return (
            <button
              key={use.name}
              type="button"
              class={place}
              data-action={props.path ? 'proof-source' : 'use-lean'}
              data-line={props.path ? use.spans[0]!.line : undefined}
              {...data}
              title={`${t('在 Lean 中标出')} · ${placeNote[use.place]}`}
              translate={false}
            >
              {use.name}
              {hint}
            </button>
          );
        return (
          <code key={use.name} class={place} title={placeNote[use.place]} translate={false}>
            {use.name}
            {hint}
          </code>
        );
      })}
    </span>
  );
}
function DocumentFacts({ document }: { document: WebExplanationDocument }) {
  // Toolchain and Mathlib revision are long identifiers; they take a whole row instead of breaking inside a column.
  const items: [string, string, boolean?, boolean?][] = [
    [t('声明数'), String(document.metrics.declarations)],
    [t('步骤数'), String(document.metrics.steps)],
    [t('引用数'), String(document.metrics.citations)],
    // Lines, not characters: a theorem's signature is explained by its statement, its proof lines by the steps.
    ...(document.metrics.proofLines
      ? [
          [t('逐步讲到的证明行'), `${document.metrics.explainedLines}/${document.metrics.proofLines}`] as [
            string,
            string,
          ],
        ]
      : []),
    ...(document.metrics.ambiguousExcerpts
      ? [[t('重复出现的引用片段'), String(document.metrics.ambiguousExcerpts)] as [string, string]]
      : []),
    [t('模型'), document.model, true],
    [t('推理强度'), effortLabels[document.effort as keyof typeof effortLabels] ?? document.effort],
    [t('审核轮次'), String(document.rounds)],
    [t('Token 用量'), document.tokens === null ? t('未记录') : formatTokens(document.tokens)],
    [t('Lean 工具链'), document.toolchain, true, true],
    ...(document.mathlibRevision
      ? [[t('Mathlib 版本'), document.mathlibRevision, true, true] as [string, string, boolean, boolean]]
      : []),
    [t('依赖的公理'), document.axioms.length ? document.axioms.join(', ') : t('无'), true],
  ];
  return (
    <dl class="facts explain-facts">
      {items.map(([label, value, mono, wide]) => (
        <Fact key={label} label={label} value={value} mono={mono} wide={wide} />
      ))}
    </dl>
  );
}

/** The side list follows the order of the proof. The search dialog puts the main theorem first. */
export function renderContentsRail(host: HTMLElement, document?: WebExplanationDocument) {
  const show = document && document.sections.length > 1;
  host.hidden = !show;
  render(
    show ? (
      <>
        <p id="explain-rail-heading" class="explain-rail-heading">
          {t('证明章节')}
        </p>
        <ol class="explain-rail-list" role="list">
          {document.sections.map((section, index) => (
            <li key={section.name}>
              <button type="button" data-action="contents-rail-jump" data-target={index}>
                <span class="explain-rail-number" aria-hidden="true">
                  {index + 1}
                </span>
                <span class="explain-rail-title" lang={document.language === 'zh' ? 'zh-CN' : 'en'}>
                  <Rich text={section.title || section.name} />
                </span>
                {section.target && <span class="explain-rail-target">{t('主定理')}</span>}
              </button>
            </li>
          ))}
        </ol>
      </>
    ) : null,
    host,
  );
}

function ProofContents({ document, selected }: { document: WebExplanationDocument; selected?: number }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const [limit, setLimit] = useState(30);
  const searchLabel = document.sourceIndex
    ? locale === 'zh'
      ? document.sourceFiles
        ? '标题、Lean 名称或文件名:行号'
        : '标题、Lean 名称或行号'
      : document.sourceFiles
        ? 'Title, Lean name or file:line'
        : 'Title, Lean name or line number'
    : t('标题或 Lean 名称');
  const location = document.sourceFiles && /^(.+?)[:：](\d+)$/u.exec(query);
  const line = location ? Number(location[2]) : /^\d+$/u.test(query) ? Number(query) : 0;
  const sourceAt = (start: number) => document.sourceFiles?.findLast(source => source.offset < start);
  const matches = (name: string, lines: WebExplanationLines) => {
    const source = sourceAt(lines.start);
    const absolute = line + (source?.offset ?? 0);
    if (location)
      return Boolean(
        source?.file.toLowerCase().includes(location[1]!.trim()) &&
        line > 0 &&
        absolute >= lines.start &&
        absolute <= lines.end,
      );
    return (
      name.toLowerCase().includes(query) ||
      source?.file.toLowerCase().includes(query) ||
      (line > 0 && absolute >= lines.start && absolute <= lines.end)
    );
  };
  const written = useMemo(() => new Set(document.sections.map(section => section.name)), [document]);
  const sourceOnly =
    document.sourceIndex?.filter(item => !written.has(item.name) && matches(item.name, item.lines)) ?? [];
  const entries = document.sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) => section.title.toLowerCase().includes(query) || matches(section.name, section.lines));
  const groups = [
    {
      label: t('主定理'),
      entries: entries.filter(({ section }) => section.target),
    },
    {
      label: t('辅助声明'),
      entries: entries.filter(({ section }) => !section.target),
    },
  ];
  return (
    <div class="explain-contents">
      <header class="confirm-heading">
        <h2 id="explain-dialog-heading">{t('证明目录')}</h2>
        <button type="button" class="icon-button" data-action="close-dialog" aria-label={t('关闭')} title={t('关闭')}>
          <Icon name="x" />
        </button>
      </header>
      <label class="explain-contents-search">
        <Icon name="search" />
        <span class="sr-only">{searchLabel}</span>
        <input
          type="search"
          value={search}
          placeholder={searchLabel}
          onInput={event => {
            setSearch(event.currentTarget.value);
            setLimit(30);
          }}
        />
      </label>
      <div class="explain-contents-list">
        {!entries.length && !sourceOnly.length && (
          <p class="explain-contents-empty" role="status">
            {t('没有匹配的声明')}
          </p>
        )}
        {groups.map(
          group =>
            group.entries.length > 0 && (
              <section key={group.label}>
                <h3>{group.label}</h3>
                <ul>
                  {group.entries.map(({ section, index }) => (
                    <li key={section.name}>
                      <button
                        type="button"
                        data-action="contents-jump"
                        data-target={index}
                        aria-current={index === selected ? 'location' : undefined}
                      >
                        <span class="explain-contents-number" aria-hidden="true">
                          {index + 1}
                        </span>
                        <span class="explain-contents-entry" lang={document.language === 'zh' ? 'zh-CN' : 'en'}>
                          <span>
                            <Rich text={section.title || section.name} />
                          </span>
                          {document.sourceFiles && (
                            <span>
                              {sourceAt(section.lines.start)?.file} · L
                              {section.lines.start - (sourceAt(section.lines.start)?.offset ?? 0)}
                            </span>
                          )}
                          {section.title && section.title !== section.name && (
                            <code translate={false}>
                              <LeanName name={section.name} />
                            </code>
                          )}
                        </span>
                        {index === selected ? (
                          <span class="explain-contents-current">{t('正在读')}</span>
                        ) : (
                          <Icon name="chevron-right" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
        {sourceOnly.length > 0 && (
          <section>
            <h3>
              {locale === 'zh' ? '仅 Lean 源码' : 'Lean source only'} · {sourceOnly.length}
            </h3>
            <ul>
              {sourceOnly.slice(0, limit).map(item => (
                <li key={item.name}>
                  <button type="button" data-action="source-jump" data-line={item.lines.start}>
                    <span class="explain-contents-number">
                      L{item.lines.start - (sourceAt(item.lines.start)?.offset ?? 0)}
                    </span>
                    <span class="explain-contents-entry">
                      <code translate={false}>
                        <LeanName name={item.name} />
                      </code>
                      <span>
                        {item.file} · {item.dependencies.length} {locale === 'zh' ? '项依赖' : 'dependencies'}
                      </span>
                    </span>
                    <Icon name="chevron-right" />
                  </button>
                </li>
              ))}
            </ul>
            {sourceOnly.length > limit && (
              <button type="button" onClick={() => setLimit(limit + 30)}>
                {locale === 'zh' ? '显示更多声明' : 'Show more declarations'}
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

/** Reading navigation and the generate, stop and delete confirmations. */
function Dialog(view: ExplainView) {
  if (view.dialog === 'contents' && view.document)
    return <ProofContents document={view.document} selected={view.readingSection} />;
  const { generation } = view.overview;
  const header = (title: string) => (
    <header class="confirm-heading">
      <h2 id="explain-dialog-heading">{title}</h2>
      <button type="button" class="icon-button" data-action="close-dialog" aria-label={t('关闭')} title={t('关闭')}>
        <Icon name="x" />
      </button>
    </header>
  );
  const error = view.error && (
    <div class="inline-error" role="alert">
      {view.error}
    </div>
  );
  if (view.dialog === 'generate' && !('reason' in generation)) {
    const declarations = view.overview.targets.find(item => item.name === view.target)?.declarations ?? 1;
    const { reference } = generation;
    const estimate = proofReadingId.test(view.overview.run.id)
      ? undefined
      : explanationEstimate(declarations, reference, generation);
    return (
      <form id="explain-generate-form" method="dialog">
        {header(t('生成证明讲解'))}
        <div class="confirm-content">
          <p class="confirm-title" translate={false}>
            {view.target}
          </p>
          <dl class="facts explain-dialog-facts">
            <Fact label={t('讲解语言')} value={view.language === 'zh' ? t('中文') : t('英文')} />
            <Fact label={t('模型')} value={`${generation.model} · ${effortLabels[generation.effort]}`} mono />
            {estimate && <Fact label={t('预计时间')} value={hours(estimate.seconds)} />}
            {estimate && <Fact label={t('预计 Token')} value={formatTokens(estimate.tokens)} mono />}
            <Fact
              label={t('上限')}
              value={t(
                '{0} · {1} Token',
                hours(generation.maxRunSeconds),
                generation.maxTotalTokens ? formatTokens(generation.maxTotalTokens) : t('不限'),
              )}
            />
          </dl>
          {estimate && (
            <p class="field-note explain-dialog-note">
              {t(
                '按 {0} 个声明估算：参考运行 {1} 个声明用了{2}和 {3} Token。实际用量取决于证明长度和审核轮数。',
                declarations,
                reference.declarations,
                hours(reference.seconds),
                formatTokens(reference.tokens),
              )}
            </p>
          )}
          {generation.key === 'required' ? (
            <>
              <label for="explain-api-key">API Key</label>
              <input
                id="explain-api-key"
                name="apiKey"
                type="password"
                autoComplete="off"
                spellcheck={false}
                required
                minLength={8}
                maxLength={4096}
              />
              <p class="field-note">{t('只用于这次生成，不会保存。')}</p>
            </>
          ) : (
            <p class="field-note">
              {generation.key === 'saved' ? t('使用账号里保存的 API Key。') : t('使用服务提供的 API Key。')}
            </p>
          )}
          <p class="confirmation-notice">
            {t('生成在服务器上进行，可以关闭页面。达到上限或中途停止时，已用的 Token 不会退回。')}
          </p>
          {error}
        </div>
        <footer class="confirm-footer">
          <button type="button" class="button" data-action="close-dialog">
            {t('取消')}
          </button>
          <button type="submit" class="button button-primary" disabled={view.busy}>
            {view.busy ? <Spinner /> : <Icon name="play" />}
            <span>{t('开始生成')}</span>
          </button>
        </footer>
      </form>
    );
  }
  if (view.dialog === 'cancel')
    return (
      <>
        {header(t('停止生成讲解？'))}
        <div class="confirm-content">
          <p class="confirmation-notice">{t('已用的 Token 不会退回；之后重新生成会从头开始。')}</p>
          {error}
        </div>
        <footer class="confirm-footer">
          <button type="button" class="button" data-action="close-dialog">
            {t('继续生成')}
          </button>
          <button type="button" class="button button-destructive" data-action="confirm-cancel" disabled={view.busy}>
            <Icon name="square" />
            <span>{t('停止生成')}</span>
          </button>
        </footer>
      </>
    );
  if (view.dialog === 'delete')
    return (
      <>
        {header(t('删除这份讲解？'))}
        <div class="confirm-content">
          <p class="confirmation-notice">{t('删除后无法恢复，需要重新生成。需要保留的话，请先下载 Markdown。')}</p>
          {error}
        </div>
        <footer class="confirm-footer">
          <button type="button" class="button" data-action="close-dialog">
            {t('取消')}
          </button>
          <button type="button" class="button button-destructive" data-action="confirm-delete" disabled={view.busy}>
            <Icon name="trash-2" />
            <span>{t('删除讲解')}</span>
          </button>
        </footer>
      </>
    );
  return null;
}

/** What the marks beside the Lean line numbers mean; shown once an explanation is open. */
function LeanLegend({ document }: { document?: WebExplanationDocument }) {
  if (!document) return null;
  const unexplained = document.sections.reduce((sum, section) => sum + section.unexplained.length, 0);
  return (
    <>
      <span class="explain-legend-item">
        <span class="lean-mark-sample is-step" aria-hidden="true">
          1
        </span>
        {t('讲解步骤')}
      </span>
      <span class="explain-legend-item">
        <span class="lean-mark-sample is-statement" aria-hidden="true" />
        {t('由陈述讲解')}
      </span>
      {unexplained > 0 && (
        <span class="explain-legend-item">
          <span class="lean-mark-sample is-unexplained" aria-hidden="true" />
          {t('没有单独讲解 ({0} 行)', unexplained)}
        </span>
      )}
    </>
  );
}

export function renderExplain(
  hosts: {
    toolbar: HTMLElement;
    head: HTMLElement;
    prose: HTMLElement;
    dialog: HTMLElement;
    legend: HTMLElement;
    chosen: HTMLElement;
  },
  view: ExplainView,
) {
  render(<LeanLegend document={view.document} />, hosts.legend);
  hosts.legend.hidden = !view.document;
  const problem = view.document?.problem;
  render(
    problem && view.step ? (
      <ChosenBar original={problem.original} correspondences={problem.correspondences} step={view.step} />
    ) : null,
    hosts.chosen,
  );
  render(<Toolbar {...view} />, hosts.toolbar);
  render(<ProseHead {...view} />, hosts.head);
  render(<Prose {...view} />, hosts.prose);
  render(<Dialog {...view} />, hosts.dialog);
}

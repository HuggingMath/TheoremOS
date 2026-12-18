import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { loginHref, revisionObjections } from '../shared';
import { researcherLink } from './ResearchProfile';
import { BranchCredits } from './BranchCredits';
import type { ProofGap } from './paperDiscussions';
import { ProofFlow } from './ProofDependencies';
import type { proofDependencies } from './proofGraph';
import {
  exchangeLabel,
  reviewFilters,
  reviewLabel,
  reviewLink,
  reviewStatus,
  type ReviewRoute,
  type reviewOverview,
} from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  signed: boolean;
  base: string;
  route: ReviewRoute;
  overview: ReturnType<typeof reviewOverview>;
  graph: ReturnType<typeof proofDependencies>;
  numbers: Map<string, number>;
  steps: ProofStep[];
  gaps: Map<string, ProofGap>;
  source: (step: ProofStep) => ComponentChildren;
  reviews: (step: ProofStep) => ComponentChildren;
  draft?: { href: string; reviewId?: string };
};

export function ProofReviewMap({
  language,
  signed,
  base,
  route,
  overview,
  graph,
  numbers,
  steps,
  gaps,
  source,
  reviews,
  draft,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels = {
    all: tx('全部步骤', 'All steps'),
    disputed: tx('有异议', 'Challenged'),
    pending: tx('待评议', 'Unreviewed'),
    supported: tx('仅有支持', 'Support only'),
  };
  const kind = (step: ProofStep) => {
    if (step.kind === 'approach') return tx('证明路线', 'Approach');
    if (step.kind === 'counterexample') return tx('候选反例', 'Proposed counterexample');
    if (step.kind === 'lemma') return tx('候选引理', 'Proposed lemma');
    return tx('推导', 'Argument');
  };
  const { filter, id, reviewerId } = route;
  const { counts, routes } = overview;
  const all = routes.flatMap(branch => branch.nodes);
  const step = id
    ? steps.find(item => item.id === id)
    : (
        all.find(node => node.status === (filter === 'all' ? 'disputed' : filter)) ??
        (filter === 'all' ? all[0] : undefined)
      )?.step;
  const status = step && reviewStatus(step);
  const origin = step?.originalId ?? step?.id;
  const versions = steps.filter(item => (item.originalId ?? item.id) === origin);
  const versionIndex = versions.findIndex(item => item.id === step?.id);
  const previous = step?.respondsTo
    ? graph.byId.get(step.respondsTo.stepId)
    : versions.slice(0, versionIndex).findLast(item => item.body);
  const addressed = step ? revisionObjections(step, previous) : [];
  const parent = step?.parentId ? steps[numbers.get(step.parentId)! - 1] : undefined;
  const related = step ? [...gaps.values()].filter(gap => gap.step.parentId === step.id) : [];
  const reading = useRef<HTMLElement>(null);
  const index = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState('');
  const jump = (node: HTMLElement | null) => {
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: 'start' });
  };
  useEffect(() => {
    setCopied(previous => (previous === `manual-${id}` ? previous : ''));
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      const review = reviewerId && document.getElementById(`review-${id}-${reviewerId}`);
      if (review) return jump(review);
      index.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
      if (window.matchMedia('(max-width: 800px)').matches) jump(reading.current);
      else reading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [id, filter, reviewerId]);
  const share = async (stepId: string) => {
    const hash = reviewLink(base, 'all', stepId);
    try {
      await navigator.clipboard.writeText(new URL(hash, location.href).href);
      setCopied(stepId);
    } catch {
      location.hash = hash;
      setCopied(`manual-${stepId}`);
    }
  };
  return (
    <>
      <header class="review-banner">
        <div>
          <h2>{tx('争议地图', 'Review map')}</h2>
          <p>
            {tx(
              '按共证路线查看单步评议。署名意见不代表 Lean 核验。',
              'Signed opinions on individual steps, separate from Lean verification.',
            )}
          </p>
        </div>
        <nav aria-label={tx('按评议状态筛选', 'Filter by assessment')}>
          {reviewFilters.map(value => (
            <a key={value} href={reviewLink(base, value)} aria-current={filter === value ? 'page' : undefined}>
              <strong>{counts[value]}</strong>
              {labels[value]}
            </a>
          ))}
        </nav>
      </header>
      {!counts.all && !id ? (
        <p class="review-empty" role="status">
          {tx(
            '还没有可评议的推导。发起一条路线后，同行就可以逐步核查。',
            'No arguments to review yet. Start an approach to invite feedback.',
          )}{' '}
          <a href={`${base}@discussion`}>{tx('进入共证讨论', 'Go to discussion')}</a>
        </p>
      ) : (
        <div class="review-layout">
          <nav class="review-index" ref={index} tabIndex={-1} aria-label={tx('证明路线', 'Proof approaches')}>
            {!!id && !counts[filter] && <p>{tx('当前筛选下没有步骤。', 'No matching steps.')}</p>}
            {routes.map(({ root, nodes }) => {
              const matches = nodes.filter(node => filter === 'all' || node.status === filter);
              if (!matches.length) return null;
              return (
                <section key={root.id}>
                  <h3>
                    <Icon name="git-branch" />
                    {root.body
                      ? root.title || `#${numbers.get(root.id)}`
                      : tx(`路线 #${numbers.get(root.id)} 已撤回`, `Approach #${numbers.get(root.id)} withdrawn`)}
                  </h3>
                  {matches.map(node => (
                    <a
                      key={node.step.id}
                      href={reviewLink(base, filter, node.step.id)}
                      data-status={node.status}
                      aria-current={(step?.supersededBy ?? step?.id) === node.step.id ? 'step' : undefined}
                      onClick={() => {
                        if (id === node.step.id) jump(reading.current);
                      }}
                    >
                      <span>#{numbers.get(node.step.id)}</span>
                      <span>
                        {node.step.originalId ? tx('修订稿', 'Revision') : kind(node.step)} ·{' '}
                        <bdi>{node.step.author.name}</bdi>
                      </span>
                      <strong>
                        {labels[node.status]}
                        {graph.affected.has(node.step.id) && <small>{tx('前提需复核', 'Recheck premises')}</small>}
                      </strong>
                    </a>
                  ))}
                </section>
              );
            })}
          </nav>
          <article class="review-reading" ref={reading} tabIndex={-1} aria-label={tx('步骤与评议', 'Step and reviews')}>
            <button class="review-index-back" onClick={() => jump(index.current)}>
              <Icon name="arrow-up" /> {tx('选择其他步骤', 'Choose another step')}
            </button>
            {draft && (!step || draft.reviewId !== step.id) && (
              <a href={draft.href}>{tx('继续编辑之前的草稿', 'Resume your earlier draft')}</a>
            )}
            {step && status ? (
              <>
                {filter !== 'all' && filter !== status && (
                  <p role="status">{tx('此步骤已不在当前筛选中。', 'This step no longer matches the filter.')}</p>
                )}
                <div class="review-meta">
                  <strong data-status={status}>{labels[status]}</strong>
                  <a href={`${base}@${step.id}`}>
                    {tx('查看原帖', 'View post')} #{numbers.get(step.id)}
                  </a>
                  <a href={researcherLink(step.author.id)}>
                    <bdi>{step.author.name}</bdi>
                  </a>
                  {step.taskId && <a href={`${base}@lemma-${step.taskId.toLowerCase()}`}>{step.taskId}</a>}
                  <button onClick={() => void share(step.id)}>
                    <Icon name={copied === step.id ? 'check' : 'copy'} />
                    {copied === step.id ? tx('已复制', 'Copied') : tx('分享此步', 'Share step')}
                  </button>
                </div>
                {copied === `manual-${step.id}` && (
                  <p role="status">{tx('请复制地址栏中的链接。', 'Copy the URL from the address bar.')}</p>
                )}
                <h3>{step.title || `${kind(step)} #${numbers.get(step.id)}`}</h3>
                <ProofFlow language={language} graph={graph} numbers={numbers} step={step} base={base} />
                <BranchCredits {...{ language, base, numbers, step }} byId={graph.byId} />
                {versions.length > 1 && (
                  <section class="proof-versions" key={step.id} aria-label={tx('版本记录', 'Version history')}>
                    <nav aria-label={tx('切换版本', 'Switch version')}>
                      {versions.map((item, position) => {
                        const state = reviewStatus(item);
                        return state ? (
                          <a
                            key={item.id}
                            href={reviewLink(base, 'all', item.id)}
                            aria-current={step.id === item.id ? 'page' : undefined}
                          >
                            <b>v{position + 1}</b>
                            <span data-status={state}>{labels[state]}</span>
                            {!item.supersededBy && tx('最新版', 'Latest')}
                          </a>
                        ) : (
                          <span key={item.id}>
                            v{position + 1} · {tx('已撤回', 'Withdrawn')}
                          </span>
                        );
                      })}
                    </nav>
                    {step.changeSummary && (
                      <p class="revision-note">
                        <strong>{tx('修订说明', 'Revision note')}</strong> {step.changeSummary}
                      </p>
                    )}
                    {step.supersededBy && (
                      <a href={reviewLink(base, 'all', step.supersededBy)}>
                        {tx('正在阅读历史版本，前往最新版', 'Reading a past version. Open latest')} →
                      </a>
                    )}
                    {previous && addressed.length > 0 && (
                      <section class="revision-focus">
                        <h4>{tx('本次修订回应的质疑', 'Objections addressed in this revision')}</h4>
                        {addressed.map(review => {
                          const authorId = review.author.id;
                          const answer = step.reviews?.find(item => item.author.id === authorId);
                          const outcome = answer?.exchange?.at(-1)?.outcome;
                          const last = review.exchange?.at(-1);
                          const selected = reviewerId ? reviewerId === authorId : review.mine;
                          return (
                            <details
                              key={authorId}
                              open={selected || addressed.length === 1}
                              id={answer ? undefined : `review-${step.id}-${authorId}`}
                              tabIndex={-1}
                            >
                              <summary>
                                <bdi>{review.author.name}</bdi> · {reviewLabel(review, language)}
                                <span>
                                  {answer
                                    ? outcome
                                      ? exchangeLabel(outcome, language)
                                      : reviewLabel(answer, language)
                                    : step.supersededBy
                                      ? tx('未复核', 'Not reassessed')
                                      : tx('待原评议人复核', 'Awaiting the original reviewer')}
                                </span>
                              </summary>
                              <div class="research-prose">
                                <Rich text={last?.outcome === 'upheld' ? last.body : review.body} />
                              </div>
                              <a href={reviewLink(base, 'all', previous.id, authorId)}>
                                {tx('查看原评议与讨论', 'Original review and discussion')} ↗
                              </a>
                            </details>
                          );
                        })}
                      </section>
                    )}
                    {previous && (
                      <details>
                        <summary>
                          {addressed.length
                            ? tx('对照原推导', 'Compare original argument')
                            : tx('对照上一版及评议', 'Compare previous version and reviews')}{' '}
                          #{numbers.get(previous.id)}
                        </summary>
                        <div class="research-prose">
                          <Rich text={previous.body} />
                        </div>
                        {source(previous)}
                        {!addressed.length &&
                          previous.reviews?.map(review => (
                            <div key={review.author.id} class="revision-opinion">
                              <bdi>{review.author.name}</bdi> · {reviewLabel(review, language)}
                              <div class="research-prose">
                                <Rich text={review.body} />
                              </div>
                            </div>
                          ))}
                        <a href={reviewLink(base, 'all', previous.id)}>
                          {tx('查看完整旧版', 'View full version')} #{numbers.get(previous.id)}
                        </a>
                      </details>
                    )}
                  </section>
                )}
                {addressed.length > 0 && <h4>{tx('新版推导', 'Revised argument')}</h4>}
                <div class="research-prose">
                  <Rich text={step.body} />
                </div>
                {source(step)}
                <div class="review-context">
                  <a href={`${base}@timeline-${step.id}`}>{tx('追溯这条路线', 'Trace this approach')}</a>
                  {!step.supersededBy && (
                    <a href={`${base}@atlas-${step.id}`}>
                      <Icon name="git-branch" /> {tx('在全题图谱中定位', 'Locate in proof atlas')}
                    </a>
                  )}
                  {parent?.body && (
                    <a href={`${base}@${parent.kind === 'gap' ? 'gap-' : ''}${parent.id}`}>
                      <Icon name="corner-down-left" />
                      {parent.kind === 'gap' ? tx('回应缺口', 'Reply to gap') : tx('接续', 'After')} #
                      {numbers.get(parent.id)}
                    </a>
                  )}
                  {related.map(gap => (
                    <a key={gap.step.id} href={`${base}@gap-${gap.step.id}`}>
                      <Icon name="message-circle-question" /> {tx('缺口', 'Gap')} #{numbers.get(gap.step.id)}
                    </a>
                  ))}
                </div>
                <div key={step.id}>
                  {reviewerId &&
                    ![...addressed, ...(step.reviews ?? [])].some(review => review.author.id === reviewerId) && (
                      <p role="status">{tx('这条评议已撤回。', 'This review is no longer available.')}</p>
                    )}
                  {reviews(step)}
                  {!signed && !step.supersededBy && (
                    <a
                      class="community-link"
                      href={loginHref(`/community.html?lang=${language}${reviewLink(base, filter, step.id)}`)}
                    >
                      {tx('登录参与评议', 'Sign in to review')}
                    </a>
                  )}
                  {step.mine && !step.supersededBy && (
                    <p>{tx('这是你的推导，其他研究者可以评议。', 'Other researchers can review your argument.')}</p>
                  )}
                </div>
              </>
            ) : (
              <p role="status">
                {id
                  ? tx('该步骤已撤回、不存在或不适用评议。', 'Step unavailable or not open to review.')
                  : tx('没有符合条件的推导。', 'No matching arguments.')}{' '}
                <a href={reviewLink(base, 'all')}>{tx('查看全部步骤', 'View all steps')}</a>
              </p>
            )}
          </article>
        </div>
      )}
    </>
  );
}

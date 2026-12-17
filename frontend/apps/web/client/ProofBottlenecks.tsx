import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { proofPriorities } from './proofPriorities';
import { atlasLink, comparisonLink, reviewLink } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  base: string;
  id?: string;
  branches: { entries: ProofStep[] }[];
  graph: ReturnType<typeof proofDependencies>;
  gaps: Map<string, ProofGap>;
  numbers: Map<string, number>;
  collaboration: (step: ProofStep) => ComponentChildren;
  draft?: string;
};

export function ProofBottlenecks({ language, base, id, branches, graph, gaps, numbers, collaboration, draft }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { items, downstream, unanswered, awaiting } = useMemo(
    () => proofPriorities(branches, graph, gaps),
    [branches, graph, gaps],
  );
  const selected = id ? items.find(item => item.step.id === id) : items[0];
  const step = selected?.step;
  const parent = step?.parentId && graph.byId.get(step.parentId);
  const index = useRef<HTMLElement>(null);
  const detail = useRef<HTMLElement>(null);
  const jump = (element: HTMLElement | null) => {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'start' });
  };
  useEffect(() => {
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      if (matchMedia('(max-width: 800px)').matches) jump(detail.current);
      else index.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);
  const issue = (item: (typeof items)[number]) => {
    if (item.objections.some(review => review.verdict === 'counterexample'))
      return tx('提出反例', 'Proposed counterexample');
    if (item.objections.length) return tx('条件存疑', 'Assumption questioned');
    if (item.rechecks.length) return tx('批注复核仍有异议', 'Annotation still open');
    if (item.stale.length) return tx('前提有变', 'Premise changed');
    if (item.awaitingReply) return tx('待回应缺口', 'Unanswered gap');
    return item.open.length ? tx('缺口待确认', 'Gap awaiting confirmation') : tx('独立复核', 'Independent check');
  };
  const scope = (item: (typeof items)[number]) => {
    const target = item.step.kind === 'gap' && item.step.parentId && graph.byId.get(item.step.parentId);
    if (target && (!target.body || target.supersededBy)) {
      const number = numbers.get(target.id);
      return target.body
        ? tx(`针对旧版 #${number}`, `On past version #${number}`)
        : tx(`针对已撤回的 #${number}`, `On withdrawn step #${number}`);
    }
    return tx(
      `${item.uses.length} 步后续推导 · ${item.routes} 条路线`,
      `Downstream: ${item.uses.length} · Approaches: ${item.routes}`,
    );
  };
  const title = (item: (typeof items)[number]) => {
    const number = numbers.get(item.root?.id ?? item.step.id);
    return item.step.title || item.root?.title || tx(`共证路线 #${number}`, `Approach #${number}`);
  };
  return (
    <>
      <header class="review-banner priority-banner">
        <div>
          <h2>{tx('关键瓶颈', 'Proof bottlenecks')}</h2>
          <p>
            {tx(
              '按后续推导数排序，数量相同时优先展示涉及更多路线的步骤。',
              'Ordered by downstream arguments, then by the number of approaches involved.',
            )}
          </p>
        </div>
        <dl>
          {[
            [tx('待核查点', 'To check'), items.length],
            [tx('后续推导', 'Downstream'), downstream],
            [tx('未确认缺口', 'Open gaps'), unanswered + awaiting],
          ].map(([label, count]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{count}</dd>
            </div>
          ))}
        </dl>
      </header>
      {draft && <a href={draft}>{tx('继续编辑之前的草稿', 'Resume your earlier draft')}</a>}
      {!items.length && !id ? (
        <p class="review-empty" role="status">
          {tx('当前没有署名异议、变更的前提或未确认缺口。', 'No challenges, changed premises or open gaps.')}{' '}
          <a href={reviewLink(base, 'pending')}>{tx('查看待评议推导', 'Find unreviewed steps')}</a>
        </p>
      ) : (
        <div class="review-layout priority-layout">
          <nav class="priority-index" ref={index} tabIndex={-1} aria-label={tx('待核查点', 'Items to check')}>
            {items.map(item => (
              <a
                key={item.step.id}
                href={atlasLink(base, 'bottlenecks', item.step.id)}
                aria-current={item === selected ? 'page' : undefined}
                onClick={() => {
                  if (id === item.step.id) jump(detail.current);
                }}
              >
                <span>
                  #{numbers.get(item.step.id)} · {issue(item)}
                  {item.step.check && (
                    <b>
                      {item.step.check.claimed
                        ? tx('我已认领', 'Claimed by me')
                        : item.step.check.participants.length
                          ? tx('复核中', 'In progress')
                          : tx('征集复核', 'Open call')}
                    </b>
                  )}
                </span>
                <strong>{title(item)}</strong>
                <small>{scope(item)}</small>
              </a>
            ))}
          </nav>
          <article class="priority-detail" tabIndex={-1} ref={detail} aria-label={tx('核查依据', 'Evidence')}>
            <button class="review-index-back" onClick={() => jump(index.current)}>
              <Icon name="arrow-up" /> {tx('返回核查列表', 'Back to the list')}
            </button>
            {selected && step ? (
              <div key={step.id}>
                <div class="atlas-credit">
                  <strong>
                    #{numbers.get(step.id)} · {issue(selected)}
                  </strong>
                  <a href={atlasLink(base, 'all', step.id)}>{tx('在图谱中定位', 'Locate in atlas')} →</a>
                </div>
                <h3>{title(selected)}</h3>
                {selected.objections.map(review => (
                  <section class="priority-evidence" key={review.author.id}>
                    <bdi>{review.author.name}</bdi> ·{' '}
                    {review.verdict === 'counterexample'
                      ? tx('提出反例', 'Proposed counterexample')
                      : tx('指出缺少条件', 'Missing assumption')}
                    <div class="research-prose">
                      <Rich text={review.body} />
                    </div>
                  </section>
                ))}
                {selected.rechecks.map(check => (
                  <section class="priority-evidence" key={check.id}>
                    <bdi>{check.author.name}</bdi> ·{' '}
                    {tx('原批注者仍有异议', 'The original annotator still has concerns')}
                    <div class="research-prose">
                      <Rich text={check.body} />
                    </div>
                    {selected.root && (
                      <a href={comparisonLink(base, selected.root.id, step.id, check.annotationId)}>
                        {tx('对照修订与批注', 'Compare revision and annotation')} →
                      </a>
                    )}
                  </section>
                ))}
                {selected.stale.map(key => {
                  const cited = graph.byId.get(key);
                  return (
                    <p class="priority-evidence" key={key}>
                      {tx('引用前提', 'Premise')} #{numbers.get(key)} ·{' '}
                      {cited?.body ? (
                        <a href={reviewLink(base, 'all', key)}>{tx('查看引用的旧版', 'View cited version')}</a>
                      ) : (
                        tx('已撤回', 'Withdrawn')
                      )}{' '}
                      {cited?.supersededBy && (
                        <a href={reviewLink(base, 'all', cited.supersededBy)}>
                          {tx('核对最新版', 'Check latest')} #{numbers.get(cited.supersededBy)}
                        </a>
                      )}
                    </p>
                  );
                })}
                {selected.open.map(question => (
                  <section class="priority-evidence" key={question.id}>
                    <bdi>{question.author.name}</bdi> ·{' '}
                    {gaps.get(question.id)?.replies.length
                      ? tx('已有回应，待确认', 'Awaiting confirmation')
                      : tx('待回应缺口', 'Unanswered gap')}{' '}
                    #{numbers.get(question.id)}
                    <div class="research-prose">
                      <Rich text={question.body} />
                    </div>
                    {step.kind === 'gap' && parent && (
                      <p>
                        {tx('针对', 'Regarding')} #{numbers.get(parent.id)}{' '}
                        {!parent.body ? (
                          tx('已撤回', 'Withdrawn')
                        ) : parent.supersededBy ? (
                          <a href={reviewLink(base, 'all', parent.id)}>{tx('查看旧版原文', 'Read past version')}</a>
                        ) : null}
                      </p>
                    )}
                    <a href={`${base}@gap-${question.id}`}>{tx('进入缺口讨论', 'Discuss gap')} →</a>
                  </section>
                ))}
                {(step.kind !== 'gap' || !selected.open.length) && (
                  <details>
                    <summary>
                      {step.kind === 'gap'
                        ? tx('查看原问题', 'Read the question')
                        : tx('对照推导原文', 'Read the argument')}
                      {' · '}
                      <bdi>{step.author.name}</bdi>
                    </summary>
                    <div class="research-prose">
                      <Rich text={step.body} />
                    </div>
                  </details>
                )}
                {collaboration(step)}
                {!!selected.uses.length && (
                  <div class="priority-impact">
                    <h4>{tx('需要一并核查的推导', 'Related arguments to check')}</h4>
                    {[true, false].map(direct => {
                      const uses = selected.uses.filter(use => (use.depth === 1) === direct);
                      return uses.length ? (
                        <div class="atlas-links" key={String(direct)}>
                          <strong>{direct ? tx('直接引用', 'Direct uses') : tx('间接依赖', 'Indirect uses')}</strong>
                          {uses.map(use => (
                            <a key={use.step.id} href={atlasLink(base, 'all', use.step.id)}>
                              #{numbers.get(use.step.id)}
                            </a>
                          ))}
                        </div>
                      ) : null;
                    })}
                  </div>
                )}
                {step.kind !== 'gap' && (
                  <a class="atlas-open" href={reviewLink(base, 'all', step.id)}>
                    {tx('查看完整评议', 'Read all reviews')} <Icon name="arrow-right" />
                  </a>
                )}
              </div>
            ) : (
              <p role="status">
                {tx('这条记录已不在当前核查列表。', 'This item is no longer on the list.')}{' '}
                <a href={atlasLink(base, 'bottlenecks')}>{tx('查看当前列表', 'View current list')}</a>
              </p>
            )}
          </article>
        </div>
      )}
    </>
  );
}

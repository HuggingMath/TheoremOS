import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { openObjection } from '../shared';
import { evidenceFilters, routeEvidence, type EvidenceFilter } from './consensusModel';
import type { paperIndex, ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import {
  atlasLink,
  bulletinLink,
  comparisonLink,
  consensusLink,
  manuscriptLink,
  reviewLabel,
  reviewLink,
} from './proofReviews';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  base: string;
  id?: string;
  branches: { entries: ProofStep[] }[];
  graph: ReturnType<typeof proofDependencies>;
  gaps: Map<string, ProofGap>;
  findPaper: ReturnType<typeof paperIndex>;
  numbers: Map<string, number>;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
  draft?: string;
};

export function ProofConsensus({
  language,
  base,
  id,
  branches,
  graph,
  gaps,
  findPaper,
  numbers,
  source,
  draft,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const number = (key: string) => `#${numbers.get(key) ?? '?'}`;
  const [filter, setFilter] = useState<EvidenceFilter>('all');
  const data = useMemo(
    () => routeEvidence(branches, graph, gaps, findPaper, id),
    [branches, graph, gaps, findPaper, id],
  );
  const title = tx('共识与分歧', 'Evidence and disputes');
  if (!data.route)
    return (
      <section class="proof-manuscript">
        <h2>{title}</h2>
        <p role="status">
          {id
            ? tx('这条路线已撤回或不存在。', 'This approach is unavailable.')
            : tx('还没有公开的研究路线。', 'No approaches have been posted.')}
        </p>
        <a href={data.routes.length ? consensusLink(base) : base}>
          {data.routes.length ? tx('查看其他路线', 'See other approaches') : tx('回到问题', 'Back to problem')}
        </a>
      </section>
    );
  const { route, routes, rows, citations, priorities, blocked } = data;
  const filters = {
    all: tx('全部', 'All'),
    supported: tx('有评议支持', 'Has support'),
    conditions: tx('前提与缺口', 'Conditions and gaps'),
    counterexamples: tx('候选反例', 'Proposed counterexamples'),
    collaboration: tx('缺口复核', 'Gap checks'),
    pending: tx('待评议', 'Awaiting review'),
  };
  const kinds = {
    approach: tx('路线设想', 'Approach'),
    lemma: tx('候选引理', 'Proposed lemma'),
    step: tx('推导', 'Argument'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
    reference: tx('文献札记', 'Literature note'),
    gap: tx('缺口', 'Gap'),
  };
  const states: Record<string, string> = {
    current: '',
    unavailable: tx('已撤回或缺失', 'Unavailable'),
    outdated: tx('旧版', 'Earlier version'),
    disputed: tx('有异议', 'Disputed'),
    affected: tx('前提待核', 'Check premises'),
  };
  const visible = rows.filter(row => row.filters[filter]);
  const lead = priorities[0];
  const gapLink = (key: string) => `${base}@gap-${key}`;
  const gapChecks = ({ step, results }: (typeof rows)[number]['issues'][number]) => {
    const check = step.check;
    if (!check && !results.length) return null;
    return (
      <div class="evidence-checks">
        {check && (
          <>
            <strong>
              {tx('协作复核', 'Independent check')} ·{' '}
              {tx(`${check.participants.length} 人认领`, `Checking: ${check.participants.length}`)}
            </strong>
            <div class="research-prose">
              <Rich text={check.body} />
            </div>
          </>
        )}
        {results.map(result => (
          <a key={result.id} href={`${base}@${result.id}`}>
            {result.checkId === check?.id ? tx('本轮复核', 'Current check') : tx('往期复核', 'Past check')} ·{' '}
            {number(result.id)} · <bdi>{result.author.name}</bdi> ·{' '}
            {result.kind === 'counterexample'
              ? tx('针对这步推理的候选反例', 'Proposed counterexample to this inference')
              : kinds[result.kind]}{' '}
            →
          </a>
        ))}
      </div>
    );
  };
  return (
    <article class="proof-manuscript evidence-page">
      <header class="ms-cover">
        <div class="ms-line">
          <strong>
            {title}{' / '}{tx('路线', 'Approach')} {number(route.id)}
          </strong>
          <div class="ms-tools">
            {draft && <a href={draft}>{tx('继续编辑草稿', 'Resume draft')}</a>}
            <a href={bulletinLink(base, route.id)}>{tx('研究进展公报', 'Progress bulletin')} →</a>
            <a href={manuscriptLink(base, route.id)}>{tx('阅读共证手稿', 'Read manuscript')} →</a>
          </div>
        </div>
        <h2>
          <Rich text={route.title || tx('研究路线', 'Research approach')} inline />
        </h2>
        {routes.length > 1 && (
          <select
            aria-label={tx('切换研究路线', 'Select approach')}
            value={route.id}
            onChange={event => {
              location.hash = consensusLink(base, event.currentTarget.value);
            }}
          >
            {routes.map(item => (
              <option key={item.id} value={item.id}>
                {number(item.id)} · {item.title}
              </option>
            ))}
          </select>
        )}
      </header>
      <div class="evidence-overview">
        <section>
          <h3>{tx('文献能说明什么', 'What the papers establish')}</h3>
          {!citations.length && (
            <p>
              {tx(
                '这条路线尚未引用研究地图收录的论文。其他出处随原文列出。',
                'No citations match the research map. Other references appear with the arguments.',
              )}
            </p>
          )}
          {citations.map(({ paper, steps }, index) => (
            <details key={paper.id} open={index === 0}>
              <summary>
                {paper.label[language]} · {paper.year}
              </summary>
              <div class="research-prose">
                <Rich text={paper.result[language]} />
              </div>
              <div class="evidence-limit">
                <strong>{tx('适用边界', 'Limit of the result')}</strong>
                <Rich text={paper.gap[language]} />
              </div>
              <div class="ms-credit">
                <a href={`${base}@paper-${paper.id}`}>{tx('文献详情', 'Paper details')} →</a>
                {tx('引用于', 'Cited by')}
                {steps.map(step => (
                  <a
                    key={step.id}
                    href={manuscriptLink(base, rows.find(row => row.step.id === step.id)?.root, step.id)}
                  >
                    {number(step.id)}
                  </a>
                ))}
              </div>
            </details>
          ))}
        </section>
        <section>
          <h3>{tx('优先核查的缺口', 'Gap to investigate first')}</h3>
          {lead ? (
            <>
              <div class="research-prose">
                <Rich text={lead.gap.step.body} />
              </div>
              <div class="ms-credit">
                <bdi>{lead.gap.step.author.name}</bdi>
                <a href={manuscriptLink(base, lead.row.root, lead.row.step.id)}>
                  {tx('针对', 'On')} {number(lead.row.step.id)}
                </a>
                {lead.row.root !== route.id && (
                  <a href={consensusLink(base, lead.row.root)}>
                    {tx('来自路线', 'From approach')} {number(lead.row.root)}
                  </a>
                )}
              </div>
              <p class="ms-notice">
                {tx(
                  `按本路线受影响的后续推导数排序，当前涉及 ${lead.uses.length} 步。`,
                  `Ranked by downstream uses in this approach: ${lead.uses.length}.`,
                )}
              </p>
              <div class="ms-credit">
                {lead.uses.map(({ step }) => (
                  <a key={step.id} href={manuscriptLink(base, route.id, step.id)}>
                    {number(step.id)}
                  </a>
                ))}
              </div>
              {gapChecks(lead.gap)}
              <a class="evidence-action" href={gapLink(lead.gap.step.id)}>
                {lead.gap.step.check
                  ? tx('查看复核邀请', 'View check request')
                  : lead.gap.replies.length
                    ? tx('核对回应与发起复核', 'Check replies or request a check')
                    : tx('回应或发起复核', 'Reply or request a check')}{' '}
                →
              </a>
            </>
          ) : (
            <p>
              {tx(
                '当前没有待确认的缺口。仍可逐步检查前提和异议。',
                'No outstanding gaps recorded. Check the assumptions and objections below.',
              )}
            </p>
          )}
          <a class="evidence-action" href={atlasLink(base, 'bottlenecks')}>
            {tx('全题核查清单', 'Problem-wide checks')}
          </a>
        </section>
      </div>
      <section class="ms-text note-page evidence-steps">
        <h3>{tx('逐步对照', 'Argument by argument')}</h3>
        <p class="ms-notice">
          {tx(
            '包括跨路线引用的前提。文献引用与同行支持均不代表本步已获证明。',
            'Includes premises from other approaches. Neither citation nor peer support establishes a proof.',
          )}
        </p>
        <div class="ms-tools" role="group" aria-label={tx('筛选推导', 'Filter arguments')}>
          {evidenceFilters.map(key => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {filters[key]} · {rows.filter(row => row.filters[key]).length}
            </button>
          ))}
        </div>
        {!visible.length && <p role="status">{tx('没有符合条件的步骤。', 'No matching steps.')}</p>}
        {visible.map(
          ({ step, root, reviews, disputed, filters: flags, awaiting, rechecks, issues, open, premises }) => (
            <section key={step.id} class="ms-section">
              <div class="ms-credit">
                <a href={manuscriptLink(base, root, step.id)}>
                  {kinds[step.kind]} {number(step.id)}
                </a>
                <bdi>{step.author.name}</bdi>
                {root !== route.id && (
                  <a href={consensusLink(base, root)}>
                    {tx('来自路线', 'From approach')} {number(root)}
                  </a>
                )}
                {flags.supported && <strong>{tx('有评议支持', 'Has support')}</strong>}
                {disputed && <strong class="ms-warning">{tx('仍有异议', 'Disputed')}</strong>}
                {flags.counterexamples && step.kind !== 'counterexample' && (
                  <strong class="ms-warning">{tx('有人提出反例', 'Counterexample proposed')}</strong>
                )}
                {!!open.length && (
                  <span class="ms-warning">
                    {tx('待核缺口', 'Open gaps')} · {open.length}
                  </span>
                )}
                {flags.pending && <span>{filters.pending}</span>}
              </div>
              <div class="research-prose">
                <Rich text={step.body} />
              </div>
              {source(step)}
              {step.kind === 'counterexample' && step.parentId && (
                <a href={`${base}@${step.parentId}`}>
                  {tx('查看反例针对的原帖', 'Read the challenged post')} {number(step.parentId)}
                </a>
              )}
              {!!premises.length && (
                <div class="ms-credit">
                  {tx('直接前提', 'Direct premises')}
                  {premises.map(item => (
                    <span key={item.id}>
                      {item.root && item.state !== 'unavailable' ? (
                        <a href={manuscriptLink(base, item.root, item.id)}>{number(item.id)}</a>
                      ) : (
                        number(item.id)
                      )}{' '}
                      <span class="ms-warning">
                        {item.state === 'current' && blocked.has(item.id) ? states.affected : states[item.state]}
                      </span>
                    </span>
                  ))}
                </div>
              )}
              {step.check && (
                <a href={atlasLink(base, 'bottlenecks', step.id)}>{tx('参与独立复核', 'Join independent check')} →</a>
              )}
              {(!!reviews.length || !!issues.length || !!rechecks.length || !!awaiting.length) && (
                <details open={filter === 'counterexamples' || filter === 'supported' || filter === 'collaboration'}>
                  <summary>
                    {tx('查看评议与缺口', 'Reviews and gaps')} ·{' '}
                    {reviews.length + issues.length + rechecks.length + awaiting.length}
                  </summary>
                  {reviews.map(review => {
                    const last = review.exchange?.at(-1);
                    return (
                      <div class="ms-note" key={review.author.id}>
                        <a href={reviewLink(base, 'all', step.id, review.author.id)}>
                          {reviewLabel(review, language)} · <bdi>{review.author.name}</bdi> →
                        </a>
                        <div class="research-prose">
                          <Rich text={review.body} />
                        </div>
                        {source(review)}
                        {last && (
                          <>
                            <strong>
                              {last.outcome === 'response'
                                ? tx('作者回应', 'Author response')
                                : openObjection(review)
                                  ? tx('保留异议', 'Objection stands')
                                  : tx('评议人已释疑', 'Resolved by reviewer')}
                            </strong>
                            <div class="research-prose">
                              <Rich text={last.body} />
                            </div>
                            {source(last)}
                          </>
                        )}
                      </div>
                    );
                  })}
                  {awaiting.map(review => (
                    <div key={review.author.id} class="ms-note">
                      <a href={reviewLink(base, 'all', step.id, review.author.id)}>
                        {tx('旧版异议待复核', 'Earlier objection awaiting recheck')} →
                      </a>
                      <Rich text={review.body} />
                    </div>
                  ))}
                  {rechecks.map(check => (
                    <div key={check.id} class="ms-note">
                      <a href={comparisonLink(base, root, step.id, check.annotationId)}>
                        {tx('批注者仍有异议', 'Annotator still objects')} →
                      </a>
                      <Rich text={check.body} />
                    </div>
                  ))}
                  {issues.map(gap => (
                    <div class="ms-note" key={gap.step.id}>
                      <a href={gapLink(gap.step.id)}>
                        {gap.step.gapResolution
                          ? tx('提出者已确认回应', 'Reply confirmed by questioner')
                          : gap.replies.length
                            ? tx('已有回应，待确认', 'Reply awaiting confirmation')
                            : tx('缺口待回应', 'Unanswered gap')}{' '}
                        · {number(gap.step.id)} →
                      </a>
                      <div class="research-prose">
                        <Rich text={gap.step.body} />
                      </div>
                      {gapChecks(gap)}
                      {gap.step.gapResolution && (
                        <>
                          <strong>{tx('确认理由', 'Reason for confirmation')}</strong>
                          <Rich text={gap.step.gapResolution.body} />
                        </>
                      )}
                    </div>
                  ))}
                </details>
              )}
              {step.kind !== 'reference' && (
                <div class="ms-credit">
                  <a href={reviewLink(base, 'all', step.id)}>{tx('参与评议', 'Review this step')} →</a>
                </div>
              )}
            </section>
          ),
        )}
      </section>
    </article>
  );
}

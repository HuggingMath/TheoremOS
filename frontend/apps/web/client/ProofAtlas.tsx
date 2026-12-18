import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { atlasPath, atlasSize, proofAtlas } from './atlasModel';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { atlasLink, reviewLink, type AtlasFocus } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  base: string;
  focus: AtlasFocus;
  id?: string;
  steps: ProofStep[];
  branches: { entries: ProofStep[] }[];
  graph: ReturnType<typeof proofDependencies>;
  gaps: Map<string, ProofGap>;
  numbers: Map<string, number>;
  draft?: string;
};

export function ProofAtlas({ language, base, focus, id, steps, branches, graph, gaps, numbers, draft }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const atlas = useMemo(() => proofAtlas(steps, branches, gaps), [steps, branches, gaps]);
  const { targets, lanes, edges, nodes } = atlas;
  const choices = targets[focus];
  const selected = id ? nodes.get(id) : ((focus === 'all' ? targets.disputed[0] : undefined) ?? choices[0]);
  const step = selected?.step;
  const position = selected ? choices.indexOf(selected) : -1;
  const gap = step && gaps.get(step.id);
  const downstream = step ? graph.downstream([step.id]) : [];
  const filters = {
    all: tx('全部节点', 'All nodes'),
    bridges: tx('跨路线引用', 'Shared premises'),
    disputed: tx('有异议', 'Challenged'),
    gaps: tx('未确认缺口', 'Open gaps'),
  };
  const states = {
    gap: tx('待回应缺口', 'Open gap'),
    answered: tx('回应待确认', 'Awaiting review'),
    confirmed: tx('提出者已确认', 'Reply confirmed'),
    historical: tx('引用旧版', 'Past version'),
    disputed: tx('有异议', 'Challenged'),
    supported: tx('仅有支持', 'Support only'),
    pending: tx('待评议', 'Unreviewed'),
  };
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const area = canvas.current;
    if (!area || !selected) return;
    area.scrollTo({
      left: selected.left - (area.clientWidth - atlasSize.width) / 2,
      top: selected.top - (area.clientHeight - atlasSize.height) / 2,
    });
  }, [selected?.left, selected?.top, focus]);
  const related = (ids: string[], title: string) =>
    ids.length > 0 && (
      <div class="atlas-links">
        <strong>{title}</strong>
        {ids.map(key => {
          const item = graph.byId.get(key);
          if (!item?.body) {
            return (
              <span key={key}>
                #{numbers.get(key)} · {tx('已撤回', 'Withdrawn')}
              </span>
            );
          }
          return (
            <a key={key} href={nodes.has(key) ? atlasLink(base, 'all', key) : `${base}@${key}`}>
              #{numbers.get(key)} {item.supersededBy && tx('旧版', 'Past version')}
            </a>
          );
        })}
      </div>
    );
  return (
    <>
      <header class="review-banner atlas-banner">
        <div>
          <h2>{tx('全题证明图谱', 'Proof atlas')}</h2>
          <p>
            {tx(
              `${lanes.length} 条路线 · 箭头从作者标注的前提指向推导。`,
              `${lanes.length} approaches · Arrows point from declared premises to arguments.`,
            )}
          </p>
          <a class="atlas-priority-link" href={atlasLink(base, 'bottlenecks')}>
            {tx('查看关键瓶颈', 'Find bottlenecks')} <Icon name="arrow-right" />
          </a>
          <a class="atlas-priority-link" href={`${base}@timeline`}>
            {tx('研究进展时间线', 'Research timeline')} <Icon name="arrow-right" />
          </a>
        </div>
        <nav aria-label={tx('定位关键节点', 'Find key nodes')}>
          {(['all', 'bridges', 'disputed', 'gaps'] as const).map(key => (
            <a key={key} href={atlasLink(base, key)} aria-current={focus === key ? 'page' : undefined}>
              <strong>{targets[key].length}</strong>
              {filters[key]}
            </a>
          ))}
        </nav>
      </header>
      {draft && <a href={draft}>{tx('继续编辑之前的草稿', 'Resume your earlier draft')}</a>}
      {!nodes.size ? (
        <p class="review-empty" role="status">
          {tx('暂无可展示的推导或缺口。', 'No arguments or gaps to display yet.')}{' '}
          <a href={`${base}@discussion`}>{tx('发起路线', 'Start an approach')}</a>
        </p>
      ) : (
        <div class="atlas-layout">
          <div>
            <div class="atlas-toolbar">
              <strong>{filters[focus]}</strong>
              {choices.length > 1 && position >= 0 && (
                <nav aria-label={tx('依次查看', 'Step through matches')}>
                  {[-1, 1].map(offset => {
                    const next = choices[(position + offset + choices.length) % choices.length]!;
                    return (
                      <a
                        key={offset}
                        href={atlasLink(base, focus, next.step.id)}
                        aria-label={offset < 0 ? tx('上一节点', 'Previous node') : tx('下一节点', 'Next node')}
                      >
                        {offset < 0 ? '←' : '→'}
                      </a>
                    );
                  })}
                  <span>{`${position + 1} / ${choices.length}`}</span>
                </nav>
              )}
            </div>
            <div class="atlas-viewport" ref={canvas} tabIndex={0} role="region" aria-label={tx('路线图', 'Approaches')}>
              <div class="atlas-sheet" style={{ height: atlas.height, width: atlas.width }}>
                <svg width={atlas.width} height={atlas.height} aria-hidden="true">
                  <defs>
                    <marker id="atlas-head" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                      <path d="M0 0 L6 3 L0 6Z" fill="context-stroke" />
                    </marker>
                  </defs>
                  {edges.map(({ from, to }) => (
                    <path
                      key={`${from.step.id}-${to.step.id}`}
                      class={from === selected || to === selected ? 'atlas-active' : ''}
                      d={atlasPath(from, to)}
                      marker-end="url(#atlas-head)"
                    />
                  ))}
                </svg>
                {lanes.map(lane => (
                  <section key={lane.id}>
                    <h3 style={{ top: lane.top }}>
                      <span>
                        {tx('路线', 'Route')} #{numbers.get(lane.id)}
                      </span>{' '}
                      {lane.title || tx('原帖已撤回', 'Original withdrawn')}
                    </h3>
                    {lane.nodes.map(node => (
                      <a
                        key={node.step.id}
                        class="atlas-node"
                        style={{ left: node.left, top: node.top, width: atlasSize.width, height: atlasSize.height }}
                        data-kind={node.status}
                        data-match={focus === 'all' || choices.includes(node) ? 'yes' : 'no'}
                        aria-current={selected === node ? 'step' : undefined}
                        href={atlasLink(base, choices.includes(node) ? focus : 'all', node.step.id)}
                        title={node.step.title || node.step.body.slice(0, 140)}
                      >
                        <b>#{numbers.get(node.step.id)}</b>
                        {node.bridge && <Icon name="git-branch" />}
                        <span>{states[node.status]}</span>
                      </a>
                    ))}
                  </section>
                ))}
              </div>
            </div>
            <p class="atlas-key">
              <Icon name="git-branch" /> {tx('跨路线共用的前提', 'Premise used across approaches')} ·{' '}
              {tx('评议状态不代表 Lean 核验。', 'Reviews are separate from Lean verification.')}
            </p>
          </div>
          <article class="atlas-detail" aria-label={tx('节点详情', 'Node details')}>
            {selected && step ? (
              <>
                <div class="atlas-credit" aria-live="polite">
                  <strong>
                    #{numbers.get(step.id)} · {states[selected.status]}
                  </strong>
                  <bdi>{step.author.name}</bdi>
                </div>
                <h3>{step.title || (gap ? tx('论证缺口', 'Proof gap') : tx('推导原文', 'Argument'))}</h3>
                <div class="research-prose" key={step.id}>
                  <Rich text={step.body} />
                </div>
                {graph.affected.has(step.id) && <p>{tx('引用的前提需要复核。', 'Recheck the cited premises.')}</p>}
                {gap && step.parentId && related([step.parentId], tx('针对原帖', 'Regarding'))}
                {related(step.dependsOn ?? [], tx('引用前提', 'Premises'))}
                {related(selected.uses, tx('直接引用本步', 'Direct uses'))}
                {related(
                  downstream.filter(item => item.depth > 1).map(item => item.step.id),
                  tx('间接依赖', 'Indirect uses'),
                )}
                {gap && (
                  <p>
                    {gap.step.gapResolution
                      ? tx(
                          `提出者确认了回应 #${numbers.get(gap.step.gapResolution.replyId)}，仅针对这条疑问。`,
                          `The person who raised this gap confirmed reply #${numbers.get(gap.step.gapResolution.replyId)} for this question only.`,
                        )
                      : tx(
                          `${gap.replies.length} 条直接回应，缺口仍待核查。`,
                          `Direct replies: ${gap.replies.length}. The gap is still open.`,
                        )}
                  </p>
                )}
                <a class="atlas-open" href={gap ? `${base}@gap-${step.id}` : reviewLink(base, 'all', step.id)}>
                  {gap ? tx('进入缺口讨论', 'Discuss gap') : tx('查看原文与评议', 'Read argument and reviews')}
                  <Icon name="arrow-right" />
                </a>
              </>
            ) : (
              <p role="status">
                {id ? tx('该节点已撤回或不在图中。', 'Node unavailable.') : tx('暂无匹配节点。', 'No matching nodes.')}{' '}
                <a href={atlasLink(base, 'all')}>{tx('查看全部', 'View all')}</a>
              </p>
            )}
          </article>
        </div>
      )}
    </>
  );
}

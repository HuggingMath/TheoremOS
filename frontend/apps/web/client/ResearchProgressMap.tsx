import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  atlasFilters,
  atlasFocus,
  atlasMatches,
  atlasTrail,
  type AtlasFilter,
  type AtlasNode,
  type ProgressAtlas,
} from './progressAtlas';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  atlas: ProgressAtlas;
  language: 'zh' | 'en';
  selected: number;
  labels: Record<AtlasNode['status'], string>;
  disabled: boolean;
  diagram: (
    number: number,
    trail: Set<number>,
    inspect: (number: number) => void,
    matches: Set<number>,
  ) => ComponentChildren;
  select: (number: number) => void;
  proof: (number: number) => void;
  derive: (number: number) => void;
  partners: (focus: AtlasNode) => ComponentChildren;
};
export function ResearchProgressMap({
  atlas,
  language,
  selected,
  labels,
  disabled,
  diagram,
  select,
  proof,
  derive,
  partners,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [filter, setFilter] = useState<AtlasFilter>('all');
  const { nodes, people } = atlas;
  const matches = nodes.filter(node => atlasMatches(node, filter));
  const focus = atlasFocus(matches, selected);
  const reviewed = nodes.filter(node => node.status === 'confirmed').length;
  const filters = {
    all: tx('全部', 'All'),
    mine: tx('我的待办', 'My work'),
    gaps: tx('待补缺口', 'Gaps'),
    blocked: tx('前提受阻', 'Blocked'),
    review: tx('待复核', 'Review'),
  };
  const actions = {
    answer: tx('回应质疑', 'Reply to challenge'),
    resolve: tx('确认释疑', 'Check reply'),
    adopt: tx('核对改稿', 'Check revision'),
    correct: tx('修订段落', 'Revise passage'),
    assign: tx('指派修订', 'Assign revision'),
    invite: tx('邀请外审', 'Invite reviewer'),
    discussion: tx('查看批注', 'View notes'),
    claim: tx('认领引理', 'Claim lemma'),
    write: tx('撰写证明', 'Write proof'),
    review: tx('独立复核', 'Review proof'),
  };
  const inspect = (number: number, mode: AtlasFilter = filter) => {
    setFilter(atlasMatches(nodes[number - 1]!, mode) ? mode : 'all');
    select(number);
    requestAnimationFrame(() =>
      document.getElementById('team-node-' + number)?.scrollIntoView({ block: 'nearest', inline: 'center' }),
    );
  };
  const jump = (number: number) => {
    const entry = nodes[number - 1]!;
    return (
      <button type="button" class="community-link" key={number} disabled={disabled} onClick={() => inspect(number)}>
        L{number} · {entry.lemma.title}
      </button>
    );
  };
  const open = (routes: boolean) => {
    if (!focus) return;
    (routes ? derive : proof)(focus.lemma.number);
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(routes ? '.team-view .team-routes' : '.team-focus');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    });
  };
  const direct = focus?.mine && !['review', 'write', 'claim', 'discussion'].includes(focus.mine);
  const useRoutes = focus?.mine ? !!direct : !!focus?.disputes.length || !!focus?.issues.length;
  const goal = focus?.mine
    ? actions[focus.mine]
    : useRoutes
      ? tx('查看分歧', 'See concerns')
      : tx('查看证明', 'View proof');
  return (
    <section class="progress-atlas" aria-label={tx('全局进展', 'Research overview')}>
      <div class="atlas-panel">
        <div class="atlas-summary">
          <div>
            <strong>
              {reviewed} <span>/ {nodes.length}</span>
            </strong>{' '}
            {tx('条引理已复核', 'lemmas reviewed')}
          </div>
          <span>
            {tx(people.size + ' 位参与者', people.size + ' participants')} ·{' '}
            {tx(
              nodes.filter(node => node.disputed).length + ' 处有分歧',
              nodes.filter(node => node.disputed).length + ' disputed lemmas',
            )}
          </span>
        </div>
        <div class="atlas-scale" aria-hidden="true">
          {nodes.map(node => (
            <span key={node.lemma.number} data-state={node.status} />
          ))}
        </div>
        <div class="atlas-filters" role="group" aria-label={tx('筛选引理', 'Filter lemmas')}>
          {atlasFilters.map(value => {
            const options = nodes.filter(node => atlasMatches(node, value));
            return (
              <button
                type="button"
                key={value}
                aria-pressed={value === filter}
                disabled={disabled || !options.length}
                onClick={() => {
                  const next = atlasFocus(options, selected);
                  if (next) inspect(next.lemma.number, value);
                }}
              >
                {filters[value]} <span>{options.length}</span>
              </button>
            );
          })}
        </div>
        {focus ? (
          diagram(
            focus.lemma.number,
            atlasTrail(nodes, focus),
            inspect,
            new Set(matches.map(node => node.lemma.number)),
          )
        ) : (
          <p>
            {tx(
              '当前筛选已没有待办，切回全部可查看其他引理。',
              'No matching items remain. Choose All to see other lemmas.',
            )}
          </p>
        )}
        <div class="atlas-guide">
          <span>{tx('前提 → 结论', 'Premise → conclusion')}</span>
          <span>{tx('金线标出所选引理的上下游', 'Gold traces the selected dependency chain')}</span>
        </div>
      </div>
      {focus && (
        <article class="atlas-detail" aria-live="polite">
          <div class="atlas-heading">
            <strong>
              L{focus.lemma.number} · {focus.lemma.title}
            </strong>
            <span>
              {labels[focus.status]}
              {focus.lemma.versions.length ? ' · v' + focus.lemma.versions.length : ''}
            </span>
          </div>
          <div class="atlas-statement">
            <Rich text={focus.lemma.statement} />
          </div>
          <div class="atlas-people">
            <span>
              {tx('负责', 'Lead')} · <bdi>{focus.assigned?.name ?? tx('待认领', 'Unassigned')}</bdi>
            </span>
            {!!focus.authors.length && (
              <span>
                {tx('证明', 'Proof')} · <bdi>{focus.authors.map(person => person.name).join(' / ')}</bdi>
              </span>
            )}
            <details>
              <summary>
                {tx('参与者', 'Contributors')} {focus.participants.size}
              </summary>
              <bdi>{[...focus.participants.values()].join(' · ')}</bdi>
            </details>
          </div>
          {!!focus.waiting.length && (
            <div class="atlas-deps">
              <span>{tx('先解决', 'Resolve first')}</span>
              {focus.waiting.map(jump)}
            </div>
          )}
          {focus.disputes[0]?.response ? (
            <div class="atlas-issue">
              <strong>
                {tx('外审缺口', 'External concern')} · <bdi>{focus.disputes[0].reviewer.name}</bdi>
              </strong>
              <Rich text={focus.disputes[0].response.body} />
            </div>
          ) : focus.issues[0] ? (
            <div class="atlas-issue">
              <strong>
                R{focus.issues[0].route.number} · {tx('路线质疑', 'Challenge')} ·{' '}
                <bdi>{focus.issues[0].issue.author.name}</bdi>
              </strong>
              <Rich text={focus.issues[0].issue.body} />
            </div>
          ) : focus.handoff.noReader ? (
            <p class="team-muted">{tx('组内暂无独立复核人。', 'No independent reader in the group.')}</p>
          ) : null}
          <div class="atlas-facts">
            {tx('影响下游 ', 'Downstream ')}
            {focus.impact.length} · {tx('未结问题 ', 'Open issues ')}
            {focus.unresolved} · {tx('待外审回复 ', 'Awaiting reports ')}
            {focus.handoff.pending}
          </div>
          <div class="atlas-actions">
            <button type="button" class="button primary" disabled={disabled} onClick={() => open(useRoutes)}>
              {goal}
              <Icon name="arrow-right" />
            </button>
            <button type="button" class="community-link" disabled={disabled} onClick={() => open(!useRoutes)}>
              {useRoutes ? tx('查看证明', 'View proof') : tx('联合推导', 'Joint derivations')}
            </button>
          </div>
          {focus.active && partners(focus)}
          {!!focus.impact.length && (
            <details class="atlas-affected">
              <summary>
                {tx('受影响的下游引理', 'Affected lemmas')} · {focus.impact.length}
              </summary>
              <div class="atlas-deps">{focus.impact.map(item => jump(item.lemma.number))}</div>
            </details>
          )}
        </article>
      )}
    </section>
  );
}

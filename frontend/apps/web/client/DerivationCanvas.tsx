import type { ComponentChildren } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { LemmaRoute, TeamLemma } from '../communityTypes';
import { derivationPlan, pairNotes, type Passage, type RoutePair } from './derivationPlan';
import { RichProse } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  lemma: TeamLemma;
  lemmas: TeamLemma[];
  language: 'zh' | 'en';
  locked: boolean;
  state: (route: LemmaRoute) => string;
  select: (number: number) => void;
  inspect: (number: number) => void;
  propose: () => void;
  compare: (pair: RoutePair) => void;
  assemble: (passage: Passage) => void;
  viewer: string;
  ask: (route: number, step: number, comparison?: number) => void;
  discussion: (route: LemmaRoute, step: number) => ComponentChildren;
};
const colors = { shared: '#7edccc', divergence: '#ffad83', missing: '#ffda8c', bridge: '#b5baff' };
const spacing = 86;

export function DerivationCanvas({
  lemma,
  lemmas,
  language,
  locked,
  state,
  select,
  inspect,
  propose,
  compare,
  assemble,
  viewer,
  ask,
  discussion,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { lanes, byId, notes, blocks } = useMemo(() => derivationPlan(lemma), [lemma]);
  const recent = notes.at(-1);
  const [pair, setPair] = useState(() => ({
    left: recent?.left ?? lanes[0]?.route.number ?? 0,
    right: recent?.right ?? lanes[1]?.route.number ?? 0,
    first: recent?.leftStep ?? 1,
    second: recent?.rightStep ?? 1,
  }));
  const [side, setSide] = useState<'left' | 'right'>('left');
  const [marked, setMarked] = useState<number>();
  const chart = useRef<HTMLDivElement>(null);
  const left = byId.get(pair.left) ?? lanes[0];
  const right = byId.get(pair.right) ?? lanes.find(item => item !== left);
  const links = left && right ? pairNotes(notes, left.route.number, right.route.number) : [];
  const matching = links.filter(item => item.first === pair.first && item.second === pair.second);
  const current =
    (marked === undefined ? undefined : matching.find(item => item.note === notes[marked])) ?? matching.at(-1);
  const selected = side === 'right' && right ? right : left;
  const step = side === 'right' && right ? pair.second : pair.first;
  const route = selected?.route.number;
  const position = blocks.findIndex(block => block.route === route && block.step === step);
  const blocked =
    position < 0 &&
    (blocks.length >= 32 ||
      (!blocks.some(block => block.route === route) && new Set(blocks.map(block => block.route)).size >= 8));
  const labels = {
    shared: tx('共同假设', 'Shared assumption'),
    divergence: tx('关键分歧', 'Divergence'),
    missing: tx('缺失条件', 'Missing condition'),
    bridge: tx('互补步骤', 'Bridge'),
  };
  const rows = Math.max(left?.steps.length ?? 0, right?.steps.length ?? 0);
  const reveal = (first: number, second: number) => {
    const panel = chart.current;
    if (!panel || !rows) return;
    panel.scrollTop = ((Math.min(first, second) - 1) * panel.scrollHeight) / rows;
  };
  const header = (where: 'left' | 'right', lane: (typeof lanes)[number] | undefined) => {
    if (!lane) return null;
    const { route: source, unresolved } = lane;
    const other = where === 'left' ? right : left;
    return (
      <div class="canvas-lane">
        {lanes.length > 2 ? (
          <select
            aria-label={where === 'left' ? tx('左侧推导路线', 'Left route') : tx('右侧推导路线', 'Right route')}
            disabled={locked}
            value={source.number}
            onChange={event => {
              const next = Number(event.currentTarget.value);
              setPair({ ...pair, [where]: next, first: 1, second: 1 });
              setMarked(undefined);
              setSide(where);
              reveal(1, 1);
            }}
          >
            {lanes.map(item => (
              <option key={item.route.number} value={item.route.number} disabled={item === other}>
                R{item.route.number} · {item.route.title}
              </option>
            ))}
          </select>
        ) : (
          <strong title={source.title}>
            R{source.number} · {source.title}
          </strong>
        )}
        <div>
          <bdi>{source.author.name}</bdi>
          <button
            type="button"
            class="canvas-status"
            disabled={locked}
            data-pending={!!unresolved || undefined}
            onClick={() => inspect(source.number)}
          >
            {state(source)}
            {unresolved ? ' · ' + unresolved : ''}
            <Icon name="arrow-up-right" />
          </button>
        </div>
      </div>
    );
  };
  const column = (where: 'left' | 'right', lane: (typeof lanes)[number] | undefined) => {
    if (!lane) return null;
    const key = where === 'left' ? 'first' : 'second';
    const source = lane.route.number;
    return (
      <div class="canvas-column" data-side={where}>
        {lane.steps.map((text, index) => {
          const paragraph = index + 1;
          const inDraft = blocks.some(block => block.route === source && block.step === paragraph);
          const active = pair[key] === paragraph;
          const pending = lane.route.challenges.filter(issue => issue.step === paragraph && !issue.resolvedAt).length;
          return (
            <button
              type="button"
              key={paragraph}
              disabled={locked}
              aria-label={
                'R' +
                source +
                ' §' +
                paragraph +
                (inDraft ? tx(' · 已入稿', ' · In draft') : '') +
                (pending ? tx(' · ' + pending + ' 条待释疑', ' · ' + pending + ' open questions') : '')
              }
              aria-pressed={active}
              data-current={(active && where === side) || undefined}
              onClick={() => {
                setSide(where);
                setPair({ ...pair, [key]: paragraph });
              }}
            >
              <span>
                <span class="passage-index">
                  §{paragraph}
                  {pending > 0 && (
                    <span class="passage-pending" aria-hidden="true">
                      <Icon name="message-square" />
                      {pending}
                    </span>
                  )}
                </span>
                {inDraft && (
                  <small>
                    <Icon name="check" />
                    {tx('已入稿', 'In draft')}
                  </small>
                )}
              </span>
              <div class="canvas-snippet">
                <RichProse text={text} />
              </div>
            </button>
          );
        })}
      </div>
    );
  };
  return (
    <section class="der-canvas" aria-label={tx('联合推导画布', 'Derivation canvas')}>
      <div class="canvas-board">
        <div class="canvas-bar">
          <strong>
            <Icon name="git-branch" />
            {tx('联合推导画布', 'Derivation canvas')}
          </strong>
          {lemma.versions.length < 20 && (lemma.routes?.length ?? 0) < 40 && (
            <button type="button" disabled={locked} class="canvas-add" onClick={propose}>
              <Icon name="plus" />
              {tx('提出路线', 'Propose route')}
            </button>
          )}
        </div>
        {!!lemma.dependsOn.length && (
          <div class="canvas-premises">
            <span>{tx('依赖引理', 'Premises')}</span>
            {lemma.dependsOn.map(number => (
              <button key={number} type="button" disabled={locked} onClick={() => select(number)}>
                L{number} · {lemmas[number - 1]?.title}
                <Icon name="arrow-up-right" />
              </button>
            ))}
          </div>
        )}
        {left ? (
          <>
            <div class="canvas-heads">
              {header('left', left)}
              {header('right', right)}
            </div>
            <div class="canvas-scroll" ref={chart}>
              <div class="canvas-graph">
                {right && (
                  <svg viewBox={'0 0 100 ' + rows * spacing} preserveAspectRatio="none" aria-hidden="true">
                    {links.map((item, index) => {
                      const start = (item.first - 0.5) * spacing,
                        end = (item.second - 0.5) * spacing;
                      const bend = { shared: -14, divergence: 0, missing: 14, bridge: 0 }[item.note.relation];
                      return (
                        <path
                          key={index}
                          d={'M0 ' + start + ' C38 ' + (start + bend) + ' 62 ' + (end + bend) + ' 100 ' + end}
                          fill="none"
                          stroke={colors[item.note.relation]}
                          stroke-width={item === current ? 3.4 : 2}
                          stroke-dasharray={item.note.relation === 'missing' ? '5 4' : undefined}
                          vector-effect="non-scaling-stroke"
                          opacity={item === current ? 1 : 0.75}
                        />
                      );
                    })}
                    {!matching.length && (
                      <path
                        d={'M0 ' + (pair.first - 0.5) * spacing + ' L100 ' + (pair.second - 0.5) * spacing}
                        stroke="#bdd2dc"
                        stroke-dasharray="2 5"
                        fill="none"
                        vector-effect="non-scaling-stroke"
                      />
                    )}
                  </svg>
                )}
                {column('left', left)}
                {column('right', right)}
              </div>
            </div>
            {!!links.length && (
              <div class="canvas-notes" role="group" aria-label={tx('已标注关系', 'Recorded connections')}>
                {links.map((link, index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={locked}
                    aria-pressed={link === current}
                    style={{ '--edge': colors[link.note.relation] }}
                    onClick={() => {
                      setMarked(notes.indexOf(link.note));
                      setPair({ ...pair, first: link.first, second: link.second });
                      setSide('left');
                      reveal(link.first, link.second);
                    }}
                  >
                    {labels[link.note.relation]}{' '}
                    <span>
                      §{link.first} ↔ §{link.second}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <p class="canvas-empty">
            {tx(
              '本版尚无推导路线。提出第一条路线，组员就可以逐段对照。',
              'Propose the first route for this version to start comparing passages.',
            )}
          </p>
        )}
      </div>
      {selected && route && (
        <div class="canvas-detail">
          {current && (
            <div class="canvas-note">
              <strong>
                {labels[current.note.relation]} · <bdi>{current.note.author.name}</bdi>
              </strong>
              <RichProse text={current.note.body} />
            </div>
          )}
          <div class="canvas-source" aria-live="polite">
            <span>
              R{route} · §{step} · <bdi>{selected.route.author.name}</bdi>
            </span>
            <button type="button" disabled={locked} class="community-link" onClick={() => inspect(route)}>
              {selected.unresolved ? tx('查看质疑', 'Open questions') : tx('完整路线', 'Read route')}
              <Icon name="arrow-right" />
            </button>
          </div>
          <RichProse text={selected.steps[step - 1] ?? ''} />
          <div class="passage-discussion">{discussion(selected.route, step)}</div>
          <div class="canvas-actions">
            {lemma.versions.length < 20 && (
              <button
                type="button"
                class="button primary"
                disabled={locked || blocked}
                onClick={() => assemble({ route, step })}
              >
                {position >= 0
                  ? tx('查看合稿第 ' + (position + 1) + ' 段', 'View draft §' + (position + 1))
                  : blocked
                    ? tx('合稿已达上限', 'Draft limit reached')
                    : tx('选入合稿', 'Add to draft')}
                <Icon name="arrow-right" />
              </button>
            )}
            {selected.route.author.id !== viewer && selected.route.challenges.length < 20 && (
              <button
                type="button"
                class="community-link passage-ask"
                disabled={locked}
                onClick={() => ask(route, step, current ? lemma.comparisons!.indexOf(current.note) + 1 : undefined)}
              >
                <Icon name="message-square" />
                {tx('质疑此段', 'Question passage')}
              </button>
            )}
            {left && right && (lemma.comparisons?.length ?? 0) < 120 && (
              <button
                type="button"
                class="community-link canvas-compare"
                disabled={locked}
                onClick={() =>
                  compare({
                    left: left.route.number,
                    right: right.route.number,
                    leftStep: pair.first,
                    rightStep: pair.second,
                    relation: current?.note.relation ?? 'shared',
                  })
                }
              >
                {tx('标注这两段', 'Annotate pair')} · §{pair.first} ↔ §{pair.second}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

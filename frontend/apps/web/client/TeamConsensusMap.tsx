import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { proofAuthors } from '../communityTypes';
import { consensusFocus, consensusStates, type ConsensusNode } from './teamConsensus';
import type { GapMap } from './teamGaps';
import { comparisonHash } from './questionTrail';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  nodes: ConsensusNode[];
  external: (node: ConsensusNode) => ComponentChildren;
  gaps: GapMap;
  labels: Record<ConsensusNode['status'], string>;
  states: Record<ConsensusNode['state'], string>;
  route: string;
  language: 'zh' | 'en';
  disabled: boolean;
  diagram: (focus: number, trail: Set<number>, inspect: (number: number) => void) => ComponentChildren;
};

export function TeamConsensusMap({ nodes, gaps, labels, states, route, language, disabled, diagram, external }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [selected, setSelected] = useState(() => Number(/@consensus-([0-9]+)$/u.exec(location.hash)?.[1] ?? 0));
  const focus = consensusFocus(nodes, selected)!;
  const { lemma, issues, impact } = focus;
  const current = lemma.number;
  const proof = lemma.versions.at(-1);
  const review = proof?.reviews.at(-1);
  const surface = useRef<HTMLDivElement>(null);
  const trace = new Set([current, ...impact.map(entry => entry.lemma.number)]);
  const inspect = (number: number) => {
    setSelected(number);
    const plot = surface.current?.querySelector('.team-scroll');
    if (plot && plot.getBoundingClientRect().bottom < 80) {
      surface.current?.scrollIntoView({ block: 'start' });
    }
  };
  useEffect(() => {
    const destination = route + '@consensus-' + current;
    if (location.hash.split('@')[0] === route && location.hash !== destination)
      history.replaceState(history.state, '', destination);
  }, [route, current]);
  useEffect(() => {
    const scroller = surface.current?.querySelector<HTMLElement>('.team-scroll');
    const node = scroller?.querySelector<HTMLElement>('.team-node[aria-pressed="true"]');
    if (!scroller || !node) return;
    const center = () => {
      scroller.scrollLeft = node.offsetLeft - (scroller.clientWidth - node.offsetWidth) / 2;
      scroller.scrollTop = node.offsetTop - (scroller.clientHeight - node.offsetHeight) / 2;
    };
    const observer = new ResizeObserver(center);
    observer.observe(scroller);
    center();
    return () => observer.disconnect();
  }, [current, nodes.length]);
  const waiting = gaps.nodes[current - 1]!.waiting;
  return (
    <div class="consensus-map" ref={surface}>
      <div class="consensus-plot">
        <div class="consensus-key" role="group" aria-label={tx('按状态定位引理', 'Find lemmas by status')}>
          {consensusStates.map(state => {
            const options = nodes.filter(node => node.state === state);
            const index = options.indexOf(focus);
            return (
              <button
                key={state}
                type="button"
                data-consensus={state}
                disabled={disabled || !options.length}
                aria-pressed={index >= 0}
                title={tx('定位下一条：', 'Jump to next: ') + states[state]}
                onClick={() => inspect(options[(index + 1) % options.length]!.lemma.number)}
              >
                <i />
                {states[state]} <b>{options.length}</b>
              </button>
            );
          })}
        </div>
        {diagram(current, trace, inspect)}
        <div class="consensus-caption">
          <span>
            L{current} · {tx('下游引理', 'Downstream')} {impact.length}
          </span>
          <span>{tx('前提 → 结论', 'Premise → conclusion')}</span>
        </div>
      </div>
      <div class="consensus-reading">
        <section class="consensus-evidence" aria-live="polite">
          <div class="consensus-title">
            <h4>
              L{current} · {lemma.title}
            </h4>
            <a href={route + '@lemma-' + current}>
              {tx('查看引理', 'Open lemma')} <Icon name="arrow-up-right" />
            </a>
          </div>
          <div class="consensus-meta">
            {proof && (
              <span>
                v{lemma.versions.length} ·{' '}
                <bdi>
                  {proofAuthors(lemma, proof)
                    .map(person => person.name)
                    .join(' · ')}
                </bdi>
              </span>
            )}
            <span>
              {labels[focus.status]}
              {review && !review.superseded && (
                <>
                  {' '}
                  · <bdi>{review.author.name}</bdi>
                </>
              )}
            </span>
            {waiting.map(number => (
              <button key={number} type="button" disabled={disabled} onClick={() => inspect(number)}>
                {tx('受阻于', 'Blocked by')} L{number}
              </button>
            ))}
          </div>
          {review && !review.superseded && (
            <div class="consensus-verdict">
              <Rich text={review.body} />
            </div>
          )}
          {focus.state === 'reviewed' && !review?.body && (
            <p>
              {tx(
                '当前版本已通过组内复核，没有未解决的证明批注。',
                'The current proof has a group review and no open proof comments.',
              )}
            </p>
          )}
          {!proof && (
            <div class="consensus-statement">
              <Rich text={lemma.statement} />
            </div>
          )}
          {issues.map(({ thread, turn, reply }) => {
            const target = thread.target === 'lemma' ? '@annotation-' : '@thread-';
            const version = lemma.versions.length;
            const answer =
              reply && reply.kind !== 'answer'
                ? [...thread.replies].reverse().find(entry => entry.kind === 'answer' && entry.version === version)
                : undefined;
            const destination =
              thread.target === 'proof' && focus.status !== 'confirmed' ? '@lemma-' + current : target + thread.number;
            const status =
              turn === 'answer'
                ? tx('待作者回应', 'Awaiting response')
                : turn === 'independent'
                  ? tx('独立复核中', 'Independent review')
                  : tx('待提问者确认', 'Awaiting confirmation');
            const result =
              reply?.kind === 'support'
                ? tx('支持回应', 'Supports response')
                : reply?.kind === 'dispute'
                  ? tx('仍有缺口', 'Gap remains')
                  : reply?.kind === 'consult'
                    ? tx('请求独立复核', 'Requested review')
                    : reply?.kind === 'withdraw'
                      ? tx('撤回复核请求', 'Withdrew request')
                      : reply?.kind === 'followup'
                        ? tx('继续追问', 'Follow-up')
                        : tx('作者回应', 'Response');
            return (
              <article class="consensus-issue" key={thread.number}>
                <a href={route + destination}>
                  <span>
                    <bdi>{thread.author.name}</bdi> · #{thread.number} · v{thread.version}
                  </span>
                  <strong>
                    {status} <Icon name="arrow-up-right" />
                  </strong>
                </a>
                <div class="consensus-question">
                  <Rich text={thread.body} />
                </div>
                {answer && (
                  <details key={answer.version} class="consensus-answer">
                    <summary>
                      <bdi>{answer.author.name}</bdi> · {tx('作者回应', 'Author response')} · v{answer.version}
                    </summary>
                    <div class="consensus-question">
                      <Rich text={answer.body} />
                    </div>
                  </details>
                )}
                {reply && (
                  <div class="consensus-reply">
                    <bdi>{reply.author.name}</bdi> · {result} · v{reply.version}
                    <div>
                      <Rich text={reply.body} />
                    </div>
                  </div>
                )}
                {version > thread.version && (
                  <a
                    class="consensus-compare"
                    href={comparisonHash(route, { section: current, from: thread.version, to: version })}
                  >
                    <Icon name="git-compare" />
                    {tx('核对修订', 'Compare')} v{thread.version} → v{version}
                  </a>
                )}
              </article>
            );
          })}
          {external(focus)}
        </section>
        {!!impact.length && (
          <div class="consensus-paths">
            <h4>
              {tx('下游引理', 'Dependent lemmas')} · {impact.length}
            </h4>
            {impact.map(({ lemma: child, path }) => {
              const downstream = gaps.nodes[child.number - 1]!;
              return (
                <button type="button" key={child.number} onClick={() => inspect(child.number)} disabled={disabled}>
                  <span>{path.map(number => 'L' + number).join(' → ')}</span>
                  <b>{child.title}</b>
                  <small>{downstream.waiting.length ? tx('前提受阻', 'Blocked') : labels[downstream.status]}</small>
                  <Icon name="arrow-right" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

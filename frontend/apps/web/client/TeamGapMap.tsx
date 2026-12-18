import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { Icon } from './ui/Icon';
import { Rich } from './richText';
import { gapSelection, type GapFilter, type GapMap } from './teamGaps';

type Props = {
  map: GapMap;
  language: 'zh' | 'en';
  labels: Record<GapMap['nodes'][number]['status'], string>;
  route: string;
  disabled: boolean;
  open: (number: number) => void;
  invite?: (number: number) => void;
  diagram: (focus: number, trail: Set<number>, inspect: (number: number) => void) => ComponentChildren;
};

export function TeamGapMap({ map, language, labels, route, disabled, invite, open, diagram }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [filter, setFilter] = useState<GapFilter>('all');
  const [selected, setSelected] = useState<number>();
  const { options, index, focus, trail } = gapSelection(map, filter, selected);
  const surface = useRef<HTMLDivElement>(null);
  const current = focus?.lemma.number;
  useEffect(() => {
    const scroller = surface.current?.querySelector<HTMLElement>('.team-scroll');
    const target = scroller?.querySelector<HTMLElement>('.team-node[aria-pressed="true"]');
    if (!target || !scroller) return;
    const center = () => {
      scroller.scrollLeft = target.offsetLeft - (scroller.clientWidth - target.offsetWidth) / 2;
      scroller.scrollTop = target.offsetTop - (scroller.clientHeight - target.offsetHeight) / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [current, map.nodes.length]);
  const inspect = (number: number) => {
    if (!map.items.some(item => item.lemma.number === number)) return open(number);
    if (!options.some(item => item.lemma.number === number)) setFilter('all');
    setSelected(number);
  };
  const filters: [GapFilter, string, number][] = [
    ['all', tx('全部', 'All'), map.items.length],
    ['mine', tx('我能参与', 'For me'), map.items.filter(item => item.mine).length],
    ['blocked', tx('前提受阻', 'Blocked'), map.blocked],
    ['discussion', tx('批注未结', 'Discussed'), map.items.filter(item => item.discussions.length).length],
  ];
  const action =
    focus?.task === 'review'
      ? tx('去复核', 'Review proof')
      : focus?.task === 'write'
        ? tx('继续推导', 'Work on proof')
        : focus?.task === 'claim'
          ? tx('查看并认领', 'View to claim')
          : tx('查看引理', 'View lemma');
  return (
    <div class="gap-map" ref={surface}>
      <div class="gap-filters" role="group" aria-label={tx('按引理筛选', 'Filter lemmas')}>
        {filters.map(([key, name, count]) => (
          <button
            key={key}
            type="button"
            data-filter={key}
            disabled={disabled}
            aria-pressed={filter === key}
            onClick={() => {
              setSelected(undefined);
              setFilter(key);
            }}
          >
            {name} <span>{count}</span>
          </button>
        ))}
      </div>
      {focus ? (
        <>
          <div class="gap-surface">
            <div class="gap-navigator">
              <div class="gap-picker">
                <Icon name="locate-fixed" />
                <select
                  aria-label={tx('定位引理', 'Locate lemma')}
                  value={String(focus.lemma.number)}
                  disabled={disabled}
                  onChange={event => inspect(Number(event.currentTarget.value))}
                >
                  {options.map(item => (
                    <option key={item.lemma.number} value={item.lemma.number}>
                      L{item.lemma.number} · {item.lemma.title}
                    </option>
                  ))}
                </select>
                <Icon name="chevron-down" />
              </div>
              {options.length > 1 && (
                <div class="gap-pager">
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={tx('上一条缺口', 'Previous gap')}
                    onClick={() => inspect(options[(index + options.length - 1) % options.length]!.lemma.number)}
                  >
                    <Icon name="chevron-left" />
                  </button>
                  <span>
                    {index + 1} / {options.length}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={tx('下一条缺口', 'Next gap')}
                    onClick={() => inspect(options[(index + 1) % options.length]!.lemma.number)}
                  >
                    <Icon name="chevron-right" />
                  </button>
                </div>
              )}
            </div>
            {diagram(focus.lemma.number, trail, inspect)}
            <div class="gap-caption" aria-live="polite">
              <Icon name="git-branch" />
              {focus.waiting.length ? (
                <>
                  {tx('复核前需先处理', 'Review first')}
                  {focus.waiting.map(number => (
                    <button
                      type="button"
                      class="gap-root"
                      key={number}
                      disabled={disabled}
                      onClick={() => inspect(number)}
                    >
                      L{number}
                      <Icon name="arrow-up-right" />
                    </button>
                  ))}
                </>
              ) : focus.affected ? (
                tx(
                  `L${focus.lemma.number} 影响 ${focus.affected} 条下游引理的复核`,
                  `L${focus.lemma.number} holds up ${focus.affected} downstream reviews`,
                )
              ) : focus.status === 'confirmed' ? (
                tx('已通过复核，仍有批注待处理', 'Reviewed, with open annotations')
              ) : (
                tx('当前没有未通过复核的前提', 'No outstanding prerequisites')
              )}
            </div>
          </div>
          <div class="gap-detail" data-lemma={focus.lemma.number}>
            <div class="gap-detail-heading">
              <div>
                <b>
                  L{focus.lemma.number} · {focus.lemma.title}
                </b>
                <div class="gap-byline">
                  <span>{labels[focus.status]}</span>
                  <span>
                    <Icon name="user-round" />
                    {focus.assigned ? <bdi>{focus.assigned.name}</bdi> : tx('尚无负责人', 'Unassigned')}
                  </span>
                  {!!focus.lemma.versions.length && <span>v{focus.lemma.versions.length}</span>}
                </div>
              </div>
              <div class="gap-actions">
                {invite && (
                  <button
                    type="button"
                    class="community-link gap-invite"
                    disabled={disabled}
                    onClick={() => invite(focus.lemma.number)}
                  >
                    <Icon name="users" />
                    {tx('邀请同行', 'Invite colleague')}
                  </button>
                )}
                <button
                  type="button"
                  class="button primary gap-open"
                  disabled={disabled}
                  onClick={() => open(focus.lemma.number)}
                >
                  {action}
                  <Icon name="arrow-right" />
                </button>
              </div>
            </div>
            <div class="gap-statement">
              <Rich text={focus.lemma.statement} />
            </div>
            {!!focus.discussions.length && (
              <div class="gap-threads">
                <div class="gap-thread-title">
                  <Icon name="message-square-text" />
                  {tx('未解决的批注', 'Open annotations')} · {focus.discussions.length}
                </div>
                {focus.discussions.map(({ thread, answered, independent, person, mine, available }) => (
                  <a
                    key={thread.number}
                    class="gap-thread"
                    data-mine={mine ? 'yes' : 'no'}
                    href={route + '@annotation-' + thread.number}
                  >
                    <span class="gap-thread-meta">
                      <bdi>{thread.author.name}</bdi> · #{thread.number} · v{thread.version}
                    </span>
                    <span class="gap-turn">
                      {independent ? (
                        mine ? (
                          tx('待我独立复核', 'Your independent review')
                        ) : (
                          tx('待第三方复核', 'Independent review')
                        )
                      ) : !available ? (
                        tx('待协调', 'Needs coordination')
                      ) : mine ? (
                        answered ? (
                          tx('待我确认', 'My verification')
                        ) : (
                          tx('待我回应', 'My response')
                        )
                      ) : (
                        <>
                          {tx('待 ', 'Awaiting ')}
                          <bdi>{person.name}</bdi>
                          {answered ? tx(' 确认', ' to verify') : tx(' 回应', ' to respond')}
                        </>
                      )}{' '}
                      <Icon name="arrow-up-right" />
                    </span>
                    <span class="gap-question">
                      <Rich text={thread.body} inline />
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div class="gap-empty" role="status">
          <Icon name="circle-check" />
          {map.items.length === 0 ? (
            tx('全部引理均已复核，批注均已解决。', 'All lemmas reviewed and annotations resolved.')
          ) : (
            <>
              {filter === 'mine'
                ? tx('暂时没有需要你处理的引理。', 'No actions for you right now.')
                : filter === 'blocked'
                  ? tx('没有受前提阻碍的引理。', 'No blocked lemmas.')
                  : tx('没有未解决的批注。', 'No open annotations.')}
              <button class="community-link" type="button" onClick={() => setFilter('all')}>
                {tx('查看全部', 'Show all')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

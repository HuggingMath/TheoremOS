import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ResearchQuestion } from '../communityTypes';
import { CollaborationPath } from './CollaborationPath';
import { connectionIndex, networkRoute, type Connection, type ConnectionKind } from './collaborationLinks';
import { Icon } from './ui/Icon';
import { Rich } from './richText';

type Props = {
  links: Connection[];
  language: 'zh' | 'en';
  route?: string;
  profileId?: string;
  question?: ResearchQuestion;
  onFilter?: (id: string) => void;
};
const colors: Record<ConnectionKind, string> = {
  joint: '#f7c681',
  handoff: '#f7c681',
  review: '#80dcd0',
  independent: '#b6baff',
  external: '#ffa299',
};

export function CollaborationNetwork({ links, language, route, profileId, onFilter, question }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels: Record<ConnectionKind, string> = {
    joint: tx('合著', 'Coauthor'),
    handoff: tx('证明接力', 'Proof handoff'),
    review: route ? tx('组内复核', 'Group review') : tx('公开评议', 'Public review'),
    independent: tx('独立复核', 'Independent check'),
    external: tx('组外复核', 'External review'),
  };
  const [selection, setSelection] = useState<{ first?: string; second?: string }>(() => {
    const routeState = route && networkRoute(location.hash);
    return routeState
      ? { first: routeState.first, second: routeState.second }
      : { first: undefined, second: undefined };
  });
  const [filter, setFilter] = useState<ConnectionKind>();
  const [limit, setLimit] = useState(3);
  const { people, entries, pairs } = useMemo(() => connectionIndex(links), [links]);
  const center = people.get(profileId ?? selection.first ?? '') ?? entries[0];
  const primary = center?.person.id;
  const partners = Array.from(center?.partners ?? [], ([id, shared]) => ({
    id,
    name: people.get(id)!.person.name,
    shared,
  })).sort((left, right) => right.shared.length - left.shared.length || left.name.localeCompare(right.name));
  const selected = partners.find(person => person.id === selection.second) ?? partners[0];
  const secondary = selected?.id;
  useEffect(() => {
    if (!route) return;
    const followPair = () => {
      const next = networkRoute(location.hash);
      if (next?.base !== route) return;
      setSelection({ first: next.first, second: next.second });
      setFilter(undefined);
      setLimit(3);
    };
    window.addEventListener('hashchange', followPair);
    return () => window.removeEventListener('hashchange', followPair);
  }, [route]);
  useEffect(() => {
    if (!route || location.hash.split('@')[0] !== route) return;
    const next = route + '@network' + (primary && secondary ? '/' + primary + '/' + secondary : '');
    if (location.hash !== next) history.replaceState(history.state, '', next);
  }, [route, primary, secondary]);
  if (!center || !selected)
    return route ? (
      <p class="team-muted">
        {tx('本题尚无共同推导或复核记录。', 'No shared proof work or reviews on this question yet.')}
      </p>
    ) : null;
  const switchPair = (first: string, second?: string) => {
    setFilter(undefined);
    setLimit(3);
    setSelection({ first, second });
  };
  const start = Math.floor(partners.indexOf(selected) / 4) * 4;
  const visible = partners.slice(start, start + 4);
  const rows = visible.length;
  const height = Math.max(164, rows * 76 + 22);
  const kinds = Array.from(new Set(selected.shared.map(link => link.kind)));
  const active = filter && kinds.includes(filter) ? filter : undefined;
  const evidence = selected.shared.filter(item => !active || item.kind === active);
  const first = center.person;
  const profile = (id: string) => '#research-person-' + id;
  return (
    <section class="research-network" aria-label={tx('研究者协作网络', 'Researcher network')}>
      <div class="network-head">
        <h3>
          <Icon name="network" />
          {tx('协作网络', 'Collaboration network')}
        </h3>
        <span>
          {route
            ? tx(entries.length + ' 人 · ' + pairs + ' 组协作', entries.length + ' researchers · ' + pairs + ' pairs')
            : tx('公开记录 · ' + partners.length + ' 位同行', 'Public work · ' + partners.length + ' peers')}
        </span>
      </div>
      <div class="network-layout">
        <div class="network-sky">
          <div class="network-bar">
            {route ? (
              <label>
                <Icon name="user-round" />
                <select
                  aria-label={tx('选择研究者', 'Choose researcher')}
                  value={first.id}
                  onChange={event => switchPair(event.currentTarget.value)}
                >
                  {entries.map(({ person }) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span>{tx('共同研究与评议', 'Coauthorship and review')}</span>
            )}
            {partners.length > 4 ? (
              <label>
                <select
                  aria-label={tx('选择合作者', 'Choose collaborator')}
                  value={selected.id}
                  onChange={event => switchPair(first.id, event.currentTarget.value)}
                >
                  {partners.map(person => (
                    <option value={person.id} key={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <small>{route ? tx('仅本组可见', 'Group only') : tx('按研究方向', 'By field')}</small>
            )}
          </div>
          <div class="network-diagram" style={{ height }}>
            <svg class="network-arcs" viewBox={'0 0 1000 ' + height} preserveAspectRatio="none" aria-hidden="true">
              {visible.map((person, index) => {
                const middle = height / 2,
                  end = (height * (index + 0.5)) / rows;
                const types = Array.from(new Set(person.shared.map(link => link.kind)));
                return types.map((kind, position) => {
                  const bend = (position - (types.length - 1) / 2) * 17;
                  const bright = person === selected && (!active || kind === active);
                  return (
                    <path
                      key={person.id + kind}
                      d={'M300 ' + middle + ' C465 ' + (middle + bend) + ' 470 ' + (end + bend) + ' 636 ' + end}
                      fill="none"
                      vector-effect="non-scaling-stroke"
                      stroke={colors[kind]}
                      stroke-width={bright ? 2.6 : 1.5}
                      opacity={bright ? 1 : 0.46}
                      stroke-dasharray={kind === 'external' ? '6 4' : undefined}
                    />
                  );
                });
              })}
            </svg>
            <div class="network-origin">
              <span>{Array.from(first.name)[0]?.toUpperCase()}</span>
              <bdi title={first.name}>{first.name}</bdi>
            </div>
            {visible.map((person, index) => {
              const topics = Array.from(new Set(person.shared.map(item => item.source))).join(' · ');
              return (
                <button
                  key={person.id}
                  type="button"
                  class="network-person"
                  style={{ top: ((index + 0.5) * 100) / rows + '%' }}
                  aria-pressed={selected === person}
                  onClick={() => switchPair(first.id, person.id)}
                >
                  <bdi title={person.name}>{person.name}</bdi>
                  <small title={topics}>{topics}</small>
                  <b>{person.shared.length}</b>
                </button>
              );
            })}
          </div>
          <div class="network-legend">
            {Array.from(new Set(visible.flatMap(person => person.shared.map(item => item.kind)))).map(kind => (
              <span key={kind}>
                <i style={{ backgroundColor: colors[kind] }} />
                {labels[kind]}
              </span>
            ))}
          </div>
        </div>
        <div class="network-detail" aria-live="polite">
          <div class="network-pair">
            <a href={profile(first.id)}>
              <bdi>{first.name}</bdi>
            </a>
            <span>×</span>
            <a href={profile(selected.id)}>
              <bdi>{selected.name}</bdi> <Icon name="arrow-up-right" />
            </a>
          </div>
          {kinds.length > 1 && (
            <div class="network-filters" role="group" aria-label={tx('筛选协作类型', 'Filter collaboration type')}>
              <button
                type="button"
                aria-pressed={!active}
                onClick={() => {
                  setFilter(undefined);
                  setLimit(3);
                }}
              >
                {tx('全部', 'All')} · {selected.shared.length}
              </button>
              {kinds.map(kind => (
                <button
                  type="button"
                  key={kind}
                  aria-pressed={active === kind}
                  onClick={() => {
                    setFilter(kind);
                    setLimit(3);
                  }}
                >
                  {labels[kind]}
                </button>
              ))}
            </div>
          )}
          {evidence.slice(0, limit).map((item, index) => (
            <article key={item.href + item.createdAt + index} class="network-source">
              <div>
                <strong>{labels[item.kind]}</strong>
                <span>
                  {item.source}
                  {item.version ? ' / v' + item.version : ''}
                  {item.outdated ? tx(' · 历史记录', ' · Historical') : ''}
                </span>
              </div>
              <a href={item.href}>
                {item.title}
                <Icon name="arrow-up-right" />
              </a>
              <small>
                <bdi>{item.actor.name}</bdi>
                {item.kind === 'joint'
                  ? ' × '
                  : item.kind === 'handoff'
                    ? tx(' 接续了 ', ' continued ')
                    : tx(' 复核了 ', ' reviewed ')}
                <bdi>{item.peer.name}</bdi>
                {item.kind !== 'joint' && tx(' 的工作', '’s work')}
              </small>
              {item.detail && (
                <div class="network-note">
                  <Rich text={item.detail} />
                </div>
              )}
            </article>
          ))}
          <div class="network-actions">
            {limit < evidence.length && (
              <button type="button" onClick={() => setLimit(limit + 3)}>
                {tx('展开更多', 'Show more')} · {evidence.length - limit}
              </button>
            )}
            {route && (
              <button type="button" onClick={() => switchPair(selected.id, first.id)}>
                <Icon name="network" />
                {tx('以 ' + selected.name + ' 为中心', 'Center on ' + selected.name)}
              </button>
            )}
            {onFilter && (
              <button type="button" onClick={() => onFilter(selected.id)}>
                {tx('查看相关贡献', 'View shared work')}
                <Icon name="arrow-right" />
              </button>
            )}
          </div>
        </div>
      </div>
      <CollaborationPath first={first} second={selected} {...{ question, route, language }} />
    </section>
  );
}

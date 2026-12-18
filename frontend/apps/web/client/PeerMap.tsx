import { useMemo, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { peerNetwork, type PeerRelation, type RelationKind } from './peerRelations';
import { reviewLink } from './proofReviews';
import { researcherLink } from './ResearchProfile';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { ContributionMap } from './ContributionMap';
import type { ContributionPath, PathInvitation } from './contributionPaths';

type Props = {
  base: string;
  links: PeerRelation[];
  paths: ContributionPath[];
  invite: (brief: PathInvitation) => void;
  language: 'zh' | 'en';
  numbers: ReadonlyMap<string, number>;
  inspect: (id: string) => void;
  disabled: boolean;
  collapsed: boolean;
};

type Category = 'all' | 'argument' | 'gaps' | 'review' | 'branches' | 'joint' | 'citation';
const category: Record<RelationKind, Category> = {
  reply: 'argument',
  premise: 'citation',
  merge: 'branches',
  gap: 'gaps',
  request: 'review',
  checking: 'review',
  checked: 'review',
  review: 'review',
  joint: 'joint',
};
const pageSize = 6;

export function PeerMap({ base, links, numbers, language, disabled, inspect, collapsed, paths, invite }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [expanded, setExpanded] = useState(!collapsed);
  const [people, setPeople] = useState(false);
  const tracing = paths.length > 0 && (!people || !links.length);
  const [mode, setMode] = useState<Category>('all');
  const [focus, setFocus] = useState('');
  const [partner, setPartner] = useState('');
  const [index, setIndex] = useState(0);
  const [page, setPage] = useState(0);
  const terms: Record<RelationKind, string> = {
    reply: tx('接续讨论', 'Reply'),
    premise: tx('引用前提', 'Citation'),
    merge: tx('跨路线引用', 'Cross-citation'),
    gap: tx('指出缺口', 'Gap'),
    request: tx('发起复核', 'Requested a check'),
    checking: tx('正在复核', 'Checking'),
    checked: tx('独立复核', 'Independent check'),
    review: tx('公开评议', 'Public review'),
    joint: tx('共同署名', 'Coauthorship'),
  };
  const filters: [Category, string][] = [
    ['all', tx('全部', 'All')],
    ['joint', terms.joint],
    ['citation', tx('引用', 'Citations')],
    ['review', tx('复核与评议', 'Checks & reviews')],
    ['branches', tx('跨路线', 'Across approaches')],
    ['argument', tx('接续', 'Replies')],
    ['gaps', tx('缺口', 'Gaps')],
  ];
  const graph = useMemo(
    () =>
      peerNetwork(
        links.filter(
          link => mode === 'all' || category[link.kind] === mode || (mode === 'citation' && link.kind === 'merge'),
        ),
      ),
    [links, mode],
  );
  const hub = graph.people.get(focus) ?? graph.entries[0];
  const partners = hub ? [...hub.partners.entries()].sort((left, right) => right[1].length - left[1].length) : [];
  const pages = Math.ceil(partners.length / pageSize);
  const currentPage = Math.max(0, Math.min(pages - 1, page));
  const visible = partners.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const peer = visible.find(([id]) => id === partner) ?? visible[0];
  const records = peer?.[1] ?? [];
  const position = Math.min(index, records.length - 1);
  const selected = records[position];
  const other = peer && graph.people.get(peer[0])?.person;
  const move = (nextPage: number) => {
    setPage(nextPage);
    setPartner('');
    setIndex(0);
  };
  const center = (id: string) => {
    setFocus(id);
    move(0);
  };
  const height = visible.length > 4 ? 308 : visible.length > 2 ? 240 : 192;
  const middle = height / 2 - 12;
  const nodes = visible.map(([id, events], order) => {
    const right = order % 2 === 1 || visible.length === 1;
    const count = right ? Math.max(1, Math.floor(visible.length / 2)) : Math.ceil(visible.length / 2);
    const top = Math.round(((Math.floor(order / 2) + 0.5) * height) / count) - 12;
    const left = visible.length === 1 ? 77 : right ? 83 : 17;
    const active = id === other?.id;
    return {
      id,
      person: graph.people.get(id)!.person,
      top,
      left,
      active,
      kind: category[(active ? selected : undefined)?.kind ?? events[0]!.kind],
    };
  });
  const centerLeft = visible.length === 1 ? 23 : 50;
  const badge = (person: ProofStep['author']) => (
    <>
      <span aria-hidden="true">{Array.from(person.name)[0]?.toUpperCase()}</span>
      <bdi>{person.name}</bdi>
    </>
  );
  const evidence = (step: ProofStep, person: ProofStep['author'], role: string, body: string, review = false) => {
    const content = (
      <>
        <span>
          <bdi>{person.name}</bdi> · {role}
          <strong>#{numbers.get(step.id)}</strong>
          <Icon name="arrow-up-right" />
        </span>
        <span class="peer-excerpt">
          <Rich text={body.split('\n')[0]!.slice(0, 195)} inline />
        </span>
      </>
    );
    if (review)
      return (
        <a
          class="weave-evidence"
          href={reviewLink(base, 'all', step.id, person.id)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {content}
        </a>
      );
    return (
      <button
        type="button"
        class="weave-evidence"
        disabled={disabled}
        onClick={() => {
          inspect(step.id);
          setExpanded(false);
        }}
      >
        {content}
      </button>
    );
  };
  return (
    <section class="peer-weave" aria-label={tx('协作图谱', 'Collaboration map')}>
      <button
        type="button"
        class="weave-toggle"
        aria-expanded={expanded}
        aria-controls="weave-view"
        onClick={() => setExpanded(!expanded)}
      >
        <Icon name="network" />
        {tx('协作图谱', 'Collaboration map')}
        <span>{tx('本题公开贡献', 'Public work on this problem')}</span>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
      </button>
      <div id="weave-view" hidden={!expanded}>
        {!!paths.length && !!links.length && (
          <div class="trace-tabs" role="group" aria-label={tx('图谱视图', 'Map view')}>
            <button type="button" aria-pressed={tracing} onClick={() => setPeople(false)}>
              <Icon name="git-branch" />
              {tx('贡献路径', 'Contribution paths')}
            </button>
            <button type="button" aria-pressed={!tracing} onClick={() => setPeople(true)}>
              <Icon name="users" />
              {tx('协作关系', 'Research network')}
            </button>
          </div>
        )}
        {tracing ? (
          <ContributionMap {...{ paths, base, language, numbers, disabled, invite }} />
        ) : (
          <>
            <div class="weave-filters" role="group" aria-label={tx('按协作方式筛选', 'Filter by interaction')}>
              {filters.map(([value, label]) => {
                const present = value === 'all' || links.some(link => category[link.kind] === value);
                if (!present && value !== mode) return null;
                return (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={mode === value}
                    data-kind={value}
                    onClick={() => {
                      setMode(value);
                      move(0);
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {hub && selected && other ? (
              <div class="weave-grid">
                <div class="weave-figure">
                  <div class="weave-axis">
                    <label>
                      <Icon name="locate-fixed" />
                      <select
                        aria-label={tx('查看研究者的协作圈', 'Researcher at the center')}
                        value={hub.person.id}
                        onChange={event => center(event.currentTarget.value)}
                      >
                        {graph.entries.map(({ person }) => (
                          <option key={person.id} value={person.id}>
                            {person.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span>
                      {tx(
                        graph.entries.length + ' 人 · ' + graph.pairs + ' 对协作者',
                        graph.entries.length + ' people · ' + graph.pairs + ' pairs',
                      )}
                    </span>
                  </div>
                  <div
                    class="weave-orbit"
                    style={{ height }}
                    role="group"
                    aria-label={tx('选择协作者', 'Choose a collaborator')}
                  >
                    <svg viewBox={'0 0 600 ' + height} preserveAspectRatio="none" aria-hidden="true">
                      {[1, 2, 3].map(ring => (
                        <ellipse
                          key={ring}
                          cx={centerLeft * 6}
                          cy={middle}
                          rx={54 * ring}
                          ry={36 * ring}
                          class="weave-guide"
                        />
                      ))}
                      {nodes.map(node => {
                        const start = centerLeft * 6,
                          end = node.left * 6;
                        const curve = (delta: number) =>
                          'M ' +
                          start +
                          ' ' +
                          middle +
                          ' C ' +
                          (start + (end - start) * 0.42) +
                          ' ' +
                          (middle + delta) +
                          ' ' +
                          (start + (end - start) * 0.58) +
                          ' ' +
                          (node.top + delta) +
                          ' ' +
                          end +
                          ' ' +
                          node.top;
                        return (
                          <g
                            key={node.id}
                            data-active={node.active}
                            data-kind={node.kind}
                            onClick={() => {
                              setPartner(node.id);
                              setIndex(0);
                            }}
                          >
                            <path d={curve(0)} stroke="transparent" strokeWidth="20" />
                            {node.active &&
                              [-16, -8, 8, 16].map(delta => <path key={delta} class="weave-fine" d={curve(delta)} />)}
                            <path class="weave-strand" d={curve(0)} />
                          </g>
                        );
                      })}
                    </svg>
                    <div
                      class="weave-node weave-hub"
                      style={{ left: centerLeft + '%', top: middle }}
                      title={hub.person.name}
                    >
                      {badge(hub.person)}
                    </div>
                    {nodes.map(node => (
                      <button
                        type="button"
                        key={node.id}
                        class="weave-node"
                        style={{ left: node.left + '%', top: node.top }}
                        aria-pressed={node.active}
                        data-kind={node.kind}
                        title={node.person.name}
                        onClick={() => {
                          setPartner(node.id);
                          setIndex(0);
                        }}
                      >
                        {badge(node.person)}
                      </button>
                    ))}
                  </div>
                  <div class="weave-hint">
                    <span>{tx('选择姓名或连线，查看合作记录。', 'Select a name or line to see evidence.')}</span>
                    {pages > 1 && (
                      <div>
                        <button
                          type="button"
                          aria-label={tx('上一组同行', 'Previous colleagues')}
                          onClick={() => move((currentPage + pages - 1) % pages)}
                        >
                          <Icon name="chevron-left" />
                        </button>
                        {currentPage + 1} / {pages}
                        <button
                          type="button"
                          aria-label={tx('下一组同行', 'Next colleagues')}
                          onClick={() => move((currentPage + 1) % pages)}
                        >
                          <Icon name="chevron-right" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div class="weave-ledger">
                  <header>
                    <strong>{tx('协作记录', 'Interactions')}</strong>
                    <span>
                      {position + 1} / {records.length}
                    </span>
                    {records.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label={tx('上一条互动', 'Previous interaction')}
                          onClick={() => setIndex((position + records.length - 1) % records.length)}
                        >
                          <Icon name="chevron-left" />
                        </button>
                        <button
                          type="button"
                          aria-label={tx('下一条互动', 'Next interaction')}
                          onClick={() => setIndex((position + 1) % records.length)}
                        >
                          <Icon name="chevron-right" />
                        </button>
                      </>
                    )}
                  </header>
                  <div aria-live="polite" aria-atomic="true" data-kind={category[selected.kind]}>
                    {evidence(
                      selected.source,
                      selected.origin,
                      selected.kind === 'joint' ? terms.joint : tx('原贡献', 'Original'),
                      selected.kind === 'joint'
                        ? selected.source.joint!.contributions[0]
                        : (selected.source.title ?? selected.source.body),
                    )}
                    {evidence(
                      selected.step,
                      selected.actor,
                      terms[selected.kind],
                      selected.kind === 'joint'
                        ? selected.step.joint!.contributions[1]
                        : (selected.review?.body ??
                            (selected.step === selected.source
                              ? selected.step.check!.body
                              : (selected.step.title ?? selected.step.body))),
                      selected.kind === 'review',
                    )}
                  </div>
                  <button type="button" class="weave-recenter" onClick={() => center(other.id)}>
                    <Icon name="network" />
                    {tx('查看 ' + other.name + ' 的协作圈', 'Explore ' + other.name + '’s network')}
                    <Icon name="arrow-right" />
                  </button>
                  <a class="weave-profile" href={researcherLink(other.id)}>
                    <Icon name="user-round" />
                    {tx('查看研究主页', 'Research profile')}
                    <Icon name="arrow-up-right" />
                  </a>
                </div>
              </div>
            ) : (
              <p role="status">{tx('暂无这类互动。', 'No interactions of this type yet.')}</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

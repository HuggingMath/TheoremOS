import { useMemo, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import {
  citedEdition,
  matchingPaths,
  pathColumns,
  pathInvitation,
  type ContributionPath,
  type PathFilter,
  type PathInvitation,
} from './contributionPaths';
import { directionName } from './gapChecks';
import { reviewLink } from './proofReviews';
import { researcherLink } from './ResearchProfile';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  paths: ContributionPath[];
  invite: (brief: PathInvitation) => void;
  disabled: boolean;
  base: string;
  numbers: ReadonlyMap<string, number>;
  language: 'zh' | 'en';
};
const pageSize = 4;

export function ContributionMap({ paths, base, numbers, language, disabled, invite }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [personId, setPersonId] = useState('');
  const [filter, setFilter] = useState<PathFilter>('all');
  const [selected, setSelected] = useState('');
  const people = useMemo(() => {
    const index = new Map(paths.flatMap(path => path.contributors.map(person => [person.id, person] as const)));
    return [...index.values()].sort((left, right) => left.name.localeCompare(right.name, language));
  }, [paths, language]);
  const author = people.some(person => person.id === personId) ? personId : '';
  const visible = matchingPaths(paths, author, filter);
  const position = Math.max(
    0,
    visible.findIndex(path => path.id === selected),
  );
  const start = Math.floor(position / pageSize) * pageSize;
  const page = visible.slice(start, start + pageSize);
  const active = visible[position];
  const brief = active && pathInvitation(active, numbers, language);
  const slot = position - start;
  const columns = pathColumns(page);
  const filters: [PathFilter, string][] = [
    ['all', tx('全部', 'All')],
    ['cited', tx('已引用', 'Cited')],
    ['answered', tx('回应未引用', 'Uncited')],
    ['open', tx('待回应', 'Open')],
  ];
  const headings = [tx('提问与推导', 'Source'), tx('同行贡献', 'Contributions'), tx('引用修订', 'Revision')];
  const status = {
    open: tx('等待首条回应', 'Awaiting a reply'),
    answered: tx('尚未被修订引用', 'No revision cites this yet'),
    historical: tx('历史版本引用', 'Cited in an earlier revision'),
    cited: tx('当前版本引用', 'Cited in the current revision'),
  };
  const roles = {
    step: tx('补充论证', 'Argument'),
    lemma: tx('候选引理', 'Proposed lemma'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
    reference: tx('补充文献', 'Reference'),
    approach: tx('研究路线', 'Approach'),
    gap: tx('提出问题', 'Question'),
  };
  const caption = (path: ContributionPath, column: number) => {
    if (column === 0)
      return path.question.reviewBranch
        ? directionName(path.question.reviewBranch.direction, language)
        : roles[path.question.kind];
    if (column === 1) return path.reply ? roles[path.reply.kind] : tx('等你参与', 'Join in');
    return path.state === 'historical' ? tx('历史修订', 'Past revision') : tx('修订推导', 'Revised argument');
  };
  const nodeStep = (path: ContributionPath, column: number) =>
    column === 0 ? path.question : column === 1 ? path.reply : citedEdition(path);
  const number = (item: ProofStep) => '#' + numbers.get(item.id);
  const choose = (index: number) => setSelected(visible[index]!.id);
  const credits = (item: ProofStep) => (
    <>
      <a href={researcherLink(item.author.id)}>
        <bdi>{item.author.name}</bdi>
      </a>
      {item.joint && (
        <>
          {' '}
          ·{' '}
          <a href={researcherLink(item.joint.coauthor.id)}>
            <bdi>{item.joint.coauthor.name}</bdi>
          </a>
        </>
      )}
    </>
  );
  const openQuestion = (item: ProofStep) => base + (item.kind === 'gap' ? '@gap-' : '@') + item.id;
  const height = Math.max(188, page.length * 85);
  const roleText = (path: ContributionPath, column: number) => {
    const item = nodeStep(path, column);
    return item ? (
      <>
        <span class="trace-person">
          <bdi>{item.author.name}</bdi>
          {item.joint && <span> +1</span>}
        </span>
        <span class="trace-role">
          <span class="trace-role-label">{caption(path, column)} · </span>
          {number(item)}
        </span>
      </>
    ) : (
      <span class="trace-role">
        {tx('待回应', 'Open')} <Icon name="arrow-right" />
      </span>
    );
  };
  return (
    <div class="trace-map">
      <div class="trace-controls">
        <div class="trace-filters" role="group" aria-label={tx('按贡献进展筛选', 'Filter by progress')}>
          {filters.map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                setSelected('');
                setFilter(key);
              }}
            >
              {label}
              <span>{matchingPaths(paths, author, key).length}</span>
            </button>
          ))}
        </div>
        <label class="trace-person-filter">
          <Icon name="users" />
          <select
            aria-label={tx('追踪研究者的贡献', 'Trace a researcher')}
            value={author}
            onChange={event => {
              setPersonId(event.currentTarget.value);
              setSelected('');
              setFilter('all');
            }}
          >
            <option value="">
              {tx('全部研究者', 'All researchers')} · {people.length}
            </option>
            {people.map(person => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {active ? (
        <>
          <div class="trace-figure" role="group" aria-label={tx('选择贡献路径', 'Choose a contribution path')}>
            <div class="trace-headings">
              {headings.map((label, column) => (
                <span key={column}>{label}</span>
              ))}
            </div>
            <div class="trace-plot" style={{ height }}>
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
                {page.map((path, index) => {
                  const centers = columns.map(nodes => nodes.find(node => node.slots.includes(index))?.center);
                  const first = centers[0]! * 1000;
                  const middle = centers[1]! * 1000;
                  const last = centers[2] ? centers[2] * 1000 : undefined;
                  return (
                    <g key={path.id} data-active={slot === index} data-open={!path.reply}>
                      <path d={'M 277 ' + first + ' C 339 ' + first + ' 325 ' + middle + ' 390 ' + middle} />
                      {last !== undefined && (
                        <path d={'M 610 ' + middle + ' C 675 ' + middle + ' 661 ' + last + ' 723 ' + last} />
                      )}
                    </g>
                  );
                })}
              </svg>
              {columns.map((nodes, column) =>
                nodes.map(node => {
                  const isActive = node.slots.includes(slot);
                  const index = isActive ? slot : node.slots[0]!;
                  const path = page[index]!;
                  const item = nodeStep(path, column);
                  const next = node.slots[(node.slots.indexOf(slot) + 1) % node.slots.length]!;
                  return (
                    <button
                      type="button"
                      class="trace-node"
                      key={column + '-' + node.id}
                      data-stage={column}
                      data-open={!item}
                      aria-label={
                        item
                          ? item.author.name +
                            ' · ' +
                            caption(path, column) +
                            ' ' +
                            number(item) +
                            (node.slots.length > 1 ? tx('，切换关联路径', '; cycle linked paths') : '')
                          : tx('待回应', 'Open')
                      }
                      aria-pressed={isActive}
                      style={{ top: node.center * 100 + '%' }}
                      onClick={() => choose(start + next)}
                    >
                      {roleText(path, column)}
                      {node.slots.length > 1 && (
                        <span class="trace-count" aria-label={tx('关联路径数', 'Linked paths')}>
                          {node.slots.length}
                        </span>
                      )}
                    </button>
                  );
                }),
              )}
              {!columns[2]!.length && <div class="trace-unmerged">{tx('暂无引用修订', 'No citing revisions')}</div>}
            </div>
          </div>
          <div class="trace-ledger" aria-live="polite">
            <div class="trace-index">
              <strong>
                {tx('路径', 'Path')} {position + 1} / {visible.length}
              </strong>
              <span>{status[active.state]}</span>
              {visible.length > 1 && (
                <div>
                  <button
                    type="button"
                    aria-label={tx('上一条路径', 'Previous path')}
                    onClick={() => choose((position + visible.length - 1) % visible.length)}
                  >
                    <Icon name="chevron-left" />
                  </button>
                  <button
                    type="button"
                    aria-label={tx('下一条路径', 'Next path')}
                    onClick={() => choose((position + 1) % visible.length)}
                  >
                    <Icon name="chevron-right" />
                  </button>
                </div>
              )}
            </div>
            <div class="trace-story">
              <div>
                <div class="trace-credit">
                  {credits(active.question)} · {caption(active, 0)}
                </div>
                <a class="trace-title" href={openQuestion(active.question)}>
                  <Rich text={active.question.title ?? active.question.body.split('\n')[0]!.slice(0, 140)} inline />{' '}
                  <Icon name="arrow-up-right" />
                </a>
                {active.finding && active.question.reviewBranch && (
                  <a class="trace-finding" href={base + '@' + active.finding.id}>
                    {tx('复核源头', 'Review')} · <bdi>{active.finding.author.name}</bdi> {number(active.finding)} ·{' '}
                    {tx('条件 ', 'Item ')}
                    {active.question.reviewBranch.condition + 1} ↗
                  </a>
                )}
              </div>
              <div>
                {active.reply ? (
                  <>
                    <div class="trace-credit">
                      {credits(active.reply)} · {caption(active, 1)}
                    </div>
                    <a class="trace-title" href={base + '@' + active.reply.id}>
                      {tx('阅读回应', 'Read reply')} {number(active.reply)} <Icon name="arrow-up-right" />
                    </a>
                    {active.reply.supersededBy && (
                      <span class="trace-finding">{tx('所引回应已有新版', 'Cited reply has a newer version')}</span>
                    )}
                    {active.question.gapResolution?.replyId === active.reply.id && (
                      <span class="trace-finding">{tx('提出者已确认回应', 'Confirmed by questioner')}</span>
                    )}
                  </>
                ) : (
                  <a class="trace-title" href={openQuestion(active.question)}>
                    {tx('参与讨论', 'Join discussion')} <Icon name="arrow-right" />
                  </a>
                )}
              </div>
              {active.editions.length > 0 && (
                <div>
                  <div class="trace-credit">
                    {credits(active.editions[0]!)} · {tx('修订记录', 'Revisions')}
                  </div>
                  <div class="trace-editions">
                    {active.editions.map(edition => (
                      <a key={edition.id} class="trace-title" href={reviewLink(base, 'all', edition.id)}>
                        {edition.supersededBy ? tx('历史版', 'Past') : tx('当前版', 'Current')} {number(edition)}{' '}
                        <Icon name="arrow-up-right" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div class="trace-actions">
            <p class="trace-note">
              {tx(
                '连线表示公开回应和版本引用，不代表证明成立。',
                'Lines show public replies and citations, not proof of correctness.',
              )}
            </p>
            {brief && (
              <button
                class="trace-invite"
                type="button"
                aria-haspopup="dialog"
                disabled={disabled}
                onClick={() => invite(brief)}
              >
                <Icon name="users" />
                {brief.action} #{numbers.get(brief.step.id)}
                <Icon name="arrow-right" />
              </button>
            )}
          </div>
        </>
      ) : (
        <p class="trace-note" role="status">
          {tx('没有符合条件的贡献路径。', 'No paths match this filter.')}
        </p>
      )}
    </div>
  );
}

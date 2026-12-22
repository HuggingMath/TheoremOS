import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { researcherLink } from './ResearchProfile';
import { PeerMap } from './PeerMap';
import { LemmaCitation } from './LemmaBridge';
import { PeerInvitation } from './PeerInvitation';
import { directionName } from './gapChecks';
import type { ProofCall } from './PublicProofRoom';
import { peerRelations } from './peerRelations';
import { contributionPaths, type PathInvitation } from './contributionPaths';
import type { OpenProblem } from './openProblems';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  base: string;
  steps: ProofStep[];
  numbers: ReadonlyMap<string, number>;
  selected?: string;
  call: ProofCall;
  handle?: string;
  signed: boolean;
  busy: boolean;
  draft?: string;
  editing?: string;
  panel: (step: ProofStep) => ComponentChildren;
  refresh: () => void;
  begin: () => void;
  signIn: string;
};

type Scope = 'requests' | 'questions' | 'mine' | 'arguments';

function collaborators(steps: ProofStep[]) {
  const members = new Map<
    string,
    {
      person: ProofStep['author'];
      entries: Set<string>;
      authored: number;
      reviewed: number;
      checking: number;
      requested: number;
    }
  >();
  const add = (person: ProofStep['author'], id: string, role: 'authored' | 'reviewed' | 'checking' | 'requested') => {
    const member = members.get(person.id) ?? {
      person,
      entries: new Set<string>(),
      authored: 0,
      reviewed: 0,
      checking: 0,
      requested: 0,
    };
    member.entries.add(id);
    member[role]++;
    members.set(person.id, member);
  };
  for (const step of steps) {
    add(step.author, step.id, 'authored');
    if (step.joint) add(step.joint.coauthor, step.id, 'authored');
    for (const review of step.reviews ?? []) if (review.body.trim()) add(review.author, step.id, 'reviewed');
    if (!step.check) continue;
    add(step.check.author, step.id, 'requested');
    for (const person of step.check.participants) add(person, step.id, 'checking');
  }
  return [...members.values()];
}

function PeerMark() {
  return (
    <svg class="peer-mark" viewBox="0 0 324 162" fill="none" aria-hidden="true">
      {Array.from({ length: 13 }, (_, index) => {
        const offset = (index - 6) * 4;
        return (
          <g key={index} strokeWidth="1.15" opacity={index === 6 ? 1 : 0.42}>
            <path
              d={
                'M0 ' +
                (44 + offset) +
                ' C106 ' +
                (44 + offset) +
                ' 105 ' +
                (143 - offset) +
                ' 174 103 S242 ' +
                (28 - offset) +
                ' 324 ' +
                (38 + offset)
              }
              stroke="#87dfd2"
            />
            <path
              d={
                'M0 ' +
                (118 - offset) +
                ' C91 ' +
                (118 - offset) +
                ' 106 ' +
                (16 + offset) +
                ' 175 61 S243 ' +
                (134 - offset) +
                ' 324 ' +
                (118 - offset)
              }
              stroke="#ffda99"
            />
          </g>
        );
      })}
    </svg>
  );
}

export function ProofCollaboration({
  language,
  problem,
  base,
  steps,
  numbers,
  selected,
  call,
  handle,
  signed,
  busy,
  draft,
  editing,
  panel,
  refresh,
  begin,
  signIn,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const current = useMemo(() => steps.filter(step => step.body && !step.supersededBy), [steps]);
  const members = useMemo(() => collaborators(current), [current]);
  const relations = useMemo(() => peerRelations(steps), [steps]);
  const paths = useMemo(() => contributionPaths(steps), [steps]);
  const [invitation, setInvitation] = useState<PathInvitation>();
  const [author, setAuthor] = useState('');
  const [filter, setFilter] = useState<Scope>();
  const [choice, setChoice] = useState('');
  const member = members.find(entry => entry.person.id === author);
  const matching = member ? current.filter(step => member.entries.has(step.id)) : current;
  const ongoing = matching.filter(step => step.check?.claimed).reverse();
  const submitted = matching.filter(step => step.mine && step.checkId && !step.check?.claimed).reverse();
  const groups = {
    requests: matching
      .filter(step => step.check)
      .sort((first, second) => second.check!.createdAt.localeCompare(first.check!.createdAt)),
    questions: matching.filter(step => step.kind === 'gap' && !step.gapResolution).reverse(),
    mine: [...ongoing, ...submitted],
    arguments: matching.slice().reverse(),
  };
  const kinds = {
    approach: tx('证明路线', 'Approach'),
    step: tx('推导', 'Argument'),
    lemma: tx('候选引理', 'Proposed lemma'),
    gap: tx('论证缺口', 'Gap'),
    counterexample: tx('候选反例', 'Counterexample'),
  };
  const label = (item: ProofStep) =>
    item.reviewBranch
      ? directionName(item.reviewBranch.direction, language)
      : item.subproblem
        ? tx('研究子问题', 'Research question')
        : item.kind === 'reference'
          ? tx('文献', 'Reference')
          : kinds[item.kind];
  const scopes: [Scope, string][] = [
    ['requests', tx('复核邀请', 'Requests')],
    ['questions', tx('待回应与讨论', 'Open questions')],
    ['arguments', tx('全部贡献', 'Contributions')],
  ];
  if (signed) scopes.push(['mine', tx('我的复核', 'My checks')]);
  const pinned = editing ?? selected;
  const preferred = current.find(step => step.id === pinned);
  const initial = preferred
    ? preferred.check
      ? 'requests'
      : preferred.kind === 'gap' && !preferred.gapResolution
        ? 'questions'
        : 'arguments'
    : groups.requests.length
      ? 'requests'
      : groups.questions.length
        ? 'questions'
        : 'arguments';
  const scope = editing ? initial : (filter ?? initial);
  const visible = groups[scope];
  const active = editing ? preferred : (visible.find(step => step.id === (choice || selected)) ?? visible[0]);
  const parent = active?.parentId && steps.find(step => step.id === active.parentId && step.body);
  const followups = active
    ? current.filter(item => item.parentId === active.id && (!active.check || item.checkId !== active.check.id))
    : [];
  const detail = useRef<HTMLElement>(null);
  const resetFilters = () => {
    setFilter(undefined);
    setAuthor('');
    setChoice('');
  };
  useEffect(resetFilters, [selected]);
  const revisit = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (!(event.currentTarget instanceof HTMLAnchorElement) || event.currentTarget.hash !== location.hash) return;
    event.preventDefault();
    resetFilters();
    requestAnimationFrame(() => detail.current?.focus());
  };
  const inspect = (id: string) => {
    setChoice(id);
    requestAnimationFrame(() => {
      const node = detail.current;
      node?.focus({ preventScroll: true });
      node?.scrollIntoView({ block: 'nearest' });
    });
  };
  const join = signed ? (
    <button type="button" class="button primary" disabled={busy || !!draft || !!editing} onClick={begin}>
      <Icon name="plus" />
      {tx('发起路线', 'Start an approach')}
    </button>
  ) : (
    <a class="button primary" href={signIn}>
      {tx('登录参与协作', 'Sign in to collaborate')}
    </a>
  );
  const group = signed && (
    <button
      type="button"
      class="community-link peer-group"
      aria-haspopup="dialog"
      onClick={() => document.querySelector<HTMLDialogElement>('.research-home .research-groups-dialog')?.showModal()}
    >
      <Icon name="users" />
      {tx('合作邀请与研究组', 'Invitations and groups')}
    </button>
  );
  const fallback = (
    <div class="peer-start">
      <div>
        <h2>{tx('邀请同行一起研究', 'Invite a collaborator')}</h2>
        <div class="research-prose">
          <Rich text={problem.gap[language]} />
        </div>
        <div class="peer-actions">
          {join}
          <PeerInvitation {...{ base, language, problem, steps, numbers }} />
        </div>
      </div>
      <PeerMark />
    </div>
  );
  return (
    <>
      {draft && (
        <a class="peer-resume" href={draft}>
          {tx('继续编辑草稿', 'Resume draft')} <Icon name="arrow-right" />
        </a>
      )}
      {selected && !current.some(step => step.id === selected) && (
        <p role="status">
          {tx('这条贡献已撤回、修订或不在本题中。', 'This contribution was withdrawn, revised or is unavailable.')}{' '}
          <a href={base + '@collaboration'}>{tx('查看当前协作', 'See current work')}</a>
        </p>
      )}
      {!current.length ? (
        <>
          {fallback}
          <div class="peer-opening">
            <section>
              <h3>
                <Icon name="git-branch" />
                {tx('从一个具体问题开始', 'Start with a question')}
              </h3>
              <div class="research-prose">
                <Rich text={problem.direction[language]} />
              </div>
              <a href={base + '@desk'}>
                {tx('查看研究地图', 'Open research map')} <Icon name="arrow-right" />
              </a>
            </section>
            <section>
              <h3>
                <Icon name="users" />
                {tx('同行如何加入', 'How to collaborate')}
              </h3>
              <p>
                {tx(
                  '发起路线后，可在任一步推导上写明要核查的假设。多位同行能分别认领，独立提交论证。',
                  'Once an approach is posted, request a check on a specific step. Several colleagues can claim it and submit independent arguments.',
                )}
              </p>
              {group}
            </section>
          </div>
        </>
      ) : (
        <>
          <header class="peer-heading">
            <h2>{tx('同行协作', 'Collaborate')}</h2>
            <span>
              {tx(
                `${members.length} 位参与者`,
                members.length === 1 ? '1 participant' : `${members.length} participants`,
              )}
            </span>
            <button
              type="button"
              class="community-link peer-refresh"
              aria-label={tx('刷新协作', 'Refresh collaboration')}
              disabled={busy || !!editing}
              onClick={refresh}
            >
              <Icon name="refresh-cw" />
            </button>
            {join}
          </header>
          {(relations.length > 0 || paths.length > 0) && (
            <PeerMap
              paths={paths}
              invite={setInvitation}
              links={relations}
              base={base}
              language={language}
              numbers={numbers}
              disabled={busy || !!editing}
              collapsed={!!selected || !!editing}
              inspect={id => {
                setAuthor('');
                setFilter('arguments');
                inspect(id);
              }}
            />
          )}
          {invitation && (
            <PeerInvitation
              {...{ base, language, problem, steps, numbers, call, handle, signed, signIn }}
              step={invitation.step}
              brief={invitation}
              dismiss={() => setInvitation(undefined)}
            />
          )}
          <div class="peer-tools">
            <div class="peer-scopes" role="group" aria-label={tx('协作筛选', 'Filter collaborations')}>
              {scopes.map(([value, name]) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={scope === value}
                  disabled={busy || !!editing}
                  onClick={() => {
                    setFilter(value);
                    setChoice('');
                  }}
                >
                  {name} <span>{groups[value].length}</span>
                </button>
              ))}
            </div>
            <label>
              <Icon name="users" />
              <select
                aria-label={tx('按研究者筛选', 'Filter by researcher')}
                disabled={busy || !!editing}
                value={member?.person.id ?? ''}
                onChange={event => {
                  setAuthor(event.currentTarget.value);
                  setFilter('arguments');
                  setChoice('');
                }}
              >
                <option value="">{tx('所有研究者', 'All researchers')}</option>
                {members.map(({ person }) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {member && (
            <div class="peer-member">
              <a href={researcherLink(member.person.id)}>
                <bdi>{member.person.name}</bdi>
                <Icon name="arrow-up-right" />
              </a>
              <span>
                {tx('署名贡献', 'Authored')} {member.authored}
              </span>
              <span>
                {tx('公开评议', 'Reviews')} {member.reviewed}
              </span>
              <span>
                {tx('发起复核', 'Requested')} {member.requested}
              </span>
              <span>
                {tx('正在复核', 'Checking')} {member.checking}
              </span>
            </div>
          )}
          {active ? (
            <div class="peer-work">
              <div class="peer-list" role="group" aria-label={tx('选择贡献', 'Select contribution')}>
                {visible.map(item => {
                  const request =
                    scope === 'requests' || (scope === 'mine' && item.check?.claimed) ? item.check : undefined;
                  const status = request
                    ? request.claimed
                      ? tx('进行中', 'In progress')
                      : tx('发起复核', 'Requested')
                    : scope === 'mine'
                      ? tx('已提交', 'Submitted')
                      : item.checkId
                        ? tx('独立复核', 'Independent check')
                        : label(item);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      disabled={busy || !!editing}
                      aria-controls="peer-detail"
                      aria-current={item === active ? 'true' : undefined}
                      onClick={() => inspect(item.id)}
                    >
                      <span>
                        <b>#{numbers.get(item.id)}</b> <bdi>{(request?.author ?? item.author).name}</bdi>
                        <small>{status}</small>
                      </span>
                      <span class="peer-excerpt">
                        <Rich text={(request?.body ?? item.title ?? item.body).split('\n')[0]!.slice(0, 175)} inline />
                      </span>
                    </button>
                  );
                })}
              </div>
              <article class="peer-detail" ref={detail} id="peer-detail" tabIndex={-1}>
                <header>
                  <span>
                    #{numbers.get(active.id)} · {label(active)}
                  </span>
                  <a href={researcherLink(active.author.id)}>
                    <bdi>{active.author.name}</bdi>
                  </a>
                  {active.joint && (
                    <a href={researcherLink(active.joint.coauthor.id)}>
                      <bdi>{active.joint.coauthor.name}</bdi>
                    </a>
                  )}
                  <PeerInvitation
                    key={active.id}
                    {...{ call, handle, signed, signIn }}
                    language={language}
                    problem={problem}
                    base={base}
                    step={active}
                    steps={steps}
                    numbers={numbers}
                  />
                </header>
                {parent && (
                  <a
                    class="peer-parent"
                    onClick={revisit}
                    href={
                      base +
                      '@' +
                      (parent.supersededBy || (active.checkId && parent.check?.id !== active.checkId)
                        ? ''
                        : 'collaboration-') +
                      parent.id
                    }
                  >
                    <Icon name="git-branch" />
                    {active.checkId ? tx('独立复核', 'Independent check of') : tx('接续', 'In reply to')} #
                    {numbers.get(parent.id)} · <bdi>{parent.author.name}</bdi>
                  </a>
                )}
                {active.title && (
                  <h3>
                    <Rich text={active.title} inline />
                  </h3>
                )}
                <div class="research-prose" key={active.id}>
                  <Rich text={active.body} />
                </div>
                <LemmaCitation problemId={problem.id} step={active} language={language} />
                {active.joint && (
                  <dl class="peer-byline" aria-label={tx('合著分工', 'Author contributions')}>
                    {active.joint.contributions.map((contribution, index) => {
                      const person = index === 0 ? active.author : active.joint!.coauthor;
                      return (
                        <div key={person.id}>
                          <dt>
                            <a href={researcherLink(person.id)}>
                              <bdi>{person.name}</bdi>
                            </a>
                          </dt>
                          <dd>
                            <Rich text={contribution} inline />
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
                <div class="peer-links">
                  <a href={base + '@' + active.id}>
                    {tx('查看上下文', 'Open in discussion')}
                    <Icon name="arrow-right" />
                  </a>
                  {active.kind === 'gap' && (
                    <a href={base + '@gap-' + active.id}>
                      {active.gapResolution
                        ? tx('查看已确认回应', 'Read confirmed response')
                        : active.reviewBranch || active.subproblem
                          ? tx('参与讨论', 'Discuss question')
                          : tx('回应缺口', 'Respond to gap')}
                      <Icon name="arrow-right" />
                    </a>
                  )}
                </div>
                {active.kind !== 'reference' && panel(active)}
                {followups.length > 0 && (
                  <details key={'thread-' + active.id} class="peer-thread">
                    <summary>
                      {tx('后续讨论', 'Follow-ups')} · {followups.length}
                    </summary>
                    {followups.map(item => (
                      <a key={item.id} href={base + '@collaboration-' + item.id} onClick={revisit}>
                        <span>
                          #{numbers.get(item.id)} · <bdi>{item.author.name}</bdi> ·{' '}
                          {item.checkId ? tx('独立复核', 'Independent check') : label(item)}
                        </span>
                        <span class="peer-excerpt">
                          <Rich text={(item.title ?? item.body).split('\n')[0]!.slice(0, 175)} inline />
                        </span>
                      </a>
                    ))}
                  </details>
                )}
              </article>
            </div>
          ) : (
            <div class="peer-none" role="status">
              <p>
                {scope === 'mine'
                  ? tx('当前范围内没有你正在复核或已经提交的论证。', 'No active or submitted checks in this selection.')
                  : scope === 'questions'
                    ? tx('当前没有未确认的缺口。', 'No open gaps here.')
                    : tx(
                        '当前没有复核邀请。选择一条推导，可邀请同行独立核查。',
                        'No requests here. Choose a contribution to request a check.',
                      )}
              </p>
              <button
                type="button"
                class="community-link"
                onClick={() => {
                  setAuthor('');
                  setFilter('arguments');
                  setChoice('');
                }}
              >
                {tx('浏览全部贡献', 'Browse all contributions')}
                <Icon name="arrow-right" />
              </button>
            </div>
          )}
          <footer class="peer-footer">
            {group}
            <a href={base + '@discussion'}>
              {tx('返回共证讨论', 'Back to discussion')}
              <Icon name="arrow-right" />
            </a>
          </footer>
        </>
      )}
    </>
  );
}

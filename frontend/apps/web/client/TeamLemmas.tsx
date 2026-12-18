import { useEffect, useRef, useState } from 'preact/hooks';
import type { ResearchQuestion, StudyGroup, TeamLemma } from '../communityTypes';
import { proofAuthors, wroteLemma } from '../communityTypes';
import { ResearchProgressMap } from './ResearchProgressMap';
import { progressAtlas } from './progressAtlas';
import { deskTarget } from './collaborationFeed';
import { JointDerivations } from './JointDerivations';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { ProofVersionComparison } from './ProofVersionComparison';
import { PaperReview } from './TeamPaperReview';
import { lemmaStatus as status, teamGaps } from './teamGaps';
import { TeamGapMap } from './TeamGapMap';
import { TeamConsensusMap } from './TeamConsensusMap';
import { CollaborationNetwork } from './CollaborationNetwork';
import { LemmaPartners } from './LemmaPartners';
import { networkRoute, teamConnections } from './collaborationLinks';
import { ExternalRequests } from './ExternalReview';
import { groupConsensus } from './teamConsensus';
import { ComposeGapInvitation, type InvitationTarget } from './GapInvitation';
import type { FindPeers } from './GapPeerPicker';

type Props = {
  group: StudyGroup;
  findPeers: FindPeers;
  annotation?: number;
  question: ResearchQuestion;
  language: 'zh' | 'en';
  busy: boolean;
  write: (body: Record<string, unknown>) => Promise<boolean>;
};
type Editor = 'add' | 'assign' | 'submit' | 'review';
const latest = (lemma: TeamLemma) => lemma.versions.at(-1);
const feedback = (lemma: TeamLemma) => latest(lemma)?.reviews.at(-1);

function arrange(lemmas: TeamLemma[], available: number, atlas = false) {
  const heights: number[] = [];
  const positions: { left: number; top: number; width: number; level: number; row: number }[] = [];
  for (const lemma of lemmas) {
    const level = Math.max(0, ...lemma.dependsOn.map(number => positions[number - 1]!.level + 1));
    const row = heights[level] ?? 0;
    heights[level] = row + 1;
    positions.push({ level, row, left: level * 216 + 16, top: 0, width: 180 });
  }
  const rows = Math.max(...heights, 1);
  const horizontalWidth = Math.max(1, heights.length) * 216 - 4;
  if (available && horizontalWidth > available && rows < heights.length) {
    const compact = atlas && rows === 3 && available < 454;
    const gap = compact ? 8 : 14;
    const width = Math.max(available, ((compact ? 94 : 132) + gap) * rows + 16);
    for (const point of positions) {
      const count = heights[point.level]!;
      const columns = compact ? count : rows;
      point.width = Math.min(184, Math.floor((width - 16) / columns) - gap);
      point.top = point.level * 106 + 14;
      point.left = Math.round((width - point.width) / 2 + (point.row - (count - 1) / 2) * (point.width + gap));
    }
    return { positions, width, height: heights.length * 106 - 4, vertical: true };
  }
  for (const point of positions) point.top = point.row * 96 + 16 + (rows - heights[point.level]!) * 48;
  return { positions, width: horizontalWidth, height: rows * 96 + 10, vertical: false };
}

export function TeamLemmas({ group, annotation, question, language, busy, write, findPeers }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { lemmas = [], generation = 0 } = question.board ?? {};
  const me = group.members.find(person => person.mine)!;
  const owner = group.role === 'owner';
  const archived = !!group.offer && (group.members.length !== 2 || !!question.manuscript?.publication);
  const threads = question.paper?.threads ?? [];
  const entry = threads.find(thread => thread.target === 'lemma' && thread.number === annotation);
  const route = '#research-' + group.id + '-' + question.id;
  const routeNumber = (hash: string) => {
    if (group.offer || !hash.startsWith(route + '@routes-')) return 0;
    const number = deskTarget(hash)?.number ?? Number(hash.slice((route + '@routes-').length));
    return lemmas[number - 1]?.number ?? 0;
  };
  const atlasNumber = (hash: string) => {
    if (group.offer || !hash.startsWith(route + '@atlas-')) return 0;
    return lemmas[Number(hash.slice(hash.lastIndexOf('-') + 1)) - 1]?.number ?? 0;
  };
  const [chosen, setChosen] = useState(
    () => entry?.section ?? (routeNumber(location.hash) || atlasNumber(location.hash)),
  );
  const [annotating, setAnnotating] = useState(!!entry);
  const [writing, setWriting] = useState(false);
  const [baseline, setBaseline] = useState<{ lemma: number; index: number }>();
  const gaps = teamGaps(lemmas, threads, group.members);
  const [inviting, setInviting] = useState<InvitationTarget>();
  const [sent, setSent] = useState('');
  const [view, setView] = useState<'graph' | 'people' | 'gaps' | 'consensus' | 'routes' | 'atlas'>(() =>
    atlasNumber(location.hash) || (!group.offer && location.hash === route)
      ? 'atlas'
      : routeNumber(location.hash)
        ? 'routes'
        : networkRoute(location.hash)
          ? 'people'
          : location.hash.includes('@consensus-')
            ? 'consensus'
            : entry || location.hash.includes('@lemma-') || !gaps.items.length
              ? 'graph'
              : 'gaps',
  );
  const [form, setForm] = useState<{ kind: Editor; base: number; candidate?: string }>();
  const switcher = !!form || busy || writing || !!inviting;
  useEffect(() => {
    const followLink = () => {
      const hash = location.hash;
      if (switcher && hash.startsWith(route + '@')) {
        history.replaceState(history.state, '', route);
        return;
      }
      const number = routeNumber(hash);
      if (atlasNumber(hash) || (!group.offer && hash === route)) {
        setChosen(atlasNumber(hash));
        setView('atlas');
        return;
      }
      if (number) {
        setChosen(number);
        setView('routes');
      } else if (networkRoute(hash)?.base === route) setView('people');
      else if (hash.startsWith(route + '@consensus-')) setView('consensus');
      else if (hash.startsWith(route + '@annotation-')) {
        const target = Number(hash.slice(hash.lastIndexOf('-') + 1));
        const thread = question.paper?.threads?.find(item => item.number === target && item.target === 'lemma');
        if (!thread) return;
        setChosen(thread.section);
        setAnnotating(true);
        setView('graph');
      }
    };
    window.addEventListener('hashchange', followLink);
    return () => window.removeEventListener('hashchange', followLink);
  }, [route, question.paper?.threads, switcher, lemmas, group.offer]);
  const atlas = view === 'atlas' ? progressAtlas(gaps, group, question) : undefined;
  const consensus = view === 'consensus' ? groupConsensus(lemmas, threads, group.externalReviews) : undefined;
  const states = {
    reviewed: tx('已复核', 'Reviewed'),
    disputed: tx('有分歧', 'Disputed'),
    discussion: tx('讨论中', 'In discussion'),
    pending: tx('未定', 'Pending'),
  };
  const switchView = (next: typeof view) => {
    if (next !== 'people' && networkRoute(location.hash)?.base === route)
      history.replaceState(history.state, '', route);
    if (
      (next !== 'atlas' && location.hash.startsWith(route + '@atlas-')) ||
      (next !== 'consensus' && location.hash.startsWith(route + '@consensus-')) ||
      (next !== 'routes' && location.hash.startsWith(route + '@routes-'))
    )
      history.replaceState(history.state, '', route);
    setView(next);
  };
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(false);
  const [verdict, setVerdict] = useState<'confirmed' | 'changes'>('confirmed');
  const active =
    lemmas[chosen - 1] ??
    lemmas.find(item => status(item) === 'review' || status(item) === 'recheck') ??
    lemmas.find(item => status(item) !== 'confirmed') ??
    lemmas[0];
  const current = active && latest(active);
  const annotations = threads.filter(thread => thread.target === 'lemma' && thread.section === active?.number);
  const unanswered = annotations.filter(thread => thread.replies.at(-1)?.kind !== 'resolve').length;
  const paperGeneration = question.paper?.generation ?? 0;
  const last = active && feedback(active);
  const assigned = active?.assignee;
  const mine = assigned?.id === me.id;
  const absent = !!assigned && !group.members.some(member => member.id === assigned.id);
  const blocked = active?.dependsOn.filter(number => status(lemmas[number - 1]!) !== 'confirmed') ?? [];
  const canReview = active && current && !mine && !wroteLemma(active, me.id) && (!last || last.superseded);
  const done = lemmas.filter(item => status(item) === 'confirmed').length;
  const labels = {
    open: tx('待认领', 'Open'),
    working: tx('推导中', 'In progress'),
    review: tx('待复核', 'For review'),
    recheck: tx('需重审', 'Recheck'),
    changes: tx('需修改', 'Needs revision'),
    confirmed: tx('已复核', 'Reviewed'),
  };
  const board = useRef<HTMLElement>(null);
  const [available, setAvailable] = useState(0);
  useEffect(() => {
    if (!board.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width) setAvailable(Math.floor(entry.contentRect.width) - 4);
    });
    observer.observe(board.current);
    return () => observer.disconnect();
  }, [group.id]);
  const layout = arrange(lemmas, group.offer || consensus || atlas ? available : 0, !!atlas);
  const stale = form && form.base !== generation;
  const start = (kind: Editor) => {
    setChosen(active?.number ?? 0);
    setForm({ kind, base: generation });
    setText(kind === 'submit' ? (current?.body ?? '') : '');
    setPreview(false);
    setVerdict(blocked.length ? 'changes' : 'confirmed');
    switchView('graph');
  };
  const send = async (change: Record<string, unknown>) => {
    if (archived) return;
    if (busy || stale) return;
    if (await write({ action: 'lemma', questionId: question.id, generation, change })) {
      if (change.kind === 'add') setChosen(lemmas.length + 1);
      setForm(undefined);
      setText('');
    }
  };
  const link = (number: number, thread?: number) => {
    const destination = thread ? '@annotation-' + thread : '@lemma-' + number;
    if (location.hash.split('@')[0] === route) history.replaceState(history.state, '', route + destination);
  };
  const choose = (number: number) => {
    if (writing) return;
    setChosen(number);
    switchView('graph');
    setAnnotating(false);
    link(number);
    requestAnimationFrame(() =>
      document.getElementById('team-node-' + number)?.scrollIntoView({ block: 'nearest', inline: 'center' }),
    );
  };
  const selectAtlas = (number: number) => {
    if (switcher || group.offer) return;
    setChosen(number);
    setAnnotating(false);
    setView('atlas');
    history.replaceState(history.state, '', route + '@atlas-' + number);
  };
  const openRoutes = (number: number) => {
    if (switcher || group.offer) return;
    setChosen(number);
    setAnnotating(false);
    setView('routes');
    history.replaceState(history.state, '', route + '@routes-' + number);
  };
  const comparison =
    active && active.versions.length > 1 ? (
      <ProofVersionComparison
        key={active.number}
        lemma={active}
        lemmas={lemmas}
        language={language}
        choose={form ? undefined : choose}
        initiallyOpen={!!form || canReview || !last}
        base={baseline?.lemma === active.number ? baseline.index : active.versions.length - 2}
        onBase={index => setBaseline({ lemma: active.number, index })}
      />
    ) : null;
  const names = new Map(group.members.map(person => [person.id, person.name]));
  for (const lemma of lemmas) {
    for (const version of lemma.versions) {
      for (const writer of proofAuthors(lemma, version)) names.set(writer.id, writer.name);
      for (const review of version.reviews) names.set(review.author.id, review.author.name);
    }
  }
  const diagram = (focus: number, trail?: Set<number>, inspect = choose, matches?: Set<number>) => (
    <div
      class="team-scroll"
      aria-label={tx('引理依赖图，箭头从前提指向结论', 'Lemma graph. Arrows point from premises to conclusions.')}
      tabIndex={0}
    >
      <div class="team-plot" style={{ width: layout.width, height: layout.height }}>
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          aria-hidden="true"
        >
          <defs>
            <marker id="team-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0 8 4 0 8Z" fill="#8dcacb" />
            </marker>
          </defs>
          {trail && (
            <defs>
              <marker id="gap-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0 8 4 0 8Z" fill="#ffcd89" />
              </marker>
            </defs>
          )}
          {lemmas.map((item, index) =>
            item.dependsOn.map(number => {
              const from = layout.positions[number - 1]!,
                to = layout.positions[index]!;
              const start = layout.vertical ? from.top + 74 : from.left + from.width,
                end = layout.vertical ? to.top - 3 : to.left - 3,
                top = layout.vertical ? from.left + from.width / 2 : from.top + 37,
                bottom = layout.vertical ? to.left + to.width / 2 : to.top + 37;
              const bend = (start + end) / 2;
              const lane = atlas && layout.vertical && top + bottom > layout.width ? layout.width - 6 : 6;
              const traced = trail?.has(number) && trail.has(item.number);
              const path =
                to.level - from.level === 1
                  ? `M${start} ${top} C${bend} ${top} ${bend} ${bottom} ${end} ${bottom}`
                  : `M${start} ${top} h12 V${lane} H${end - 10} V${bottom} H${end}`;
              return (
                <path
                  key={number}
                  d={path}
                  transform={layout.vertical ? 'matrix(0 1 1 0 0 0)' : undefined}
                  fill="none"
                  stroke={traced ? '#ffcd89' : item.number === focus || number === focus ? '#96e1d4' : '#578391'}
                  strokeWidth={traced ? 2.5 : 1.6}
                  markerEnd={traced ? 'url(#gap-arrow)' : 'url(#team-arrow)'}
                />
              );
            }),
          )}
        </svg>
        {lemmas.map((item, index) => {
          const point = layout.positions[index]!;
          const node = gaps.nodes[index]!;
          const opinion = consensus?.[index];
          const progress = atlas?.nodes[index];
          return (
            <button
              key={item.number}
              class="team-node"
              id={'team-node-' + item.number}
              style={{ left: point.left, top: point.top, width: point.width }}
              aria-pressed={focus === item.number}
              data-trail={trail?.has(item.number) ? 'yes' : undefined}
              data-blocked={trail && node.waiting.length ? 'yes' : undefined}
              disabled={switcher}
              data-progress={status(item)}
              data-consensus={opinion?.state}
              data-dim={(matches && !matches.has(item.number)) || undefined}
              data-disputed={progress?.disputed || undefined}
              onClick={() => inspect(item.number)}
            >
              <span>
                L{item.number}
                <small>
                  {progress?.disputed
                    ? tx('有分歧', 'Disputed')
                    : opinion
                      ? states[opinion.state]
                      : trail && node.waiting.length
                        ? tx('受阻', 'Blocked')
                        : labels[node.status]}
                </small>
              </span>
              <b title={item.title}>{item.title}</b>
              {progress ? (
                <span class="atlas-byline">
                  <bdi>{progress.assigned?.name ?? tx('待认领', 'Open')}</bdi>
                  <small>
                    {progress.mine ? tx('待我', 'Mine') : progress.unresolved ? '· ' + progress.unresolved : ''}
                  </small>
                </span>
              ) : opinion ? (
                <span class="consensus-node-note">
                  <bdi>
                    {node.waiting.length
                      ? tx('前提受阻', 'Blocked')
                      : opinion.issues.length
                        ? tx(opinion.issues.length + ' 条未结', opinion.issues.length + ' open')
                        : opinion.state === 'reviewed'
                          ? latest(item)?.author.name
                          : labels[node.status]}
                  </bdi>
                  {!!item.versions.length && <span>v{item.versions.length}</span>}
                </span>
              ) : (
                trail && (
                  <span class="gap-node-line">
                    <bdi>{node.assigned?.name ?? tx('待认领', 'Unassigned')}</bdi>
                    {!!node.discussions.length && (
                      <span>
                        <Icon name="message-square-text" />
                        {node.discussions.length}
                      </span>
                    )}
                  </span>
                )
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
  const readingNotes = !comparison || annotating || writing;
  const addLabel = tx('拆分引理', 'Add lemma');
  const assignment = (
    <label>
      {tx('负责人', 'Assignee')}
      <select
        name="assignee"
        defaultValue={form?.kind === 'assign' ? (form.candidate ?? (absent ? '' : (assigned?.id ?? ''))) : ''}
      >
        <option value="">{tx('留给组员认领', 'Open to volunteers')}</option>
        {group.members
          .filter(member => owner || member.mine)
          .map(member => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
      </select>
    </label>
  );
  return (
    <section ref={board} class="team-board" aria-label={tx('引理协作', 'Team lemmas')}>
      <header>
        <h3>
          <Icon name="git-branch-plus" />
          {tx('引理协作', 'Team lemmas')}
        </h3>
        {!!lemmas.length && (
          <span role="status">{tx(`已复核 ${done} / ${lemmas.length}`, `${done} / ${lemmas.length} reviewed`)}</span>
        )}
        {!archived && !form && lemmas.length < 40 && (
          <button class="button primary team-add" disabled={switcher} onClick={() => start('add')}>
            <Icon name="plus" />
            {addLabel}
          </button>
        )}
      </header>
      {archived && <p class="team-muted">{tx('引理记录已归档，只读。', 'Archived lemmas are read-only.')}</p>}
      {!archived && !lemmas.length && !form && (
        <p class="team-muted">
          {tx(
            '把问题拆成可独立论证的引理。组员可以认领、提交证明，再请另一位成员复核。',
            'Split the question into lemmas. Members can claim a lemma, submit a proof and ask a colleague to review it.',
          )}
        </p>
      )}
      {!!lemmas.length && (
        <>
          <div class="team-view">
            {!group.offer && (
              <button
                type="button"
                class="team-atlas"
                disabled={switcher}
                aria-pressed={view === 'atlas'}
                onClick={() => {
                  if (chosen) selectAtlas(chosen);
                  else switchView('atlas');
                }}
              >
                {tx('全局进展', 'Overview')}
              </button>
            )}
            <button
              class="team-gaps"
              disabled={switcher}
              aria-pressed={view === 'gaps'}
              onClick={() => switchView('gaps')}
            >
              {tx('缺口地图', 'Gap map')}
            </button>
            <button
              type="button"
              class="team-consensus"
              disabled={switcher}
              aria-pressed={view === 'consensus'}
              onClick={() => switchView('consensus')}
            >
              {tx('共识图谱', 'Consensus')}
            </button>
            <button disabled={switcher} aria-pressed={view === 'graph'} onClick={() => switchView('graph')}>
              {tx('证明依赖图', 'Dependencies')}
            </button>
            {!group.offer && active && (
              <button
                type="button"
                class="team-routes"
                disabled={switcher}
                aria-pressed={view === 'routes'}
                onClick={() => openRoutes(active.number)}
              >
                {tx('联合推导', 'Joint derivations')}
              </button>
            )}
            <button
              class="team-people"
              disabled={switcher}
              aria-pressed={view === 'people'}
              onClick={() => switchView('people')}
            >
              {tx('协作网络', 'Network')}
            </button>
          </div>
          {atlas ? (
            <ResearchProgressMap
              {...{ atlas, language, labels, diagram }}
              selected={chosen}
              disabled={switcher}
              select={selectAtlas}
              proof={choose}
              derive={openRoutes}
              partners={focus => {
                const lemma = focus.lemma;
                const gap = gaps.items.some(item => item.lemma.number === lemma.number);
                return (
                  <LemmaPartners
                    key={lemma.number + ':' + generation + ':' + paperGeneration}
                    {...{ group, question, lemma, language, findPeers }}
                    disabled={switcher}
                    assign={
                      owner && !focus.assigned && (focus.status === 'open' || focus.status === 'changes')
                        ? candidate => {
                            setChosen(lemma.number);
                            setForm({ kind: 'assign', base: generation, candidate });
                            switchView('graph');
                            requestAnimationFrame(() =>
                              document.querySelector<HTMLElement>('.team-form select[name="assignee"]')?.focus(),
                            );
                          }
                        : undefined
                    }
                    invite={
                      owner && gap
                        ? (person, expertise) => {
                            setChosen(lemma.number);
                            setSent('');
                            setInviting({
                              lemma,
                              generation,
                              paperGeneration,
                              candidate: { id: person.id, name: person.name, expertise: expertise.slice(0, 100) },
                            });
                            switchView('gaps');
                            requestAnimationFrame(() =>
                              document.querySelector('.gap-compose')?.scrollIntoView({ block: 'start' }),
                            );
                          }
                        : undefined
                    }
                  />
                );
              }}
            />
          ) : view === 'routes' && active && !group.offer ? (
            <JointDerivations
              key={active.number}
              lemma={active}
              {...{ group, question, language, busy, write, findPeers }}
              select={openRoutes}
              inspect={() => choose(active.number)}
              onWriting={setWriting}
            />
          ) : consensus ? (
            <TeamConsensusMap
              nodes={consensus}
              external={node =>
                !group.offer && (
                  <ExternalRequests
                    key={node.lemma.number}
                    lemma={node.lemma}
                    reviews={node.external}
                    {...{ question, owner, language, findPeers, write, busy }}
                  />
                )
              }
              disabled={switcher}
              {...{ gaps, labels, states, route, language, diagram }}
            />
          ) : view === 'gaps' ? (
            <>
              {inviting && (
                <ComposeGapInvitation
                  findPeers={findPeers}
                  target={inviting}
                  gap={gaps.items.find(item => item.lemma.number === inviting.lemma.number)}
                  group={group}
                  language={language}
                  busy={busy}
                  write={write}
                  close={recipient => {
                    setInviting(undefined);
                    if (recipient) setSent(recipient);
                    else if (inviting.candidate) {
                      setView('atlas');
                      history.replaceState(history.state, '', route + '@atlas-' + inviting.lemma.number);
                      requestAnimationFrame(() => document.querySelector<HTMLElement>('.partner-toggle')?.focus());
                      return;
                    }
                    requestAnimationFrame(() => document.querySelector<HTMLElement>('.gap-invite')?.focus());
                  }}
                />
              )}
              {sent &&
                group.invitations?.some(
                  person => person.gapInvitation && person.name.toLowerCase() === sent.toLowerCase(),
                ) && (
                  <p class="brief-sent" role="status">
                    <Icon name="check" />
                    {tx(
                      `邀请已发给 @${sent}，可在成员列表中撤回。`,
                      `Invitation sent to @${sent}. You can withdraw it in Members.`,
                    )}
                  </p>
                )}
              <div hidden={!!inviting}>
                <TeamGapMap
                  map={gaps}
                  invite={
                    owner && !group.offer
                      ? number => {
                          setSent('');
                          setInviting({ lemma: lemmas[number - 1]!, generation, paperGeneration });
                        }
                      : undefined
                  }
                  language={language}
                  labels={labels}
                  route={'#research-' + group.id + '-' + question.id}
                  disabled={switcher}
                  diagram={diagram}
                  open={number => {
                    choose(number);
                    requestAnimationFrame(() => {
                      const detail = document.querySelector<HTMLElement>('.team-focus');
                      detail?.focus({ preventScroll: true });
                      detail?.scrollIntoView({ block: 'start' });
                    });
                  }}
                />
              </div>
            </>
          ) : view === 'people' ? (
            <>
              <CollaborationNetwork
                language={language}
                question={question}
                route={route}
                links={teamConnections(question, group.externalReviews ?? [], route)}
              />
              <div class="team-ledger">
                <header class="team-key">
                  <h3>{tx('成员贡献', 'Contributions')}</h3>
                  <span>{tx('证明', 'Proofs')}</span>
                  <span>{tx('复核', 'Reviews')}</span>
                </header>
                <p class="team-muted">
                  {tx(
                    '按引理计数。同一人多次修订或复核同一条引理，只记一次。',
                    'Counted by lemma, including earlier editions. Repeated contributions count once per lemma.',
                  )}
                </p>
                {Array.from(names, ([id, name]) => {
                  const proved = lemmas.filter(lemma => wroteLemma(lemma, id));
                  const reviewed = lemmas.filter(lemma =>
                    lemma.versions.some(version => version.reviews.some(review => review.author.id === id)),
                  );
                  const proposed = lemmas.filter(lemma => lemma.proposer.id === id);
                  return (
                    <div key={id}>
                      <strong>
                        <bdi>{name}</bdi>
                      </strong>
                      <div class="team-track" aria-hidden="true">
                        <i style={{ width: (100 * proved.length) / lemmas.length + '%' }} />
                        <i style={{ width: (100 * reviewed.length) / lemmas.length + '%' }} />
                      </div>
                      <span>
                        {tx(
                          `提出 ${proposed.length} · 证明 ${proved.length} · 复核 ${reviewed.length}`,
                          `Proposed ${proposed.length} · Proofs ${proved.length} · Reviews ${reviewed.length}`,
                        )}
                      </span>
                      <div>
                        {lemmas
                          .filter(item => proposed.includes(item) || proved.includes(item) || reviewed.includes(item))
                          .map(item => (
                            <button class="community-link" key={item.number} onClick={() => choose(item.number)}>
                              L{item.number}
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {diagram(active?.number ?? 0)}
              {active && !form && (
                <article class="team-focus" tabIndex={-1}>
                  <div class="team-line">
                    <strong>
                      L{active.number} · {active.title}
                    </strong>
                    <span>{labels[status(active)]}</span>
                  </div>
                  <div class="team-math">
                    <Rich text={active.statement} />
                  </div>
                  <div class="team-line team-muted">
                    <span>
                      {tx('提出：', 'Proposed by ')}
                      <bdi>{active.proposer.name}</bdi>
                    </span>
                    <span>
                      {tx('负责：', 'Assigned to ')}
                      <bdi>{!assigned || absent ? labels.open : assigned.name}</bdi>
                    </span>
                    {!archived && owner && (!group.offer || !current) && (
                      <button class="community-link team-assign" disabled={switcher} onClick={() => start('assign')}>
                        {tx('分配', 'Assign')}
                      </button>
                    )}
                    {!archived && (!group.offer || !current) && (!assigned || absent || mine) && (
                      <button
                        class="community-link team-claim"
                        disabled={switcher}
                        onClick={() =>
                          void send({ kind: 'assign', number: active.number, assignee: mine ? null : me.id })
                        }
                      >
                        {mine ? tx('释放认领', 'Release') : tx('我来证明', 'Claim lemma')}
                      </button>
                    )}
                  </div>
                  {!!active.dependsOn.length && (
                    <div class="team-line team-muted">
                      {tx('依赖', 'Depends on')}
                      {active.dependsOn.map(number => (
                        <button key={number} disabled={switcher} class="community-link" onClick={() => choose(number)}>
                          L{number} · {labels[status(lemmas[number - 1]!)]}
                        </button>
                      ))}
                    </div>
                  )}
                  {current && (
                    <div class="team-proof">
                      <div class="annotation-tools">
                        {comparison && (
                          <button
                            type="button"
                            disabled={switcher}
                            aria-pressed={!readingNotes}
                            onClick={() => {
                              setAnnotating(false);
                              link(active.number);
                            }}
                          >
                            <Icon name="git-compare" />
                            {tx('版本对比', 'Versions')}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={switcher || !comparison}
                          aria-pressed={readingNotes}
                          onClick={() => setAnnotating(true)}
                        >
                          <Icon name="message-square-text" />
                          {tx('公式批注', 'Annotations')}
                          {!!annotations.length && (
                            <span>
                              {unanswered
                                ? tx(`${unanswered} 条未解决`, `${unanswered} open`)
                                : tx('已解决', 'Resolved')}
                            </span>
                          )}
                        </button>
                      </div>
                      {readingNotes ? (
                        <div class="lemma-annotations">
                          <PaperReview
                            key={active.number}
                            target="lemma"
                            section={active.number}
                            version={active.versions.length}
                            versions={active.versions}
                            review={{
                              base: '#research-' + group.id + '-' + question.id,
                              lemma: active,
                              members: group.members,
                            }}
                            text={current.body}
                            writer={current.author}
                            mine={me.id}
                            threads={threads}
                            language={language}
                            disabled={busy || archived}
                            generation={paperGeneration}
                            boardGeneration={generation}
                            initialThread={
                              entry?.section === active.number && location.hash.endsWith('@annotation-' + annotation)
                                ? annotation
                                : undefined
                            }
                            onWriting={value => {
                              setChosen(active.number);
                              setAnnotating(true);
                              setWriting(value);
                            }}
                            onThread={number => link(active.number, number)}
                            send={change =>
                              write({
                                action: 'paper',
                                questionId: question.id,
                                generation: paperGeneration,
                                boardGeneration: generation,
                                change,
                              })
                            }
                          />
                        </div>
                      ) : (
                        comparison
                      )}
                      {last && (
                        <div class="team-feedback">
                          <strong>
                            {last.superseded
                              ? tx('前提已更新，以下为原复核意见', 'Prior review · premise changed')
                              : labels[last.verdict]}{' '}
                            · <bdi>{last.author.name}</bdi>
                          </strong>
                          <Rich text={last.body} />
                        </div>
                      )}
                      {(active.versions.length > 1 || current.reviews.length > 1) && (
                        <details>
                          <summary>{tx('历史证明与复核', 'Proof and review history')}</summary>
                          {active.versions.map((edition, index) => (
                            <section key={index}>
                              <strong>
                                v{index + 1} ·{' '}
                                <bdi>
                                  {proofAuthors(active, edition)
                                    .map(person => person.name)
                                    .join(' · ')}
                                </bdi>
                              </strong>
                              <Rich text={edition.body} />
                              {edition.reviews.map((review, position) => (
                                <div key={position}>
                                  <bdi>{review.author.name}</bdi> ·{' '}
                                  {review.superseded ? labels.recheck : labels[review.verdict]}
                                  <Rich text={review.body} />
                                </div>
                              ))}
                            </section>
                          ))}
                        </details>
                      )}
                    </div>
                  )}
                  {current && !group.offer && !annotating && (
                    <ExternalRequests
                      key={active.number}
                      lemma={active}
                      reviews={group.externalReviews?.filter(item => item.number === active.number) ?? []}
                      members={group.members}
                      onWriting={setWriting}
                      {...{ question, owner, language, findPeers, write, busy }}
                    />
                  )}
                  {current && !!blocked.length && (
                    <p class="team-muted">
                      {tx(
                        '前提尚未全部通过复核，可以先提出修改意见。',
                        'Premises still need review. You can request changes now.',
                      )}
                    </p>
                  )}
                  <footer>
                    {mine && (
                      <button
                        class="button primary team-submit"
                        disabled={switcher || archived}
                        onClick={() => start('submit')}
                      >
                        {current ? tx('修订证明', 'Revise proof') : tx('提交证明', 'Submit proof')}
                      </button>
                    )}
                    {canReview && !archived && (
                      <button class="button primary team-review" disabled={switcher} onClick={() => start('review')}>
                        {tx('交叉复核', 'Review proof')}
                      </button>
                    )}
                    {!group.offer && (
                      <button
                        type="button"
                        class="community-link"
                        disabled={switcher}
                        onClick={() => {
                          openRoutes(active.number);
                          requestAnimationFrame(() =>
                            document.querySelector<HTMLElement>('.team-view .team-routes')?.focus(),
                          );
                        }}
                      >
                        <Icon name="git-branch" />
                        {tx('联合推导', 'Joint derivations')}
                        {!!active.routes?.length && ' · ' + active.routes.length}
                      </button>
                    )}
                    <span class="team-muted">
                      {tx('组内复核 · 未经形式化验证', 'Peer review · Not formally verified')}
                    </span>
                  </footer>
                </article>
              )}
            </>
          )}
        </>
      )}
      {form && (
        <form
          class="team-form"
          onSubmit={event => {
            event.preventDefault();
            if (stale || busy) return;
            const data = new FormData(event.currentTarget);
            const assignee = data.get('assignee') || undefined;
            const kind = form.kind;
            if (kind === 'add')
              void send({
                kind,
                title: data.get('title'),
                statement: text,
                assignee,
                dependsOn: data.getAll('premise').map(Number),
              });
            else if (active) {
              const number = active.number;
              void send(
                kind === 'assign'
                  ? { kind, number, assignee: assignee ?? null }
                  : kind === 'submit'
                    ? { kind, number, body: text }
                    : { kind, number, verdict, body: text },
              );
            }
          }}
        >
          <strong>{form.kind === 'add' ? addLabel : 'L' + active?.number + ' · ' + active?.title}</strong>
          {form.kind === 'add' && (
            <label>
              {tx('引理名称', 'Lemma title')}
              <input required name="title" maxLength={120} />
            </label>
          )}
          {(form.kind === 'add' || form.kind === 'assign') && assignment}
          {form.kind === 'add' && !!lemmas.length && (
            <fieldset>
              <legend>{tx('前提引理（最多 8 条）', 'Premises (up to 8)')}</legend>
              {lemmas.map(item => (
                <label key={item.number}>
                  <input type="checkbox" name="premise" value={item.number} />L{item.number} · {item.title}
                </label>
              ))}
            </fieldset>
          )}
          {form.kind === 'review' && current && (
            <>
              {!stale &&
                (comparison ?? (
                  <div class="team-math">
                    <Rich text={current.body} />
                  </div>
                ))}
              <label>
                {tx('复核结论', 'Verdict')}
                <select
                  value={verdict}
                  onChange={event => setVerdict(event.currentTarget.value === 'changes' ? 'changes' : 'confirmed')}
                >
                  <option value="confirmed" disabled={!!blocked.length}>
                    {tx('通过复核', 'Confirm')}
                  </option>
                  <option value="changes">{tx('请修改', 'Request changes')}</option>
                </select>
              </label>
            </>
          )}
          {form.kind !== 'assign' && (
            <>
              <label>
                {form.kind === 'add'
                  ? tx('引理陈述', 'Statement')
                  : form.kind === 'review'
                    ? tx('核对依据或缺口', 'Reasoning or gap')
                    : tx('证明正文', 'Proof text')}
                <textarea
                  rows={4}
                  required
                  maxLength={form.kind === 'submit' ? 8000 : 2000}
                  value={text}
                  onInput={event => setText(event.currentTarget.value)}
                />
              </label>
              {preview && (
                <div class="team-math">
                  <Rich text={text} />
                </div>
              )}
              <button type="button" class="community-link" aria-pressed={preview} onClick={() => setPreview(!preview)}>
                {preview ? tx('收起预览', 'Hide preview') : tx('预览公式', 'Preview math')}
              </button>
            </>
          )}
          {form.kind === 'submit' && current && (
            <p class="team-muted">
              {tx(
                '提交新版后，依赖此证明的已复核引理将重新进入复核。',
                'Revising the proof reopens reviewed lemmas that depend on it.',
              )}
            </p>
          )}
          {stale && current && form.kind !== 'add' && (
            <div class="team-reference">
              <strong>
                {tx('当前证明', 'Current proof')} v{active?.versions.length} ·{' '}
                <bdi>
                  {proofAuthors(active!, current)
                    .map(person => person.name)
                    .join(' · ')}
                </bdi>
              </strong>
              {comparison ?? <Rich text={current.body} />}
              {last && (
                <>
                  <strong>
                    {tx('复核意见', 'Review')} · <bdi>{last.author.name}</bdi>
                  </strong>
                  <Rich text={last.body} />
                </>
              )}
            </div>
          )}
          {stale && (
            <p role="alert">
              {tx(
                '组内有新进展，已保留输入。请核对最新内容再提交。',
                'The board changed. Your input is preserved. Check the latest content before retrying.',
              )}
            </p>
          )}
          <footer>
            <button type="button" disabled={busy} class="community-link" onClick={() => setForm(undefined)}>
              {tx('取消', 'Cancel')}
            </button>
            {stale ? (
              <button type="button" class="button" onClick={() => setForm({ ...form, base: generation })}>
                {tx('按最新记录继续', 'Continue with latest')}
              </button>
            ) : (
              <button disabled={busy || (form.kind !== 'assign' && !text.trim())} class="button primary team-save">
                {form.kind === 'add'
                  ? tx('添加引理', 'Add lemma')
                  : form.kind === 'assign'
                    ? tx('确认分配', 'Assign')
                    : form.kind === 'submit'
                      ? tx('提交证明', 'Submit proof')
                      : tx('提交复核', 'Submit review')}
              </button>
            )}
          </footer>
        </form>
      )}
    </section>
  );
}

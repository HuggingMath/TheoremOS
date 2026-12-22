import { useMemo, useState } from 'preact/hooks';
import { localeTag } from '../i18n';
import type { ResearchContribution, ResearchProjectSummary } from '../researchProjectTypes';
import { calendarDay, dayDate, projectActivity, projectCollaborators } from './profileActivity';
import { withPeopleReturn } from './researchPeopleReturn';
import { Empty, nameOf, personHref, stamp, theoremHref, tx } from './researchShared';
import { Icon } from './ui/Icon';
import { ProjectStar } from './ProjectStar';
import { researchContextHref } from '../shared';

type Peer = ReturnType<typeof projectCollaborators>[number];

export function Collaborators({ peers, onChoose }: { peers: Peer[]; onChoose: (peer: Peer) => void }) {
  const [expanded, setExpanded] = useState(false);
  if (!peers.length) return null;
  return (
    <section class="member-peers" data-expanded={expanded}>
      <header>
        <h2>
          {tx('合作者', 'Collaborators')} <span>{peers.length}</span>
        </h2>
        <button
          class={peers.length <= 4 ? 'peer-mobile-toggle' : undefined}
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? tx('收起', 'Less') : tx('查看全部', 'View all')}
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
        </button>
      </header>
      {peers.slice(0, expanded ? peers.length : 4).map(peer => {
        const label = (
          <>
            <span class="peer-avatar" aria-hidden="true">
              {Array.from(peer.name.trim())[0]}
            </span>
            {peer.name}
          </>
        );
        return (
          <div class="member-peer" key={peer.id}>
            {peer.profileVisible ? <a href={personHref(peer.id)}>{label}</a> : <span>{label}</span>}
            <button
              type="button"
              onClick={() => onChoose(peer)}
              aria-label={tx(`查看与${peer.name}的共同项目`, `View shared projects with ${peer.name}`)}
            >
              {tx(`共同项目 ${peer.projects.size}`, `${peer.projects.size} shared`)}
              <Icon name="chevron-right" />
            </button>
          </div>
        );
      })}
    </section>
  );
}

function WeeklyBars({ weeks, today }: { weeks: number[]; today: number }) {
  const maximum = Math.max(1, ...weeks);
  const date = new Intl.DateTimeFormat(localeTag, { month: 'numeric', day: 'numeric' });
  const total = weeks.reduce((sum, n) => sum + n, 0);
  return (
    <span
      class="project-weeks"
      role="img"
      aria-label={tx(`近八周共 ${total} 次贡献`, `${total} contributions in the past eight weeks`)}
    >
      {weeks.map((count, index) => {
        const start = today - 55 + index * 7;
        const range = `${date.format(dayDate(start))} – ${date.format(dayDate(start + 6))}`;
        return (
          <i
            key={start}
            style={{ height: `${Math.max(8, (100 * count) / maximum)}%` }}
            data-empty={!count}
            title={tx(`${range} · ${count} 次贡献`, `${range} · ${count} contributions`)}
          />
        );
      })}
    </span>
  );
}

export function ProfileProjects({
  projects,
  records,
  personId,
  peer,
  clearPeer,
  view,
  authenticated,
  refresh,
  own,
  showRecords,
}: {
  projects: ResearchProjectSummary[];
  records: ResearchContribution[];
  personId: string;
  peer?: Peer;
  clearPeer: () => void;
  view: 'overview' | 'research-projects' | 'stars';
  authenticated: boolean;
  refresh: () => void;
  own: boolean;
  showRecords: (projectId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const starred = view === 'stars';
  const full = view !== 'overview';
  const [sort, setSort] = useState(starred ? 'starred' : 'updated');
  const today = calendarDay(new Date());
  const activity = useMemo(() => projectActivity(records, today), [records, today]);
  const term = query.trim().toLocaleLowerCase();
  const shown = projects.filter(project => {
    if (peer && !peer.projects.has(project.id)) return false;
    if (role && (role === 'owner') !== (project.owner.id === personId)) return false;
    return (
      !term ||
      [project.title, project.description, project.owner.displayName, ...project.fields]
        .join(' ')
        .toLocaleLowerCase()
        .includes(term)
    );
  });
  if (sort === 'volume') shown.sort((a, b) => (activity.get(b.id)?.total ?? 0) - (activity.get(a.id)?.total ?? 0));
  if (sort === 'stars') shown.sort((a, b) => (b.starCount ?? 0) - (a.starCount ?? 0));
  if (sort === 'updated' && starred) shown.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const reset = () => {
    setQuery('');
    setSort(starred ? 'starred' : 'updated');
    setRole('');
  };
  const cards = full ? shown : shown.slice(0, 2);
  return (
    <section id="research-projects" tabIndex={-1} class="profile-projects" aria-labelledby="projects-heading">
      <header class="profile-section-title">
        <h2 id="projects-heading">
          {starred
            ? tx('已加星的仓库', 'Starred repositories')
            : full
              ? tx('研究仓库', 'Repositories')
              : tx('近期研究', 'Recent projects')}
          {full && <span aria-live="polite">{shown.length}</span>}
        </h2>
        {!full && projects.length > 2 && (
          <a class="project-toggle" href="#research-projects">
            {tx('全部仓库', 'All repositories')}
            <Icon name="arrow-right" />
          </a>
        )}
        {own && !starred && (full || projects.length === 0) && (
          <a
            class="button"
            href={withPeopleReturn(
              researchContextHref('theorems.html?collection=research&create=1', location.search),
              location.pathname + location.search + '#research-projects',
            )}
          >
            <Icon name="plus" />
            {tx('新建仓库', 'New repository')}
          </a>
        )}
      </header>
      {full && projects.length > 0 && (
        <div class="member-filters">
          <input
            type="search"
            value={query}
            onInput={e => setQuery(e.currentTarget.value)}
            aria-label={tx('搜索仓库', 'Search repositories')}
            placeholder={tx('搜索题目、领域或发起人', 'Search title, field or owner')}
          />
          {!starred && (
            <select
              aria-label={tx('参与方式', 'Participation')}
              value={role}
              onChange={e => setRole(e.currentTarget.value)}
            >
              <option value="">{tx('全部角色', 'All roles')}</option>
              <option value="owner">{tx('发起', 'Started')}</option>
              <option value="other">{tx('参与', 'Joined')}</option>
            </select>
          )}
          <select
            aria-label={tx('仓库排序', 'Sort repositories')}
            value={sort}
            onChange={e => setSort(e.currentTarget.value)}
          >
            {starred && <option value="starred">{tx('最近加星', 'Recently starred')}</option>}
            <option value="updated">{tx('最近更新', 'Recently updated')}</option>
            <option value="stars">{tx('星标最多', 'Most stars')}</option>
            {!starred && <option value="volume">{tx('贡献最多', 'Most contributions')}</option>}
          </select>
        </div>
      )}
      {peer && (
        <button class="profile-clear" type="button" onClick={clearPeer}>
          {tx(`与${peer.name}的共同项目`, `Projects with ${peer.name}`)}
          <Icon name="x" />
        </button>
      )}
      <ul id="member-projects" class="member-projects">
        {cards.map(project => {
          const counts = activity.get(project.id);
          const target = withPeopleReturn(theoremHref(project.id), location.pathname + location.search + '#' + view);
          return (
            <li key={project.id}>
              <div class="project-card-title">
                <a href={target}>
                  <Icon name="book-open" />
                  {project.title}
                </a>
                <ProjectStar project={project} authenticated={authenticated} refresh={refresh} />
              </div>
              {project.description && <p>{project.description}</p>}
              <footer>
                <span class="project-byline">
                  {project.fields[0] || nameOf(project.visibility)}
                  {project.fields.length > 0 && project.visibility !== 'public' && (
                    <span>{nameOf(project.visibility)}</span>
                  )}
                  {project.owner.id !== personId && <span>{project.owner.displayName}</span>}
                </span>
                {counts ? (
                  <button
                    type="button"
                    class="project-contributions"
                    onClick={() => showRecords(project.id)}
                    aria-label={tx(
                      `查看「${project.title}」的 ${counts.total} 次贡献`,
                      `View ${counts.total} contributions to ${project.title}`,
                    )}
                  >
                    {tx(`${counts.total} 次贡献`, `${counts.total} contributions`)}
                    <Icon name="arrow-right" />
                  </button>
                ) : null}
                {counts && counts.weeks.some(Boolean) ? (
                  <span class="project-recent">
                    <WeeklyBars weeks={counts.weeks} today={today} />
                  </span>
                ) : (
                  <time dateTime={project.updatedAt} title={stamp(project.updatedAt)}>
                    {new Date(project.updatedAt).toLocaleDateString(localeTag)}
                  </time>
                )}
              </footer>
            </li>
          );
        })}
      </ul>
      {!projects.length ? (
        <Empty>
          {starred
            ? tx('还没有可展示的加星仓库。', 'No starred repositories to display.')
            : tx('还没有可展示的仓库。', 'No repositories to display yet.')}
        </Empty>
      ) : (
        !cards.length && (
          <div class="profile-no-results">
            {tx('没有匹配的仓库。', 'No repositories found.')}{' '}
            <button type="button" onClick={reset}>
              {tx('清除筛选', 'Clear filters')}
            </button>
          </div>
        )
      )}
    </section>
  );
}

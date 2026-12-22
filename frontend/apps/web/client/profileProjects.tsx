import { useMemo, useState } from 'preact/hooks';
import { localeTag } from '../i18n';
import type { ResearchContribution, ResearchProjectSummary } from '../researchProjectTypes';
import { calendarDay, dayDate, projectActivity, projectCollaborators } from './profileActivity';
import { withPeopleReturn } from './researchPeopleReturn';
import { Empty, nameOf, personHref, stamp, theoremHref, tx } from './researchShared';
import { Icon } from './ui/Icon';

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
  full,
  onExpand,
  showRecords,
}: {
  projects: ResearchProjectSummary[];
  records: ResearchContribution[];
  personId: string;
  peer?: Peer;
  full: boolean;
  onExpand: (expanded: boolean) => void;
  showRecords: (projectId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [sort, setSort] = useState('updated');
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
  const reset = (expanded: boolean) => {
    setQuery('');
    setSort('updated');
    setRole('');
    onExpand(expanded);
  };
  const cards = full || shown.length <= 3 ? shown : shown.slice(0, 2);
  return (
    <section id="research-projects" tabIndex={-1} class="profile-projects" aria-labelledby="projects-heading">
      <header class="profile-section-title">
        <h2 id="projects-heading">
          {full || shown.length <= 3 ? tx('研究项目', 'Research projects') : tx('近期研究', 'Recent projects')}
          {full && <span aria-live="polite">{shown.length}</span>}
        </h2>
        {projects.length > 0 && (
          <button
            type="button"
            class="project-toggle"
            aria-expanded={full}
            aria-controls="member-projects"
            onClick={() => reset(!full)}
          >
            {full ? tx('收起', 'Collapse') : tx(`全部项目 (${projects.length})`, `All projects (${projects.length})`)}
            <Icon name={full ? 'chevron-up' : 'chevron-down'} />
          </button>
        )}
      </header>
      {full && (
        <div class="member-filters">
          <input
            type="search"
            value={query}
            onInput={e => setQuery(e.currentTarget.value)}
            aria-label={tx('搜索项目', 'Search projects')}
            placeholder={tx('搜索题目、领域或发起人', 'Search title, field or owner')}
          />
          <select
            aria-label={tx('参与方式', 'Participation')}
            value={role}
            onChange={e => setRole(e.currentTarget.value)}
          >
            <option value="">{tx('全部角色', 'All roles')}</option>
            <option value="owner">{tx('发起', 'Started')}</option>
            <option value="other">{tx('参与', 'Joined')}</option>
          </select>
          <select
            aria-label={tx('项目排序', 'Sort projects')}
            value={sort}
            onChange={e => setSort(e.currentTarget.value)}
          >
            <option value="updated">{tx('最近更新', 'Recently updated')}</option>
            <option value="volume">{tx('贡献最多', 'Most contributions')}</option>
          </select>
        </div>
      )}
      {peer && (
        <button type="button" class="profile-clear" onClick={() => onExpand(true)}>
          {tx(`与${peer.name}的共同项目`, `Projects with ${peer.name}`)}
          <Icon name="x" />
        </button>
      )}
      <ul id="member-projects" class="member-projects">
        {cards.map(project => {
          const counts = activity.get(project.id);
          const target = withPeopleReturn(
            theoremHref(project.id),
            location.pathname + location.search + '#research-projects',
          );
          return (
            <li key={project.id}>
              <a class="research-list-item" href={target}>
                <span class="project-byline">
                  <Icon name="book-open" />
                  {project.fields[0] || nameOf(project.visibility)}
                  {project.fields.length > 0 && project.visibility !== 'public' && (
                    <span>{nameOf(project.visibility)}</span>
                  )}
                  <span>{project.owner.id === personId ? tx('发起', 'Owner') : project.owner.displayName}</span>
                  <Icon name="arrow-up-right" />
                </span>
                <span class="research-item-title">{project.title}</span>
                {project.description && <p>{project.description}</p>}
              </a>
              <footer>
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
                ) : (
                  <span>{tx('暂无贡献', 'No contributions yet')}</span>
                )}
                {counts && counts.weeks.some(Boolean) ? (
                  <span class="project-recent">
                    {tx('近 8 周', '8 weeks')}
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
        <Empty>{tx('还没有可展示的研究。', 'No research projects to display yet.')}</Empty>
      ) : (
        !cards.length && (
          <div class="profile-no-results">
            {tx('没有匹配的项目。', 'No projects found.')}{' '}
            <button type="button" onClick={() => reset(true)}>
              {tx('清除筛选', 'Clear filters')}
            </button>
          </div>
        )
      )}
    </section>
  );
}

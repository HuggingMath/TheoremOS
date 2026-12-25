import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from './ui/Icon';
import {
  type ActivityRange,
  calendarDay,
  contributionCalendar,
  dayDate,
  projectCollaborators,
} from './profileActivity';
import { Collaborators, ProfileProjects } from './profileProjects';
import { linkedProofs, ProfileProofs } from './profileProofs';
import { CoverEditor, ProfileCover } from './ProfileCover';
import { Avatar, AvatarEditor } from './ProfileAvatar';
import { messagesHref } from './DirectMessages';
import { contactDraft, contactPayload } from './profileContacts';
import { ContactEditor, ProfileContacts, contactErrors } from './ProfileContactPanel';
import type {
  ResearchActivity,
  ResearchContribution,
  ResearcherDirectory,
  ResearchNetwork,
  ResearcherProfile,
  ResearchProjectSummary,
  ResearchPage,
} from '../researchProjectTypes';
import { locale, localeTag, t } from '../i18n';
import { loginHref, researchContextHref } from '../shared';
import { RichProse } from './richText';
import { CollaborationInbox } from './collaborationFlow';
import { withPeopleReturn } from './researchPeopleReturn';
import {
  api,
  base,
  enc,
  Empty,
  ErrorBox,
  errorText,
  Field,
  FollowButton,
  libraryHref,
  MutationState,
  nameOf,
  Panel,
  personHref,
  Search,
  stamp,
  Tags,
  theoremHref,
  tx,
  useMutation,
  useResource,
  words,
  type Item,
  type Items,
  type ResearchContext,
} from './researchShared';

type ProfileView = ResearcherProfile & {
  following?: boolean;
  network?: ResearchNetwork;
  projects: ResearchProjectSummary[];
  contributions: ResearchContribution[];
};
type FeedEvent = Omit<ResearchActivity, 'projectId'> & {
  projectId?: string;
  assetId?: string;
  assetVersion?: string;
  read?: boolean;
};
function eventHref(event: FeedEvent | ResearchContribution, section: string, search = location.search) {
  if (event.assetId) return libraryHref(event.assetId, event.assetVersion);
  if (!event.projectId) return;
  const href = theoremHref(event.projectId, event.runId, {
    feedbackId: event.feedbackId,
    statementVersionId: event.statementVersionId,
  });
  return withPeopleReturn(
    `${href}${event.statementVersionId && !event.feedbackId ? '#statement-versions' : ''}`,
    `${location.pathname}${search}#${section}`,
  );
}
function peoplePageHref(query: string, field: string, offset: number, id?: string) {
  const parameters = new URLSearchParams();
  if (id) parameters.set('id', id);
  if (query) parameters.set('q', query);
  if (field) parameters.set('field', field);
  if (offset) parameters.set('offset', String(offset));
  const search = parameters.toString();
  return researchContextHref(`people.html${search ? `?${search}` : ''}`, location.search);
}

function revealProfileEditor() {
  const panel = document.getElementById('profile-management'),
    details = panel?.querySelector('details');
  if (details) details.open = true;
  requestAnimationFrame(() => {
    panel?.scrollIntoView({ block: 'start' });
    panel?.querySelector<HTMLInputElement>('input:not([type=file],[type=range])')?.focus({ preventScroll: true });
  });
}

export function PeoplePage({ context }: { context: ResearchContext }) {
  const parameters = new URLSearchParams(location.search),
    selected =
      parameters.get('id') ??
      (parameters.get('editProfile') === '1' && context.session.authenticated
        ? (context.session.researcherId ?? '')
        : '');
  const [query, setQuery] = useState(parameters.get('q') ?? ''),
    [field, setField] = useState(parameters.get('field') ?? ''),
    [offset, setOffset] = useState(() => {
      const value = Number(parameters.get('offset'));
      return Number.isSafeInteger(value) && value >= 0 ? value : 0;
    });
  const [queryDraft, setQueryDraft] = useState(query);
  const directory = useResource<ResearcherDirectory>(
    selected ? undefined : `${base}/people?q=${enc(query)}&field=${enc(field)}&offset=${offset}&limit=12`,
  );
  const profile = useResource<Item<ProfileView>>(selected ? `${base}/people/${enc(selected)}` : undefined);
  const emptyDirectory =
    !selected && Boolean(directory.data && !directory.data.items.length && !query && !field && offset === 0);
  const own = Boolean(selected && selected === context.session.researcherId);
  const directoryHref = peoplePageHref(query, field, offset),
    ownId = context.session.researcherId;
  const updateDirectory = (nextQuery: string, nextField: string, nextOffset: number) => {
    const nextPage = nextQuery !== query || nextField !== field ? 0 : nextOffset;
    setQuery(nextQuery);
    setQueryDraft(nextQuery);
    setField(nextField);
    setOffset(nextPage);
    history.replaceState(null, '', peoplePageHref(nextQuery, nextField, nextPage));
  };
  const editProfileHref = ownId
    ? `${peoplePageHref(query, field, offset, ownId)}#profile-management`
    : loginHref(`${directoryHref}${directoryHref.includes('?') ? '&' : '?'}editProfile=1#profile-management`);
  return (
    <>
      {selected ? (
        <nav class="member-breadcrumb" aria-label={tx('成员导航', 'Member navigation')}>
          <a href={directoryHref}>
            <Icon name="arrow-left" />
            {tx('返回社区成员', 'Back to members')}
          </a>
          {!own && ownId && <a href={peoplePageHref(query, field, offset, ownId)}>{tx('我的主页', 'My profile')}</a>}
          {own && (
            <a href={researchContextHref('library.html?mine=1&type=agent', location.search)}>
              {tx('我的 Agent 与 Skill', 'My agents and skills')}
              <Icon name="arrow-up-right" />
            </a>
          )}
        </nav>
      ) : (
        <div class="research-heading">
          <div>
            <h1>{tx('社区成员', 'Members')}</h1>
            <p>
              {emptyDirectory
                ? tx(
                    '公开个人资料后，同行可在此按姓名、简介或研究领域找到你。',
                    'Publish your profile so peers can find you here by name, biography or field.',
                  )
                : tx(
                    '按姓名、简介或研究领域查找同行，了解他们的研究。',
                    'Find members by name, bio or field and explore their research.',
                  )}
            </p>
          </div>
          <div class="research-heading-actions">
            <a
              class="button"
              href={
                context.session.authenticated && ownId
                  ? peoplePageHref(query, field, offset, ownId)
                  : loginHref(location.pathname + location.search + location.hash)
              }
            >
              {context.session.authenticated && ownId
                ? tx('我的主页', 'My profile')
                : tx('登录参与研究', 'Sign in to collaborate')}
            </a>
            {context.session.authenticated && (
              <a class="button" href={researchContextHref('library.html?mine=1&type=agent', location.search)}>
                {tx('我的 Agent 与 Skill', 'My agents and skills')}
              </a>
            )}
          </div>
        </div>
      )}
      {!selected ? (
        <section class="research-discovery research-page-section" aria-label={tx('成员目录', 'Member directory')}>
          <div class="research-directory-toolbar" hidden={emptyDirectory}>
            <Search
              label={tx('姓名、简介或领域', 'Name, biography or field')}
              value={queryDraft}
              onInput={setQueryDraft}
              onSearch={value => updateDirectory(value, field, 0)}
            />
            <label class="research-field research-people-field-input">
              <span>{tx('按研究领域筛选', 'Filter by research field')}</span>
              <input
                value={field}
                list="research-directory-fields"
                onInput={event => updateDirectory(queryDraft.trim(), event.currentTarget.value, 0)}
                placeholder={tx('选择或输入研究领域', 'Choose or enter a research field')}
              />
              <datalist id="research-directory-fields">
                {directory.data?.fields?.map(value => (
                  <option key={value} value={value} />
                ))}
              </datalist>
            </label>
          </div>
          <ErrorBox message={directory.error} />
          {directory.loading && (
            <p class="research-status" role="status">
              {tx('正在读取…', 'Loading…')}
            </p>
          )}
          <ul class="research-directory-grid">
            {directory.data?.items.map(person => {
              const href = peoplePageHref(query, field, offset, person.id);
              return (
                <li class="research-directory-card" key={person.id}>
                  <div class="research-person">
                    <Avatar person={person} />
                    <h2 class="research-card-heading">
                      <a href={href}>{person.displayName}</a>
                    </h2>
                  </div>
                  {person.fields.length ? (
                    <PeopleFields
                      fields={person.fields}
                      onSelect={value => updateDirectory(queryDraft.trim(), value, 0)}
                    />
                  ) : (
                    <p class="research-status">{tx('尚未填写研究领域', 'No fields listed')}</p>
                  )}
                  <div class="research-card-description">
                    <RichProse text={person.bio || tx('尚未填写简介。', 'No biography yet.')} />
                  </div>
                  {person.research && (
                    <div class="research-person-work" data-person-research={person.id}>
                      <p class="research-status">
                        {tx(
                          `${person.research.projectCount} 项研究 · ${person.research.contributionCount} 项贡献`,
                          `${person.research.projectCount} projects · ${person.research.contributionCount} contributions`,
                        )}
                      </p>
                      {person.research.latestProject && (
                        <a href={theoremHref(person.research.latestProject.id)}>
                          {tx('最近研究：', 'Latest project: ')}
                          {person.research.latestProject.title}
                        </a>
                      )}
                      {person.research.latestContribution && (
                        <p>
                          {tx('最近贡献：', 'Latest contribution: ')}
                          {person.research.latestContribution.summary}
                        </p>
                      )}
                      {!person.research.projectCount && !person.research.contributionCount && (
                        <p class="research-status">
                          {tx('暂无可见研究或贡献记录。', 'No visible projects or contributions yet.')}
                        </p>
                      )}
                    </div>
                  )}
                  <a class="research-inline-link" href={href}>
                    {tx('查看主页', 'View profile')} →
                  </a>
                </li>
              );
            })}
          </ul>
          {directory.data && !directory.data.items.length && (
            <div data-people-empty>
              <Empty>
                {query || field || offset > 0
                  ? tx(
                      '没有匹配的成员。可以清除筛选后重新查找。',
                      'No matching members. Clear the filters to try again.',
                    )
                  : tx(
                      '还没有成员公开个人资料。完善并公开你的资料，让同行找到你。',
                      'No public profiles yet. Complete and publish your profile so others can find you.',
                    )}
              </Empty>
              <div class="research-actions">
                {(query || field || offset > 0) && (
                  <button class="button" type="button" data-people-reset onClick={() => updateDirectory('', '', 0)}>
                    {tx('清除筛选', 'Clear filters')}
                  </button>
                )}
                <a class="button" href={editProfileHref}>
                  {context.session.authenticated
                    ? tx('完善我的资料', 'Complete my profile')
                    : tx('登录完善资料', 'Sign in to complete your profile')}
                </a>
              </div>
            </div>
          )}
          <div class="research-actions">
            {offset > 0 && (
              <button
                type="button"
                class="text-button"
                onClick={() => updateDirectory(queryDraft.trim(), field, Math.max(0, offset - 12))}
              >
                {tx('上一页', 'Previous')}
              </button>
            )}
            {directory.data?.nextOffset !== undefined && (
              <button
                type="button"
                class="text-button"
                onClick={() => updateDirectory(queryDraft.trim(), field, directory.data!.nextOffset!)}
              >
                {tx('下一页', 'Next')}
              </button>
            )}
          </div>
        </section>
      ) : (
        <div class="research-content">
          <ErrorBox message={profile.error} />
          {profile.data ? (
            <Profile key={selected} profile={profile.data.item} own={own} context={context} refresh={profile.refresh} />
          ) : (
            !profile.error && (
              <Panel title={tx('成员主页', 'Member profile')}>
                <Empty>{tx('正在读取资料…', 'Loading profile…')}</Empty>
              </Panel>
            )
          )}
        </div>
      )}
    </>
  );
}

function PeopleFields({ fields, onSelect }: { fields: string[]; onSelect?: (field: string) => void }) {
  return (
    <div class="research-chips">
      {fields.map(value =>
        onSelect ? (
          <button
            key={value}
            type="button"
            class="research-chip research-field-choice"
            data-people-field={value}
            onClick={() => onSelect(value)}
          >
            {value}
          </button>
        ) : (
          <a
            key={value}
            class="research-chip research-field-choice"
            data-people-field={value}
            href={peoplePageHref('', value, 0)}
          >
            {value}
          </a>
        ),
      )}
    </div>
  );
}

function ProfileLink({ id }: { id: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const link = new URL('people.html', location.href);
  link.search = new URLSearchParams({ id, lang: locale }).toString();
  const label = tx('复制主页链接', 'Copy profile link');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), 2200);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link.href);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  return (
    <div class="profile-share">
      <button type="button" onClick={copy} title={label} aria-label={label}>
        <Icon name={state === 'copied' ? 'check' : 'copy'} />
      </button>
      {state === 'copied' && <span role="status">{tx('链接已复制', 'Link copied')}</span>}
      {state === 'manual' && (
        <input
          readOnly
          autoFocus
          aria-label={label}
          value={link.href}
          onFocus={e => e.currentTarget.select()}
          onBlur={() => setState('idle')}
        />
      )}
    </div>
  );
}

function revealMemberSection(id: string) {
  requestAnimationFrame(() => {
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'start' });
  });
}

function Profile({
  profile,
  own,
  context,
  refresh,
}: {
  profile: ProfileView;
  own: boolean;
  context: ResearchContext;
  refresh: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const selfId = context.session.researcherId;
  const canFollow = context.session.authenticated;
  const name = profile.displayName.trim() || (own ? tx('我的主页', 'My profile') : tx('社区成员', 'Member'));
  const network = profile.network ?? { following: [], followers: [], stars: [] };
  const [section, setSection] = useState(location.hash.slice(1));
  const connections = section === 'followers' || section === 'following' ? section : undefined;
  const view = section === 'research-projects' || section === 'stars' ? section : 'overview';
  const overview = view === 'overview' && !connections;
  const archives = linkedProofs(profile.links);
  const proofCount = archives.reduce((count, group) => count + group.records.length, 0);
  const hasArchive = proofCount > 0;
  const showHistory = !hasArchive || profile.contributions.length > 0 || section === 'research-contributions';
  const [peerId, setPeerId] = useState('');
  useEffect(() => {
    const change = () => setSection(location.hash.slice(1));
    const refreshWhenVisible = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener('hashchange', change);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('hashchange', change);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refresh]);
  useEffect(() => {
    if (section !== 'research-projects') setPeerId('');
    if (own && section === 'profile-management') revealProfileEditor();
    else if (section && (!overview || section === 'overview')) {
      document.getElementById('member-tabs')?.scrollIntoView({ block: window.innerWidth <= 760 ? 'start' : 'nearest' });
    } else if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' });
  }, [own, profile.id, section, overview]);
  const projects = useMemo(
    () => [...profile.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [profile.projects],
  );
  const peers = useMemo(() => projectCollaborators(projects, profile.id), [projects, profile.id]);
  const [period, setPeriod] = useState<ActivityRange>();
  const [projectFilter, setProjectFilter] = useState('');
  const peer = peers.find(item => item.id === peerId);
  const activeProject = projects.find(project => project.id === projectFilter);
  function clearScope() {
    setPeriod(undefined);
    setProjectFilter('');
  }
  function showProjectRecords(id: string) {
    setPeriod(undefined);
    setProjectFilter(id);
    location.hash = 'research-contributions';
    revealMemberSection('research-contributions');
  }
  function selectPeriod(range?: ActivityRange) {
    setPeriod(range);
    if (range) {
      setProjectFilter('');
      revealMemberSection('research-contributions');
    }
  }
  const signIn = loginHref(location.pathname + location.search + location.hash);
  return (
    <div class="member-profile">
      <header class="member-head">
        <div class="cover-preview">
          <ProfileCover cover={profile.cover} />
          {own && (
            <button
              type="button"
              class="cover-change"
              onClick={() => {
                location.hash = 'profile-management';
                revealProfileEditor();
                document.getElementById('profile-cover-file')?.click();
              }}
            >
              <Icon name="image" />
              {profile.cover ? tx('更换背景', 'Change cover') : tx('上传背景', 'Upload cover')}
            </button>
          )}
        </div>
        <div class="member-heading">
          <div class="member-identity">
            <Avatar person={profile} large />
            <div>
              <div class="member-name-row">
                <h1 id="member-name">{name}</h1>
                {profile.visibility === 'public' && <ProfileLink id={profile.id} />}
              </div>
              <div class="member-meta">
                <nav class="member-social" aria-label={tx('关注关系', 'Connections')}>
                  <Icon name="users" />
                  <a href="#followers" aria-current={connections === 'followers' ? 'page' : undefined}>
                    <b>{network.followers.length}</b> {tx('关注者', 'Followers')}
                  </a>
                  <span>·</span>
                  <a href="#following" aria-current={connections === 'following' ? 'page' : undefined}>
                    <b>{network.following.length}</b> {tx('正在关注', 'Following')}
                  </a>
                </nav>
                {own && (
                  <span class="member-visibility">
                    <Icon name={profile.visibility === 'public' ? 'globe' : 'eye-off'} />
                    {nameOf(profile.visibility)}
                  </span>
                )}
                {!own && profile.createdAt && (
                  <span class="member-visibility member-joined">
                    {tx('加入于 ', 'Joined ')}
                    {new Date(profile.createdAt).toLocaleDateString(localeTag, { month: 'short', year: 'numeric' })}
                  </span>
                )}
              </div>
            </div>
          </div>{' '}
          {own ? (
            <a class="button member-edit" href="#profile-management" onClick={revealProfileEditor}>
              <Icon name="square-pen" />
              {profile.displayName ? tx('编辑资料', 'Edit profile') : tx('完善我的资料', 'Complete my profile')}
            </a>
          ) : (
            <div class="research-profile-actions">
              {canFollow ? (
                <FollowButton kind="person" id={profile.id} initial={profile.following} onChange={refresh} />
              ) : (
                <a class="button" href={signIn}>
                  {tx('登录后关注', 'Sign in to follow')}
                </a>
              )}
              <a class="button" href={canFollow ? messagesHref(profile.id) : loginHref(messagesHref(profile.id))}>
                <Icon name="mail" />
                {tx('发私信', 'Message')}
              </a>
              {canFollow && selfId ? (
                <button
                  class="button"
                  type="button"
                  data-add-researcher={profile.id}
                  aria-expanded={adding}
                  onClick={() => setAdding(value => !value)}
                >
                  <Icon name="users" />
                  {tx('邀请协作', 'Collaborate')}
                </button>
              ) : (
                <a class="button" href={signIn}>
                  {tx('登录后协作', 'Sign in to add to a theorem')}
                </a>
              )}
            </div>
          )}
          {adding && canFollow && selfId && <ProjectPicker selfId={selfId} researcherId={profile.id} />}
        </div>
      </header>
      <aside class="member-bio" aria-labelledby="member-name">
        <h2 class="member-about">{tx('个人简介', 'About')}</h2>
        {profile.bio ? (
          <div class="member-intro">
            <RichProse text={profile.bio} />
          </div>
        ) : (
          <p class="member-intro">
            {own
              ? tx(
                  '介绍你的研究方向、正在思考的问题和希望参与的合作。',
                  'Introduce your research interests, current questions and collaboration ideas.',
                )
              : tx('尚未填写简介。', 'No biography yet.')}
          </p>
        )}
        {profile.fields.length > 0 && <PeopleFields fields={profile.fields} />}
        <ProfileContacts profile={profile} />
        <Collaborators
          peers={peers}
          onChoose={item => {
            setPeerId(item.id);
            location.hash = 'research-projects';
            revealMemberSection('research-projects');
          }}
        />
        <nav class="member-nav" aria-label={tx('主页内容', 'Profile sections')}>
          {hasArchive && (
            <a href="#profile-proofs">
              <Icon name="circle-check" />
              {tx('研究成果', 'Results')}
              <span>{proofCount}</span>
            </a>
          )}
          {showHistory && (
            <a href="#research-contributions" onClick={clearScope}>
              <Icon name="activity" />
              {tx('研究贡献', 'Contributions')}
              <span>{profile.contributions.length}</span>
            </a>
          )}
          {own && (
            <>
              <a href="#profile-updates">
                <Icon name="bell" />
                {tx('协作事项', 'Personal inbox')}
              </a>
              <a href="#research-feed">
                <Icon name="users" />
                {tx('同行动态', 'Following feed')}
              </a>
            </>
          )}
        </nav>
      </aside>
      <div class="member-main">
        <nav id="member-tabs" class="member-tabs" aria-label={tx('个人主页', 'Profile')}>
          <a href="#overview" aria-current={overview ? 'page' : undefined}>
            <Icon name="activity" />
            {tx('概览', 'Overview')}
          </a>
          <a
            href="#research-projects"
            onClick={() => setPeerId('')}
            aria-current={view === 'research-projects' ? 'page' : undefined}
          >
            <Icon name="book-open" />
            {tx('仓库', 'Repositories')} <span>{projects.length}</span>
          </a>
          <a href="#stars" aria-current={view === 'stars' ? 'page' : undefined}>
            <Icon name="star" />
            Stars <span>{network.stars.length}</span>
          </a>
          <a
            class="mobile-contributions"
            href={showHistory ? '#research-contributions' : '#profile-proofs'}
            onClick={clearScope}
          >
            {showHistory ? tx('贡献', 'Activity') : tx('成果', 'Results')}
          </a>
        </nav>
        {connections && (
          <section class="profile-connections" aria-labelledby="connections-heading">
            <h2 id="connections-heading">
              {connections === 'followers' ? tx('关注者', 'Followers') : tx('正在关注', 'Following')}
            </h2>
            {!network[connections].length && <Empty>{tx('暂无可见成员。', 'No visible members yet.')}</Empty>}
            {network[connections].map(person => (
              <div class="profile-connection" key={person.id}>
                <a href={personHref(person.id)}>
                  <Avatar person={person} />
                  <span>
                    <strong>{person.displayName}</strong>
                    <small>{person.fields.join(' · ')}</small>
                  </span>
                </a>
                {canFollow && selfId !== person.id && (
                  <FollowButton kind="person" id={person.id} initial={person.following} onChange={refresh} />
                )}
              </div>
            ))}
          </section>
        )}
        {overview && hasArchive && <ProfileProofs groups={archives} total={proofCount} />}
        {!connections && (!overview || !hasArchive || projects.length > 0) && (
          <ProfileProjects
            key={view + peerId}
            projects={view === 'stars' ? network.stars : projects}
            records={profile.contributions}
            personId={profile.id}
            peer={peer}
            clearPeer={() => setPeerId('')}
            view={view}
            own={own}
            authenticated={canFollow}
            refresh={refresh}
            showRecords={showProjectRecords}
          />
        )}
        {overview && showHistory && (
          <ActivityCalendar records={profile.contributions} selected={period} onSelect={selectPeriod} />
        )}
        {overview && own && (
          <section id="profile-updates" data-own-research-overview>
            <CollaborationInbox context={context} />
          </section>
        )}
        {overview && showHistory && (
          <ResearchHistory
            key={activeProject?.id ?? (period ? `${period.start}-${period.end}` : 'all')}
            profile={profile}
            own={own}
            project={activeProject}
            selected={period}
            clearScope={clearScope}
          />
        )}
        {own && (
          <div class="member-settings" hidden={!overview}>
            <Panel id="profile-management" title={tx('资料设置', 'Profile settings')}>
              <details>
                <summary>{tx('编辑我的资料', 'Edit my profile')}</summary>
                <ProfileEditor profile={profile} refresh={refresh} />
              </details>
            </Panel>
            {overview && <Feed />}
          </div>
        )}
      </div>
    </div>
  );
}

const periodFormat = new Intl.DateTimeFormat(localeTag, { dateStyle: 'medium' });

function periodLabel({ start, end }: ActivityRange) {
  return periodFormat.formatRange(dayDate(start), dayDate(end));
}

function ActivityCalendar({
  records,
  selected,
  onSelect,
}: {
  records: ResearchContribution[];
  selected?: ActivityRange;
  onSelect: (period?: ActivityRange) => void;
}) {
  const [duration, setDuration] = useState(() => (matchMedia('(max-width: 640px)').matches ? 90 : 365));
  const [hovered, setHovered] = useState<number>();
  const scroll = useRef<HTMLDivElement>(null);
  const today = calendarDay(new Date());
  const calendar = useMemo(() => contributionCalendar(records, today, duration), [records, today, duration]);
  const active = calendar.days.filter(item => item.count);
  const selectedDay = selected && selected.start === selected.end ? selected.start : undefined;
  const tabDay = selectedDay ?? active.at(-1)?.day;
  const month = useMemo(() => new Intl.DateTimeFormat(localeTag, { month: 'short' }), []);
  const labelFor = (date: string, count: number) => {
    return tx(`${date} · ${count} 次贡献`, `${date} · ${count} ${count === 1 ? 'contribution' : 'contributions'}`);
  };
  const preview = calendar.days.find(item => item.day === (hovered ?? selectedDay));
  const selectedMonth = calendar.months.find(item => item.start === selected?.start && item.end === selected.end);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [duration]);
  return (
    <section class="profile-activity" id="research-activity" tabIndex={-1} aria-labelledby="activity-heading">
      <header class="profile-section-title">
        <h2 id="activity-heading">{tx('研究活跃度', 'Research activity')}</h2>
        <select
          aria-label={tx('统计范围', 'Activity period')}
          value={duration}
          onChange={e => {
            setDuration(Number(e.currentTarget.value));
            setHovered(undefined);
            onSelect();
          }}
        >
          <option value={365}>{tx('近一年', 'Past year')}</option>
          <option value={180}>{tx('近 180 天', 'Past 180 days')}</option>
          <option value={90}>{tx('近 90 天', 'Past 90 days')}</option>
        </select>
      </header>
      <dl class="profile-metrics">
        <div>
          <dt>{tx('贡献次数', 'Contributions')}</dt>
          <dd>{calendar.total}</dd>
        </div>
        <div>
          <dt>{tx('活跃天数', 'Active days')}</dt>
          <dd>{calendar.activeDays}</dd>
        </div>
        <div>
          <dt>{tx('参与项目', 'Projects contributed to')}</dt>
          <dd>{calendar.projectCount}</dd>
        </div>
        <div>
          <dt>{tx('最长连续活跃', 'Longest streak')}</dt>
          <dd>
            {calendar.longest}
            <small>{tx(' 天', calendar.longest === 1 ? ' day' : ' days')}</small>
          </dd>
        </div>
      </dl>
      <div class="activity-plot">
        <div class="activity-weekdays" aria-hidden="true">
          {[tx('一', 'Mon'), tx('三', 'Wed'), tx('五', 'Fri'), tx('日', 'Sun')].map(day => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div class="activity-scroll" ref={scroll}>
          <div
            class="activity-grid"
            style={{ '--weeks': calendar.weeks }}
            onMouseLeave={() => setHovered(undefined)}
            onBlur={() => setHovered(undefined)}
            onKeyDown={event => {
              const offset = { ArrowRight: 7, ArrowLeft: -7, ArrowUp: -1, ArrowDown: 1 }[event.key];
              if (!offset) return;
              event.preventDefault();
              const day = Number((event.target as HTMLElement).dataset.day);
              const next =
                offset > 0
                  ? active.find(item => item.day >= day + offset)
                  : active.findLast(item => item.day <= day + offset);
              if (next) event.currentTarget.querySelector<HTMLButtonElement>(`[data-day="${next.day}"]`)?.focus();
            }}
          >
            {calendar.months.map((range, index) => {
              const { start, week, count } = range;
              if (index === 0 && calendar.months[1]?.week < 3) return null;
              const name = month.format(dayDate(start));
              const label = labelFor(periodLabel(range), count);
              const style = { gridColumn: week + 1, justifySelf: week > calendar.weeks - 3 ? 'end' : 'start' };
              return (
                <button
                  type="button"
                  class="activity-month"
                  key={`month-${start}`}
                  style={style}
                  title={label}
                  aria-label={label}
                  aria-pressed={selectedMonth === range}
                  disabled={!count}
                  onClick={() => onSelect(selectedMonth === range ? undefined : range)}
                >
                  {name}
                </button>
              );
            })}
            {calendar.days.map(({ day, count, week, row }) => {
              const style = { gridColumn: week + 1, gridRow: row + 2 };
              const label = labelFor(periodFormat.format(dayDate(day)), count);
              return count ? (
                <button
                  key={day}
                  class="activity-day"
                  type="button"
                  style={style}
                  title={label}
                  aria-label={label}
                  data-level={Math.min(count, 4)}
                  data-day={day}
                  tabIndex={day === tabDay ? 0 : -1}
                  aria-pressed={selectedDay === day}
                  onClick={() => onSelect(selectedDay === day ? undefined : { start: day, end: day })}
                  onFocus={() => setHovered(day)}
                  onMouseEnter={() => setHovered(day)}
                />
              ) : (
                <span key={day} class="activity-day" style={style} title={label} onMouseEnter={() => setHovered(day)} />
              );
            })}
          </div>
        </div>
      </div>
      <div class="activity-caption">
        <span>
          {preview
            ? labelFor(periodFormat.format(dayDate(preview.day)), preview.count)
            : selectedMonth
              ? labelFor(periodLabel(selectedMonth), selectedMonth.count)
              : calendar.total
                ? tx('选择月份或日期查看贡献', 'Select a month or day to view contributions')
                : tx('这段时间暂无贡献', 'No contributions in this period')}
        </span>
        <div class="activity-scale" aria-hidden="true">
          {tx('少', 'Less')}
          {[0, 1, 2, 3, 4].map(level => (
            <i key={level} class="activity-day" data-level={level} />
          ))}
          {tx('多', 'More')}
        </div>
      </div>
    </section>
  );
}

function contributionKind(kind: string) {
  switch (kind) {
    case 'problem':
      return tx('提出问题', 'Problem');
    case 'formalization':
      return tx('形式化陈述', 'Formalization');
    case 'candidate-checked':
      return tx('候选验证', 'Candidate check');
    case 'published-mathematics':
      return tx('发布数学成果', 'Math publication');
    case 'published-agent':
      return tx('发布 Agent', 'Agent publication');
    case 'published-skill':
      return tx('发布 Skill', 'Skill publication');
    default:
      return nameOf(kind);
  }
}

function ResearchHistory({
  profile,
  own,
  project,
  selected,
  clearScope,
}: {
  profile: ProfileView;
  own: boolean;
  project?: ResearchProjectSummary;
  selected?: ActivityRange;
  clearScope: () => void;
}) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [limit, setLimit] = useState(5);
  const projects = useMemo(() => new Map(profile.projects.map(item => [item.id, item.title])), [profile.projects]);
  const records = useMemo(() => {
    return profile.contributions
      .filter(item => {
        if (project) return item.projectId === project.id;
        if (!selected) return true;
        const day = calendarDay(new Date(item.createdAt));
        return day >= selected.start && day <= selected.end;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [profile.contributions, project, selected]);
  const kinds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of records) counts.set(entry.kind, (counts.get(entry.kind) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [records]);
  const term = query.trim().toLocaleLowerCase();
  const filtered = records.filter(entry => {
    if (kind && entry.kind !== kind) return false;
    return (
      !term ||
      [entry.summary, projects.get(entry.projectId ?? ''), contributionKind(entry.kind), ...entry.evidenceRefs]
        .join(' ')
        .toLocaleLowerCase()
        .includes(term)
    );
  });
  const scope = project?.title ?? (selected && periodLabel(selected));
  return (
    <section id="research-contributions" tabIndex={-1} class="profile-history" aria-labelledby="contribution-heading">
      <header class="profile-section-title">
        <h2 id="contribution-heading">
          {tx('研究贡献', 'Research contributions')}
          <span aria-live="polite">{filtered.length}</span>
        </h2>
        {!!records.length && (
          <div class="member-filters">
            <input
              type="search"
              value={query}
              onInput={e => {
                setQuery(e.currentTarget.value);
                setLimit(5);
              }}
              aria-label={tx('搜索贡献', 'Search contributions')}
              placeholder={tx('搜索贡献或项目', 'Search contributions')}
            />
            {kinds.length > 1 && (
              <select
                aria-label={tx('筛选贡献类型', 'Filter by contribution type')}
                value={kind}
                onChange={e => {
                  setKind(e.currentTarget.value);
                  setLimit(5);
                }}
              >
                <option value="">{tx('全部类型', 'All types')}</option>
                {kinds.map(([value, count]) => (
                  <option key={value} value={value}>
                    {contributionKind(value)} ({count})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </header>
      {scope && (
        <div class="profile-scope">
          <button
            class="profile-clear"
            type="button"
            onClick={clearScope}
            title={tx('查看全部贡献', 'Show all contributions')}
          >
            {scope} <Icon name="x" />
          </button>
          <a href={project ? '#research-projects' : '#research-activity'}>
            <Icon name="arrow-up" />
            {project ? tx('返回项目', 'Back to projects') : tx('返回日历', 'Back to calendar')}
          </a>
        </div>
      )}
      {filtered.slice(0, limit).map(item => {
        const href = eventHref(item, 'research-contributions');
        const projectTitle = item.projectId && projects.get(item.projectId);
        const icon = item.assetId
          ? 'book-open'
          : item.kind === 'discussion'
            ? 'message-square'
            : item.kind === 'problem'
              ? 'git-branch'
              : 'file-pen';
        return (
          <article class="profile-record" key={item.id}>
            <span class="profile-record-icon">
              <Icon name={icon} />
            </span>
            <div>
              <header>
                <span>{contributionKind(item.kind)}</span>
                <time dateTime={item.createdAt}>{stamp(item.createdAt)}</time>
              </header>
              {href ? (
                <a data-research-contribution={item.id} href={href} title={item.summary}>
                  {projectTitle || item.summary}
                  <Icon name="arrow-up-right" />
                </a>
              ) : (
                <p>{item.summary}</p>
              )}
              {projectTitle && item.summary !== projectTitle && <p>{item.summary}</p>}
              {item.evidenceRefs.length > 0 && <Tags values={item.evidenceRefs} />}
            </div>
          </article>
        );
      })}
      {filtered.length > limit && (
        <button type="button" class="button profile-more" onClick={() => setLimit(n => n + 10)}>
          {tx('加载更多贡献', 'Load more contributions')}
          <Icon name="chevron-down" />
        </button>
      )}
      {!filtered.length &&
        (records.length ? (
          <div class="profile-no-results">
            {tx('没有匹配的贡献。', 'No matching contributions.')}{' '}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setKind('');
                setLimit(5);
              }}
            >
              {tx('清除筛选', 'Clear filters')}
            </button>
          </div>
        ) : (
          <Empty>
            {own
              ? tx(
                  '提出问题、修订陈述或参与讨论后，你的贡献会显示在这里。',
                  'Create a problem, revise a statement or join a discussion to start your history.',
                )
              : tx('暂无可见贡献。', 'No visible contributions yet.')}
          </Empty>
        ))}
    </section>
  );
}

function ProjectPicker({ selfId, researcherId }: { selfId: string; researcherId: string }) {
  const [projects, setProjects] = useState<ResearchProjectSummary[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [selected, setSelected] = useState(''),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    void (async () => {
      const found: ResearchProjectSummary[] = [];
      let offset: number | undefined = 0;
      while (offset !== undefined) {
        const page: ResearchPage<ResearchProjectSummary> = await api(
          `${base}/theorems?author=${enc(selfId)}&offset=${offset}&limit=100`,
        );
        if (!live) return;
        found.push(...page.items.filter(project => project.permissions.manage));
        offset = page.nextOffset;
      }
      if (live) {
        setProjects(found);
        setLoading(false);
      }
    })().catch(cause => {
      if (live) {
        setError(errorText(cause));
        setLoading(false);
      }
    });
    return () => {
      live = false;
    };
  }, [selfId, revision]);
  return (
    <form
      class="research-project-picker"
      data-researcher-project-picker
      onSubmit={event => {
        event.preventDefault();
        if (projects.some(project => project.id === selected))
          location.assign(`${theoremHref(selected)}&addResearcher=${enc(researcherId)}#research-members`);
      }}
    >
      <ErrorBox message={error} />
      {error && (
        <button class="text-button" type="button" onClick={() => setRevision(value => value + 1)}>
          {tx('重新读取我的题目', 'Reload my theorems')}
        </button>
      )}
      {loading && (
        <p class="research-status" role="status">
          {tx('正在读取我管理的题目…', 'Loading theorems I manage…')}
        </p>
      )}
      {!loading &&
        !error &&
        (projects.length ? (
          <>
            <label class="research-field">
              <span>{tx('选择我管理的题目', 'Choose a theorem I manage')}</span>
              <select value={selected} onChange={event => setSelected(event.currentTarget.value)} required>
                <option value="">{tx('选择题目', 'Select a theorem')}</option>
                {projects.map(project => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
            </label>
            <p class="research-field-note">
              {tx(
                '这里只预填成员，保存后才会加入题目。',
                'This only prefills the member form. Save there to add the collaborator.',
              )}
            </p>
            <button class="button" type="submit" disabled={!selected}>
              {tx('前往成员表单', 'Open member form')}
            </button>
          </>
        ) : (
          <p class="research-status">
            {tx('还没有可管理的题目。', 'You have no theorems to manage yet.')}{' '}
            <a
              href={researchContextHref(
                `theorems.html?${new URLSearchParams({ collection: 'research', create: '1', addResearcher: researcherId })}`,
                location.search,
              )}
            >
              {tx('创建题目', 'Create a theorem')} →
            </a>
          </p>
        ))}
    </form>
  );
}

function ProfileEditor({ profile, refresh }: { profile: ProfileView; refresh: () => void }) {
  const [draft, setDraft] = useState<ResearcherProfile>(profile),
    action = useMutation();
  const [fields, setFields] = useState(profile.fields.join(', '));
  const [contacts, setContacts] = useState(() => contactDraft(profile));
  const [contactError, setContactError] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const imageBusy = avatarBusy || coverBusy;
  const coverChanged = profile.cover?.image !== draft.cover?.image || profile.cover?.position !== draft.cover?.position;
  const imageChanged = coverChanged || profile.avatar !== draft.avatar;
  const update = <K extends keyof ResearcherProfile>(key: K, value: ResearcherProfile[K]) =>
    setDraft(previous => ({ ...previous, [key]: value }));
  const newer = profile.revision > draft.revision;
  const keepEditing = () => {
    const alreadySaved =
      profile.displayName === draft.displayName.trim() &&
      !imageChanged &&
      profile.bio === draft.bio &&
      profile.visibility === draft.visibility &&
      JSON.stringify(profile.fields) === JSON.stringify(words(fields)) &&
      JSON.stringify(contactPayload(contactDraft(profile))) === JSON.stringify(contactPayload(contacts));
    // The unchanged saved intent can recover its original receipt; replacing a reviewed newer edit is a new submission.
    if (alreadySaved) action.setError('');
    else action.reset();
    setDraft(current => ({ ...current, revision: profile.revision }));
  };
  const save = async () => {
    if (newer || imageBusy) return;
    const payload = contactPayload(contacts);
    if ('error' in payload) {
      action.setMessage('');
      setContactError(contactErrors[payload.error]);
      return;
    }
    await action.run<Item<ResearcherProfile>>(
      'PUT',
      `${base}/profile`,
      {
        displayName: draft.displayName.trim(),
        avatar: draft.avatar ?? null,
        cover: draft.cover ?? null,
        fields: words(fields),
        bio: draft.bio,
        ...payload,
        visibility: draft.visibility,
        expectedRevision: draft.revision,
      },
      result => setDraft(current => ({ ...current, revision: result.item.revision, updatedAt: result.item.updatedAt })),
    );
    refresh();
  };
  return (
    <form
      class="research-form"
      onInput={() => action.setMessage('')}
      onSubmit={event => {
        event.preventDefault();
        void save();
      }}
    >
      <CoverEditor
        cover={draft.cover}
        busy={coverBusy || action.busy}
        setBusy={setCoverBusy}
        change={cover => {
          action.setMessage('');
          update('cover', cover);
        }}
      />
      <AvatarEditor
        person={draft}
        busy={avatarBusy || action.busy}
        setBusy={setAvatarBusy}
        change={avatar => {
          action.setMessage('');
          update('avatar', avatar);
        }}
      />
      <Field
        label={tx('显示名', 'Display name')}
        value={draft.displayName}
        onInput={value => update('displayName', value)}
        required
        maxLength={80}
      />
      <Field
        label={tx('研究领域，用逗号分隔', 'Research fields, separated by commas')}
        value={fields}
        onInput={setFields}
      />
      <Field
        label={tx('简介', 'Biography')}
        value={draft.bio}
        onInput={value => update('bio', value)}
        multiline
        rows={4}
        maxLength={4000}
      />
      <ContactEditor
        value={contacts}
        visible={draft.visibility === 'public'}
        error={contactError}
        change={value => {
          action.setMessage('');
          setContacts(value);
          setContactError('');
        }}
      />
      <label>
        {tx('资料可见范围', 'Profile visibility')}
        <select
          value={draft.visibility}
          onChange={event => update('visibility', event.currentTarget.value as ResearcherProfile['visibility'])}
        >
          <option value="private">{tx('仅自己', 'Private')}</option>
          <option value="public">{tx('公开', 'Public')}</option>
        </select>
      </label>
      {newer && (
        <section class="research-publication" aria-label={t('核对最新资料')}>
          <p class="research-status">{t('资料已在其他页面更新。你的编辑仍保留，请核对后选择如何继续。')}</p>
          <dl class="research-facts">
            {coverChanged && (
              <div>
                <dt>{tx('最新背景', 'Latest cover')}</dt>
                <dd>
                  <ProfileCover cover={profile.cover} />
                </dd>
              </div>
            )}
            {profile.avatar !== draft.avatar && (
              <div>
                <dt>{tx('最新头像', 'Latest avatar')}</dt>
                <dd>
                  <Avatar person={profile} />
                </dd>
              </div>
            )}
            <div>
              <dt>{t('最新显示名')}</dt>
              <dd>{profile.displayName}</dd>
            </div>
            <div>
              <dt>{t('最新研究领域')}</dt>
              <dd>{profile.fields.join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>{t('最新简介')}</dt>
              <dd>{profile.bio || '—'}</dd>
            </div>
            <div>
              <dt>{tx('最新联系方式与链接', 'Latest contact details and links')}</dt>
              <dd>
                {profile.contact?.wechat && (
                  <div>
                    {tx('微信号', 'WeChat ID')} · {profile.contact.wechat}
                  </div>
                )}
                {profile.contact?.email && <div>{profile.contact.email}</div>}
                {profile.links.map((url, index) => {
                  const title = profile.contact?.labels?.[index];
                  return (
                    <div key={index}>
                      {title ? title + ' · ' : ''}
                      {url}
                    </div>
                  );
                })}
                {!profile.contact && !profile.links.length && '—'}
              </dd>
            </div>
            <div>
              <dt>{t('最新可见范围')}</dt>
              <dd>{nameOf(profile.visibility)}</dd>
            </div>
          </dl>
          <div class="research-actions">
            <button class="button" type="button" disabled={action.busy || imageBusy} onClick={keepEditing}>
              {t('已核对，保留我的编辑')}
            </button>
            <button
              class="button"
              type="button"
              disabled={action.busy || imageBusy}
              onClick={() => {
                setDraft(profile);
                setFields(profile.fields.join(', '));
                setContacts(contactDraft(profile));
                setContactError('');
                action.reset();
              }}
            >
              {t('使用最新资料替换当前编辑')}
            </button>
          </div>
          <p class="research-field-note">{t('保留编辑后仍需点击保存，确认提交你的资料。')}</p>
        </section>
      )}
      {action.error && !newer && (
        <button class="text-button" type="button" onClick={refresh}>
          {t('读取最新资料，保留编辑')}
        </button>
      )}
      <div class="profile-save" data-pinned={!newer && (imageChanged || Boolean(action.message))}>
        {!newer && <MutationState action={action} />}
        <button class="button button-primary" type="submit" disabled={action.busy || imageBusy || newer}>
          {action.busy ? tx('正在保存…', 'Saving…') : tx('保存资料', 'Save profile')}
        </button>
      </div>
    </form>
  );
}

function Feed() {
  const [field, setField] = useState(new URLSearchParams(location.search).get('feedField') ?? '');
  const feed = useResource<Items<FeedEvent>>(`${base}/feed?field=${enc(field)}&limit=30`, 15000);
  const source = new URLSearchParams(location.search);
  field ? source.set('feedField', field) : source.delete('feedField');
  return (
    <Panel
      id="research-feed"
      title={tx('同行动态', 'Following feed')}
      note={tx('你关注的数学家和定理的可见更新。', 'Visible updates from mathematicians and theorems you follow.')}
    >
      <Field
        label={tx('按领域筛选', 'Filter by field')}
        value={field}
        onInput={setField}
        placeholder={tx('输入研究领域', 'Enter a research field')}
      />
      <ErrorBox message={feed.error} />
      {feed.data?.items.map(event => (
        <FeedRow key={event.id} event={event} section="research-feed" search={`?${source}`} />
      ))}
      {feed.data && !feed.data.items.length && (
        <Empty>
          {tx(
            '暂时没有动态。关注数学家或定理后，相关进展会出现在这里。',
            'No updates yet. Follow researchers or theorems to see their progress here.',
          )}
        </Empty>
      )}
    </Panel>
  );
}
function FeedRow({ event, section, search }: { event: FeedEvent; section: string; search?: string }) {
  const href = eventHref(event, section, search);
  return (
    <article class="research-event" data-research-feed-event={event.id}>
      <div class="research-item-meta">
        <a href={personHref(event.actor.id)}>{event.actor.displayName}</a>
        <time dateTime={event.createdAt}>{stamp(event.createdAt)}</time>
        {event.read === false && <span class="research-chip">{tx('未读', 'Unread')}</span>}
      </div>
      <p>{href ? <a href={href}>{event.summary}</a> : event.summary}</p>
    </article>
  );
}

import { useEffect, useState } from 'preact/hooks';
import type { GroupSummary, StudyGroup, PracticeOverview } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';
import { playerLink } from './CommunityRatings';
import { ResearchQuestions } from './ResearchQuestions';
import type { OpenProblem } from './openProblems';
import type { Milestone } from './researchTimeline';

type Props = {
  id?: string;
  language: 'zh' | 'en';
  signed: boolean;
  practice?: PracticeOverview;
  questionId?: string;
  source?: OpenProblem;
  citation?: Milestone;
  call: <Result>(route: string, body?: unknown) => Promise<Result>;
  refresh: () => void;
};
const endpoint = '/api/community/groups';
type GroupList = { groups: GroupSummary[]; handle?: string };
const message = (failure: unknown) => localizeMessage((failure as Error).message);

export function CommunityGroups({
  id,
  questionId,
  source,
  citation,
  language,
  signed,
  practice,
  call,
  refresh,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const research = !practice;
  const root = research ? '#research' : '#practice-groups';
  const link = (groupId: string) => `${root}-${groupId}`;
  const origin = source ? `${source.id}${citation ? `@${citation.arxiv}` : ''}` : '';
  const draftLink = (groupId: string) => `${link(groupId)}${origin ? `-from-${origin}` : ''}`;
  const [result, setResult] = useState<StudyGroup | GroupList>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadingError, setLoadingError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (citation && !id && signed) document.querySelector<HTMLElement>('.research-home .study-groups')?.focus();
  }, [citation, id, signed]);
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<{ id: string; digest: string }[]>([]);
  const [start] = useState(() => {
    const date = new Date(Date.now() + 15 * 60000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  useEffect(() => {
    if (!signed || busy) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const path = id ? `${endpoint}/${id}` : endpoint;
        const data = await call<StudyGroup | GroupList>(questionId ? `${path}/questions/${questionId}` : path);
        if (disposed) return;
        if ('groups' in data)
          setResult({ ...data, groups: data.groups.filter(group => !!group.research === research) });
        else if (!!data.research === research) setResult(data);
        else throw new Error(language === 'zh' ? '未找到小组。' : 'Group not found.');
        setLoadingError('');
      } catch (failure) {
        if (disposed) return;
        setResult(undefined);
        setLoadingError(message(failure));
      }
      timer = setTimeout(load, 30000);
    };
    void load();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [signed, busy, call, id, questionId, research, revision]);
  const write = async (body: Record<string, unknown>, target = id, handle?: string) => {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      if (handle) {
        await call('/api/community/profile', { handle });
        refresh();
      }
      const saved = await call<{ id: string; questionId?: string }>(target ? `${endpoint}/${target}` : endpoint, body);
      if (!target || (body.action === 'respond' && body.accept)) location.hash = draftLink(saved.id);
      if (body.action === 'question') location.hash = `${link(saved.id)}-${saved.questionId}`;
      if (body.action === 'leave') location.hash = root;
      setRevision(value => value + 1);
      if (body.action === 'match') location.hash = `#practice-contest-${saved.id}`;
      if (body.action === 'sheet') {
        setPanel('');
        setSelected([]);
        setQuery('');
      }
      return true;
    } catch (failure) {
      setError(message(failure));
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (!signed)
    return (
      <section class="study-groups">
        <p class="community-empty">
          <a
            class="button primary"
            href={loginHref(
              `/community.html?lang=${language}${id ? draftLink(id) : root}${questionId ? `-${questionId}` : ''}`,
            )}
          >
            {research
              ? tx('登录进入研究组', 'Sign in to research groups')
              : tx('登录查看小组', 'Sign in to see your groups')}
          </a>
        </p>
      </section>
    );
  const heading = (
    <div class="lesson-bar">
      {id ? (
        <a href={questionId ? link(id) : source ? `#research-open-${origin}` : root}>
          <Icon name="arrow-left" />
          {questionId
            ? tx('返回研究组', 'Back to group')
            : source
              ? tx('返回开放问题', 'Back to open problem')
              : research
                ? tx('全部研究组', 'Research groups')
                : tx('全部小组', 'All groups')}
        </a>
      ) : (
        <h2>{research ? tx('我的研究组', 'My research groups') : tx('学习小组', 'Study groups')}</h2>
      )}
      <button
        class="community-link"
        title={tx('刷新', 'Refresh')}
        aria-label={tx('刷新小组', 'Refresh groups')}
        disabled={busy}
        onClick={() => setRevision(value => value + 1)}
      >
        <Icon name="refresh-cw" />
      </button>
    </div>
  );
  const notice = (error || loadingError) && (
    <p class="community-notice" role="alert">
      {error || loadingError}
    </p>
  );
  if (!result)
    return (
      <section class="study-groups" tabIndex={-1}>
        {heading}
        {notice || <p role="status">{tx('正在读取小组…', 'Loading groups…')}</p>}
      </section>
    );
  if ('groups' in result)
    return (
      <section class="study-groups" tabIndex={-1}>
        {heading}
        {notice}
        {source && citation && (
          <div class="research-citation" role="status">
            <strong>{tx('待引用文献', 'Selected citation')}</strong>
            <span>
              {citation.authors} · arXiv:{citation.arxiv}
            </span>
            <a href={`#research-open-${source.id}`}>{tx('取消引用', 'Remove citation')}</a>
          </div>
        )}
        <form
          class="lesson-controls group-create"
          onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void write(
              { name: data.get('name'), research: research || undefined },
              undefined,
              String(data.get('handle') ?? ''),
            );
          }}
        >
          {!(result.handle ?? practice?.handle) && (
            <input
              aria-label={tx('公开名称', 'Public handle')}
              placeholder={tx('公开名称', 'Public handle')}
              name="handle"
              required
              minLength={2}
              maxLength={24}
            />
          )}
          <input
            aria-label={research ? tx('研究组名称', 'Research group name') : tx('小组名称', 'Group name')}
            placeholder={research ? tx('研究组名称', 'Research group name') : tx('小组名称', 'Group name')}
            name="name"
            required
            maxLength={64}
          />
          <button class="button primary" disabled={busy}>
            <Icon name="plus" />
            {research ? tx('创建研究组', 'Create research group') : tx('创建小组', 'Create group')}
          </button>
        </form>
        {research && (
          <p class="lesson-meta">
            {tx('仅组员可见 · 邀请确认后生效', 'Members only · Invitations require acceptance')}
          </p>
        )}
        {!result.groups.length && !research && (
          <p class="community-empty">{tx('暂无小组或邀请。', 'No groups or invitations yet.')}</p>
        )}
        {result.groups.map(group => (
          <div class="group-line" key={group.id}>
            {group.role === 'invited' ? (
              <>
                <strong>{group.name}</strong>
                <span class="lesson-meta">
                  {tx('邀请人', 'Invited by')} @{group.host}
                </span>
                <div class="lesson-controls">
                  <button
                    class="button primary"
                    disabled={busy}
                    onClick={() => write({ action: 'respond', accept: true }, group.id)}
                  >
                    <Icon name="check" />
                    {tx('接受邀请', 'Accept invitation')}
                  </button>
                  <button
                    class="community-link"
                    disabled={busy}
                    onClick={() => write({ action: 'respond', accept: false }, group.id)}
                  >
                    {tx('拒绝', 'Decline')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <a href={link(group.id)}>
                  <Icon name="users" /> {group.name}
                </a>
                <span class="lesson-meta">{group.role === 'owner' ? tx('我创建的', 'Owner') : `@${group.host}`}</span>
                {source && (
                  <a href={draftLink(group.id)}>
                    {tx('起草讨论', 'Draft discussion')} <Icon name="arrow-right" />
                  </a>
                )}
              </>
            )}
          </div>
        ))}
      </section>
    );
  const group = result;
  const owner = group.role === 'owner';
  const members = group.members.filter(member => !member.owner);
  const tasks = new Map(practice?.problems.map(problem => [problem.id, problem]));
  const matches = (practice?.problems ?? []).filter(task =>
    `${task.id} ${task.title[language]} ${task.topic[language]} ${task.difficulty}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const toggle = (key: string) => {
    setError('');
    setPanel(panel === key ? '' : key);
  };
  const remove = (member: { id: string; name: string }, pending = false) => (
    <button
      class="community-link"
      disabled={busy}
      onClick={() => {
        if (confirm(tx(`确认移除 ${member.name}？`, `Remove ${member.name}?`)))
          void write({ action: 'remove', member: member.id });
      }}
    >
      {pending ? tx('撤回邀请', 'Revoke') : tx('移除', 'Remove')}
    </button>
  );
  return (
    <section class="study-groups">
      {heading}
      <div class="lesson-bar group-title">
        <h2>{group.name}</h2>
        {owner ? (
          research ? (
            <span class="lesson-meta">{tx('仅组员可见', 'Members only')}</span>
          ) : (
            <button class="button" aria-expanded={panel === 'sheet'} disabled={busy} onClick={() => toggle('sheet')}>
              <Icon name={panel === 'sheet' ? 'x' : 'plus'} />
              {panel === 'sheet' ? tx('收起', 'Close') : tx('新建组内题单', 'New group list')}
            </button>
          )
        ) : (
          <button
            class="community-link"
            disabled={busy}
            onClick={() => {
              if (confirm(tx('确认退出小组？', 'Leave this group?'))) void write({ action: 'leave' });
            }}
          >
            {tx('退出小组', 'Leave group')}
          </button>
        )}
      </div>
      {notice}
      <div class="study-layout">
        {research ? (
          <ResearchQuestions
            group={group}
            language={language}
            busy={busy}
            write={write}
            source={source}
            citation={citation}
          />
        ) : (
          <div>
            {owner && panel === 'sheet' && (
              <form
                class="group-sheet-form"
                onSubmit={event => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  void write({ action: 'sheet', title: fields.get('title'), problems: selected });
                }}
              >
                <input
                  required
                  name="title"
                  maxLength={64}
                  aria-label={tx('题单名称', 'List title')}
                  placeholder={tx('题单名称', 'List title')}
                />
                <input
                  type="search"
                  aria-label={tx('搜索题库', 'Search problems')}
                  placeholder={tx('题号、题名、专题或难度', 'ID, title, topic or difficulty')}
                  value={query}
                  onInput={event => setQuery(event.currentTarget.value)}
                />
                <div class="hosted-picker">
                  {matches.map(task => {
                    const checked = selected.some(item => item.id === task.id);
                    return (
                      <label key={task.id} class="contest-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!checked && selected.length >= 6}
                          onChange={() =>
                            setSelected(current =>
                              checked
                                ? current.filter(item => item.id !== task.id)
                                : [...current, { id: task.id, digest: task.digest }],
                            )
                          }
                        />
                        <span>
                          {task.id} · {task.title[language]}
                        </span>
                        <small>{task.difficulty}</small>
                      </label>
                    );
                  })}
                  {!matches.length && <p>{tx('没有匹配的题目。', 'No matching problems.')}</p>}
                </div>
                <div class="lesson-bar">
                  <span>
                    {selected.length} / 6 · {selected.map(task => task.id).join(', ')}
                  </span>
                  <button class="button primary" disabled={busy || !selected.length}>
                    <Icon name="check" />
                    {tx('发布题单', 'Publish list')}
                  </button>
                </div>
              </form>
            )}
            <h3>
              {tx('组内题单', 'Group lists')} · {group.sheets.length}
            </h3>
            {group.sheets.map(sheet => (
              <section class="group-sheet" key={sheet.id}>
                <div class="lesson-bar">
                  <strong>{sheet.title}</strong>
                  <span class="lesson-meta">
                    {tx('我已通过', 'My solves')} {sheet.tasks.filter(task => tasks.get(task)?.solved).length} /{' '}
                    {sheet.tasks.length}
                  </span>
                </div>
                {sheet.tasks.map(task => (
                  <div key={task} class="group-line">
                    <a href={`#problem-${task}`}>
                      {task} · {tasks.get(task)?.title[language]}
                    </a>
                    <span class={tasks.get(task)?.solved ? 'lesson-success' : 'lesson-meta'}>
                      {tasks.get(task)?.solved ? tx('已通过', 'Solved') : tasks.get(task)?.difficulty}
                    </span>
                  </div>
                ))}
                {sheet.tasks.length !== sheet.originalCount && (
                  <p class="lesson-meta">{tx('部分题目已撤下或更新。', 'Some problems changed or were withdrawn.')}</p>
                )}
                {owner && (
                  <div class="lesson-bar group-tools">
                    <button
                      class="button"
                      disabled={busy || members.length < 2 || sheet.tasks.length !== sheet.originalCount}
                      aria-expanded={panel === sheet.id}
                      onClick={() => toggle(sheet.id)}
                    >
                      <Icon name="users" />
                      {panel === sheet.id ? tx('收起', 'Close') : tx('安排团队赛', 'Schedule team match')}
                    </button>
                    {members.length < 2 && (
                      <span class="lesson-meta">{tx('还需至少两位组员', 'Requires two non-owner members')}</span>
                    )}
                    <button
                      class="community-link"
                      disabled={busy}
                      onClick={() => {
                        if (confirm(tx('删除这份题单？', 'Delete this list?')))
                          void write({ action: 'deleteSheet', sheetId: sheet.id });
                      }}
                    >
                      {tx('删除题单', 'Delete list')}
                    </button>
                  </div>
                )}
                {owner && panel === sheet.id && (
                  <form
                    class="group-match"
                    onSubmit={event => {
                      event.preventDefault();
                      const fields = new FormData(event.currentTarget);
                      const team = (side: string) =>
                        members.filter(member => fields.get(member.id) === side).map(member => member.id);
                      void write({
                        action: 'match',
                        sheetId: sheet.id,
                        title: fields.get('title'),
                        startsAt: new Date(String(fields.get('start'))).toISOString(),
                        minutes: Number(fields.get('minutes')),
                        A: team('A'),
                        B: team('B'),
                        acknowledged: fields.has('acknowledged'),
                      });
                    }}
                  >
                    <label>
                      {tx('比赛名称', 'Contest title')}
                      <input name="title" required maxLength={100} defaultValue={sheet.title} />
                    </label>
                    <label>
                      {tx('开赛时间（本地时间）', 'Start (local)')}
                      <input name="start" type="datetime-local" required defaultValue={start} />
                    </label>
                    <label>
                      {tx('时长（分钟）', 'Duration (min)')}
                      <input name="minutes" type="number" required min={15} max={180} defaultValue={60} />
                    </label>
                    {members.map((member, index) => (
                      <label class="group-line" key={member.id}>
                        {member.name}
                        <select name={member.id} defaultValue={index % 2 ? 'B' : 'A'}>
                          <option value="A">{tx('A 队', 'Team A')}</option>
                          <option value="B">{tx('B 队', 'Team B')}</option>
                          <option value="">{tx('不参赛', 'Not playing')}</option>
                        </select>
                      </label>
                    ))}
                    <label class="contest-check">
                      <input type="checkbox" required name="acknowledged" />
                      {tx('确认分队，按队计罚时，不计等级分。', 'Confirm teams. Shared penalties, unrated.')}
                    </label>
                    <button class="button primary" disabled={busy}>
                      <Icon name="check" />
                      {tx('确认排赛', 'Confirm match')}
                    </button>
                  </form>
                )}
              </section>
            ))}
            <h3>
              {tx('团队赛', 'Team matches')} · {group.contests.length}
            </h3>
            {group.contests.map(contest => (
              <div class="group-line" key={contest.id}>
                <a href={`#practice-contest-${contest.id}`}>{contest.title}</a>
                <span class="lesson-meta">
                  {contest.hosted?.cancelled
                    ? tx('已取消', 'Cancelled')
                    : contest.phase === 'ended'
                      ? tx('已结束', 'Ended')
                      : contest.phase === 'live'
                        ? tx('进行中', 'Live')
                        : new Date(contest.startsAt).toLocaleString(language)}
                </span>
              </div>
            ))}
          </div>
        )}
        <aside>
          {!research && (
            <>
              <h3>{tx('组内榜', 'Group standings')}</h3>
              <label class="contest-check">
                <input
                  type="checkbox"
                  checked={group.sharing}
                  disabled={busy}
                  onChange={event => write({ action: 'sharing', enabled: event.currentTarget.checked })}
                />
                {tx('向组内分享题单通过总数', 'Share total list solves with this group')}
              </label>
              {group.board.map(row => (
                <div key={row.id} class="group-line group-rank">
                  <span>#{row.rank}</span>
                  <a href={playerLink(row.id)}>{row.name}</a>
                  <strong>
                    {row.solved} / {group.total}
                  </strong>
                </div>
              ))}
            </>
          )}
          <h3>
            {tx('成员', 'Members')} · {group.members.length}
          </h3>
          {owner && (
            <form
              class="lesson-controls group-invite"
              onSubmit={async event => {
                event.preventDefault();
                const form = event.currentTarget;
                const handle = new FormData(form).get('handle');
                if (await write({ action: 'invite', handle })) form.reset();
              }}
            >
              <input
                name="handle"
                required
                disabled={busy}
                maxLength={24}
                placeholder={tx('公开名称', 'Public handle')}
                aria-label={tx('邀请成员', 'Invite member')}
              />
              <button class="button" disabled={busy}>
                <Icon name="plus" />
                {tx('邀请', 'Invite')}
              </button>
            </form>
          )}
          {group.invitations?.map(member => (
            <div class="group-line" key={member.id}>
              <span>{member.name}</span>
              {remove(member, true)}
            </div>
          ))}
          {group.members.map(member => (
            <div key={member.id} class="group-line">
              <a href={playerLink(member.id)}>{member.name}</a>
              {member.owner ? <span class="lesson-meta">{tx('组长', 'Owner')}</span> : owner && remove(member)}
            </div>
          ))}
        </aside>
      </div>
    </section>
  );
}

import { useState } from 'preact/hooks';
import type { ContestDetail } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref } from '../shared';
import { Icon } from './ui/Icon';

type Props = { contest: ContestDetail; language: 'zh' | 'en' };
type Change =
  | { action: 'edit'; title: string; startsAt: string; minutes: number }
  | { action: 'cancel'; confirmed: true }
  | { action: 'register'; registered: boolean };
type ManagementProps = Props & {
  signed: boolean;
  handle?: string;
  busy: boolean;
  change: (input: { change: Change; handle?: string }) => Promise<void>;
};

export function HostedManagement({ contest, language, signed, handle, change, busy }: ManagementProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [mode, setMode] = useState<'view' | 'edit' | 'cancel'>('view');
  const [error, setError] = useState('');
  const hosted = contest.hosted!;
  const start = new Date(contest.startsAt);
  const local = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  const minutes = (Date.parse(contest.endsAt) - start.getTime()) / 60000;
  const save = async (action: Change, name?: string) => {
    if (busy) return;
    setError('');
    try {
      await change({ change: action, handle: name });
      setMode('view');
    } catch (failure) {
      setError(localizeMessage((failure as Error).message));
    }
  };
  const close = (
    <button
      type="button"
      class="button"
      disabled={busy}
      onClick={() => {
        setMode('view');
        setError('');
      }}
    >
      <Icon name="x" />
      {tx('返回', 'Back')}
    </button>
  );
  return (
    <section class="hosted-management">
      <div class="lesson-bar">
        <strong>
          {tx('赛前报名', 'Registrations')} · {hosted.registrationCount ?? 0}
        </strong>
        {hosted.mine ? (
          mode === 'view' && (
            <div class="lesson-controls">
              <button class="button" onClick={() => setMode('edit')}>
                <Icon name="square-pen" />
                {tx('修改赛程', 'Edit schedule')}
              </button>
              <button class="community-link" onClick={() => setMode('cancel')}>
                <Icon name="x" />
                {tx('取消比赛', 'Cancel contest')}
              </button>
            </div>
          )
        ) : !signed ? (
          <a class="button" href={loginHref(`/community.html?lang=${language}#practice-contest-${contest.id}`)}>
            {tx('登录报名', 'Sign in to register')}
          </a>
        ) : (
          <form
            class="lesson-controls"
            onSubmit={event => {
              event.preventDefault();
              const name = new FormData(event.currentTarget).get('handle');
              void save({ action: 'register', registered: !hosted.registered }, name ? String(name) : undefined);
            }}
          >
            {!handle && !hosted.registered && (
              <label>
                {tx('公开名称', 'Public handle')} <input name="handle" required minLength={2} maxLength={24} />
              </label>
            )}
            {hosted.registered && (
              <span class="lesson-success" role="status">
                {tx('已报名', 'Registered')}
              </span>
            )}
            <button class={hosted.registered ? 'button' : 'button primary'} disabled={busy}>
              <Icon name={hosted.registered ? 'minus' : 'check'} />
              {hosted.registered ? tx('取消报名', 'Withdraw registration') : tx('报名参赛', 'Register')}
            </button>
          </form>
        )}
      </div>
      {!!contest.registrants?.length && <p class="lesson-meta">{contest.registrants.join(', ')}</p>}
      {mode === 'edit' && (
        <form
          onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void save({
              action: 'edit',
              title: String(data.get('title')),
              startsAt: new Date(String(data.get('startsAt'))).toISOString(),
              minutes: Number(data.get('minutes')),
            });
          }}
        >
          <fieldset class="lesson-form" disabled={busy}>
            <div class="hosted-edit">
              <label>
                {tx('比赛名称', 'Contest title')}
                <input name="title" defaultValue={contest.title} required maxLength={100} />
              </label>
              <label>
                {tx('开赛时间（本地时间）', 'Start (local time)')}
                <input name="startsAt" type="datetime-local" step="1" defaultValue={local} required />
              </label>
              <label>
                {tx('时长（分钟）', 'Duration (minutes)')}
                <input name="minutes" type="number" min="15" max="180" required defaultValue={minutes} />
              </label>
            </div>
          </fieldset>
          <div class="lesson-controls">
            {close}
            <button class="button primary" disabled={busy}>
              <Icon name="check" />
              {tx('保存赛程', 'Save schedule')}
            </button>
          </div>
        </form>
      )}
      {mode === 'cancel' && (
        <div class="lesson-bar">
          <p>
            {tx(
              '取消后不可恢复，已报名和受邀成员将收到通知。',
              'Cancellation is final. Registered and invited members will be notified.',
            )}
          </p>
          <div class="lesson-controls">
            {close}
            <button class="button primary" disabled={busy} onClick={() => save({ action: 'cancel', confirmed: true })}>
              <Icon name="x" />
              {tx('确认取消比赛', 'Confirm cancellation')}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" class="community-notice">
          {error}
        </p>
      )}
    </section>
  );
}

export function HostedResults({ contest, language }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const download = () => {
    const rows = [
      [
        tx('名次', 'Rank'),
        contest.team ? tx('队伍', 'Team') : tx('选手', 'Handle'),
        tx('通过', 'Solved'),
        tx('用时（分）', 'Penalty minutes'),
      ],
      ...contest.standings.map(row => [row.rank, row.name, row.solved, row.penalty]),
    ];
    const csv = rows
      .map(row =>
        row
          .map(value => {
            const text = String(value);
            return `"${/^[=+@-]/u.test(text) ? "'" : ''}${text.replaceAll('"', '""')}"`;
          })
          .join(','),
      )
      .join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `${contest.id}-standings.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <section class="hosted-results">
      <div class="lesson-bar">
        <h3>{tx('逐题统计', 'Problem statistics')}</h3>
        {contest.hosted?.mine && (
          <button class="button" disabled={!contest.standings.length} onClick={download}>
            <Icon name="download" />
            {tx('导出成绩 CSV', 'Export CSV')}
          </button>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th>{tx('题号', 'Task')}</th>
            <th>{tx('提交', 'Attempts')}</th>
            <th>
              {contest.team ? tx('通过 / 尝试队数', 'Teams solved / tried') : tx('通过 / 尝试', 'Solved / Tried')}
            </th>
            <th>{tx('首过（分）', 'First (min)')}</th>
          </tr>
        </thead>
        <tbody>
          {contest.statistics?.map((entry, index) => (
            <tr key={entry.taskId}>
              <th scope="row">
                {String.fromCharCode(65 + index)} · {entry.taskId}
              </th>
              <td>{entry.attempts}</td>
              <td>
                <span>
                  {entry.solved} / {entry.participants}
                </span>
                <progress
                  value={entry.solved}
                  max={entry.participants || 1}
                  aria-label={`${entry.taskId} ${tx('通过率', 'solve rate')}`}
                />
              </td>
              <td>{entry.firstMinute ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

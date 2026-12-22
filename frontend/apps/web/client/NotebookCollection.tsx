import { locale } from '../i18n';
import { noteHref, type WorkSummary } from './derivationNotebook';
import { trialFinding } from './IntegerTrialPanel';
import { noteLabel } from './NotebookTimeline';
import { RouteFacts, routeStatus } from './NotebookProject';
import { routeName } from './notebookProjects';
import { syncState, type SyncState } from './notebookSync';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);

function syncDescription(note: WorkSummary, state?: SyncState) {
  if (state === 'conflict') return tx('版本冲突', 'Version conflict');
  if (syncState(note) === 'local') return tx('仅本机', 'Local only');
  return note.sync?.pending ? tx('等待同步', 'Sync pending') : tx('账户记录', 'Account');
}

function RouteCard({ note, sync }: { note: WorkSummary; sync?: string }) {
  const href = noteHref(note.id, locale, note.scope) + '&from=notebooks';
  const { annotation, experiment } = note;
  const name = routeName(note);
  return (
    <article class="workspace-manuscript">
      <div class="workspace-manuscript-head">
        <h4>
          <a href={href}>{name}</a>
        </h4>
        {(note.projectName || note.proofRoute) && (
          <strong data-route-status={note.proofRoute?.status}>{routeStatus(note)}</strong>
        )}
      </div>
      {name !== note.title && <p>{note.title}</p>}
      <small>
        {new Date(note.time).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en')} ·{' '}
        {note.confirmed ? tx('文字已核对', 'Transcription confirmed') : tx('草稿', 'Draft')}
        {sync && ' · ' + sync}
      </small>
      <RouteFacts note={note} />
      {(annotation || experiment) && (
        <details>
          <summary>{tx('最近批注与实验', 'Recent notes and experiments')}</summary>
          {annotation && (
            <p>
              {noteLabel[annotation.kind]} ·{' '}
              {annotation.body.length > 240 ? annotation.body.slice(0, 240) + '…' : annotation.body}
            </p>
          )}
          {experiment && (
            <p>
              {[experiment.trial.assumption, experiment.trial.conclusion].filter(Boolean).join(' ⇒ ')}
              <br />
              {trialFinding(experiment.result)}
            </p>
          )}
        </details>
      )}
      <div class="workspace-manuscript-actions">
        <a href={href}>{note.hasPhoto ? tx('打开原稿', 'Open manuscript') : tx('继续推导', 'Continue')}</a>
        <a href={href + '#progress'}>
          {note.projectName ? tx('研究记录', 'Progress') : tx('加入项目', 'Add to project')}
        </a>
        {!!note.sourceCount && (
          <a href={href + '#sources'}>
            {tx('文献', 'Sources')} · {note.sourceCount}
          </a>
        )}
      </div>
    </article>
  );
}

export function NotebookCollection({
  groups,
  account,
  states,
}: {
  groups: Map<string, WorkSummary[]>;
  account: boolean;
  states: Map<string, SyncState>;
}) {
  return (
    <>
      {[...groups].map(([project, notes]) => (
        <section key={project} class="workspace-notebook-project">
          <h3>
            {project || tx('未分组手稿', 'Ungrouped manuscripts')}
            {project && (
              <small>{tx(notes.length + ' 条路线', notes.length === 1 ? '1 route' : notes.length + ' routes')}</small>
            )}
          </h3>
          <div class="workspace-manuscripts">
            {notes.map(note => (
              <RouteCard
                key={note.id}
                note={note}
                sync={account ? syncDescription(note, states.get(note.id)) : undefined}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

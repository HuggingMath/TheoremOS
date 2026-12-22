import { useMemo } from 'preact/hooks';
import { researcherLink } from './ResearchProfile';
import { ProofExportTools } from './ProofExportTools';
import type { ProofNotesProps } from './ProofNotes';
import type { ProofStep, ReportEdition, ResearchReport } from '../communityTypes';
import { ReportReview } from './ReportReview';
import { noteIndex, noteKind, proofNote, type ProofNote } from './proofNotesModel';
import { compileReport } from './proofReportModel';
import { editionLink, notesLink, reportLimit, reportLink, type ReportPick, type ReportView } from './proofReviews';
import { Rich } from './richText';

type Props = ProofNotesProps & { report: ReportView; publication?: ResearchReport; edition?: ReportEdition };

export function ProofReport({
  report,
  collaboration,
  publication,
  edition,
  language,
  problem,
  base,
  branches,
  graph,
  gaps,
  numbers,
  source,
  draft,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const number = (id: string) => `#${numbers.get(id) ?? '?'}`;
  const { editing, picks } = report;
  const data = useMemo(
    () =>
      compileReport(picks, ({ rootId, sectionId }) =>
        proofNote(rootId, sectionId, branches, graph, gaps, language, base),
      ),
    [picks, branches, graph, gaps, language, base],
  );
  const read = report.target ? editionLink(base, report.target) : reportLink(base, picks);
  const update = (next: ReportPick[]) =>
    location.replace(report.target ? editionLink(base, report.target, next) : reportLink(base, next, true));
  const peerReview = (
    <ReportReview
      key={editing ? 'propose' : 'read'}
      complete={data.complete}
      {...{ collaboration, publication, edition, language, base, picks, editing, number }}
    />
  );
  const remove = (id: string) => update(picks.filter(item => item.sectionId !== id));
  const move = (index: number, offset: number) => {
    const next = picks.slice();
    const item = next.splice(index, 1)[0];
    if (item) next.splice(index + offset, 0, item);
    update(next);
  };
  const unavailable = tx('该版已撤回或不属于本路线', 'Version withdrawn or outside this approach');
  const missing = !!picks.length && !data.complete && (
    <p class="ms-warning" role="status">
      {tx('汇编缺页。请移除不可用的篇目后再导出。', 'Incomplete report. Remove unavailable notes before exporting.')}
    </p>
  );
  const nav = (
    <div class="ms-tools">
      <a href={notesLink(base)}>← {tx('札记目录', 'All notes')}</a>
      {!editing && (
        <a href={reportLink(base, picks, true)}>
          {publication ? tx('另编一份', 'Make a copy') : tx('重新编排', 'Edit selection')}
        </a>
      )}
      {draft && <a href={draft}>{tx('继续编辑草稿', 'Resume draft')}</a>}
    </div>
  );
  if (editing) {
    const routes = noteIndex(branches, language);
    const selected = new Set(picks.map(item => item.sectionId));
    return (
      <section class="proof-manuscript proof-notes">
        <header class="ms-cover">
          {nav}
          <h2>{publication ? tx('提议调整篇目', 'Propose a revision') : tx('编选研究报告', 'Compile report')}</h2>
          <p class="research-prose">
            {tx(
              '跨路线选取札记，按论证顺序编排。分享链接会保留所选版本和顺序。',
              'Choose notes across approaches and arrange the argument. Links preserve versions and order.',
            )}
          </p>
        </header>
        <div class="report-editor">
          <aside class="ms-text report-order">
            <div class="ms-line">
              <h3 aria-live="polite">
                {tx('篇目', 'Selection')} · {picks.length}/{reportLimit}
              </h3>
              {data.complete && !publication && (
                <a class="report-read" href={read}>
                  {tx('阅读汇编', 'Read report')} →
                </a>
              )}
            </div>
            {missing}
            {!picks.length && <p class="ms-notice">{tx('勾选一篇札记开始编排。', 'Select a note to start.')}</p>}
            <ol>
              {data.sections.map(({ pick, note }, index) => {
                const tag = number(pick.sectionId);
                return (
                  <li key={pick.sectionId}>
                    {note ? (
                      <a href={note.href}>
                        {note.kind} {tag} · <bdi>{note.section.author.name}</bdi>
                      </a>
                    ) : (
                      <span class="ms-warning">
                        {unavailable} · {pick.sectionId}
                      </span>
                    )}
                    {note?.section.supersededBy && <span> · {tx('旧版', 'Earlier version')}</span>}
                    <div class="ms-tools">
                      <button
                        disabled={!index}
                        aria-label={tx(`上移 ${tag}`, `Move up ${tag}`)}
                        onClick={() => move(index, -1)}
                      >
                        ↑ {tx('上移', 'Up')}
                      </button>
                      <button
                        disabled={index === picks.length - 1}
                        aria-label={tx(`下移 ${tag}`, `Move down ${tag}`)}
                        onClick={() => move(index, 1)}
                      >
                        ↓ {tx('下移', 'Down')}
                      </button>
                      <button aria-label={tx(`移除 ${tag}`, `Remove ${tag}`)} onClick={() => remove(pick.sectionId)}>
                        {tx('移除', 'Remove')}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            {publication && peerReview}
          </aside>
          <div class="note-index">
            {!routes.length && <p role="status">{tx('还没有可选的札记。', 'No notes available yet.')}</p>}
            {routes.map(route => (
              <section key={route.id}>
                <h3>
                  <Rich text={route.title ?? tx('首帖已撤回', 'Opening post withdrawn')} inline />
                </h3>
                {route.steps.map(step => (
                  <label class="report-choice" key={step.id}>
                    <input
                      type="checkbox"
                      checked={selected.has(step.id)}
                      aria-label={`${noteKind(step.kind, language)} ${number(step.id)}`}
                      disabled={!selected.has(step.id) && picks.length >= reportLimit}
                      onChange={() =>
                        selected.has(step.id)
                          ? remove(step.id)
                          : update([...picks, { rootId: route.id, sectionId: step.id }])
                      }
                    />
                    <div>
                      <strong>
                        {noteKind(step.kind, language)} {number(step.id)} · <bdi>{step.author.name}</bdi>
                      </strong>
                      <div class="research-prose">
                        <Rich text={step.body} inline />
                      </div>
                    </div>
                  </label>
                ))}
              </section>
            ))}
          </div>
        </div>
      </section>
    );
  }
  const author = (person: ProofStep['author']) => (
    <a href={researcherLink(person.id)}>
      <bdi>{person.name}</bdi>
    </a>
  );
  const discussion = (heading: string, threads: ProofNote['pending']) =>
    threads.length > 0 && (
      <section>
        <h3>
          {heading} · {threads.length}
        </h3>
        {threads.map(thread => (
          <details key={thread.href}>
            <summary>
              {thread.label} · {number(thread.on)}
            </summary>
            {thread.entries.map(({ label, entry }) => (
              <div class="ms-note" key={entry.createdAt + entry.author.id}>
                <div class="ms-credit">
                  {label} {author(entry.author)} {entry.createdAt.slice(0, 10)}
                </div>
                <div class="research-prose">
                  <Rich text={entry.body} />
                </div>
                {source(entry)}
              </div>
            ))}
            <a href={thread.href}>{tx('回到讨论', 'Read discussion')} →</a>
          </details>
        ))}
      </section>
    );
  return (
    <article class="proof-manuscript proof-notes">
      <header class="ms-cover">
        <div class="ms-line">
          {nav}
          {data.complete && (
            <ProofExportTools
              key={language + read}
              language={language}
              problem={problem}
              report={data}
              publication={publication && edition ? { report: publication, edition, href: read } : undefined}
            />
          )}
        </div>
        <h2>{publication?.title ?? problem.title[language]}</h2>
        <div class="ms-line">
          <strong>
            {tx('研究成果汇编', 'Research report')} · {tx(`${picks.length} 篇`, `Notes: ${picks.length}`)}
          </strong>
          {!!data.authors.length && (
            <span>
              {tx('札记作者', 'Note authors')} · {data.authors.map(person => person.name).join(' / ')}
            </span>
          )}
        </div>
      </header>
      <div class="ms-text note-page">
        {missing}
        {peerReview}
        <h3>{tx('已知结果', 'Known results')}</h3>
        <div class="research-prose">
          <Rich text={problem.known[language]} />
        </div>
        <a href={problem.source.url} target="_blank" rel="noopener noreferrer">
          {tx('问题出处', 'Problem source')} ↗
        </a>
        <section>
          <h3>{tx('未解部分', 'What remains open')}</h3>
          <div class="research-prose">
            <Rich text={problem.gap[language]} />
          </div>
        </section>
        <section class="ms-endnotes">
          <h3>{tx('社区推导', 'Community arguments')}</h3>
          <p class="ms-notice">
            {tx(
              '正文固定到所选版本，评议随讨论更新。同行意见不代表证明成立或通过 Lean 核验。',
              'Text is pinned to selected versions. Reviews update with discussion and do not establish proof or Lean verification.',
            )}
          </p>
        </section>
        {data.sections.map(({ pick, note }, index) => (
          <section class="ms-section report-chapter" key={pick.sectionId}>
            {note ? (
              <>
                <h3>
                  <span>&sect; {index + 1}</span>{' '}
                  <a href={note.href}>
                    {note.kind} {number(pick.sectionId)}
                  </a>
                </h3>
                <div class="ms-credit">
                  {author(note.section.author)}
                  {note.section.createdAt.slice(0, 10)} · {note.route ?? number(pick.rootId)}
                  {note.section.supersededBy && (
                    <span class="ms-warning">{tx('引用旧版', 'Earlier version cited')}</span>
                  )}
                </div>
                <div class="research-prose">
                  <Rich text={note.section.body} />
                </div>
                {source(note.section)}
                <div class="ms-credit">
                  <a href={note.manuscript}>{tx('在手稿中阅读', 'Read in manuscript')} →</a>
                  {!!note.section.dependsOn?.length && (
                    <span>
                      {tx('直接前提', 'Direct premises')} · {note.section.dependsOn.map(number).join(' · ')}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <p class="ms-warning">
                {index + 1}. {unavailable} · {pick.sectionId}
              </p>
            )}
          </section>
        ))}
        {!!data.premises.length && (
          <section>
            <h3>
              {tx('引用前提', 'Cited premises')} · {data.premises.length}
            </h3>
            {data.premises.map(({ id, href, step, label }) => (
              <details key={id}>
                <summary>
                  {number(id)} · {step?.author.name} <span class="ms-warning">{label}</span>
                </summary>
                {step && (
                  <>
                    <div class="research-prose">
                      <Rich text={step.body} />
                    </div>
                    {source(step)}
                    <a href={href}>{tx('查看前提原文', 'Read cited version')} →</a>
                  </>
                )}
              </details>
            ))}
          </section>
        )}
        {discussion(tx('待核问题', 'Open issues'), data.pending)}
        {discussion(tx('评议与确认记录', 'Reviews and confirmations'), data.recorded)}
        {!!data.contributors.length && (
          <section>
            <h3>{tx('贡献者', 'Contributors')}</h3>
            {data.contributors.map(({ author: person, roles }) => (
              <div class="ms-credit" key={person.id}>
                {author(person)} {[...roles].join(' · ')}
              </div>
            ))}
          </section>
        )}
      </div>
    </article>
  );
}

import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { researcherLink } from './ResearchProfile';
import type { OpenProblem } from './openProblems';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { ProofExportTools } from './ProofExportTools';
import { noteIndex, noteKind, proofNote, type ProofNote } from './proofNotesModel';
import { ProofReport } from './ProofReport';
import { editionLink, manuscriptLink, notesLink, reportLink, type ReportView } from './proofReviews';
import type { ReportCollaboration } from './ReportReview';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

export type ProofNotesProps = {
  collaboration: ReportCollaboration;
  report?: ReportView;
  language: 'zh' | 'en';
  problem: OpenProblem;
  base: string;
  id?: string;
  sectionId?: string;
  branches: { entries: ProofStep[] }[];
  graph: ReturnType<typeof proofDependencies>;
  gaps: Map<string, ProofGap>;
  numbers: Map<string, number>;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
  draft?: string;
};

export function ProofNotes({
  collaboration,
  report,
  language,
  problem,
  base,
  id,
  sectionId,
  branches,
  graph,
  gaps,
  numbers,
  source,
  draft,
}: ProofNotesProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const number = (value: string) => `#${numbers.get(value) ?? '?'}`;
  const note = useMemo(
    () => (id && sectionId ? proofNote(id, sectionId, branches, graph, gaps, language, base) : undefined),
    [id, sectionId, branches, graph, gaps, language, base],
  );
  const title = tx('研究札记', 'Research notes');
  const resume = draft && <a href={draft}>{tx('继续编辑草稿', 'Resume draft')}</a>;
  const back = <a href={notesLink(base)}>← {tx('札记目录', 'All notes')}</a>;
  if (report) {
    const publication = collaboration.reports.find(item => item.id === report.target?.reportId);
    const edition = publication?.editions.find(item => item.id === report.target?.editionId);
    if (report.target && (!publication || !edition))
      return (
        <section class="proof-manuscript">
          <p role="status">{tx('未找到该报告版本。', 'Report edition unavailable.')}</p>
          {back}
        </section>
      );
    const view = edition && !report.editing ? { ...report, picks: edition.picks } : report;
    return (
      <ProofReport
        key={report.target?.editionId ?? 'selection'}
        report={view}
        {...{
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
        }}
      />
    );
  }
  if (!sectionId) {
    const routes = noteIndex(branches, language);
    return (
      <section class="proof-manuscript proof-notes">
        <header class="ms-cover">
          <div class="ms-line">
            <strong>{problem.title[language]}</strong>
            <div class="ms-tools">
              {resume}
              {!!routes.length && <a href={reportLink(base)}>{tx('编选研究报告', 'Compile report')}</a>}
              <a href={manuscriptLink(base)}>{tx('共证手稿', 'Manuscript')} →</a>
            </div>
          </div>
          <h2>{title}</h2>
          <p class="research-prose">
            {tx(
              '按路线收录当前稿的引理、推导和反例提议。打开一篇札记，即可引用这一版。',
              'Browse proposed lemmas, arguments and counterexamples by approach. Open a note to cite that exact version.',
            )}
          </p>
        </header>
        <div class="note-index">
          {!!collaboration.reports.length && (
            <section>
              <h3>{tx('公开研究报告', 'Published reports')}</h3>
              {collaboration.reports
                .slice()
                .reverse()
                .map(item => {
                  const latest = item.editions.at(-1)!;
                  return (
                    <a
                      class="report-listing"
                      key={item.id}
                      href={editionLink(base, { reportId: item.id, editionId: latest.id })}
                    >
                      <strong>{item.title}</strong>
                      <span class="ms-credit">
                        {tx('编者', 'Editor')} · {item.editor.name} · v{item.editions.length} ·{' '}
                        {tx('本版评阅', 'Feedback')} {latest.feedback.length}
                      </span>
                    </a>
                  );
                })}
            </section>
          )}
          {!routes.length && (
            <p role="status">
              {tx('还没有可引用的札记。', 'No notes to cite yet.')}{' '}
              <a href={`${base}@discussion`}>{tx('参与共证', 'Join discussion')} →</a>
            </p>
          )}
          {routes.map(route => (
            <section key={route.id}>
              <h3>
                <a href={manuscriptLink(base, route.id)}>
                  <span>
                    {tx('路线', 'Approach')} {number(route.id)}
                  </span>
                  <Rich text={route.title ?? tx('首帖已撤回', 'Opening post withdrawn')} inline />
                </a>
              </h3>
              {route.steps.map(step => (
                <a key={step.id} class="note-row" href={notesLink(base, route.id, step.id)}>
                  <strong>
                    {noteKind(step.kind, language)} {number(step.id)}
                  </strong>
                  <div>
                    <div class="research-prose">
                      <Rich text={step.body} inline />
                    </div>
                    <div class="ms-credit">
                      <bdi>{step.author.name}</bdi> {step.createdAt.slice(0, 10)}
                    </div>
                  </div>
                  <Icon name="arrow-right" />
                </a>
              ))}
            </section>
          ))}
        </div>
      </section>
    );
  }
  if (!note) {
    return (
      <section class="proof-manuscript proof-notes">
        <h2>{title}</h2>
        <p role="status">{tx('这一版已撤回或不属于本路线。', 'This version is unavailable for this approach.')}</p>
        {back} {resume}
      </section>
    );
  }
  const { section, rootId, premises, pending, recorded } = note;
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
              {thread.label} · {thread.on === section.id ? tx('本版', 'This version') : tx('前提', 'Premise')}{' '}
              {number(thread.on)}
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
          <div class="ms-tools">
            {back} {resume}
            <a href={reportLink(base, [{ rootId, sectionId: section.id }], true)}>
              {tx('以本版编选报告', 'Start report with this version')}
            </a>
          </div>
          <ProofExportTools key={language} note={note} language={language} problem={problem} />
        </div>
        <h2>
          {note.kind} {number(section.id)}
        </h2>
        <div class="ms-line">
          <strong>
            {author(section.author)} · {section.createdAt.slice(0, 10)}
          </strong>
          <a href={manuscriptLink(base, rootId)}>{note.route ?? tx('研究路线', 'Approach')} →</a>
        </div>
      </header>
      <div class="ms-text note-page">
        {section.supersededBy && (
          <p class="ms-warning">
            {tx('你正在阅读引用的旧版。', 'You are reading the cited earlier version.')}{' '}
            {note.latest && (
              <a href={notesLink(base, rootId, note.latest.id)}>
                {tx('阅读新版', 'Read latest')} {number(note.latest.id)} →
              </a>
            )}
          </p>
        )}
        <div class="research-prose note-original">
          <Rich text={section.body} />
        </div>
        {source(section)}
        <div class="ms-credit">
          <a href={note.manuscript}>{tx('在手稿中阅读', 'Read in manuscript')} →</a>
          <a href={`${base}@${section.id}`}>{tx('原帖与回复', 'Post and replies')}</a>
          {note.previous && (
            <a href={notesLink(base, rootId, note.previous.id)}>
              {tx('上一版', 'Previous version')} {number(note.previous.id)}
            </a>
          )}
        </div>
        {section.changeSummary && (
          <p class="ms-notice">
            {tx('修订：', 'Revision: ')}
            <Rich text={section.changeSummary} inline />
          </p>
        )}
        <p class="ms-notice">{note.notice}</p>
        <section>
          <h3>{tx('引用前提', 'Cited premises')}</h3>
          {!premises.length && <p class="ms-notice">{tx('作者未列出前提。', 'The author listed no premises.')}</p>}
          {premises.map(({ id: premiseId, step, label, parent, href }) => (
            <details key={premiseId}>
              <summary>
                {number(premiseId)} ·{' '}
                {parent === section.id
                  ? tx('直接前提', 'Direct premise')
                  : tx(`经 ${number(parent)} 引用`, `Via ${number(parent)}`)}{' '}
                {step && <bdi>{step.author.name}</bdi>} <span class="ms-warning">{label}</span>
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
        {discussion(tx('待核问题', 'Open issues'), pending)}
        {discussion(tx('评议与确认记录', 'Reviews and confirmations'), recorded)}
        <section>
          <h3>{tx('贡献者', 'Contributors')}</h3>
          {note.contributors.map(({ author: person, roles }) => (
            <div class="ms-credit" key={person.id}>
              {author(person)} {[...roles].join(' · ')}
            </div>
          ))}
          <p class="ms-notice">
            {tx('版本', 'Version')} · {section.id}
          </p>
        </section>
      </div>
    </article>
  );
}

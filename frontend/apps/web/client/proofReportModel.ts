import type { ReportEdition, ResearchReport } from '../communityTypes';
import type { OpenProblem } from './openProblems';
import { literal, noteCitation, type ProofNote } from './proofNotesModel';
import { reportLink, type ReportPick } from './proofReviews';

type Language = 'zh' | 'en';

export function compileReport(picks: ReportPick[], resolve: (pick: ReportPick) => ProofNote | undefined) {
  const sections = picks.map(pick => ({ pick, note: resolve(pick) }));
  const contributors = new Map<string, { author: ProofNote['section']['author']; roles: Set<string> }>();
  const premises = new Map<string, ProofNote['premises'][number]>();
  const pending = new Map<string, ProofNote['pending'][number]>();
  const recorded = new Map<string, ProofNote['recorded'][number]>();
  const authors = new Map<string, ProofNote['section']['author']>();
  for (const { note } of sections) {
    if (!note) continue;
    authors.set(note.section.author.id, note.section.author);
    for (const { author, roles } of note.contributors) {
      const person = contributors.get(author.id) ?? { author, roles: new Set<string>() };
      for (const role of roles) person.roles.add(role);
      contributors.set(author.id, person);
    }
    for (const premise of note.premises) premises.set(premise.id, premise);
    for (const thread of note.pending) pending.set(thread.href, thread);
    for (const thread of note.recorded) recorded.set(thread.href, thread);
  }
  return {
    sections,
    complete: sections.length > 0 && sections.every(item => item.note),
    authors: [...authors.values()],
    contributors: [...contributors.values()],
    premises: [...premises.values()],
    pending: [...pending.values()],
    recorded: [...recorded.values()],
  };
}

export type ProofReportData = ReturnType<typeof compileReport>;
export type PublishedEdition = { report: ResearchReport; edition: ReportEdition; href: string };

export function reportMarkdown(
  report: ProofReportData,
  problem: Pick<OpenProblem, 'title' | 'known' | 'gap' | 'source' | 'id'>,
  language: Language,
  page: string,
  exportedAt: string,
  publication?: PublishedEdition,
) {
  if (!report.complete) return;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const title = problem.title[language];
  const url = (href: string) => new URL(href, page).href;
  const href =
    publication?.href ??
    reportLink(
      `#research-open-${problem.id}`,
      report.sections.map(item => item.pick),
    );
  const lines = [
    `# ${title} · ${tx('研究成果汇编', 'Research report')}`,
    `[${tx('在线汇编', 'Online report')}](<${url(href)}>) · ${tx('讨论快照', 'Discussion snapshot')} · ${exportedAt}`,
    ...(publication
      ? [
          literal(publication.report.title),
          literal(
            `${tx('编者', 'Editor')}: ${publication.report.editor.name}\n${publication.edition.id} · ${publication.edition.createdAt}\n${publication.edition.author.name}: ${publication.edition.body}`,
          ),
        ]
      : []),
    tx('所选札记作者', 'Authors of selected notes'),
    literal(report.authors.map(author => author.name).join(' · ')),
    tx('札记与同行评议不代表证明成立或通过 Lean 核验。', 'Notes and peer reviews are not proof or Lean verification.'),
    `## ${tx('已知结果', 'Known results')}`,
    problem.known[language],
    `[${tx('问题出处', 'Problem source')}](<${problem.source.url}>)`,
    `## ${tx('未解部分', 'What remains open')}`,
    problem.gap[language],
  ];
  const append = (body: string, reference?: string) => {
    lines.push(literal(body));
    if (reference) lines.push(tx('出处', 'Source'), literal(reference));
  };
  if (publication?.edition.feedback.length) {
    lines.push(`## ${tx('本版同行评阅', 'Peer review')}`);
    for (const entry of publication.edition.feedback) {
      const label =
        entry.kind === 'objection'
          ? tx('异议', 'Objection')
          : entry.kind === 'suggestion'
            ? tx('增补建议', 'Suggestion')
            : tx('修订提议', 'Revision');
      const decision =
        entry.decision === 'accepted'
          ? tx('已采纳', 'Accepted')
          : entry.decision === 'declined'
            ? tx('未采纳', 'Declined')
            : '';
      lines.push(`### ${label} ${decision}`.trimEnd());
      append(`${entry.author.name} · ${entry.createdAt}\n${entry.body}`);
      if (entry.picks) lines.push(literal(entry.picks.map(item => item.sectionId).join(' → ')));
    }
  }
  for (const [index, { note }] of report.sections.entries()) {
    if (!note) return;
    const { section } = note;
    lines.push(`## ${index + 1}. [${note.kind}](<${url(note.href)}>)`, literal(noteCitation(note, title, page)));
    if (note.route) lines.push(literal(note.route));
    if (section.supersededBy) lines.push(tx('引用旧版', 'Earlier version cited'));
    append(section.body, section.reference);
    if (section.dependsOn?.length) lines.push(`${tx('直接前提', 'Direct premises')}: ${section.dependsOn.join(', ')}`);
  }
  if (report.premises.length) lines.push(`## ${tx('引用前提', 'Cited premises')}`);
  for (const { id, step, href, label } of report.premises) {
    lines.push(`### ${href ? `[${id}](<${url(href)}>)` : id} ${label}`.trimEnd());
    if (step) {
      append(`${step.author.name} · ${step.createdAt}\n\n${step.body}`, step.reference);
      if (step.dependsOn?.length) lines.push(`${tx('直接前提', 'Direct premises')}: ${step.dependsOn.join(', ')}`);
    }
  }
  const discussion = (heading: string, threads: ProofReportData['pending']) => {
    if (!threads.length) return;
    lines.push(`## ${heading}`);
    for (const thread of threads) {
      lines.push(`### [${thread.label}](<${url(thread.href)}>) · ${thread.on}`);
      for (const { label, entry } of thread.entries) {
        append(`${label} · ${entry.author.name} · ${entry.createdAt}\n\n${entry.body}`, entry.reference);
      }
    }
  };
  discussion(tx('待核问题', 'Open issues'), report.pending);
  discussion(tx('评议与确认记录', 'Reviews and confirmations'), report.recorded);
  lines.push(`## ${tx('贡献者', 'Contributors')}`);
  lines.push(
    literal(report.contributors.map(({ author, roles }) => `${author.name} · ${[...roles].join(' / ')}`).join('\n')),
  );
  return lines.join('\n\n') + '\n';
}

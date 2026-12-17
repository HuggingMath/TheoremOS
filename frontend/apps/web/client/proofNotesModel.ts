import type { ProofStep, ResearchEntry } from '../communityTypes';
import { openObjection } from '../shared';
import { previousEditions } from './manuscriptComparison';
import { manuscriptRoutes, manuscriptTrace } from './manuscriptModel';
import type { ProofGap } from './paperDiscussions';
import { exchangeLabel, manuscriptLink, notesLink, reviewLabel, reviewLink } from './proofReviews';

type Language = 'zh' | 'en';
type Trace = NonNullable<ReturnType<typeof manuscriptTrace>>;
type Entry = Omit<ResearchEntry, 'id'>;
type Thread = {
  label: string;
  href: string;
  on: string;
  open: boolean;
  entries: { label: string; entry: Entry }[];
};

export function noteKind(kind: ProofStep['kind'], language: Language) {
  if (kind === 'lemma') return language === 'zh' ? '候选引理' : 'Proposed lemma';
  if (kind === 'step') return language === 'zh' ? '推导' : 'Argument';
  if (kind === 'counterexample') return language === 'zh' ? '候选反例' : 'Proposed counterexample';
}

export function noteIndex(branches: { entries: ProofStep[] }[], language: Language) {
  return manuscriptRoutes(branches).flatMap(route => {
    const steps = route.steps.filter(step => noteKind(step.kind, language));
    return steps.length ? [{ ...route, steps }] : [];
  });
}

export function proofNote(
  rootId: string,
  sectionId: string,
  branches: { entries: ProofStep[] }[],
  graph: Parameters<typeof manuscriptTrace>[3],
  gaps: Map<string, ProofGap>,
  language: Language,
  base: string,
) {
  const trace = manuscriptTrace(rootId, sectionId, branches, graph);
  if (!trace) return;
  const { section, roots } = trace;
  const kind = noteKind(section.kind, language);
  if (!kind) return;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const contributors = new Map<string, { author: ProofStep['author']; roles: Set<string> }>();
  const credit = (entry: Entry, role: string) => {
    const { author } = entry;
    const person = contributors.get(author.id) ?? { author, roles: new Set<string>() };
    person.roles.add(role);
    contributors.set(author.id, person);
    return { label: role, entry };
  };
  const threads: Thread[] = [];
  const editions = previousEditions(graph.byId.values());
  const collect = (step: ProofStep, notes: Trace['notes']) => {
    const on = step.id;
    for (const review of step.reviews ?? []) {
      threads.push({
        on,
        label: reviewLabel(review, language),
        open: openObjection(review),
        href: reviewLink(base, 'all', on, review.author.id),
        entries: [
          credit(review, tx('评议', 'Review')),
          ...(review.exchange ?? []).map(item => credit(item, exchangeLabel(item.outcome, language))),
        ],
      });
    }
    for (const { step: gap, review, recheck } of notes) {
      if (review) {
        if (recheck && step.respondsTo) {
          threads.push({
            on,
            label: tx('修订待复核', 'Revision awaiting review'),
            open: true,
            href: reviewLink(base, 'all', on, review.author.id),
            entries: [credit(review, tx('旧版异议', 'Earlier objection'))],
          });
        }
        continue;
      }
      const replies = gaps.get(gap.id)?.replies ?? [];
      const decision = gap.gapResolution;
      const confirmed = decision && replies.some(reply => reply.id === decision.replyId);
      threads.push({
        on,
        label: confirmed
          ? tx('提出者已确认回应', 'Reply confirmed by questioner')
          : replies.length
            ? tx('已有回应，待核查', 'Replied, still open')
            : tx('缺口待回应', 'Unanswered gap'),
        open: !confirmed,
        href: `${base}@gap-${gap.id}`,
        entries: [
          credit(gap, tx('提出缺口', 'Gap raised')),
          ...replies.map(reply =>
            credit(reply, reply.id === decision?.replyId ? tx('获确认的回应', 'Confirmed reply') : tx('回应', 'Reply')),
          ),
          ...(confirmed ? [credit(decision, tx('确认理由', 'Reason for confirmation'))] : []),
        ],
      });
    }
    const prior = editions.get(on);
    if (!prior || step.adopts?.stepId !== prior.id) return;
    const adoption = step.adopts;
    for (const annotation of prior.annotations ?? []) {
      if (!adoption.annotationIds.includes(annotation.id)) continue;
      const check = adoption.checks?.find(item => item.annotationId === annotation.id);
      threads.push({
        on,
        label: !check
          ? tx('批注已采纳，待复核', 'Annotation adopted, awaiting recheck')
          : check.decision === 'upheld'
            ? tx('采纳后仍有异议', 'Objection stands after revision')
            : tx('批注者已确认', 'Confirmed by annotator'),
        open: check?.decision !== 'resolved',
        href: manuscriptLink(base, roots.get(prior.id), prior.id, annotation.id),
        entries: [
          credit(annotation, tx('原批注', 'Annotation')),
          ...(annotation.response ? [credit(annotation.response, tx('作者回应', 'Author response'))] : []),
          ...(check ? [credit(check, tx('批注复核', 'Annotation recheck'))] : []),
        ],
      });
    }
  };
  credit(section, tx('本版作者', 'Author'));
  collect(section, trace.notes);
  const states: Record<Trace['premises'][number]['state'], string> = {
    current: '',
    disputed: tx('有异议', 'Disputed'),
    affected: tx('前提待核', 'Check premises'),
    outdated: tx('引用旧版', 'Earlier version cited'),
    unavailable: tx('已撤回或缺失', 'Unavailable'),
  };
  const premises = trace.premises.map(premise => {
    const { step, id, state } = premise;
    if (step) {
      credit(step, tx('前提作者', 'Premise author'));
      collect(step, premise.notes);
    }
    return {
      ...premise,
      label: states[state],
      href: step && manuscriptLink(base, roots.get(id), id),
    };
  });
  const route = manuscriptRoutes(branches).find(item => item.id === rootId);
  const latest = route?.steps.find(item => item.id === section.supersededBy);
  return {
    rootId,
    route: route?.title,
    section,
    kind,
    previous: editions.get(sectionId),
    latest,
    href: notesLink(base, rootId, sectionId),
    manuscript: manuscriptLink(base, rootId, sectionId),
    premises,
    contributors: [...contributors.values()],
    pending: threads.filter(thread => thread.open),
    recorded: threads.filter(thread => !thread.open),
    notice: tx(
      '引用固定到本版原文。评议与缺口随讨论更新，同行意见不代表证明成立或通过 Lean 核验。',
      'The citation pins this text. Reviews and gaps update with discussion. Peer feedback is not proof or Lean verification.',
    ),
  };
}

export type ProofNote = NonNullable<ReturnType<typeof proofNote>>;

export function noteCitation(note: ProofNote, problem: string, page: string) {
  const { section, kind, href } = note;
  const url = new URL(href, page);
  return `${section.author.name} (${section.createdAt.slice(0, 10)}). ${problem} · ${kind} [${section.id}]. TheoremOS. ${url.href}`;
}

export function literal(text: string) {
  const fence = '~'.repeat(Math.max(3, ...(text.match(/~+/gu) ?? []).map(run => run.length + 1)));
  return `${fence}\n${text}\n${fence}`;
}

export function noteMarkdown(note: ProofNote, problem: string, language: Language, page: string, exportedAt: string) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const url = (hash: string) => new URL(hash, page).href;
  const { section, kind, rootId } = note;
  const lines = [
    `# ${problem} · ${kind}`,
    literal(noteCitation(note, problem, page)),
    `${tx('路线', 'Approach')} ${rootId} · [${tx('原手稿', 'Manuscript')}](<${url(note.manuscript)}>)`,
    note.notice,
    `${tx('讨论快照', 'Discussion snapshot')} · ${exportedAt}`,
  ];
  if (note.route) lines.push(literal(note.route));
  if (section.supersededBy) lines.push(tx('引用的是旧版。', 'This is an earlier version.'));
  const append = (entry: Entry) => {
    lines.push(literal(`${entry.author.name} · ${entry.createdAt}\n\n${entry.body}`));
    if (entry.reference) lines.push(tx('出处', 'Source'), literal(entry.reference));
  };
  lines.push(`## ${kind} · ${section.id}`);
  append(section);
  if (section.changeSummary) lines.push(tx('修订说明', 'Revision summary'), literal(section.changeSummary));
  lines.push(`## ${tx('引用前提', 'Cited premises')}`);
  if (!note.premises.length) lines.push(tx('作者未列出前提。', 'The author listed no premises.'));
  for (const { parent, id, step, href, label } of note.premises) {
    const target = href ? `[${id}](<${url(href)}>)` : id;
    lines.push(`### ${parent} → ${target} ${label}`.trimEnd());
    if (step) append(step);
  }
  const discussion = (heading: string, threads: Thread[]) => {
    if (!threads.length) return;
    lines.push(`## ${heading}`);
    for (const thread of threads) {
      lines.push(`### ${thread.on} · [${thread.label}](<${url(thread.href)}>)`);
      for (const { label, entry } of thread.entries) {
        lines.push(label);
        append(entry);
      }
    }
  };
  discussion(tx('待核问题', 'Open issues'), note.pending);
  discussion(tx('评议与确认记录', 'Reviews and confirmations'), note.recorded);
  lines.push(`## ${tx('贡献者', 'Contributors')}`);
  lines.push(
    literal(note.contributors.map(({ author, roles }) => `${author.name} · ${[...roles].join(' / ')}`).join('\n')),
  );
  return lines.join('\n\n') + '\n';
}

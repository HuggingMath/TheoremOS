import type { ProofStep, ResearchEntry } from '../communityTypes';
import { openObjection } from '../shared';
import type { routeEvidence } from './consensusModel';
import { literal, noteKind } from './proofNotesModel';
import { bulletinLink, comparisonLink, manuscriptLink, reviewLink, type BulletinView } from './proofReviews';

type Period = BulletinView['period'];
type Language = 'zh' | 'en';
type Evidence = ReturnType<typeof routeEvidence>;
type Entry = Pick<ResearchEntry, 'author' | 'body' | 'createdAt' | 'reference'>;
type Item = Entry & {
  id: string;
  root: string;
  href: string;
  label: string;
  context?: string;
  affected?: string[];
  gapId?: string;
};

export function compileBulletin(evidence: Evidence, period: Period, base: string, language: Language) {
  if (!evidence.route) return;
  const { route, rows, priorities } = evidence;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const contributions = new Map<string, Item>();
  const disputes: Item[] = [];
  const gaps: Item[] = [];
  const item = (entry: Entry, id: string, root: string, label: string, href: string): Item => ({
    id,
    root,
    label,
    href,
    author: { id: entry.author.id, name: entry.author.name },
    createdAt: entry.createdAt,
    body: entry.body,
    reference: entry.reference,
  });
  const gapLink = (id: string) => `${base}@gap-${id}`;
  const contribute = (step: ProofStep, root: string) => {
    const kind =
      noteKind(step.kind, language) ??
      (step.kind === 'reference' ? tx('文献札记', 'Reference') : tx('路线设想', 'Approach'));
    const roles = [
      step.checkId && tx('独立复核', 'Independent check'),
      step.originalId && tx('修订', 'Revision'),
      kind,
    ];
    const row = item(step, step.id, root, roles.filter(Boolean).join(' · '), manuscriptLink(base, root, step.id));
    row.context = step.changeSummary;
    contributions.set(step.id, row);
  };
  for (const { step, root } of rows) contribute(step, root);
  for (const { step, root, reviews, rechecks, awaiting, issues } of rows) {
    const reviewHref = (author: string) => reviewLink(base, 'all', step.id, author);
    for (const review of reviews) {
      const href = reviewHref(review.author.id);
      const last = review.exchange?.at(-1);
      if (openObjection(review)) {
        const label =
          review.verdict === 'counterexample'
            ? tx('针对推理的候选反例', 'Proposed counterexample to the inference')
            : tx('条件有异议', 'Assumption disputed');
        disputes.push(item(last?.outcome === 'upheld' ? last : review, step.id, root, label, href));
      }
      if (last?.outcome === 'resolved' || review.verdict === 'resolved') {
        contributions.set(href, item(last ?? review, step.id, root, tx('评议人已释疑', 'Resolved by reviewer'), href));
      } else if (last?.outcome === 'response') {
        contributions.set(
          href,
          item(last, step.id, root, tx('作者回应，待复核', 'Author response awaiting review'), href),
        );
      }
    }
    for (const review of awaiting)
      disputes.push(
        item(
          review,
          step.id,
          root,
          tx('旧版异议待复核', 'Earlier objection awaiting recheck'),
          reviewHref(review.author.id),
        ),
      );
    for (const check of rechecks)
      disputes.push(
        item(
          check,
          step.id,
          root,
          tx('批注者保留异议', 'Annotator still objects'),
          comparisonLink(base, root, step.id, check.annotationId),
        ),
      );
    for (const gap of issues) {
      for (const result of gap.results) {
        contribute(result, root);
        contributions.get(result.id)!.gapId = gap.step.id;
      }
      const decision = gap.step.gapResolution;
      if (decision)
        contributions.set(
          decision.id,
          item(
            decision,
            gap.step.id,
            root,
            tx('缺口提出者已确认回应', 'Reply confirmed by questioner'),
            gapLink(gap.step.id),
          ),
        );
    }
  }
  for (const { gap, row, uses } of priorities) {
    const label = gap.replies.length
      ? tx('已有回应，待确认', 'Reply awaiting confirmation')
      : tx('待回应', 'Unanswered');
    const entry = item(gap.step, gap.step.id, row.root, label, gapLink(gap.step.id));
    entry.affected = uses.map(use => use.step.id);
    if (gap.step.check) entry.context = tx('复核邀请：', 'Check requested: ') + gap.step.check.body;
    gaps.push(entry);
  }
  const day = (entry: Item) => new Date(entry.createdAt).toISOString().slice(0, 10);
  const changes = [...contributions.values()];
  const dates = [...changes, ...disputes, ...gaps].map(day).sort();
  const end = dates.at(-1)!;
  const start =
    period === 'all'
      ? dates[0]!
      : new Date(Date.parse(end) - (Number(period) - 1) * 86400000).toISOString().slice(0, 10);
  const newest = (left: Item, right: Item) =>
    Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
    (left.href < right.href ? -1 : left.href > right.href ? 1 : 0);
  const progress = changes.filter(entry => day(entry) >= start).sort(newest);
  return {
    id: route.id,
    title: route.title ?? tx('研究路线', 'Research approach'),
    start,
    end,
    period,
    href: bulletinLink(base, route.id, period),
    sections: [
      { label: tx('本期进展', 'Progress this period'), entries: progress },
      { label: tx('仍有异议', 'Outstanding objections'), entries: disputes.sort(newest) },
      { label: tx('未解缺口', 'Open gaps'), entries: gaps },
    ] as const,
  };
}

export type Bulletin = NonNullable<ReturnType<typeof compileBulletin>>;

export function bulletinVersion(bulletin: Bulletin) {
  return bulletinDigest(JSON.stringify(bulletin));
}

export async function bulletinDigest(text: string) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest, 0, 8), value => value.toString(16).padStart(2, '0')).join('');
}

export function bulletinCitation(
  bulletin: Bulletin,
  problem: string,
  language: Language,
  page: string,
  version?: string,
) {
  const href = new URL(bulletin.href + (version ? '-v' + version : ''), page).href;
  const label = language === 'zh' ? '研究进展公报' : 'Progress bulletin';
  return `TheoremOS · ${problem} · ${label}\n${bulletin.title}\n${bulletin.start} — ${bulletin.end} UTC${version ? ' · ' + version : ''}\n${href}`;
}

export function bulletinMarkdown(
  bulletin: Bulletin,
  problem: string,
  language: Language,
  page: string,
  version?: string,
) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const lines = [
    `# ${problem} · ${tx('研究进展公报', 'Progress bulletin')}`,
    literal(bulletinCitation(bulletin, problem, language, page, version)),
    tx(
      '进展按所列日期汇总，异议与缺口覆盖全部当前记录。同行意见和确认不代表证明成立或通过 Lean 核验。',
      'Progress covers the dates shown. Objections and gaps cover all current records. Peer feedback and confirmations do not establish proof or Lean verification.',
    ),
  ];
  for (const section of bulletin.sections) {
    lines.push(`## ${section.label} · ${section.entries.length}`);
    for (const entry of section.entries) {
      lines.push(
        `### [${entry.label} · ${entry.id}](<${new URL(entry.href, page).href}>)`,
        literal(`${entry.author.name} · ${entry.createdAt}\n${entry.root}\n\n${entry.body}`),
      );
      if (entry.context) lines.push(literal(entry.context));
      if (entry.reference) lines.push(tx('出处', 'Reference'), literal(entry.reference));
      if (entry.gapId)
        lines.push(
          `[${tx('对应缺口', 'Related gap')}](<${new URL(bulletin.href.split('@')[0] + '@gap-' + entry.gapId, page).href}>)`,
        );
      if (entry.affected?.length) lines.push(tx('受影响的推导：', 'Downstream steps: ') + entry.affected.join(', '));
    }
  }
  return lines.join('\n\n') + '\n';
}

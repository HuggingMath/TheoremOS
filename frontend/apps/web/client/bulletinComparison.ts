import type { ResearchEntry } from '../communityTypes';
import { openObjection, type BulletinArchive, type BulletinEdition } from '../shared';
import { compileBulletin, type Bulletin } from './bulletinModel';
import { routeEvidence } from './consensusModel';
import { proofActivity, type paperIndex } from './paperDiscussions';
import { collectBranches, proofDependencies } from './proofGraph';
import { literal } from './proofNotesModel';
import { bulletinEditionLink, comparisonLink, reviewLink, type BulletinView } from './proofReviews';

type Evidence = ReturnType<typeof routeEvidence>;
type Item = Bulletin['sections'][number]['entries'][number];
type Decision = {
  body: string;
  href: string;
  name: string;
  createdAt: string;
  replyId?: string;
  reference?: string;
  response?: ResearchEntry;
};
type Change = Item & { decision?: Decision };

function responseRecord(entry?: ResearchEntry): ResearchEntry | undefined {
  if (!entry?.body.trim()) return;
  const { id, author, body, createdAt, reference } = entry;
  return { id, author, body, createdAt, reference };
}

export function archivedEvidence(
  edition: Pick<BulletinArchive, 'steps'>,
  root: string,
  findPaper: ReturnType<typeof paperIndex>,
) {
  const { steps } = edition;
  return routeEvidence(
    collectBranches(steps),
    proofDependencies(steps),
    proofActivity(steps, findPaper).gaps,
    findPaper,
    root,
  );
}

export function compareBulletins(
  before: Evidence,
  after: Evidence,
  period: BulletinView['period'],
  base: string,
  language: 'zh' | 'en',
) {
  if (!before.route || !after.route || before.route.id !== after.route.id) return;
  const prior = compileBulletin(before, period, base, language)!;
  const next = compileBulletin(after, period, base, language)!;
  const previousProgress = new Map(prior.sections[0].entries.map(entry => [entry.href, entry]));
  const additions = next.sections[0].entries.filter(entry => {
    const earlier = previousProgress.get(entry.href);
    return (
      !earlier || earlier.createdAt !== entry.createdAt || earlier.body !== entry.body || earlier.label !== entry.label
    );
  });
  const previous = [...prior.sections[1].entries, ...prior.sections[2].entries];
  const current = [...next.sections[1].entries, ...next.sections[2].entries];
  const pending = new Map(current.map(entry => [entry.href, entry]));
  const decisions = new Map<string, Decision>();
  for (const { step, root, issues, reviews } of after.rows) {
    for (const gap of issues) {
      const verdict = gap.step.gapResolution;
      const href = `${base}@gap-${gap.step.id}`;
      if (verdict)
        decisions.set(href, {
          href,
          body: verdict.body,
          name: verdict.author.name,
          createdAt: verdict.createdAt,
          replyId: verdict.replyId,
          response: responseRecord(
            gap.replies.find(
              reply => reply.id === verdict.replyId && reply.parentId === gap.step.id && !reply.supersededBy,
            ),
          ),
        });
    }
    for (const review of reviews) {
      const last = review.exchange?.at(-1);
      if (openObjection(review) || (last?.outcome !== 'resolved' && review.verdict !== 'resolved')) continue;
      const href = reviewLink(base, 'all', step.id, review.author.id);
      const decision = last ?? review;
      const preceding = last?.outcome === 'resolved' ? review.exchange?.at(-2) : undefined;
      const resolution = {
        href,
        body: decision.body,
        name: decision.author.name,
        createdAt: decision.createdAt,
        reference: decision.reference,
        response: preceding?.outcome === 'response' ? responseRecord(preceding) : undefined,
      };
      decisions.set(href, resolution);
      if (review.rechecked && step.respondsTo)
        decisions.set(reviewLink(base, 'all', step.respondsTo.stepId, review.author.id), resolution);
    }
    for (const check of step.adopts?.checks ?? []) {
      if (check.decision !== 'resolved') continue;
      const href = comparisonLink(base, root, step.id, check.annotationId);
      decisions.set(href, {
        href,
        body: check.body,
        name: check.author.name,
        createdAt: check.createdAt,
        reference: check.reference,
      });
    }
  }
  const confirmed: Change[] = [];
  const ongoing: Item[] = [];
  const absent: Item[] = [];
  for (const entry of previous) {
    const active = pending.get(entry.href);
    const decision = decisions.get(entry.href);
    if (active) {
      ongoing.push(active);
      pending.delete(entry.href);
    } else if (decision) confirmed.push({ ...entry, decision });
    else absent.push(entry);
  }
  return { additions, confirmed, ongoing, absent, opened: [...pending.values()] };
}

type Changes = NonNullable<ReturnType<typeof compareBulletins>>;

export function comparisonSections(changes: Changes, language: 'zh' | 'en') {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const labels = {
    additions: tx('新增或更新的进展', 'New or updated contributions'),
    confirmed: tx('已释疑或确认回应', 'Resolved or confirmed'),
    ongoing: tx('仍待复核', 'Still open'),
    opened: tx('新出现的异议或缺口', 'New objections or gaps'),
    absent: tx('本期未收录，未见确认', 'No longer listed, no confirmation'),
  };
  return (Object.keys(labels) as (keyof Changes)[]).map(key => ({
    key,
    label: labels[key],
    entries: (changes[key] as Change[]).map(entry => ({
      ...entry,
      anchor: key + '-' + entry.href.slice(entry.href.lastIndexOf('@') + 1),
    })),
  }));
}

type ComparisonSection = ReturnType<typeof comparisonSections>[number];

export function archivedComparison(
  base: string,
  root: string,
  period: BulletinView['period'],
  from: BulletinEdition,
  to: BulletinEdition,
  language: 'zh' | 'en',
) {
  if (from.id === to.id || Date.parse(from.createdAt) >= Date.parse(to.createdAt)) return;
  const earlier = bulletinEditionLink(base, root, period, from.id);
  const later = bulletinEditionLink(base, root, period, to.id);
  const href = bulletinEditionLink(base, root, period, to.id, from.id);
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const stamp = (item: BulletinEdition) => item.createdAt.slice(0, 16).replace('T', ' ') + ' UTC · ' + item.id;
  const range =
    period === 'all' ? tx('全部记录', 'All records') : tx(`每期 ${period} 天`, `${period} days per edition`);
  const heading = tx('研究进展公报 · 逐期对比', 'Progress bulletin · Edition comparison');
  const itemHref = (anchor: string) => href + '-item-' + anchor;
  const citation = (
    problem: string,
    title: string,
    page: string,
    item?: { label: string; entry: ComparisonSection['entries'][number] },
  ) =>
    [
      `TheoremOS · ${problem} · ${heading}`,
      title + ' · ' + range,
      tx('基准期：', 'Earlier: ') + stamp(from),
      tx('本期：', 'Later: ') + stamp(to),
      ...(item
        ? [
            [
              item.label,
              item.entry.decision ? tx('原问题', 'Original question') : item.entry.label,
              item.entry.author.name,
              item.entry.createdAt.slice(0, 10),
            ].join(' · '),
          ]
        : []),
      ...(item?.entry.decision?.response
        ? [
            tx('回应：', 'Response: ') +
              item.entry.decision.response.author.name +
              ' · ' +
              item.entry.decision.response.createdAt.slice(0, 10),
          ]
        : []),
      ...(item?.entry.decision
        ? [tx('确认：', 'Decision: ') + item.entry.decision.name + ' · ' + item.entry.decision.createdAt.slice(0, 10)]
        : []),
      new URL(item ? itemHref(item.entry.anchor) : href, page).href,
    ].join('\n');
  const markdown = (problem: string, title: string, page: string, sections: ReturnType<typeof comparisonSections>) => {
    const link = (label: string, hash: string) => `[${label}](<${new URL(hash, page).href}>)`;
    const lines = [
      `# ${problem} · ${heading}`,
      literal(citation(problem, title, page)),
      [
        link(tx('在线对比', 'Online comparison'), href),
        link(tx('基准期原文', 'Earlier edition'), earlier),
        link(tx('本期原文', 'Later edition'), later),
      ].join(' · '),
      tx(
        '新增进展按各期时段统计，未解问题不限时段。确认仅针对具体回应或异议，不代表证明成立。',
        'Contributions use each edition’s date range. Open issues span all dates. A decision addresses a specific reply or objection and does not establish a proof.',
      ),
    ];
    for (const { label, entries } of sections) {
      lines.push(`## ${label} · ${entries.length}`);
      for (const entry of entries) {
        lines.push(
          '### ' + link(entry.label + ' · ' + entry.id, entry.href),
          link(tx('定位到此条记录', 'View this entry in context'), itemHref(entry.anchor)),
          literal(entry.author.name + ' · ' + entry.createdAt + '\n\n' + entry.body),
        );
        if (entry.context) lines.push(literal(entry.context));
        if (entry.reference) lines.push(tx('出处', 'Reference'), literal(entry.reference));
        if (entry.gapId) lines.push(link(tx('对应缺口', 'Related gap'), base + '@gap-' + entry.gapId));
        if (entry.affected?.length) lines.push(tx('受影响的推导：', 'Downstream steps: ') + entry.affected.join(', '));
        const decision = entry.decision;
        if (!decision) continue;
        const { response, replyId } = decision;
        if (replyId) lines.push(link(tx('已确认的回应', 'Confirmed reply'), base + '@' + replyId));
        if (response) {
          if (!replyId) lines.push(link(tx('作者回应', 'Author response'), decision.href));
          lines.push(literal(response.author.name + ' · ' + response.createdAt + '\n\n' + response.body));
          if (response.reference) lines.push(tx('出处', 'Reference'), literal(response.reference));
        } else if (replyId) {
          lines.push(tx('本期未收录这条回应的正文。', 'The reply text is unavailable in this edition.'));
        }
        lines.push(
          link(tx('确认依据', 'Decision'), decision.href),
          literal(decision.name + ' · ' + decision.createdAt + '\n\n' + decision.body),
        );
        if (decision.reference) lines.push(tx('出处', 'Reference'), literal(decision.reference));
      }
    }
    return lines.join('\n\n') + '\n';
  };
  return {
    earlier,
    later,
    href,
    itemHref,
    citation,
    markdown,
    filename: `comparison-${root}-${period}-${from.id}-${to.id}-${language}.md`,
  };
}

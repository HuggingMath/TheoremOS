import type { ProofExchange, ProofReview, ProofStep } from '../communityTypes';
import { openObjection } from '../shared';

export const reviewFilters = ['all', 'disputed', 'pending', 'supported'] as const;
type ReviewFilter = (typeof reviewFilters)[number];
export type AtlasFocus = 'all' | 'bridges' | 'disputed' | 'gaps';
export type TreeFilter = 'all' | 'unanswered' | 'disputed';
export const timelineFilters = ['all', 'discussion', 'checks', 'revisions'] as const;
export type TimelineView = { category: (typeof timelineFilters)[number]; oldest: boolean; unread?: boolean };
export type BulletinView = {
  period: '7' | '30' | 'all';
  version?: string;
  archive?: string;
  from?: string;
  item?: string;
};
export type ReportPick = { rootId: string; sectionId: string };
export type ReportTarget = { reportId: string; editionId: string };
export type ReportView = { editing: boolean; picks: ReportPick[]; target?: ReportTarget };

export function editionLink(base: string, target: ReportTarget, edit?: ReportPick[]) {
  const href = `${base}@edition-${target.reportId}-at-${target.editionId}`;
  return edit ? `${href}-edit${edit.map(pick => `-${pick.rootId}.${pick.sectionId}`).join('')}` : href;
}
export const reportLimit = 12;

export function reportLink(base: string, picks: ReportPick[] = [], editing = false) {
  const selected = picks.map(({ rootId, sectionId }) => `${rootId}.${sectionId}`);
  return `${base}@report${editing && selected.length ? '-edit' : ''}${selected.map(pair => '-' + pair).join('')}`;
}

export type ReviewRoute = {
  filter: ReviewFilter;
  id?: string;
  reviewerId?: string;
  atlas?: AtlasFocus | 'bottlenecks';
  tree?: TreeFilter;
  timeline?: TimelineView;
  manuscript?: true;
  consensus?: true;
  bulletin?: BulletinView;
  notes?: true;
  report?: ReportView;
  compare?: true;
  sectionId?: string;
  annotationId?: string;
};
export type ReviewStatus = Exclude<ReviewFilter, 'all'>;

export function reviewRoute(value?: string): ReviewRoute | undefined {
  const tree = /^tree(?:-(unanswered|disputed))?(?:-(s[a-f0-9]{16}))?$/u.exec(value ?? '');
  if (tree) return { filter: 'all', tree: (tree[1] ?? 'all') as TreeFilter, id: tree[2] };
  if (value === 'bulletin') return { filter: 'all', bulletin: { period: '7' } };
  const bulletin =
    /^bulletin-(7|30|all)-(s[a-f0-9]{16})(?:-a([a-f0-9]{16}))?(?:-v([a-f0-9]{16}))?(?:-from-([a-f0-9]{16})(?:-item-([a-z]+-[a-z0-9.-]{1,144}))?)?$/u.exec(
      value ?? '',
    );
  if (bulletin?.[5] && bulletin[5] === bulletin[3]) return;
  if (bulletin?.[6] && !bulletin[3]) return;
  if (bulletin)
    return {
      filter: 'all',
      id: bulletin[2],
      bulletin: {
        period: bulletin[1] as BulletinView['period'],
        archive: bulletin[3],
        version: bulletin[4],
        from: bulletin[5],
        item: bulletin[6],
      },
    };
  const consensus = /^consensus(?:-(s[a-f0-9]{16}))?$/u.exec(value ?? '');
  if (consensus) return { filter: 'all', consensus: true, id: consensus[1] };
  const edition = /^edition-(r[a-f0-9]{16})-at-(v[a-f0-9]{16})(?:-edit((?:-[sa-f0-9.]+)*))?$/u.exec(value ?? '');
  if (edition) {
    const target = { reportId: edition[1]!, editionId: edition[2]! };
    const editing = edition[3] !== undefined;
    const picks = editing ? reviewRoute('report' + edition[3])?.report?.picks : [];
    if (!picks) return;
    return { filter: 'all', notes: true, report: { editing, picks, target } };
  }
  if (value === 'report') return { filter: 'all', notes: true, report: { editing: true, picks: [] } };
  if (value?.startsWith('report-')) {
    const parts = value.slice(7).split('-');
    const editing = parts[0] === 'edit';
    if (editing) parts.shift();
    if (!parts.length || parts.length > reportLimit) return;
    const picks: ReportPick[] = [];
    const seen = new Set<string>();
    for (const part of parts) {
      const match = /^(s[a-f0-9]{16})[.](s[a-f0-9]{16})$/u.exec(part);
      if (!match || seen.has(match[2]!)) return;
      seen.add(match[2]!);
      picks.push({ rootId: match[1]!, sectionId: match[2]! });
    }
    return { filter: 'all', notes: true, report: { editing, picks } };
  }
  const notes = /^notes(?:-(s[a-f0-9]{16})-at-(s[a-f0-9]{16}))?$/u.exec(value ?? '');
  if (notes) return { filter: 'all', notes: true, id: notes[1], sectionId: notes[2] };
  const manuscript =
    /^manuscript(?:-(s[a-f0-9]{16})(?:-at-(s[a-f0-9]{16})(-compare)?(?:-note-(n[a-f0-9]{16}))?)?)?$/u.exec(value ?? '');
  if (manuscript) {
    const [, id, sectionId, compare, annotationId] = manuscript;
    return {
      filter: 'all',
      manuscript: true,
      id,
      ...(sectionId && { sectionId }),
      ...(compare && { compare: true }),
      ...(annotationId && { annotationId }),
    };
  }
  const timeline = /^timeline(-unread)?(?:-(discussion|checks|revisions))?(-oldest)?(?:-(s[a-f0-9]{16}))?$/u.exec(
    value ?? '',
  );
  if (timeline) {
    const category = (timeline[2] ?? 'all') as TimelineView['category'];
    return {
      filter: 'all',
      timeline: { category, oldest: !!timeline[3], ...(timeline[1] && { unread: true }) },
      id: timeline[4],
    };
  }
  const atlas = /^atlas(?:-(bridges|disputed|gaps|bottlenecks))?(?:-(s[a-f0-9]{16}))?$/u.exec(value ?? '');
  if (atlas) return { filter: 'all', atlas: (atlas[1] ?? 'all') as ReviewRoute['atlas'], id: atlas[2] };
  const match = /^reviews(?:-(disputed|pending|supported))?(?:-(s[a-f0-9]{16})(?:-by-([a-f0-9]{24}))?)?$/u.exec(
    value ?? '',
  );
  if (match)
    return { filter: (match[1] ?? 'all') as ReviewFilter, id: match[2], ...(match[3] && { reviewerId: match[3] }) };
}

export function bulletinLink(base: string, rootId?: string, period: BulletinView['period'] = '7', version?: string) {
  return rootId ? `${base}@bulletin-${period}-${rootId}${version ? '-v' + version : ''}` : `${base}@bulletin`;
}

export function bulletinEditionLink(
  base: string,
  root: string,
  period: BulletinView['period'],
  archive?: string,
  from?: string,
) {
  return bulletinLink(base, root, period) + (archive ? '-a' + archive : '') + (from ? '-from-' + from : '');
}

export function treeLink(base: string, filter: TreeFilter = 'all', id?: string) {
  return base + '@tree' + (filter === 'all' ? '' : '-' + filter) + (id ? '-' + id : '');
}

export function consensusLink(base: string, rootId?: string) {
  return `${base}@consensus${rootId ? '-' + rootId : ''}`;
}

export function notesLink(base: string, ...target: [] | [rootId: string, sectionId: string]) {
  return target.length ? `${base}@notes-${target[0]}-at-${target[1]}` : `${base}@notes`;
}

export function manuscriptLink(base: string, rootId?: string, sectionId?: string, annotationId?: string) {
  const route = `${base}@manuscript${rootId ? `-${rootId}` : ''}`;
  return rootId && sectionId ? `${route}-at-${sectionId}${annotationId ? `-note-${annotationId}` : ''}` : route;
}

export function comparisonLink(base: string, rootId: string, sectionId: string, annotationId?: string) {
  return `${manuscriptLink(base, rootId, sectionId)}-compare${annotationId ? `-note-${annotationId}` : ''}`;
}

export function timelineLink(base: string, view: TimelineView = { category: 'all', oldest: false }, id?: string) {
  const category = view.category === 'all' ? '' : `-${view.category}`;
  return `${base}@timeline${view.unread ? '-unread' : ''}${category}${view.oldest ? '-oldest' : ''}${id ? `-${id}` : ''}`;
}

export function atlasLink(base: string, focus: AtlasFocus | 'bottlenecks', id?: string) {
  return `${base}@atlas${focus === 'all' ? '' : `-${focus}`}${id ? `-${id}` : ''}`;
}

export function reviewLink(base: string, filter: ReviewFilter, id?: string, reviewerId?: string) {
  const by = id && reviewerId ? `-by-${reviewerId}` : '';
  return `${base}@reviews${filter === 'all' ? '' : `-${filter}`}${id ? `-${id}` : ''}${by}`;
}

export function exchangeLabel(outcome: ProofExchange['outcome'], language: 'zh' | 'en') {
  if (outcome === 'response') return language === 'zh' ? '作者回应' : 'Author response';
  if (outcome === 'upheld') return language === 'zh' ? '保留异议' : 'Objection stands';
  return language === 'zh' ? '评议人确认释疑' : 'Resolved by reviewer';
}

export function reviewLabel(review: ProofReview, language: 'zh' | 'en') {
  if (review.verdict === 'resolved') return exchangeLabel('resolved', language);
  if (review.rechecked) return exchangeLabel('upheld', language);
  if (review.verdict === 'missing') return language === 'zh' ? '缺少条件' : 'Missing assumption';
  if (review.verdict === 'sound') return language === 'zh' ? '推导成立' : 'Sound as stated';
  return language === 'zh' ? '提出反例' : 'Counterexample proposed';
}

export function reviewStatus(step: ProofStep): ReviewStatus | undefined {
  if (!step.body || step.kind === 'gap' || step.kind === 'reference') return;
  if (step.reviews?.some(openObjection)) return 'disputed';
  return step.reviews?.some(review => review.verdict === 'sound') ? 'supported' : 'pending';
}

export function reviewOverview(branches: { entries: ProofStep[] }[]) {
  const counts = { all: 0, disputed: 0, pending: 0, supported: 0 };
  const routes = branches.flatMap(({ entries }) => {
    const nodes = entries.flatMap(step => {
      if (step.supersededBy) return [];
      const status = reviewStatus(step);
      if (!status) return [];
      counts[status]++;
      counts.all++;
      return [{ step, status }];
    });
    return nodes.length ? [{ root: entries[0]!, nodes }] : [];
  });
  return { counts, routes };
}

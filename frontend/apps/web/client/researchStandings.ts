import { communityRanks, researchCategory, type ResearchContributors, type ResearchCredit } from '../communityTypes';
import { openProblems } from './openProblems';
import { reviewLink } from './proofReviews';

const catalog = new Map(openProblems.map(problem => [problem.id, problem]));
export type ResearchCategory = ReturnType<typeof researchCategory>;

function evidenceLink(item: ResearchCredit, author: string) {
  const base = '#research-open-' + item.problemId;
  if (item.kind === 'verified') return base + '@lemma-' + item.taskId.toLowerCase();
  if (item.kind === 'review') return reviewLink(base, 'all', item.stepId, author);
  return base + (item.kind === 'gap' ? '@gap-' : '@') + item.stepId;
}

export function researchStandings(data: ResearchContributors, category: ResearchCategory, period: 'week' | 'all') {
  // The open-problem catalog belongs to this web edition. Filter before ranking so every credit can be opened.
  const rows = data.members.flatMap(({ credits, ...member }) => {
    const entries = credits.flatMap(item => {
      if (researchCategory(item) !== category || (period === 'week' && item.createdAt < data.since)) return [];
      const problem = catalog.get(item.problemId);
      return problem ? [{ item, problem, href: evidenceLink(item, member.playerId) }] : [];
    });
    return entries.length ? [{ ...member, entries, problems: entries.length }] : [];
  });
  return communityRanks(rows, row => row.problems);
}

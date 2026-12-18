import type { PremiseIssue, ProofStep } from '../communityTypes';
import {
  bulletinSource,
  bulletinSourceText,
  currentPremiseCheck,
  openObjection,
  premiseIssues,
  reviewCursor,
  type BulletinArchive,
} from '../shared';
import { bulletinBookmarkKey } from './bulletinBookmark';
import { archivedEvidence, compareBulletins } from './bulletinComparison';
import type { paperIndex } from './paperDiscussions';
import { collectBranches, proofDependencies } from './proofGraph';
import { bulletinEditionLink } from './proofReviews';

export function savedApproaches(
  steps: ProofStep[],
  problem: string,
  signed: boolean,
  owner: string | undefined,
  read: (key: string) => string | null,
) {
  return steps.flatMap(step => {
    if (step.kind !== 'approach' || !step.body || step.supersededBy) return [];
    const root = step.originalId ?? step.id;
    const key = bulletinBookmarkKey(problem, root, signed, owner);
    const saved = key && read(key);
    if (!saved || !/^[a-f0-9]{16}$/u.test(saved)) return [];
    return [{ root, saved, title: step.title }];
  });
}

function premiseAlert(issue: PremiseIssue, source?: ProofStep, prior?: ProofStep) {
  const { id, state, direct, latest } = issue;
  const active = source?.reviews?.filter(openObjection) ?? [];
  const earlier = new Set(
    prior?.reviews?.filter(openObjection).map(review => review.author.id + ':' + reviewCursor(review)),
  );
  const added = active.find(review => !earlier.has(review.author.id + ':' + reviewCursor(review)));
  const changed = prior?.supersededBy !== source?.supersededBy || !!added || (!!prior?.body && !source?.body);
  const since = !prior || !source ? 'current' : changed ? 'changed' : 'existing';
  return {
    id,
    state,
    direct,
    since,
    latest,
    reviewer: state === 'disputed' ? (added ?? active[0])?.author.id : undefined,
  } as const;
}

export function premiseChanges(steps: ProofStep[], root: string, archived?: ProofStep[]) {
  const branch = collectBranches(steps).find(route => route.entries[0]?.id === root);
  const graph = proofDependencies(steps);
  const targets = (branch?.entries ?? []).filter(
    step => step.body && !step.supersededBy && graph.affected.has(step.id),
  );
  const prior = new Map(archived?.map(step => [step.id, step]));
  const questions = new Map<string, string>();
  for (const item of steps) {
    if (item.body && item.subproblem) questions.set(item.subproblem.replyId, item.id);
  }
  const rows = targets.map(step => {
    const issues = premiseIssues(step, graph.byId);
    const causes = issues.map(issue => premiseAlert(issue, graph.byId.get(issue.id), prior.get(issue.id)));
    const checked = currentPremiseCheck(step, issues);
    const concerns = checked?.replies?.filter(reply => reply.verdict === 'concern') ?? [];
    const questionId = concerns[0] && questions.get(concerns[0].id);
    return { step, causes, checked, concerns, questionId };
  });
  return rows.sort(
    (left, right) =>
      Number(!!right.concerns.length) - Number(!!left.concerns.length) ||
      Number(!!left.checked) - Number(!!right.checked) ||
      Number(right.step.mine) - Number(left.step.mine),
  );
}

export function bulletinReturn(
  bookmark: ReturnType<typeof savedApproaches>[number],
  edition: BulletinArchive,
  steps: ProofStep[],
  findPaper: ReturnType<typeof paperIndex>,
  base: string,
  language: 'zh' | 'en',
) {
  const { root, saved } = bookmark;
  if (edition.id !== saved || !Array.isArray(edition.steps)) return;
  const current = bulletinSource(steps, root);
  if (!current) return;
  const before = archivedEvidence(edition, root, findPaper);
  if (!before.route) return;
  const original = bulletinEditionLink(base, root, 'all', saved);
  if (bulletinSourceText(current) === bulletinSourceText(edition.steps)) return { original };
  const after = archivedEvidence({ steps }, root, findPaper);
  const changes = compareBulletins(before, after, 'all', base, language);
  if (!changes) return;
  return { original, changes, compare: bulletinEditionLink(base, root, 'all', undefined, saved) };
}

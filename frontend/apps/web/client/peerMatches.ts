import type { ProofStep } from '../communityTypes';
import { collectBranches } from './proofGraph';
import type { ContributionPath } from './contributionPaths';

const priority = [
  'pathReply',
  'pathQuestion',
  'pathReview',
  'premise',
  'uses',
  'shared',
  'parent',
  'response',
  'task',
  'route',
  'problem',
] as const;
export type MatchReason = (typeof priority)[number];
export type PeerMatch = { evidence: ProofStep; reason: MatchReason };

export function peerMatches(steps: ProofStep[], target: ProofStep, path?: ContributionPath) {
  const current = steps.filter(step => step.body && !step.supersededBy);
  if (!current.some(step => step.id === target.id)) return [];
  const excluded = new Set([target.author.id]);
  if (target.joint) excluded.add(target.joint.coauthor.id);
  const check = target.check;
  if (check) {
    excluded.add(check.author.id);
    for (const participant of check.participants) excluded.add(participant.id);
  }
  for (const step of steps) {
    if (step.mine || (check && step.parentId === target.id && step.checkId === check.id && step.body)) {
      excluded.add(step.author.id);
    }
  }
  const branch = collectBranches(steps).find(group => group.entries.some(item => item.id === target.id));
  const route = new Set(branch?.entries.map(step => step.id));
  const available = new Set(current.map(step => step.id));
  const premises = new Set(target.dependsOn?.filter(id => available.has(id)));
  const reasonFor = (step: ProofStep): MatchReason => {
    if (step.id === path?.reply?.id) return 'pathReply';
    if (step.id === path?.question.id) return 'pathQuestion';
    if (step.id === path?.finding?.id) return 'pathReview';
    if (premises.has(step.id)) return 'premise';
    if (step.dependsOn?.includes(target.id)) return 'uses';
    if (step.dependsOn?.some(id => premises.has(id))) return 'shared';
    if (target.parentId === step.id) return 'parent';
    if (step.parentId === target.id) return 'response';
    if (target.taskId && target.taskId === step.taskId) return 'task';
    return route.has(step.id) ? 'route' : 'problem';
  };
  const matches = new Map<string, PeerMatch>();
  for (const evidence of current) {
    if (excluded.has(evidence.author.id)) continue;
    const reason = reasonFor(evidence);
    const previous = matches.get(evidence.author.id);
    if (!previous || priority.indexOf(reason) <= priority.indexOf(previous.reason)) {
      matches.set(evidence.author.id, { evidence, reason });
    }
  }
  return [...matches.values()].sort((left, right) => priority.indexOf(left.reason) - priority.indexOf(right.reason));
}

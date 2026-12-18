import type { ProofStep } from '../communityTypes';
import { reviewStatus } from './proofReviews';

export type Branch = { entries: ProofStep[]; helpful: number; latest: number; gaps: number };

export function approachTitle(entries: ProofStep[]) {
  return entries.find(step => step.kind === 'approach' && step.body && !step.supersededBy)?.title;
}

export function collectBranches(steps: ProofStep[]) {
  const branches: Branch[] = [];
  const byId = new Map<string, Branch>();
  steps.forEach((step, index) => {
    const origin = step.originalId ?? step.parentId;
    const branch = origin && byId.get(origin);
    const current: Branch = branch || { entries: [], helpful: 0, latest: index, gaps: 0 };
    if (!branch) branches.push(current);
    byId.set(step.id, current);
    current.entries.push(step);
    if (!step.supersededBy) current.helpful += step.helpful;
    if (step.body) current.latest = index;
    if (step.body && step.kind === 'gap') current.gaps++;
  });
  return branches.filter(branch => branch.entries.some(item => item.body));
}

export function proofDependencies(steps: ProofStep[]) {
  const byId = new Map(steps.map(step => [step.id, step]));
  const uses = new Map<string, ProofStep[]>();
  const affected = new Set<string>();
  for (const step of steps) {
    if (!step.body) continue;
    for (const id of step.dependsOn ?? []) {
      const premise = byId.get(id);
      if (!premise?.body || premise.supersededBy || reviewStatus(premise) === 'disputed' || affected.has(id)) {
        affected.add(step.id);
      }
      const children = uses.get(id) ?? [];
      children.push(step);
      uses.set(id, children);
    }
  }
  const downstream = (seeds: string[], included?: ReadonlySet<string>) => {
    const visited = new Set(seeds);
    const queue = seeds.map(id => ({ id, depth: 0 }));
    const results: { step: ProofStep; depth: number }[] = [];
    for (const current of queue) {
      for (const step of uses.get(current.id) ?? []) {
        if (visited.has(step.id) || (included && !included.has(step.id))) continue;
        visited.add(step.id);
        const depth = current.depth + 1;
        queue.push({ id: step.id, depth });
        if (!step.supersededBy) results.push({ step, depth });
      }
    }
    return results;
  };
  return { byId, affected, downstream };
}

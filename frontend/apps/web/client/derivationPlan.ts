import {
  routeClarification,
  routeSteps,
  type ProofBlock,
  type RouteComparison,
  type TeamLemma,
} from '../communityTypes';

export type Passage = Pick<ProofBlock, 'route' | 'step'> & { clarification?: number };
export type RoutePair = Pick<RouteComparison, 'left' | 'leftStep' | 'right' | 'rightStep' | 'relation'>;

export function derivationPlan(lemma: TeamLemma) {
  const version = lemma.versions.length;
  const blocks = lemma.assembly?.base === version ? lemma.assembly.blocks : [];
  const lanes = (lemma.routes ?? [])
    .filter(route => route.base === version)
    .map(route => ({
      route,
      steps: routeSteps(route.body),
      unresolved: route.challenges.filter(issue => !issue.resolvedAt).length,
    }));
  const byId = new Map(lanes.map(lane => [lane.route.number, lane]));
  const notes = (lemma.comparisons ?? []).filter(
    note => byId.get(note.left)?.steps[note.leftStep - 1] && byId.get(note.right)?.steps[note.rightStep - 1],
  );
  return { lanes, byId, notes, blocks };
}

export function pairNotes(notes: RouteComparison[], left: number, right: number) {
  return notes.flatMap(note => {
    if (note.left === left && note.right === right) return [{ note, first: note.leftStep, second: note.rightStep }];
    if (note.left === right && note.right === left) return [{ note, first: note.rightStep, second: note.leftStep }];
    return [];
  });
}

export function stagePassages(lemma: TeamLemma, selected: Passage[]) {
  const { byId, blocks } = derivationPlan(lemma);
  const next = blocks.slice();
  for (const { route, step, clarification } of selected) {
    const lane = byId.get(route);
    const body = lane?.steps[step - 1];
    if (!lane || !body) return;
    let index = next.findIndex(item => item.route === route && item.step === step);
    if (index < 0) index = next.push({ route, step, body }) - 1;
    if (clarification !== undefined) {
      if (!routeClarification(lane.route, step, clarification)) return;
      const block = next[index]!;
      const refs = block.clarifications ?? [];
      if (!refs.includes(clarification)) next[index] = { ...block, clarifications: [...refs, clarification] };
    }
  }
  if (next.length > 32 || new Set(next.map(block => block.route)).size > 8) return;
  return next;
}

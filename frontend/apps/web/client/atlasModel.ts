import type { ProofStep } from '../communityTypes';
import type { ProofGap } from './paperDiscussions';
import { reviewStatus } from './proofReviews';

export const atlasSize = { width: 134, height: 54, column: 170, row: 76 };

type AtlasNode = {
  step: ProofStep;
  branch: string;
  status: 'gap' | 'answered' | 'confirmed' | 'historical' | 'disputed' | 'supported' | 'pending';
  left: number;
  top: number;
  depth: number;
  uses: string[];
  bridge: boolean;
};

export function proofAtlas(steps: ProofStep[], branches: { entries: ProofStep[] }[], gaps: Map<string, ProofGap>) {
  const branchOf = new Map<string, string>();
  for (const { entries } of branches) {
    for (const step of entries) branchOf.set(step.id, entries[0]!.id);
  }
  const included = new Set<string>();
  for (const step of steps.slice().reverse()) {
    const argument = reviewStatus(step) && (!step.supersededBy || included.has(step.id));
    if (!step.body || (!gaps.has(step.id) && !argument)) continue;
    included.add(step.id);
    for (const premise of step.dependsOn ?? []) included.add(premise);
  }
  const nodes = new Map<string, AtlasNode>();
  const edges: { from: AtlasNode; to: AtlasNode }[] = [];
  const groups = new Map<string, AtlasNode[]>();
  let columns = 4;
  for (const step of steps) {
    const branch = branchOf.get(step.id);
    if (!branch || !step.body || !included.has(step.id)) continue;
    const gap = gaps.get(step.id);
    const status = gap
      ? gap.step.gapResolution
        ? 'confirmed'
        : gap.replies.length
          ? 'answered'
          : 'gap'
      : step.supersededBy
        ? 'historical'
        : reviewStatus(step);
    if (!status) continue;
    const node: AtlasNode = { step, status, branch, left: 0, top: 0, depth: 0, uses: [], bridge: false };
    for (const id of step.dependsOn ?? []) {
      const from = nodes.get(id);
      if (!from) continue;
      from.uses.push(step.id);
      if (from.branch !== branch) from.bridge = true;
      node.depth = Math.max(node.depth, from.depth + 1);
      edges.push({ from, to: node });
    }
    nodes.set(step.id, node);
    const group = groups.get(branch) ?? [];
    group.push(node);
    groups.set(branch, group);
    columns = Math.max(columns, node.depth + 1);
  }
  let height = 0;
  const lanes: { id: string; title: string | undefined; top: number; nodes: AtlasNode[] }[] = [];
  for (const { entries } of branches) {
    const root = entries[0]!;
    const group = groups.get(root.id);
    if (!group) continue;
    const occupied = new Set<number>();
    const linked = (node: AtlasNode) => node.uses.length > 0 || node.depth > 0;
    const ordered = group.slice().sort((left, right) => Number(linked(right)) - Number(linked(left)));
    let free = 0;
    for (const node of ordered) {
      while (occupied.has(free)) free++;
      let slot = linked(node) ? node.depth : free;
      while (occupied.has(slot)) slot += columns;
      occupied.add(slot);
      node.left = 20 + (slot % columns) * atlasSize.column;
      node.top = height + 52 + Math.floor(slot / columns) * atlasSize.row;
    }
    const rows = Math.floor(Math.max(...occupied) / columns) + 1;
    const title = root.title ?? group.find(node => node.step.originalId === root.id)?.step.title;
    lanes.push({ id: root.id, title, top: height, nodes: group });
    height += 52 + rows * atlasSize.row;
  }
  const all = lanes.flatMap(lane => lane.nodes);
  const targets = {
    all,
    bridges: all.filter(node => node.bridge),
    disputed: all.filter(node => node.status === 'disputed'),
    gaps: all.filter(node => node.status === 'gap' || node.status === 'answered'),
  };
  return { nodes, lanes, edges, height, width: columns * atlasSize.column + 4, targets };
}

export function atlasPath(from: AtlasNode, to: AtlasNode) {
  const start = from.left + atlasSize.width;
  const middle = from.top + atlasSize.height / 2;
  const end = to.left - 4;
  const bottom = to.top + atlasSize.height / 2;
  if (to.depth === from.depth + 1) return `M${start} ${middle} H${start + 16} V${bottom} H${end}`;
  return `M${start} ${middle} h16 V${from.top + atlasSize.height + 10} H${end - 12} V${bottom} H${end}`;
}

export function checkPacking(edgeText: string, weightText: string) {
  const tokens = (text: string) => text.trim().split(/\s+/u);
  const weights = tokens(weightText);
  if (weights.length > 12 || weights.some(value => !/^\d+$/u.test(value))) return 'weights';
  const capacities = weights.map(Number);
  if (capacities.some(value => value > 18)) return 'weights';
  const lines = edgeText.trim().split(/[;；\n]/u);
  if (lines.length > 30) return 'edges';
  const edges: number[][] = [];
  const masks: number[] = [];
  for (const line of lines) {
    const labels = tokens(line);
    if (labels.some(label => !/^\d+$/u.test(label))) return 'edges';
    const vertices = labels.map(label => Number(label) - 1);
    if (new Set(vertices).size !== vertices.length || vertices.some(vertex => vertex < 0 || vertex >= weights.length))
      return 'edges';
    const mask = vertices.reduce((bits, vertex) => bits | (1 << vertex), 0);
    if (masks.some(other => (mask & other) === mask || (mask & other) === other)) return 'clutter';
    edges.push(vertices);
    masks.push(mask);
  }

  const minors = checkMinors(masks, capacities.length);
  const matchesLift = minors.witness?.weights.every((weight, index) => weight === capacities[index]) ?? false;
  if (!matchesLift && capacities.reduce((sum, value) => sum + value, 0) > 18) return 'weights';
  return { ...optimize(edges, masks, capacities), minors, matchesLift, masks, size: capacities.length };
}

export type WeightCheck = {
  limit: number;
  counts: number[];
  complete: boolean;
  gap?: number[];
};

export function* checkAllWeights({ masks, size }: { masks: number[]; size: number }): Generator<WeightCheck> {
  const limit = Math.max(Math.ceil(size / 2), Math.floor(size - Math.sqrt(4 * size + 1) + 1));
  const covers: number[] = [];
  for (let subset = 1; subset < 1 << size; subset++) {
    if (masks.every(edge => edge & subset) && !covers.some(cover => (cover & subset) === cover)) covers.push(subset);
  }
  const cardinality = new Uint8Array(1 << size);
  for (let bits = 1; bits < cardinality.length; bits++) cardinality[bits] = 1 + cardinality[bits & (bits - 1)];
  const incident = Array.from({ length: size }, (_, index) =>
    covers.flatMap((cover, row) => (cover & (1 << index) ? [row] : [])),
  );
  const costs = new Uint8Array(covers.length);
  const weights = new Array<number>(size).fill(0);
  const counts: number[] = [];
  let visits = 0;
  let gap: number[] | undefined;

  function* visit(order: number, blocked: number, support: number): Generator<WeightCheck> {
    if (++visits % 256 === 0) yield { limit, counts: counts.slice(), complete: false };
    let choices = 0;
    let tight = 0;
    for (let row = 0; row < covers.length; row++) {
      if (costs[row] === order) tight |= covers[row];
      if (costs[row] >= order) continue;
      const available = covers[row] & ~blocked;
      if (!available) return;
      if (!choices || cardinality[available] < cardinality[choices]) choices = available;
    }
    if (!choices) {
      if (support & ~tight) return;
      counts[order - 1]++;
      const reducible = masks.some(
        edge =>
          (edge & support) === edge &&
          covers.every((cover, row) => costs[row] - cardinality[cover & edge] >= order - 1),
      );
      if (!reducible) gap = weights.slice();
      return;
    }
    while (choices && !gap) {
      const bit = choices & -choices;
      const index = 31 - Math.clz32(bit);
      weights[index]++;
      for (const row of incident[index]) costs[row]++;
      yield* visit(order, blocked, support | bit);
      for (const row of incident[index]) costs[row]--;
      weights[index]--;
      blocked |= bit;
      choices ^= bit;
    }
  }

  for (let order = 1; order <= limit; order++) {
    counts.push(0);
    yield* visit(order, 0, 0);
    if (gap) break;
  }
  yield { limit, counts: counts.slice(), gap, complete: true };
}

function optimize(edges: number[][], masks: number[], capacities: number[]) {
  let cover: number[] = [];
  let cost = Infinity;
  for (let subset = 1; subset < 1 << capacities.length; subset++) {
    if (!masks.every(mask => (mask & subset) !== 0)) continue;
    const selected = capacities.map((_, index) => index).filter(index => subset & (1 << index));
    const total = selected.reduce((sum, index) => sum + capacities[index], 0);
    if (total < cost) {
      cost = total;
      cover = selected.map(index => index + 1);
    }
  }

  const memo = new Map<string, number[]>();
  function best(remaining: number[]): number[] {
    const key = remaining.join(',');
    const saved = memo.get(key);
    if (saved) return saved;
    let packing: number[] = [];
    for (const [index, edge] of edges.entries()) {
      if (edge.some(vertex => !remaining[vertex])) continue;
      const next = remaining.slice();
      for (const vertex of edge) next[vertex]--;
      const tail = best(next);
      if (tail.length >= packing.length) packing = [index + 1, ...tail];
    }
    memo.set(key, packing);
    return packing;
  }
  return { packing: best(capacities), cover, cost };
}

function checkMinors(masks: number[], size: number) {
  const full = (1 << size) - 1;
  const cardinality = new Uint8Array(full + 1);
  const matching = new Uint8Array(full + 1);
  const covering = new Uint8Array(full + 1);
  for (let bits = 1; bits <= full; bits++) cardinality[bits] = cardinality[bits & (bits - 1)] + 1;

  let checked = 0;
  let originalMatching = 0;
  let originalCover = 0;
  let failure: { kept: number; deleted: number; contracted: number; edges: number[] } | undefined;
  for (let contracted = 0; contracted <= full; contracted++) {
    const free = full ^ contracted;
    const projected = masks.map(mask => mask & free);
    if (projected.includes(0)) continue;
    const minimal = [...new Set(projected)].filter(
      edge => !projected.some(other => other !== edge && (other & edge) === other),
    );

    for (let deleted = free; ; deleted = (deleted - 1) & free) {
      const kept = free ^ deleted;
      checked++;
      let firstEdge = 0;
      let maximum = 0;
      for (const edge of minimal) {
        if (edge & deleted) continue;
        firstEdge ||= edge;
        maximum = Math.max(maximum, 1 + matching[kept ^ edge]);
      }
      matching[kept] = maximum;
      let minimum = firstEdge ? size : 0;
      for (let bits = firstEdge; bits; bits &= bits - 1) {
        const vertex = bits & -bits;
        minimum = Math.min(minimum, 1 + covering[kept ^ vertex]);
      }
      covering[kept] = minimum;
      if (kept === full) {
        originalMatching = maximum;
        originalCover = minimum;
      }
      if (maximum < minimum && (!failure || cardinality[kept] < cardinality[failure.kept])) {
        failure = { kept, deleted, contracted, edges: minimal.filter(edge => !(edge & deleted)) };
      }
      if (!deleted) break;
    }
  }

  const counts = { checked, skipped: 3 ** size - checked, originalMatching, originalCover };
  if (!failure) return { ...counts, witness: null };
  const vertices = Array.from({ length: size }, (_, index) => index);
  const indices = (mask: number) => vertices.filter(index => mask & (1 << index));
  const labels = (mask: number) => indices(mask).map(index => index + 1);
  const edges = failure.edges.map(indices);
  const { packing, cover } = optimize(
    edges,
    failure.edges,
    vertices.map(() => 1),
  );
  const { deleted, contracted } = failure;
  const weights = vertices.map(index => {
    const bit = 1 << index;
    if (deleted & bit) return 0;
    return contracted & bit ? cover.length : 1;
  });
  return {
    ...counts,
    witness: {
      deleted: labels(deleted),
      contracted: labels(contracted),
      weights,
      edges: failure.edges.map(labels),
      packing: packing.map(row => labels(failure.edges[row - 1])),
      cover,
    },
  };
}

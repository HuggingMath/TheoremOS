// The strip follows Dinh–Ip, arXiv:2602.21902v1, §§4.3–4.4.
// Edge E(u,v) has weight 2 at u and 1 at v. Triangle and rank-one edge labels are unordered.
export type Triangle = [number, number, number];
// Hex keys avoid V8 collisions between large integers with identical low bits.
type Terms = Map<string, { code: bigint; coefficient: number }>;
export const maxTurns = 16,
  maxCount = 240;
export function readPolygon(raw: string) {
  const source = raw.trim().replace(/^(?:P|\\mathcal(?:\{P\}|\s+P))\s*(?=\()/u, '');
  const text = source.startsWith('(') && source.endsWith(')') ? source.slice(1, -1) : source;
  if (text.length > 350 || !/^\s*(?:0|[1-9]\d?)(?:\s*[,，]\s*(?:0|[1-9]\d?))*\s*$/u.test(text))
    return { error: 'format' } as const;
  const input = text.split(/[,，]/u).map(Number);
  const padded = input.at(-1) === 0;
  if (padded && input.length % 2 !== 0) return { error: 'padding' } as const;
  const digits = padded ? input.slice(0, -1) : input;
  if (!digits.length || digits.some(p => !p)) return { error: 'positive' } as const;
  if (digits.length > 1 && digits.at(-1) === 1) return { error: 'last' } as const;
  const size = digits.reduce((total, p) => total + p, 0);
  if (size > 64) return { error: 'size' } as const;
  let previous = 1n,
    value = 1n,
    oldDen = 0n,
    denominator = 1n;
  const rows = digits.map(digit => {
    [previous, value] = [value, BigInt(digit) * value + previous];
    [oldDen, denominator] = [denominator, BigInt(digit) * denominator + oldDen];
    return { digit, value, denominator };
  });
  return { input, digits, padded, size, rows, value, previous, denominator, oldDen };
}
export type Polygon = Exclude<ReturnType<typeof readPolygon>, { error: string }>;

// A=0, B is the last vertex. The stationary endpoint on the last run is V.
export function makeStrip(digits: number[]) {
  const ends = [1, 2];
  const triangles: Triangle[] = [[0, 1, 2]];
  let vertex = 3;
  digits.forEach((p, i) => {
    const moving = i % 2;
    const turns = p - (i === digits.length - 1 ? 1 : 0);
    for (let j = 0; j < turns; j++) {
      triangles.push([ends[0]!, ends[1]!, vertex]);
      ends[moving] = vertex++;
    }
  });
  triangles.push([ends[0]!, ends[1]!, vertex]);
  return { triangles, end: vertex, stationary: ends[digits.length % 2]! };
}

// A monomial is a balanced radix-256 integer. A seed exponent starts at most 1 in
// absolute value and each flip adds at most two single-variable ratios. For 16
// flips every digit stays in [-33,33], so equality here is exact, without hashing.
export function exponents(code: bigint, width: number) {
  const result: number[] = [];
  // Move each signed digit into [0,255] and read four exponents at a time.
  for (let i = 0; i < width; i += 4) {
    const shifted = code + 0x80808080n;
    const bytes = Number(shifted & 0xffffffffn);
    for (let j = 0; j < 4 && i + j < width; j++) result.push(((bytes >>> (8 * j)) & 255) - 128);
    code = shifted >> 32n;
  }
  if (code !== 0n) throw Error('Unknown seed variable');
  return result;
}
function shiftedSum(left: Terms, leftShift: bigint, right: Terms, rightShift: bigint) {
  const result: Terms = new Map();
  function copy(source: Terms, shift: bigint) {
    for (const term of source.values()) {
      const code = term.code + shift;
      const key = code.toString(16);
      const previous = result.get(key);
      if (previous) previous.coefficient += term.coefficient;
      else result.set(key, { code, coefficient: term.coefficient });
    }
  }
  copy(left, leftShift);
  copy(right, rightShift);
  return result;
}
function seed(code: bigint): Terms {
  return new Map([[code.toString(16), { code, coefficient: 1 }]]);
}
const face = (t: Triangle) => 'T_' + [...t].sort((x, y) => x - y).join('_');
const edge = (u: number, v: number) => 'E_' + u + '_' + v;
const side = (u: number, v: number) => 'S_' + Math.min(u, v) + '_' + Math.max(u, v);

function summarize(label: string, terms: Terms, expected: bigint) {
  let total = 0,
    max = 0;
  for (const { coefficient: n } of terms.values()) {
    total += n;
    max = Math.max(max, n);
  }
  return {
    label,
    terms,
    expected: String(expected),
    total,
    distinct: terms.size,
    max,
    agrees: BigInt(total) === expected,
  };
}

export function enumerate(p: Polygon) {
  if (p.size > maxTurns || p.value > BigInt(maxCount)) return;
  const strip = makeStrip(p.digits);
  const variables = new Map<string, bigint>();
  function variable(name: string) {
    const known = variables.get(name);
    if (known !== undefined) return known;
    const weight = 1n << BigInt(8 * variables.size);
    variables.set(name, weight);
    return weight;
  }
  // Sweep from each endpoint so that every divisor is an original seed variable.
  // Using a moving face as a denominator would require polynomial long division.
  function sweep(triangles: Triangle[], origin: number) {
    const single = new Map<number, Terms>();
    const directed = new Map<number, Terms>();
    for (const u of triangles[0]!)
      if (u !== origin) {
        single.set(u, seed(variable(side(u, origin))));
        directed.set(u, seed(variable(edge(u, origin))));
      }
    let current = seed(variable(face(triangles[0]!)));
    const trace = [];
    for (let i = 1; i < triangles.length; i++) {
      const tri = triangles[i]!,
        last = triangles[i - 1]!;
      const [u, w] = tri.filter(t => last.includes(t)) as [number, number];
      const next = tri.find(t => !last.includes(t))!;
      const fixed = variable(face(tri));
      const e = (a: number, b: number) => variable(edge(a, b));
      const s = (a: number, b: number) => variable(side(a, b));
      const diagonal = shiftedSum(single.get(u)!, s(next, w) - s(u, w), single.get(w)!, s(next, u) - s(u, w));
      // H_u=(E(u,A) T(u,w,C)+E(u,C) T(A,u,w))/E(u,w), and likewise for H_w.
      const inner = (a: number, b: number) =>
        shiftedSum(directed.get(a)!, fixed - e(a, b), current, e(a, next) - e(a, b));
      const atU = inner(u, w),
        atW = inner(w, u);
      const replacement = shiftedSum(atU, e(next, w) - fixed, atW, e(next, u) - fixed);
      single.set(next, diagonal);
      directed.set(next, replacement);
      const retained = triangles[i + 1];
      const remaining = retained ? (retained.includes(u) ? u : w) : strip.stationary;
      current = remaining === u ? atU : atW;
      trace.push({
        u,
        w,
        next,
        remaining: i === triangles.length - 1 ? null : remaining,
        single: diagonal.size,
        directed: replacement.size,
      });
    }
    const target = origin === 0 ? strip.end : 0;
    return { one: single.get(target)!, two: directed.get(target)!, inner: current, trace };
  }
  const forward = sweep(strip.triangles, 0);
  const backward = sweep([...strip.triangles].reverse(), strip.end);
  if (
    forward.one.size !== backward.one.size ||
    [...forward.one].some(([m, n]) => backward.one.get(m)?.coefficient !== n.coefficient)
  )
    throw Error('Reverse sweep mismatch');
  const results = [
    summarize('D', forward.one, p.value),
    summarize('E(B,A)', forward.two, p.value ** 2n),
    summarize('E(A,B)', backward.two, p.value ** 2n),
    summarize('I', forward.inner, p.value * p.previous),
  ];
  return { strip, variables: [...variables.keys()], results, trace: forward.trace };
}
export type Expansion = NonNullable<ReturnType<typeof enumerate>>;
export function expansionData(p: Polygon, r: Expansion) {
  return {
    schema: 'theoremos.laurent-expansion.v1',
    source: 'arXiv:2602.21902v1',
    input: p.input,
    digits: p.digits,
    numerator: String(p.value),
    denominator: String(p.denominator),
    previous: String(p.previous),
    strip: r.strip,
    variables: r.variables,
    trace: r.trace,
    results: r.results.map(({ terms, ...stats }) => ({
      ...stats,
      entries: Array.from(terms.values(), ({ code, coefficient }) => [
        coefficient,
        ...exponents(code, r.variables.length),
      ]),
    })),
  };
}
export function reverseView(p: Polygon) {
  const first = p.digits[0]!,
    last = p.digits.at(-1)!;
  const literal = readPolygon([...p.digits].reverse().join(','));
  const adjusted = p.digits.length === 1 ? [first] : [last - 1, ...p.digits.slice(1, -1).reverse(), first + 1];
  const opposite = readPolygon(adjusted.join(','));
  if ('error' in opposite || opposite.value !== p.value) throw Error('Continuant reversal mismatch');
  return { literal, opposite };
}

// Map the vertices of an opposite-end reading back to the original seed.
// The first endpoint to leave the front of a nontrivial strip is vertex 1.
export function reverseLabels(strip: ReturnType<typeof makeStrip>) {
  const backwards = [...strip.triangles].reverse();
  const [u, w] = backwards[0]!;
  const pair = backwards[2]?.includes(u) ? [w, u] : [u, w];
  const labels = [strip.end, ...pair];
  for (let i = 1; i < backwards.length; i++) labels.push(backwards[i]!.find(v => !backwards[i - 1]!.includes(v))!);
  return labels;
}
export function matchOpposite(original: Expansion, opposite: Expansion) {
  const labels = reverseLabels(original.strip);
  const mapped = opposite.strip.triangles.map(t => face(t.map(i => labels[i]!) as Triangle));
  const steps = original.strip.triangles;
  if (mapped.length !== steps.length || mapped.some((t, i) => t !== face(steps[steps.length - i - 1]!))) return false;
  const weights = opposite.variables.map(name => {
    const [kind, ...indices] = name.split('_');
    const [u, v, w] = indices.map(x => labels[Number(x)]!);
    const target = kind === 'E' ? edge(u!, v!) : kind === 'S' ? side(u!, v!) : face([u!, v!, w!]);
    const index = original.variables.indexOf(target);
    if (index < 0) throw Error('Unknown vertex label');
    return 1n << BigInt(index * 8);
  });
  // Compare all monomial coefficients under the induced seed permutation.
  for (const [index, other] of [
    [0, 0],
    [1, 2],
    [2, 1],
  ] as const) {
    const a = original.results[index]!.terms,
      b = opposite.results[other]!.terms;
    if (a.size !== b.size) return false;
    for (const { code, coefficient } of b.values()) {
      let renamed = 0n;
      for (const [i, e] of exponents(code, weights.length).entries()) if (e) renamed += BigInt(e) * weights[i]!;
      if (a.get(renamed.toString(16))?.coefficient !== coefficient) return false;
    }
  }
  return true;
}

// The terminal interior face changes ends. Only the three diagonal coordinates
// are compared, exchanging the directed ones. Counts refer to distinct terms.
export function compareDiagonals(p: Polygon, opposite: Polygon) {
  const first = enumerate(p);
  const other = enumerate(opposite);
  if (!first || !other || !matchOpposite(first, other)) return;
  const coordinates = first.results.slice(0, 3).map(({ label, distinct }) => ({ label, distinct }));
  return {
    original: p.digits,
    opposite: opposite.digits,
    labels: reverseLabels(first.strip),
    coordinates,
    terms: coordinates.reduce((sum, coord) => sum + coord.distinct, 0),
    diagonalCoefficientsAgree: true,
  };
}

import { reduced } from './paperIdentity';
import { compact } from './paperNotation';

// Coefficients in one row share a positive denominator. Projection only
// combines integer rows. Coordinates are exact rationals, even for open faces.
type Fraction = { n: bigint; d: bigint };
function rational(n: bigint, d = 1n): Fraction {
  if (!d) throw Error('zero denominator');
  if (d < 0n) return rational(-n, -d);
  let a = n < 0n ? -n : n,
    b = d;
  while (b) {
    [a, b] = [b, a % b];
  }
  return { n: n / a, d: d / a };
}
const plus = (a: Fraction, b: Fraction) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
const times = (a: Fraction, b: bigint) => rational(a.n * b, a.d);
const compare = (a: Fraction, b: Fraction) => a.n * b.d - b.n * a.d;
const format = (v: Fraction) => reduced(v.n, v.d);
export type Point = Record<string, Fraction>;
type Form = { constant: bigint; coefficients: Map<string, bigint>; denominator: bigint; lean: string };
function combine(a: Form, op: string, b: Form): Form {
  const lean = '(' + a.lean + ' ' + op + ' ' + b.lean + ')';
  if (op === '*' || op === '/') {
    if (op === '*' && b.coefficients.size && !a.coefficients.size) return { ...combine(b, op, a), lean };
    if (b.coefficients.size || (op === '/' && !b.constant)) throw Error('nonlinear');
    const ratio = op === '*' ? rational(b.constant, b.denominator) : rational(b.denominator, b.constant);
    return {
      constant: a.constant * ratio.n,
      denominator: a.denominator * ratio.d,
      coefficients: new Map([...a.coefficients].map(([x, c]) => [x, c * ratio.n])),
      lean,
    };
  }
  const sign = op === '+' ? 1n : -1n;
  const coefficients = new Map<string, bigint>();
  for (const x of new Set([...a.coefficients.keys(), ...b.coefficients.keys()])) {
    coefficients.set(
      x,
      (a.coefficients.get(x) ?? 0n) * b.denominator + sign * (b.coefficients.get(x) ?? 0n) * a.denominator,
    );
  }
  return {
    constant: a.constant * b.denominator + sign * b.constant * a.denominator,
    denominator: a.denominator * b.denominator,
    coefficients,
    lean,
  };
}
function numberForm(n: bigint): Form {
  return { constant: n, coefficients: new Map(), denominator: 1n, lean: String(n) };
}
function expression(s: string) {
  const tokens = s.match(/\d+|[()+*/a-z-]/gu) ?? [];
  if (s !== tokens.join('') || tokens.length > 52 || /\d{10}|\/\d+[a-z(]/u.test(s)) throw Error('expression');
  let i = 0;
  function atom(): Form {
    const v = tokens[i++];
    if (v === '(') {
      const f = sum();
      if (tokens[i++] !== ')') throw Error('parentheses');
      return f;
    }
    if (v === '-') {
      const a = atom();
      return { ...combine(numberForm(0n), '-', a), lean: '(-' + a.lean + ')' };
    }
    if (!v) throw Error('missing term');
    if (/^\d+$/u.test(v)) return numberForm(BigInt(v));
    if (!/^[a-z]$/u.test(v)) throw Error('variable');
    return { constant: 0n, coefficients: new Map([[v, 1n]]), denominator: 1n, lean: 'v_' + v };
  }
  function product() {
    let f = atom();
    while (i < tokens.length) {
      let op = tokens[i]!;
      if (op === '*' || op === '/') i++;
      else if (/^\d+$/u.test(tokens[i - 1]!) && /^[a-z(]$/u.test(op)) op = '*';
      else break;
      f = combine(f, op, atom());
    }
    return f;
  }
  function sum() {
    let f = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++]!;
      f = combine(f, op, product());
    }
    return f;
  }
  const f = sum();
  if (i !== tokens.length) throw Error('trailing terms');
  return f;
}
export type Comparison = { text: string; left: Form; right: Form; operator: string };
export function comparison(raw: string): Comparison | undefined {
  const text = raw.trim();
  if (!text || text.length > 160 || /[&$]|\d\s+\d/u.test(text)) return;
  const input = compact(text.replace(/\\leq?\b|<=/gu, '≤').replace(/\\geq?\b|>=/gu, '≥'));
  const parts = input?.split(/([≤≥<>=])/u);
  if (parts?.length !== 3 || input?.includes('--')) return;
  try {
    return { text, left: expression(parts[0]!), operator: parts[1]!, right: expression(parts[2]!) };
  } catch {
    return;
  }
}
export function variables(lines: Comparison[]) {
  return [
    ...new Set(lines.flatMap(line => [...line.left.coefficients.keys(), ...line.right.coefficients.keys()])),
  ].sort();
}
export function leanComparison(line: Comparison) {
  return '(' + line.left.lean + ' : ℝ) ' + line.operator + ' (' + line.right.lean + ' : ℝ)';
}
function dot(coefficients: Map<string, bigint>, point: Point) {
  let value = rational(0n);
  for (const [x, c] of coefficients) {
    const coordinate = point[x];
    if (coordinate) value = plus(value, times(coordinate, c));
  }
  return value;
}
function substitute(f: Form, point: Point) {
  const value = dot(f.coefficients, point);
  return rational(value.n + f.constant * value.d, value.d * f.denominator);
}
export function pointText(point: Point) {
  return Object.keys(point)
    .sort()
    .map(x => x + ' = ' + format(point[x]!))
    .join(', ');
}
export function squareValues(line: Comparison, point: Point) {
  const square = (side: Form) => {
    const value = substitute(side, point);
    return reduced(value.n ** 2n, value.d ** 2n);
  };
  return square(line.left) + ' = ' + square(line.right);
}
export function evaluate(line: Comparison, point: Point) {
  if (variables([line]).some(x => !point[x])) return;
  const left = substitute(line.left, point),
    right = substitute(line.right, point);
  const d = compare(left, right);
  const ok = ({ '≤': d <= 0n, '≥': d >= 0n, '<': d < 0n, '>': d > 0n, '=': d === 0n } as Record<string, boolean>)[
    line.operator
  ]!;
  return { values: format(left) + ' ' + line.operator + ' ' + format(right), ok };
}

type Row = { coefficients: Map<string, bigint>; limit: bigint; strict: boolean; weights?: bigint[] };
function rows(line: Comparison) {
  const diff = combine(line.left, '-', line.right);
  const row = {
    coefficients: diff.coefficients,
    limit: -diff.constant,
    strict: line.operator === '<' || line.operator === '>',
  };
  if (line.operator === '=') return [row, reverse(row)];
  return [line.operator === '>' || line.operator === '≥' ? reverse(row) : row];
}
function reverse(row: Row): Row {
  return {
    coefficients: new Map([...row.coefficients].map(([x, c]) => [x, -c])),
    limit: -row.limit,
    strict: row.strict,
  };
}
function positive(b: bigint, strict: boolean) {
  return strict ? b > 0n : b >= 0n;
}

// Project one variable. A lower / upper pair bounds the remaining variables.
// A strict endpoint keeps the resulting inequality strict.
function project(lines: Row[], x: string, rest: string[], conflict?: (row: Row) => void) {
  const lower: Row[] = [],
    upper: Row[] = [],
    projected: Row[] = [];
  for (const row of lines) {
    const c = row.coefficients.get(x) ?? 0n;
    if (c > 0n) upper.push(row);
    else if (c < 0n) lower.push(row);
    else if (rest.some(v => row.coefficients.get(v))) projected.push(row);
    else if (!positive(row.limit, row.strict)) {
      conflict?.(row);
      return;
    }
  }
  for (const lo of lower)
    for (const hi of upper) {
      const a = hi.coefficients.get(x)!,
        b = -lo.coefficients.get(x)!;
      const limit = a * lo.limit + b * hi.limit;
      const strict = lo.strict || hi.strict;
      const weights = lo.weights?.map((value, i) => a * value + b * hi.weights![i]!);
      if (!rest.length) {
        if (!positive(limit, strict)) {
          conflict?.({ coefficients: new Map(), limit, strict, weights });
          return;
        }
        continue;
      }
      const coefficients = new Map(
        rest.map(v => [v, a * (lo.coefficients.get(v) ?? 0n) + b * (hi.coefficients.get(v) ?? 0n)]),
      );
      projected.push({ coefficients, limit, strict, weights });
    }
  return { lower, upper, projected };
}
type End = { value: Fraction; strict: boolean };
function extreme(a: End | undefined, b: End, maximum: boolean) {
  if (!a) return b;
  const cmp = compare(a.value, b.value);
  if (!cmp) return { value: a.value, strict: a.strict || b.strict };
  return cmp > 0n === maximum ? a : b;
}
function endpoint(lines: Row[], x: string, point: Point, lower: boolean) {
  let end: End | undefined;
  for (const row of lines) {
    const v = dot(row.coefficients, point);
    const value = rational(row.limit * v.d - v.n, v.d * row.coefficients.get(x)!);
    end = extreme(end, { value, strict: row.strict }, lower);
  }
  return end;
}
function feasible(lines: Row[], names: string[]): Point | undefined {
  const [x, ...rest] = names;
  if (!x) return lines.every(row => positive(row.limit, row.strict)) ? {} : undefined;
  const result = project(lines, x, rest);
  if (!result) return;
  const point = feasible(result.projected, rest);
  if (!point) return;
  const lo = endpoint(result.lower, x, point, true)?.value;
  const hi = endpoint(result.upper, x, point, false)?.value;
  if (lo && hi) {
    const total = plus(lo, hi);
    point[x] = rational(total.n, total.d * 2n);
  } else if (lo) point[x] = plus(lo, rational(1n));
  else if (hi) point[x] = plus(hi, rational(-1n));
  else point[x] = rational(0n);
  return point;
}
// Fix the old coordinates exactly. New variables may still be chosen freely.
export function extendPoint(given: Comparison[], point: Point) {
  const names = variables(given);
  if (given.length > 8 || names.length > 3) throw Error('scope');
  const system = given.flatMap(rows);
  for (const name of names) {
    const value = point[name];
    if (!value) continue;
    const bound: Row = { coefficients: new Map([[name, value.d]]), limit: value.n, strict: false };
    system.push(bound, reverse(bound));
  }
  const solution = feasible(system, names);
  if (solution) return { ...point, ...solution };
}
// Project the feasible region once for an interior example, then try each
// side of its coordinates. A sample can refute a claim, never certify it.
export function* feasibleSamples(given: Comparison[], names: string[]) {
  if (given.length > 8 || names.length > 3) throw Error('scope');
  const system = given.flatMap(rows);
  const first = feasible(system, names);
  if (!first) return;
  yield first;
  for (const name of names) {
    const value = first[name]!;
    const cut: Row = { coefficients: new Map([[name, value.d]]), limit: value.n, strict: true };
    for (const bound of [cut, reverse(cut)]) {
      const next = feasible([...system, bound], names);
      if (next) yield next;
    }
  }
}

// Solve for one variable only when every coefficient of the result is integral.
export function substitution(line: Comparison) {
  if (line.operator !== '=') return;
  const row = rows(line)[0]!;
  for (const [name, c] of row.coefficients) {
    if (!c || row.limit % c || [...row.coefficients.values()].some(n => n % c !== 0n)) continue;
    let value = row.limit === 0n ? '' : String(row.limit / c);
    for (const [other, n] of row.coefficients) {
      if (other === name || !n) continue;
      const ratio = -n / c;
      const abs = ratio < 0n ? -ratio : ratio;
      value += (ratio < 0n ? '-' : value ? '+' : '') + (abs === 1n ? '' : String(abs)) + other;
    }
    return { name, value: value || '0' };
  }
}

function violations(given: Comparison[], goals: Comparison[]) {
  const constraints = given.flatMap(rows);
  return goals.flatMap(rows).map(goal => [...constraints, { ...reverse(goal), strict: !goal.strict }]);
}

function linearSide(row: Row) {
  let lhs = '';
  for (const [x, c] of row.coefficients) {
    if (!c) continue;
    const magnitude = c < 0n ? -c : c;
    if (lhs) lhs += c < 0n ? ' − ' : ' + ';
    else if (c < 0n) lhs += '−';
    lhs += (magnitude === 1n ? '' : String(magnitude)) + x;
  }
  return lhs || '0';
}
function inequality(row: Row, equality = false) {
  return linearSide(row) + (equality ? ' = ' : row.strict ? ' < ' : ' ≤ ') + row.limit;
}
// Write a single comparison as an equivalent bound with all variables on the left.
export function normalizedComparison(line: Comparison) {
  return inequality(rows(line)[0]!, line.operator === '=');
}
function certificate(system: Row[], names: string[]) {
  let lines: Row[] = system.map((row, i) => ({ ...row, weights: system.map((_, j) => (i === j ? 1n : 0n)) }));
  // After substituting a definition a comparison can be entirely numeric.
  // With no variable to eliminate the contradictory row is already present.
  let contradiction = names.length ? undefined : lines.find(row => !positive(row.limit, row.strict));
  for (const [i, x] of names.entries()) {
    const next = project(lines, x, names.slice(i + 1), row => {
      contradiction = row;
    });
    if (!next) break;
    lines = next.projected;
  }
  if (!contradiction?.weights) throw Error('Expected an infeasible system');
  return { ...contradiction, weights: contradiction.weights };
}

// Replay just the irreducible premises, keeping positive integer multipliers.
// Adding the displayed inequalities produces an impossible constant bound.
export function derivations(kept: Comparison[], goals: Comparison[], names: string[], conflict: boolean) {
  const systems = conflict ? [kept.flatMap(rows)] : violations(kept, goals);
  return systems.map(system => {
    const contradiction = certificate(system, names);
    const terms = contradiction.weights.flatMap((n, i) => {
      if (!n) return [];
      const text = inequality(system[i]!);
      return [n === 1n ? text : n + ' × (' + text + ')'];
    });
    return { opposite: conflict ? '' : inequality(system.at(-1)!), terms, sum: inequality(contradiction) };
  });
}

// Drop the negated goal from the contradiction. What remains is a forward
// sum of normalized bounds. One implication may need both sides of an equality.
export function forwardBounds(given: Comparison[], goal: Comparison, names: string[]) {
  const indices = given.flatMap((h, i) => rows(h).map(() => i));
  const equality = goal.operator === '=' && given.every(h => h.operator === '=');
  const systems = violations(given, [goal]);
  // A sum of equations proves equality directly. For a squeeze we still need
  // two certificates, one for each bound.
  return (equality ? systems.slice(0, 1) : systems).map(system => {
    const multipliers = certificate(system, names).weights.slice(0, -1);
    // An equation entered elimination twice with opposite signs. Cancel pairs
    // before reducing the common integer factor in the forward sum.
    for (let i = 1; i < indices.length; i++) {
      if (indices[i] !== indices[i - 1]) continue;
      const net = multipliers[i - 1]! - multipliers[i]!;
      multipliers[i - 1] = net > 0n ? net : 0n;
      multipliers[i] = net < 0n ? -net : 0n;
    }
    let gcd = 0n;
    for (const weight of multipliers) {
      let rest = weight;
      while (rest) [gcd, rest] = [rest, gcd % rest];
    }
    const sum: Row = { coefficients: new Map(), limit: 0n, strict: false };
    const parts = multipliers.flatMap((weight, i) => {
      if (!weight) return [];
      const factor = weight / gcd;
      const term = system[i]!;
      const scaled: Row = { coefficients: new Map(), limit: factor * term.limit, strict: term.strict };
      for (const [name, c] of term.coefficients) {
        scaled.coefficients.set(name, factor * c);
        sum.coefficients.set(name, (sum.coefficients.get(name) ?? 0n) + factor * c);
      }
      sum.limit += scaled.limit;
      sum.strict ||= term.strict;
      return [
        {
          index: indices[i]!,
          factor: String(factor),
          bound: inequality(term, equality),
          left: linearSide(scaled),
          right: String(scaled.limit),
        },
      ];
    });
    return { parts, equality, strict: sum.strict, sum: inequality(sum, equality) };
  });
}

export type Verdict = { status: 'empty' } | { status: 'valid' | 'false'; point: Point };
export function decide(given: Comparison[], goals: Comparison[], names = variables([...given, ...goals])): Verdict {
  if (names.length > 3 || given.length > 8 || !goals.length || goals.length > 3) throw Error('scope');
  return decideLinear(given, goals, names);
}

// The selected equality restricts the original domain for this query only.
// It does not consume one of the author's eight manuscript premises.
export function decideOnEquality(given: Comparison[], equality: Comparison, goal: Comparison = equality): Verdict {
  const names = variables([...given, equality, goal]);
  if (equality.operator !== '=' || given.length > 8 || names.length > 3) throw Error('scope');
  return decideLinear([...given, equality], [goal], names);
}
function decideLinear(given: Comparison[], goals: Comparison[], names: string[]): Verdict {
  const constraints = given.flatMap(rows);
  const example = feasible(constraints, names);
  if (!example) return { status: 'empty' };
  for (const region of violations(given, goals)) {
    const point = feasible(region, names);
    if (point) return { status: 'false', point };
  }
  return { status: 'valid', point: example };
}

// Remove one premise at a time from the current set. Re-test after each
// removal so two interchangeable premises are never both thrown away.
export function support(given: Comparison[], goals: Comparison[], names: string[], status: 'valid' | 'empty') {
  let kept = given;
  for (const item of [...given].reverse()) {
    const rest = kept.filter(h => h !== item);
    if (decide(rest, goals, names).status === status) kept = rest;
  }
  return kept;
}
export function coordinates(names: string[], point: Point) {
  return names.map(x => '(' + format(point[x]!) + ')').join(' ');
}

// Project each possible violation onto a single coordinate. A finite extreme
// of their union gives the least restrictive one-sided cut in that direction.
function rangeAt(rows: Row[], x: string, names: string[]) {
  const others = names.filter(name => name !== x);
  let current = rows;
  for (const [i, y] of others.entries()) {
    const next = project(current, y, [x, ...others.slice(i + 1)]);
    if (!next) return;
    current = next.projected;
  }
  const interval = project(current, x, []);
  if (!interval) return;
  return { low: endpoint(interval.lower, x, {}, true), high: endpoint(interval.upper, x, {}, false) };
}
// For a single variable, the part of the original domain excluded by one
// additional inequality is an interval with exactly determined endpoint signs.
export function excludedInterval(given: Comparison[], condition: Comparison) {
  const names = variables([...given, condition]);
  if (names.length !== 1 || condition.operator === '=') return;
  const name = names[0]!;
  const region = violations(given, [condition])[0]!;
  const range = rangeAt(region, name, names);
  if (!range) return;
  const { low, high } = range;
  if (low && high && compare(low.value, high.value) === 0n) return name + ' = ' + format(low.value);
  const left = low ? (low.strict ? '(' : '[') + format(low.value) : '(-∞';
  const right = high ? format(high.value) + (high.strict ? ')' : ']') : '∞)';
  return name + ' ∈ ' + left + ', ' + right;
}
function outer(ends: (End | undefined)[], maximum: boolean) {
  let best: End | undefined;
  for (const end of ends) {
    if (!end) return;
    if (best && compare(end.value, best.value) === 0n) best.strict = best.strict && end.strict;
    else best = extreme(best, { ...end }, maximum);
  }
  return best;
}
export function repairs(given: Comparison[], goals: Comparison[], names: string[]) {
  const cuts: Comparison[] = [];
  if (given.length >= 8) return cuts;
  const bad = violations(given, goals);
  for (const x of names) {
    const ranges = bad.map(region => rangeAt(region, x, names)).filter(r => r !== undefined);
    if (!ranges.length) continue;
    const high = outer(
      ranges.map(r => r.high),
      true,
    );
    const low = outer(
      ranges.map(r => r.low),
      false,
    );
    function propose(bound: End | undefined, increasing: boolean) {
      if (!bound) return;
      // Attained by a bad point means the new cut itself must be strict.
      const symbol = increasing ? (bound.strict ? '≥' : '>') : bound.strict ? '≤' : '<';
      const cut = comparison(x + ' ' + symbol + ' ' + format(bound.value));
      if (!cut || goals.some(g => leanComparison(g) === leanComparison(cut))) return;
      if (decide([...given, cut], goals, names).status === 'valid') cuts.push(cut);
    }
    propose(high, true);
    propose(low, false);
  }
  return cuts;
}

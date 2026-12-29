import { declarationList, integerBounds, notation, type Bounds } from './paperNotation';
import { validMarks, type Mark } from './paperMarks';
import { unread, type Finding, type Span, type Words } from './paperTex';

// Keys are sorted products of single-letter indeterminates. The empty key is 1.
// Use integer coefficients throughout. Decline ambiguous syntax or costly input.
type Polynomial = Map<string, bigint>;
const one = () => new Map([['', 1n]]);
const limit = 1n << 512n;
function addTerm(out: Polynomial, key: string, value: bigint) {
  const next = (out.get(key) ?? 0n) + value;
  if (key.length > 10 || next >= limit || next <= -limit) return false;
  if (next) out.set(key, next);
  else out.delete(key);
  return true;
}

export function parse(input: string) {
  return polynomial(input);
}

// Emit only the tokens accepted by the coefficient checker, with explicit products.
export function readPolynomial(input: string) {
  const lean: string[] = [];
  const terms = polynomial(input, lean);
  if (terms) return { terms, lean: lean.join('') };
}

function polynomial(input: string, lean?: string[]) {
  if (/[a-z]\d/u.test(input)) return;
  const tokens = input.match(/\^\{\d+\}|\^\d|\d+|[a-z()*+\-]/gu);
  if (!tokens || tokens.join('') !== input || /[a-z]{3}|[a-z]\(|\)\d|\^(?:\{\d+\}|\d)\d/u.test(input)) return;
  let pos = 0;
  let budget = 16000;
  function product(a: Polynomial, b: Polynomial) {
    const out: Polynomial = new Map();
    for (const [x, v] of a)
      for (const [y, w] of b) {
        if (--budget < 0 || !addTerm(out, (x + y).split('').sort().join(''), v * w)) return;
      }
    return out;
  }
  function factor(): Polynomial | undefined {
    const token = tokens![pos++];
    if (!token) return;
    let base: Polynomial;
    if (token === '(') {
      lean?.push('(');
      const nested = expression();
      if (!nested || tokens![pos++] !== ')') return;
      lean?.push(')');
      base = nested;
    } else if (/^\d{1,48}$/u.test(token)) {
      lean?.push(String(BigInt(token)));
      base = new Map([['', BigInt(token)]]);
    } else if (/^[a-z]$/u.test(token)) {
      lean?.push('v_' + token);
      base = new Map([[token, 1n]]);
    } else return;
    const power = tokens![pos];
    if (!power?.startsWith('^')) return base;
    pos++;
    // In TeX, 12^2 squares the last digit. Require parentheses for multi-digit bases.
    if (/^\d{2}/u.test(token)) return;
    const n = Number(power.replace(/[\^{}]/gu, ''));
    if (n < 1 || n > 10) return;
    lean?.push(' ^ ' + n);
    let value = one();
    for (let i = 0; i < n; i++) {
      const next = product(value, base);
      if (!next) return;
      value = next;
    }
    return value;
  }
  function expression(): Polynomial | undefined {
    const result: Polynomial = new Map();
    do {
      const op = tokens![pos];
      if (op === '+' || op === '-') {
        const unary = !pos || tokens![pos - 1] === '(';
        if (!unary || op === '-') lean?.push(unary ? '-' : ' ' + op + ' ');
        pos++;
      }
      let term = factor();
      if (!term) return;
      while (pos < tokens!.length && !['+', '-', ')'].includes(tokens![pos]!)) {
        if (tokens![pos] === '*') pos++;
        lean?.push(' * ');
        const next = factor();
        if (!next) return;
        term = product(term, next);
        if (!term) return;
      }
      for (const [key, value] of term) if (!addTerm(result, key, op === '-' ? -value : value)) return;
    } while (pos < tokens!.length && tokens![pos] !== ')');
    return result;
  }
  const result = expression();
  if (pos === tokens.length) return result;
}

export function reduced(n: bigint, d: bigint) {
  let a = n < 0n ? -n : n;
  let b = d;
  while (b) [a, b] = [b, a % b];
  return a === d ? String(n / d) : n / a + '/' + d / a;
}

// Coefficients decide equality. Only use the grid to *show* a mismatch.
// A nonzero polynomial of degree <= 10 cannot vanish on 11 points per axis.
export function witness(
  a: Polynomial,
  b: Polynomial,
  variables: string[],
  bounds: Map<string, Bounds>,
  accept?: (point: Record<string, string>) => boolean,
) {
  // Constrained retries are illustrative. Bound expensive premise rechecks.
  let remaining = 24;
  const ranges = variables.map(x => bounds.get(x));
  const bounded = ranges.some(r => r?.low !== undefined && r.high !== undefined);
  const scale = bounded ? 12n : 1n;
  const powers = Array.from({ length: 11 }, (_, i) => scale ** BigInt(i));
  const grid = ranges.map((range, index) => {
    const { low, high } = range ?? {};
    if (low !== undefined && high !== undefined) {
      if (low >= high) return [];
      // Start at the midpoint. If it is a root, keep trying interior points.
      return [6n, 3n, 9n, 1n, 2n, 4n, 5n, 7n, 8n, 10n, 11n].map(i => low * scale + i * (high - low));
    }
    if (high !== undefined) return Array.from({ length: 11 }, (_, i) => (high - 1n - BigInt(i)) * scale);
    let start = BigInt(2 + index);
    if (low !== undefined && start <= low) start = low + 1n;
    return Array.from({ length: 11 }, (_, i) => (start + BigInt(i)) * scale);
  });
  if (grid.some(points => !points.length)) return;
  const at = new Map<string, bigint>();
  function evaluate(poly: Polynomial) {
    let sum = 0n;
    for (const [key, coefficient] of poly) {
      // All terms share the denominator scale^10, even for mixed degrees.
      let term = coefficient * powers[10 - key.length]!;
      for (const letter of key) term *= at.get(letter)!;
      sum += term;
    }
    return sum;
  }
  function visit(i: number): { point: Record<string, string>; text: string } | undefined {
    const x = variables[i];
    if (!x) {
      const lhs = evaluate(a),
        rhs = evaluate(b);
      if (lhs === rhs) return;
      const point = Object.fromEntries(Array.from(at, ([v, n]) => [v, reduced(n, scale)]));
      if (accept && !accept(point)) {
        remaining--;
        return;
      }
      const values = Object.entries(point).map(([v, n]) => v + ' = ' + n);
      return { point, text: [...values, reduced(lhs, powers[10]!) + ' ≠ ' + reduced(rhs, powers[10]!)].join(' · ') };
    }
    for (const n of grid[i]!) {
      if (!remaining) break;
      at.set(x, n);
      const found = visit(i + 1);
      if (found) return found;
    }
  }
  return visit(0);
}

// Accept only a complete fraction. Braces in the numerator are TeX groups,
// never mathematical parentheses. The denominator is an opaque, identical string.
export function fraction(input: string) {
  if (!input.startsWith('\\frac{')) return;
  function end(start: number) {
    if (input[start] !== '{') return -1;
    let depth = 0;
    for (let i = start; i < input.length; i++) {
      if (input[i] === '{') depth++;
      if (input[i] === '}' && --depth === 0) return i;
    }
    return -1;
  }
  const stop = end(5);
  if (stop < 7 || stop + 3 >= input.length || end(stop + 1) !== input.length - 1) return;
  return { numerator: input.slice(6, stop), denominator: input.slice(stop + 2, -1) };
}

export function equalPolynomials(a: Polynomial, b: Polynomial) {
  return a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);
}

function identity(
  at: Span,
  independent: boolean,
  parts: string[],
  context: ReturnType<typeof notation>,
  range?: string,
): Finding {
  const fractions = parts.map(fraction);
  const denominator = fractions[0]?.denominator;
  if (denominator && !fractions.every(f => f?.denominator === denominator)) return unread(at);
  const reading = context.prepare(denominator ? fractions.map(f => f!.numerator) : parts);
  if (!reading) return unread(at);
  const { parts: expressions, skipped, steps, uses } = reading;
  const interpretation = steps.length ? { steps, formula: expressions.join(' = ') } : undefined;
  const variables = [...new Set(expressions.join('').match(/[a-z]/gu))].sort();
  if (variables.length > 3 || expressions.some(s => s.length > 480)) return unread(at);
  const polys = expressions.map(parse);
  if (polys.some(p => !p)) return unread(at);
  const title: Words = skipped
    ? ['后续等号一致，首步待核', 'Later equalities agree, first step open']
    : denominator
      ? ['同分母的分子', 'Numerators only']
      : ['多项式恒等式', 'Polynomial identity'];
  const scope: Words = skipped
    ? ['首个等号仍需人工核对。', 'The first equality requires manual review.']
    : denominator
      ? [
          '仅比较分子。分母的定义域与非零性待核。',
          'Numerators only. Check that the denominator is defined and nonzero.',
        ]
      : ['', ''];
  let bounds = context.bounds;
  if (range) {
    // An author-specified interval belongs to this one formula only.
    bounds = new Map([...bounds].map(([x, b]) => [x, { ...b }]));
    const name = integerBounds(range.replace(/\s/gu, ''), undefined, bounds);
    if (!name || !variables.includes(name))
      return {
        at,
        uses,
        interpretation,
        status: 'gap',
        title: ['请核对范围中的变量', 'Review the variable in the range'],
        reason: [
          '代入后找不到该独立变量。请按展开式重新设置范围。',
          'The expanded expression lacks this variable. Check the interval against the expansion.',
        ],
      };
  }
  const limits = variables.flatMap(x => bounds.get(x)?.uses ?? []);
  const sources = [...new Set([...uses, ...limits, ...context.assumptions])].sort((x, y) => x.start - y.start);
  if (
    range &&
    variables.some(x => {
      const bound = bounds.get(x);
      return bound?.low !== undefined && bound.high !== undefined && bound.low >= bound.high;
    })
  )
    return {
      at,
      uses: sources,
      interpretation,
      status: 'gap',
      title: ['请复核取值范围', 'Review the bounds'],
      reason: [
        '作者范围与原有条件相交后没有内部取值，请核对端点。',
        'The specified interval and prior bounds have no common interior. Check the endpoints.',
      ],
    };
  for (let i = 1; i < polys.length; i++) {
    const a = polys[i - 1]!,
      b = polys[i]!;
    if (equalPolynomials(a, b)) continue;
    const equality = i + skipped;
    const domain: Words = range ? ['作者限定 ' + range + '。', 'Author range ' + range + '. '] : ['', ''];
    const example = witness(a, b, variables, bounds);
    if (context.assumptions.length)
      return {
        at,
        uses: sources,
        interpretation,
        point: example?.point,
        denominator,
        status: 'gap',
        title: ['请核对已知条件', 'Check the given assumptions'],
        reason: [
          scope[0] + domain[0] + '独立变量的系数不同。请先核对已知条件是否允许这些变量独立取值。',
          scope[1] +
            domain[1] +
            'The coefficients differ for independent variables. Check whether the given assumptions allow them to vary independently.',
        ],
      };
    if (!example)
      return {
        at,
        uses: sources,
        interpretation,
        status: 'gap',
        title: ['请复核取值范围', 'Review the bounds'],
        reason: [
          '系数不同。给出的区间没有内部取值，请核对条件及端点。',
          'The coefficients differ. The interval has no interior. Review the conditions and endpoints.',
        ],
      };
    return {
      at,
      uses: sources,
      interpretation,
      point: example.point,
      numeratorComparison: denominator
        ? ['两边分子取值不同。' + example.text + '。', 'The numerators differ. ' + example.text + '.']
        : undefined,
      denominator,
      status: independent ? 'counterexample' : 'gap',
      title: [
        '第 ' + equality + ' 个等号' + (denominator ? ' · 分子' : ''),
        'Equality ' + equality + (denominator ? ' · numerators' : ''),
      ],
      reason: [
        scope[0] + domain[0] + '按独立实变量代入，' + example.text + '。请核对取值是否符合原题。',
        scope[1] +
          domain[1] +
          ' With independent real variables, ' +
          example.text +
          '. Check these values against the original hypotheses.',
      ],
    };
  }
  return {
    at,
    uses,
    interpretation,
    title,
    denominator,
    status: denominator || skipped ? 'gap' : 'supported',
    reason: [
      scope[0] + '展开后每一项的整数系数都相同。',
      scope[1] + ' All integer coefficients agree after expansion.',
    ],
  };
}

export function identityReview(spans: Span[], independent: boolean, source: string, marks: Mark[] = []) {
  const context = notation(source);
  const conditions: Span[] = [],
    findings: Finding[] = [];
  const formulas = spans.flatMap(declarationList);
  if (!validMarks(marks, formulas))
    return {
      conditions,
      findings,
      issue: ['标注与原句不匹配，请重新标注。', 'Marks no longer match the source. Mark the formulas again.'] as Words,
    };
  const byStart = new Map(marks.map(m => [m.at.start, m]));
  for (const at of formulas) {
    const mark = byStart.get(at.start);
    const parts = context.read(at, expr => !!parse(expr), mark);
    if (parts === 'definition' || parts === 'given') {
      conditions.push(at);
      continue;
    }
    if (mark?.role === 'definition') {
      findings.push({
        ...unread(at),
        title: ['定义未能代入', 'Definition unavailable'],
        reason: [
          '请检查是否存在重名、循环依赖或超出范围的表达式。该定义未用于复核。',
          'Check for a duplicate name, circular reference or unsupported expression. This definition was skipped.',
        ],
      });
      continue;
    }
    const result = parts
      ? identity(at, independent, parts, context, mark?.role === 'check' ? mark.range : undefined)
      : unread(at);
    if (result.status === 'unread') {
      const fn = [...context.functions].find(([name]) => at.text.includes(name));
      if (fn) {
        const [name, origin] = fn;
        result.uses = origin === at ? [] : [origin];
        result.title = ['函数调用待核', 'Review the function call'];
        result.reason = [
          name + ' 已标为函数。请按函数定义核对此处。',
          name + ' is a function. Check this step using its definition.',
        ];
      }
    }
    findings.push(result);
  }
  return marks.length ? { conditions, findings, marks } : { conditions, findings };
}

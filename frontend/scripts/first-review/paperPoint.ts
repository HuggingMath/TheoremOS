import { parse, reduced } from './paperIdentity';
import type { Premise, Span } from './paperTex';

// Work with the rational coordinates selected by the polynomial checker. After
// substitution a premise may still be linear in one unknown. Two incompatible
// values for that unknown invalidate the proposed point.
function substitute(expression: string, point: Record<string, string>) {
  if (expression.length > 480) return;
  const polynomial = parse(expression);
  if (!polynomial) return;
  const entries = Object.entries(point).map(([name, value]) => {
    const [n, d = '1'] = value.split('/');
    return { name, n: BigInt(n!), d: BigInt(d) };
  });
  const scale = entries.reduce((acc, v) => acc * v.d, 1n);
  const known = new Map(entries.map(({ name, n, d }) => [name, n * (scale / d)]));
  const terms = new Map<string, bigint>();
  for (const [key, coefficient] of polynomial) {
    let unknown = '',
      value = coefficient,
      degree = 0;
    for (const symbol of key) {
      const v = known.get(symbol);
      if (v === undefined) unknown += symbol;
      else {
        value *= v;
        degree++;
      }
    }
    // Use a common denominator scale^10, including terms of different degrees.
    const next = (terms.get(unknown) ?? 0n) + value * scale ** BigInt(10 - degree);
    if (next) terms.set(unknown, next);
    else terms.delete(unknown);
  }
  return terms;
}

function constantValue(terms: Map<string, bigint>, point: Record<string, string>) {
  if ([...terms.keys()].some(key => key !== '')) return;
  let scale = 1n;
  for (const value of Object.values(point)) scale *= BigInt(value.split('/')[1] ?? '1');
  return reduced(terms.get('') ?? 0n, scale ** 10n);
}

// Evaluate a polynomial at the exact rational coordinates of an internal witness.
export function valueAt(expression: string, point: Record<string, string>) {
  const terms = substitute(expression, point);
  return terms && constantValue(terms, point);
}

// Replay one two-sided polynomial comparison with the same exact arithmetic
// used for premise checks. This calculation alone makes no domain claim.
export function replayPoint(expression: string, values: Record<string, string>) {
  const sides = expression.replace(/\s+/gu, '').split('=');
  const inputs = Object.entries(values);
  if (sides.length !== 2 || inputs.length > 3) return;
  for (const [name, value] of inputs) {
    if (!/^[a-z]$/u.test(name) || !/^-?\d{1,48}(?:\/[1-9]\d{0,47})?$/u.test(value)) return;
  }
  const answers: string[] = [];
  for (const side of sides) {
    const answer = valueAt(side, values);
    if (answer === undefined) return;
    answers.push(answer);
  }
  return answers.join(answers[0] === answers[1] ? ' = ' : ' ≠ ');
}

export function checkDenominator(denominator: string, point?: Record<string, string>): Premise {
  // A sum of two real square roots is nonzero precisely when both
  // radicands are nonnegative and at least one is positive.
  const roots = /^\\sqrt\{(.+)\}\+\\sqrt\{(.+)\}$/u.exec(denominator);
  if (roots && point) {
    const radicands = roots.slice(1).map(s => substitute(s, point));
    if (radicands.every(poly => poly && [...poly.keys()].every(key => key === ''))) {
      const values = radicands.map(poly => poly!.get('') ?? 0n);
      const pair = radicands.map(poly => constantValue(poly!, point)).join(', ');
      if (values.some(v => v < 0n))
        return {
          state: 'conflict',
          message: [
            '两个被开方数为 ' + pair + '。其中有负数，实数范围内分母无定义。',
            'Radicands: ' + pair + '. A negative radicand makes the real denominator undefined.',
          ],
        };
      if (values.every(v => v === 0n))
        return {
          state: 'conflict',
          message: ['两项根式都为零，分母为零。', 'Both radicals vanish. The denominator is zero.'],
        };
      return {
        state: 'checked',
        message: [
          '两个被开方数均非负，至少一个为正，分母非零。',
          'Both radicands are nonnegative and at least one is positive. The denominator is nonzero.',
        ],
      };
    }
  }
  const terms = point && substitute(denominator, point);
  if (!terms || [...terms.keys()].some(key => key !== ''))
    return {
      state: 'pending',
      message: [
        '仅比较了分子。请核对分母 ' + denominator + ' 的定义域与非零性。',
        'Numerators only. Check the domain and nonzero denominator ' + denominator + '.',
      ],
    };
  return terms.get('')
    ? {
        state: 'checked',
        message: [
          '代入后分母 ' + denominator + ' 非零。',
          'The denominator ' + denominator + ' is nonzero at this point.',
        ],
      }
    : {
        state: 'conflict',
        message: [
          '分母 ' + denominator + ' = 0，原分式在此处无定义。',
          'Denominator ' + denominator + ' = 0. The fractions are undefined here.',
        ],
      };
}

function compare(difference: bigint, operator: string) {
  switch (operator) {
    case '=':
      return difference === 0n;
    case '<':
      return difference < 0n;
    case '>':
      return difference > 0n;
    case '≤':
      return difference <= 0n;
    case '≥':
      return difference >= 0n;
    case '≠':
      return difference !== 0n;
  }
}

export function checkPoint(point: Record<string, string>, sources: Span[]): Premise[] {
  const inferred = new Map<string, { value: string; source: Span }>();
  return sources.map(source => {
    const pending: Premise = {
      source,
      state: 'pending',
      message: ['尚未确认取值满足这项条件。', 'Check this condition at the proposed point.'],
    };
    const triple = /^([a-z]),([a-z]),([a-z])([<>≤≥]-?\d+)$/u.exec(source.formula);
    if (triple) {
      const names = triple.slice(1, 4).filter(x => point[x] !== undefined);
      for (const x of names) {
        const [n, d = '1'] = point[x]!.split('/');
        const test = triple[4]!;
        if (!compare(BigInt(n!) - BigInt(test.slice(1)) * BigInt(d), test[0]!)) {
          const detail = x + ' = ' + point[x];
          return {
            source,
            state: 'conflict',
            message: [detail + ' 违反范围 ' + x + test + '。', detail + ' violates ' + x + test + '.'],
          };
        }
      }
      if (names.length)
        return {
          source,
          state: 'checked',
          message: ['本次代入的变量满足范围。', 'The substituted variables satisfy this bound.'],
        };
      return pending;
    }
    const text = source.formula.replace(/\\(?:neq|ne)(?![a-z])/gu, '≠');
    const sides = text.split(/([<>=≤≥≠])/u);
    if (sides.length < 3 || sides.length > 9 || /\d\s+\d/u.test(source.text)) return pending;
    let previous = substitute(sides[0]!, point);
    if (!previous) return pending;
    for (let i = 1; i < sides.length; i += 2) {
      const operator = sides[i]!;
      const next = substitute(sides[i + 1]!, point);
      if (!next) return pending;
      const difference = new Map(previous);
      for (const [name, value] of next) difference.set(name, (difference.get(name) ?? 0n) - value);
      const constant = difference.get('') ?? 0n;
      const variables = [...difference].filter(([name, value]) => name && value !== 0n);
      if (variables.length) {
        if (variables.length !== 1 || operator !== '=' || sides.length !== 3) return pending;
        const [name, coef] = variables[0]!;
        if (name.length !== 1) return pending;
        const value = coef < 0n ? reduced(constant, -coef) : reduced(-constant, coef);
        const prior = inferred.get(name);
        if (prior && value !== prior.value)
          return {
            source,
            related: prior.source,
            state: 'conflict',
            message: [
              '此式要求 ' + name + ' = ' + value + '，前式要求 ' + name + ' = ' + prior.value + '。两者冲突。',
              'This requires ' + name + ' = ' + value + ', conflicting with ' + name + ' = ' + prior.value + ' above.',
            ],
          };
        inferred.set(name, { value, source });
        return {
          source,
          state: 'pending',
          message: [
            '代入后还须满足 ' + name + ' = ' + value + '。',
            'These values require ' + name + ' = ' + value + '.',
          ],
        };
      }
      if (!compare(constant, operator)) {
        const left = constantValue(previous, point),
          right = constantValue(next, point);
        if (left === undefined || right === undefined) {
          const diff = constantValue(new Map([['', constant]]), point);
          return {
            source,
            state: 'conflict',
            message: [
              '左边减右边得 ' + diff + '，原条件要求 ' + diff + ' ' + operator + ' 0。',
              'Left minus right is ' + diff + '. The condition would require ' + diff + ' ' + operator + ' 0.',
            ],
          };
        }
        const test = left + ' ' + operator + ' ' + right;
        return {
          source,
          state: 'conflict',
          message: ['原条件要求 ' + test + '，该关系不成立。', 'The condition requires ' + test + ', which is false.'],
        };
      }
      previous = next;
    }
    return { source, state: 'checked', message: ['取值满足这条关系。', 'This relation holds at the proposed point.'] };
  });
}

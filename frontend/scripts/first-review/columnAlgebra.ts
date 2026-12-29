// Three indeterminates: column j, row l, and the preceding entry w in column j+1.
// A degree bound per input prevents a finite test from being used on unrestricted expressions.
type Value = (j: bigint, l: bigint, w: bigint) => bigint;
type Term = { degree: number; value: Value };
const constant = (n: bigint): Term => ({ degree: 0, value: () => n });
const atoms: Record<string, Term> = {
  j: { degree: 1, value: j => j },
  l: { degree: 1, value: (_, l) => l },
  'a_{l,j+1}': { degree: 1, value: (j, _, w) => w + 1n + j },
  'a_{l-1,j+1}': { degree: 1, value: (_, __, w) => w },
  'a_{l-1,j}': { degree: 2, value: (j, l) => j * (l - j) },
  'a_{l-2,j}': { degree: 2, value: (j, l) => j * (l - j - 1n) },
  'a_{l,j}': { degree: 2, value: (j, l) => j * (l - j + 1n) },
};
function product(left: Term, right: Term): Term {
  return { degree: left.degree + right.degree, value: (...at) => left.value(...at) * right.value(...at) };
}
function sum(left: Term, right: Term, sign: bigint): Term {
  return {
    degree: Math.max(left.degree, right.degree),
    value: (...at) => left.value(...at) + sign * right.value(...at),
  };
}
function parse(input: string): Term | undefined {
  if (input.length > 320) return;
  const tokens = input.match(/a_\{l(?:-\d+)?,j(?:\+1)?\}|\d+|\^2|[jl()+*\-]/gu);
  if (!tokens || tokens.join('') !== input) return;
  let pos = 0;
  function factor(): Term | undefined {
    const token = tokens![pos++];
    if (!token) return;
    let item = atoms[token];
    if (token === '(') {
      item = expression();
      if (tokens![pos++] !== ')') return;
    } else if (/^\d+$/u.test(token)) item = constant(BigInt(token));
    if (!item) return;
    if (tokens![pos] === '^2') {
      pos++;
      if (item.degree === 0) return;
      item = product(item, item);
    }
    return item;
  }
  function expression(): Term | undefined {
    let result = constant(0n);
    do {
      const sign = tokens![pos] === '-' ? -1n : 1n;
      if (tokens![pos] === '-' || tokens![pos] === '+') pos++;
      let term = factor();
      if (!term) return;
      while (pos < tokens!.length && !['+', '-', ')'].includes(tokens![pos]!)) {
        if (tokens![pos] === '*') pos++;
        const next = factor();
        if (!next) return;
        term = product(term, next);
        if (term.degree > 2) return;
      }
      result = sum(result, term, sign);
    } while (pos < tokens!.length && tokens![pos] !== ')');
    return result;
  }
  const parsed = expression();
  if (parsed && pos === tokens.length && parsed.degree <= 2) return parsed;
}

// Exact interpolation: for fixed j,l a quadratic in w vanishes at three points,
// then use three different l for each j, then three different j. For a failed
// identity, exhibit a witness only if the actual recurrence supplies that w.
export function compareChain(formula: string, conclusion: boolean) {
  if (formula.length > 1200) return;
  const parts = formula.split('=');
  if (parts.length < 2 || parts[0] !== 'a_{l,j+1}') return;
  const expressions = parts.map(parse);
  if (expressions.some(x => !x)) return;
  const grid = [1n, 2n, 3n];
  for (let i = 1; i < expressions.length; i++) {
    const left = expressions[i - 1]!.value;
    const right = expressions[i]!.value;
    let equal = true;
    for (const j of grid)
      for (const offset of grid) {
        const l = j + 1n + offset;
        const w = (j + 1n) * (l - j - 1n);
        const a = left(j, l, w),
          b = right(j, l, w);
        if (a !== b) return { step: i, witness: 'j = ' + j + ', l = ' + l + ' · ' + a + ' ≠ ' + b } as const;
        if (!conclusion && grid.some(v => left(j, l, v) !== right(j, l, v))) equal = false;
      }
    if (!equal) return { step: i } as const;
  }
  return { step: 0 } as const;
}

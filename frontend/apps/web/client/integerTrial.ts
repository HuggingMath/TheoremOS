// Small, exact domain for testing a conjecture on paper. Parse only the displayed grammar.
type Expression = (x: bigint, a: bigint) => bigint;
function polynomial(text: string) {
  const factors: string[] = [];
  const terms: Expression[] = [];
  const token = /([+-]?)(\d+)?(?:(a|\|a\|)(?:\^(1[0-2]|[1-9]))?)?(?:(x|\|x\|)(?:\^(1[0-2]|[1-9]))?)?/uy;
  let offset = 0;
  while (offset < text.length) {
    const match = token.exec(text);
    if (!match || (offset > 0 && !match[1])) return;
    const [, sign, coefficient, parameter, aPower, variable, xPower] = match;
    if (!coefficient && !parameter && !variable) return;
    const factor = BigInt(coefficient ?? '1') * (sign === '-' ? -1n : 1n);
    const ax = BigInt(aPower ?? '1');
    const degree = BigInt(xPower ?? '1');
    // Print only parsed literals and fixed operators, never raw notebook text.
    const parts = [];
    if (factor !== 1n || (!parameter && !variable)) parts.push(String(factor));
    if (parameter) parts.push(ax === 1n ? parameter : parameter + ' ^ ' + ax);
    if (variable) parts.push(degree === 1n ? variable : variable + ' ^ ' + degree);
    factors.push(parts.join(' * '));
    terms.push((x, a) => {
      const multiplier = parameter ? (parameter === '|a|' && a < 0n ? -a : a) ** ax : 1n;
      return factor * multiplier * (variable ? (variable === '|x|' && x < 0n ? -x : x) ** degree : 1n);
    });
    offset = token.lastIndex;
  }
  if (!terms.length) return;
  const evaluate: Expression = (x, a) => terms.reduce((sum, term) => sum + term(x, a), 0n);
  return { evaluate, lean: factors.join(' + ').replaceAll(' + -', ' - ') };
}
export function parseTrialRelation(raw: string) {
  if (raw.length > 180 || /\d\s+\d|[²³}]\s*\d/u.test(raw)) return;
  const input = raw
    .trim()
    .replace(/^\$([^$]+)\$$/u, '$1')
    .replace(/\\leq?(?![a-z])|≤/gu, '<=')
    .replace(/\\geq?(?![a-z])|≥/gu, '>=')
    .replace(/\s+/gu, '')
    .replaceAll('\\left|', '|')
    .replaceAll('\\right|', '|')
    .replaceAll('−', '-')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
    .replace(/\^\{(\d+)\}/gu, '^$1')
    .replaceAll('\\sqrt{x^2}', '|x|');
  const parts = input.split(/(<=|>=|=|<|>)/u);
  if (parts.length !== 3) return;
  const left = polynomial(parts[0]!);
  const right = polynomial(parts[2]!);
  if (!left || !right) return;
  const evaluate = (x: bigint, a: bigint) => {
    const lhs = left.evaluate(x, a),
      rhs = right.evaluate(x, a);
    const holds =
      parts[1] === '='
        ? lhs === rhs
        : parts[1] === '<'
          ? lhs < rhs
          : parts[1] === '>'
            ? lhs > rhs
            : parts[1] === '<='
              ? lhs <= rhs
              : lhs >= rhs;
    return { lhs, rhs, holds };
  };
  const op = parts[1] === '<=' ? '≤' : parts[1] === '>=' ? '≥' : parts[1];
  return { evaluate, lean: left.lean + ' ' + op + ' ' + right.lean };
}
export function leanRelation(raw: string) {
  if (!usesParameter('', raw)) return parseTrialRelation(raw)?.lean;
}
export const trialBound = 100;
export const maxCases = 5000;
export type Interval = [number, number];
export type Trial = { assumption: string; conclusion: string; x: Interval; a?: Interval };
export type Sample = { x: number; a?: number; lhs: string; rhs: string; holds: boolean };
export type TrialResult = { tested: number; failed: number; witness?: Sample };
export function usesParameter(assumption: string, conclusion: string) {
  return /a/u.test((assumption + ' ' + conclusion).replace(/\\[a-z]+/giu, ''));
}
export function validRange([low, high]: Interval) {
  return Number.isInteger(low) && Number.isInteger(high) && low >= -1000000 && high <= 1000000 && low <= high;
}
export function caseCount({ x, a }: Trial) {
  return (x[1] - x[0] + 1) * (a ? a[1] - a[0] + 1 : 1);
}

function compileTrial(assumption: string, conclusion: string) {
  if (assumption.length > 180) return;
  const conditions = assumption.trim().replace(/^\$([^$]+)\$$/u, '$1');
  const given = conditions ? conditions.split(/[;,，；]/u).map(parseTrialRelation) : [];
  if (!given.every(test => test !== undefined)) return;
  const goal = parseTrialRelation(conclusion);
  if (!goal) return;
  return (x: bigint, a: bigint) => (given.every(test => test.evaluate(x, a).holds) ? goal.evaluate(x, a) : undefined);
}

// The order and decimal strings are part of the reproducible notebook record.
export function runTrial(trial: Trial) {
  const { assumption, conclusion, x, a } = trial;
  if (!validRange(x) || (a && !validRange(a)) || caseCount(trial) > maxCases) return;
  if (!!a !== usesParameter(assumption, conclusion)) return;
  const evaluate = compileTrial(assumption, conclusion);
  if (!evaluate) return;
  const samples: Sample[] = [];
  const summary: TrialResult = { tested: 0, failed: 0 };
  for (let p = a?.[0] ?? 0; p <= (a?.[1] ?? 0); p++) {
    const parameter = BigInt(p);
    for (let n = x[0]; n <= x[1]; n++) {
      const result = evaluate(BigInt(n), parameter);
      if (!result) continue;
      const { lhs, rhs, holds } = result;
      summary.tested++;
      if (!holds) summary.failed++;
      if (samples.length >= 6 && (holds || summary.witness)) continue;
      const sample = { x: n, ...(a ? { a: p } : {}), lhs: String(lhs), rhs: String(rhs), holds };
      if (!holds && !summary.witness) {
        summary.witness = sample;
        if (samples.length === 6) samples.pop();
      }
      samples.push(sample);
    }
  }
  return { summary, samples };
}

// Only pass a problem-field formula here if the author explicitly marked it as given.
export function stepTrial(lines: string[], index: number, whole: boolean, premiseCount = 0, additionalGiven?: string) {
  const start = whole ? 0 : index - 1;
  // Each nonempty line and separator use at least two of the 180 available characters.
  if (index <= 0 || index >= lines.length || (whole && index < premiseCount) || index - start > 90) return;
  const conditions = lines.slice(start, index);
  if (additionalGiven) conditions.push(additionalGiven);
  const assumption = conditions.map(line => line.replace(/^\$([^$]+)\$$/u, '$1')).join(', ');
  const conclusion = lines[index]!;
  const result = integerTrial(assumption, conclusion);
  if (!result) return;
  const trial: Trial = { assumption, conclusion, x: [-trialBound, trialBound] };
  return { start, trial, ...result };
}

export function integerTrial(assumption: string, conclusion: string) {
  if (usesParameter(assumption, conclusion)) return;
  const evaluate = compileTrial(assumption, conclusion);
  if (!evaluate) return;
  let tested = 0;
  for (let n = -trialBound; n <= trialBound; n++) {
    const x = BigInt(n);
    const result = evaluate(x, 0n);
    if (!result) continue;
    tested++;
    if (!result.holds) return { tested, witness: { x, lhs: result.lhs, rhs: result.rhs } };
  }
  return { tested, witness: undefined };
}

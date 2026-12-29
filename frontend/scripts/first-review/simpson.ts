import type { Translate } from './frame';
import type { Change, FixedDeclaration } from './fixedMesh';
import { latex, type Span } from './paperTex';

const formula = String.raw`\frac{h}{3}\sum_{j=0}^{N/2-1}(q(2jh)+4q((2j+1)h)+q((2j+2)h))-\int_0^1q(x)\,dx=2h^4/15`;
export const simpsonSource =
  String.raw`Composite Simpson rule for the quartic.
For an even number $N\ge 2$ of subintervals, $h=1/N$ and $q(x)=x^4$,
$` +
  formula +
  '$.';

const definitions = `let h : ℝ := 1 / (N : ℝ)
    let q : ℝ → ℝ := fun x => x ^ 4`;
const terms = `q (2 * (j : ℝ) * h) +
       4 * q ((2 * (j : ℝ) + 1) * h) +
       q ((2 * (j : ℝ) + 2) * h)`;
const integral = '(∫ x in (0 : ℝ)..1, q x) = 2 * h ^ 4 / 15';
const expression = `${definitions}
    h / 3 * (∑ j ∈ Finset.range (N / 2),
      (${terms})) -
    ${integral}`;
const explicitSum = `${definitions}
    h / 3 * (Finset.sum (Finset.range (N / 2)) (fun j => ${terms})) -
    ${integral}`;
export const simpsonDraft = `import Mathlib

theorem quartic_error (N : ℕ) (hN : 2 ≤ N) :
    ${expression} := by sorry
`;

export type SimpsonClaim = { family: 'simpson'; at: Span; even: boolean };
type Located = { line: number; text: string };
export type SimpsonStep = {
  header: string;
  range: Located;
  bound?: Located;
  parity?: Located;
  status: 'even' | 'missing' | 'manual';
  insertion?: Change;
};

// Keep the quantifier together with its own formula. Do not borrow "even" from
// a heading, an earlier exercise or a comment on the same page.
export function simpsonClaims(source: string): SimpsonClaim[] {
  const claims: SimpsonClaim[] = [];
  if (!source.includes('\\sum')) return claims;
  const { spans, issue } = latex(source);
  if (issue) return claims;
  const expected = formula.replace('\\,', '');
  for (let i = 3; i < spans.length; i++) {
    const goal = spans[i]!;
    const count = spans[i - 3]!;
    const n = /^([Nn])≥2$/u.exec(count.formula)?.[1];
    if (!n || spans[i - 2]!.formula !== 'h=1/' + n || !/^q\(x\)=x\^(?:4|\{4\})$/u.test(spans[i - 1]!.formula)) continue;
    const body = goal.formula.replaceAll('^{4}', '^4');
    if (body !== expected.replace('N/2', n + '/2')) continue;
    const prefix = source
      .slice(0, count.start)
      .match(/(?:^|[.!?。\r\n])\s*((?:For (an even number|any integer|any number)|设|任取)\s*\$)$/iu);
    if (!prefix) continue;
    const between = (index: number) => source.slice(spans[index]!.end, spans[index + 1]!.start);
    const first = between(i - 3);
    const english = prefix[2]?.toLowerCase();
    const accepted = english ? /^\$\s*(?:of subintervals\s*)?,?\s*\$$/iu : /^\$\s*为(?:偶数|整数)\s*，\s*\$$/u;
    if (
      !accepted.test(first) ||
      !/^\$\s*[,，]?\s*(?:and\s*)?\$$/iu.test(between(i - 2)) ||
      !/^\$\s*[,.:，。：]?\s*(?:\$|\\\[)$/u.test(between(i - 1))
    )
      continue;
    const start = count.start - prefix[1]!.length;
    const end = spans[i - 2]!.start - 1;
    const text = source.slice(start, end).replace(/[,，\s]+$/u, '');
    claims.push({
      family: 'simpson',
      even: english === 'an even number' || first.includes('偶数'),
      at: {
        start,
        end: start + text.length,
        line: source.slice(0, start).split(/\r\n?|\n/u).length,
        text,
        formula: count.formula,
      },
    });
  }
  return claims;
}

// Keep word boundaries when comparing the two supported Lean sum notations.
function tokens(s: string) {
  return s
    .replace(/\bReal\b/gu, 'ℝ')
    .replace(/\bn\b/gu, 'N')
    .match(/[\p{L}_][\p{L}\p{N}_']*|\d+|:=|=>|\.\.|\S/gu)
    ?.join(' ');
}
const goals = [tokens(expression), tokens(explicitSum)];

// Called on the masked statement only, before the proof. Unrecognized binders
// may themselves exclude the counterexample, so leave the decision open.
export function simpsonStep(
  body: string,
  raw: string,
  begin: number,
  start: number,
  firstLine: number,
): SimpsonStep | undefined {
  const goal = body.slice(begin);
  const range = /\bFinset\.range\s*\(\s*([nN])\s*\/\s*2\s*\)/u.exec(goal);
  if (!range) return;
  const n = range[1]!;
  const locate = (index: number, length: number): Located => ({
    line: firstLine + body.slice(0, index).split('\n').length - 1,
    text: raw.slice(index, index + length),
  });
  const result: SimpsonStep = {
    header: raw.slice(0, begin).trim(),
    range: locate(begin + range.index, range[0].length),
    status: 'manual',
  };
  if (!goals.includes(tokens(goal)) || (n === 'N' ? /\bn\b/u : /\bN\b/u).test(goal)) return result;
  const head = body.slice(0, begin - 1);
  const declaration =
    /^\s*(?:(?:private|protected)\s+)?(?:theorem|lemma)\s+[\p{L}_][\p{L}\p{N}_'.]*\s*(\(\s*([Nn])\s*:\s*(?:Nat|ℕ)\s*\))/u.exec(
      head,
    );
  if (!declaration || declaration[2] !== n) return result;
  const binder = /\s*(\(\s*([\p{L}_][\p{L}\p{N}_']*)\s*:\s*([^()]+)\))/uy;
  let cursor = declaration[0].length;
  while (head.slice(cursor).trim()) {
    binder.lastIndex = cursor;
    const item = binder.exec(head);
    if (!item) return result;
    cursor = binder.lastIndex;
    const at = locate(cursor - item[1]!.length, item[1]!.length);
    const condition = item[3]!.trim().replace(/\s+/gu, ' ');
    const compact = condition.replaceAll(' ', '');
    if (!result.bound && ['2≤' + n, n + '≥2', '2<=' + n, n + '>=2'].includes(compact)) result.bound = at;
    else if (!result.parity && (condition === 'Even ' + n || compact === '2∣' + n || compact === n + '%2=0'))
      result.parity = at;
    else return result;
  }
  if (!result.bound) return result;
  result.status = result.parity ? 'even' : 'missing';
  if (!result.parity) {
    const pos = declaration[0].length - declaration[1]!.length;
    const before = raw.slice(pos, declaration[0].length);
    const names = new Set(raw.match(/[\p{L}_][\p{L}\p{N}_']*/gu));
    let name = 'hEven';
    while (names.has(name)) name += "'";
    result.insertion = { start: start + pos, before, after: before + ' (' + name + ' : Even ' + n + ')' };
  }
  return result;
}

export function reviewSimpson(claim: SimpsonClaim, decl: FixedDeclaration) {
  const step = decl.simpson;
  const known = !!step && step.status !== 'manual';
  const matches = known && claim.even === (step.status === 'even');
  const edits = claim.even && step?.insertion ? [step.insertion] : [];
  return { agreement: known ? (matches ? 'same' : 'different') : 'unknown', edits } as const;
}

// Scale each sampled value by N^4 and use denominator 15 N^5 throughout.
function fraction(value: number, denominator: number) {
  let a = Math.abs(value),
    b = denominator;
  while (b) [a, b] = [b, a % b];
  return String(value / a) + (a === denominator ? '' : '/' + denominator / a);
}

export function meshAt(n: number) {
  if (!Number.isInteger(n) || n < 2 || n > 12) throw RangeError('Choose 2 to 12 intervals');
  const pairs = Math.floor(n / 2);
  let weight = 0;
  for (let j = 0; j < pairs; j++) {
    const k = 2 * j;
    weight += k ** 4 + 4 * (k + 1) ** 4 + (k + 2) ** 4;
  }
  const value = 5 * weight - 3 * n ** 5;
  const target = 2 * n;
  return {
    pairs,
    stop: fraction(2 * pairs, n),
    value: fraction(value, 15 * n ** 5),
    target: fraction(target, 15 * n ** 5),
    equal: value === target,
  };
}

export function simpsonReport(claim: SimpsonClaim, decl: FixedDeclaration, t: Translate, copy?: FixedDeclaration) {
  const example = meshAt(3);
  const lines = [
    t('# 复合 Simpson 公式 · 偶数条件', '# Composite Simpson rule · Evenness'),
    '',
    'L' + claim.at.line + ' · ' + claim.at.text,
    '',
  ];
  function describe(d: FixedDeclaration, title: string) {
    const step = d.simpson;
    lines.push(
      '## ' + title,
      '',
      '    L' + d.heading.line + ' · ' + (step?.header ?? d.heading.qualifiedName).replaceAll('\n', '\n    '),
      '',
    );
    if (!step || step.status === 'manual') {
      lines.push(t('请人工核对声明的假设与求和式。', 'Check the assumptions and the sum manually.'));
      return;
    }
    lines.push(
      '    L' + step.range.line + ' · ' + step.range.text,
      '',
      reviewSimpson(claim, d).agreement === 'same'
        ? t('原文与声明的分段条件一致。', 'The panel count conditions match.')
        : t('原文与声明的分段条件不同。', 'The panel count conditions differ.'),
      step.status === 'even'
        ? t('偶数条件保证 2⌊N/2⌋ = N。', 'Evenness ensures 2⌊N/2⌋ = N.')
        : t('N = 3 满足声明条件，求和只覆盖到 2/3。', 'N = 3 is allowed. The sum stops at 2/3.'),
      d.heading.sorry ? t('本声明仍有证明占位符。', 'A proof placeholder remains.') : '',
      '',
    );
  }
  describe(decl, t('原稿', 'Original'));
  if (copy) describe(copy, t('修订副本', 'Revised copy'));
  lines.push(
    '',
    t('## 独立核验', '## Independent check'),
    '',
    'q(x) = x⁴, h = 1/N, N ≥ 2, t = 2⌊N/2⌋h.',
    '',
    'S = t⁵/5 + 2th⁴/15.   S − 1/5 = 2h⁴/15 ⇔ Even N.',
    '',
    'N = 3, t = ' + example.stop + ', S − 1/5 = ' + example.value + ' ≠ ' + example.target + '.',
    '',
    'Simpson.lean · pairs · cover_iff · error_iff · three_values',
    '',
  );
  return lines.join('\n');
}

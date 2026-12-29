import { equalPolynomials, parse, readPolynomial, witness } from './paperIdentity';
import { markable, type Mark } from './paperMarks';
import { compact, notation } from './paperNotation';
import { replayPoint } from './paperPoint';
import type { Finding, Span, Words } from './paperTex';
import type { Translate } from './frame';

export const chainSample = String.raw`\begin{align*}
(x+y)^2-(x-y)^2
  &= (x+y+x-y)(x+y-(x-y)) \\
  &= (2x)(x+y-x-y) \\
  &= (2x)(2y) \\
  &= 4xy.
\end{align*}`;

type Side = { text: string; start: number; end: number; line: number };
type Term = NonNullable<ReturnType<typeof readPolynomial>>;
export type Link = { equal: boolean; evidence?: string; coefficient?: string };
export type Chain = {
  source: Span;
  sides: Side[];
  links: (Link | undefined)[];
  endpoints?: Link;
  terms: Term[];
  point?: string;
  values?: Record<string, string>;
  canCertify: boolean;
  middle?: number;
};

// TeX alignment markers and the '=' in the lower bound of a sum are not edits.
function sidesOf(at: Span) {
  const positions = Array.from(at.text.matchAll(/=(?!\s*\d{1,2}\s*\}\s*\^)/gu), m => m.index);
  if (positions.length < 2 || positions.length > 7) return;
  const sides: Side[] = [];
  let offset = 0;
  for (const end of [...positions, at.text.length]) {
    const raw = at.text.slice(offset, end);
    const text = raw.replace(/(?:\\\\\s*)?&?\s*$/u, '').trim();
    if (!text) return;
    const start = offset + raw.indexOf(text);
    const line = at.line + at.text.slice(0, start).split(/\r\n?|\n/u).length - 1;
    sides.push({ text, start: at.start + start, end: at.start + start + text.length, line });
    offset = end + 1;
  }
  return sides;
}

function coefficient(a: Term, b: Term) {
  const keys = new Set([...a.terms.keys(), ...b.terms.keys()]);
  for (const key of keys) {
    const x = a.terms.get(key) ?? 0n,
      y = b.terms.get(key) ?? 0n;
    if (x !== y) return (key || '1') + ' · ' + x + ' ≠ ' + y;
  }
}

// When the two lines literally contain the grouped and expanded forms,
// show the distributive law at the site of the changed sign.
export function signRule(chain: Chain, offset: number) {
  const i = chain.middle;
  if (i === undefined) return;
  const side = chain.sides[i]!;
  const before = compact(side.text.slice(0, offset - side.start));
  const tail = compact(side.text.slice(offset - side.start));
  const prior = compact(chain.sides[i - 1]!.text);
  if (!before || !tail || !prior) return;
  for (const [group, x, op, y] of prior.matchAll(/-\(([a-z])([+-])([a-z])\)/gu)) {
    if (before.endsWith('-' + x) && tail.startsWith(op! + y)) return group + ' = -' + x + (op === '-' ? '+' : '-') + y;
  }
}

// Derive the trace on demand. Keep the finding and its source anchor identical
// to the ones in saved decisions and previously issued peer review forms.
export function traceChain(item: Finding): Chain | undefined {
  if (item.assessment || item.denominator || item.status === 'unread' || item.at.text.includes('%')) return;
  const sides = sidesOf(item.at);
  if (!sides) return;
  const expanded = item.interpretation?.formula.replace(/\s/gu, '').split('=') ?? sides.map(s => compact(s.text));
  const skipped = sides.length - expanded.length;
  if (skipped !== 0 && !(skipped === 1 && /^\d*[A-Z]$/u.test(sides[0]!.text))) return;
  const terms: Term[] = [];
  for (const expr of expanded) {
    const term = expr && expr.length <= 480 && readPolynomial(expr);
    if (!term) return;
    terms.push(term);
  }
  const values = item.status === 'counterexample' ? item.point : undefined;
  function compare(i: number, j: number): Link | undefined {
    const a = terms[i - skipped],
      b = terms[j - skipped];
    if (!a || !b) return;
    const equal = equalPolynomials(a.terms, b.terms);
    const evidence = values && replayPoint(expanded[i - skipped] + '=' + expanded[j - skipped], values);
    return { equal, evidence, coefficient: equal ? undefined : coefficient(a, b) };
  }
  const links = sides.slice(1).map((_, i) => compare(i, i + 1));
  const endpoints = compare(0, sides.length - 1);
  const canCertify = !skipped && (item.status === 'counterexample' || item.status === 'supported');
  const bad = links.flatMap((link, i) => (link && !link.equal ? [i] : []));
  const middle = canCertify && endpoints?.equal && bad.length === 2 && bad[1] === bad[0]! + 1 ? bad[1] : undefined;
  const point =
    values &&
    Object.entries(values)
      .map(([v, n]) => v + ' = ' + n)
      .join(', ');
  return { source: item.at, sides, terms, links, endpoints, point, values, canCertify, middle };
}

function* alternatives(text: string) {
  // Edit a single digit of a coefficient, never an exponent or a sum index.
  for (const token of text.matchAll(/[+−-]|(?<![\d^])\d{1,6}(?=\s*(?:[a-z(*]|\\(?:cdot|times)\b))/gu)) {
    const number = /^\d/u.test(token[0]);
    const symbols = number ? '0123456789' : token[0] === '+' ? '-' : '+';
    for (const [offset, before] of [...token[0]].entries()) {
      for (const after of symbols) {
        if (after === '0' && offset === 0 && token[0].length > 1) continue;
        if (before !== after) yield { index: token.index + offset, after };
      }
    }
  }
}

// Test only one-character changes to the shared middle expression. Re-interpret
// each candidate under the author's preceding notation and compare all sides.
export function suggestMiddle(chain: Chain, source: string, marks: Mark[] = []) {
  const { middle, source: at } = chain;
  if (middle === undefined || source.slice(at.start, at.end) !== at.text) return;
  const side = chain.sides[middle]!;
  const context = notation(source);
  const byStart = new Map(marks.map(mark => [mark.at.start, mark]));
  let parts: string[] | undefined;
  for (const span of markable(source)) {
    const read = context.read(span, expr => !!parse(expr), byStart.get(span.start));
    if (span.start === at.start) {
      if (Array.isArray(read)) parts = read;
      break;
    }
  }
  if (!parts || parts.length !== chain.sides.length) return;
  const target = chain.terms[0]!.terms;
  let candidate: { before: string; after: string; at: Span; replacement: string } | undefined;
  let tried = 0;
  for (const { index, after } of alternatives(side.text)) {
    if (++tried > 64) return;
    const updated = side.text.slice(0, index) + after + side.text.slice(index + 1);
    const expr = compact(updated);
    if (!expr) continue;
    const next = parts.slice();
    next[middle] = expr;
    const reading = context.prepare(next);
    if (!reading || reading.skipped) continue;
    const term = parse(reading.parts[middle]!);
    if (!term || !equalPolynomials(term, target)) continue;
    if (
      !reading.parts.every(s => {
        const poly = parse(s);
        return poly && equalPolynomials(poly, target);
      })
    )
      continue;
    if (candidate) return;
    const start = side.start + index;
    const before = side.text[index]!;
    const line = side.line + side.text.slice(0, index).split(/\r\n?|\n/u).length - 1;
    const pos = start - at.start;
    candidate = {
      before,
      after,
      at: { start, end: start + 1, text: before, line, formula: before },
      replacement: at.text.slice(0, pos) + after + at.text.slice(pos + 1),
    };
  }
  return candidate;
}

export const endpointLabel: Words = ['首尾两式', 'Endpoints'];
export function linkLabel(link: Link | undefined, t: Translate) {
  if (!link) return t('待人工核对', 'Open');
  return link.equal ? t('恒等', 'Identity') : t('系数不同', 'Mismatch');
}
export function traceReport(chain: Chain, t: Translate) {
  const rows = [t('按原稿逐个比较等号，展开后按实多项式核对。', 'Adjacent equalities as expanded real polynomials.')];
  if (chain.point) rows.push(chain.point);
  function row(label: string, link: Link | undefined) {
    const difference = link?.coefficient && t('系数 ', 'Coefficient ') + link.coefficient;
    rows.push([label, linkLabel(link, t), link?.evidence, difference].filter(Boolean).join(' · '));
  }
  chain.links.forEach((link, i) =>
    row('L' + chain.sides[i + 1]!.line + ' · ' + t('等号 ', 'Equality ') + (i + 1), link),
  );
  row(t(...endpointLabel), chain.endpoints);
  return rows.join('\n');
}

// The generated file contains only validated arithmetic. Definitions have been
// substituted, so these theorems concern the expanded real polynomials.
export function chainLean(chain: Chain) {
  if (!chain.canCertify) return;
  const lines = [
    'import Mathlib.Basic.Real.Basic',
    'import Mathlib.Tactic.NormNum',
    'import Mathlib.Tactic.Ring',
    '',
    '-- Expanded polynomial identities over independent real variables.',
    '-- Negated identities have explicit witnesses. Check source assumptions separately.',
    'namespace ManuscriptChain',
    '',
  ];
  function theorem(name: string, left: Term, right: Term, link?: Link) {
    const keys = [...left.terms.keys(), ...right.terms.keys()];
    const names = [...new Set((left.lean + ' ' + right.lean).match(/v_[a-z]/gu))].sort();
    const bind = names.length ? '∀ ' + names.join(' ') + ' : ℝ, ' : '';
    const claim = bind + '(' + left.lean + ' : ℝ) = (' + right.lean + ' : ℝ)';
    if (equalPolynomials(left.terms, right.terms)) {
      lines.push(
        'theorem ' + name + ' : ' + claim + ' := by',
        ...(names.length ? ['  intro ' + names.join(' ')] : []),
        '  ring',
      );
    } else {
      const vars = [...new Set(keys.join(''))].sort();
      // Reuse the point printed on the page when it distinguishes this pair.
      const point = link?.evidence?.includes('≠')
        ? chain.values
        : witness(left.terms, right.terms, vars, new Map())?.point;
      if (!point) throw Error('Expected a distinguishing point');
      const args = names.map(n => {
        const value = point[n.slice(2)] ?? '0';
        if (!/^-?\d+(?:\/[1-9]\d*)?$/u.test(value)) throw Error('Invalid coordinate');
        return /^\d+$/u.test(value) ? value : '(' + value + ')';
      });
      lines.push('theorem ' + name + ' : ¬ (' + claim + ') := by');
      if (names.length) lines.push('  intro h', '  have wrong := h ' + args.join(' '), '  norm_num at wrong');
      else lines.push('  norm_num');
    }
    lines.push('#print axioms ' + name, '');
  }
  chain.links.forEach((link, i) => theorem('step_' + (i + 1), chain.terms[i]!, chain.terms[i + 1]!, link));
  theorem('endpoints', chain.terms[0]!, chain.terms.at(-1)!, chain.endpoints);
  return [...lines, 'end ManuscriptChain', ''].join('\n');
}

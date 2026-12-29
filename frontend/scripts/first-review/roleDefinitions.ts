import { comparison } from './affine';
import { bindings } from './paperBindings';
import { parse } from './paperIdentity';
import { compact } from './paperNotation';
import { linearClause } from './selectedConditions';
import type { Clause } from './stepPair';

type Polynomial = NonNullable<ReturnType<typeof parse>>;
function linearForm(poly: Polynomial) {
  if ([...poly.keys()].some(key => key.length > 1)) return;
  const terms = [...poly].sort(([a], [b]) => (a === b ? 0 : !a ? 1 : !b ? -1 : a < b ? -1 : 1));
  const values = terms.map(([name, k], i) => {
    const sign = k < 0n ? '-' : i > 0 ? '+' : '';
    const abs = k < 0n ? -k : k;
    return sign + (name && abs === 1n ? '' : String(abs)) + name;
  });
  return values.join('') || '0';
}

// The argument of a function is locally bound. Keep it separate from the
// scalar substitutions until the actual argument has been substituted.
export function roleDefinitions() {
  const scalars = bindings();
  const functions = new Map<string, { parameter: string; body: string }>();
  const seen = new Set<string>();
  function remember(text: string) {
    for (const name of text.match(/[a-z]/gu) ?? []) seen.add(name);
  }
  function candidate(c: Clause) {
    const text = compact(c.text);
    if (!text || text.length > 160) return false;
    const match = /^([a-z])(?:\(([a-z])\))?(?:=|:=|≔|\\coloneqq?|\\triangleq)(.+)$/u.exec(text);
    if (!match) return false;
    const name = match[1]!,
      parameter = match[2],
      body = match[3]!;
    if (seen.has(name) || name === parameter || body.includes(name) || !parse(body)) return false;
    if (parameter && [...body].some(ch => /[a-z]/u.test(ch) && ch !== parameter)) return false;
    if (!parameter && [...functions.keys()].some(symbol => body.includes(symbol))) return false;
    return { name, parameter, body, text };
  }
  function define(c: Clause) {
    const value = candidate(c);
    if (!value) return false;
    const { name, parameter, body, text } = value;
    if (parameter) functions.set(name, { parameter, body });
    else {
      if (!scalars.add({ ...c.at, text: c.text, formula: text })) return false;
      remember(body);
    }
    seen.add(name);
    return true;
  }
  function expand(expr: string) {
    if (expr.length > 480 || /[^a-z0-9+*^{}()/\-]/u.test(expr)) return;
    if (/[a-z]\d|\)\d|[a-z]{3}|[a-z]{2}\(/u.test(expr)) return;
    let output = '',
      cursor = 0;
    for (const call of expr.matchAll(/([a-z])\(([^()]*)\)/gu)) {
      const fn = functions.get(call[1]!),
        arg = call[2]!;
      if (!fn || arg.length > 160 || !parse(arg) || [...functions.keys()].some(symbol => arg.includes(symbol))) return;
      output += expr.slice(cursor, call.index) + '(' + fn.body.replaceAll(fn.parameter, '(' + arg + ')') + ')';
      if (output.length > 480) return;
      cursor = call.index + call[0].length;
    }
    output += expr.slice(cursor);
    if (/[a-z]\(/u.test(output) || [...functions.keys()].some(symbol => output.includes(symbol))) return;
    return scalars.expand(output);
  }
  function read(c: Clause) {
    const raw = linearClause(c.text)?.text ?? c.text;
    const text = compact(raw.replace(/\\leq?\b|<=/gu, '≤').replace(/\\geq?\b|>=/gu, '≥'));
    remember(text ?? raw);
    if (!text || text.length > 480) return;
    const parts = text.split(/([=<>≤≥])/u);
    if (parts.length !== 3) return;
    const left = expand(parts[0]!),
      right = expand(parts[2]!),
      op = parts[1]!;
    if (!left || !right) return;
    const expanded = left + ' ' + op + ' ' + right;
    const direct = comparison(expanded);
    if (direct) return { expanded, term: direct };
    const a = parse(left),
      b = parse(right);
    if (!a || !b) return;
    const l = linearForm(a),
      r = linearForm(b);
    const term = l && r ? comparison(l + ' ' + op + ' ' + r) : undefined;
    if (term) return { expanded, term };
    if (op === '=') return { expanded, polys: { a, b, names: [...new Set((left + right).match(/[a-z]/gu) ?? [])] } };
  }
  return { candidate, define, read };
}
export type RoleReading = NonNullable<ReturnType<ReturnType<typeof roleDefinitions>['read']>>;

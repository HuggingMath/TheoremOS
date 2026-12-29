import { comparison, type Comparison } from './affine';
import { parse } from './paperIdentity';
import { compact } from './paperNotation';
import { valueAt } from './paperPoint';
import type { Span } from './paperTex';

// Only definitions already accepted in the manuscript's current scope may
// eliminate a name. Keep every original equation to reconstruct witnesses.
export function bindings() {
  const expanded = new Map<string, string>();
  const original = new Map<string, string>();
  function expand(text: string) {
    let result = '';
    for (const token of text) {
      const value = expanded.get(token);
      result += value === undefined ? token : '(' + value + ')';
      if (result.length > 480) return;
    }
    return result;
  }
  function add(at: Span) {
    const match = /^([a-z])(?::=|=|≔|\\coloneqq?|\\triangleq)(.+)$/u.exec(compact(at.text) ?? '');
    if (!match || original.size >= 8) return false;
    const name = match[1]!,
      raw = match[2]!;
    if (expanded.has(name) || raw.includes(name) || [...expanded.values()].some(expr => expr.includes(name)))
      return false;
    const rhs = expand(raw);
    if (!rhs || !parse(raw) || !parse(rhs)) return false;
    original.set(name, raw);
    expanded.set(name, rhs);
    return true;
  }
  function condition(raw: string, interval = false): Comparison[] | undefined {
    const simple = comparison(raw);
    if (!simple) {
      if (!interval || /\d\s+\d/u.test(raw)) return;
      const text = compact(raw.replace(/\\leq?\b|<=/gu, '≤').replace(/\\geq?\b|>=/gu, '≥'));
      const pair = /^(-?\d+)([<≤>≥])([a-z])([<≤>≥])(-?\d+)$/u.exec(text ?? '');
      if (!pair || '<≤'.includes(pair[2]!) !== '<≤'.includes(pair[4]!)) return;
      const lo = condition(pair[1]! + pair[2] + pair[3]);
      const hi = condition(pair[3]! + pair[4] + pair[5]);
      return lo && hi ? [...lo, ...hi] : undefined;
    }
    if (!original.size) return [simple];
    const plain = compact(raw.replace(/\\leq?\b|<=/gu, '≤').replace(/\\geq?\b|>=/gu, '≥'));
    const text = plain && expand(plain);
    const line = text && comparison(text);
    if (line) return [line];
  }
  function restore(point: Record<string, string>) {
    const values = { ...point };
    for (const [name, rhs] of original) {
      const v = valueAt(rhs, values);
      if (v === undefined || (values[name] !== undefined && values[name] !== v)) return;
      values[name] = v;
    }
    return values;
  }
  return { add, expand, condition, restore, expanded };
}

import { equalPolynomials, fraction, parse, witness } from './paperIdentity';
import { compact, integerBounds, type Bounds } from './paperNotation';
import { checkDenominator, checkPoint, valueAt } from './paperPoint';
import type { ConditionalResult, Finding, Span, Words } from './paperTex';

export const conflictSample = '$x=y$\n$x^2=y^2$';

export function rejectedPoint(f: Finding) {
  return !!f.point && f.status === 'gap' && !!f.premises?.some(p => p.state === 'conflict');
}
type Point = Record<string, string>;
export function pointLabel(point: Point) {
  return Object.entries(point)
    .map(([name, value]) => name + ' = ' + value)
    .join(' · ');
}

// Only the selected equality and explicitly linked premises participate. Keep
// this conditional reading separate from both the verdict and author markings.
export function retryConflict(f: Finding, sources: Span[]): ConditionalResult | undefined {
  if (f.interpretation || sources.length > 6 || f.at.text.length > 480) return;
  const original = compact(f.at.text)?.split('=');
  if (original?.length !== 2) return;
  const inputs = f.denominator ? original.map(side => fraction(side)?.numerator) : original;
  const [left, right] = inputs;
  if (!left || !right || !parse(left) || !parse(right)) return;
  let lhs = left,
    rhs = right;
  const bindings = new Map<string, string>();
  const bounds = new Map<string, Bounds>();
  for (const at of sources) {
    if (at.text.length > 160) return;
    const text = compact(at.text);
    if (!text) return;
    if (integerBounds(text, at, bounds)) continue;
    const [name, value, ...extra] = text.split('=');
    if (!name || !value || extra.length || !parse(name) || !parse(value)) return;
    // A repeated claim is not independent evidence for itself.
    if ((name === left && value === right) || (name === right && value === left)) return;
    const variable = /^[a-z]$/u.test(name);
    if (variable) {
      if (value.includes(name) || bindings.has(name)) return;
      bindings.set(name, value);
    }
    // Composite expressions must be grouped in the original. Never rewrite
    // a substring such as x+y in 2x+y or change the scope of an exponent.
    const from = variable ? name : '(' + name + ')';
    if (!lhs.includes(from) && !rhs.includes(from)) return;
    lhs = lhs.replaceAll(from, '(' + value + ')');
    rhs = rhs.replaceAll(from, '(' + value + ')');
    if (lhs.length > 480 || rhs.length > 480) return;
  }
  const a = parse(lhs),
    b = parse(rhs);
  if (!a || !b) return;
  const expression = lhs + ' = ' + rhs;
  if (equalPolynomials(a, b)) return f.denominator ? undefined : { kind: 'identity', expression };
  const variables = [...new Set((lhs + rhs).match(/[a-z]/gu))].sort();
  if (variables.length > 3 || variables.some(name => bindings.has(name))) return;
  // Try a bounded number of exact points. Every new point must pass the
  // original premises, denominator and comparison again, even after rewriting.
  let result: ConditionalResult | undefined;
  witness(a, b, variables, bounds, values => {
    const point = { ...values };
    for (const [name, formula] of bindings) {
      const value = valueAt(formula, values);
      if (value === undefined) return false;
      point[name] = value;
    }
    if (checkPoint(point, sources).some(p => p.state !== 'checked')) return false;
    const denominator = f.denominator && valueAt(f.denominator, point);
    if (f.denominator && (!denominator || checkDenominator(f.denominator, point).state !== 'checked')) return false;
    const l = valueAt(left, point),
      r = valueAt(right, point);
    if (l === undefined || r === undefined || l === r) return false;
    result = {
      kind: 'difference',
      point,
      comparison: l + ' ≠ ' + r,
      bindings: Object.fromEntries(bindings),
      denominator,
      expression: bindings.size ? expression : undefined,
    };
    return true;
  });
  return result;
}

export function conditionalLines(result: ConditionalResult): Words[] {
  const lines: Words[] = [];
  if (result.expression)
    lines.push(['代入后待核对的式子', 'After substitution'], [result.expression, result.expression]);
  if (result.kind === 'identity') {
    lines.push([
      '展开后两边的系数逐项相同。若所列前提成立，这一步就成立。',
      'The expanded coefficients match term by term. The step follows if the listed premises hold.',
    ]);
  } else {
    const free = Object.entries(result.point).filter(([name]) => !Object.hasOwn(result.bindings, name));
    const point = pointLabel(Object.fromEntries(free));
    lines.push(['另一组取值', 'Another choice']);
    if (point) lines.push([point, point]);
    for (const [name, formula] of Object.entries(result.bindings)) {
      const equality = name + ' = ' + formula + ' = ' + result.point[name];
      lines.push([equality, equality]);
    }
    if (result.denominator)
      lines.push([
        '分母 = ' + result.denominator + '，分子比较得 ' + result.comparison,
        'Denominator = ' + result.denominator + '. Numerators: ' + result.comparison,
      ]);
    else lines.push(['原式两边的值不同，' + result.comparison, 'Original sides: ' + result.comparison]);
    lines.push([
      '这组取值通过了所列条件。请核对原稿是否还有其他限制。',
      'These values pass the listed conditions. Check for other restrictions in the draft.',
    ]);
  }
  return lines;
}

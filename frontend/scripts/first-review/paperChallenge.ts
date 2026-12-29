import { comparison, evaluate, feasibleSamples, substitution, variables, type Comparison, type Point } from './affine';
import { bindings } from './paperBindings';
import type { Mark } from './paperMarks';
import { pointLabel } from './paperConflict';
import { equalPolynomials, parse, reduced } from './paperIdentity';
import { compact, startsScope } from './paperNotation';
import { valueAt } from './paperPoint';
import {
  maskComments,
  type Analysis,
  type Assessment,
  type Challenge,
  type Finding,
  type Premise,
  type Span,
  type Words,
} from './paperTex';

export const challengeSample = '$(x+y)^2=1$\n\\section{B}\n$x^2+y^2=1$\n\\section{C}\n$z+z=2z$';
export const sampleConditions = 'x>0\ny>0\nx+y=1';

export function parseConditions(input: string) {
  if (input.length > 1400) return;
  const given = input.trim().split(/\s*[,，;；\r\n]\s*/u);
  if (given.length > 8 || new Set(given).size !== given.length) return;
  const lines = given.map(comparison);
  if (!lines.every((line): line is Comparison => !!line) || variables(lines).length > 3) return;
  return given;
}

function sides(f: Finding) {
  if (f.at.text.length > 480 || f.denominator || f.status === 'unread') return;
  const terms = compact(f.at.text)?.split('=');
  if (terms?.length === 2 && terms.every(s => !!parse(s))) return terms as [string, string];
}
export function canChallenge(f: Finding, marks?: Mark[]) {
  if (f.interpretation && !marks?.some(m => m.role === 'check' && m.group && m.at.start === f.at.start)) return false;
  return !!sides(f);
}

// Rebuild conditions from input. Imported outcomes and prior points never
// participate in the calculation.
export function readChallenge(raw: unknown, base: Analysis): Challenge | undefined {
  if (raw === undefined) return;
  if (!raw || typeof raw !== 'object' || !('given' in raw) || !('targets' in raw)) throw Error('conditions');
  const { given, targets } = raw;
  if (
    !Array.isArray(given) ||
    given.length > 8 ||
    !given.every(x => typeof x === 'string' && x.length <= 160) ||
    !Array.isArray(targets) ||
    !targets.length ||
    targets.length > base.findings.length ||
    new Set(targets).size !== targets.length
  )
    throw Error('conditions');
  const parsed = parseConditions(given.join('\n'));
  if (
    !parsed ||
    JSON.stringify(parsed) !== JSON.stringify(given) ||
    !targets.every(start => base.findings.some(f => f.at.start === start && canChallenge(f, base.marks)))
  )
    throw Error('conditions');
  return { given: parsed, targets: [...targets] };
}

function asPoint(point: Record<string, string>): Point {
  return Object.fromEntries(
    Object.entries(point).map(([name, raw]) => {
      const [n, d = '1'] = raw.split('/');
      return [name, { n: BigInt(n!), d: BigInt(d) }];
    }),
  );
}
function equations(lines: Comparison[], pt: Point) {
  return lines.map(line => ({ label: line.text, result: evaluate(line, pt) }));
}
function recordChecks(checks: ReturnType<typeof equations>, details: Words[]) {
  for (const { label, result } of checks) {
    if (!result) {
      details.push([label + ' · 缺少取值', label + ' · Missing value']);
      continue;
    }
    const text = label + '   →   ' + result.values;
    details.push(result.ok ? [text + '  ✓', text + '  ✓'] : [text + '  不满足', text + '  Fails']);
  }
}

// Substitutions must be consequences of the equalities. Expand the two
// polynomials independently, even when every sampled point agrees.
function prove(terms: [string, string], lines: Comparison[], details: Words[]) {
  let [left, right] = terms;
  for (const line of lines) {
    if (equalPolynomials(parse(left)!, parse(right)!)) break;
    const binding = substitution(line);
    if (!binding || !(left + right).includes(binding.name)) continue;
    const next = [left, right].map(s => s.replaceAll(binding.name, '(' + binding.value + ')'));
    if (next.some(s => s.length > 480 || !parse(s))) continue;
    const step = line.text + '  →  ' + binding.name + ' = ' + binding.value;
    details.push([step, step]);
    left = next[0]!;
    right = next[1]!;
  }
  if (!equalPolynomials(parse(left)!, parse(right)!)) return false;
  const expression = left + ' = ' + right;
  details.push([expression, expression], ['展开后两边各项系数相同。', 'All coefficients agree after expansion.']);
  return true;
}

function reassess(f: Finding, analysis: Analysis, given: string[], earlier: Span[]): Finding {
  const raw = sides(f)!;
  const definitions = bindings();
  const details: Words[] = [];
  const assessment: Assessment = { given, before: f.status, prior: f.point, outcome: 'open', details };
  const premises: Premise[] = [];
  const title: Words = given.length
    ? ['补充条件下的等式', 'Equation under added assumptions']
    : ['按本组用途核对', 'Checked with confirmed roles'];
  function result(outcome: Assessment['outcome'], reason: Words, point?: Record<string, string>): Finding {
    assessment.outcome = outcome;
    const status = outcome === 'proved' ? 'supported' : outcome === 'example' ? 'counterexample' : 'gap';
    return { at: f.at, uses: f.uses, title, status, reason, assessment, premises, point };
  }
  const lines: Comparison[] = [];
  const marks = new Map(analysis.marks?.map(m => [m.at.start, m]));
  const current = marks.get(f.at.start);
  const grouped = current?.role === 'check' && current.group;
  const missing: string[] = [];
  if (earlier.length > 24)
    return result('open', ['前文较长。请选取含题设的局部推导。', 'Choose a shorter excerpt with its assumptions.']);
  if (grouped) {
    for (const at of earlier) {
      if (marks.get(at.start)?.role !== 'definition') continue;
      const accepted = analysis.conditions.some(s => s.start === at.start) && definitions.add(at);
      premises.push({
        source: at,
        state: accepted ? 'used' : 'pending',
        message: accepted ? ['采用定义', 'Definition'] : ['请核对定义顺序和变量。', 'Check binding order and names.'],
      });
      if (!accepted) missing.push('L' + at.line + ' ' + at.text);
    }
  }
  const left = definitions.expand(raw[0]),
    right = definitions.expand(raw[1]);
  if (!left || !right || !parse(left) || !parse(right))
    return result('open', ['展开式超出可核对范围。', 'Expansion exceeds the supported scope.']);
  const terms: [string, string] = [left, right];
  if (definitions.expanded.size) {
    const expanded = left + ' = ' + right;
    details.push(['代入定义 · ' + expanded, 'After substitution · ' + expanded]);
  }
  for (const text of given) {
    const comparisons = definitions.condition(text);
    if (comparisons) {
      lines.push(...comparisons);
      if (definitions.expanded.size && comparisons[0]!.text !== text) {
        const condition = text + ' → ' + comparisons[0]!.text;
        details.push([condition, condition]);
      }
    } else missing.push(text);
  }
  // A related definition or unresolved claim can constrain a witness. Keep
  // the source location visible and defer when the role is ambiguous.
  function include(source: Span, reading?: string, ambiguous = false) {
    const raw = reading ?? source.text;
    const line = !ambiguous && definitions.condition(raw, !!grouped && marks.get(source.start)?.role === 'given');
    if (line) lines.push(...line);
    else missing.push('L' + source.line + ' ' + source.text);
    const message: Words = line
      ? ['同时采用 ' + raw, 'Also assume ' + raw]
      : ['请核对这条前提及其用途。', 'Check this premise and its role.'];
    premises.push({ source, reading, state: line ? 'used' : 'pending', message });
  }
  for (const at of earlier) {
    const role = marks.get(at.start)?.role;
    if (role === 'check' || (grouped && role === 'definition')) continue;
    const known = analysis.conditions.some(c => c.start === at.start) || role === 'given';
    include(at, undefined, role === 'function' || (!known && at.formula.includes('=')));
  }
  for (const row of analysis.textConditions ?? []) if (row.target === f.at.start) include(row.quote, row.reading);
  if (current?.role === 'check' && current.range) {
    const line = definitions.condition(current.range, !!grouped);
    if (line) lines.push(...line);
    else missing.push(current.range);
    details.push(['本式范围 · ' + current.range, 'Local range · ' + current.range]);
  }
  const prior = f.point && asPoint(f.point);
  const checks = prior && equations(lines, prior);
  if (f.point && checks) {
    const label = pointLabel(f.point);
    details.push(
      grouped
        ? ['按当前记号试取 · ' + label, 'Trial with these roles · ' + label]
        : ['原取值 · ' + label, 'Original point · ' + label],
    );
    recordChecks(checks, details);
    if (checks.some(c => c.result?.ok === false))
      details.push(['撤回原取值。它违反了所列条件。', 'Withdraw the original point. It violates a listed assumption.']);
  }
  if (missing.length)
    return result(
      'open',
      grouped
        ? [
            '以下前提或展开式需要人工核对 · ' + missing.join(' · '),
            'Check these premises or expansions manually · ' + missing.join(' · '),
          ]
        : [
            '请先确认原稿前提或标明前式的用途 · ' + missing.join(' · '),
            'Check the premises or mark the roles of earlier formulas · ' + missing.join(' · '),
          ],
    );
  const variablesInTerms = (terms.join('') + [...definitions.expanded.values()].join('')).match(/[a-z]/gu) ?? [];
  const names = [...new Set([...variables(lines), ...variablesInTerms])].sort();
  if (lines.length > 8 || names.length > 3)
    return result('open', [
      '合并原稿后超出 8 条条件或 3 个实变量。',
      'Combined scope exceeds eight conditions or three real variables.',
    ]);
  const points = feasibleSamples(lines, names);
  const first = points.next();
  if (first.done)
    return result('inconsistent', [
      '所列条件无法同时满足。请核对题设。',
      'The assumptions are inconsistent. Check the hypotheses.',
    ]);
  const repeatsDefinition =
    grouped &&
    earlier.some(at => {
      if (marks.get(at.start)?.role !== 'definition') return false;
      const pair = compact(at.text)?.split('=');
      return (
        pair?.length === 2 && ((pair[0] === raw[0] && pair[1] === raw[1]) || (pair[0] === raw[1] && pair[1] === raw[0]))
      );
    });
  const direct = lines.some(line => {
    const pair = compact(line.text)?.split('=');
    return (
      pair?.length === 2 &&
      ((pair[0] === terms[0] && pair[1] === terms[1]) || (pair[1] === terms[0] && pair[0] === terms[1]))
    );
  });
  if (direct || repeatsDefinition)
    return result('open', [
      '条件中已经写了待查等式。请核对它的依据。',
      'The target itself is assumed. Check its justification.',
    ]);
  const proof: Words[] = [];
  if (prove(terms, lines, proof)) {
    if (definitions.expanded.size && proof[0]?.[0] === terms[0] + ' = ' + terms[1]) proof.shift();
    details.push(...proof);
    return result('proved', ['在所列条件下，这一步成立。', 'This step follows under the listed assumptions.']);
  }
  function tryPoint(pt: Point, old = false) {
    const verified = equations(lines, pt);
    if (verified.some(c => !c.result?.ok) || names.some(name => !pt[name])) return;
    const values = Object.fromEntries(names.map(name => [name, reduced(pt[name]!.n, pt[name]!.d)]));
    const point = definitions.restore(values);
    if (!point) return;
    const left = valueAt(raw[0], point),
      right = valueAt(raw[1], point);
    if (left === undefined || right === undefined || left === right) return;
    if (old && grouped) {
      details.push(['满足条件的取值 · ' + pointLabel(point), 'Admissible point · ' + pointLabel(point)]);
    } else if (old)
      details.push(['原取值仍满足所有列出的条件。', 'The original point still satisfies every listed assumption.']);
    else {
      const label = pointLabel(point);
      details.push(['重新取值 · ' + label, 'New point · ' + label]);
      recordChecks(verified, details);
    }
    const comparison = left + ' ≠ ' + right;
    details.push(['代回原式 · ' + comparison, 'Original sides · ' + comparison]);
    return result(
      'example',
      [
        '在所列条件下，存在反例。请确认题设是否完整。',
        'A counterexample satisfies the listed assumptions. Check that the list is complete.',
      ],
      point,
    );
  }
  const match = (prior && tryPoint(prior, true)) ?? tryPoint(first.value);
  if (match) return match;
  for (const pt of points) {
    const found = tryPoint(pt);
    if (found) return found;
  }
  return result('open', [
    '所试取值没有显示差异，尚需证明。',
    'The sampled points show no difference. A proof is still needed.',
  ]);
}

export function withChallenge(base: Analysis, source: string, challenge?: Challenge): Analysis {
  const grouped = new Set(base.marks?.filter(m => m.role === 'check' && m.group).map(m => m.at.start));
  if ((!challenge && !grouped.size) || base.issue) return base;
  if (
    challenge &&
    (!parseConditions(challenge.given.join('\n')) ||
      !challenge.targets.every(start => base.findings.some(f => f.at.start === start && canChallenge(f, base.marks))))
  )
    return {
      ...base,
      issue: ['请重新选择补充条件和目标等式。', 'Reselect the added assumptions and target equations.'],
    };
  const targets = new Set(challenge?.targets);
  const all = [...base.conditions, ...base.findings.map(f => f.at)].sort((a, b) => a.start - b.start);
  const masked = maskComments(source);
  const earlier: Span[] = [];
  const items = new Map(base.findings.map(f => [f.at.start, f]));
  let end = 0;
  for (const at of all) {
    if (startsScope(masked.slice(end, at.start))) earlier.length = 0;
    const item = items.get(at.start);
    if ((targets.has(at.start) || grouped.has(at.start)) && item && canChallenge(item, base.marks))
      items.set(at.start, reassess(item, base, targets.has(at.start) ? challenge!.given : [], earlier));
    earlier.push(at);
    end = at.end;
  }
  return { ...base, challenge, findings: base.findings.map(f => items.get(f.at.start)!) };
}

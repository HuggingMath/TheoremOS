import { parseTrialRelation } from '../../apps/web/client/integerTrial';

export const bound = 32;
const points = [0, ...Array.from({ length: bound }, (_, i) => [i + 1, -i - 1]).flat()];
export const example = { given: 'h ≥ 0\n2|E| ≤ h²\n|E| ≤ 2', goal: 'h ≤ 2' };
const letter = /\\Delta\s+t|Δ\s*t|\\[a-zA-Z]+|[a-zA-Z]/gu;

// Bind a whole formula to the two slots used by the workbench's exact trial grammar.
// Never drop a premise or extract a formula from a piece of prose.
export function checkStep(given: string, goal: string) {
  const assumptions = given
    .split(/\r?\n/u)
    .map(x => x.trim())
    .filter(Boolean);
  if (!goal.trim() || !assumptions.length) return { error: 'empty' } as const;
  if (assumptions.length > 12) return { error: 'length' } as const;
  const variables: string[] = [];
  const parsed = [];
  for (const original of [...assumptions, goal.trim()]) {
    const raw = original.replace(/^\$([^$]+)\$$/u, '$1').replace(/^\\\((.+)\\\)$/u, '$1');
    if (raw.length > 180 || /\r|\n|\$/u.test(raw)) return { error: 'syntax', original } as const;
    let invalid = false;
    const mapped = raw.replace(letter, name => {
      if (/^\\(?:leq?|geq?|left|right)$/u.test(name)) return name;
      if (name.startsWith('\\') && !/^\\Delta\s+t$/u.test(name)) {
        invalid = true;
        return name;
      }
      const symbol = name.length === 1 ? name : 'Δt';
      if (!variables.includes(symbol)) variables.push(symbol);
      return symbol === variables[0] ? 'x' : 'a';
    });
    if (variables.length > 2) return { error: 'variables', original } as const;
    // The input convention is one variable per term. In particular "ab" is not a new symbol.
    if (
      invalid ||
      mapped
        .replace(/\\(?:leq?|geq?|left|right)/gu, '')
        .split(/[+\-=<>≤≥−]/u)
        .some(t => (t.match(/[xa]/gu)?.length ?? 0) > 1)
    )
      return { error: 'syntax', original } as const;
    const relation = parseTrialRelation(mapped);
    if (!relation) return { error: 'syntax', original } as const;
    parsed.push({ ...relation, original });
  }
  if (!variables.length) return { error: 'constant' } as const;
  const conclusion = parsed.pop()!;
  let tested = 0;
  let examined = 0;
  const coords =
    variables.length === 1 ? points.map(x => [x, 0] as const) : points.flatMap(x => points.map(a => [x, a] as const));
  coords.sort(([x, a], [y, b]) => Math.abs(x) + Math.abs(a) - Math.abs(y) - Math.abs(b));
  for (const [x, a] of coords) {
    examined++;
    const values = [BigInt(x), BigInt(a)] as const;
    if (!parsed.every(row => row.evaluate(...values).holds)) continue;
    const result = conclusion.evaluate(...values);
    tested++;
    if (result.holds) continue;
    const rows = [...parsed, conclusion].map(row => ({
      original: row.original,
      formula: row.lean,
      ...row.evaluate(...values),
    }));
    const binders = variables.length === 1 ? 'x' : 'x a';
    const witnesses = variables.length === 1 ? [x] : [x, a];
    const statement = [...parsed.map(row => '(' + row.lean + ')'), '¬ (' + conclusion.lean + ')'].join(' ∧ ');
    const proof = [
      'import Mathlib.Basic.Real.Basic',
      'import Mathlib.Tactic.NormNum',
      '',
      'theorem step_witness : ∃ ' + binders + ' : ℝ, ' + statement + ' := by',
      '  refine ⟨' + witnesses.join(', ') + ', ?_⟩',
      '  norm_num',
      '',
    ].join('\n');
    return { examined, tested, variables, witness: { values: witnesses, rows, proof } };
  }
  return { examined, tested, variables, witness: undefined };
}

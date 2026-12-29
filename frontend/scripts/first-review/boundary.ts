import type { Change, FixedDeclaration } from './fixedMesh';
import type { Translate } from './frame';
import { latex, maxSource, type Span, type Words } from './paperTex';

export type Kind = 'divide' | 'euler' | 'heat';
export type BoundaryClaim = { family: 'boundary'; kind: Kind; at: Span; closed: boolean };
export type BoundaryStep = { kind: Kind; closed: boolean; line: number; text: string; change: Change };
export const titles: Record<Kind, Words> = {
  divide: ['移项后除法', 'Division after rearranging'],
  euler: ['欧拉法收缩条件', 'Euler contraction'],
  heat: ['热方程零步长', 'Zero heat step'],
};
export const boundarySource = [
  'L > 0, h > 0, h < 1/L, u,v ≥ 0, u ≤ v + hLu ⇒ u ≤ v/(1−hL)',
  'λ > 0, h > 0 ⇒ (|1−λh| < 1 ⇔ h < 2/λ)',
  'κ,Δx > 0, Δt ≥ 0, r = κΔt/(Δx)^2 ⇒ ((∀ u,v,w ∈ [0,1], ru+(1−2r)v+rw ∈ [0,1]) ⇔ 2κΔt ≤ (Δx)^2)',
].join('\n\n');

// Match a complete assertion on one line. A title, a repeated number or the
// word "positive" in a neighbouring problem cannot supply a premise.
const patterns: Record<Kind, [RegExp, RegExp]> = {
  divide: [
    /^L>0,h>0,h([<≤])1\/L,u,v≥0,u≤v\+hLu→u≤v\/\(1-hL\)$/u,
    /^For L>0 and a positive step h (smaller than|at most) the reciprocal of L, if u,v≥0 satisfy u≤v\+hLu, then u≤v\/\(1-hL\)$/u,
  ],
  euler: [
    /^λ>0,h>0→\(\|1-λh\|<1↔h([<≤])2\/λ\)$/u,
    /^For λ>0 the explicit Euler factor 1-λh has absolute value strictly below one exactly when the positive time step h is (strictly below|at most) 2\/λ$/u,
  ],
  heat: [
    /^κ,Δx>0,Δt([>≥])0,r=κΔt\/\(Δx\)\^2→\(\(∀u,v,w∈\[0,1\],ru\+\(1-2r\)v\+rw∈\[0,1\]\)↔2κΔt≤\(Δx\)\^2\)$/u,
    /^Let κ,Δx>0, Δt([>≥])0 and r=κΔt\/\(Δx\)\^2\. The heat update ru\+\(1-2r\)v\+rw belongs to \[0,1\] for every u,v,w∈\[0,1\] if and only if 2κΔt≤\(Δx\)\^2$/u,
  ],
};
const kinds = Object.keys(patterns) as Kind[];
function notation(s: string) {
  return s
    .replaceAll('\\lambda', 'λ')
    .replaceAll('\\kappa', 'κ')
    .replaceAll('\\Delta', 'Δ')
    .replaceAll('\\in', '∈')
    .replaceAll('\\forall', '∀');
}
export function boundaryClaims(source: string) {
  const claims: BoundaryClaim[] = [];
  if (source.length > maxSource) return claims;
  for (const row of source.matchAll(/^[^\r\n]+/gmu)) {
    const text = row[0].split('%')[0]!.trim();
    if (!/[λκL]|\\lambda|\\kappa/u.test(text)) continue;
    const input = text
      .replace(/^(?:T\d+\.|设|已知)\s*/u, '')
      .replace(/[。.]+$/u, '')
      .replaceAll('，', ',');
    const { spans, issue } = latex(input);
    if (issue || !spans.length) continue;
    let normalized = input;
    for (const span of spans.reverse())
      normalized = normalized.slice(0, span.start) + notation(span.formula) + normalized.slice(span.end);
    normalized = normalized.replaceAll('$', '').replace(/\s+/gu, ' ');
    for (const kind of kinds) {
      const [formula, sentence] = patterns[kind];
      const symbol = (formula.exec(normalized.replaceAll(' ', '')) ?? sentence.exec(normalized))?.[1];
      if (!symbol) continue;
      const start = row.index + row[0].indexOf(text);
      const line = source.slice(0, start).split(/\r\n?|\n/u).length;
      claims.push({
        family: 'boundary',
        kind,
        closed: ['≤', '≥', 'at most'].includes(symbol),
        at: { start, end: start + text.length, text, line, formula: normalized },
      });
    }
  }
  return claims;
}

// The marker is the only comparison allowed to vary in each reference type.
const forms: Record<Kind, string> = {
  divide:
    '(L h u v : ℝ) (hL : 0 < L) (hh : 0 < h)\n    (hstep : h ? 1 / L) (hu : 0 ≤ u) (hv : 0 ≤ v)\n    (huv : u ≤ v + h * L * u) :\n    u ≤ v / (1 - h * L)',
  euler: '(lam h : ℝ) (hlam : 0 < lam) (hh : 0 < h) :\n    |1 - lam * h| < 1 ↔ h ? 2 / lam',
  heat: '(κ dx dt : ℝ) (hκ : 0 < κ) (hdx : 0 < dx) (hdt : 0 ? dt) :\n    let r := κ * dt / dx ^ 2\n    (∀ u v w : ℝ, u ∈ Set.Icc (0 : ℝ) 1 → v ∈ Set.Icc (0 : ℝ) 1 →\n      w ∈ Set.Icc (0 : ℝ) 1 → r * u + (1 - 2 * r) * v + r * w ∈ Set.Icc (0 : ℝ) 1) ↔\n    2 * κ * dt ≤ dx ^ 2',
};
export const boundaryDraft =
  'import Mathlib\n\n' +
  kinds
    .map(
      kind => 'theorem check_' + kind + ' ' + forms[kind].replace('?', kind === 'heat' ? '<' : '≤') + ' := by sorry\n',
    )
    .join('\n');
function tokens(s: string) {
  return [...s.matchAll(/[\p{L}_][\p{L}\p{N}_']*|\d+|:=|<->|->|<=|\S/gu)];
}
const references = kinds.map(kind => {
  const parts = tokens(forms[kind]).map(m => m[0]);
  return { kind, parts, index: parts.indexOf('?') };
});
const aliases: Record<string, string> = { Real: 'ℝ', '<=': '≤', '<->': '↔', '->': '→' };
export function boundaryStep(body: string, raw: string, base: number, firstLine: number): BoundaryStep | undefined {
  const header =
    /^\s*(?:(?:private|protected|noncomputable)\s+)*(?:theorem|lemma)\s+[\p{L}_][\p{L}\p{N}_'.!?]*\s*/u.exec(body);
  if (!header) return;
  const offset = header[0].length;
  const terms = tokens(body.slice(offset));
  const reference = references.find(
    ({ parts, index }) =>
      parts.length === terms.length &&
      parts.every((part, i) => {
        const word = terms[i]![0];
        return i === index
          ? ['<', '≤', '<='].includes(word)
          : part === (Object.hasOwn(aliases, word) ? aliases[word] : word);
      }),
  );
  if (!reference) return;
  const { kind, index } = reference;
  const token = terms[index]!;
  const before = token[0];
  const at = offset + token.index;
  const line = firstLine + body.slice(0, at).split('\n').length - 1;
  const from = offset + terms[index - 1]!.index;
  const last = terms[index + (kind === 'heat' ? 1 : 3)]!;
  const text = raw.slice(from, offset + last.index + last[0].length);
  const closed = before !== '<';
  return { kind, closed, line, text, change: { start: base + at, before, after: closed ? '<' : '≤' } };
}
export function reviewBoundary(claim: BoundaryClaim, decl: FixedDeclaration) {
  const step = decl.boundary;
  const known = step?.kind === claim.kind;
  const agreement = !known ? 'unknown' : step.closed === claim.closed ? 'same' : 'different';
  // A request for equality is mathematically justified only for the heat step.
  const edits = known && agreement === 'different' && claim.closed === (claim.kind === 'heat') ? [step.change] : [];
  return { agreement, edits } as const;
}

export const bounds = { strict: 'h < 1/L', closed: 'h ≤ 1/L', product: 'hL < 1' };
export const restrictions = {
  positiveL: 'L > 0',
  positiveH: 'h > 0',
  nonnegativeU: 'u ≥ 0',
  nonnegativeV: 'v ≥ 0',
  prior: 'u ≤ v + hLu',
};
export const flags = Object.keys(restrictions) as (keyof typeof restrictions)[];
export type Conditions = { bound: keyof typeof bounds } & Record<keyof typeof restrictions, boolean>;
export function initialConditions(closed: boolean): Conditions {
  return {
    bound: closed ? 'closed' : 'strict',
    positiveL: true,
    positiveH: true,
    nonnegativeU: true,
    nonnegativeV: true,
    prior: true,
  };
}
export const direct: Conditions = {
  bound: 'product',
  positiveL: false,
  positiveH: false,
  nonnegativeU: false,
  nonnegativeV: false,
  prior: true,
};

// BoundaryReview.classify proves that these three witnesses exhaust the
// failing cases. Each tuple lists (L, h, u, v) in that order.
export function witness(c: Conditions) {
  if (!c.prior) return [1, 0.5, 1, 0] as const;
  if (c.bound === 'closed') return [1, 1, 1, 0] as const;
  if (c.bound === 'strict' && !c.positiveL && !c.positiveH) return [-1, -2, 1, 0] as const;
}
// Spell out the selected assertion with no user-provided Lean text. The
// classification proves it (or its negation) for exactly this set of flags.
const leanBounds = { strict: 'h < 1 / L', closed: 'h ≤ 1 / L', product: 'h * L < 1' };
const leanConditions = {
  positiveL: '0 < L',
  positiveH: '0 < h',
  nonnegativeU: '0 ≤ u',
  nonnegativeV: '0 ≤ v',
  prior: 'u ≤ v + h * L * u',
};
export function trialProof(c: Conditions) {
  const negation = witness(c) ? '¬ ' : '';
  const premises = [leanBounds[c.bound], ...flags.filter(key => c[key]).map(key => leanConditions[key])];
  const selected = [c.positiveL, c.positiveH, c.nonnegativeU, c.nonnegativeV, c.prior].join(' ');
  return [
    '',
    'namespace BoundaryExperiment',
    '',
    'theorem selected : ' + negation + '(∀ L h u v : ℝ,',
    '    ' + premises.join(' → ') + ' →',
    '    u ≤ v / (1 - h * L)) := by',
    '  have checked : ' + negation + 'BoundaryReview.Valid .' + c.bound + ' ' + selected + ' := by',
    '    rw [BoundaryReview.classify]',
    '    decide',
    '  simpa [BoundaryReview.Valid, BoundaryReview.limit] using checked',
    '',
    '#print axioms selected',
    '',
    'end BoundaryExperiment',
    '',
  ].join('\n');
}
export function explain(c: Conditions, t: Translate) {
  const bad = witness(c);
  if (bad) {
    const [L, h, u, v] = bad;
    const example = 'L = ' + L + ', h = ' + h + ', u = ' + u + ', v = ' + v;
    if (!c.prior)
      return [
        example,
        t(
          'hL = 1/2，满足步长条件。此时 u = 1 > 0 = v/(1−hL)。起始不等式 1 ≤ 1/2 已被移除。',
          'hL = 1/2 meets the bound, yet u = 1 > 0 = v/(1−hL). The omitted premise would require 1 ≤ 1/2.',
        ),
      ];
    if (c.bound === 'closed')
      return [
        example,
        t(
          '起始式为 1 ≤ 1，分母为 0。通常的实数除法在此无定义。Lean 约定 v/0 = 0，结论变成 1 ≤ 0。',
          'The premise is 1 ≤ 1. Ordinary division by zero is undefined. Lean defines v/0 = 0, giving the false conclusion 1 ≤ 0.',
        ),
      ];
    return [
      example,
      t(
        '−2 < −1 且 1 ≤ 2，但 hL = 2。除以 −1 要反向，原结论却要求 1 ≤ 0。',
        '−2 < −1 and 1 ≤ 2, but hL = 2. Division by −1 reverses the inequality. The claim gives 1 ≤ 0.',
      ),
    ];
  }
  const reason =
    c.bound === 'product'
      ? t('直接假设 hL < 1。', 'Assume hL < 1 directly.')
      : c.positiveL
        ? t('因 L > 0，h < 1/L 两边乘 L 得 hL < 1。', 'Since L > 0, multiply h < 1/L by L to get hL < 1.')
        : t(
            '由 0 < h < 1/L 得 L > 0，再乘 L 得 hL < 1。',
            'From 0 < h < 1/L infer L > 0. Multiply by L to get hL < 1.',
          );
  return [
    'u(1−hL) ≤ v  ⇒  u ≤ v/(1−hL)',
    reason +
      t(
        '移项后除以正数 1−hL，方向保留。u、v 可取任意实数，只需满足起始式。',
        ' Rearrange and divide by the positive number 1−hL. Any real u and v satisfying the premise work.',
      ),
  ];
}
export function conditionText(kind: Kind, closed: boolean) {
  if (kind === 'heat') return closed ? 'Δt ≥ 0' : 'Δt > 0';
  return 'h ' + (closed ? '≤' : '<') + (kind === 'divide' ? ' 1/L' : ' 2/λ');
}
export function finding(kind: Kind, closed: boolean, t: Translate) {
  if (kind === 'heat')
    return closed
      ? t('成立，覆盖零步长', 'Valid, including zero')
      : t('成立，未涵盖零步长', 'Valid for positive steps only');
  return closed ? t('等号处失败', 'Fails at equality') : t('成立，排除了等号', 'Valid, equality excluded');
}
export function argument(kind: Kind, t: Translate) {
  switch (kind) {
    case 'divide':
      return {
        formula: 'u ≤ v + hLu   ⇔   (1−hL)u ≤ v',
        reason: t(
          '移项始终成立。若 hL = 1，只剩 0 ≤ v。固定 v ≥ 0，任意大的 u 都满足它，因此推不出有限上界。',
          'Rearrangement always works. At hL = 1 only 0 ≤ v remains. For fixed v ≥ 0, arbitrarily large u satisfy it, so there is no finite upper bound.',
        ),
        proof: t(
          '对固定的 h、L，要使结论对所有满足起始式的非负 u、v 成立，恰需 hL < 1。若 hL ≥ 1，可取 u = 1，v = 0。',
          'For fixed h and L the guarantee for all nonnegative u and v satisfying the premise holds exactly when hL < 1. If hL ≥ 1 take u = 1, v = 0.',
        ),
        names: 'rearrange · sharp · no_upper_bound · classify',
      };
    case 'euler':
      return {
        formula: 'λ = 2, h = 1   ⇒   |1−λh| = |−1| = 1',
        reason: t(
          'h = 2/λ 满足非严格上界，但放大因子的绝对值等于 1。每步只变号，大小不减。',
          'At h = 2/λ the non-strict bound holds, but the factor has magnitude one. Each step flips the sign and preserves the magnitude.',
        ),
        proof: t(
          'λ、h 均为正时，|1−λh| < 1 等价于 0 < λh < 2，也就是 h < 2/λ。',
          'For positive λ and h, |1−λh| < 1 is equivalent to 0 < λh < 2, hence to h < 2/λ.',
        ),
        names: 'euler · euler_closed_fails',
      };
    case 'heat':
      return {
        formula: 'Δt = 0   ⇒   r = 0   ⇒   0u + 1v + 0w = v',
        reason: t(
          'v 本来就在 [0,1] 内。此时右边的条件 0 ≤ (Δx)² 也成立。要求正步长会漏掉这个有效情形。',
          'The value v already lies in [0,1]. The other side reduces to 0 ≤ (Δx)², also true. A positive-step restriction omits this valid case.',
        ),
        proof: t(
          '当 κ、Δx 为正且 Δt ≥ 0，2r ≤ 1 保证三项权重非负且和为 1。反过来取 (u,v,w) = (0,1,0)，由 1−2r ≥ 0 得到同一条件。',
          'For positive κ and Δx and Δt ≥ 0, 2r ≤ 1 makes the weights nonnegative with sum one. Conversely, (u,v,w) = (0,1,0) forces 1−2r ≥ 0.',
        ),
        names: 'heat_zero · heat',
      };
  }
}
export function boundaryReport(
  claim: BoundaryClaim,
  decl: FixedDeclaration,
  t: Translate,
  trial: Conditions,
  copy?: FixedDeclaration,
) {
  const { kind, at } = claim;
  const lines = [
    '# ' + t(...titles[kind]),
    '',
    'L' + at.line + ' · ' + at.text,
    '',
    conditionText(kind, claim.closed) + ' · ' + finding(kind, claim.closed, t),
    '',
  ];
  function record(d: FixedDeclaration, title: string) {
    const step = d.boundary;
    lines.push('## ' + title + ' · ' + d.heading.qualifiedName, '');
    if (step?.kind !== kind) {
      lines.push(t('请人工核对声明及前提。', 'Check the statement and assumptions manually.'));
      return;
    }
    lines.push(
      '    L' + step.line + ' · ' + step.text.replaceAll('\n', '\n    '),
      '',
      (step.closed === claim.closed
        ? t('与原文一致', 'Matches manuscript')
        : t('与原文有差异', 'Differs from manuscript')) +
        ' · ' +
        finding(kind, step.closed, t),
      d.heading.sorry ? t('含证明占位符。', 'Contains a proof placeholder.') : '',
      '',
    );
  }
  record(decl, t('原稿', 'Original'));
  if (decl.boundary?.kind === kind) {
    if (copy) record(copy, t('修订副本', 'Revised copy'));
    const basis = argument(kind, t);
    lines.push(
      '## ' + t('等号处', 'At equality'),
      '',
      basis.formula,
      '',
      basis.reason,
      '',
      basis.proof,
      '',
      'Boundary.lean · ' + basis.names,
      '',
    );
    if (kind === 'divide')
      lines.push(
        '## ' + t('独立试算 · 不写入副本', 'Separate experiment · outside the copy'),
        '',
        [bounds[trial.bound], ...flags.filter(key => trial[key]).map(key => restrictions[key])].join(', ') +
          ' ⇒ u ≤ v/(1−hL)',
        '',
        witness(trial) ? t('反例', 'Counterexample') : t('成立', 'Valid'),
        '',
        ...explain(trial, t),
        '',
        'Boundary.lean · BoundaryExperiment.selected',
        '',
      );
  }
  return lines.join('\n');
}

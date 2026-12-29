import { lineReviews, matchesReview, type Notebook } from './derivationNotebook';
import { currentAppeals, decideAppeal, type Reassessment } from './proofAppeal';
import { integerTrial, leanRelation, runTrial, trialBound, type Trial } from './integerTrial';
import type { WebPrecheck } from '../shared';

// Read only whole relations. Do not pull an equation out of an arbitrary sentence,
// where it might be negated, quoted or conditional.
function readStep(text: string, step: number, given: boolean) {
  const reference =
    /^(?:由第\s*([1-9]\d*(?:\s*[,、，]\s*[1-9]\d*)*)\s*步(?:可得|得|推出|，)|from steps?\s+([1-9]\d*(?:\s*,\s*[1-9]\d*)*),)\s*/iu.exec(
      text,
    );
  const refs = (reference?.[1] ?? reference?.[2])?.split(/[,、，]/u).map(Number);
  if (refs && !given) {
    const unresolved = refs.find(n => n >= step);
    if (unresolved) return { referenceGap: Number.isSafeInteger(unresolved) ? String(unresolved) : '?' };
  }
  if (refs && (given || new Set(refs).size !== refs.length)) return {};
  let raw = text
    .slice(reference?.[0].length ?? 0)
    .replace(/[.。]$/u, '')
    .trim();
  if (given || step === 1) raw = raw.replace(/^(?:设|已知|given\s+|assume\s+)\s*/iu, '');
  else raw = raw.replace(/^(?:因此|所以|故|于是|hence\b|thus\b|therefore\b)[,，]?\s*/iu, '');
  raw = raw.replace(/^\$([^$]+)\$$/u, '$1').replace(/^\\\((.+)\\\)$/u, '$1');
  const variables = new Set<string>();
  const formula = raw.replace(/\\Delta\s+t|Δ\s*t|\\[a-zA-Z]+|[a-zA-Z]/gu, name => {
    if (name.startsWith('\\') && !/^\\Delta\s+t$/u.test(name)) return name;
    variables.add(name.length === 1 ? name : 'Δt');
    return 'x';
  });
  const lean = leanRelation(formula);
  if (!lean || variables.size > 1) return { refs };
  return { refs, formula, lean, variable: [...variables][0] };
}

const imports = ['import Mathlib.Basic.Real.Basic', 'import Mathlib.Tactic.NormNum', 'import Mathlib.Tactic.Linarith'];
// The problem field can also be the goal. Only include a whole relation the author marked as given.
export function problemRelation(text: string) {
  const parsed = readStep(text.trim(), 0, true);
  return parsed.lean && parsed.variable ? parsed : undefined;
}
// If an extra given excludes a second root, use it to suggest a factorization.
// Lean must prove the identity over the reals before either branch can close.
function proofWithGiven(previous: ReturnType<typeof readStep>[], goal: string, other?: bigint) {
  const root = /^x = (-?\d+)$/u.exec(goal)?.[1];
  // The input is already normalized by leanRelation. Only split x² + b x + c = d.
  const quadratic = /^x \^ 2(?: [+-] (?:\d+ \* )?x)?(?: [+-] \d+)? = -?\d+$/u;
  if (!root || !previous.some(row => quadratic.test(row.lean ?? ''))) return;
  if (other === undefined) return;
  return [
    '  have hsplit : (x - (' + root + ')) * (x - (' + other + ')) = 0 := by nlinarith',
    '  rcases mul_eq_zero.mp hsplit with h | h <;> linarith',
  ].join('\n');
}
function checkRelation(
  parsed: ReturnType<typeof readStep>[],
  index: number,
  given: number,
  problem?: ReturnType<typeof readStep>,
) {
  const goal = parsed[index]!;
  if (index < Math.max(1, given) || !goal.lean || !goal.formula) return;
  // Explicit author references can bypass a failed branch. Model guesses never remove a restriction.
  const count = goal.refs ? given : index;
  if (count > 90) return;
  const premises = [...new Set([...Array.from({ length: count }, (_, i) => i + 1), ...(goal.refs ?? [])])];
  const previous = premises.map(n => parsed[n - 1]!);
  if (problem) previous.push(problem);
  if (previous.some(row => !row.lean)) return;
  const variables = new Set([...previous, goal].map(row => row.variable).filter(Boolean));
  if (variables.size !== 1) return;
  const assumption = previous.map(row => row.formula).join(', ');
  const trial: Trial = { assumption, conclusion: goal.formula, x: [-trialBound, trialBound] };
  const sample = integerTrial(assumption, goal.formula);
  if (!sample) return;
  const hypotheses = previous.map(row => row.lean!);
  const name = 'step_' + (index + 1);
  let statement: string;
  let witness;
  let withoutProblem: bigint | undefined;
  if (sample.witness) {
    const { x, lhs, rhs } = sample.witness;
    witness = { x: Number(x), lhs: String(lhs), rhs: String(rhs) };
    const claim = [...hypotheses, '¬ (' + goal.lean + ')'].join(' ∧ ');
    statement = 'theorem ' + name + ' : ∃ x : ℝ, ' + claim + ' := by\n  refine ⟨' + x + ', ?_⟩\n  norm_num';
  } else {
    const binders = hypotheses.map((h, i) => '(h' + (premises[i] ?? 'Problem') + ' : ' + h + ')').join(' ');
    const body = problem ? previous.slice(0, -1) : previous;
    if (problem && sample.tested) {
      const assumptions = body.map(row => row.formula).join(', ');
      withoutProblem = integerTrial(assumptions, goal.formula)?.witness?.x;
    }
    const split = proofWithGiven(body, goal.lean, withoutProblem);
    statement = 'theorem ' + name + ' (x : ℝ) ' + binders + ' : ' + goal.lean + ' := by\n' + (split ?? '  linarith');
  }
  return {
    premises,
    problemPremise: problem?.lean,
    withoutProblem: withoutProblem === undefined ? undefined : Number(withoutProblem),
    variable: [...variables][0]!,
    trial,
    tested: sample.tested,
    witness,
    lean: [...imports, '', statement, ''].join('\n'),
  };
}

export type CheckStep = (source: string, signal: AbortSignal) => Promise<WebPrecheck>;
export function leanOutcome(result: WebPrecheck) {
  if (result.status === 'timeout' || result.status === 'busy') return result.status;
  if (
    result.environment === 'mathlib' &&
    result.status === 'complete' &&
    result.targets === 1 &&
    result.sorries === 0 &&
    result.diagnostics.every(d => d.severity !== 'error')
  )
    return 'checked';
  return 'unconfirmed';
}
export type StepChecks = Record<number, ReturnType<typeof leanOutcome>>;

export function testAppealWitness(
  arithmetic: ReturnType<typeof checkRelation>,
  reference: string,
  quote: string,
  given = 0,
) {
  if (!arithmetic?.witness || !(reference === 'problem' || reference.startsWith('step:'))) return;
  const step = reference === 'problem' ? 0 : Number(reference.slice(5));
  const cited = readStep(quote.trim(), step, step <= given);
  if (!cited.formula || cited.variable !== arithmetic.variable) return;
  const x = arithmetic.witness.x;
  const result = runTrial({ assumption: '', conclusion: cited.formula, x: [x, x] });
  const sample = result?.samples[0];
  const operator = cited.lean?.match(/[≤≥=<>]/u)?.[0];
  if (!sample || !operator) return;
  const comparison = sample.lhs + ' ' + operator + ' ' + sample.rhs;
  return {
    holds: sample.holds,
    calculation: arithmetic.variable + ' = ' + x + ' → ' + (sample.holds ? comparison : '¬(' + comparison + ')'),
  };
}

function assessProof(work: Notebook) {
  const reply = work.responses.find(r => !r.appeal && r.wholeReview && r.kind === 'review' && matchesReview(work, r));
  const reviews = reply && lineReviews(reply);
  const challenges = currentAppeals(work, reply);
  const source = work.text
    .split(/\r?\n/u)
    .map((quote, i) => ({ quote, sourceLine: i + 1 }))
    .filter(row => row.quote.trim());
  const given = work.premiseCount ?? 0;
  const parsed = source.map(({ quote }, i) => readStep(quote.trim(), i + 1, i < given));
  const initialDisputes = new Set<number>();
  const problem = work.problemGiven ? problemRelation(work.problem) : undefined;
  const steps = source.map(({ quote, sourceLine }, i) => {
    const step = i + 1;
    const review = reviews?.[i];
    const arithmetic = work.problemGiven && !problem ? undefined : checkRelation(parsed, i, given, problem);
    const { refs, referenceGap } = parsed[i]!;
    let uses = referenceGap ? undefined : (refs ?? review?.uses?.map(j => j + 1));
    let dependencySource = refs ? 'author' : uses ? 'model' : 'unknown';
    const originallyFlagged = !!referenceGap || !!arithmetic?.witness || (!!review && review.verdict !== 'sound');
    const initiallyDependent = i >= given && !!uses?.some(n => initialDisputes.has(n));
    if (originallyFlagged || initiallyDependent) initialDisputes.add(step);
    const appeals: Reassessment[] = [];
    // Replay each decision with the evidence available then, including earlier exclusions of this witness.
    if (originallyFlagged) {
      let excluded = false;
      for (const note of [...(challenges.get(step) ?? [])].reverse()) {
        const compatible = testAppealWitness(arithmetic, note.appeal!.reference, note.selected, given);
        const result = decideAppeal(note, !!referenceGap, !!arithmetic?.witness, compatible);
        if (!result) continue;
        if (result.constraint === 'excluded') excluded = true;
        else if (excluded && result.decision === 'upheld') {
          result.decision = 'uncertain';
          result.constraint = 'earlier-exclusion';
        }
        appeals.push(result);
      }
      appeals.reverse();
    }
    const latest = appeals[0];
    // Keep the author's cited dependency when it resolves an earlier objection.
    if (latest?.decision === 'withdrawn' && latest.reference.startsWith('step:')) {
      const cited = Number(latest.reference.slice(5));
      uses = [...new Set([...(uses ?? []), cited])];
      dependencySource = 'appeal';
    }
    const ai = review && {
      verdict: review.verdict,
      citation: review.citation,
      basis: review.basis,
      conditions: review.conditions,
      next: review.next,
      uses: review.uses?.map(n => n + 1),
    };
    return {
      step,
      sourceLine,
      quote,
      given: i < given,
      referenceGap,
      uses,
      dependencySource,
      initiallyDependent,
      originallyFlagged,
      appeals,
      ai,
      arithmetic,
    };
  });
  const manuscript = {
    problem: work.problem,
    text: work.text,
    premiseCount: given,
    citations: work.sources,
    problemGiven: work.problemGiven,
  };
  const model = reply && { name: reply.model, time: reply.time, question: reply.question, aligned: !!reviews };
  return { manuscript, model, steps };
}

type Assessment = ReturnType<typeof assessProof>;
type AssessedStep = Assessment['steps'][number];
const rank = { math: 0, condition: 1, uncertain: 2, citation: 3 };
const findings = {
  witness: 'math',
  candidate: 'math',
  inference: 'math',
  premise: 'condition',
  reference: 'condition',
  unresolved: 'uncertain',
  excluded: 'uncertain',
  scope: 'uncertain',
  conflict: 'uncertain',
  check: 'uncertain',
  editorial: 'citation',
  verifiedCitation: 'citation',
} as const;

// A gap in an earlier review can be narrowed only for an exact, independently checked inference.
// All cited lines must be givens, and dropping the one extra given must expose a genuine witness.
function missingCitation(s: AssessedStep, report: Assessment) {
  const { premiseCount, problemGiven, citations } = report.manuscript;
  return (
    problemGiven &&
    s.arithmetic?.withoutProblem !== undefined &&
    !citations.length &&
    s.dependencySource === 'author' &&
    s.uses?.length === premiseCount &&
    s.uses.every(n => n <= premiseCount && !report.steps[n - 1]?.originallyFlagged)
  );
}

function finding(
  s: AssessedStep,
  report: Assessment,
  status: StepChecks[number] | undefined,
): keyof typeof findings | undefined {
  const appeal = s.appeals[0];
  const a = s.arithmetic;
  if (s.referenceGap) return 'reference';
  if (s.appeals.some(entry => entry.constraint === 'excluded')) return 'excluded';
  if (a?.witness) {
    // The problem field can contain a goal. Ask about scope instead of assuming it away.
    if (!report.manuscript.problemGiven && testAppealWitness(a, 'problem', report.manuscript.problem)?.holds === false)
      return 'scope';
    if (appeal?.decision === 'uncertain') return 'unresolved';
    if (status === 'checked') return 'witness';
    if (s.ai?.verdict === 'sound' && !appeal) return 'conflict';
    return 'candidate';
  }
  if (appeal?.decision === 'withdrawn') return;
  if (appeal?.decision === 'uncertain') return 'unresolved';
  if (a && status === 'checked') {
    if (!appeal && (!s.originallyFlagged || s.ai?.verdict === 'gap') && missingCitation(s, report))
      return 'verifiedCitation';
    if (s.originallyFlagged) return 'conflict';
  }
  if (s.ai?.verdict === 'incorrect') return 'inference';
  if (s.ai?.verdict === 'gap') return 'premise';
  if (s.ai?.verdict === 'uncertain') return 'unresolved';
  if (a && status && status !== 'checked') return 'check';
  if (s.ai?.citation && !s.given) return 'editorial';
}

// Keep manuscript order for quotations and references. The reader's order is a separate list of step numbers.
export function prioritizeProof(report: Assessment, checks: StepChecks) {
  const disputed = new Set<number>();
  const unknown = new Set<number>();
  const steps = report.steps.map(s => {
    const reason = finding(s, report, checks[s.step]);
    const category = reason && findings[reason];
    const issue = s.originallyFlagged && s.appeals[0]?.decision !== 'withdrawn' && category !== 'citation';
    let impact: 'dependent' | 'unclear' | 'separate' | undefined;
    if (disputed.size && !s.given) {
      if (s.uses?.some(n => disputed.has(n))) {
        impact = 'dependent';
        disputed.add(s.step);
      } else if (!s.uses || s.uses.some(n => unknown.has(n))) {
        impact = 'unclear';
        unknown.add(s.step);
      } else impact = 'separate';
    }
    if (issue) disputed.add(s.step);
    return {
      ...s,
      issue,
      impact,
      reason,
      category,
      released: s.initiallyDependent && !issue && (!impact || impact === 'separate'),
    };
  });
  const first = steps.find(s => s.issue)?.step;
  function priority(s: (typeof steps)[number]) {
    if (!s.category || s.category === 'citation') return 6;
    return rank[s.category] + (s.impact === 'dependent' ? 3 : 0);
  }
  const order = steps
    .filter(s => s.category)
    .sort((a, b) => priority(a) - priority(b))
    .map(s => s.step);
  return { ...report, steps, first, order };
}
export function diagnoseProof(work: Notebook, checks: StepChecks = {}) {
  return prioritizeProof(assessProof(work), checks);
}
export type Diagnosis = ReturnType<typeof diagnoseProof>;

import { linesOf, matchesReview, numberedLines, type Notebook, type ResponseNote } from './derivationNotebook';
import type { Diagnosis } from './informalProof';

export type AppealInput = { step: number; reference: string; reason: string; local?: true };
export type AppealDecision = 'withdrawn' | 'upheld' | 'uncertain';
export type Reassessment = {
  time: number;
  reference: string;
  quote: string;
  reason: string;
  model?: string;
  opinion?: { decision: AppealDecision; basis: string; conditions: string; next: string };
  decision: AppealDecision;
  calculation?: string;
  constraint?: 'additional' | 'reference' | 'excluded' | 'earlier-exclusion' | 'witness' | 'unresolved';
};

export function evidenceChoices(work: Notebook, step: number) {
  const choices: { reference: string; quote: string }[] = [];
  if (work.problem.trim()) choices.push({ reference: 'problem', quote: work.problem });
  for (const [i, quote] of linesOf(work.text)
    .slice(0, step - 1)
    .entries())
    choices.push({ reference: 'step:' + (i + 1), quote });
  for (const [i, source] of work.sources.entries()) {
    if (source.quote.trim()) choices.push({ reference: 'S' + (i + 1), quote: source.quote });
  }
  choices.push({ reference: 'additional', quote: '' });
  return choices;
}

// Only the challenged step and its prefix are visible to the second reader.
export function prepareAppeal(work: Notebook, report: Diagnosis, input: AppealInput, language: 'zh' | 'en') {
  const { step, reference, local } = input;
  const target = report.steps[step - 1];
  const evidence = evidenceChoices(work, step).find(choice => choice.reference === reference);
  const reason = input.reason.trim();
  if (!target || !evidence || !reason || reason.length > 4000 || (!target.issue && !target.appeals.length)) return;
  const prior = JSON.stringify({
    assessment: target.ai,
    referenceGap: target.referenceGap,
    trial: target.arithmetic?.trial,
    witness: target.arithmetic?.witness,
  });
  const source = JSON.stringify({
    problem: work.problem,
    problemGiven: work.problemGiven,
    givens: Math.min(step, work.premiseCount ?? 0),
    argument: numberedLines(work.text, 0, step - 1),
    citations: work.sources.map((s, i) => ({ id: 'S' + (i + 1), label: s.label, quote: s.quote })),
    evidence,
  });
  const note: ResponseNote = {
    kind: 'review',
    wholeReview: true,
    model: '',
    answer: '',
    time: Date.now(),
    question: reason,
    selected: evidence.quote,
    reviewPrefix: work.text,
    problem: work.problem,
    problemGiven: work.problemGiven,
    premiseCount: work.premiseCount,
    citations: work.sources,
    appeal: { step, reference, reviewTime: report.model?.time, local },
  };
  const body = { kind: 'review', language, source, question: reason, history: [], appeal: { step, reference, prior } };
  return { note, body };
}

// A free-form answer, another step or a different source cannot change a verdict.
export function parseReassessment(note: ResponseNote): Reassessment['opinion'] {
  if (!note.appeal || note.appeal.local) return;
  const { step, reference } = note.appeal;
  const parts = linesOf(note.answer);
  if (parts.length !== 5 || parts[1] !== '@source ' + reference) return;
  const header = /^@recheck\(([1-9]\d*),\s*(withdrawn|upheld|uncertain)\)$/u.exec(parts[0]!);
  if (!header || Number(header[1]) !== step) return;
  const basis = /^@basis\s+(.+)$/u.exec(parts[2]!)?.[1];
  const conditions = /^@conditions\s+(.+)$/u.exec(parts[3]!)?.[1];
  const next = /^@next\s+(.+)$/u.exec(parts[4]!)?.[1];
  if (!basis || !conditions || !next) return;
  return { decision: header[2] as AppealDecision, basis, conditions, next };
}

export function currentAppeals(work: Notebook, review: ResponseNote | undefined) {
  const groups = new Map<number, ResponseNote[]>();
  // A new full assessment starts a new round even if its verdict repeats an older one.
  for (const note of work.responses) {
    if (note === review) break;
    if (
      !note.appeal ||
      note.kind !== 'review' ||
      !note.wholeReview ||
      note.appeal.reviewTime !== review?.time ||
      !matchesReview(work, note)
    )
      continue;
    const { step, reference } = note.appeal;
    const choice = evidenceChoices(work, step).find(item => item.reference === reference);
    if (!choice || choice.quote !== note.selected || !note.question.trim()) continue;
    const entries = groups.get(step) ?? [];
    entries.push(note);
    groups.set(step, entries);
  }
  return groups;
}

export function decideAppeal(
  note: ResponseNote,
  referenceGap: boolean,
  witness: boolean,
  substitution?: { holds: boolean; calculation: string },
): Reassessment | undefined {
  const { reference, local } = note.appeal!;
  const compatible = substitution?.holds;
  const opinion = parseReassessment(note);
  if (local ? !witness || compatible === undefined || !!note.answer || !!note.model : !opinion || !note.model) return;
  const result: Reassessment = {
    time: note.time,
    reference,
    quote: note.selected,
    reason: note.question,
    model: note.model || undefined,
    opinion,
    calculation: substitution?.calculation,
    decision: opinion?.decision ?? 'uncertain',
  };
  // Rechecking one projection only establishes whether this witness survives that specific condition.
  if (reference === 'additional') result.constraint = 'additional';
  else if (referenceGap) result.constraint = 'reference';
  else if (witness && compatible === false) result.constraint = 'excluded';
  else if (witness && compatible === true) {
    result.constraint = 'witness';
    result.decision = 'upheld';
    return result;
  } else if (witness && opinion?.decision === 'withdrawn') result.constraint = 'unresolved';
  if (result.constraint) result.decision = 'uncertain';
  return result;
}

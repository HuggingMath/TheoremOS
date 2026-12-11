import { huggingMathOrigin, type HuggingMathProblemRef } from '../huggingMathProblem';

export function statementPreviewUrl(problem: HuggingMathProblemRef): string {
  return `${huggingMathOrigin}/problems/${problem.id}/files?preview=statement-v${problem.version}#preview`;
}

export function exactLeanUrl(problem: HuggingMathProblemRef & { leanVersion: number }): string {
  return `${huggingMathOrigin}/problems/${problem.id}/formalizations/${problem.leanVersion}`;
}

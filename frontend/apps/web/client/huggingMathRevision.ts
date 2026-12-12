import { huggingMathOrigin, readHuggingMathProblem, type HuggingMathProblemRef } from '../huggingMathProblem';

export function communityGuideLink(path: string, search: string, locale: string): string {
  const input = new URLSearchParams(search);
  const problem = readHuggingMathProblem(input);
  const params = new URLSearchParams();
  if (problem) {
    params.set('communityProblem', problem.id);
    params.set('communityVersion', String(problem.version));
    if (problem.leanVersion !== undefined) params.set('communityLean', String(problem.leanVersion));
  }
  if (locale === 'en' || input.has('lang')) params.set('lang', locale);
  return params.size ? `${path}?${params}` : path;
}

export function statementPreviewUrl(problem: HuggingMathProblemRef): string {
  return `${huggingMathOrigin}/problems/${problem.id}/files?preview=statement-v${problem.version}#preview`;
}

export function exactLeanUrl(problem: HuggingMathProblemRef & { leanVersion: number }): string {
  return `${huggingMathOrigin}/problems/${problem.id}/formalizations/${problem.leanVersion}`;
}

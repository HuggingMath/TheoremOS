import { analyze } from './paperAnalysis';
import { markable, type Mark } from './paperMarks';
import { coefficient, type Code } from './paperTrialRecords';
import type { Finding } from './paperTex';

export const taskSource = (code: Code) => '$a=x+y,\\quad b=x-y,\\quad (a-b)^2=' + coefficient(code) + 'y^2$';
export function inspectTask(code: Code, marks: Mark[]) {
  const source = taskSource(code);
  const spans = markable(source);
  const analysis = analyze('identity', source, true, marks);
  const target = analysis.findings.find(f => f.at.start === spans[2]!.start);
  const fixed =
    (target?.status === 'supported' || target?.status === 'counterexample') &&
    spans.slice(0, 2).every(span => target.uses.some(u => u.start === span.start));
  return { target, fixed };
}

// Normalize simple reformatting and swapped sides locally. No manuscript text or hash goes in a receipt.
function key(formula: string) {
  return formula
    .replace(/\\(?:left|right)\b/gu, '')
    .split('=')
    .sort()
    .join('=');
}
const known = new Set(
  (['demo', 'demo2'] as const).flatMap(code => markable(taskSource(code)).map(at => key(at.formula))),
);
export function inspectOwn(source: string): { action: 'repeat' | 'unsupported' | 'checked'; result?: Finding } {
  const spans = markable(source);
  if (spans.some(span => known.has(key(span.formula)))) return { action: 'repeat' };
  if (spans.length !== 1 || spans[0]!.formula.split('=').length !== 2) return { action: 'unsupported' };
  const analysis = analyze('identity', source, true);
  const result = analysis.findings[0];
  if (
    analysis.issue ||
    analysis.conditions.length ||
    !result ||
    !['supported', 'counterexample'].includes(result.status)
  )
    return { action: 'unsupported' };
  return { action: 'checked', result };
}

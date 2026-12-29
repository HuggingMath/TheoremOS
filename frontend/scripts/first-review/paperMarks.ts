import type { Analysis, Span, Words } from './paperTex';
import { declarationList, integerBounds } from './paperNotation';
import { latex } from './paperTex';

export type Mark = { at: Span } & (
  | { role: 'definition' | 'given' }
  | { role: 'function'; symbol: string }
  | { role: 'check'; range?: string; group?: true }
);

export const roleLabels: Record<Mark['role'], Words> = {
  definition: ['定义', 'Definition'],
  given: ['已知条件', 'Given'],
  check: ['核对这一步', 'Check this step'],
  function: ['函数', 'Function'],
};

export function describeMark(mark: Mark, t: (zh: string, en: string) => string) {
  const label = mark.role === 'check' && mark.group ? t('本组待查', 'Check in group') : t(...roleLabels[mark.role]);
  if (mark.role === 'function') return label + ' ' + mark.symbol;
  if (mark.role === 'check' && mark.range) return label + ' · ' + t('取值范围', 'Range') + ' ' + mark.range;
  return label;
}

export function markable(source: string) {
  return latex(source).spans.flatMap(declarationList);
}

export function definitionName(at: Span) {
  return /^([A-Za-z])\s*(?:=|:=|≔|\\coloneqq?|\\triangleq)\s*[^=<>]+$/u.exec(at.text)?.[1];
}

export function calls(at: Span) {
  const symbols = [...at.text.matchAll(/(?<![a-zA-Z\\])([a-zA-Z])\s*(?:\\left\s*)?\(/gu)];
  return [...new Set(symbols.map(m => m[1]!))];
}

// Offer a shortcut only for consecutive assignments on the same line, with a
// separate formula after them. The author sees every name before applying it.
export function groupedDefinitions(spans: Span[], source: string) {
  const groups: Span[][] = [];
  let group: Span[] = [];
  for (const span of spans) {
    const previous = group.at(-1);
    if (
      previous &&
      (previous.line !== span.line || !/^[\s$,，;]*(?:\\q?quad\s*)?$/u.test(source.slice(previous.end, span.start)))
    )
      group = [];
    if (definitionName(span)) group.push(span);
    else {
      if (span.text.includes('=') && group.length > 1 && group.length <= 8) groups.push(group);
      group = [];
    }
  }
  return groups;
}

export function validRange(range: string) {
  return (
    range.length <= 64 &&
    !/[\r\n]|\d\s+\d/u.test(range) &&
    !!integerBounds(range.replace(/\s/gu, ''), undefined, new Map())
  );
}

export function validMarks(marks: Mark[], spans: Span[]) {
  const byStart = new Map(spans.map(at => [at.start, at]));
  for (const mark of marks) {
    const at = byStart.get(mark.at.start);
    if (!at || at.end !== mark.at.end || at.text !== mark.at.text || at.line !== mark.at.line) return false;
    byStart.delete(at.start);
    if (mark.role === 'definition' && !definitionName(at)) return false;
    if (mark.role === 'function' && !calls(at).includes(mark.symbol)) return false;
    if (mark.role === 'check' && mark.range !== undefined && !validRange(mark.range)) return false;
  }
  return true;
}

// Findings are re-indexed when a premise leaves the queue. Keep decisions
// attached to their original span and never move an edit to a neighboring row.
export function remapResponses<T extends { choice?: string; note: string; replacement?: string }>(
  before: Analysis,
  after: Analysis,
  responses: Record<number, T>,
) {
  const next: Record<number, T> = {};
  const positions = new Map(after.findings.map((f, i) => [f.at.start, i]));
  for (const [i, response] of Object.entries(responses)) {
    const item = before.findings[Number(i)]!;
    if (
      !response.choice &&
      !response.note &&
      (!response.replacement || response.replacement === (item.replacement ?? item.at.text))
    )
      continue;
    const index = positions.get(item.at.start);
    if (index === undefined || after.findings[index]?.at.text !== item.at.text) return;
    const current = after.findings[index]!;
    if (
      ((item.assessment || current.assessment) && JSON.stringify(item) !== JSON.stringify(current)) ||
      item.direction !== current.direction ||
      JSON.stringify(item.premises?.filter(p => p.reading !== undefined)) !==
        JSON.stringify(current.premises?.filter(p => p.reading !== undefined))
    ) {
      // Keep the author's text but require a fresh choice when a premise changes.
      const suggested = response.replacement === (item.replacement ?? item.at.text);
      next[index] = {
        ...response,
        choice: undefined,
        replacement: suggested ? (current.replacement ?? current.at.text) : response.replacement,
      };
    } else if (response.choice && response.choice !== 'revise' && JSON.stringify(item) !== JSON.stringify(current)) {
      next[index] = { ...response, choice: undefined };
    } else next[index] = response;
  }
  return next;
}

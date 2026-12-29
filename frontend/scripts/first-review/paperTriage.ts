import type { Analysis, Finding } from './paperTex';

// Keep original indices for decisions and edits, even when the display order changes.
export function triage(findings: Finding[]) {
  const alerts: number[] = [];
  const pending: number[] = [];
  const supported: number[] = [];
  findings.forEach((item, i) => {
    if (item.status === 'counterexample' || item.direct) alerts.push(i);
    else if (item.status === 'supported') supported.push(i);
    else pending.push(i);
  });
  return { alerts, pending, supported };
}

export function preferred(analysis: Analysis) {
  const { findings } = analysis;
  const conflict = findings.findIndex(f => f.premises?.some(p => p.state === 'conflict'));
  if (conflict >= 0) return conflict;
  const target = findings.findIndex(
    f => f.direction || (f.point && f.premises?.some(p => p.source && p.state === 'pending')),
  );
  if (target >= 0) return target;
  return findings.findLastIndex(f => !!f.interpretation || !!f.point || !!f.missing?.length);
}

// Preserve the automatic ranking as a baseline. In a field review, only the
// author's selected source position can open a finding automatically.
export function reviewStart(analysis: Analysis, target?: number) {
  const queues = triage(analysis.findings);
  const automatic = queues.alerts[0] ?? preferred(analysis);
  const selected = target === undefined ? automatic : analysis.findings.findIndex(f => f.at.start === target);
  const premise = selected < 0 ? analysis.conditions.find(at => at.start === target) : undefined;
  const initial = selected < 0 ? 'missing' : selected === automatic ? 'first' : 'other';
  const item = analysis.findings[selected];
  const opening = item ? (item.status === 'unread' ? 'unread' : 'review') : premise ? 'premise' : 'missing';
  // A recurrence with an invalid range reports the issue on the bound itself.
  // Its first source is the affected chain. Keep the bound out of the target's verdict.
  const rangeIssue =
    opening === 'missing' && target !== undefined
      ? analysis.findings.find(f => f.lemma === 'indices' && f.uses[0]?.start === target)
      : undefined;
  return { queues, automatic, selected, initial, opening, premise, rangeIssue } as const;
}

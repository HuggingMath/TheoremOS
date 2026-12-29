import { formulaGuide, type FormulaGuide } from './formulaRoutes';
import { stepOptions } from './adoptionProof';
import { reviewManuscript, type Case } from './paperAnalysis';
import { groupedDefinitions, markable, type Mark } from './paperMarks';
import { maskComments, type Span, type Words } from './paperTex';
import { origin, readManuscript, type Origin, type TexIssue } from './texProof';

export type QuickTarget =
  | { kind: 'proof'; which: number; at: Origin; text: string; step?: number }
  | { kind: Case; at: Origin; text: string; definitions?: Span[]; previewRoles?: boolean };

export function asDefinitions(group: Span[]): Mark[] {
  return group.map(at => ({ at, role: 'definition' }));
}
export type QuickList = { targets: QuickTarget[]; manual: TexIssue[]; issue?: Words; guide?: FormulaGuide };

// Preserve the proof reader's scope and labels. A failed proof must never be
// silently reinterpreted as a list of independent polynomial identities.
export function quickTargets(source: string, doc = readManuscript(source)): QuickList {
  const targets: QuickTarget[] = [];
  const manual: TexIssue[] = [];
  if (!source.trim() || source.includes('\0')) return { targets, manual };
  const first = doc.passages[0]!;
  if (
    first.issue?.reason !== 'pair' ||
    /\\(?:begin|end)\s*\{(?:theorem|lemma|proof)\*?\}/u.test(maskComments(source))
  ) {
    for (const { reading, issue } of doc.passages) {
      if (issue) manual.push(issue);
      if (!reading) continue;
      const { which } = reading;
      const steps = stepOptions(reading);
      for (const { at, step, text } of steps) targets.push({ kind: 'proof', which, at, step, text });
      if (!steps.length && reading.sites[0]) {
        const at = reading.sites[0];
        targets.push({ kind: 'proof', which, at, text: source.slice(at.start, at.end) });
      }
    }
    for (const at of doc.unpaired) manual.push({ reason: 'pair', at });
    return { targets, manual };
  }

  const macro = /\\(?:newcommand|providecommand|DeclareMathOperator|ifdefined|ifnum|ifcase|unless|else|fi)\b/u.exec(
    maskComments(source),
  );
  if (macro) return { targets, manual: [{ reason: 'context', at: origin(source, macro.index) }] };

  // Ask each existing reader with its neutral defaults. The author still
  // chooses the exact occurrence. Keep status, suggested edits and evidence
  // out of the list, including for two identical formulas on the same line.
  const declared = new Set<number>();
  const reserved = new Set<number>();
  const add = (kind: Case, span: Span, definitions?: Span[]) => {
    if (reserved.has(span.start) || source.slice(span.start, span.end) !== span.text) return;
    reserved.add(span.start);
    targets.push({ kind, at: origin(source, span.start, span.end), text: span.text, definitions });
  };
  for (const kind of ['mesh', 'columns', 'identity'] as const) {
    const analysis = reviewManuscript(kind, source);
    if (analysis.issue && !analysis.conditions.length) return { targets: [], manual, issue: analysis.issue };
    const readable = analysis.findings.filter(f => f.status !== 'unread');
    if (!readable.length) continue;
    for (const f of readable) {
      add(kind, f.at);
      // A bad lower bound is reported on the bound itself. Retain the
      // originating recurrence as a target so the author can follow the link.
      if (kind === 'columns' && f.lemma === 'indices' && f.uses[0]) add(kind, f.uses[0]);
    }
    for (const premise of analysis.conditions) {
      reserved.add(premise.start);
      if (kind === 'identity') declared.add(premise.start);
    }
  }
  // Some uppercase names only become readable after marking their definitions.
  // Offer that question only if the proposed group actually feeds this equality.
  const spans = markable(source);
  for (const group of groupedDefinitions(spans, source)) {
    const next = spans[spans.indexOf(group.at(-1)!) + 1]!;
    if (reserved.has(next.start)) continue;
    const preview = reviewManuscript('identity', source, false, asDefinitions(group));
    const claim = preview.findings.find(f => f.at.start === next.start && f.status !== 'unread');
    if (claim && group.every(s => claim.uses.some(at => at.start === s.start))) add('identity', claim.at, group);
  }
  targets.sort((a, b) => a.at.start - b.at.start);
  return { targets, manual, guide: formulaGuide(source, spans, targets, declared) };
}

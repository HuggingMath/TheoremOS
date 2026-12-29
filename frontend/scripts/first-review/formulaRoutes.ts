import { definitionName } from './paperMarks';
import { compact, startsScope } from './paperNotation';
import { maskComments, type Span } from './paperTex';
import { origin, type Origin } from './texProof';
import type { QuickTarget } from './quickTargets';

export type Link = {
  name: string;
  at: Origin;
  text: string;
  role: 'declared' | 'possible' | 'unclear';
  uses: QuickTarget[];
};
export type FormulaGuide = {
  links: Link[];
  suggested: QuickTarget;
  repeated: Set<number>;
};

// Only trace the single-letter notation of the polynomial reader. In particular
// a letter in a TeX control word, a comment or a subscript is not a reference.
export function formulaLetters(at: Span) {
  const text = compact(maskComments(at.text).replace(/\\(?:coloneqq?|triangleq)\b|:=|≔/gu, '='));
  if (!text || /[^A-Za-z0-9+*^{}()=<>≤≥-]|[A-Za-z]{3}|[A-Za-z]\(/u.test(text)) return;
  return new Set(text.match(/[A-Za-z]/gu));
}

// A link is a textual occurrence only. It does not commit a mark, pass a
// hypothesis to the checker or select an equation by its eventual verdict.
export function formulaGuide(source: string, spans: Span[], targets: QuickTarget[], declared: Set<number>) {
  const equations = new Map<number, QuickTarget>();
  const proposed = new Set<number>();
  for (const target of targets) {
    if (target.kind !== 'identity') continue;
    equations.set(target.at.start, target);
    for (const at of target.definitions ?? []) proposed.add(at.start);
  }
  if (!equations.size) return;
  const masked = maskComments(source);
  const active = new Map<string, Link>();
  const seen = new Set<string>();
  const introductions: Link[] = [];
  const destinations = new Set<number>();
  const repeated = new Set<number>();
  let end = 0;
  for (const at of spans) {
    if (startsScope(masked.slice(end, at.start))) {
      active.clear();
      seen.clear();
    }
    end = at.end;
    const name = definitionName(at);
    const letters = formulaLetters(at);
    const target = equations.get(at.start);
    const known = declared.has(at.start);
    if (target && letters) {
      for (const letter of letters) {
        const prior = active.get(letter);
        if (!prior) continue;
        prior.uses.push(target);
        destinations.add(at.start);
        if (name === letter) repeated.add(at.start);
      }
    }
    // A second assignment may itself be the claim. Show it as a possible
    // destination, but never carry the first interpretation past this point.
    if (name) {
      active.delete(name);
      const rhs = compact(at.text)
        ?.split(/=|≔|\\coloneqq?|\\triangleq/u)
        .at(-1);
      if (letters && rhs && !rhs.includes(name) && (known || (!seen.has(name) && (target || proposed.has(at.start))))) {
        const plausible = proposed.has(at.start) || (rhs.length > 1 && /[A-Za-z]/u.test(rhs));
        const link: Link = {
          name,
          at: origin(source, at.start, at.end),
          text: at.text,
          role: known ? 'declared' : plausible ? 'possible' : 'unclear',
          uses: [],
        };
        active.set(name, link);
        introductions.push(link);
      }
    }
    for (const letter of letters ?? []) seen.add(letter);
  }
  const links = introductions.filter(link => link.uses.length);
  const intermediate = new Set(links.map(link => link.at.start));
  const suggested = targets.find(t => destinations.has(t.at.start) && !intermediate.has(t.at.start));
  if (suggested) return { links, suggested, repeated };
}

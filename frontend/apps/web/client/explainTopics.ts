import type { WebExplanationDocument, WebExplanationSection } from '../shared';
import { explanationStages, type lemmaIndex } from './explainText';

type Index = ReturnType<typeof lemmaIndex>;
type Passage = { section: number; step: number };
export type TopicKind = 'construction' | 'estimate' | 'induction' | 'lemma';
export type ProofTopic = { section: number; first: number; last: number; title: string };

/** Walk outwards from the target. Each newly reached lemma remembers the exact
 * paragraph that cited it on one shortest route back to the main proof. */
export function topicIndex(document: WebExplanationDocument, lemmas: Index) {
  const topics: Record<TopicKind, ProofTopic[]> = { construction: [], estimate: [], induction: [], lemma: [] };
  const callers = new Map<number, Passage>();
  const main = lemmas.owned.get(document.target);
  if (main === undefined) return { topics, callers };
  const queue = [main];
  for (const section of queue) {
    const source = lemmas.sections[section]!;
    if (!source.lemmaDependencies) continue;
    lemmas.references[section]!.forEach((references, step) => {
      for (const child of references.keys()) {
        if (child === main || callers.has(child)) continue;
        callers.set(child, { section, step });
        queue.push(child);
      }
    });
  }
  const stages = explanationStages(document);
  const key = new Set(lemmas.applications.map(item => item.index));
  for (const section of queue) {
    const source = lemmas.sections[section]!;
    if (!source.steps.length) continue;
    const whole = { section, first: 0, last: source.steps.length - 1, title: source.title || source.name };
    if (section !== main) topics.lemma.push(whole);
    const ranges =
      section === main
        ? stages.flatMap(({ paragraphs, title }) =>
            paragraphs && title ? [{ section, first: paragraphs.first - 1, last: paragraphs.last - 1, title }] : [],
          )
        : [];
    for (const range of ranges.length ? ranges : [whole]) {
      const steps = source.steps.slice(range.first, range.last + 1);
      const prose = [range.title, ...steps.map(step => step.text)].join(' ');
      // These cues group existing prose only. Connections always come from recorded proof references.
      if (
        steps.some(step => step.details?.some(detail => detail.kind === 'motivation')) ||
        /构造|\bconstruct(?:ion|ing|ed)?\b/iu.test(prose)
      )
        topics.construction.push(range);
      if (
        steps.some(step => step.details?.some(detail => detail.kind === 'calculation')) ||
        /估计|上界|下界|放缩|\b(?:estimat(?:e|es|ing)|bounds?|inequality)\b/iu.test(prose)
      )
        topics.estimate.push(range);
      if (/归纳|\binduct(?:ion|ive|ively)\b/iu.test(prose) || overlapsInduction(source, steps))
        topics.induction.push(range);
    }
  }
  topics.lemma.sort((a, b) => Number(key.has(b.section)) - Number(key.has(a.section)));
  return { topics, callers };
}

function overlapsInduction(source: WebExplanationSection, steps: WebExplanationSection['steps']) {
  return source.localProofs?.blocks.some(
    block =>
      block.kind === 'induction' &&
      steps.some(step => step.lines.some(line => line.start <= block.lines.end && line.end >= block.lines.start)),
  );
}

/** Follow only explicit paragraph dependencies to the conclusion. Stop at the
 * recorded application if the main proof has no such path. */
function conclusionPath(document: WebExplanationDocument, main: number, first: number, last: number) {
  const dependencies = document.paragraphDependencies;
  const final = document.sections[main]!.steps.length - 1;
  if (!dependencies || final <= last) return [];
  const next = new Map<number, number>();
  const queue = [final];
  for (const step of queue) {
    if (step >= first && step <= last) {
      const path: Passage[] = [];
      let id = step;
      while (next.has(id)) {
        id = next.get(id)!;
        path.push({ section: main, step: id });
      }
      return path;
    }
    for (const paragraph of dependencies[step] ?? []) {
      const source = paragraph - 1;
      if (!Number.isInteger(source) || source < first || source >= step || next.has(source)) continue;
      next.set(source, step);
      queue.push(source);
    }
  }
  return [];
}

export function topicReading(
  document: WebExplanationDocument,
  lemmas: Index,
  callers: Map<number, Passage>,
  topic: ProofTopic,
) {
  const { section, first, last } = topic;
  const prerequisites = new Set<number>();
  const earlier = new Set<number>();
  const main = lemmas.owned.get(document.target)!;
  for (let step = first; step <= last; step++) {
    for (const index of lemmas.references[section]![step]!.keys()) {
      if (lemmas.sections[section]!.lemmaDependencies && callers.has(index)) prerequisites.add(index);
    }
    if (section === main) {
      for (const paragraph of document.paragraphDependencies?.[step] ?? []) {
        if (Number.isInteger(paragraph) && paragraph > 0 && paragraph <= first) earlier.add(paragraph - 1);
      }
    }
  }
  const uses: Passage[] = [];
  let caller = callers.get(section);
  while (caller) {
    uses.push(caller);
    prerequisites.delete(caller.section);
    caller = callers.get(caller.section);
  }
  const application = uses.at(-1)?.step;
  uses.push(...conclusionPath(document, main, application ?? first, application ?? last));
  // A shortest path can skip an essential premise of a later paragraph.
  const onPath = new Set(uses.filter(use => use.section === main).map(use => use.step));
  if (section === main) for (let step = first; step <= last; step++) onPath.add(step);
  const context = new Map<number, number[]>();
  for (const step of onPath) {
    if (section === main && step <= last) continue;
    const missing = new Set<number>();
    for (const paragraph of document.paragraphDependencies?.[step] ?? []) {
      const prior = paragraph - 1;
      if (Number.isInteger(prior) && prior >= 0 && prior < step && !onPath.has(prior) && !earlier.has(prior))
        missing.add(prior);
    }
    if (missing.size)
      context.set(
        step,
        [...missing].sort((a, b) => a - b),
      );
  }
  return { prerequisites: [...prerequisites], earlier: [...earlier].sort((a, b) => a - b), uses, context };
}

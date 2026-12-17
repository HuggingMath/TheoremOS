import type { ProofReview, ProofStep } from '../communityTypes';
import { openObjection, revisionObjections } from '../shared';
import type { proofDependencies } from './proofGraph';
import { reviewStatus } from './proofReviews';

type Graph = ReturnType<typeof proofDependencies>;
type Note = { step: ProofStep; review?: ProofReview; recheck?: boolean };

export function manuscriptRoutes(branches: { entries: ProofStep[] }[]) {
  return branches.flatMap(({ entries }) => {
    const order = new Set<string>();
    const current = new Map<string, ProofStep>();
    for (const step of entries) {
      const origin = step.originalId ?? step.id;
      order.add(origin);
      if (step.body && !step.supersededBy) current.set(origin, step);
    }
    if (!current.size) return [];
    const id = entries[0]!.id;
    const steps = [...order].flatMap(key => current.get(key) ?? []);
    return [{ id, title: current.get(id)?.title, steps }];
  });
}

export function manuscriptPremise(id: string, graph: Graph) {
  const step = graph.byId.get(id);
  if (!step?.body) return 'unavailable';
  if (step.supersededBy) return 'outdated';
  if (reviewStatus(step) === 'disputed') return 'disputed';
  if (graph.affected.has(id)) return 'affected';
  return 'current';
}

function reviewNotes(step: ProofStep, graph: Graph) {
  const notes: Note[] = [];
  if (!reviewStatus(step)) return notes;
  const reviews = step.reviews ?? [];
  for (const review of reviews) {
    if (openObjection(review)) notes.push({ step, review });
  }
  if (!step.respondsTo || step.supersededBy) return notes;
  const prior = graph.byId.get(step.respondsTo.stepId);
  if (!prior?.body) return notes;
  for (const review of revisionObjections(step, prior)) {
    if (!reviews.some(item => item.author.id === review.author.id)) notes.push({ step, review, recheck: true });
  }
  return notes;
}

function annotate(note: Note) {
  const quote = note.review?.exchange?.findLast(entry => entry.outcome === 'upheld') ?? note.review ?? note.step;
  return { ...note, quote };
}

export function manuscriptTrace(rootId: string, sectionId: string, branches: { entries: ProofStep[] }[], graph: Graph) {
  const roots = new Map<string, string>();
  for (const { entries } of branches) {
    for (const step of entries) roots.set(step.id, entries[0]!.id);
  }
  const section = graph.byId.get(sectionId);
  if (roots.get(sectionId) !== rootId || !section?.body || section.kind === 'gap') return;

  const questions = new Map<string, Note[]>();
  const citedBy: ProofStep[] = [];
  for (const step of graph.byId.values()) {
    if (!step.body || step.supersededBy) continue;
    if (step.kind === 'gap' && step.parentId) {
      const notes = questions.get(step.parentId) ?? [];
      notes.push({ step });
      questions.set(step.parentId, notes);
    }
    if (step.dependsOn?.includes(sectionId)) citedBy.push(step);
  }
  const issues = (step: ProofStep) => [...reviewNotes(step, graph), ...(questions.get(step.id) ?? [])].map(annotate);
  const via = new Map<string, string>();
  const queue = [sectionId];
  for (const id of queue) {
    const step = graph.byId.get(id);
    if (!step?.body) continue;
    for (const premise of step.dependsOn ?? []) {
      if (premise === sectionId || via.has(premise)) continue;
      via.set(premise, id);
      queue.push(premise);
    }
  }
  const premises = [...via].map(([id, parent]) => {
    const step = graph.byId.get(id);
    const state = manuscriptPremise(id, graph);
    return { id, parent, state, step: step?.body ? step : undefined, notes: step?.body ? issues(step) : [] };
  });
  const focus =
    premises.find(item => item.state !== 'current' && item.state !== 'affected') ??
    premises.find(item => item.notes.length) ??
    premises[0];
  const path: string[] = [];
  for (let id: string | undefined = focus?.id; id; id = via.get(id)) path.push(id);
  return { section, roots, premises, citedBy, path: path.reverse(), notes: issues(section) };
}

export function compileManuscript(steps: ProofStep[], graph: Graph) {
  const notes: Note[] = [];
  const sources = new Map<string, number>();
  const references: string[] = [];
  const citations = new Map<string, number>();
  const sections = steps.filter(step => step.kind !== 'gap');
  const authors = new Map<string, ProofStep['author']>();
  for (const step of steps) {
    authors.set(step.author.id, step.author);
    if (step.kind === 'gap') notes.push({ step });
    else notes.push(...reviewNotes(step, graph));
  }
  const cite = (reference?: string) => {
    if (!reference) return;
    const doi = /^(?:https:\/\/(?:dx\.)?doi\.org\/|doi:\s*)(10\.\d+\/\S+)$/iu.exec(reference);
    const key = doi ? `doi:${doi[1]!.toLowerCase()}` : reference;
    if (!sources.has(key)) sources.set(key, references.push(reference));
    citations.set(reference, sources.get(key)!);
  };
  for (const step of sections) cite(step.reference);
  const annotations = notes.map(annotate);
  for (const { quote } of annotations) {
    authors.set(quote.author.id, quote.author);
    cite(quote.reference);
  }
  return { sections, annotations, authors: [...authors.values()], references, citations };
}

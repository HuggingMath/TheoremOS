import type { ProofStep } from '../communityTypes';
import type { LiteratureBranch, LiteraturePaper } from './goldbachSources';

type PaperEntry = { step: ProofStep; number: number; citation: number };
export type PaperThread = { citations: number; gaps: number; entries: PaperEntry[] };
export type PaperActivity = {
  problemId: string;
  threads?: Map<string, PaperThread>;
  unanswered?: number;
  unavailable: boolean;
};
export type ProofGap = { step: ProofStep; paper?: LiteraturePaper; replies: ProofStep[] };

function sourceKey(value: string) {
  const text = value.trim().split(/[?#]/u)[0]!.toLowerCase();
  const arxiv = /^(?:https:\/\/arxiv\.org\/(?:abs|pdf)\/|arxiv:\s*)(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?\/?$/u.exec(text);
  if (arxiv) return `arxiv:${arxiv[1]}`;
  return text.replace(/^https:\/\/(?:dx\.)?doi\.org\//u, 'doi:').replace(/^doi:\s*/u, 'doi:');
}

export function paperIndex(branches: LiteratureBranch[]) {
  const papers = new Map<string, LiteraturePaper>();
  for (const branch of branches) for (const paper of branch.papers) papers.set(sourceKey(paper.url), paper);
  return (reference: string) => papers.get(sourceKey(reference));
}

export function proofActivity(steps: ProofStep[], findPaper: ReturnType<typeof paperIndex>) {
  const threads = new Map<string, PaperThread>();
  const ancestry = new Map<string, { paper: LiteraturePaper; citation: number }>();
  const gaps = new Map<string, ProofGap>();
  steps.forEach((step, index) => {
    if (!step.body) return;
    if (step.parentId) gaps.get(step.parentId)?.replies.push(step);
    const number = index + 1;
    const reference = step.reference?.trim();
    const cited = reference ? findPaper(reference) : undefined;
    const inherited = !reference && step.parentId ? ancestry.get(step.parentId) : undefined;
    const origin = cited ? { paper: cited, citation: number } : inherited;
    if (step.kind === 'gap') gaps.set(step.id, { step, paper: origin?.paper, replies: [] });
    if (!origin) return;
    ancestry.set(step.id, origin);
    if (!cited && step.kind !== 'gap') return;
    const thread: PaperThread = threads.get(origin.paper.id) ?? { citations: 0, gaps: 0, entries: [] };
    if (cited) thread.citations++;
    if (step.kind === 'gap') thread.gaps++;
    thread.entries.push({ step, number, citation: origin.citation });
    threads.set(origin.paper.id, thread);
  });
  for (const thread of threads.values()) thread.entries.reverse();
  const pending: ProofGap[] = [];
  const responded: ProofGap[] = [];
  for (const gap of gaps.values()) (gap.replies.length ? responded : pending).push(gap);
  return { threads, pending: pending.reverse(), responded: responded.reverse() };
}

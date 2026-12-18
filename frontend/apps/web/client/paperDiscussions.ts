import type { ProofStep } from '../communityTypes';
import type { LiteratureBranch, LiteraturePaper } from './goldbachSources';
import type { routeObstacles } from './proofPriorities';
import type { discussionFocus } from './researchProgress';

type PaperEntry = { step: ProofStep; number: number; citation: number };
export type PaperThread = { citations: number; gaps: number; entries: PaperEntry[] };
export type PaperActivity = {
  problemId: string;
  bulletinSteps?: ProofStep[];
  threads?: Map<string, PaperThread>;
  unanswered?: number;
  disputed?: number;
  discussion?: ReturnType<typeof discussionFocus>;
  obstacles?: ReturnType<typeof routeObstacles>;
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
  const subproblems = new Map<string, ProofGap>();
  const reviewBranches = new Map<string, ProofGap[]>();
  steps.forEach((step, index) => {
    if (!step.body) return;
    if (step.parentId && !step.supersededBy && !step.reviewBranch) {
      const parent = gaps.get(step.parentId);
      if (parent && (!parent.step.reviewBranch || step.kind !== 'gap')) parent.replies.push(step);
    }
    const number = index + 1;
    const reference = step.reference?.trim();
    const cited = reference ? findPaper(reference) : undefined;
    const inherited = !reference && step.parentId ? ancestry.get(step.parentId) : undefined;
    const origin = cited ? { paper: cited, citation: number } : inherited;
    if (step.kind === 'gap') {
      const gap: ProofGap = { step, paper: origin?.paper, replies: [] };
      gaps.set(step.id, gap);
      if (step.subproblem) subproblems.set(step.subproblem.replyId, gap);
      if (step.reviewBranch && step.parentId) {
        const siblings = reviewBranches.get(step.parentId) ?? [];
        siblings.push(gap);
        reviewBranches.set(step.parentId, siblings);
      }
    }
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
  const confirmed: ProofGap[] = [];
  for (const gap of gaps.values()) {
    if (gap.step.gapResolution) confirmed.push(gap);
    else if (gap.replies.length) responded.push(gap);
    else pending.push(gap);
  }
  return {
    threads,
    gaps,
    subproblems,
    reviewBranches,
    pending: pending.reverse(),
    responded: responded.reverse(),
    confirmed: confirmed.reverse(),
  };
}

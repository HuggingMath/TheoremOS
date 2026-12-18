import {
  paperTurn,
  wroteLemma,
  type StudyGroup,
  type ExternalReview,
  type PaperThread,
  type TeamLemma,
} from '../communityTypes';
import { dependentLemmas } from './proofDelta';
import { lemmaStatus } from './teamGaps';

export function reviewHandoff(lemma: TeamLemma, members: StudyGroup['members'], reviews: ExternalReview[]) {
  const status = lemmaStatus(lemma);
  const awaiting = status === 'review' || status === 'recheck';
  const eligible = members.filter(member => member.id !== lemma.assignee?.id && !wroteLemma(lemma, member.id));
  const current = reviews.filter(
    item => item.number === lemma.number && item.version === lemma.versions.length && !item.closed,
  );
  const pending = current.filter(item => !item.response).length;
  const reports = current.length - pending;
  const disputed = current.some(item => item.response?.verdict === 'dispute');
  return { noReader: awaiting && !eligible.length, eligible: eligible.length, pending, reports, disputed };
}

export const consensusStates = ['reviewed', 'disputed', 'discussion', 'pending'] as const;
export type ConsensusState = (typeof consensusStates)[number];

export function groupConsensus(lemmas: TeamLemma[], threads: PaperThread[], reviews: ExternalReview[] = []) {
  return lemmas.map(lemma => {
    const version = lemma.versions.length;
    const status = lemmaStatus(lemma);
    const issues = threads.flatMap(thread => {
      if (!version || thread.target === 'note' || thread.section !== lemma.number) return [];
      const turn = paperTurn(thread, version);
      if (turn === 'closed') return [];
      const last = thread.replies.at(-1);
      const reply = last?.version === version ? last : undefined;
      const disputed = reply?.kind === 'dispute';
      return [{ thread, turn, reply, disputed }];
    });
    const external = reviews.filter(review => review.number === lemma.number);
    const current = external.filter(review => review.version === version && !review.closed);
    const state: ConsensusState =
      status === 'changes' ||
      issues.some(issue => issue.disputed) ||
      current.some(review => review.response?.verdict === 'dispute')
        ? 'disputed'
        : issues.length || current.some(review => !review.response)
          ? 'discussion'
          : status === 'confirmed'
            ? 'reviewed'
            : 'pending';
    const impact = dependentLemmas(lemmas, lemma.number);
    return { lemma, state, status, issues, impact, external };
  });
}

export type ConsensusNode = ReturnType<typeof groupConsensus>[number];

export function consensusFocus(nodes: ConsensusNode[], selected: number) {
  const priority: Record<ConsensusState, number> = { disputed: 0, discussion: 1, pending: 2, reviewed: 3 };
  return (
    nodes.find(node => node.lemma.number === selected) ??
    [...nodes].sort(
      (left, right) =>
        priority[left.state] - priority[right.state] ||
        right.impact.length - left.impact.length ||
        left.lemma.number - right.lemma.number,
    )[0]
  );
}

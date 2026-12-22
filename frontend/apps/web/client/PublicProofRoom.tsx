import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { branchCitationLimit, branchSources, sameLemmaUse } from '../communityTypes';
import type { ObjectionRef, ProofExchange, ProofReview, ProofStep, PublicProof } from '../communityTypes';
import { localizeMessage } from '../i18n';
import { loginHref, openObjection, reviewCursor, revisionObjections } from '../shared';
import { researcherLink } from './ResearchProfile';
import { gapImpact } from './gapChecks';
import { ReviewBranches } from './ReviewBranches';
import { BranchCredits, BranchPicker, CitingRevisions } from './BranchCredits';
import { CommunityProofManuscript } from './CommunityProofManuscript';
import type { LiteraturePaper } from './goldbachSources';
import type { OpenProblem } from './openProblems';
import { paperIndex, proofActivity, type PaperActivity } from './paperDiscussions';
import type { ReadingPage } from './ProblemNavigation';
import { DiscussionContext, DiscussionOpening } from './ProblemPlate';
import { ProofApproaches } from './ProofApproaches';
import { ProofAtlas } from './ProofAtlas';
import { ProofBottlenecks } from './ProofBottlenecks';
import { ProofBulletin } from './ProofBulletin';
import { OpinionFields, OpinionRecord, type OpinionDraft } from './JointCheckBoard';
import { ProofCheckPanel } from './ProofCheckPanel';
import { ProofCollaboration } from './ProofCollaboration';
import { ProofConsensus } from './ProofConsensus';
import { LemmaPicker, LemmaCitation } from './LemmaBridge';
import { ProofPremises } from './ProofDependencies';
import { PremiseRecheck } from './PremiseRecheck';
import { collectBranches, proofDependencies } from './proofGraph';
import { GapDecision, ProofGapLead, ProofGaps } from './ProofGaps';
import { ProofNotes } from './ProofNotes';
import { ProofQuestionTree } from './ProofQuestionTree';
import { routeObstacles } from './proofPriorities';
import { ProofReviewMap } from './ProofReviewMap';
import { ProofTimeline } from './ProofTimeline';
import { ProofWriting } from './ProofWriting';
import {
  atlasLink,
  consensusLink,
  editionLink,
  exchangeLabel,
  manuscriptLink,
  reviewLabel,
  reviewLink,
  reviewOverview,
  reviewStatus,
  timelineLink,
  treeLink,
  type ReviewRoute,
} from './proofReviews';
import { trackingKey, useProofTracking } from './proofTracking';
import { discussionFocus } from './researchProgress';
import { paperLink, type Milestone } from './researchTimeline';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

export type ProofCall = <Result>(path: string, body?: unknown) => Promise<Result>;
type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  signed: boolean;
  stepId?: string;
  readingPage?: ReadingPage;
  collaborationId?: string;
  reviewBranchId?: string;
  overview?: boolean;
  hidden?: boolean;
  gapId?: string;
  showGaps: boolean;
  reviews?: ReviewRoute;
  lemma?: string;
  paper?: LiteraturePaper;
  onPaperActivity?: (activity: PaperActivity) => void;
  proofOwner?: string;
  citation?: Milestone;
  call: ProofCall;
  refresh: () => void;
};
type ReplyKind = Exclude<ProofStep['kind'], 'approach'>;
type Target = {
  parentId?: string;
  kind: ReplyKind | 'review' | 'revise' | 'requestCheck';
  checkId?: string;
  opinions?: OpinionDraft[];
  title?: string;
  prompt?: OpenProblem['direction'];
  verdict?: ProofReview['verdict'];
  exchange?: ObjectionRef & { outcome: ProofExchange['outcome']; revision?: boolean };
  objections?: ObjectionRef[];
  annotationIds?: string[];
  branchCitations?: string[];
  summary?: string;
  dependsOn?: string[];
  lemmaUse?: ProofStep['lemmaUse'];
};
function readNote(key: string) {
  if (!key) return;
  try {
    const { title, body, reference } = JSON.parse(sessionStorage.getItem(key) ?? '{}');
    if (typeof title === 'string' && typeof body === 'string' && typeof reference === 'string') {
      return { title, body, reference };
    }
  } catch {
    return;
  }
}

export function PublicProofRoom({
  problem,
  language,
  signed,
  stepId,
  readingPage,
  collaborationId,
  reviewBranchId,
  overview,
  hidden,
  gapId,
  showGaps,
  reviews: reviewMap,
  citation,
  call,
  refresh,
  lemma,
  paper,
  onPaperActivity,
  proofOwner,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const kinds: Record<ReplyKind, string> = {
    step: tx('接续推导', 'Continue the argument'),
    lemma: tx('候选引理', 'Proposed lemma'),
    gap: tx('指出缺口', 'Flag a gap'),
    counterexample: tx('候选反例', 'Possible counterexample'),
    reference: tx('补充文献', 'Add a reference'),
  };
  const verdicts = {
    sound: tx('推导成立', 'Sound as stated'),
    missing: tx('缺少条件', 'Missing assumption'),
    counterexample: tx('提出反例', 'Counterexample proposed'),
  };
  const endpoint = `/api/community/research/${problem.id}/proof`;
  const base = `#research-open-${problem.id}`;
  const link = (id: string) => `${base}@${id}`;
  const lemmaLink = (id: string) => `${base}@lemma-${id.toLowerCase()}`;
  const origin = paper ? `${base}@cite-${paper.id}` : stepId ? link(stepId) : lemma ? lemmaLink(lemma) : base;
  const gapLink = (id: string) => link(`gap-${id}`);
  const collaborating = readingPage === 'collaboration';
  const peerLink = (id: string) => link('collaboration-' + id);
  const destination =
    collaborating && collaborationId
      ? peerLink(collaborationId)
      : gapId
        ? gapLink(gapId)
        : showGaps
          ? link('gaps')
          : readingPage
            ? link(readingPage)
            : origin;
  const signIn = loginHref(`/community.html?lang=${language}${destination}`);
  const noteKey = signed && proofOwner && paper ? `theoremos.note:${proofOwner}:${origin}` : '';
  const [draft] = useState(() => readNote(noteKey));
  const initialTitle = paper && `${lemma} · ${paper.label[language]}`;
  const findPaper = useMemo(() => paperIndex(problem.mapGoal?.branches ?? []), [problem]);
  const [proof, setProof] = useState<PublicProof>();
  const activity = useMemo(() => proof && proofActivity(proof.steps, findPaper), [proof, findPaper]);
  const allBranches = useMemo(() => collectBranches(proof?.steps ?? []), [proof]);
  const roots = useMemo(() => {
    const ids = new Map<string, string>();
    for (const { entries } of allBranches) for (const step of entries) ids.set(step.id, entries[0]!.id);
    return ids;
  }, [allBranches]);
  const graph = useMemo(() => proofDependencies(proof?.steps ?? []), [proof]);
  const assessments = useMemo(() => reviewOverview(allBranches), [allBranches]);
  const [target, setTarget] = useState<Target | undefined>(
    signed && paper ? { kind: 'step', title: draft?.title ?? initialTitle } : undefined,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState('active');
  const [showIdeas, setShowIdeas] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [copied, setCopied] = useState('');
  const [revision, setRevision] = useState(0);
  const request = useRef(0);
  const writing = useRef(false);
  const room = useRef<HTMLElement>(null);
  const lastGap = useRef<string>();
  const [body, setBody] = useState(draft?.body ?? '');
  const [preview, setPreview] = useState(false);
  const [reference, setReference] = useState(draft?.reference ?? paper?.url ?? '');
  const [stored, setStored] = useState<boolean>();
  const [handle, setHandle] = useState('');

  useEffect(() => {
    if (!onPaperActivity) return;
    onPaperActivity({
      problemId: problem.id,
      bulletinSteps: proof?.steps,
      threads: activity?.threads,
      unanswered: activity?.pending.length,
      disputed: assessments.counts.disputed,
      discussion: activity && discussionFocus(graph, activity.pending),
      obstacles: activity && routeObstacles(allBranches, graph, activity.gaps),
      unavailable: !activity && !!error,
    });
  }, [activity, allBranches, assessments, graph, !!error, problem.id, onPaperActivity, proof?.steps]);

  useEffect(() => {
    if (!paper || !proof) return;
    const frame = requestAnimationFrame(() => {
      const input = room.current?.querySelector<HTMLTextAreaElement>('#proof-body');
      (input?.closest('form') ?? room.current)?.scrollIntoView({ block: 'nearest' });
      input?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [paper, !!proof]);

  useEffect(() => {
    if (!noteKey || !target || target.parentId) return;
    const changed = body !== '' || target.title !== initialTitle || reference !== paper?.url;
    try {
      if (changed) sessionStorage.setItem(noteKey, JSON.stringify({ title: target.title, body, reference }));
      else sessionStorage.removeItem(noteKey);
      setStored(changed ? true : undefined);
    } catch {
      setStored(false);
    }
  }, [noteKey, target, initialTitle, body, reference, paper]);

  useEffect(() => {
    const load = async () => {
      const version = ++request.current;
      try {
        const result = await call<PublicProof>(endpoint);
        if (version === request.current) {
          setProof(result);
          setError('');
        }
      } catch (failure) {
        if (version === request.current) setError(localizeMessage((failure as Error).message));
      }
    };
    const updateProfile = () => {
      if (!writing.current) void load();
    };
    const refreshVisible = () => {
      if (!document.hidden && !writing.current && !room.current?.querySelector('form:not(.check-claim)')) void load();
    };
    window.addEventListener('community-profile-change', updateProfile);
    document.addEventListener('visibilitychange', refreshVisible);
    void load();
    const timer = setInterval(refreshVisible, 30000);
    return () => {
      ++request.current;
      window.removeEventListener('community-profile-change', updateProfile);
      document.removeEventListener('visibilitychange', refreshVisible);
      clearInterval(timer);
    };
  }, [endpoint, call, revision]);

  const steps = proof?.steps ?? [];
  const numbers = new Map(steps.map((item, index) => [item.id, index + 1]));
  const gap = gapId ? activity?.gaps.get(gapId) : undefined;
  const impact = useMemo(() => (gap ? gapImpact(gap, allBranches, graph) : []), [gap, allBranches, graph]);
  const scoped = useMemo(() => {
    if (gapId || !proof) return [];
    return lemma ? proof.steps.filter(step => step.taskId === lemma) : proof.steps;
  }, [gapId, proof, lemma]);
  const active = scoped.filter(step => step.body);
  const people = new Set(active.map(step => step.author.id)).size;
  const branches = useMemo(() => (lemma ? collectBranches(scoped) : allBranches), [lemma, scoped, allBranches]);
  const visible = useMemo(
    () =>
      branches
        .filter(branch => order !== 'gaps' || branch.gaps)
        .sort((left, right) => (order === 'helpful' ? right.helpful - left.helpful : 0) || right.latest - left.latest),
    [branches, order],
  );
  const selected = steps.find(item => item.id === stepId);
  const parent = steps.find(item => item.id === target?.parentId);
  const focus = (id: string) => {
    const node = document.getElementById(`proof-${id}`);
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: node.matches('.proof-branch > :first-child') ? 'start' : 'center' });
  };
  useEffect(() => {
    if (!stepId || !proof) return;
    setOrder(previous => (previous === 'gaps' ? 'active' : previous));
    const frame = requestAnimationFrame(() => focus(stepId));
    return () => cancelAnimationFrame(frame);
  }, [stepId, !!proof]);

  useEffect(() => {
    lastGap.current = gapId;
    setCopied('');
    if ((!gapId && !reviewMap) || (reviewMap?.manuscript && reviewMap.sectionId)) return;
    document.getElementById(gapId ? 'gap-heading' : 'review-heading')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [
    gapId,
    !!reviewMap,
    reviewMap?.tree,
    !!reviewMap?.atlas,
    reviewMap?.atlas === 'bottlenecks',
    !!reviewMap?.timeline,
    reviewMap?.consensus && (reviewMap.id ?? true),
    reviewMap?.bulletin && (reviewMap.id ?? true),
    reviewMap?.bulletin?.period,
    reviewMap?.bulletin?.archive,
    reviewMap?.bulletin?.from,
    reviewMap?.notes && (reviewMap.sectionId ?? true),
    reviewMap?.report?.editing,
    reviewMap?.report?.target?.editionId,
    reviewMap?.manuscript && (reviewMap.id ?? true),
  ]);

  const start = (next: Target) => {
    setTarget(next);
    setConfirm('');
    setError('');
    requestAnimationFrame(() => {
      const form = room.current?.querySelector('form.proof-editor');
      form?.scrollIntoView({ block: 'nearest' });
      form?.querySelector<HTMLElement>(next.parentId || next.title ? 'textarea' : '[name=title]')?.focus();
    });
  };
  const close = () => {
    if (noteKey) {
      try {
        sessionStorage.removeItem(noteKey);
      } catch {
        setStored(false);
      }
    }
    setBody('');
    setReference('');
    setPreview(false);
    setTarget(undefined);
    setError('');
  };
  const write = async (data: Record<string, unknown>, publishing = false) => {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setError('');
    const version = ++request.current;
    try {
      if (publishing && !proof?.handle) {
        await call('/api/community/profile', { handle: handle.trim() });
        window.dispatchEvent(new Event('community-profile-change'));
        refresh();
      }
      const saved = await call<PublicProof>(endpoint, data);
      if (request.current !== version) return;
      if (reviewMap && !reviewMap.id && (data.action === 'review' || data.action === 'withdrawReview')) {
        location.hash = reviewLink(base, reviewMap.filter, String(data.id));
      }
      setProof(saved);
      if (typeof data.action === 'string' && data.action.includes('Report')) {
        const published =
          data.action === 'publishReport'
            ? saved.reports?.at(-1)
            : saved.reports?.find(item => item.id === data.reportId);
        const edition = published?.editions.at(-1);
        if (
          published &&
          edition &&
          (data.action === 'publishReport' || data.action === 'proposeReport' || data.decision === 'accepted')
        ) {
          location.hash = editionLink(base, { reportId: published.id, editionId: edition.id });
        }
        return true;
      }
      if (
        data.action === 'resolveGap' ||
        data.action === 'reopenGap' ||
        data.action === 'respondAnnotation' ||
        data.action === 'withdrawAnnotationResponse' ||
        data.action === 'recheckAnnotation' ||
        data.action === 'withdrawAnnotationCheck'
      )
        return true;
      if (data.action === 'annotate' || data.action === 'withdrawAnnotation') {
        const step = saved.steps.find(item => item.id === data.id);
        const root = step && roots.get(step.id);
        if (root && step && (data.action === 'annotate' || reviewMap?.annotationId === data.annotationId)) {
          const noteId = data.action === 'annotate' ? step.annotations?.at(-1)?.id : undefined;
          location.hash = manuscriptLink(base, root, step.id, noteId);
        }
        return true;
      }
      if (data.action === 'followRoutes' || data.action === 'unfollowRoute' || data.action === 'markRead') {
        return !!saved.reading;
      }
      setConfirm('');
      if (data.action === 'createSubproblem' || data.action === 'createReviewBranch') {
        const published = saved.steps.find(
          step =>
            step.body &&
            step.parentId === data.id &&
            (data.action === 'createSubproblem'
              ? step.subproblem?.replyId === data.replyId
              : step.reviewBranch &&
                step.reviewBranch.checkId === data.checkId &&
                step.reviewBranch.condition === data.condition &&
                step.reviewBranch.direction === data.direction),
        );
        if (!published) return false;
        location.hash = gapLink(published.id);
        return true;
      }
      if (
        data.action === 'checkPremises' ||
        data.action === 'withdrawPremiseCheck' ||
        data.action === 'replyPremiseCheck' ||
        data.action === 'withdrawPremiseReply' ||
        data.action === 'withdraw'
      )
        return true;
      if (publishing) {
        close();
        if (data.action === 'reviewExchange') {
          if (reviewMap) location.hash = reviewLink(base, reviewMap.filter, String(data.id), String(data.authorId));
          requestAnimationFrame(() => {
            const entry = document.getElementById(`review-${data.id}-${data.authorId}`);
            entry?.closest('details')?.setAttribute('open', '');
            entry?.querySelector<HTMLElement>('.review-turn:last-of-type')?.focus();
          });
          return;
        }
        if (collaborating && data.action === 'reply' && data.checkId) {
          location.hash = peerLink(String(data.parentId));
          return;
        }
        if (data.action === 'requestCheck' || data.action === 'claimCheck') {
          if (collaborating) location.hash = peerLink(String(data.id));
          else if (data.id !== gapId) location.hash = atlasLink(base, 'bottlenecks', String(data.id));
          return;
        }
        if (data.action === 'review' || data.action === 'recheckRevision') {
          if (data.action === 'recheckRevision' && reviewMap) {
            location.hash = reviewLink(base, reviewMap.filter, String(data.id), String(data.authorId));
          }
          requestAnimationFrame(() => {
            const panel = document.getElementById(`reviews-${data.id}`);
            const details = panel?.querySelector('details');
            if (details) details.open = true;
            panel?.querySelector<HTMLElement>('[data-mine="true"]')?.focus();
          });
          return;
        }
        setOrder('active');
        const published = saved.steps.at(-1)!;
        if (data.action === 'revise') {
          const root = roots.get(String(data.id));
          location.hash =
            root && (published.adopts || reviewMap?.manuscript)
              ? manuscriptLink(base, root, published.id)
              : reviewLink(base, 'all', published.id);
        } else if (gapId && published.parentId === gapId) {
          requestAnimationFrame(() => focus(published.id));
        } else location.hash = link(published.id);
      }
    } catch (failure) {
      setError(localizeMessage((failure as Error).message));
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const tracking = useProofTracking(trackingKey(problem.id, signed, proofOwner), proof, allBranches, reviewMap, {
    busy,
    save: async action => !!(await write(action)),
  });
  const copy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(new URL(link(id), location.href).href);
      setCopied(id);
    } catch {
      if (id === `gap-${gapId}`) {
        setCopied('manual');
        return;
      }
      location.hash = link(id);
      setError(tx('请复制地址栏中的步骤链接。', 'Copy the step link from the address bar.'));
    }
  };

  const reviewing = target?.kind === 'review';
  const exchange = target?.exchange;
  const exchangeAction =
    exchange?.outcome === 'response'
      ? tx('发布回应', 'Publish response')
      : exchange?.outcome === 'resolved'
        ? tx('确认释疑', 'Resolve objection')
        : tx('保留异议', 'Maintain objection');
  const revising = target?.kind === 'revise';
  const choices = useMemo(() => (revising && parent ? branchSources(parent, steps) : []), [revising, parent, steps]);
  const citations = target?.branchCitations ?? [];
  const staleCitation =
    citations.length > branchCitationLimit || citations.some(id => !choices.some(item => item.reply.id === id));
  const objections = revising ? (parent?.reviews?.filter(openObjection) ?? []) : [];
  const selectedRefs = target?.objections ?? [];
  const selectedNotes = target?.annotationIds ?? [];
  const requesting = target?.kind === 'requestCheck';
  const checking = requesting || !!target?.checkId;
  const originalCheck = revising && parent?.parentId && parent.checkId ? graph.byId.get(parent.parentId) : undefined;
  const opinionStep = target?.checkId
    ? parent
    : originalCheck?.check && originalCheck.check.id === parent?.checkId
      ? originalCheck
      : undefined;
  const opinions = opinionStep ? target?.opinions : undefined;
  const incompleteOpinions = opinions?.some(item => !item.verdict || !item.reason.trim());
  const opinionsChanged =
    !!opinions &&
    opinions.some(
      (item, index) =>
        item.verdict !== parent?.checkOpinions?.[index]?.verdict ||
        item.reason.trim() !== parent?.checkOpinions?.[index]?.reason,
    );
  const checkExpired = !!target?.checkId && (parent?.check?.id !== target.checkId || !parent.check.claimed);
  const requestExpired = requesting && !!(parent?.check || parent?.gapResolution);
  const draftHref =
    checking && parent?.kind === 'gap'
      ? gapLink(parent.id)
      : checking
        ? atlasLink(base, 'bottlenecks', target?.parentId)
        : target?.parentId
          ? link(target.parentId)
          : base;
  const allowsPremises = target && !reviewing && !requesting && target.kind !== 'gap' && target.kind !== 'reference';
  const premises = allowsPremises ? (target.dependsOn ?? []) : [];
  const lemmaUse = allowsPremises ? target.lemmaUse : undefined;
  const incompleteLemma = lemmaUse?.conditions.some(item => !item.assumption.trim() || !item.basis.trim());
  const samePremises =
    sameLemmaUse(lemmaUse, parent?.lemmaUse) &&
    premises.length === (parent?.dependsOn?.length ?? 0) &&
    premises.every(id => parent?.dependsOn?.includes(id));
  const stalePremise = premises.some(id => {
    const item = graph.byId.get(id);
    return !item?.body || item.supersededBy;
  });
  const identity = !proof?.handle && (
    <label>
      {tx('公开署名', 'Public handle')}
      <input
        required
        minLength={2}
        maxLength={24}
        value={handle}
        onInput={event => setHandle(event.currentTarget.value)}
      />
    </label>
  );
  const editor = target && (
    <form
      class="research-form proof-editor"
      onSubmit={event => {
        event.preventDefault();
        if (checkExpired || requestExpired || incompleteOpinions || staleCitation) return;
        if (exchange) {
          const { revision, ...turn } = exchange;
          const action = revision ? 'recheckRevision' : 'reviewExchange';
          void write({ action, id: target.parentId, ...turn, body, reference }, true);
          return;
        }
        if (requesting) {
          void write({ action: 'requestCheck', id: target.parentId, body }, true);
          return;
        }
        const form = new FormData(event.currentTarget);
        const action = reviewing
          ? { action: 'review', id: target.parentId, verdict: target.verdict }
          : revising
            ? {
                action: 'revise',
                id: target.parentId,
                summary: target.summary,
                objections: target.objections,
                annotationIds: target.annotationIds,
                branchCitations: citations.length ? citations : undefined,
              }
            : target.parentId
              ? { action: 'reply', parentId: target.parentId, kind: form.get('kind'), checkId: target.checkId }
              : { action: 'approach', title: form.get('title'), taskId: lemma };
        void write(
          {
            ...action,
            body,
            reference,
            ...(opinions && { checkOpinions: opinions }),
            ...(allowsPremises ? { dependsOn: premises, lemmaUse: lemmaUse ?? null } : {}),
          },
          true,
        );
      }}
    >
      <fieldset disabled={busy}>
        <div class="proof-bar">
          <strong>
            {checking && parent
              ? `${requesting ? tx('邀请独立复核', 'Request a check') : target.kind === 'counterexample' ? tx('针对这步推理的候选反例', 'Proposed counterexample to this inference') : tx('独立论证', 'Independent argument')} · #${numbers.get(parent.id)}`
              : (reviewing || revising) && parent
                ? `${revising ? tx('修订', 'Revise') : tx('评议', 'Review')} #${numbers.get(parent.id)} · ${parent.author.name}`
                : parent
                  ? tx(
                      `接在 #${numbers.get(parent.id)} · ${parent.author.name} 之后`,
                      `Reply to #${numbers.get(parent.id)} · ${parent.author.name}`,
                    )
                  : lemma
                    ? tx(`讨论引理 ${lemma}`, `Discuss ${lemma}`)
                    : tx('发起一条证明路线', 'Start a proof approach')}
          </strong>
          <button
            type="button"
            onClick={() => {
              close();
              if (paper && lemma) location.hash = lemmaLink(lemma);
            }}
          >
            {tx('取消', 'Cancel')}
          </button>
        </div>
        {target.prompt && (
          <details class="writing-prompt" open>
            <summary>{tx('研究切入点', 'Starting point')}</summary>
            <div class="research-prose">
              <Rich text={target.prompt[language]} />
            </div>
          </details>
        )}
        {exchange ? (
          <small>
            {exchange.outcome === 'response'
              ? tx('回应这条质疑，原评议人将复核你的解释。', 'The original reviewer will assess your response.')
              : exchange.outcome === 'resolved'
                ? tx('仅结束这条质疑，不代表推导成立。', 'This closes only your objection, without endorsing the step.')
                : tx(
                    '说明仍未解决的具体问题，作者可以继续回应。',
                    'Explain what is still missing so the author can respond.',
                  )}
          </small>
        ) : requesting ? (
          <small>
            {tx(
              '邀请其他研究者独立核查这一步，可多人同时认领。',
              'Several researchers can check this step independently.',
            )}
          </small>
        ) : reviewing ? (
          <div class="assessment-choices" role="group" aria-label={tx('评议结论', 'Assessment')}>
            {Object.entries(verdicts).map(([value, label]) => (
              <label key={value} data-verdict={value}>
                <input
                  type="radio"
                  name="verdict"
                  value={value}
                  checked={target.verdict === value}
                  onChange={() => setTarget({ ...target, verdict: value as ProofReview['verdict'] })}
                  required
                />
                {label}
              </label>
            ))}
          </div>
        ) : revising ? (
          <>
            <BranchPicker
              {...{ language, numbers }}
              options={choices}
              selected={citations}
              change={branchCitations => setTarget({ ...target, branchCitations })}
            />
            {!!parent?.annotations?.length && (
              <details class="revision-picker" open={!!selectedNotes.length}>
                <summary>
                  {tx('本次修订采纳的批注', 'Annotations adopted in this revision')} · {selectedNotes.length} /{' '}
                  {parent.annotations.length}
                </summary>
                <div class="premise-list">
                  {parent.annotations.map(note => (
                    <label key={note.id}>
                      <input
                        type="checkbox"
                        checked={selectedNotes.includes(note.id)}
                        onChange={event => {
                          const others = selectedNotes.filter(id => id !== note.id);
                          setTarget({
                            ...target,
                            annotationIds: event.currentTarget.checked ? [...others, note.id] : others,
                          });
                        }}
                      />
                      <span>
                        <bdi>{note.author.name}</bdi> · <Rich text={parent.body.slice(note.start, note.end)} inline />
                        <span class="research-prose">
                          <Rich text={note.body} />
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </details>
            )}
            {objections.length > 0 && (
              <section class="revision-picker">
                <strong>{tx('本次修订回应了哪些质疑？', 'Which objections does this revision address?')}</strong>
                <small>
                  {tx(
                    '可多选。勾选后，由原评议人复核新版。',
                    'Optional. Select objections for their original reviewers to reassess.',
                  )}
                </small>
                <div class="premise-list">
                  {objections.map(review => {
                    const authorId = review.author.id;
                    const after = reviewCursor(review);
                    const last = review.exchange?.at(-1);
                    return (
                      <label key={authorId}>
                        <input
                          type="checkbox"
                          checked={selectedRefs.some(ref => ref.authorId === authorId && ref.after === after)}
                          onChange={event => {
                            const others = selectedRefs.filter(ref => ref.authorId !== authorId);
                            setTarget({
                              ...target,
                              objections: event.currentTarget.checked ? [...others, { authorId, after }] : others,
                            });
                          }}
                        />
                        <span>
                          <bdi>{review.author.name}</bdi> · {reviewLabel(review, language)}
                          <span class="research-prose">
                            <Rich text={last?.outcome === 'upheld' ? last.body : review.body} />
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            )}
            <label>
              {tx('修订说明', 'Revision note')}
              <input
                required
                maxLength={400}
                value={target.summary ?? ''}
                onInput={event => setTarget({ ...target, summary: event.currentTarget.value })}
                placeholder={tx('回应了哪条质疑？修改了哪些假设？', 'Which objection or assumption changed?')}
              />
            </label>
            <small>
              {tx(
                '原文与评议将保留。新版单独接受评议。',
                'The original and its reviews stay available. This version starts a new review.',
              )}
            </small>
          </>
        ) : target.parentId ? (
          <select
            name="kind"
            aria-label={tx('贡献类型', 'Contribution type')}
            onChange={event => setTarget({ ...target, kind: event.currentTarget.value as ReplyKind })}
          >
            {Object.entries(kinds)
              .filter(([kind]) => !target.checkId || (kind !== 'gap' && kind !== 'reference'))
              .map(([kind, name]) => (
                <option key={kind} value={kind} selected={target.kind === kind}>
                  {name}
                </option>
              ))}
          </select>
        ) : (
          <label class="writing-title">
            <span class="sr-only">{tx('路线标题', 'Approach title')}</span>
            <input
              name="title"
              placeholder={tx('路线标题', 'Approach title')}
              required
              maxLength={160}
              value={target.title ?? ''}
              onInput={event => setTarget({ ...target, title: event.currentTarget.value })}
            />
          </label>
        )}
        <ProofWriting
          language={language}
          label={
            requesting
              ? tx('需要复核的问题', 'Question to check')
              : reviewing
                ? exchange
                  ? tx('回应或复核理由', 'Response or review rationale')
                  : tx('评议理由', 'Reasoning')
                : revising
                  ? tx('新版推导', 'Revised argument')
                  : tx('推导或问题', 'Argument or question')
          }
          value={body}
          onChange={setBody}
          preview={preview}
          onPreview={setPreview}
          limit={requesting ? 800 : reviewing ? 2000 : 8000}
          placeholder={
            requesting
              ? tx('请指出具体的等式、假设或参数范围。', 'Specify an identity, assumption or parameter range.')
              : reviewing
                ? tx(
                    '指出核查的等式、缺失的假设或具体反例。',
                    'Identify the inference checked, missing hypothesis or counterexample.',
                  )
                : tx(
                    '写出用到的假设、这一步的推导和待证明之处。',
                    'State assumptions, your reasoning and what remains open.',
                  )
          }
        />
        {opinionStep && (
          <OpinionFields
            language={language}
            step={opinionStep}
            value={opinions}
            onChange={value => setTarget({ ...target, opinions: value })}
          />
        )}
        {allowsPremises && (
          <ProofPremises
            language={language}
            graph={graph}
            numbers={numbers}
            previous={revising ? parent : undefined}
            selected={premises}
            onChange={dependsOn => setTarget({ ...target, dependsOn })}
          />
        )}
        {allowsPremises && (
          <LemmaPicker
            key={target.parentId ?? 'new'}
            language={language}
            call={call}
            problemId={problem.id}
            value={lemmaUse}
            change={value => setTarget({ ...target, lemmaUse: value })}
          />
        )}
        {!requesting && (
          <details
            class="writing-source"
            key={target.parentId ?? 'approach'}
            open={!!paper || !!draft?.reference || target.kind === 'reference' || (revising && !!parent?.reference)}
          >
            <summary>
              <Icon name="book-open" />
              {reference ? tx('已附引文', 'Citation attached') : tx('添加引文', 'Add citation')}
              {reference && <span>{findPaper(reference)?.label[language] ?? reference}</span>}
              <Icon name="chevron-down" />
            </summary>
            <div>
              <input
                aria-label={tx('出处或引文（可选）', 'Source or citation (optional)')}
                placeholder={tx(
                  '粘贴文献链接，或填写作者、书名与页码',
                  'Paste a link or enter author, title and pages',
                )}
                maxLength={1000}
                value={reference}
                onInput={event => setReference(event.currentTarget.value)}
              />
              {!!problem.timeline?.length && (
                <select
                  aria-label={tx('从文献进展引用', 'Cite from timeline')}
                  value=""
                  onChange={event => setReference(event.currentTarget.value)}
                >
                  <option value="" disabled>
                    {tx('从文献进展引用…', 'Cite from timeline…')}
                  </option>
                  {problem.timeline.map(item => (
                    <option key={item.arxiv} value={paperLink(item)}>
                      {item.authors} · {item.arxiv}
                      {item === citation ? ' ✓' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </details>
        )}
        {requestExpired && (
          <p role="alert">
            {tx(
              '已有复核邀请或已确认回应，请取消本次邀请草稿。',
              'A check or confirmation already exists. Cancel this request draft.',
            )}
          </p>
        )}
        {checkExpired && (
          <p role="alert">
            {tx('本轮邀请已结束或认领已失效。', 'This request or claim is no longer active.')}{' '}
            <button
              type="button"
              class="community-link"
              onClick={() => {
                if (collaborating && target.parentId) location.hash = link(target.parentId);
                start({ ...target, checkId: undefined, opinions: undefined });
              }}
            >
              {tx('保留文字，转为普通回应', 'Keep text as a regular reply')}
            </button>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {stored !== undefined && (
          <small role="status">
            {stored
              ? tx('草稿已保存到当前标签页。', 'Draft saved in this tab.')
              : tx('无法保存草稿，离开前请复制正文。', 'Draft storage unavailable. Copy your text before leaving.')}
          </small>
        )}
        <div class="proof-bar writing-publish">
          {identity || (
            <strong>
              <Icon name="user-round" /> <bdi>{proof?.handle}</bdi>
            </strong>
          )}
          <small>{tx('发布后所有人可见', 'Visible to everyone after publishing')}</small>
          <button
            class="button primary"
            disabled={
              !body.trim() ||
              checkExpired ||
              requestExpired ||
              stalePremise ||
              staleCitation ||
              incompleteLemma ||
              incompleteOpinions ||
              (!!parent && !parent.body) ||
              (reviewing && !exchange && !target.verdict) ||
              (revising &&
                (!target.summary?.trim() || (body.trim() === parent?.body && samePremises && !opinionsChanged)))
            }
          >
            <Icon name="send" />
            {requesting
              ? tx('发布复核邀请', 'Post request')
              : target.checkId
                ? target.kind === 'counterexample'
                  ? tx('提交候选反例', 'Submit counterexample')
                  : tx('提交独立论证', 'Submit argument')
                : reviewing
                  ? exchange
                    ? exchangeAction
                    : tx('发布评议', 'Publish review')
                  : revising
                    ? tx('发布新版', 'Publish revision')
                    : tx('公开发布', 'Publish')}
          </button>
        </div>
      </fieldset>
    </form>
  );

  const source = (step: Pick<ProofStep, 'reference'>) => {
    if (!step.reference) return null;
    const cited = findPaper(step.reference);
    return (
      <p class="research-reference">
        {tx('出处：', 'Source: ')}
        {cited ? (
          <>
            <a target="_blank" rel="noopener noreferrer" href={cited.url}>
              {cited.title}
            </a>{' '}
            <a class="paper-return" href={`${base}@paper-${cited.id}`}>
              <Icon name="book-open" /> {tx('在地图中查看', 'View on map')}
            </a>
          </>
        ) : /^https:\/\/(?:arxiv\.org\/(?:abs|pdf)\/|doi\.org\/)\S+$/u.test(step.reference) ? (
          <a target="_blank" rel="noopener noreferrer" href={step.reference}>
            {step.reference}
          </a>
        ) : (
          step.reference
        )}
      </p>
    );
  };

  const renderReviews = (step: ProofStep) => {
    const reviews = step.reviews ?? [];
    const resolved = reviews.filter(review => review.verdict !== 'sound' && !openObjection(review)).length;
    const own = reviews.find(review => review.mine);
    const pending =
      step.respondsTo && step.canReview && !own
        ? revisionObjections(step, graph.byId.get(step.respondsTo.stepId)).find(review => review.mine)
        : undefined;
    const editing = reviewing && target.parentId === step.id;
    if (!step.body || (!reviews.length && !step.canReview && !editing)) return null;
    const heading = tx(`同行评议 · #${numbers.get(step.id)}`, `Peer review · #${numbers.get(step.id)}`);
    return (
      <section class="step-reviews" id={`reviews-${step.id}`} aria-label={heading}>
        {pending &&
          signed &&
          !target &&
          (reviewMap ? (
            <section class="revision-decision">
              <strong>{tx('这次修订解决了你的质疑吗？', 'Does this revision address your objection?')}</strong>
              <div class="proof-actions">
                {(['resolved', 'upheld'] as const).map(outcome => (
                  <button
                    key={outcome}
                    disabled={busy}
                    onClick={() =>
                      start({
                        kind: 'review',
                        parentId: step.id,
                        exchange: {
                          authorId: pending.author.id,
                          after: reviewCursor(pending),
                          revision: true,
                          outcome,
                        },
                      })
                    }
                  >
                    {outcome === 'resolved'
                      ? tx('确认释疑', 'Resolve objection')
                      : tx('保留异议', 'Maintain objection')}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <a href={reviewLink(base, 'all', step.id, pending.author.id)}>
              {tx('对照两版并复核', 'Compare and reassess')} →
            </a>
          ))}
        {editing && exchange?.revision && editor}
        {reviews.length > 0 && (
          <details open={!!reviewMap || (editing && !!exchange)}>
            <summary>
              <strong>{heading}</strong>
              {Object.entries(verdicts).map(([value, label]) => {
                const count = reviews.filter(
                  review => review.verdict === value && (value === 'sound' || openObjection(review)),
                ).length;
                return count ? (
                  <span key={value} data-verdict={value}>
                    {label} {count}
                  </span>
                ) : null;
              })}
              {resolved > 0 && (
                <span>
                  {tx('已释疑', 'Resolved')} {resolved}
                </span>
              )}
            </summary>
            <p>
              {tx(
                '仅评议这一步。署名意见不等于形式化证明。',
                'These signed opinions concern this step only. They are not formal verification.',
              )}
            </p>
            {reviews.map(review => {
              const key = `${step.id}:${review.author.id}`;
              const last = review.exchange?.at(-1);
              const waiting = last?.outcome === 'response';
              const active = signed && !target && !step.supersededBy && openObjection(review);
              const begin = (outcome: ProofExchange['outcome']) => {
                start({
                  kind: 'review',
                  parentId: step.id,
                  exchange: { authorId: review.author.id, after: reviewCursor(review), outcome },
                });
              };
              return (
                <article key={key} id={`review-${step.id}-${review.author.id}`} tabIndex={-1} data-mine={review.mine}>
                  <div class="proof-byline">
                    <strong data-verdict={review.verdict}>{reviewLabel(review, language)}</strong>
                    <a class="proof-author" href={researcherLink(review.author.id)}>
                      <bdi>{review.author.name}</bdi>
                    </a>
                    <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString(language)}</time>
                  </div>
                  <div class="research-prose">
                    <Rich text={review.body} />
                  </div>
                  {source(review)}
                  {review.exchange?.map(entry => (
                    <section class="review-turn" key={entry.id} tabIndex={-1} data-outcome={entry.outcome}>
                      <div class="proof-byline">
                        <strong>{exchangeLabel(entry.outcome, language)}</strong>
                        <a class="proof-author" href={researcherLink(entry.author.id)}>
                          <bdi>{entry.author.name}</bdi>
                        </a>
                        <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleDateString(language)}</time>
                      </div>
                      <div class="research-prose">
                        <Rich text={entry.body} />
                      </div>
                      {source(entry)}
                    </section>
                  ))}
                  {waiting && !step.supersededBy && (
                    <p class="review-wait">{tx('待原评议人复核', 'Awaiting the original reviewer')}</p>
                  )}
                  {active && !waiting && step.mine && (
                    <button disabled={busy} onClick={() => begin('response')}>
                      {last ? tx('继续回应', 'Respond again') : tx('回应质疑', 'Respond to objection')}
                    </button>
                  )}
                  {active && waiting && review.mine && (
                    <div class="proof-actions">
                      <button disabled={busy} onClick={() => begin('resolved')}>
                        {tx('确认释疑', 'Resolve objection')}
                      </button>
                      <button disabled={busy} onClick={() => begin('upheld')}>
                        {tx('保留异议', 'Maintain objection')}
                      </button>
                    </div>
                  )}
                  {editing && !exchange?.revision && exchange?.authorId === review.author.id && editor}
                  {review.canWithdraw &&
                    !target &&
                    (confirm === key ? (
                      <div class="proof-actions">
                        {last && (
                          <span>
                            {tx('这会一并移除该评议下的讨论。', 'This also removes the discussion below this review.')}
                          </span>
                        )}
                        <button
                          disabled={busy}
                          onClick={() =>
                            void write({ action: 'withdrawReview', id: step.id, authorId: review.author.id })
                          }
                        >
                          {tx('确认撤回评议', 'Confirm removal')}
                        </button>
                        <button disabled={busy} onClick={() => setConfirm('')}>
                          {tx('取消', 'Cancel')}
                        </button>
                      </div>
                    ) : (
                      <button disabled={busy} onClick={() => setConfirm(key)}>
                        {tx('撤回评议', 'Withdraw review')}
                      </button>
                    ))}
                </article>
              );
            })}
          </details>
        )}
        {signed && step.canReview && !target && !pending && !own?.rechecked && !own?.exchange?.length && (
          <button
            class="review-start"
            disabled={busy}
            onClick={() => {
              setBody(own?.body ?? '');
              setReference(own?.reference ?? '');
              start({ kind: 'review', parentId: step.id, verdict: own?.verdict });
            }}
          >
            <Icon name="square-pen" />
            {own
              ? tx('修改评议', 'Edit review')
              : tx(`评议 #${numbers.get(step.id)}`, `Review #${numbers.get(step.id)}`)}
          </button>
        )}
        {editing && !exchange && editor}
      </section>
    );
  };

  const revise = (step: ProofStep, annotationId?: string, citation?: string) => {
    const retained = branchSources(step, steps)
      .filter(({ reply }) => step.branchCitations?.includes(reply.id))
      .map(({ reply }) => reply.id);
    setBody(step.body);
    setReference(step.reference ?? '');
    start({
      kind: 'revise',
      parentId: step.id,
      dependsOn: step.dependsOn,
      lemmaUse: step.lemmaUse,
      opinions: step.checkOpinions,
      annotationIds: annotationId ? [annotationId] : undefined,
      branchCitations: citation && !retained.includes(citation) ? [...retained, citation] : retained,
    });
  };
  const reviseButton = (step: ProofStep) =>
    signed && step.mine && !step.joint && !target && !step.supersededBy && reviewStatus(step) ? (
      <button class="community-link" disabled={busy} onClick={() => revise(step)}>
        <Icon name="square-pen" /> {tx('修订推导', 'Revise argument')}
      </button>
    ) : null;

  const branchParent = gap?.step.reviewBranch && gap.step.parentId ? graph.byId.get(gap.step.parentId) : undefined;
  const destinationStep = branchParent?.supersededBy ? graph.byId.get(branchParent.supersededBy) : branchParent;
  const citable = useMemo(
    () =>
      destinationStep?.mine && destinationStep.body && !destinationStep.joint && reviewStatus(destinationStep)
        ? new Set(branchSources(destinationStep, steps).map(item => item.reply.id))
        : undefined,
    [destinationStep, steps],
  );
  const renderStep = (step: ProofStep) => {
    const number = numbers.get(step.id);
    const reply = !gapId && step.parentId;
    const ancestor = reply && steps[numbers.get(reply)! - 1];
    return (
      <article
        class={`proof-step${reply ? ' is-reply' : ''}`}
        key={step.id}
        id={`proof-${step.id}`}
        tabIndex={-1}
        data-kind={step.kind}
        aria-current={stepId === step.id ? 'true' : undefined}
      >
        <div class="proof-byline">
          <a class="proof-number" href={link(step.id)} onClick={() => focus(step.id)}>
            #{number}
          </a>
          {step.body && (
            <>
              <a class="proof-author" href={researcherLink(step.author.id)}>
                <span class="author-initial" aria-hidden="true">
                  {Array.from(step.author.name.trim())[0]?.toUpperCase()}
                </span>
                <bdi>{step.author.name}</bdi>
              </a>
              {step.joint && (
                <>
                  <span aria-hidden="true">×</span>
                  <a class="proof-author" href={researcherLink(step.joint.coauthor.id)}>
                    <bdi>{step.joint.coauthor.name}</bdi>
                  </a>
                  <strong>{tx('联合署名', 'Joint work')}</strong>
                </>
              )}
              {step.checkId && <strong>{tx('独立复核', 'Independent check')}</strong>}
              <strong>
                {step.originalId
                  ? tx('作者修订', 'Revision')
                  : step.kind === 'approach'
                    ? tx('证明路线', 'Approach')
                    : step.kind === 'gap'
                      ? step.subproblem || step.reviewBranch
                        ? tx('研究子问题', 'Research question')
                        : tx('论证缺口', 'Gap')
                      : kinds[step.kind]}
              </strong>
            </>
          )}
          {ancestor && (
            <a href={link(ancestor.id)} onClick={() => focus(ancestor.id)}>
              {tx('接续', 'After')} #{numbers.get(ancestor.id)} <bdi>{ancestor.author.name}</bdi>
            </a>
          )}
          {!gapId && step.taskId && <a href={lemmaLink(step.taskId)}>{step.taskId}</a>}
          {!gapId && !lemma && !target && roots.get(step.id) === step.id && (
            <a class="approach-history" href={timelineLink(base, undefined, step.id)}>
              <Icon name="clock-3" /> {tx('路线进展', 'Approach history')}
            </a>
          )}
          <time dateTime={step.createdAt}>
            {new Date(step.createdAt).toLocaleString(language, { dateStyle: 'short', timeStyle: 'short' })}
          </time>
        </div>
        {!step.body ? (
          <p class="lesson-meta">{tx('这一步已撤回。', 'This step was withdrawn.')}</p>
        ) : (
          <>
            {step.title && (
              <h4>
                {step.subproblem || step.reviewBranch ? (
                  <a href={gapLink(step.id)}>
                    <Rich inline text={step.title} />
                  </a>
                ) : (
                  <Rich inline text={step.title} />
                )}
              </h4>
            )}
            {step.changeSummary && <p class="revision-note">{step.changeSummary}</p>}
            <BranchCredits {...{ language, base, numbers, step }} byId={graph.byId} />
            {step.joint && (
              <details class="joint-attribution">
                <summary>{tx('作者贡献', 'Author contributions')}</summary>
                <p>
                  <bdi>{step.author.name}</bdi> · {step.joint.contributions[0]}
                </p>
                <p>
                  <bdi>{step.joint.coauthor.name}</bdi> · {step.joint.contributions[1]}
                </p>
              </details>
            )}
            <div class="research-prose">
              <Rich text={step.body} />
            </div>
            {source(step)}
            <ReviewBranches
              {...{ language, base, numbers }}
              branches={activity?.reviewBranches.get(step.id)}
              parent={step}
              compact
            />
            <OpinionRecord
              step={step}
              parent={step.parentId ? graph.byId.get(step.parentId) : undefined}
              language={language}
            />
            <LemmaCitation
              problemId={problem.id}
              step={step}
              language={language}
              collaboration={step.supersededBy ? undefined : base + '@collaboration-' + step.id}
            />
            <div class="proof-actions">
              {!!step.annotations?.length && (
                <a href={manuscriptLink(base, roots.get(step.id), step.id, step.annotations.at(-1)?.id)}>
                  {tx('同行批注', 'Annotations')} · {step.annotations.length}
                </a>
              )}
              {!gapId &&
              !lemma &&
              onPaperActivity &&
              !step.supersededBy &&
              step.kind !== 'reference' &&
              (!step.gapResolution || step.check) &&
              !target ? (
                <a href={peerLink(step.id)}>
                  <Icon name="users" />
                  {step.check ? tx('查看协作复核', 'View check request') : tx('邀请复核', 'Request check')}
                </a>
              ) : (
                step.check && (
                  <a href={step.kind === 'gap' ? gapLink(step.id) : atlasLink(base, 'bottlenecks', step.id)}>
                    {tx('查看协作复核', 'View check request')}
                  </a>
                )
              )}
              {!!step.dependsOn?.length && (
                <a href={reviewLink(base, 'all', step.id)}>
                  {graph.affected.has(step.id)
                    ? tx('前提需复核', 'Recheck premises')
                    : tx('论证依赖图', 'Dependencies')}
                  {' · '}
                  {step.dependsOn.map(id => `#${numbers.get(id)}`).join(', ')}
                </a>
              )}
              {(step.originalId || step.supersededBy) && (
                <a href={reviewLink(base, 'all', step.supersededBy ?? step.id)}>
                  {step.supersededBy ? tx('查看最新版', 'View latest') : tx('版本记录', 'Version history')}
                </a>
              )}
              {reviseButton(step)}
              {signed && !target && destinationStep && citable?.has(step.id) && (
                <button
                  type="button"
                  class="merge-start"
                  disabled={busy}
                  onClick={() => revise(destinationStep, undefined, step.id)}
                >
                  <Icon name="git-branch" /> {tx('引用并修订', 'Cite and revise')} #{numbers.get(destinationStep.id)}
                </button>
              )}
              {step.kind === 'gap' && onPaperActivity && (
                <a href={gapLink(step.id)}>
                  {step.gapResolution
                    ? tx('提出者已确认回应', 'Reply confirmed by questioner')
                    : step.subproblem || step.reviewBranch
                      ? tx('参与讨论', 'Discuss this question')
                      : tx('查看缺口讨论', 'Discuss this gap')}{' '}
                  <Icon name="arrow-right" />
                </a>
              )}
              <button
                disabled={busy || !signed || step.mine}
                aria-pressed={step.endorsed}
                onClick={() => void write({ action: 'helpful', id: step.id, enabled: !step.endorsed })}
              >
                <Icon name="arrow-up" />
                {tx('有启发', 'Helpful')} {step.helpful}
              </button>
              {!gapId && signed && !target && (
                <>
                  <button disabled={busy} onClick={() => start({ parentId: step.id, kind: 'step' })}>
                    <Icon name="corner-down-left" />
                    {tx('接着推导', 'Continue')}
                  </button>
                  <button disabled={busy} onClick={() => start({ parentId: step.id, kind: 'gap' })}>
                    {kinds.gap}
                  </button>
                </>
              )}
              <button onClick={() => void copy(step.id)}>
                <Icon name={copied === step.id ? 'check' : 'copy'} />
                {copied === step.id ? tx('已复制', 'Copied') : tx('分享', 'Share')}
              </button>
              {step.canWithdraw &&
                !target &&
                (confirm === step.id ? (
                  <>
                    <button disabled={busy} onClick={() => void write({ action: 'withdraw', id: step.id })}>
                      {tx('确认撤回', 'Confirm withdrawal')}
                    </button>
                    <button disabled={busy} onClick={() => setConfirm('')}>
                      {tx('取消', 'Cancel')}
                    </button>
                  </>
                ) : (
                  <button disabled={busy} onClick={() => setConfirm(step.id)}>
                    {tx('撤回', 'Withdraw')}
                  </button>
                ))}
            </div>
          </>
        )}
        {gap && step.parentId === gap.step.id && (
          <GapDecision
            language={language}
            gap={gap.step}
            reply={step}
            number={number!}
            busy={busy || !!target}
            error={error}
            identity={identity}
            write={write}
          />
        )}
        {renderReviews(step)}
        {(!gapId || revising) && !reviewing && !checking && target?.parentId === step.id && editor}
      </article>
    );
  };

  const checkPanel = (step: ProofStep) => (
    <ProofCheckPanel
      key={step.check?.id ?? step.id}
      language={language}
      base={base}
      step={step}
      steps={steps}
      numbers={numbers}
      signed={signed}
      busy={busy}
      editing={!!target}
      editor={checking && target?.parentId === step.id && editor}
      gapThread={gapId === step.id}
      collaborating={collaborating}
      reviewBranchId={step.id === collaborationId ? reviewBranchId : undefined}
      identity={identity}
      write={write}
      refresh={() => setRevision(value => value + 1)}
      branches={activity?.reviewBranches.get(step.id)}
      start={(checkId, kind = 'step') => {
        if (!collaborating && gapId !== step.id) location.hash = atlasLink(base, 'bottlenecks', step.id);
        start({ kind: checkId ? kind : 'requestCheck', parentId: step.id, checkId });
      }}
      act={action => void write({ action, id: step.id, checkId: step.check?.id }, action === 'claimCheck')}
    />
  );
  const loadState = (
    <>
      {!proof && !error && <p role="status">{tx('正在读取共证记录…', 'Loading contributions…')}</p>}
      {error &&
        (!target ||
          reviewMap?.timeline ||
          reviewMap?.tree ||
          reviewMap?.manuscript ||
          reviewMap?.notes ||
          reviewMap?.consensus ||
          reviewMap?.bulletin) && (
          <p role="alert">
            {error}{' '}
            <button class="community-link" onClick={() => setRevision(value => value + 1)}>
              {tx('重试', 'Retry')}
            </button>
          </p>
        )}
    </>
  );
  if (collaborating) {
    return (
      <section class="proof-room peer-room" ref={room} aria-label={tx('同行协作', 'Collaborate')}>
        {loadState}
        {proof && (
          <ProofCollaboration
            {...{ language, problem, base, steps, numbers, signed, busy, call }}
            handle={proof.handle}
            selected={collaborationId}
            panel={checkPanel}
            signIn={signIn}
            draft={target && !checking ? (target.parentId ? draftHref : link('discussion')) : undefined}
            editing={checking ? target?.parentId : undefined}
            refresh={() => setRevision(value => value + 1)}
            begin={() => {
              location.hash = link('discussion');
              start({ kind: 'step' });
            }}
          />
        )}
      </section>
    );
  }
  if (reviewMap) {
    const draft = target && {
      href: draftHref,
      reviewId: reviewing || revising ? target.parentId : undefined,
    };
    return (
      <section class="proof-room review-map" ref={room} aria-labelledby="review-heading">
        {loadState}
        {proof && activity && reviewMap.tree && (
          <ProofQuestionTree
            {...{ problem, language, base, graph, numbers, source, tracking }}
            branches={allBranches}
            activity={activity}
            filter={reviewMap.tree}
            selected={reviewMap.id}
            draft={draft?.href}
          />
        )}
        {proof && activity && reviewMap.atlas === 'bottlenecks' && (
          <ProofBottlenecks
            language={language}
            base={base}
            id={reviewMap.id}
            branches={allBranches}
            graph={graph}
            gaps={activity.gaps}
            numbers={numbers}
            draft={checking && target?.parentId === reviewMap.id ? undefined : draft?.href}
            collaboration={checkPanel}
          />
        )}
        {proof && activity && reviewMap.atlas && reviewMap.atlas !== 'bottlenecks' && (
          <ProofAtlas
            language={language}
            base={base}
            focus={reviewMap.atlas}
            id={reviewMap.id}
            steps={steps}
            branches={allBranches}
            graph={graph}
            gaps={activity.gaps}
            numbers={numbers}
            draft={draft?.href}
          />
        )}
        {tracking.history && reviewMap.timeline && (
          <ProofTimeline
            key={timelineLink(base, reviewMap.timeline, reviewMap.id)}
            language={language}
            base={base}
            view={reviewMap.timeline}
            id={reviewMap.id}
            tracking={tracking}
            numbers={numbers}
            source={source}
            draft={draft?.href}
          />
        )}
        {proof && activity && reviewMap.bulletin && (
          <ProofBulletin
            key={JSON.stringify([problem.id, reviewMap.id, reviewMap.bulletin, language])}
            call={call}
            signed={signed}
            proofOwner={proofOwner}
            steps={steps}
            language={language}
            base={base}
            problem={problem}
            view={reviewMap.bulletin}
            id={reviewMap.id}
            branches={allBranches}
            graph={graph}
            gaps={activity.gaps}
            findPaper={findPaper}
            numbers={numbers}
            source={source}
            draft={draft?.href}
          />
        )}
        {proof && activity && reviewMap.consensus && (
          <ProofConsensus
            key={reviewMap.id ?? 'consensus'}
            language={language}
            base={base}
            id={reviewMap.id}
            branches={allBranches}
            graph={graph}
            gaps={activity.gaps}
            findPaper={findPaper}
            numbers={numbers}
            source={source}
            draft={draft?.href}
          />
        )}
        {proof && activity && reviewMap.notes && (
          <ProofNotes
            key={reviewMap.sectionId ?? 'notes'}
            report={reviewMap.report}
            collaboration={{ reports: proof.reports ?? [], viewerId: proof.viewerId, signed, busy, identity, write }}
            problem={problem}
            language={language}
            base={base}
            id={reviewMap.id}
            sectionId={reviewMap.sectionId}
            branches={allBranches}
            graph={graph}
            gaps={activity.gaps}
            numbers={numbers}
            source={source}
            draft={draft?.href}
          />
        )}
        {proof && activity && reviewMap.manuscript && (
          <CommunityProofManuscript
            key={reviewMap.id ?? 'manuscript'}
            problem={problem}
            language={language}
            base={base}
            id={reviewMap.id}
            sectionId={reviewMap.sectionId}
            annotationId={reviewMap.annotationId}
            compare={reviewMap.compare}
            actions={{
              signed,
              identity,
              busy,
              error,
              write,
              revise: !target ? revise : undefined,
              revision: revising && target.parentId ? { id: target.parentId, editor } : undefined,
            }}
            branches={allBranches}
            graph={graph}
            gaps={activity.gaps}
            numbers={numbers}
            source={source}
            draft={draft?.href}
          />
        )}
        {proof &&
          activity &&
          !reviewMap.atlas &&
          !reviewMap.tree &&
          !reviewMap.timeline &&
          !reviewMap.manuscript &&
          !reviewMap.notes &&
          !reviewMap.bulletin &&
          !reviewMap.consensus && (
            <ProofReviewMap
              language={language}
              signed={signed}
              base={base}
              route={reviewMap}
              overview={assessments}
              graph={graph}
              numbers={numbers}
              steps={steps}
              gaps={activity.gaps}
              source={source}
              reviews={step => (
                <>
                  <PremiseRecheck
                    key={step.id}
                    subproblems={activity?.subproblems}
                    {...{ step, language, base, graph, numbers, signed, busy, write, identity }}
                    editing={!!target}
                    revise={reviseButton(step)}
                    refresh={() => setRevision(value => value + 1)}
                  />
                  {revising && target.parentId === step.id && editor}
                  {renderReviews(step)}
                </>
              )}
              draft={draft}
            />
          )}
      </section>
    );
  }
  if (gapId) {
    const original = steps.find(item => item.id === gap?.step.parentId);
    const question = gap?.step.subproblem || gap?.step.reviewBranch;
    const citing = gap?.step.reviewBranch
      ? steps
          .filter(item => item.body && item.branchCitations?.some(id => graph.byId.get(id)?.parentId === gapId))
          .reverse()
      : [];
    const showCheck =
      !!activity?.reviewBranches.has(gapId) ||
      !!gap?.step.check ||
      (checking && target?.parentId === gapId) ||
      (!target && !gap?.step.gapResolution);
    const sharing = `gap-${gapId}`;
    const editing = target?.parentId === gapId;
    return (
      <section class="proof-room gap-thread" ref={room} aria-labelledby="gap-heading">
        <header class="gap-nav">
          <a href={link('gaps')}>
            <Icon name="arrow-left" /> {tx('全部缺口', 'All gaps')}
          </a>
          {question && (
            <a href={treeLink(base, 'all', gapId)}>
              <Icon name="git-branch" /> {tx('研究问题树', 'Question tree')}
            </a>
          )}
          {gap && (
            <button onClick={() => void copy(sharing)}>
              <Icon name={copied === sharing ? 'check' : 'copy'} />
              {copied === sharing ? tx('已复制链接', 'Link copied') : tx('分享讨论', 'Share discussion')}
            </button>
          )}
        </header>
        {copied === 'manual' && (
          <p role="status">{tx('请复制地址栏中的讨论链接。', 'Copy the discussion URL from the address bar.')}</p>
        )}
        {loadState}
        {proof && !gap && (
          <p role="status">{tx('这条缺口已撤回或不存在。', 'This gap was withdrawn or is unavailable.')}</p>
        )}
        {gap && (
          <>
            <ProofGapLead
              key={gapId}
              language={language}
              base={base}
              numbers={numbers}
              gap={gap}
              byId={graph.byId}
              parent={original}
              source={source}
            >
              {!signed ? (
                <a href={signIn} class="gap-respond">
                  {question ? tx('登录参与讨论', 'Sign in to contribute') : tx('登录回应缺口', 'Sign in to reply')}
                </a>
              ) : !target && question ? (
                <div class="subproblem-actions">
                  {gap.step.reviewBranch && !gap.step.gapResolution && (
                    <a class="gap-respond" href={peerLink(gapId)}>
                      <Icon name="users" /> {tx('邀请同行', 'Invite peers')}
                    </a>
                  )}
                  <button class="gap-respond" disabled={busy} onClick={() => start({ parentId: gapId, kind: 'step' })}>
                    <Icon name="square-pen" /> {tx('写出论证', 'Give an argument')}
                  </button>
                  <button
                    class="gap-respond"
                    disabled={busy}
                    onClick={() => start({ parentId: gapId, kind: 'counterexample' })}
                  >
                    {tx('提出反例', 'Propose a counterexample')}
                  </button>
                  <button
                    class="gap-respond"
                    disabled={busy}
                    onClick={() => start({ parentId: gapId, kind: 'reference' })}
                  >
                    {kinds.reference}
                  </button>
                </div>
              ) : !target ? (
                <button class="gap-respond" disabled={busy} onClick={() => start({ parentId: gapId, kind: 'step' })}>
                  <Icon name="corner-down-left" /> {tx('回应缺口', 'Reply to this gap')}
                </button>
              ) : !editing &&
                !(
                  (reviewing || revising) &&
                  (target.parentId === original?.id || gap.replies.some(reply => reply.id === target.parentId))
                ) ? (
                <a class="gap-respond" href={draftHref}>
                  {tx('继续编辑之前的草稿', 'Resume your earlier draft')}
                </a>
              ) : null}
            </ProofGapLead>
            <CitingRevisions {...{ language, base, numbers }} versions={citing} />
            {(showCheck || !!impact.length) && (
              <section class="gap-collaboration" aria-label={tx('缺口协作', 'Gap collaboration')}>
                {showCheck && (
                  <div>
                    {checkPanel(gap.step)}
                    {!question && !gap.step.gapResolution && !target && (
                      <p>
                        {impact.length
                          ? tx(
                              '独立论证和针对这步推理的候选反例会显示在相关路线中。',
                              'Independent arguments and proposed counterexamples to this inference appear on the affected approaches.',
                            )
                          : tx(
                              '可独立核对这一步，或提出针对这步推理的候选反例。',
                              'Check the argument or propose a counterexample to this inference.',
                            )}
                      </p>
                    )}
                  </div>
                )}
                {!!impact.length && (
                  <nav aria-label={tx('相关研究路线', 'Related approaches')}>
                    <h3>
                      {tx('涉及的研究路线', 'Affected approaches')} · {impact.length}
                    </h3>
                    {impact.map(route => (
                      <a key={route.id} href={consensusLink(base, route.id)}>
                        <Rich text={route.title || tx('研究路线', 'Approach')} inline />{' '}
                        <span>{route.steps.map(step => `#${numbers.get(step.id)}`).join(' · ')} →</span>
                      </a>
                    ))}
                  </nav>
                )}
              </section>
            )}
            {!question && original && renderReviews(original)}
            {!question && original?.supersededBy && (
              <a class="community-link" href={reviewLink(base, 'all', original.supersededBy)}>
                {tx('这条缺口针对旧版，查看最新推导', 'This gap concerns an earlier version. View latest')}
              </a>
            )}
            {revising &&
              original &&
              (target.parentId === original.id || target.parentId === destinationStep?.id) &&
              editor}
            <section class="gap-responses" aria-labelledby="responses-title">
              {editing && !checking && editor}
              <h2 id="responses-title">
                {tx('直接回应', 'Direct replies')} <span>{gap.replies.length}</span>
              </h2>
              <p>
                {gap.step.gapResolution ? (
                  <button class="community-link" onClick={() => focus(gap.step.gapResolution!.replyId)}>
                    {tx('查看提出者的确认理由', 'Read the confirmation')} · #
                    {numbers.get(gap.step.gapResolution.replyId)} ↓
                  </button>
                ) : question ? (
                  tx(
                    '请围绕子问题的假设和结论讨论。提出者确认回应不代表原推导成立。',
                    'Discuss the hypotheses and claim here. Confirmation by the questioner does not validate the original argument.',
                  )
                ) : gap.replies.length ? (
                  tx(
                    '已有回应，待缺口提出者确认。',
                    'Replies are awaiting confirmation by the person who raised the gap.',
                  )
                ) : (
                  tx(
                    '还没有直接回应。可以补上缺失的推导，或指出需要增加的假设。',
                    'No direct replies yet. Supply the missing argument or identify a necessary assumption.',
                  )
                )}
              </p>
              {gap.replies.map(renderStep)}
            </section>
          </>
        )}
      </section>
    );
  }

  const starts = lemma
    ? (problem.startingPoints?.filter(point => point.focus?.id === lemma) ?? [])
    : problem.startingPoints?.length
      ? problem.startingPoints
      : [{ title: undefined, question: problem.direction, focus: undefined }];
  const summary = active.length
    ? tx(
        `${people} 人参与 · ${branches.length} 条路线 · ${active.length} 条贡献`,
        `${people} contributor${people === 1 ? '' : 's'} · ${branches.length} approach${branches.length === 1 ? '' : 'es'} · ${active.length} contribution${active.length === 1 ? '' : 's'}`,
      )
    : tx('还没有公开推导。', 'No contributions yet.');
  const mainDiscussion = !lemma && !showGaps && !overview && !hidden && !!onPaperActivity;
  const opening = proof && !active.length && !target && !lemma && !showGaps && !overview && !hidden;
  const createApproach = !signed ? (
    <a class="button primary" href={signIn}>
      {tx('登录参与共证', 'Sign in to contribute')}
    </a>
  ) : (
    !target && (
      <button class="button primary" disabled={!proof || busy} onClick={() => start({ kind: 'step' })}>
        <Icon name="plus" />
        {lemma
          ? tx('写研究笔记', 'Write a note')
          : opening
            ? tx('发起首条路线', 'Start the first approach')
            : tx('发起路线', 'New approach')}
      </button>
    )
  );
  const reload = (
    <button
      disabled={busy}
      aria-label={tx('刷新共证', 'Refresh contributions')}
      title={tx('刷新共证', 'Refresh contributions')}
      onClick={() => setRevision(value => value + 1)}
    >
      <Icon name="refresh-cw" />
      {opening && <span>{tx('刷新讨论', 'Refresh')}</span>}
    </button>
  );
  const ideas = (
    <div class="origin-list">
      {starts.map((point, index) => (
        <section class="proof-origin" key={point.question.en}>
          {starts.length > 1 && (
            <span class="origin-number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
          )}
          <div>
            {point.title ? (
              <h4>{point.title[language]}</h4>
            ) : (
              !opening && <h4>{tx('研究切入点', 'A possible direction')}</h4>
            )}
            <div class="research-prose">
              <Rich text={point.question[language]} />
            </div>
            <div class="origin-actions">
              {signed && !target && (
                <button
                  class="community-link"
                  disabled={busy}
                  onClick={() => start({ kind: 'step', title: point.title?.[language], prompt: point.question })}
                >
                  <Icon name="square-pen" />
                  {tx('沿此思路写推导', 'Develop this approach')}
                </button>
              )}
              {point.focus && !lemma && onPaperActivity && (
                <a href={lemmaLink(point.focus.id)}>
                  {point.focus.id} · {point.focus.label[language]} <Icon name="arrow-right" />
                </a>
              )}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
  const orders = [
    ['active', tx('最近活跃', 'Recently active')],
    ['helpful', tx('最多启发', 'Most helpful')],
    ['gaps', tx('含缺口的路线', 'With gaps')],
  ] as const;
  const discussion = (
    <section
      class="proof-room"
      data-forum={mainDiscussion ? 'true' : undefined}
      hidden={overview || hidden}
      ref={room}
      tabIndex={-1}
      aria-label={tx('多人共证', 'Collaborative proof')}
    >
      {mainDiscussion && !!proof && !opening && <DiscussionContext {...{ problem, language }} />}
      {!opening && !(mainDiscussion && target && !target.parentId) && (
        <header class="proof-bar discussion-bar">
          {lemma && <h3>{tx(`${lemma} · 引理讨论`, `${lemma} · Discussion`)}</h3>}
          {proof && (
            <div class="proof-stats">
              <span>{summary}</span>
              <div class="discussion-status">
                {!onPaperActivity && !lemma && !!steps.length && (
                  <>
                    <a class="community-link" href={manuscriptLink(base)}>
                      {tx('共证手稿', 'Manuscript')} →
                    </a>
                    <a class="community-link" href={link('timeline')}>
                      {tx('研究进展时间线', 'Research timeline')} →
                    </a>
                  </>
                )}
                {!lemma && tracking.unread.size > 0 && (
                  <a class="community-link" href={timelineLink(base, { category: 'all', oldest: false, unread: true })}>
                    {tx(`${tracking.unread.size} 条未读`, `${tracking.unread.size} unread`)}
                  </a>
                )}

                {!!active.length && <small>{tx('公开推导待核查', 'Arguments await verification')}</small>}
                {reload}
              </div>
            </div>
          )}
          {createApproach}
        </header>
      )}
      {lemma &&
        (paper ? (
          <a href={lemmaLink(lemma)}>
            <Icon name="network" /> {tx('查看引理', 'View lemma')} {lemma}
          </a>
        ) : (
          <a href={link('discussion')}>{tx('查看全题讨论', 'View all discussions')}</a>
        ))}
      {loadState}
      {proof && (
        <>
          {opening && <DiscussionOpening {...{ problem, language, ideas, reload }} action={createApproach} />}
          {stepId && !selected?.body && (
            <p class="step-unavailable" role="status">
              {tx('此步骤已撤回或不存在。', 'Step unavailable or withdrawn.')}
            </p>
          )}
          {paper && (
            <aside class="proof-paper">
              <a href={paper.url} target="_blank" rel="noopener noreferrer">
                <Icon name="book-open" /> {paper.title} ({paper.year}) <Icon name="arrow-up-right" />
              </a>
              <div class="research-prose">
                <Rich text={paper.gap[language]} />
              </div>
            </aside>
          )}
          {target && !target.parentId && editor}
          {!opening && ((!target && starts.length > 0) || active.length > 0) && (
            <div class="discussion-controls">
              {!!active.length && (
                <div class="proof-sort">
                  {orders.map(([key, label]) => (
                    <button key={key} aria-pressed={order === key} disabled={!!target} onClick={() => setOrder(key)}>
                      {label}
                    </button>
                  ))}
                  <label>
                    <Icon name="sliders-horizontal" />
                    {orders.find(([key]) => key === order)?.[1]}
                    <Icon name="chevron-down" />
                    <select
                      aria-label={tx('路线排序与筛选', 'Order and filter approaches')}
                      disabled={!!target}
                      value={order}
                      onChange={event => setOrder(event.currentTarget.value)}
                    >
                      {orders.map(([key, label]) => (
                        <option value={key} key={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              {!!starts.length && !target && (
                <button
                  type="button"
                  class="community-link idea-toggle"
                  aria-expanded={showIdeas}
                  onClick={() => setShowIdeas(previous => !previous)}
                >
                  <Icon name="route" />
                  {tx('研究思路', 'Suggested approaches')} <Icon name={showIdeas ? 'chevron-up' : 'chevron-down'} />
                </button>
              )}
            </div>
          )}
          {!opening && !target && showIdeas && ideas}
          {!!active.length && (
            <>
              {!visible.length && (
                <p class="community-empty">{tx('还没有标注缺口的路线。', 'No gaps have been flagged.')}</p>
              )}
              {!!visible.length && (
                <div class="proof-reading">
                  {(visible.length > 1 || visible[0]!.entries.length > 1) && (
                    <ProofApproaches
                      language={language}
                      branches={visible}
                      numbers={numbers}
                      unread={tracking.counts}
                    />
                  )}
                  <div class="proof-stream">
                    {visible.map(branch => {
                      const root = branch.entries[0]!;
                      return (
                        <section
                          key={root.id}
                          class="proof-branch"
                          id={`approach-${root.id}`}
                          tabIndex={-1}
                          aria-label={tx(`证明路线 #${numbers.get(root.id)}`, `Approach #${numbers.get(root.id)}`)}
                        >
                          {branch.entries.map(renderStep)}
                        </section>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
  return (
    <>
      {overview && proof && (
        <a class="discussion-entry" href={link('discussion')}>
          <Icon name="message-square-text" />
          <span>
            <strong>{tx('共证讨论', 'Discussion')}</strong>
            <span>
              {active.length
                ? summary
                : tx(
                    '从一个问题或一条候选引理发起首条路线。',
                    'Start the first approach with a question or a proposed lemma.',
                  )}
            </span>
          </span>
          <Icon name="arrow-right" />
        </a>
      )}
      {showGaps && activity && (
        <ProofGaps
          language={language}
          base={base}
          branches={problem.mapGoal?.branches}
          steps={steps}
          numbers={numbers}
          pending={activity.pending}
          responded={activity.responded}
          confirmed={activity.confirmed}
          returnId={lastGap.current}
          discuss={() => {
            room.current?.focus({ preventScroll: true });
            room.current?.scrollIntoView({ block: 'start' });
          }}
          reply={
            signed && !target && !busy
              ? parentId => {
                  setOrder('active');
                  start({ parentId, kind: 'step' });
                }
              : undefined
          }
        />
      )}
      {discussion}
    </>
  );
}

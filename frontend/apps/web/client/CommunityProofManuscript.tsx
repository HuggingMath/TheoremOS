import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { loginHref } from '../shared';
import { researcherLink } from './ResearchProfile';
import { BranchCredits } from './BranchCredits';
import { ManuscriptAnnotations, type AnnotationActions } from './ManuscriptAnnotations';
import { previousEditions } from './manuscriptComparison';
import { compileManuscript, manuscriptPremise, manuscriptRoutes, manuscriptTrace } from './manuscriptModel';
import { ManuscriptRevision } from './ManuscriptRevision';
import { ManuscriptShare, ManuscriptTrace } from './ManuscriptTrace';
import type { OpenProblem } from './openProblems';
import { ProofOpening } from './ProblemPlate';
import type { ProofGap } from './paperDiscussions';
import type { proofDependencies } from './proofGraph';
import { noteKind } from './proofNotesModel';
import {
  comparisonLink,
  consensusLink,
  manuscriptLink,
  notesLink,
  reviewLabel,
  reviewLink,
  reviewStatus,
} from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  problem: OpenProblem;
  base: string;
  id?: string;
  sectionId?: string;
  annotationId?: string;
  compare?: boolean;
  actions: AnnotationActions;
  branches: { entries: ProofStep[] }[];
  graph: ReturnType<typeof proofDependencies>;
  gaps: Map<string, ProofGap>;
  numbers: Map<string, number>;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
  draft?: string;
};

function jumpTo(id: string) {
  const node = document.getElementById(id);
  node?.focus({ preventScroll: true });
  node?.scrollIntoView({ block: 'start' });
}

export function CommunityProofManuscript({
  language,
  problem,
  base,
  id,
  sectionId,
  annotationId,
  compare,
  actions,
  branches,
  graph,
  gaps,
  numbers,
  source,
  draft,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const routes = useMemo(() => manuscriptRoutes(branches), [branches]);
  const route = id ? routes.find(item => item.id === id) : routes[0];
  const versions = useMemo(() => previousEditions(graph.byId.values()), [graph]);
  const adoptions = useMemo(() => {
    const versions = new Map<string, ProofStep>();
    for (const step of graph.byId.values()) {
      if (!step.body || !step.adopts) continue;
      for (const noteId of step.adopts.annotationIds) versions.set(noteId, step);
    }
    return versions;
  }, [graph]);
  const earlierNotes = useMemo(() => {
    const versions = new Map<string, ProofStep[]>();
    for (const step of graph.byId.values()) {
      if (!step.supersededBy || !step.body || !step.annotations?.length) continue;
      const previous = versions.get(step.supersededBy) ?? [];
      previous.push(step);
      versions.set(step.supersededBy, previous);
    }
    return versions;
  }, [graph]);
  const manuscript = useMemo(() => route && compileManuscript(route.steps, graph), [route, graph]);
  const trace = useMemo(
    () => (id && sectionId ? manuscriptTrace(id, sectionId, branches, graph) : undefined),
    [id, sectionId, branches, graph],
  );
  const lastSection = useRef<string>();
  useEffect(() => {
    const previous = lastSection.current;
    lastSection.current = sectionId;
    if (!sectionId && !previous) return;
    const frame = requestAnimationFrame(() => {
      const target = sectionId ? 'ms-selected' : `ms-${previous}`;
      jumpTo(document.getElementById(target) ? target : 'review-heading');
      if (annotationId && !compare) document.querySelector('#ms-selected mark')?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [sectionId, annotationId, compare, !!trace, trace?.section.supersededBy]);
  const [expanded, setExpanded] = useState(false);
  const resume = draft && <a href={draft}>{tx('继续编辑草稿', 'Resume draft')}</a>;
  const title = tx('共证手稿', 'Collaborative manuscript');
  if (!routes.length && !id) return <ProofOpening mode="manuscript" {...{ problem, language, draft }} />;
  if (!route || !manuscript) {
    return (
      <section class="proof-manuscript">
        <h2>{title}</h2>
        <p role="status">
          {id
            ? tx('这条路线已撤回或不存在。', 'This approach was withdrawn or is unavailable.')
            : tx('还没有公开推导。发起一条路线后，手稿会随讨论更新。', 'Start an approach to begin a manuscript.')}
        </p>
        {resume}
        {routes.length ? (
          <a href={manuscriptLink(base)}>{tx('阅读其他路线', 'Read other approaches')}</a>
        ) : (
          <a href={`${base}@discussion`}>{tx('回到问题参与共证', 'Return to the discussion')}</a>
        )}
      </section>
    );
  }
  const { sections, annotations, authors, references, citations } = manuscript;
  const routeLink = manuscriptLink(base, route.id);
  const noteLink = (step: ProofStep) =>
    noteKind(step.kind, language) && (
      <a href={notesLink(base, route.id, step.id)}>{tx('引用本版', 'Cite this version')}</a>
    );
  const kinds = {
    approach: tx('路线设想', 'Approach'),
    lemma: tx('候选引理', 'Proposed lemma'),
    step: tx('推导', 'Argument'),
    counterexample: tx('候选反例', 'Possible counterexample'),
    reference: tx('文献札记', 'Literature note'),
    gap: tx('论证缺口', 'Gap'),
  };
  const status = {
    disputed: tx('存在异议', 'Disputed'),
    pending: tx('待评议', 'Awaiting review'),
    supported: tx('有评议支持', 'Supported by review'),
  };
  const flag = {
    unavailable: tx('已撤回或缺失', 'Unavailable'),
    outdated: tx('旧版', 'Earlier version'),
    disputed: tx('有异议', 'Disputed'),
    affected: tx('前提待核', 'Check premises'),
    current: '',
  };
  const link = (stepId: string) => `${base}@${stepId}`;
  const number = (stepId: string) => `#${numbers.get(stepId) ?? '?'}`;
  const routeTitle = (item: typeof route) => item.title ?? tx('首帖已撤回', 'Opening post withdrawn');
  const credit = (author: ProofStep['author']) => (
    <a key={author.id} href={researcherLink(author.id)}>
      <bdi>{author.name}</bdi>
    </a>
  );
  const citation = (reference?: string) => {
    const index = reference && citations.get(reference);
    return index ? (
      <button onClick={() => jumpTo(`ms-ref-${index}`)} aria-label={tx(`文献 ${index}`, `Reference ${index}`)}>
        [{index}]
      </button>
    ) : null;
  };
  const original = (stepId: string) => {
    const entry = graph.byId.get(stepId);
    const state = manuscriptPremise(stepId, graph);
    return (
      <span key={stepId} class={state === 'current' ? '' : 'ms-warning'}>
        {entry?.body ? <a href={link(stepId)}>{number(stepId)}</a> : number(stepId)} {flag[state]}
        {entry?.supersededBy && (
          <a href={link(entry.supersededBy)}>
            {' '}
            · {tx('新版', 'Latest')} {number(entry.supersededBy)}
          </a>
        )}
      </span>
    );
  };
  const questions = tx('缺口与待核问题', 'Gaps and open reviews');
  const bibliography = tx('引用文献', 'References');
  const annotated = (step: ProofStep) => {
    const previous = versions.get(step.id);
    if (compare && sectionId === step.id && previous) {
      return (
        <ManuscriptRevision
          key={step.id}
          previous={previous}
          revision={step}
          language={language}
          base={base}
          rootId={route.id}
          annotationId={annotationId}
          actions={actions}
          number={number}
          premise={original}
          source={source}
        />
      );
    }
    const adoption = step.adopts;
    const cited = previous?.annotations?.filter(note => adoption?.annotationIds.includes(note.id));
    const pending = cited?.find(note => note.mine && !adoption?.checks?.some(check => check.annotationId === note.id));
    return (
      <>
        <ManuscriptAnnotations
          key={step.id}
          language={language}
          step={step}
          base={base}
          rootId={route.id}
          annotationId={!compare && sectionId === step.id ? annotationId : undefined}
          actions={actions}
          adoptions={adoptions}
          number={number}
          source={source}
        />
        {previous ? (
          <div class="ms-credit ms-adopted">
            <a href={comparisonLink(base, route.id, step.id)}>
              {tx('对比前版', 'Compare with')} {number(previous.id)} → {number(step.id)}
            </a>
            {!!cited?.length && (
              <a href={manuscriptLink(base, route.id, previous.id, cited[0]!.id)}>
                {tx(`本版采纳 ${cited.length} 条批注`, `Adopted annotations: ${cited.length}`)} ↗
              </a>
            )}
            {pending && !step.supersededBy && (
              <a href={comparisonLink(base, route.id, step.id, pending.id)}>
                {tx('待你复核', 'Awaiting your reassessment')} →
              </a>
            )}
          </div>
        ) : (
          (step.originalId || (compare && sectionId === step.id)) && (
            <p class="ms-notice" role="status">
              {tx('前版已撤回或不可用，无法对比。', 'Previous edition unavailable for comparison.')}
            </p>
          )
        )}
        {actions.revision?.id === step.id && actions.revision.editor}
      </>
    );
  };
  const panel = trace && !annotationId && !compare && (
    <ManuscriptTrace
      key={trace.section.id}
      trace={trace}
      language={language}
      base={base}
      number={number}
      source={source}
      flag={flag}
    />
  );
  return (
    <div class="proof-manuscript">
      <header class="ms-cover">
        <div class="ms-line">
          <strong>
            {title}
            {' / '}
            {tx('路线', 'Approach')} {number(route.id)}
          </strong>
          <div class="ms-tools">
            <ManuscriptShare language={language} href={routeLink} />
            <a href={consensusLink(base, route.id)}>{tx('共识与分歧', 'Evidence and disputes')}</a>
            <a href={notesLink(base)}>{tx('研究札记', 'Research notes')}</a>
            <button onClick={() => window.print()}>{tx('打印 / PDF', 'Print / PDF')}</button>
          </div>
        </div>
        <h2>
          <Rich text={routeTitle(route)} inline />
        </h2>
        <div class="research-prose">
          <span>{tx('原问题', 'Problem')}</span> <Rich text={problem.statement[language]} />
        </div>
      </header>
      <div class="ms-layout">
        <aside>
          <nav id="ms-routes" aria-label={tx('切换路线', 'Switch approach')} data-expanded={expanded}>
            <h3>{tx('研究路线', 'Approaches')}</h3>
            {routes.map(item => (
              <a key={item.id} href={manuscriptLink(base, item.id)} aria-current={item === route ? 'page' : undefined}>
                <span>{number(item.id)}</span> {routeTitle(item)}
              </a>
            ))}
          </nav>
          <div class="ms-tools">
            {routes.length > 1 && (
              <button
                class="ms-switch"
                aria-expanded={expanded}
                aria-controls="ms-routes"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? tx('收起路线', 'Hide approaches') : tx('切换路线', 'Switch approach')} · {routes.length}
              </button>
            )}
            {!!annotations.length && (
              <button onClick={() => jumpTo('ms-notes')}>
                {tx('待核问题', 'Open issues')} · {annotations.length} ↓
              </button>
            )}
            {!!references.length && (
              <button onClick={() => jumpTo('ms-references')}>
                {tx('文献', 'References')} · {references.length} ↓
              </button>
            )}
            {resume}
          </div>
        </aside>
        <article class="ms-text">
          {authors.length > 6 ? (
            <details>
              <summary>{tx(`${authors.length} 位贡献者`, `${authors.length} contributors`)}</summary>
              <div class="ms-credit">{authors.map(credit)}</div>
            </details>
          ) : (
            <div class="ms-credit">
              {tx('贡献者', 'Contributors')} {authors.map(credit)}
            </div>
          )}
          <p class="ms-notice">
            {tx(
              '选中文字或点击公式，即可批注当前稿。同行意见不代表证明成立或通过 Lean 核验。',
              'Select text or click a formula to annotate this edition. Peer feedback is not proof or Lean verification.',
            )}
            {!actions.signed && (
              <>
                {' '}
                <a
                  href={loginHref(
                    `/community.html?lang=${language}${manuscriptLink(base, route.id, sectionId, annotationId)}`,
                  )}
                >
                  {tx('登录后批注', 'Sign in to annotate')}
                </a>
              </>
            )}
          </p>
          {sectionId && !trace && (
            <div id="ms-selected" class="ms-warning ms-unavailable" role="status" tabIndex={-1}>
              {tx('这段推导已撤回或不属于本路线。', 'This section was withdrawn or is not part of this approach.')}{' '}
              <a href={routeLink}>{tx('阅读当前稿', 'Read current manuscript')}</a>
            </div>
          )}
          {trace?.section.supersededBy && (
            <section id="ms-selected" class="ms-archive" tabIndex={-1}>
              <div class="ms-line">
                <h3>
                  {tx('引用的旧版', 'Cited version')} {number(trace.section.id)}
                </h3>
                <a href={manuscriptLink(base, route.id, trace.section.supersededBy)}>
                  {tx('阅读当前版', 'Read current version')} {number(trace.section.supersededBy)} →
                </a>
              </div>
              {annotated(trace.section)}
              <div class="ms-credit">
                {credit(trace.section.author)}
                {noteLink(trace.section)}
                <a href={link(trace.section.id)}>{tx('查看原帖', 'Original post')}</a>
              </div>
              {source(trace.section)}
              {panel}
            </section>
          )}
          {sections.map((step, index) => {
            const assessment = reviewStatus(step);
            const selected = sectionId === step.id && !annotationId && !compare;
            return (
              <section
                class="ms-section"
                id={sectionId === step.id ? 'ms-selected' : `ms-${step.id}`}
                tabIndex={-1}
                key={step.id}
              >
                <div class="ms-line">
                  <h3>
                    <span>§ {index + 1}</span> {kinds[step.kind]} {citation(step.reference)}
                  </h3>
                  <div class="ms-credit">
                    {credit(step.author)}
                    {noteLink(step)}
                    <a href={link(step.id)}>
                      {tx('原帖', 'Post')} {number(step.id)}
                    </a>
                    {assessment && (
                      <a data-status={assessment} href={reviewLink(base, 'all', step.id)}>
                        {status[assessment]}
                      </a>
                    )}
                    <a
                      class="ms-trace-link"
                      href={selected ? routeLink : manuscriptLink(base, route.id, step.id)}
                      aria-expanded={selected}
                      aria-label={
                        (selected ? tx('收起溯源', 'Close trace') : tx('本段溯源', 'Trace section')) +
                        ' ' +
                        number(step.id)
                      }
                    >
                      <Icon name="git-branch" />
                      {selected ? tx('收起溯源', 'Close trace') : tx('本段溯源', 'Trace')}
                    </a>
                  </div>
                </div>
                {annotated(step)}
                <BranchCredits {...{ language, base, numbers, step }} byId={graph.byId} />
                {step.originalId && !(compare && sectionId === step.id) && (
                  <div class="ms-credit">
                    {graph.byId.get(step.originalId)?.body ? (
                      <a href={link(step.originalId)}>
                        {tx('首版', 'First version')} {number(step.originalId)}
                      </a>
                    ) : (
                      tx('首版已撤回', 'First version withdrawn')
                    )}
                    {step.changeSummary && <Rich text={step.changeSummary} inline />}
                    {earlierNotes
                      .get(step.id)
                      ?.filter(earlier => earlier.id !== step.adopts?.stepId)
                      .map(earlier => (
                        <a
                          key={earlier.id}
                          href={manuscriptLink(base, route.id, earlier.id, earlier.annotations?.[0]?.id)}
                        >
                          {tx('旧版批注', 'Earlier annotations')} {number(earlier.id)} · {earlier.annotations?.length}
                        </a>
                      ))}
                  </div>
                )}
                {step.parentId && !step.dependsOn?.includes(step.parentId) && (
                  <div class="ms-credit">
                    {tx('回应', 'Reply to')} {original(step.parentId)}
                  </div>
                )}
                {!!step.dependsOn?.length && (
                  <div class="ms-credit">
                    {tx('所用前提', 'Premises')} {step.dependsOn.map(original)}
                    {graph.affected.has(step.id) && (
                      <strong class="ms-warning">{tx('需复核', 'Recheck required')}</strong>
                    )}
                  </div>
                )}
                {selected && panel}
              </section>
            );
          })}
          {!!annotations.length && (
            <section class="ms-endnotes" aria-labelledby="ms-notes">
              <h3 id="ms-notes" tabIndex={-1}>
                {questions}
              </h3>
              {annotations.map(({ step, review, recheck, quote }) => {
                const replies = gaps.get(step.id)?.replies.length ?? 0;
                return (
                  <div class="ms-note" key={`${step.id}-${review?.author.id ?? 'gap'}`}>
                    <div class="ms-credit">
                      {review ? (
                        <a href={reviewLink(base, 'all', step.id, review.author.id)}>
                          {number(step.id)} ·{' '}
                          {recheck ? tx('新版待复核', 'Revision awaiting review') : reviewLabel(review, language)}
                        </a>
                      ) : (
                        <a href={link(`gap-${step.id}`)}>
                          {kinds.gap} {number(step.id)}
                        </a>
                      )}
                      {credit(quote.author)} {citation(quote.reference)}
                      {!review && step.parentId && (
                        <span>
                          {tx('针对', 'On')} {original(step.parentId)}
                        </span>
                      )}
                      {!review &&
                        (step.gapResolution
                          ? tx(
                              `提出者已确认回应 ${number(step.gapResolution.replyId)}`,
                              `Reply ${number(step.gapResolution.replyId)} confirmed by the questioner`,
                            )
                          : replies
                            ? tx(`${replies} 条回应，仍待核查`, `Replies: ${replies} · still open`)
                            : tx('待回应', 'Awaiting reply'))}
                      {review &&
                        !recheck &&
                        review.exchange?.at(-1)?.outcome === 'response' &&
                        tx('作者已回应', 'Author replied')}
                    </div>
                    <div class="research-prose">
                      <Rich text={quote.body} />
                    </div>
                  </div>
                );
              })}
            </section>
          )}
          {!!references.length && (
            <section class="ms-endnotes" aria-labelledby="ms-references">
              <h3 id="ms-references" tabIndex={-1}>
                {bibliography}
              </h3>
              {references.map((reference, index) => (
                <div class="ms-reference" key={reference} id={`ms-ref-${index + 1}`} tabIndex={-1}>
                  <span>[{index + 1}]</span>
                  {source({ reference })}
                </div>
              ))}
            </section>
          )}
          <footer class="ms-line">
            <a href={link(route.steps[0]!.id)}>{tx('回到这条路线参与讨论', 'Join the discussion')} →</a>
            <button onClick={() => jumpTo('review-heading')}>{tx('回到页首', 'Back to top')} ↑</button>
          </footer>
        </article>
      </div>
    </div>
  );
}

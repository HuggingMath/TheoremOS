import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import type { OpenProblem } from './openProblems';
import { ProofOpening } from './ProblemPlate';
import { directionName } from './gapChecks';
import type { proofActivity } from './paperDiscussions';
import type { collectBranches, proofDependencies } from './proofGraph';
import { consensusLink, reviewLink, treeLink, type TreeFilter } from './proofReviews';
import { QuestionBranch } from './QuestionBranch';
import type { useProofTracking } from './proofTracking';
import { questionBranch, questionTree } from './questionTree';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  base: string;
  branches: ReturnType<typeof collectBranches>;
  graph: ReturnType<typeof proofDependencies>;
  activity: ReturnType<typeof proofActivity>;
  numbers: Map<string, number>;
  source: (step: ProofStep) => ComponentChildren;
  tracking: ReturnType<typeof useProofTracking>;
  filter: TreeFilter;
  selected?: string;
  draft?: string;
};

export function ProofQuestionTree({
  problem,
  language,
  base,
  branches,
  graph,
  activity,
  numbers,
  source,
  tracking,
  filter,
  selected,
  draft,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { counts, routes, index } = useMemo(
    () => questionTree(branches, graph, activity, filter),
    [branches, graph, activity, filter],
  );
  const focus = useRef<HTMLAnchorElement>(null);
  const filters: [TreeFilter, string][] = [
    ['all', tx('全部', 'All')],
    ['unanswered', tx('待回应', 'Unanswered')],
    ['disputed', tx('仍有分歧', 'In dispute')],
  ];
  const found = selected && routes.some(route => route.rows.some(row => row.node.id === selected));
  const reading = selected && found ? questionBranch(index, selected) : undefined;
  useEffect(() => {
    if (!found) return;
    const frame = requestAnimationFrame(() => {
      const link = focus.current;
      if (!link) return;
      const branch = link.closest('details');
      if (branch) branch.open = true;
      link.focus({ preventScroll: true });
      link.closest('li')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [found, selected, filter]);
  if (!counts.all && !selected && filter === 'all') {
    return (
      <ProofOpening
        mode="tree"
        {...{ problem, language, draft }}
        hasDiscussion={branches.some(branch => branch.entries.some(step => !!step.body))}
      />
    );
  }
  return (
    <section class="question-tree" aria-labelledby="tree-title">
      <header class="review-banner">
        <div>
          <h2 id="tree-title">{tx('研究问题树', 'Research question tree')}</h2>
          <p>
            {tx(
              '沿研究路线追溯子问题与分歧。连线表示讨论来源，不表示逻辑依赖。',
              'Trace questions and disputes by approach. Lines show where discussions began, not logical dependencies.',
            )}
          </p>
        </div>
        <nav aria-label={tx('筛选问题', 'Filter questions')}>
          {filters.map(([key, label]) => (
            <a key={key} href={treeLink(base, key)} aria-current={key === filter ? 'page' : undefined}>
              {label} <strong>{counts[key]}</strong>
            </a>
          ))}
        </nav>
      </header>
      {draft && (
        <a class="community-link" href={draft}>
          {tx('继续编辑之前的草稿', 'Resume your draft')} →
        </a>
      )}
      {selected && !found && (
        <p role="status">
          {tx(
            '所选子问题已撤回或不在当前筛选范围内。',
            'The selected question was withdrawn or does not match this filter.',
          )}
        </p>
      )}
      {!routes.length ? (
        <div class="tree-empty">
          <p>
            {!counts.all
              ? tx(
                  '还没有研究子问题。可从联合复核中有异议或待补证的条件发起研究分支，也可以从前提评议中发题。',
                  'No questions yet. Start a branch from an objection or missing proof in joint review, or from a disputed premise.',
                )
              : tx('当前筛选下没有问题。', 'No questions match this filter.')}
          </p>
          {counts.all ? (
            <a href={treeLink(base)}>{tx('查看全部问题', 'View all questions')} →</a>
          ) : (
            <a href={reviewLink(base, 'all')}>{tx('查看同行评议', 'Read peer reviews')} →</a>
          )}
        </div>
      ) : (
        <>
          <details class="tree-guide">
            <summary>
              <Icon name="chevron-down" /> {tx('如何理解问题状态', 'About question status')}
            </summary>
            <p>
              {tx(
                '“待回应”只统计尚无直接回应的子问题。提出者确认回应后，原有分歧仍可继续讨论。',
                'Only published questions without direct replies count as unanswered. A confirmed reply does not settle the original dispute.',
              )}
            </p>
          </details>
          {routes.map((route, index) => (
            <details
              class="tree-branch"
              key={filter + route.id}
              open={index < 3 || route.rows.some(row => row.node.id === selected)}
            >
              <summary>
                <Icon name="chevron-down" />
                <span>
                  {route.title ? (
                    <Rich inline text={route.title} />
                  ) : (
                    tx('原路线不可用', 'Original approach unavailable')
                  )}
                </span>
                <span>{tx(`共 ${route.rows.length} 项`, `Items: ${route.rows.length}`)}</span>
              </summary>
              <ol>
                {route.rows.map(({ node, depth }) => {
                  const { gap, step, condition } = node;
                  const active = selected === node.id;
                  const target = gap ? base + '@gap-' + step.id : reviewLink(base, 'all', step.id);
                  const parent = gap && step.parentId ? graph.byId.get(step.parentId) : undefined;
                  return (
                    <li key={node.id} style={{ '--tree-depth': Math.min(depth, 4) }} data-active={active}>
                      <div class="tree-credit">
                        <span>
                          {step.reviewBranch
                            ? directionName(step.reviewBranch.direction, language)
                            : gap
                              ? tx('子问题', 'Question')
                              : tx('争议条件', 'Disputed condition')}{' '}
                          #{numbers.get(step.id)}
                        </span>
                        {gap && (
                          <span>
                            {gap.step.gapResolution
                              ? tx('提出者已确认回应', 'Reply confirmed by questioner')
                              : gap.replies.length
                                ? tx(`${gap.replies.length} 条回应`, `Replies: ${gap.replies.length}`)
                                : tx('待回应', 'Unanswered')}
                          </span>
                        )}
                        {gap && condition && (
                          <span class="tree-dispute">
                            {step.reviewBranch
                              ? tx('联合复核 · 条件 ', 'Joint review · Condition ') + (step.reviewBranch.condition + 1)
                              : tx('仍有分歧', 'In dispute')}
                          </span>
                        )}
                        {gap && !condition && (
                          <span>
                            {node.stale ? tx('原条件有变', 'Source changed') : tx('原分歧不可用', 'Source unavailable')}
                          </span>
                        )}
                      </div>
                      <a
                        class="tree-title"
                        ref={active ? focus : undefined}
                        aria-current={active ? 'location' : undefined}
                        href={target}
                      >
                        <Rich inline text={node.title} /> <Icon name="arrow-right" />
                      </a>
                      {gap && condition && condition !== node.title && (
                        <div class="tree-condition">
                          <Rich inline text={condition} />
                        </div>
                      )}
                      <div class="tree-context">
                        {gap && (
                          <a class="tree-read" href={treeLink(base, filter, active ? undefined : node.id)}>
                            <Icon name="book-open" />{' '}
                            {active ? tx('收起精读', 'Close reader') : tx('分支精读', 'Read branch')}
                          </a>
                        )}
                        {node.parent && !active && (
                          <a href={treeLink(base, 'all', node.parent)}>
                            {tx('上级子问题', 'Parent question')} #{numbers.get(node.parent)}
                          </a>
                        )}
                        {parent?.body && (
                          <a
                            href={
                              step.reviewBranch
                                ? condition
                                  ? base + '@collaboration-' + parent.id + '/' + step.id
                                  : base + '@' + parent.id
                                : reviewLink(base, 'all', parent.id)
                            }
                          >
                            {step.reviewBranch && condition ? tx('回到复核', 'Joint review') : tx('原推导', 'Argument')}{' '}
                            #{numbers.get(parent.id)}
                          </a>
                        )}
                        {!gap && <a href={target}>{tx('查看分歧与作者说明', 'View concern and author note')} →</a>}
                      </div>
                      {active && reading && (
                        <QuestionBranch
                          key={node.id}
                          branch={reading}
                          root={route.id}
                          {...{ base, language, numbers, source, tracking }}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              {route.title && (
                <a class="tree-approach" href={consensusLink(base, route.id)}>
                  {tx('查看这条路线的共识与分歧', 'Evidence and disputes on this approach')} →
                </a>
              )}
            </details>
          ))}
        </>
      )}
    </section>
  );
}

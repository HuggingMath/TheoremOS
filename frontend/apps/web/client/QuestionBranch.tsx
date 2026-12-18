import type { ComponentChildren } from 'preact';
import type { ProofStep } from '../communityTypes';
import { BranchProgress } from './BranchDigest';
import type { useProofTracking } from './proofTracking';
import { reviewLink, reviewStatus, treeLink } from './proofReviews';
import type { questionBranch } from './questionTree';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  base: string;
  numbers: Map<string, number>;
  branch: NonNullable<ReturnType<typeof questionBranch>>;
  tracking: ReturnType<typeof useProofTracking>;
  root: string;
  source: (step: ProofStep) => ComponentChildren;
};

export function QuestionBranch({ language, base, numbers, branch, source, tracking, root }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { ancestors, children, groups, gap } = branch;
  const { step } = gap;
  const labels: Record<keyof typeof groups, string> = {
    argument: tx('论证与引理', 'Arguments and lemmas'),
    counterexample: tx('候选反例', 'Proposed counterexamples'),
    reference: tx('参考文献', 'References'),
    gap: tx('待补的推理', 'Further gaps'),
  };
  const links = (nodes: typeof children, label: string) =>
    nodes.length > 0 && (
      <nav aria-label={label} class="branch-path">
        <strong>{label}</strong>
        {nodes.map(item => (
          <a key={item.id} href={item.gap ? treeLink(base, 'all', item.id) : reviewLink(base, 'all', item.step.id)}>
            #{numbers.get(item.step.id)} · <Rich inline text={item.title} />
          </a>
        ))}
      </nav>
    );
  return (
    <section class="branch-reading" aria-label={tx('分支精读', 'Branch reader')}>
      <div class="branch-text">
        {links(ancestors, tx('上级问题', 'Earlier questions'))}
        <div class="research-prose">
          <Rich text={step.body} />
        </div>
        {source(step)}
        {!gap.replies.length && <p>{tx('还没有直接回应。', 'No direct replies yet.')}</p>}
        {(Object.keys(groups) as (keyof typeof groups)[]).map(kind => {
          const entries = groups[kind];
          if (!entries.length) return null;
          return (
            <details key={kind} class="branch-group" data-kind={kind}>
              <summary>
                {labels[kind]} · {entries.length}
              </summary>
              {entries.map(reply => {
                const decision = step.gapResolution?.replyId === reply.id ? step.gapResolution : undefined;
                const status = reviewStatus(reply);
                return (
                  <article key={reply.id} id={'branch-reply-' + reply.id} tabIndex={-1}>
                    <header>
                      <a href={reply.kind === 'gap' ? base + '@gap-' + reply.id : base + '@' + reply.id}>
                        #{numbers.get(reply.id)} · <bdi>{reply.author.name}</bdi> ↗
                      </a>
                      {reply.kind === 'lemma' && <span>{tx('候选引理', 'Proposed lemma')}</span>}
                      {reply.originalId && <span>{tx('修订版', 'Revised')}</span>}
                      {status && (
                        <a href={reviewLink(base, 'all', reply.id)}>
                          {status === 'disputed' ? tx('查看异议', 'Read objections') : tx('同行评议', 'Peer review')}
                        </a>
                      )}
                    </header>
                    <div class="research-prose">
                      <Rich text={reply.body} />
                    </div>
                    {source(reply)}
                    {decision && (
                      <aside>
                        <strong>{tx('提出者确认这条回应的理由', 'Why the questioner confirmed this reply')}</strong>
                        <div class="research-prose">
                          <Rich text={decision.body} />
                        </div>
                      </aside>
                    )}
                  </article>
                );
              })}
            </details>
          );
        })}
        {links(children, tx('由此引出', 'Follow-up questions'))}
        <a class="branch-discuss" href={base + '@gap-' + step.id}>
          {tx('进入讨论', 'Join discussion')} →
        </a>
      </div>
      <BranchProgress {...{ language, base, numbers, branch, tracking, root }} />
    </section>
  );
}

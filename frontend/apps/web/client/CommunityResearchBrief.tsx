import { useMemo } from 'preact/hooks';
import type { ResearchLemma } from '../communityTypes';
import type { OpenProblem } from './openProblems';
import type { PaperActivity } from './paperDiscussions';
import { bulletinLink, consensusLink, manuscriptLink, notesLink, reviewLabel, reviewLink } from './proofReviews';
import { lemmaProgress } from './researchProgress';
import { Rich } from './richText';
import { RouteObstacles } from './RouteObstacles';
import { Icon } from './ui/Icon';

type Props = {
  problem: OpenProblem;
  language: 'zh' | 'en';
  activity?: PaperActivity;
  tasks?: ResearchLemma[];
};

export function CommunityResearchBrief({ problem, language, activity, tasks }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = `#research-open-${problem.id}`;
  const { open, verified } = useMemo(() => lemmaProgress(tasks ?? []), [tasks]);
  const { focus, revision, gap } = activity?.discussion ?? {};
  const selected = focus ?? revision;
  const review = selected?.review;
  const last = review?.exchange?.at(-1);
  const question = review?.exchange?.findLast(entry => entry.outcome === 'upheld') ?? review;
  const quote = question ?? gap?.step;
  const target = selected
    ? reviewLink(base, 'all', selected.step.id, selected.review.author.id)
    : gap && `${base}@gap-${gap.step.id}`;
  const title = (task: ResearchLemma) =>
    language === 'en' ? (task.research.english?.title ?? task.title) : task.title;
  const heading = focus
    ? tx('争议焦点', 'Open objection')
    : revision
      ? tx('新版待复核', 'Revision awaiting review')
      : tx('待回应的缺口', 'Unanswered gap');
  const action = focus
    ? tx('查看评议', 'Read review')
    : revision
      ? tx('对照修订', 'Compare versions')
      : tx('查看缺口', 'Read gap');
  return (
    <section class="community-research-brief" aria-labelledby="progress-heading">
      <header>
        <h3 id="progress-heading">{tx('研究进展综述', 'Research overview')}</h3>
        <nav>
          <a href={bulletinLink(base)}>{tx('研究进展公报', 'Progress bulletin')}</a>
          <a href={consensusLink(base)}>{tx('共识与分歧', 'Evidence and disputes')}</a>
          <a href={manuscriptLink(base)}>
            <Icon name="book-open" /> {tx('阅读共证手稿', 'Read manuscript')}
          </a>
          <a href={notesLink(base)}>{tx('研究札记', 'Research notes')}</a>
          <a href={problem.source.url} target="_blank" rel="noopener noreferrer" title={problem.source.title}>
            {tx('问题出处', 'Problem source')} <Icon name="arrow-up-right" />
          </a>
        </nav>
      </header>
      <div class="progress-columns">
        <div class="progress-notes">
          <h4>{tx('已知结果', 'Known results')}</h4>
          <div class="research-prose">
            <Rich text={problem.known[language]} />
          </div>
          <h4>{tx('未解部分', 'What remains open')}</h4>
          <div class="research-prose">
            <Rich text={problem.gap[language]} />
          </div>
        </div>
        <aside class="progress-focus">
          {activity?.obstacles?.routes.length ? (
            <>
              <RouteObstacles language={language} base={base} data={activity.obstacles} />
              {revision && (
                <nav>
                  <a href={reviewLink(base, 'all', revision.step.id, revision.review.author.id)}>
                    {tx('待复核修订', 'Revision awaiting review')} #{revision.number}
                  </a>
                </nav>
              )}
            </>
          ) : quote && target ? (
            <>
              <h4>
                {heading}
                <span>#{selected?.number ?? gap?.number}</span>
              </h4>
              <blockquote class="research-prose">
                <Rich text={quote.body} />
              </blockquote>
              <div class="progress-credit">
                <bdi>{quote.author.name}</bdi>
                {review && <span>{reviewLabel(review, language)}</span>}
                {focus && last?.outcome === 'response' && <span>{tx('作者已回应', 'Author replied')}</span>}
                {!!selected?.uses && (
                  <span>{tx(`${selected.uses} 步直接引用`, `Direct citations: ${selected.uses}`)}</span>
                )}
              </div>
              <nav>
                <a href={target}>
                  {action} <Icon name="arrow-right" />
                </a>
                {focus && revision && (
                  <a href={reviewLink(base, 'all', revision.step.id, revision.review.author.id)}>
                    {tx('待复核修订', 'Revision awaiting review')} #{revision.number}
                  </a>
                )}
                {selected && gap && (
                  <a href={`${base}@gap-${gap.step.id}`}>
                    {tx('待回应缺口', 'Unanswered gap')} #{gap.number}
                  </a>
                )}
              </nav>
            </>
          ) : (
            <>
              <h4>{tx('研究切入点', 'A possible direction')}</h4>
              <div class="research-prose">
                <Rich text={problem.direction[language]} />
              </div>
              {activity?.unavailable && <p role="status">{tx('社区讨论暂不可用。', 'Discussion unavailable.')}</p>}
            </>
          )}
        </aside>
      </div>
      {open.length + verified.length > 0 && (
        <details class="progress-goals">
          <summary>
            <strong>{tx('Lean 引理', 'Lean lemmas')}</strong>
            <span>
              {tx(
                `已核验 ${verified.length} 项 · 待证 ${open.length} 项`,
                `${verified.length} verified · ${open.length} open`,
              )}
            </span>
            {open[0] && (
              <span class="progress-next">
                {tx('待证', 'Open')} · {open[0].task.id} {title(open[0].task)}
              </span>
            )}
          </summary>
          <p>
            {tx(
              '核验只针对各自的固定命题。条件归约成立时，仍需分别证明所用前提。',
              'Each check covers one fixed statement. A verified implication still needs proofs of its premises.',
            )}
          </p>
          {[...open, ...verified].map(({ task, missing, uses }) => (
            <div key={task.id} class="progress-goal">
              <strong>{task.status === 'solved' ? tx('已核验', 'Verified') : tx('待证', 'Open')}</strong>
              <a href={`${base}@lemma-${task.id.toLowerCase()}`}>
                <b>{task.id}</b> {title(task)}
              </a>
              {missing.length ? (
                <span>
                  {tx('前提待核验：', 'Unchecked premises: ')}
                  {missing.join(' · ')}
                </span>
              ) : uses ? (
                <span>{tx(`${uses} 项引用`, `Used by ${uses}`)}</span>
              ) : null}
            </div>
          ))}
        </details>
      )}
    </section>
  );
}

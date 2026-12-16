import { useEffect, useRef, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { playerLink } from './CommunityRatings';
import type { LiteratureBranch } from './goldbachSources';
import type { ProofGap } from './paperDiscussions';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  base: string;
  branches?: LiteratureBranch[];
  steps: ProofStep[];
  numbers: Map<string, number>;
  pending: ProofGap[];
  responded: ProofGap[];
  discuss: () => void;
  reply?: (id: string) => void;
};

function ReadingPrompt({
  branches,
  language,
  base,
}: Pick<Props, 'language' | 'base'> & { branches: LiteratureBranch[] }) {
  const zh = language === 'zh';
  const [index, setIndex] = useState(branches.length - 1);
  const branch = branches[index]!;
  const paper = branch.papers[0]!;
  return (
    <aside class="gap-reading">
      <div class="gap-lanes">
        <h4>{zh ? '从文献出发' : 'Start with a paper'}</h4>
        {branches.map((item, position) => (
          <button key={item.name.en} aria-pressed={position === index} onClick={() => setIndex(position)}>
            {item.name[language]} <Icon name="arrow-right" />
          </button>
        ))}
      </div>
      <div class="gap-prompt" aria-live="polite">
        <a href={`${base}@paper-${paper.id}`}>
          <Icon name="book-open" /> {paper.label[language]} · {paper.year}
        </a>
        <div class="research-prose">
          <Rich text={paper.result[language]} />
        </div>
        <h4>{zh ? `距离 ${branch.lemma} 还差哪一步？` : `What is missing for ${branch.lemma}?`}</h4>
        <div class="research-prose">
          <Rich text={paper.gap[language]} />
        </div>
        <div class="gap-actions">
          <a class="gap-primary" href={`${base}@cite-${paper.id}`}>
            <Icon name="square-pen" /> {zh ? '引用并讨论' : 'Cite and discuss'}
          </a>
          <a href={`${base}@lemma-${branch.lemma.toLowerCase()}`}>
            {zh ? `查看引理 ${branch.lemma}` : `View lemma ${branch.lemma}`} <Icon name="arrow-right" />
          </a>
        </div>
      </div>
    </aside>
  );
}

export function ProofGaps({ language, base, branches, steps, numbers, pending, responded, discuss, reply }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const panel = useRef<HTMLElement>(null);
  const [showReplies, setShowReplies] = useState<boolean>();
  const answered = !!responded.length && (!pending.length || !!showReplies);
  const entries = answered ? responded : pending;
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section class="proof-gaps" ref={panel} tabIndex={-1} aria-labelledby="gap-title">
      <header class="gap-head">
        <h3 id="gap-title">{tx('论证缺口', 'Proof gaps')}</h3>
        <a href={base}>
          <Icon name="network" /> {tx('返回研究地图', 'Back to map')}
        </a>
        <button onClick={discuss}>
          <Icon name="arrow-down" /> {tx('共证讨论', 'Discussion')}
        </button>
      </header>
      {!entries.length ? (
        <>
          <p role="status">
            {tx(
              '讨论中还没有人标注缺口。读到需要补证的推导时，可以在原帖下选择「指出缺口」。',
              'No gaps flagged yet. Use “Flag a gap” on a step that needs justification.',
            )}
          </p>
          {!!branches?.length && <ReadingPrompt language={language} base={base} branches={branches} />}
        </>
      ) : (
        <>
          <div class="gap-switch">
            <button aria-pressed={!answered} disabled={!pending.length} onClick={() => setShowReplies(false)}>
              {tx('待回应', 'Unanswered')} {pending.length}
            </button>
            <button aria-pressed={answered} disabled={!responded.length} onClick={() => setShowReplies(true)}>
              {tx('已有回应', 'With replies')} {responded.length}
            </button>
          </div>
          <p>
            {tx(
              '只统计未撤回的直接回复。有回应不代表缺口已补上。',
              'Only direct, visible replies count. A reply does not establish a proof.',
            )}
          </p>
          {entries.map(({ step, paper, replies }) => {
            const parentNumber = step.parentId && numbers.get(step.parentId);
            const parent = parentNumber && steps[parentNumber - 1];
            const latest = replies.at(-1);
            return (
              <article key={step.id} class="gap-entry">
                <div class="proof-byline">
                  <a class="proof-author" href={playerLink(step.author.id)}>
                    <bdi>{step.author.name}</bdi>
                  </a>
                  {step.taskId && <a href={`${base}@lemma-${step.taskId.toLowerCase()}`}>{step.taskId}</a>}
                  {paper && (
                    <a href={`${base}@paper-${paper.id}`}>
                      <Icon name="book-open" /> {paper.label[language]}
                    </a>
                  )}
                  <time dateTime={step.createdAt}>{new Date(step.createdAt).toLocaleDateString(language)}</time>
                </div>
                <div class="research-prose">
                  <Rich text={step.body} />
                </div>
                {parent && (
                  <div class="gap-parent">
                    {parent.body ? (
                      <a href={`${base}@${parent.id}`}>
                        <Icon name="git-branch" /> {tx('原推导', 'Parent step')} #{parentNumber} ·{' '}
                        <bdi>{parent.title || parent.author.name}</bdi>
                      </a>
                    ) : (
                      tx(`原帖 #${parentNumber} 已撤回`, `Parent #${parentNumber} was withdrawn`)
                    )}
                  </div>
                )}
                <div class="gap-actions">
                  {reply && (
                    <button class="gap-primary" onClick={() => reply(step.id)}>
                      <Icon name="corner-down-left" /> {tx('回应缺口', 'Reply')}
                    </button>
                  )}
                  <a href={`${base}@${step.id}`}>
                    {tx('查看原帖', 'View post')} #{numbers.get(step.id)}
                  </a>
                  {latest && (
                    <a href={`${base}@${latest.id}`}>
                      {tx(`${replies.length} 条回应 · 查看最新`, `Replies: ${replies.length} · View latest`)}
                      <Icon name="arrow-right" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}

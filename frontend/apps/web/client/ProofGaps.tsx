import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { researcherLink } from './ResearchProfile';
import { directionName, reviewBranchSource, subproblemSource } from './gapChecks';
import type { LiteratureBranch } from './goldbachSources';
import type { ProofGap } from './paperDiscussions';
import { reviewLink, treeLink } from './proofReviews';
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
  confirmed: ProofGap[];
  returnId?: string;
  discuss: () => void;
  reply?: (id: string) => void;
};

function ReadingPrompt({
  branches,
  language,
  base,
}: Pick<Props, 'language' | 'base'> & { branches: LiteratureBranch[] }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [index, setIndex] = useState(branches.length - 1);
  const branch = branches[index]!;
  const paper = branch.papers[0]!;
  return (
    <aside class="gap-reading">
      <div class="gap-lanes">
        <h4>{tx('从文献出发', 'Start with a paper')}</h4>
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
        <h4>{tx(`距离 ${branch.lemma} 还差哪一步？`, `What is missing for ${branch.lemma}?`)}</h4>
        <div class="research-prose">
          <Rich text={paper.gap[language]} />
        </div>
        <div class="gap-actions">
          <a class="gap-primary" href={`${base}@cite-${paper.id}`}>
            <Icon name="square-pen" /> {tx('引用并讨论', 'Cite and discuss')}
          </a>
          <a href={`${base}@lemma-${branch.lemma.toLowerCase()}`}>
            {tx(`查看引理 ${branch.lemma}`, `View lemma ${branch.lemma}`)} <Icon name="arrow-right" />
          </a>
        </div>
      </div>
    </aside>
  );
}

type LeadProps = Pick<Props, 'language' | 'base' | 'numbers'> & {
  gap: ProofGap;
  byId: ReadonlyMap<string, ProofStep>;
  parent?: ProofStep;
  source: (step: ProofStep) => ComponentChildren;
  children: ComponentChildren;
};

export function ProofGapLead({ language, base, numbers, gap, byId, parent, source, children }: LeadProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { step, paper } = gap;
  const branch = step.reviewBranch;
  const question = step.subproblem || branch;
  const origin = branch ? reviewBranchSource(step, byId) : subproblemSource(step, byId);
  const premise = step.subproblem && byId.get(step.subproblem.premiseId);
  const [expanded, setExpanded] = useState(false);
  const long = parent && (parent.body.length > 320 || parent.body.split('\n').length > 6);
  const author = (entry: ProofStep) => (
    <a href={researcherLink(entry.author.id)}>
      <bdi>{entry.author.name}</bdi>
    </a>
  );
  return (
    <div class="gap-spread">
      <article class="gap-question">
        <div class="gap-credit">
          <h2>
            {branch
              ? directionName(branch.direction, language)
              : question
                ? tx('研究子问题', 'Research question')
                : tx('论证缺口', 'Proof gap')}{' '}
            #{numbers.get(step.id)}
          </h2>
          {author(step)}
          <time dateTime={step.createdAt}>{new Date(step.createdAt).toLocaleDateString(language)}</time>
        </div>
        {question && step.title && (
          <h3 class="subproblem-title">
            <Rich inline text={step.title} />
          </h3>
        )}
        <div class="research-prose">
          <Rich text={step.body} />
        </div>
        {!paper && source(step)}
        <div class="gap-credit">
          {step.taskId && <a href={`${base}@lemma-${step.taskId.toLowerCase()}`}>{step.taskId}</a>}
          {paper && (
            <a href={`${base}@paper-${paper.id}`}>
              <Icon name="book-open" /> {paper.label[language]} · {paper.year}
            </a>
          )}
          <a href={`${base}@${step.id}`}>
            {tx('查看原帖', 'View post')} <Icon name="arrow-up-right" />
          </a>
        </div>
        {children}
      </article>
      <aside class="gap-context">
        {question ? (
          <>
            <div class="gap-credit">
              <h2>
                {branch
                  ? tx('联合复核 · 条件 ', 'Joint review · Condition ') + (branch.condition + 1)
                  : tx('分歧来自哪里？', 'Origin of the question')}
              </h2>
              {origin?.state === 'current' && (
                <a href={researcherLink(origin.author.id)}>
                  <bdi>{origin.author.name}</bdi>
                </a>
              )}
            </div>
            <div class="research-prose">
              {origin?.state === 'current' ? (
                <Rich text={origin.condition} />
              ) : origin?.state === 'stale' ? (
                branch ? (
                  tx(
                    '原复核已结束，或推导、意见已有变化。此分支可继续独立讨论。',
                    'The review ended or its argument or finding changed. This branch remains open for discussion.',
                  )
                ) : (
                  tx(
                    '原推导或前提已有变化。子问题保留原陈述，供独立讨论。',
                    'The argument or its premises changed. The question remains open for independent discussion.',
                  )
                )
              ) : (
                tx(
                  '原分歧已不可见。子问题仍可独立讨论。',
                  'The original concern is unavailable. The question can still be discussed independently.',
                )
              )}
            </div>
            <nav class="subproblem-sources" aria-label={tx('回到原讨论', 'Back to the discussion')}>
              {parent?.body ? (
                <a href={branch ? base + '@' + parent.id : reviewLink(base, 'all', parent.id)}>
                  {branch ? tx('原文', 'Original post') : tx('原推导与评议', 'Argument and reviews')} #
                  {numbers.get(parent.id)} ↗
                </a>
              ) : (
                <span>{tx('原推导不可用', 'Argument unavailable')}</span>
              )}
              {branch ? (
                origin?.state === 'current' &&
                parent && (
                  <>
                    <a href={base + '@collaboration-' + parent.id + '/' + step.id}>
                      {tx('返回联合复核', 'Return to joint review')} ↗
                    </a>
                    <a href={base + '@' + branch.findingId}>
                      {tx('复核意见', 'Review finding')} #{numbers.get(branch.findingId)} ↗
                    </a>
                  </>
                )
              ) : premise?.body ? (
                <a href={reviewLink(base, 'all', premise.id)}>
                  {tx('所引前提', 'Cited premise')} #{numbers.get(premise.id)} ↗
                </a>
              ) : (
                <span>{tx('所引前提不可用', 'Premise unavailable')}</span>
              )}
              {parent?.supersededBy && byId.get(parent.supersededBy)?.body && (
                <a href={reviewLink(base, 'all', parent.supersededBy)}>
                  {tx('最新推导', 'Latest argument')} #{numbers.get(parent.supersededBy)} ↗
                </a>
              )}
            </nav>
          </>
        ) : (
          <>
            <div class="gap-credit">
              <h2>{tx('原推导', 'Parent step')}</h2>
              {parent?.body && (
                <>
                  <a href={`${base}@${parent.id}`}>
                    #{numbers.get(parent.id)} <Icon name="arrow-up-right" />
                  </a>
                  {author(parent)}
                </>
              )}
            </div>
            {parent?.body ? (
              <>
                {parent.title && <h3>{parent.title}</h3>}
                <div class="research-prose" id="gap-parent-body" data-collapsed={long && !expanded}>
                  <Rich text={parent.body} />
                </div>
                {long && (
                  <button
                    class="community-link"
                    aria-controls="gap-parent-body"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? tx('收起推导', 'Show less') : tx('展开完整推导', 'Read full argument')}
                    <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
                  </button>
                )}
                {source(parent)}
                {parent.kind === 'gap' && (
                  <a class="community-link" href={`${base}@gap-${parent.id}`}>
                    {tx('查看上一级缺口', 'Open parent gap')} <Icon name="arrow-right" />
                  </a>
                )}
              </>
            ) : (
              <p>
                {parent
                  ? tx('原推导已撤回。', 'The parent step was withdrawn.')
                  : tx('找不到原推导。', 'Parent step unavailable.')}
              </p>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

type DecisionProps = {
  language: 'zh' | 'en';
  gap: ProofStep;
  reply: ProofStep;
  number: number;
  busy: boolean;
  error: string;
  identity: ComponentChildren;
  write: (data: Record<string, unknown>, publishing?: boolean) => Promise<boolean | undefined>;
};

export function GapDecision({ language, gap, reply, number, busy, error, identity, write }: DecisionProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [reason, setReason] = useState<string>();
  const [undo, setUndo] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const decision = gap.gapResolution;
  if (decision) {
    if (decision.replyId !== reply.id) return null;
    return (
      <div class="gap-decision" role="status">
        <div class="gap-credit">
          <strong>{tx('提出者已确认这条回应', 'Reply confirmed by the questioner')}</strong>
          <bdi>{decision.author.name}</bdi>
          <time dateTime={decision.createdAt}>{new Date(decision.createdAt).toLocaleDateString(language)}</time>
        </div>
        <div class="research-prose">
          <Rich text={decision.body} />
        </div>
        <p>
          {tx(
            '只针对这条疑问，不代表整段推导已获证明。',
            'This addresses the question only. It does not verify the argument.',
          )}
        </p>
        {gap.canWithdraw && (
          <div class="proof-actions">
            {undo === decision.id ? (
              <>
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (await write({ action: 'reopenGap', id: gap.id, resolutionId: decision.id })) setUndo('');
                  }}
                >
                  {gap.reviewBranch || gap.subproblem
                    ? tx('撤销确认并继续讨论', 'Remove confirmation and resume discussion')
                    : tx('撤销确认并重开缺口', 'Remove confirmation and reopen')}
                </button>
                <button disabled={busy} onClick={() => setUndo('')}>
                  {tx('取消', 'Cancel')}
                </button>
                {error && <span role="alert">{error}</span>}
              </>
            ) : (
              <button disabled={busy} onClick={() => setUndo(decision.id)}>
                {gap.subproblem || gap.reviewBranch
                  ? tx('重新讨论子问题', 'Reopen question')
                  : tx('重新打开缺口', 'Reopen gap')}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  if (!gap.mine || reply.kind === 'gap') return null;
  if (reason === undefined)
    return (
      <button
        class="community-link gap-confirm"
        disabled={busy}
        onClick={() => {
          setReason('');
          requestAnimationFrame(() => input.current?.focus());
        }}
      >
        {tx(`确认回应 #${number} 解答了疑问`, `Confirm reply #${number} addresses the question`)}
      </button>
    );
  return (
    <form
      class="gap-decision research-form"
      onSubmit={async event => {
        event.preventDefault();
        if (reason.trim() && (await write({ action: 'resolveGap', id: gap.id, replyId: reply.id, body: reason }, true)))
          setReason(undefined);
      }}
    >
      <fieldset disabled={busy}>
        <label>
          {gap.subproblem || gap.reviewBranch
            ? tx('这条回应解答了哪个条件？', 'What does this reply establish?')
            : tx(`回应 #${number} 补上了哪一步？`, `Which step does reply #${number} supply?`)}
          <textarea
            ref={input}
            rows={3}
            maxLength={2000}
            required
            value={reason}
            placeholder={tx(
              '说明补充的条件或推理，可用 $…$ 写公式。',
              'Describe the condition or argument. Use $…$ for formulas.',
            )}
            onInput={event => setReason(event.currentTarget.value)}
          />
        </label>
        {identity}
        {reason.includes('$') && (
          <div class="research-prose">
            <Rich text={reason} />
          </div>
        )}
        <p>
          {tx(
            '理由将公开署名。这条回应被修订或撤回时，确认会自动失效。',
            'Your signed reason will be public. Revising or withdrawing this reply clears the confirmation.',
          )}
        </p>
        {error && <span role="alert">{error}</span>}
        <div class="gap-actions">
          <button class="gap-primary" disabled={!reason.trim()}>
            {tx('发布确认', 'Publish confirmation')}
          </button>
          <button type="button" onClick={() => setReason(undefined)}>
            {tx('取消', 'Cancel')}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export function ProofGaps({
  language,
  base,
  branches,
  steps,
  numbers,
  pending,
  responded,
  confirmed,
  returnId,
  discuss,
  reply,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const panel = useRef<HTMLElement>(null);
  const groups = [
    { label: tx('待回应', 'Unanswered'), entries: pending },
    { label: tx('回应待确认', 'Awaiting confirmation'), entries: responded },
    { label: tx('提出者已确认', 'Confirmed by questioner'), entries: confirmed },
  ];
  const [choice, setChoice] = useState(() =>
    groups.findIndex(group => group.entries.some(gap => gap.step.id === returnId)),
  );
  const active = groups[choice]?.entries.length ? choice : groups.findIndex(group => group.entries.length);
  const entries = groups[active]?.entries ?? [];
  useEffect(() => {
    const entry = returnId && panel.current?.querySelector<HTMLElement>(`[data-gap="${returnId}"]`);
    if (entry) {
      entry.focus({ preventScroll: true });
      entry.scrollIntoView({ block: 'center' });
    } else panel.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section class="proof-gaps" ref={panel} tabIndex={-1} aria-labelledby="gap-title">
      <header class="gap-head">
        <h3 id="gap-title">{tx('论证缺口', 'Proof gaps')}</h3>
        <a href={treeLink(base)}>
          <Icon name="git-branch" /> {tx('研究问题树', 'Question tree')}
        </a>
        <a href={`${base}@desk`}>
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
            {groups.map((group, index) => (
              <button
                key={index}
                aria-pressed={active === index}
                disabled={!group.entries.length}
                onClick={() => setChoice(index)}
              >
                {group.label} {group.entries.length}
              </button>
            ))}
          </div>
          <p>
            {tx(
              '只计当前版的直接回应。提出者的确认仅针对这条疑问，不代表证明成立。',
              'Only current direct replies count. Confirmation by the questioner does not establish a proof.',
            )}
          </p>
          {entries.map(({ step, paper, replies }) => {
            const parentNumber = step.parentId && numbers.get(step.parentId);
            const parent = parentNumber && steps[parentNumber - 1];
            const latest = replies.at(-1);
            return (
              <article key={step.id} class="gap-entry">
                <div class="proof-byline">
                  {step.reviewBranch ? (
                    <strong>{directionName(step.reviewBranch.direction, language)}</strong>
                  ) : (
                    step.subproblem && <strong>{tx('研究子问题', 'Research question')}</strong>
                  )}
                  <a class="proof-author" href={researcherLink(step.author.id)}>
                    <bdi>{step.author.name}</bdi>
                  </a>
                  {step.taskId && <a href={`${base}@lemma-${step.taskId.toLowerCase()}`}>{step.taskId}</a>}
                  {paper && (
                    <a href={`${base}@paper-${paper.id}`}>
                      <Icon name="book-open" /> {paper.label[language]}
                    </a>
                  )}
                  <time dateTime={step.createdAt}>{new Date(step.createdAt).toLocaleDateString(language)}</time>
                  {step.check && (
                    <a href={`${base}@gap-${step.id}`}>
                      {tx('复核邀请中', 'Check requested')} ·{' '}
                      {tx(`${step.check.participants.length} 人认领`, `Checking: ${step.check.participants.length}`)}
                    </a>
                  )}
                </div>
                {(step.subproblem || step.reviewBranch) && step.title && (
                  <h4>
                    <a href={`${base}@gap-${step.id}`}>
                      <Rich inline text={step.title} />
                    </a>
                  </h4>
                )}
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
                  <a class="gap-primary" data-gap={step.id} href={`${base}@gap-${step.id}`}>
                    {tx(
                      `查看讨论 · ${replies.length} 条回应`,
                      `Discussion · ${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`,
                    )}
                    <Icon name="arrow-right" />
                  </a>
                  {reply && (
                    <button onClick={() => reply(step.id)}>
                      <Icon name="corner-down-left" />{' '}
                      {step.subproblem || step.reviewBranch ? tx('回应子问题', 'Reply') : tx('回应缺口', 'Reply')}
                    </button>
                  )}
                  {step.gapResolution ? (
                    <a href={`${base}@${step.gapResolution.replyId}`}>
                      {tx('已确认回应', 'Confirmed reply')} #{numbers.get(step.gapResolution.replyId)}
                    </a>
                  ) : (
                    latest && (
                      <a href={`${base}@${latest.id}`}>
                        {tx('最新回应', 'Latest reply')} #{numbers.get(latest.id)}
                      </a>
                    )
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

import { useEffect, useRef, useState } from 'preact/hooks';
import { locateProofQuote } from './proofDelta';
import {
  independentReader,
  paperTurn,
  type PaperThread,
  type ResearchEntry,
  type StudyGroup,
  type TeamLemma,
} from '../communityTypes';
import { comparisonHash } from './questionTrail';
import { proofQuote } from '../shared';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { SelectableProse, type Passage } from './SelectableProse';

type Props = {
  target: PaperThread['target'];
  section: number;
  version: number;
  text: string;
  writer: ResearchEntry['author'];
  threads: PaperThread[];
  language: 'zh' | 'en';
  mine?: string;
  disabled: boolean;
  generation: number;
  boardGeneration: number;
  send: (change: Record<string, unknown>) => Promise<boolean>;
  versions?: readonly { body: string }[];
  review?: { base: string; lemma: TeamLemma; members: StudyGroup['members'] };
  initialThread?: number;
  onWriting?: (writing: boolean) => void;
  onThread?: (number?: number) => void;
};
type Action = 'ask' | PaperThread['replies'][number]['kind'];
type Draft = {
  kind: Action;
  number?: number;
  passage?: Passage;
  quote?: string;
  version: number;
  generation: number;
  boardGeneration: number;
  body: string;
};

export function PaperReview({
  target,
  section,
  version,
  text,
  writer,
  threads,
  language,
  mine,
  disabled,
  generation,
  boardGeneration,
  send,
  versions,
  review,
  initialThread,
  onWriting,
  onThread,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const entries = threads.filter(thread => thread.target === target && thread.section === section);
  const open = entries.filter(thread => thread.replies.at(-1)?.kind !== 'resolve');
  const [candidate, setCandidate] = useState<Passage>();
  const [draft, setDraft] = useState<Draft>();
  const [active, setActive] = useState(initialThread);
  const focusThread = (number?: number) => {
    setActive(number);
    onThread?.(number);
  };
  useEffect(() => {
    if (!initialThread) return;
    const trigger = document.querySelector<HTMLElement>(
      '.lemma-annotations [data-thread="' + initialThread + '"] .thread-toggle',
    );
    trigger?.focus({ preventScroll: true });
    trigger?.scrollIntoView({ block: 'center' });
  }, [initialThread]);
  const [error, setError] = useState('');
  const prose = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const selected = entries.find(thread => thread.number === active);
  const original = selected && versions?.[selected.version - 1]?.body;
  const located =
    selected &&
    (selected.version === version ? selected : original && locateProofQuote(original, text, selected.quote));
  const marked = draft?.passage ? (draft.version === version ? draft.passage : undefined) : located || undefined;
  const quote = candidate && proofQuote(text, candidate);
  const editable = !disabled && !draft && !!mine && writer.id !== mine;
  const labels = {
    ask: tx('提出问题', 'Ask a question'),
    answer: tx('作者回应', 'Author response'),
    followup: tx('继续追问', 'Follow up'),
    resolve: tx('确认解决', 'Confirm resolution'),
    consult: tx('请第三方复核', 'Request independent review'),
    support: tx('支持回应', 'Support response'),
    dispute: tx('仍有缺口', 'Gap remains'),
    withdraw: tx('撤回复核请求', 'Withdraw request'),
  };
  const hints = {
    ask: tx('指出需要补充的假设、估计或推导。', 'Which assumption or step needs clarification?'),
    answer: tx('说明推导依据，或指出新版修订的位置。', 'Explain the argument or refer to your revision.'),
    followup: tx('还有哪一步需要解释？', 'What still needs clarification?'),
    resolve: tx('写下你核对过的条件或推导。', 'Which assumptions or steps did you verify?'),
    consult: tx('请指出希望另一位组员独立核对的步骤。', 'Which step needs an independent check?'),
    support: tx('说明你核对的假设与推导。', 'Explain which assumptions and steps you verified.'),
    dispute: tx('指出仍未解决的条件或推导缺口。', 'Which assumption or step is still missing?'),
    withdraw: tx('说明撤回原因，批注会回到你手中。', 'Explain why you are withdrawing the request.'),
  };
  const begin = (kind: Action, number?: number, passage?: Passage) => {
    const excerpt = passage && proofQuote(text, passage);
    if (passage && (!excerpt || excerpt.length > 1000)) {
      setError(tx('请在同一段内选取不超过 1000 个字符。', 'Select up to 1,000 characters in one paragraph.'));
      return;
    }
    setDraft({ kind, number, passage, quote: excerpt, version, generation, boardGeneration, body: '' });
    onWriting?.(true);
    focusThread(number);
    setError('');
    setCandidate(undefined);
    window.getSelection()?.removeAllRanges();
    requestAnimationFrame(() => field.current?.focus());
  };
  const stale = !!draft && (draft.generation !== generation || draft.boardGeneration !== boardGeneration);
  const canContinue =
    selected &&
    draft &&
    (draft.kind === 'answer'
      ? paperTurn(selected, version) === 'answer'
      : (draft.kind === 'resolve' || draft.kind === 'followup') && paperTurn(selected, version) === 'verify');
  const compose = draft && (
    <form
      class="paper-compose thread-compose"
      onSubmit={async event => {
        event.preventDefault();
        if (disabled || stale || !draft.body.trim()) return;
        const change = draft.passage
          ? {
              kind: 'ask',
              target,
              section,
              version,
              start: draft.passage.start,
              end: draft.passage.end,
              quote: draft.quote,
              body: draft.body,
            }
          : { kind: draft.kind, number: draft.number, body: draft.body };
        if (await send(change)) {
          focusThread(draft.number ?? threads.length + 1);
          onWriting?.(false);
          setDraft(undefined);
          setError('');
        } else
          setError(
            tx(
              '未能保存。请核对最新稿件，输入已保留。',
              'Could not save. Check the current draft. Your text has been kept.',
            ),
          );
      }}
    >
      {draft.quote && (
        <blockquote>
          <Rich text={draft.quote} />
        </blockquote>
      )}
      <label>
        {labels[draft.kind]} · v{draft.version}
        <textarea
          rows={3}
          required
          ref={field}
          disabled={disabled}
          value={draft.body}
          maxLength={2000}
          placeholder={hints[draft.kind]}
          onInput={event => setDraft({ ...draft, body: event.currentTarget.value })}
        />
      </label>
      {draft.body.includes('$') && (
        <div class="paper-preview">
          <Rich text={draft.body} />
        </div>
      )}
      {stale && (
        <p role="alert">
          {tx(
            '稿件或评议已更新。请保留输入并核对新版。',
            'The draft or discussion changed. Keep your text and review the new version.',
          )}
        </p>
      )}
      <footer>
        <button
          type="button"
          class="community-link"
          disabled={disabled}
          onClick={() => {
            setDraft(undefined);
            onWriting?.(false);
            setError('');
          }}
        >
          {tx('取消', 'Cancel')}
        </button>
        {stale && draft.version === version && (!draft.number || canContinue) ? (
          <button
            class="button"
            type="button"
            disabled={disabled}
            onClick={() => setDraft({ ...draft, generation, boardGeneration })}
          >
            {tx('保留输入，基于新版继续', 'Keep my text and continue')}
          </button>
        ) : (
          <button class="button primary thread-send" disabled={disabled || stale || !draft.body.trim()}>
            {draft.kind === 'answer' ? tx('提交回应', 'Send response') : labels[draft.kind]}
          </button>
        )}
      </footer>
    </form>
  );
  return (
    <div class="paper-passage" data-target={target} data-open={open.length || undefined} tabIndex={-1}>
      {target === 'lemma' && (
        <div class="annotation-byline">
          <b>
            v{version} · <bdi>{writer.name}</bdi>
          </b>
          <span>
            {writer.id === mine
              ? tx('组员可在原文上提问', 'Collaborators can annotate this proof')
              : tx('点击公式或选中一段推导提问', 'Click a formula or select a passage to ask')}
          </span>
        </div>
      )}
      <div class={'paper-body' + (target === 'proof' ? ' paper-proof' : '')}>
        {target === 'proof' && <strong>{tx('证明', 'Proof')}</strong>}
        <SelectableProse
          {...{ text, language, editable, prose, candidate, setCandidate }}
          className="paper-select"
          selected={marked}
          begin={range => begin('ask', undefined, range)}
        />
      </div>
      {editable &&
        candidate &&
        (quote && quote.length <= 1000 ? (
          <button
            class="button primary thread-ask"
            type="button"
            onMouseDown={event => event.preventDefault()}
            onClick={() => begin('ask', undefined, candidate)}
          >
            <Icon name="message-circle-question" />
            {tx('就选段提问', 'Ask about selection')}
          </button>
        ) : (
          <p role="status">
            {tx('请在同一段内选取不超过 1000 个字符。', 'Select up to 1,000 characters in one paragraph.')}
          </p>
        ))}
      {draft?.kind === 'ask' && compose}
      {error && <p role="alert">{error}</p>}
      {entries.map(thread => {
        const last = thread.replies.at(-1);
        const turn = paperTurn(thread, version);
        const closed = turn === 'closed';
        const answered = turn === 'verify';
        const requested = turn === 'independent';
        const readers = review?.members.filter(member => independentReader(thread, review.lemma, member.id)) ?? [];
        const independent = requested && readers.some(member => member.mine);
        const canConsult = answered && last?.kind === 'answer' && !!readers.length && thread.replies.length <= 18;
        const expanded = active === thread.number;
        const check = answered && writer.id !== mine && thread.author.id === mine;
        const pending = check || (turn === 'answer' && mine === writer.id);
        const state = requested
          ? independent
            ? tx('待我独立复核', 'Your independent review')
            : tx('待第三方复核', 'Independent review')
          : closed
            ? tx('已解决', 'Resolved')
            : answered
              ? check
                ? tx('待我复核', 'Your review')
                : tx('待复核', 'In review')
              : pending
                ? tx('待我回应', 'Your response')
                : tx('待回应', 'Awaiting response');
        return (
          <section
            key={thread.number}
            class="paper-discussion"
            data-thread={thread.number}
            data-state={requested ? 'independent' : closed ? 'resolved' : answered ? 'review' : 'open'}
          >
            <button
              type="button"
              class="thread-toggle"
              aria-expanded={expanded}
              disabled={!!draft}
              onClick={() => focusThread(expanded ? undefined : thread.number)}
            >
              <Icon name={closed ? 'circle-check' : 'message-square-text'} />
              <b>{state}</b>
              <span>
                <bdi>{thread.author.name}</bdi> ·{' '}
                {expanded && target === 'lemma' ? (
                  tx(`批注 #${thread.number} · v${thread.version}`, `Annotation #${thread.number} · v${thread.version}`)
                ) : (
                  <Rich text={thread.body} inline />
                )}
              </span>
              <Icon name={expanded ? 'arrow-up' : 'arrow-down'} />
            </button>
            {expanded && (
              <div class="thread-record">
                {review && version > thread.version && !draft && (
                  <a
                    class="thread-revision"
                    href={comparisonHash(review.base, { section, from: thread.version, to: version })}
                  >
                    <Icon name="git-compare" />
                    {tx('核对修订', 'Compare revision')} · v{thread.version} → v{version}
                  </a>
                )}
                <blockquote>
                  <small>
                    {tx('原文', 'Original')} v{thread.version}
                    {thread.version !== version && tx(` · 当前版本 v${version}`, ` · Now v${version}`)}
                    {target === 'lemma' &&
                      thread.version !== version &&
                      (located
                        ? tx(' · 已在新版定位', ' · Located in revision')
                        : tx(' · 仅显示原引文', ' · Original quote only'))}
                  </small>
                  <Rich text={thread.quote} />
                </blockquote>
                {[{ ...thread, kind: 'ask' as const }, ...thread.replies].map((item, index) => (
                  <div key={index} class="thread-event">
                    <small>
                      <bdi>{item.author.name}</bdi>
                      {item.kind === 'resolve' ? tx('复核通过', 'Verified') : labels[item.kind]} · v{item.version}
                      <time dateTime={item.createdAt}>
                        {new Date(item.createdAt).toLocaleString(language, { dateStyle: 'short', timeStyle: 'short' })}
                      </time>
                    </small>
                    <div>
                      <Rich text={item.body} />
                    </div>
                  </div>
                ))}
                {requested && (
                  <div class="independent-call">
                    <Icon name="shield-check" />
                    <span>
                      {independent
                        ? tx(
                            '请独立核对这一步。你的意见将交由提问者确认。',
                            'Check this step independently. The questioner makes the final decision.',
                          )
                        : readers.length
                          ? tx(
                              '等待未参与撰写的组员给出独立意见。',
                              'Waiting for an independent group member to respond.',
                            )
                          : tx(
                              '目前没有符合条件的组员，提问者可撤回请求。',
                              'No eligible member is available. The questioner can withdraw the request.',
                            )}
                    </span>
                  </div>
                )}
                {draft?.number === thread.number ? (
                  compose
                ) : requested ? (
                  <div class="thread-actions">
                    {independent &&
                      (['dispute', 'support'] as const).map(kind => (
                        <button
                          type="button"
                          key={kind}
                          data-opinion={kind}
                          class={kind === 'support' ? 'button primary' : 'community-link'}
                          disabled={disabled || !!draft}
                          onClick={() => begin(kind, thread.number)}
                        >
                          {labels[kind]}
                        </button>
                      ))}
                    {thread.author.id === mine && (
                      <button
                        type="button"
                        class="community-link thread-withdraw"
                        disabled={disabled || !!draft}
                        onClick={() => begin('withdraw', thread.number)}
                      >
                        {labels.withdraw}
                      </button>
                    )}
                  </div>
                ) : (
                  pending && (
                    <div class="thread-actions">
                      {check ? (
                        <>
                          {canConsult && (
                            <button
                              type="button"
                              disabled={disabled || !!draft}
                              class="community-link thread-consult"
                              onClick={() => begin('consult', thread.number)}
                            >
                              <Icon name="users" />
                              {labels.consult}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={disabled}
                            class="community-link thread-followup"
                            onClick={() => begin('followup', thread.number)}
                          >
                            {labels.followup}
                          </button>
                          <button
                            type="button"
                            disabled={disabled}
                            class="button primary thread-resolve"
                            onClick={() => begin('resolve', thread.number)}
                          >
                            <Icon name="check" />
                            {labels.resolve}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled}
                          class="button primary thread-answer"
                          onClick={() => begin('answer', thread.number)}
                        >
                          {tx('回应问题', 'Respond')}
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

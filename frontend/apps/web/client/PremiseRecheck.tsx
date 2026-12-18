import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { PremiseCheck, PremiseIssue, PremiseReply, ProofStep } from '../communityTypes';
import { currentPremiseCheck, premiseCheckSource, premiseIssues } from '../shared';
import { bulletinDigest } from './bulletinModel';
import type { ProofGap } from './paperDiscussions';
import { PremiseReplyForm } from './PremiseReplyForm';
import type { proofDependencies } from './proofGraph';
import { reviewLink } from './proofReviews';
import { Rich } from './richText';
import { SubproblemForm } from './SubproblemForm';

type Props = {
  step: ProofStep;
  language: 'zh' | 'en';
  base: string;
  graph: ReturnType<typeof proofDependencies>;
  subproblems?: ReadonlyMap<string, ProofGap>;
  numbers: Map<string, number>;
  signed: boolean;
  busy: boolean;
  editing: boolean;
  revise: ComponentChildren;
  identity: ComponentChildren;
  write: (data: Record<string, unknown>, publishing?: boolean) => Promise<boolean | undefined>;
  refresh: () => void;
};

export function PremiseRecheck({
  step,
  language,
  base,
  graph,
  subproblems,
  numbers,
  signed,
  busy,
  editing,
  revise,
  identity,
  write,
  refresh,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [draft, setDraft] = useState<{ source: string; body: string }>();
  const [confirm, setConfirm] = useState('');
  const [responding, setResponding] = useState<string>();
  const [question, setQuestion] = useState<{ checkId: string; replyId: string }>();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const history = step.premiseChecks ?? [];
  const issues = graph.affected.has(step.id) ? premiseIssues(step, graph.byId) : [];
  if (!history.length && !issues.length && !draft && !responding && !question) return <>{revise}</>;
  const current = !step.supersededBy && currentPremiseCheck(step, issues);
  const concern =
    question && current && current.id === question.checkId && !subproblems?.has(question.replyId)
      ? current.replies?.find(reply => reply.id === question.replyId && reply.verdict === 'concern')
      : undefined;
  const source = premiseCheckSource(step, issues);
  const changed = draft && source !== draft.source;
  const mine = signed && step.mine && !step.supersededBy && !editing;
  const locked = busy || sending;
  const describe = (issue: PremiseIssue) => {
    const { id, direct, state, latest } = issue;
    const label = {
      unavailable: tx('不可用', 'Unavailable'),
      withdrawn: tx('已撤回', 'Withdrawn'),
      outdated: tx('已修订', 'Revised'),
      disputed: tx('有异议', 'Challenged'),
    }[state];
    const number = '#' + (numbers.get(id) ?? '?');
    return (
      <span key={id}>
        {direct ? tx('直接引用', 'Direct:') : tx('间接依赖', 'Indirect:')}{' '}
        {graph.byId.get(id)?.body ? <a href={reviewLink(base, 'all', id)}>{number}</a> : number} {label}
        {latest && graph.byId.get(latest)?.body && (
          <a href={reviewLink(base, 'all', latest)}> → #{numbers.get(latest)}</a>
        )}
      </span>
    );
  };
  const withdraw = (note?: PremiseCheck, reply?: PremiseReply) => {
    if (!signed || editing || (reply ? !reply.canWithdraw : !step.canWithdraw) || (!note && !mine)) return null;
    const id = reply?.id ?? note?.id ?? step.id;
    if (confirm !== id)
      return (
        <button type="button" class="community-link" disabled={locked} onClick={() => setConfirm(id)}>
          {reply
            ? tx('撤回回应', 'Withdraw response')
            : note
              ? tx('撤回说明', 'Withdraw note')
              : tx('撤回此版推导', 'Withdraw this version')}
        </button>
      );
    return (
      <div class="proof-actions">
        <span>
          {reply
            ? tx('撤回这条同行回应？', 'Withdraw this peer response?')
            : note
              ? tx('撤回说明及其同行回应？', 'Withdraw this note and its peer responses?')
              : tx('撤回后，本版正文和评议将不再公开。', 'This version and its reviews will no longer be public.')}
        </span>
        <button
          type="button"
          disabled={locked}
          onClick={async () => {
            const action =
              reply && note
                ? { action: 'withdrawPremiseReply', checkId: note.id, replyId: reply.id }
                : note
                  ? { action: 'withdrawPremiseCheck', checkId: note.id }
                  : { action: 'withdraw' };
            if (await write({ ...action, id: step.id })) setConfirm('');
          }}
        >
          {tx('确认撤回', 'Confirm withdrawal')}
        </button>
        <button type="button" disabled={locked} onClick={() => setConfirm('')}>
          {tx('取消', 'Cancel')}
        </button>
      </div>
    );
  };
  const questionAction = (note: PremiseCheck, reply: PremiseReply) => {
    if (reply.verdict !== 'concern' || !reply.condition) return null;
    const linked = subproblems?.get(reply.id);
    if (linked)
      return (
        <a class="subproblem-link" href={`${base}@gap-${linked.step.id}`}>
          {tx('研究子问题', 'Research question')} · <Rich inline text={linked.step.title ?? ''} />
          {' · '}
          {tx(`${linked.replies.length} 条回应`, `Replies: ${linked.replies.length}`)}
          {linked.step.gapResolution && tx(' · 提出者已确认回应', ' · Reply confirmed by questioner')} →
        </a>
      );
    if (note !== current || !signed || editing || question || responding || draft) return null;
    return (
      <button
        type="button"
        class="community-link"
        disabled={locked}
        onClick={() => {
          setConfirm('');
          setQuestion({ checkId: note.id, replyId: reply.id });
        }}
      >
        {tx('提为研究子问题', 'Open a research question')}
      </button>
    );
  };
  const record = (note: PremiseCheck) => (
    <article key={note.id}>
      <bdi>{note.author.name}</bdi> · <time dateTime={note.createdAt}>{note.createdAt.slice(0, 10)}</time>
      <div class="research-prose">
        <Rich text={note.body} />
      </div>
      {note !== current && <div class="recheck-sources">{note.issues.map(describe)}</div>}
      {!!note.replies?.length && (
        <section class="premise-replies" aria-label={tx('同行回应', 'Peer responses')}>
          {note.replies
            .slice()
            .sort((left, right) => Number(right.verdict === 'concern') - Number(left.verdict === 'concern'))
            .map(reply => (
              <details key={reply.id} data-verdict={reply.verdict}>
                <summary>
                  <strong>
                    #{numbers.get(reply.premiseId) ?? '?'} ·{' '}
                    {reply.verdict === 'concern' ? tx('仍有分歧', 'Still in dispute') : tx('认可说明', 'Agrees')}
                  </strong>
                  {reply.condition && (
                    <>
                      {' '}
                      · <Rich inline text={reply.condition} />
                    </>
                  )}
                  {' · '}
                  <bdi>{reply.author.name}</bdi>
                </summary>
                <div class="research-prose">
                  <Rich text={reply.body} />
                </div>
                <time dateTime={reply.createdAt}>{reply.createdAt.slice(0, 10)}</time> {questionAction(note, reply)}{' '}
                {!responding && !question && withdraw(note, reply)}
              </details>
            ))}
        </section>
      )}
      {!draft && !responding && !question && withdraw(note)}
    </article>
  );
  const publish = async () => {
    if (!draft?.body.trim() || changed || locked || !mine || !issues.length || current) return;
    setSending(true);
    setFailed(false);
    try {
      const digest = await bulletinDigest(draft.source);
      if (await write({ action: 'checkPremises', id: step.id, body: draft.body, source: digest })) setDraft(undefined);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };
  const earlier = history.filter(note => note !== current);
  return (
    <section class="premise-recheck" aria-label={tx('前提复核', 'Premise check')}>
      <strong>
        {current ? tx('作者复核后认为此步仍成立', 'The author maintains this step') : tx('前提复核', 'Premise check')}
      </strong>
      {!!issues.length && !step.supersededBy && <div class="recheck-sources">{issues.map(describe)}</div>}
      {current && record(current)}
      {question ? (
        <SubproblemForm
          {...{ language, concern, identity, refresh }}
          disabled={locked || editing || !signed}
          publish={data => write({ action: 'createSubproblem', id: step.id, ...question, ...data }, true)}
          cancel={() => setQuestion(undefined)}
        />
      ) : responding ? (
        <PremiseReplyForm
          {...{ language, numbers, identity, refresh }}
          note={current || undefined}
          checkId={responding}
          disabled={locked || editing || !signed || step.mine}
          publish={data => write({ action: 'replyPremiseCheck', id: step.id, checkId: responding, ...data }, true)}
          cancel={() => setResponding(undefined)}
        />
      ) : (
        current &&
        signed &&
        !step.mine &&
        !editing &&
        current.issues.some(issue => !current.replies?.some(reply => reply.mine && reply.premiseId === issue.id)) && (
          <button
            type="button"
            class="community-link"
            disabled={locked}
            onClick={() => {
              setConfirm('');
              setResponding(current.id);
            }}
          >
            {tx('回应作者说明', 'Respond to author note')}
          </button>
        )
      )}
      {!!earlier.length && (
        <details>
          <summary>
            {tx('以往的作者说明', 'Earlier author notes')} · {earlier.length}
          </summary>
          {earlier.slice().reverse().map(record)}
        </details>
      )}
      {(mine || current) && !!issues.length && (
        <p>
          {tx(
            '作者说明不改变同行评议，也不代表形式化验证通过。',
            'An author note does not resolve peer objections or certify a formal proof.',
          )}
        </p>
      )}
      {draft ? (
        <form
          class="research-form proof-editor"
          onSubmit={event => {
            event.preventDefault();
            void publish();
          }}
        >
          <fieldset disabled={locked}>
            <label>
              {tx('说明此步为何仍成立（公开署名）', 'Explain why this step still holds (public, signed)')}
              <textarea
                required
                maxLength={2000}
                rows={4}
                value={draft.body}
                onInput={event => setDraft({ ...draft, body: event.currentTarget.value })}
                placeholder={tx(
                  '指出所用的条件，以及前提变化为何不影响推导。支持 $…$。',
                  'State the hypotheses used and why the changes do not affect the inference. Use $…$ for math.',
                )}
              />
            </label>
            {draft.body.trim() && (
              <div class="research-prose research-preview">
                <Rich text={draft.body} />
              </div>
            )}
            {changed && (
              <p role="alert">
                {tx('前提或记录有变化，请重新核对。', 'The premises or notes changed. Check them again.')}
              </p>
            )}
            {failed && !changed && (
              <p role="alert">
                {tx('未发布，草稿已保留。', 'Not posted. Your draft is retained.')}{' '}
                <button type="button" class="community-link" onClick={refresh}>
                  {tx('刷新前提', 'Refresh premises')}
                </button>
              </p>
            )}
            <div class="proof-bar">
              <button type="button" class="community-link" onClick={() => setDraft(undefined)}>
                {tx('取消', 'Cancel')}
              </button>
              {mine &&
                !current &&
                !!issues.length &&
                (changed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFailed(false);
                      setDraft({ ...draft, source });
                    }}
                  >
                    {tx('已核对最新变化', 'I checked the changes')}
                  </button>
                ) : (
                  <button class="button primary" disabled={!draft.body.trim()}>
                    {tx('发布复核说明', 'Publish author note')}
                  </button>
                ))}
            </div>
          </fieldset>
        </form>
      ) : (
        mine &&
        !question && (
          <div class="proof-actions">
            {!current && !!issues.length && (
              <button
                class="community-link"
                disabled={locked}
                onClick={() => {
                  setConfirm('');
                  setFailed(false);
                  setDraft({ source, body: '' });
                }}
              >
                {tx('说明为何仍成立', 'Explain why it still holds')}
              </button>
            )}
            {revise}
            {withdraw()}
          </div>
        )
      )}
      {(current || !!history.length) && (
        <a class="community-link" href={base}>
          {tx('返回研究概述', 'Back to research overview')} →
        </a>
      )}
    </section>
  );
}

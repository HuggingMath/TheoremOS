import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import { loginHref } from '../shared';
import { JointCheckBoard } from './JointCheckBoard';
import type { ProofGap } from './paperDiscussions';
import { ReviewBranches } from './ReviewBranches';
import { atlasLink } from './proofReviews';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  base: string;
  step: ProofStep;
  steps: ProofStep[];
  numbers: Map<string, number>;
  signed: boolean;
  busy: boolean;
  editing: boolean;
  editor: ComponentChildren;
  identity: ComponentChildren;
  write: (data: Record<string, unknown>, publishing: boolean) => Promise<boolean | undefined>;
  refresh: () => void;
  branches?: ProofGap[];
  reviewBranchId?: string;
  start: (checkId?: string, kind?: 'step' | 'counterexample') => void;
  gapThread?: boolean;
  collaborating?: boolean;
  act: (action: 'claimCheck' | 'leaveCheck' | 'closeCheck') => void;
};

export function ProofCheckPanel(props: Props) {
  const { language, base, step, steps, numbers, signed, busy, editing, editor, identity, start, act } = props;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [closing, setClosing] = useState(false);
  const check = step.check;
  const { write, refresh, branches } = props;
  const previous = (
    <ReviewBranches
      {...{ language, base, numbers }}
      parent={step}
      branches={branches?.filter(gap => gap.step.reviewBranch?.checkId !== check?.id)}
      compact
    />
  );
  const results = check
    ? steps.filter(item => item.parentId === step.id && item.checkId === check.id && item.body && !item.supersededBy)
    : [];
  const href = props.collaborating
    ? `${base}@collaboration-${step.id}`
    : props.gapThread
      ? `${base}@gap-${step.id}`
      : atlasLink(base, 'bottlenecks', step.id);
  const login = loginHref(`/community.html?lang=${language}${href}`);
  if (!check && !editor) {
    if (editing || step.gapResolution) return previous;
    return (
      <>
        {previous}
        {signed ? (
          <button class="check-request" disabled={busy} onClick={() => start()}>
            {tx('发起协作复核', 'Request an independent check')} →
          </button>
        ) : (
          <a class="check-request" href={login}>
            {tx('登录后发起协作复核', 'Sign in to request a check')} →
          </a>
        )}
      </>
    );
  }
  return (
    <section class="check-panel" aria-label={tx('协作复核', 'Independent checks')}>
      {check && (
        <>
          <header>
            <strong>{tx('协作复核', 'Independent checks')}</strong>
            <span>
              <bdi>{check.author.name}</bdi> · {tx('发起', 'Requested')}{' '}
              {new Date(check.createdAt).toLocaleDateString(language)}
            </span>
          </header>
          <div class="research-prose">
            <Rich text={check.body} />
          </div>
          {check.participants.length > 0 && (
            <p class="check-readers">
              {tx('正在复核：', 'Checking: ')}
              {check.participants.map(person => (
                <bdi key={person.id}>{person.name}</bdi>
              ))}
            </p>
          )}
          {!editing && (
            <JointCheckBoard
              key={props.reviewBranchId ?? check.id}
              reviewBranchId={props.reviewBranchId}
              {...{ language, step, steps, base, numbers, signed, busy, identity, write, refresh, login }}
              branches={branches?.filter(gap => gap.step.reviewBranch?.checkId === check.id)}
            />
          )}
          {previous}
          {results
            .filter(result => !result.checkOpinions || editing)
            .map(result => (
              <a key={result.id} class="check-result" href={`${base}@${result.id}`}>
                #{numbers.get(result.id)} · <bdi>{result.author.name}</bdi> ·{' '}
                {result.kind === 'counterexample'
                  ? tx('阅读候选反例', 'Read proposed counterexample')
                  : tx('阅读独立论证', 'Read argument')}{' '}
                →
              </a>
            ))}
          {!editing && (
            <div class="check-actions">
              {!signed && <a href={login}>{tx('登录后认领复核', 'Sign in to participate')} →</a>}
              {signed && !check.canClaim && !check.claimed && step.mine && (
                <span>
                  {tx(
                    '本人署名的推导须由其他研究者独立复核。',
                    'Another researcher must independently check your own contribution.',
                  )}
                </span>
              )}
              {check.canClaim && (
                <form
                  class="check-claim"
                  onSubmit={event => {
                    event.preventDefault();
                    act('claimCheck');
                  }}
                >
                  {identity}
                  <button class="button primary" disabled={busy}>
                    {tx('认领复核', 'Claim check')}
                  </button>
                </form>
              )}
              {check.claimed && (
                <>
                  <button class="button primary" disabled={busy} onClick={() => start(check.id)}>
                    {tx('写独立论证', 'Write an argument')}
                  </button>
                  {step.kind === 'gap' && (
                    <button class="community-link" disabled={busy} onClick={() => start(check.id, 'counterexample')}>
                      {tx('写候选反例', 'Propose a counterexample')}
                    </button>
                  )}
                  <button class="community-link" disabled={busy} onClick={() => act('leaveCheck')}>
                    {tx('退出复核', 'Leave check')}
                  </button>
                </>
              )}
              {check.canClose &&
                (closing ? (
                  <>
                    <span>{tx('认领将结束，已发表的论证会保留。', 'Claims end. Published arguments remain.')}</span>
                    <button class="community-link" disabled={busy} onClick={() => act('closeCheck')}>
                      {tx('确认结束', 'Confirm close')}
                    </button>
                    <button class="community-link" onClick={() => setClosing(false)}>
                      {tx('取消', 'Cancel')}
                    </button>
                  </>
                ) : (
                  <button class="community-link" disabled={busy} onClick={() => setClosing(true)}>
                    {tx('结束邀请', 'Close request')}
                  </button>
                ))}
            </div>
          )}
        </>
      )}
      {editor}
    </section>
  );
}

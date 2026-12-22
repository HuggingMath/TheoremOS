import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ResearchQuestion } from '../communityTypes';
import { ProofDifference } from './ProofVersionComparison';
import { comparedLemma, comparisonHash, reviewContext, type ProofRange } from './questionTrail';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = { question: ResearchQuestion; language: 'zh' | 'en'; base: string; range: ProofRange };

export function TrailComparison({ question, language, base, range }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const dialog = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState('');
  const { section, from, to } = range;
  const lemma = comparedLemma(question, range);
  const hash = comparisonHash(base, range);
  const replyLabels = {
    answer: tx('作者回应', 'Author response'),
    followup: tx('继续追问', 'Follow-up'),
    resolve: tx('确认解决', 'Resolved'),
    consult: tx('请求独立复核', 'Independent review requested'),
    withdraw: tx('撤回复核请求', 'Request withdrawn'),
    support: tx('独立复核 · 支持回应', 'Independent review · supported'),
    dispute: tx('独立复核 · 仍有缺口', 'Independent review · gap remains'),
  };
  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);
  const close = () => location.replace(base + '@timeline');
  const share = async () => {
    try {
      await navigator.clipboard.writeText(new URL(hash, location.href).href);
      setCopy(hash);
    } catch {
      setCopy('failed');
    }
  };
  const select = (side: 'from' | 'to') => (
    <label>
      {side === 'from' ? tx('原稿', 'Earlier') : tx('修订稿', 'Later')}
      <select
        value={String(range[side])}
        onChange={event => {
          setCopy('');
          location.replace(comparisonHash(base, { ...range, [side]: Number(event.currentTarget.value) }));
        }}
      >
        {lemma?.versions.map((proof, index) => (
          <option key={index} value={index + 1} disabled={side === 'from' ? index + 1 >= to : index + 1 <= from}>
            v{index + 1} · {proof.author.name}
          </option>
        ))}
      </select>
    </label>
  );
  const context = (version: number) => {
    if (!lemma) return null;
    const { reviews, threads } = reviewContext(question, lemma, version);
    return (
      <section key={version} class="trail-feedback">
        <strong>
          v{version} · {tx('复核与批注', 'Reviews and notes')}
        </strong>
        {!reviews.length && !threads.length && <p>{tx('这一版暂无记录', 'No feedback on this version')}</p>}
        {reviews.map((review, index) => (
          <div key={index}>
            <bdi>{review.author.name}</bdi> ·{' '}
            {review.superseded
              ? tx('复核已失效', 'Review superseded')
              : review.verdict === 'confirmed'
                ? tx('复核通过', 'Confirmed')
                : tx('要求修订', 'Changes requested')}
            <p>
              <Rich text={review.body} />
            </p>
          </div>
        ))}
        {threads.map(thread => (
          <div key={thread.number}>
            <bdi>{thread.author.name}</bdi> ·{' '}
            <a href={base + (thread.target === 'lemma' ? '@annotation-' : '@thread-') + thread.number}>
              {tx('批注', 'Comment')} #{thread.number} ↗
            </a>
            {thread.version === version ? (
              <>
                <blockquote>
                  <Rich text={thread.quote} />
                </blockquote>
                <p>
                  <Rich text={thread.body} />
                </p>
              </>
            ) : (
              <span class="trail-earlier">
                {' '}
                · {tx('原批注', 'Raised on')} v{thread.version}
              </span>
            )}
            {thread.replies.map(
              (reply, index) =>
                reply.version === version && (
                  <div key={index} class="trail-opinion" data-kind={reply.kind}>
                    <strong>
                      <bdi>{reply.author.name}</bdi> · {replyLabels[reply.kind]}
                    </strong>
                    <p>
                      <Rich text={reply.body} />
                    </p>
                  </div>
                ),
            )}
          </div>
        ))}
      </section>
    );
  };
  return (
    <dialog
      class="trail-comparison proof-delta"
      ref={dialog}
      aria-labelledby="trail-compare-heading"
      onCancel={event => {
        event.preventDefault();
        close();
      }}
    >
      <div class="trail-caption">
        <div>
          <span>
            <Icon name="git-compare" />
            {tx('证明版本对照', 'Proof comparison')}
          </span>
          <h3 id="trail-compare-heading">
            L{section} · {lemma?.title ?? tx('版本不可用', 'Versions unavailable')}
          </h3>
        </div>
        <button type="button" aria-label={tx('关闭对照', 'Close comparison')} onClick={close}>
          <Icon name="x" />
        </button>
      </div>
      {lemma ? (
        <div class="trail-sheets">
          <div class="trail-selectors">
            {select('from')}
            <Icon name="arrow-right" />
            {select('to')}
            <button type="button" onClick={share}>
              <Icon name="copy" />
              {copy === hash ? tx('已复制', 'Copied') : tx('复制对照链接', 'Copy link')}
            </button>
          </div>
          {copy === 'failed' && (
            <p role="status">{tx('请复制地址栏中的链接。', 'Copy the URL from the address bar.')}</p>
          )}
          <ProofDifference {...{ lemma, language, from, to }} />
          <div class="trail-feedback-grid">
            {context(from)}
            {context(to)}
          </div>
          <footer>
            <a href={base + '@lemma-' + section}>
              {tx('打开引理工作台', 'Open lemma workspace')} <Icon name="arrow-up-right" />
            </a>
          </footer>
        </div>
      ) : (
        <p class="trail-sheets">
          {tx(
            '未找到这两版证明，请返回协作历程重新选择。',
            'These versions could not be found. Choose another revision in the timeline.',
          )}
        </p>
      )}
    </dialog>
  );
}

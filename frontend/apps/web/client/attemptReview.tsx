import type { WebFormalizationReport } from '../shared';
import { locale } from '../i18n';
import { Rich } from './richText';

type Review = NonNullable<WebFormalizationReport['attemptReview']>;

export function AttemptReview({ review }: { review: Review | 'unreviewed' }) {
  const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
  if (review === 'unreviewed')
    return (
      <section class="explain-section" data-attempt-review="unreviewed">
        <h3>{tx('原推导未审查', 'Your argument was not reviewed')}</h3>
        <p>
          {tx(
            'Lean 结果只针对定理。你可以在对话中追问，逐步检查原推导。',
            'The Lean result applies only to the theorem. Ask a follow-up to check your steps.',
          )}
        </p>
      </section>
    );
  const verdicts = {
    incorrect: tx('首个错误步骤', 'First incorrect step'),
    gap: tx('首个论证缺口', 'First gap in the argument'),
    sound: tx('推导成立', 'The reasoning holds'),
    uncertain: tx('需要澄清的步骤', 'Step needing clarification'),
  };
  return (
    <section class="explain-section" data-attempt-review={review.verdict}>
      <h3>{tx('原推导审查', 'Review of your argument')}</h3>
      <strong>{verdicts[review.verdict]}</strong>
      <blockquote class="explain-rich" translate={false}>
        <Rich text={review.step} />
      </blockquote>
      <div class="explain-rich">
        <Rich text={review.reason} />
      </div>
      {review.correction && (
        <>
          <h4>{tx('修正建议', 'Suggested correction')}</h4>
          <div class="explain-rich">
            <Rich text={review.correction} />
          </div>
        </>
      )}
    </section>
  );
}

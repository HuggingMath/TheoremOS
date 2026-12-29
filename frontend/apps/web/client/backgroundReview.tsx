import { refutationCode, type WebFormalization } from '../formalizationTypes';
import { locale, t } from '../i18n';
import { DraftDiagnosisPanel, DraftImpactPanel, type RepairActions } from './draftImpact';

export type BackgroundReviewState = NonNullable<WebFormalization['backgroundReview']>;

/** Background work keeps polling alive without making generation or proof actions busy. */
export const backgroundReviewPending = (review?: BackgroundReviewState): boolean =>
  review?.status === 'queued' || review?.status === 'running';

export function backgroundReviewLabel(review: BackgroundReviewState): string {
  const labels: Record<BackgroundReviewState['status'], string> = {
    queued: t('后台审核排队中'),
    running: t('后台审核中'),
    approved: t('后台审核通过'),
    changes_requested: t('后台审核：需修改'),
    unknown: t('后台审核：不确定'),
    error: t('后台审核失败'),
    cancelled: t('后台审核已取消'),
    interrupted: t('后台审核已中断'),
  };
  return labels[review.status];
}

const aspectLabels: Record<string, string> = {
  domains: t('对象与取值范围'),
  assumptions: t('假设'),
  conclusions: t('结论'),
  definitions: t('用到的定义'),
  quantifierScope: t('量词范围'),
  instanceCoherence: t('类型类实例'),
};
const tone = (status: BackgroundReviewState['status']) =>
  status === 'approved' ? 'passed' : status === 'changes_requested' || status === 'error' ? 'failed' : 'warning';
function reasonText(reason: string) {
  if (['formalization_time_limit', 'formalization_audit_time_limit', 'formalization_timeout'].includes(reason))
    return t('后台审核已达到设置的时间上限。');
  if (['formalization_token_limit', 'formalization_audit_token_limit', 'math_total_token_limit'].includes(reason))
    return t('后台审核已用完设置的 Token 预算。');
  if (reason === 'formalization_audit_queue_full') return t('后台审核队列已满，已编译代码仍可使用。');
  return t('后台审核未完成，已编译代码仍可使用。');
}

/** The review model may answer in another language than the interface; say so instead of mixing languages silently. */
export function foreignLanguage(text: string): 'en' | 'zh' | undefined {
  const han = text.match(/\p{Script=Han}/gu)?.length ?? 0,
    latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  if (locale !== 'en' && latin >= 40 && han * 20 < latin) return 'en';
  if (locale === 'en' && han >= 20 && han > latin) return 'zh';
  return undefined;
}
const languageNote = (language?: 'en' | 'zh') =>
  language && (
    <span class="source-language" data-source-language={language}>
      {language === 'en' ? t('英文原文') : t('中文原文')}
    </span>
  );

type Review = NonNullable<BackgroundReviewState['result']>['review'];

const reviewLanguage = (result?: Review) =>
  foreignLanguage(
    [result?.summary, ...(result?.issues ?? []).map(issue => issue.explanation)].filter(Boolean).join(' '),
  );

type DraftSearch = NonNullable<WebFormalization['draftSearch']>;

function counterexampleResults(search: DraftSearch, impactChecked: boolean) {
  const { refutations, status, targets, statement, snapshotDigest } = search;
  const found = refutations.length > 0;
  const outcome =
    status === 'timed_out'
      ? t('反例搜索超时，部分尝试未完成。')
      : status === 'unavailable'
        ? t('本次反例搜索不可用，命题仍待验证。')
        : !found
          ? impactChecked
            ? t('本次有限搜索未发现反例。')
            : t('有限搜索未发现反例，命题仍待证明。')
          : '';
  return (
    <section class="draft-counterexamples" data-search={status}>
      <div class="formalize-actions">
        <h3>{t('数学反例')}</h3>
        {found && <strong class="badge failed">{t('Lean 已验证 {0} 个目标的反例', refutations.length)}</strong>}
        {targets.length > 0 && <span class="field-note">{t('搜索范围为 {0}', targets.join(', '))}</span>}
      </div>
      {outcome && <p>{outcome}</p>}
      {refutations.map((hit, index) => {
        const proof = refutationCode(hit, snapshotDigest, index);
        return (
          <article key={hit.target}>
            <h4 translate={false}>{hit.target}</h4>
            {hit.witness && (
              <p>
                {t('反例取值')} <code translate={false}>{hit.witness}</code>
              </p>
            )}
            {hit.kind === 'zero_error_converse' && (
              <p>{t('逆向推论失效。零函数的梯形误差为 0，满足误差要求，但实际步长为 1，超过了上界 1/2。')}</p>
            )}
            {hit.kind === 'unit_subdivision' && (
              <p>{t('在这组参数下，误差等式无法成立。请核对分段数与积分区间端点的顺序。')}</p>
            )}
            <details>
              <summary>{t('查看 Lean 反证与公理')}</summary>
              <pre translate={false}>{proof}</pre>
              <p class="field-note">
                {t('公理依赖')} · {hit.axioms.join(', ') || t('无')}
              </p>
            </details>
            {statement && (
              <a
                class="text-button"
                download={'Counterexample-' + hit.target + '.lean'}
                href={'data:text/plain;charset=utf-8,' + encodeURIComponent(statement + '\n\n' + proof + '\n')}
              >
                {t('下载陈述与反证')}
              </a>
            )}
          </article>
        );
      })}
    </section>
  );
}

export function DraftReview({
  result,
  search,
  diagnosis,
  impact,
  draft,
  actions,
}: {
  result: NonNullable<WebFormalization['draftReview']>;
  search?: DraftSearch;
  diagnosis?: WebFormalization['draftDiagnosis'];
  impact?: WebFormalization['draftImpact'];
  draft?: string;
  actions?: RepairActions;
}) {
  const language = reviewLanguage(result);
  const proofs = diagnosis ?? impact;
  const labels = { approved: t('题意一致'), changes_requested: t('发现差异'), unknown: t('待确认') };
  return (
    <section class="explain-section" data-draft-verdict={result.verdict}>
      <header class="explain-section-head">
        <h3 class={`badge ${tone(result.verdict)}`}>{labels[result.verdict]}</h3>
        {languageNote(language)}
        <p class="formal-lead">
          {proofs?.status === 'checked'
            ? t('Lean 已编译陈述。题意由独立复核评估，已有证明由 Lean 另行检查。')
            : proofs
              ? t('Lean 已编译陈述，题意由独立复核评估。')
              : search
                ? t('Lean 陈述已编译。题意对照由独立复核给出，原稿证明未参与检查。')
                : t('原题与 Lean 陈述已对照。本次复核未验证命题真伪或证明。')}
        </p>
      </header>
      {diagnosis && draft && <DraftDiagnosisPanel diagnosis={diagnosis} draft={draft} />}
      {impact && draft && <DraftImpactPanel impact={impact} draft={draft} actions={actions} />}
      {search && counterexampleResults(search, proofs?.status === 'checked')}
      <p class="explain-rich" translate={false} lang={language}>
        {result.summary}
      </p>
      {reviewFindings(result, language, true)}
      {result.questions.length > 0 && (
        <section class="formal-item">
          <h4>{t('需要作者确认的问题')}</h4>
          <ol translate={false} lang={language}>
            {result.questions.map((question, index) => (
              <li key={index}>{question}</li>
            ))}
          </ol>
        </section>
      )}
    </section>
  );
}

/** One independent review of the frozen statement; it never replaces compiler evidence. */
export function BackgroundReview({ review, compact = false }: { review?: BackgroundReviewState; compact?: boolean }) {
  if (!review) return null;
  const result = review.result?.review;
  const language = reviewLanguage(result);
  const status = (
    <p role="status" aria-live="polite" aria-atomic="true" class="background-review-status">
      <strong class={`badge ${tone(review.status)}`}>{backgroundReviewLabel(review)}</strong>
      {languageNote(language)}
    </p>
  );
  if (compact)
    return (
      <div class="background-review" data-background-review={review.status}>
        {status}
        {backgroundReviewPending(review) && <p>{t('代码已可使用，审核在后台同步进行。')}</p>}
        {review.reason && <p>{reasonText(review.reason)}</p>}
        {result?.summary && (
          <p translate={false} lang={language}>
            {result.summary}
          </p>
        )}
      </div>
    );
  return (
    <section class="explain-section background-review" data-background-review={review.status}>
      <header class="explain-section-head">
        <h3>{t('后台单次审核')}</h3>
        {status}
        <p class="formal-lead">{t('一个独立会话核对原题与已编译的 Lean 陈述，代码下载和证明可继续使用。')}</p>
      </header>
      {result?.summary && (
        <p class="explain-rich" translate={false} lang={language}>
          {result.summary}
        </p>
      )}
      {review.reason && <p class="formal-note">{reasonText(review.reason)}</p>}
      {result && reviewFindings(result, language)}
    </section>
  );
}

function reviewFindings(result: Review, language?: string, fixed = false) {
  const label = (aspect: string) =>
    fixed && aspect === 'definitions' ? t('定义与参数顺序') : (aspectLabels[aspect] ?? aspect);
  return (
    <>
      <ul class="formal-checks">
        {Object.entries(result.checks).map(([aspect, value]) => (
          <li key={aspect}>
            <span>{label(aspect)}</span>
            {value ? (
              <span class="badge passed">{t('通过')}</span>
            ) : result.verdict === 'unknown' ? (
              <span class="badge warning">{t('待确认')}</span>
            ) : (
              <span class="badge failed">{t('未通过')}</span>
            )}
          </li>
        ))}
      </ul>
      {result.issues.map((issue, index) => (
        <article class="formal-item" key={index} data-background-review-issue={issue.aspect}>
          <h4>{label(issue.aspect)}</h4>
          <p class="formal-label">{t('原题片段')}</p>
          <blockquote translate={false}>{issue.originalFragment}</blockquote>
          <p class="formal-label">{t('Lean 片段')}</p>
          <pre tabIndex={0} translate={false}>
            <code>{issue.leanFragment}</code>
          </pre>
          {fixed && <p class="formal-label">{t('数学影响')}</p>}
          <p class="explain-rich" translate={false} lang={language}>
            {issue.explanation}
          </p>
        </article>
      ))}
    </>
  );
}

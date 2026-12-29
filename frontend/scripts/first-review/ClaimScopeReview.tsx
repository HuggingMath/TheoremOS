import { useState } from 'preact/hooks';
import { scopeReport, scopeRecord, targetLabel, verdictLabel, type ScopeReview } from './claimScope';
import { save, type Translate } from './frame';
import { ObjectionControl } from './ObjectionReview';
import type { Way } from './pairObjection';
import { conditionChoices } from './selectedConditions';
import type { Clause } from './stepPair';
import type { Feedback } from './stepQuestion';
import { locationText, type Origin } from './texProof';

export function ClaimScopeReview({
  review,
  choices,
  locate,
  t,
}: {
  review: ScopeReview;
  choices: Clause[];
  locate: (at: Origin) => void;
  t: Translate;
}) {
  const [active, open] = useState<Way>();
  const [feedback, rate] = useState<Feedback>();
  const { pair, checks, scopes, note } = review;
  const remaining = conditionChoices(choices, pair).filter(c => !pair.selected?.includes(c));
  const record = JSON.stringify(scopeRecord(review, feedback), null, 2) + '\n';
  return (
    <div class="pair-answer pair-evidence">
      <h3>{targetLabel(scopes.target, t)}</h3>
      {note && <p class="fine">{note}</p>}
      {checks.map(c => (
        <section class="scope-result" key={c.way}>
          <div class={'pair-direction ' + c.result.status} role="status">
            <strong>{c.title}</strong>
            <div>{t('采用的补充条件 · ', 'Added assumptions · ') + (c.used.join(' ∧ ') || t('无', 'None'))}</div>
            {c.result.lines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
          {c.shared && (
            <div class="condition-trial">
              <strong>{t('本方向未采用的条件', 'Assumptions outside this direction')}</strong>
              {c.omitted.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
              <details>
                <summary>
                  {t('对照 · 若全部共用', 'Comparison · if all were shared') + ' · ' + verdictLabel(c.shared.status, t)}
                </summary>
                {c.shared.lines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </details>
            </div>
          )}
          {c.result.status === 'false' && remaining.length > 0 && (
            <ObjectionControl
              pair={c.input}
              way={c.way}
              choices={remaining}
              locate={locate}
              t={t}
              active={active}
              open={open}
            />
          )}
          {c.removals.length > 0 && (
            <details>
              <summary>{t('逐条撤去本方向的原稿条件', 'Remove one source assumption at a time')}</summary>
              {c.removals.map(({ row, after }) => (
                <div class="condition-trial" key={row.at.start}>
                  <strong>
                    {t('只撤去 ', 'Remove only ') + locationText(row.at) + ' · ' + verdictLabel(after.status, t)}
                  </strong>
                  {after.lines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              ))}
            </details>
          )}
        </section>
      ))}
      <button onClick={() => save('Scope.md', scopeReport(review, t))}>
        {t('下载方向与条件报告（含原文）', 'Save directions and assumptions with source')}
      </button>
      <details>
        <summary>{t('确认原意并预览反馈', 'Review interpretation and preview feedback')}</summary>
        <label class="question-select">
          {t('核对的方向和条件符合原意吗？（选填）', 'Do the directions and assumptions match your intent? (optional)')}
          <select
            value={feedback ?? ''}
            onChange={e => rate((e.currentTarget.value || undefined) as Feedback | undefined)}
          >
            <option value="">{t('暂不评价', 'Leave blank')}</option>
            <option value="yes">{t('符合', 'Yes')}</option>
            <option value="partly">{t('部分符合', 'Partly')}</option>
            <option value="no">{t('需要再改', 'No')}</option>
          </select>
        </label>
        <p class="fine">
          {t(
            '反馈只含来源类别、位置、数量、方向、结果类别和评价。改选前请先保存。',
            'Feedback includes source type, positions, counts, directions, verdicts and rating. Save before changing the selection.',
          )}
        </p>
        <pre>{record}</pre>
        <button onClick={() => save('Scope.json', record)}>{t('下载方向反馈', 'Save direction feedback')}</button>
      </details>
    </div>
  );
}

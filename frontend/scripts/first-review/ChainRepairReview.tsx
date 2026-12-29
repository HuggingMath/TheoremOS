import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { recheckOptions, recheckSample } from './chainRecheck';
import { ChainRecheckReview } from './ChainRecheckReview';
import { SaveIntent } from './ProofIntentReview';
import type { Choice } from './proofIntent';
import {
  chainFeedback,
  chainReport,
  chainView,
  repairSample,
  reviewChain,
  revisedSource,
  targetText,
  writtenSteps,
} from './chainRepair';
import { explainIssue } from './texEvidence';
import { locationText, siteOf, type Origin, type Reading, type TexDocument } from './texProof';
import type { Feedback } from './stepQuestion';

type Props = {
  passage?: TexDocument;
  restored?: Choice;
  t: Translate;
  example: boolean;
  locate: (at: Origin) => void;
  seen: () => void;
  openLemma: () => void;
};
export function ChainRepairReview({ passage, t, example, locate, seen, openLemma, restored }: Props) {
  const r = passage?.reading;
  const [required, setRequired] = useState<number[]>(
    () =>
      restored?.required ??
      (example && r && (r.source === recheckSample || r.source === repairSample) ? [writtenSteps(r)[0]!.line] : []),
  );
  const [checked, setChecked] = useState(!!restored);
  const [question, setQuestion] = useState(!!restored?.request);
  const [prior, setPrior] = useState(restored?.request);
  const [preview, setPreview] = useState(false);
  const [feedback, rate] = useState<Feedback | null>(null);
  const review = useMemo(() => (checked && r ? reviewChain(r, required) : undefined), [r, required, checked]);
  const view = useMemo(() => review && chainView(review, t), [review, t]);
  const options = useMemo(() => (question && review ? recheckOptions(review) : undefined), [question, review]);
  const copy = review && revisedSource(review);
  const record = preview && review ? JSON.stringify(chainFeedback(review, example, feedback), null, 2) + '\n' : '';
  function toggle(id: number) {
    setRequired(required.includes(id) ? required.filter(i => i !== id) : [...required, id]);
    setChecked(false);
    setQuestion(false);
    setPrior(null);
    setPreview(false);
    rate(null);
  }
  function stage(title: string, item: NonNullable<typeof view>['original'], reading: Reading, complete: boolean) {
    return (
      <div class="lemma-evidence">
        <h3>{title}</h3>
        <div class={'chain-verdict' + (complete ? '' : ' pending')} role="status">
          <strong>{item.title}</strong>
          {item.note && <div>{item.note}</div>}
        </div>
        {item.reason.map(line => (
          <div class="lemma-formula">{line}</div>
        ))}
        {item.rows.map((row, i) => {
          const step = reading.audit.rows[i]!.step;
          const target = step.final ? reading.targets[0]! : siteOf(reading, step.line);
          return (
            <div class="chain-row">
              <button class="plain" onClick={() => locate(target)}>
                {row.name}
              </button>
              <small>{row.cite}</small>
              {row.support && <div>{row.support}</div>}
            </div>
          );
        })}
      </div>
    );
  }
  if (options)
    return (
      <ChainRecheckReview
        t={t}
        options={options}
        example={example}
        locate={locate}
        prior={prior}
        level={restored?.audience}
        back={() => {
          setQuestion(false);
          setPrior(null);
        }}
      />
    );
  return (
    <section class="sheet lemma-review chain-repair">
      <h2>{t('沿原证明找缺口', 'Trace the original proof')}</h2>
      {!passage && (
        <p>
          {t(
            '请粘贴 theorem 或 lemma 和紧随的 proof。支持一至三个实变量，题设和证明行合计至多八项。',
            'Paste a theorem or lemma followed by its proof. Use 1–3 real variables and up to eight premises and proof rows combined.',
          )}
        </p>
      )}
      {passage?.issue && (
        <p role="alert">
          <button class="plain" onClick={() => locate(passage.issue!.at)}>
            {locationText(passage.issue.at)}
          </button>{' '}
          · {explainIssue(passage.issue.reason, t)}
          {passage.issue.reason === 'citation' && (
            <button class="plain" onClick={openLemma}>
              {t('查找所引的引理', 'Find the cited lemma')}
            </button>
          )}
        </p>
      )}
      {r && (
        <>
          <p>
            {t('目标', 'Goal')} · {targetText(r)}
          </p>
          {!!writtenSteps(r).length && (
            <fieldset class="lemma-fields">
              <legend>{t('必须经过哪些式子？', 'Which steps must the proof use?')}</legend>
              <div class="lemma-options">
                {writtenSteps(r).map(step => {
                  const at = siteOf(r, step.line);
                  const name = locationText(at) + ' ' + at.text;
                  return (
                    <div class="lemma-option" key={step.line}>
                      <label>
                        <input
                          type="checkbox"
                          aria-label={t('必须经过 ', 'Require ') + name}
                          checked={required.includes(step.line)}
                          onChange={() => toggle(step.line)}
                        />
                        {name}
                      </label>
                      <button class="plain" onClick={() => locate(at)}>
                        {t('定位', 'Locate')}
                      </button>
                    </div>
                  );
                })}
              </div>
              <small>
                {t(
                  '勾选后保留原式，允许补引。逐步检查后文能否用它推到目标。',
                  'Keep each selected claim and allow added citations. Trace its use through later steps to the goal.',
                )}
              </small>
            </fieldset>
          )}
          {!checked && (
            <button
              class="primary"
              onClick={() => {
                seen();
                setChecked(true);
              }}
            >
              {t('逐步核对原证明', 'Check each step')}
            </button>
          )}
          {review && view && (
            <>
              <div class="lemma-evidence">
                <strong>
                  {t('仅用题设', 'Assumptions alone')} · {view.goal}
                </strong>
                <div class="lemma-formula">{view.assumptions.join(' · ')}</div>
              </div>
              {review.r.audit.first?.evidence?.verdict.status === 'false' && (
                <button
                  onClick={() => {
                    setPreview(false);
                    setQuestion(true);
                  }}
                >
                  {t('对原判断提出异议', 'Reconsider this finding')}
                </button>
              )}
              {stage(t('原证明', 'Original proof'), view.original, r, review.original.status === 'complete')}
              {!!view.change.length && (
                <div class="path-alternative">
                  <h3>{t('单处修订', 'One local edit')}</h3>
                  {view.change.map(s => (
                    <div class="change-lines lemma-formula">{s}</div>
                  ))}
                </div>
              )}
              {view.revised &&
                stage(
                  t('修订后逐步重验', 'Recheck after the edit'),
                  view.revised,
                  r,
                  review.patch!.trace.status === 'complete',
                )}
              {copy && (
                <button class="primary" onClick={() => save('TheoremOS-revised.tex', copy)}>
                  {t('确认并下载修订副本', 'Confirm and download revised copy')}
                </button>
              )}
              <details class="path-alternative" open={review.r.audit.theorem.verdict.status !== 'valid'}>
                <summary>{view.shortcut}</summary>
                {view.direct.map(line => (
                  <div class="lemma-formula">{line}</div>
                ))}
              </details>
              <small>
                {t(
                  '只核对本段提取的实数线性式。点击行号可定位到原稿。收尾核对陈述中的目标。每组采用的依据删去任一项后都不足以推出该步。',
                  'Checks extracted real linear comparisons in this passage. Click a row to locate it in the original. Closing checks the stated goals. Removing any member of a support breaks that inference.',
                )}
              </small>
              <div class="row">
                <button onClick={() => save('TheoremOS-chain.md', chainReport(review, t))}>
                  {t('下载逐步报告（含原文）', 'Save report with source')}
                </button>
                <button class="plain" aria-expanded={preview} onClick={() => setPreview(!preview)}>
                  {t('预览逐步反馈', 'Preview feedback')}
                </button>
              </div>
              <SaveIntent t={t} review={review} level={restored?.audience} />
              {preview && (
                <>
                  <label>
                    {t('是否保留了你的证明思路？', 'Did this preserve your approach?')}
                    <select
                      value={feedback ?? ''}
                      onChange={e => rate((e.currentTarget.value || null) as Feedback | null)}
                    >
                      <option value="">{t('暂不评价', 'Skip')}</option>
                      <option value="yes">{t('保留了', 'Yes')}</option>
                      <option value="partly">{t('部分保留', 'Partly')}</option>
                      <option value="no">{t('没有', 'No')}</option>
                    </select>
                  </label>
                  <pre>{record}</pre>
                  <button onClick={() => save('TheoremOS-chain.json', record)}>
                    {t('下载逐步反馈', 'Save feedback')}
                  </button>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

import { useMemo, useState } from 'preact/hooks';
import { pointText } from './affine';
import { SourceConditions } from './ConditionReview';
import { save, type Translate } from './frame';
import { objectionRecord, objectionReport, reviewObjection, type Objection, type Way } from './pairObjection';
import type { Clause, Pair } from './stepPair';
import type { Feedback } from './stepQuestion';
import type { Origin } from './texProof';

function ObjectionAnswer({ result, t }: { result: Objection; t: Translate }) {
  const [feedback, rate] = useState<Feedback>();
  const record = JSON.stringify(objectionRecord(result, feedback), null, 2) + '\n';
  return (
    <>
      <div role="status">
        <div class="condition-trial">
          <strong>{t('固定原取值 · ', 'Original values · ') + pointText(result.fixed)}</strong>
          {result.rows.map(row => (
            <div key={row.clause.at.start}>{row.reading}</div>
          ))}
          <strong>{result.finding}</strong>
        </div>
        <div class={'pair-direction ' + result.after.status}>
          <strong>{result.direction + ' · ' + result.outcome}</strong>
          {result.after.lines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      </div>
      <button onClick={() => save('Objection.md', objectionReport(result, t))}>
        {t('下载异议前后对照（含原文）', 'Save comparison with source')}
      </button>
      <details>
        <summary>{t('评价这次复核并预览反馈', 'Rate this recheck and preview feedback')}</summary>
        <label class="question-select">
          {t('这次复核回应了你的异议吗？（选填）', 'Did this resolve your objection? (optional)')}
          <select
            value={feedback ?? ''}
            onChange={e => rate((e.currentTarget.value || undefined) as Feedback | undefined)}
          >
            <option value="">{t('暂不评价', 'Leave blank')}</option>
            <option value="yes">{t('已回应', 'Yes')}</option>
            <option value="partly">{t('部分回应', 'Partly')}</option>
            <option value="no">{t('仍有疑问', 'No')}</option>
          </select>
        </label>
        <p class="fine">
          {t(
            '反馈只含位置、数量、方向、判断类别和选项。改选前请先保存。',
            'Feedback contains only locations, counts, direction, verdicts and choices. Save before changing your selection.',
          )}
        </p>
        <pre>{record}</pre>
        <button onClick={() => save('Objection.json', record)}>{t('下载异议反馈', 'Save objection feedback')}</button>
      </details>
    </>
  );
}

export function ObjectionReview({
  pair,
  way,
  choices,
  locate,
  t,
}: {
  pair: Pair;
  way: Way;
  choices: Clause[];
  locate: (at: Origin) => void;
  t: Translate;
}) {
  const [added, change] = useState<Clause[]>([]);
  const result = useMemo(
    () => (added.length ? reviewObjection(pair, way, added, t) : undefined),
    [pair, way, added, t],
  );
  return (
    <section class="objection-review">
      <SourceConditions pair={pair} choices={choices} added={added} locate={locate} change={change} t={t} />
      {typeof result === 'string' ? (
        <p role="alert">{result}</p>
      ) : (
        result && <ObjectionAnswer key={added.map(row => row.at.start).join(',')} result={result} t={t} />
      )}
    </section>
  );
}

export function ObjectionControl({
  pair,
  way,
  choices,
  locate,
  t,
  active,
  open,
}: {
  pair: Pair;
  way: Way;
  choices: Clause[];
  locate: (at: Origin) => void;
  t: Translate;
  active?: Way;
  open: (way?: Way) => void;
}) {
  return (
    <>
      <button
        class="object-button"
        aria-expanded={active === way}
        onClick={() => open(active === way ? undefined : way)}
      >
        {active === way
          ? t('撤回异议', 'Withdraw objection')
          : way === 'forward'
            ? t('对正推反例有疑问', 'Question the forward counterexample')
            : t('对反推反例有疑问', 'Question the converse counterexample')}
      </button>
      {active === way && <ObjectionReview pair={pair} way={way} choices={choices} locate={locate} t={t} />}
    </>
  );
}

import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { conflictSample } from './paperConflict';
import { conditionChoices, conditionsSample } from './selectedConditions';
import { objectionSample, type Way } from './pairObjection';
import { ObjectionControl } from './ObjectionReview';
import { SourceConditions, ConditionReview, ScopePicker } from './ConditionReview';
import { hasScope, reviewScope, scopeSample, sharedScopes, type Scopes } from './claimScope';
import { ClaimScopeReview } from './ClaimScopeReview';
import { latex } from './paperTex';
import { sourceSelection, type Range } from './sourcePick';
import {
  directions,
  pairChoices,
  pairRecord,
  pairReport,
  pairScope,
  reviewPair,
  type Pair,
  type PairResult,
  type Clause,
} from './stepPair';
import type { Feedback } from './stepQuestion';
import { locationText, type Origin } from './texProof';

function PairAnswer({
  pair,
  review,
  choices,
  locate,
  t,
}: {
  pair: Pair;
  review: PairResult;
  choices: Clause[];
  locate: (at: Origin) => void;
  t: Translate;
}) {
  const [active, open] = useState<Way>();
  const remaining = conditionChoices(choices, pair).filter(c => !pair.selected?.includes(c));
  const [feedback, rate] = useState<Feedback>();
  const record = JSON.stringify(pairRecord(pair, review, feedback), null, 2) + '\n';
  function evidence(both: PairResult['base'], title: string) {
    return (
      <div class="pair-evidence">
        <h3>{title}</h3>
        {directions(both, t).map(({ key, title, status, lines }) => (
          <div key={key}>
            <div class={'pair-direction ' + status} role="status">
              <strong>{title}</strong>
              {lines.map((line, index) => (
                <div key={index}>{line}</div>
              ))}
            </div>
            {status === 'false' && both === (review.revised ?? review.base) && remaining.length > 0 && (
              <ObjectionControl
                pair={pair}
                way={key}
                choices={remaining}
                locate={locate}
                t={t}
                active={active}
                open={open}
              />
            )}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div class="pair-answer">
      <div>
        {review.omissions?.length && review.revised ? (
          <>
            {evidence(
              review.revised,
              t('采用当前条件 · ', 'With current conditions · ') + review.conditions.join(' ∧ '),
            )}
            <ConditionReview review={review} t={t} />
            <details>
              <summary>{t('对照仅用所选两式的结果', 'Compare with the selected pair alone')}</summary>
              {evidence(review.base, t('仅用所选两式', 'Selected pair alone'))}
            </details>
          </>
        ) : (
          <>
            {evidence(review.base, t('仅用所选两式', 'Selected pair alone'))}
            {review.revised &&
              evidence(review.revised, t('补充条件 · ', 'Added conditions · ') + review.conditions.join(' ∧ '))}
          </>
        )}
      </div>
      <label class="question-select">
        {t('答到了你想查的那一步吗？（选填）', 'Did this address your step? (optional)')}
        <select
          value={feedback ?? ''}
          onChange={e => rate((e.currentTarget.value || undefined) as Feedback | undefined)}
        >
          <option value="">{t('暂不评价', 'Leave blank')}</option>
          <option value="yes">{t('已解答', 'Yes')}</option>
          <option value="partly">{t('部分解答', 'Partly')}</option>
          <option value="no">{t('没答到', 'No')}</option>
        </select>
      </label>
      <button onClick={() => save('Pair.md', pairReport(pair, review, t))}>
        {review.omissions?.length
          ? t('下载核对报告（含原句和条件）', 'Save report with source and conditions')
          : t('下载双向核对（含两句原文）', 'Save both directions with source')}
      </button>
      <details>
        <summary>{t('预览双向反馈', 'Preview feedback')}</summary>
        <p class="fine">
          {t(
            '仅含位置、条件条数、结果类别及选项。换原句或条件前请先保存。',
            'Only positions, counts, result categories and choices. Save before changing the pair or conditions.',
          )}
        </p>
        <pre>{record}</pre>
        <button onClick={() => save('Pair.json', record)}>{t('下载双向反馈', 'Save feedback')}</button>
      </details>
    </div>
  );
}

export function PairReview({
  source,
  range,
  example,
  t,
  locate,
  seen,
}: {
  source: string;
  range?: Range;
  example: boolean;
  t: Translate;
  locate: (at: Origin) => void;
  seen: () => void;
}) {
  const choices = useMemo(() => pairChoices(source), [source]);
  const demo = example && source === conflictSample;
  const scopeDemo = example && source === scopeSample;
  const removalDemo = example && source === conditionsSample;
  const fourLines = removalDemo || (example && source === objectionSample);
  const [premise, choosePremise] = useState<Clause | undefined>(
    demo || fourLines || scopeDemo ? choices[0] : undefined,
  );
  const [conclusion, chooseConclusion] = useState<Clause | undefined>(
    fourLines ? choices[3] : scopeDemo ? choices[2] : demo ? choices[1] : undefined,
  );
  const [conditions, setConditions] = useState<Clause[]>(
    removalDemo ? choices.slice(1, 3) : scopeDemo ? choices.slice(1, 2) : [],
  );
  const [scopes, setScopes] = useState<Scopes>(
    scopeDemo && choices[1]
      ? { target: 'forward', typed: 'both', source: { [choices[1].at.start]: 'forward' } }
      : sharedScopes,
  );
  function changeConditions(items: Clause[]) {
    setConditions(items);
    const source: Scopes['source'] = {};
    for (const item of items) source[item.at.start] = scopes.source[item.at.start] ?? 'both';
    setScopes({ ...scopes, source });
  }
  const [extra, setExtra] = useState('');
  const [checked, setChecked] = useState(false);
  const hits = range && sourceSelection(source, choices, range)?.hits;
  const selected = hits?.length === 1 ? hits[0] : undefined;
  const pair = useMemo(
    () => (premise && conclusion ? { premise, conclusion, extra, example, selected: conditions } : undefined),
    [premise, conclusion, extra, example, conditions],
  );
  const review = useMemo(() => {
    if (!checked || !pair) return;
    return hasScope(pair, scopes) ? reviewScope(pair, scopes, t) : reviewPair(pair, t);
  }, [checked, pair, scopes, t]);
  const issue = choices.length ? undefined : latex(source).issue;
  const same = premise && premise === conclusion;
  function update(value: string) {
    setExtra(value);
    if (!value.trim()) setScopes({ ...scopes, typed: 'both' });
    setChecked(false);
  }
  function slot(label: string, button: string, value: Clause | undefined, choose: (v: Clause | undefined) => void) {
    function change(c?: Clause) {
      if (c === value) return;
      choose(c);
      setConditions([]);
      setScopes({ ...scopes, source: {} });
      setChecked(false);
    }
    return (
      <div class="pair-slot">
        <label>
          {label}
          <select
            aria-label={label}
            value={value?.at.start ?? ''}
            onChange={e => change(choices.find(c => String(c.at.start) === e.currentTarget.value))}
          >
            <option value="">{t('按原稿顺序选择', 'Choose in source order')}</option>
            {choices.map(c => (
              <option key={c.at.start} value={c.at.start}>
                {locationText(c.at)} · {c.text}
              </option>
            ))}
          </select>
        </label>
        {value && (
          <button class="plain" onClick={() => locate(value.at)}>
            {t('定位', 'Locate') + ' ' + locationText(value.at)}
          </button>
        )}
        {selected && <button onClick={() => change(selected)}>{button}</button>}
      </div>
    );
  }
  return (
    <section class="sheet pair-review">
      <h2>{t('核对推理方向', 'Check an implication')}</h2>
      <p class="fine">{t(...pairScope)}</p>
      {choices.length < 2 ? (
        <p>
          {source && issue
            ? t(...issue)
            : t(
                '请粘贴两条公式，每行一条，或打开一份 LaTeX 原稿。',
                'Paste two formulas on separate lines or open a LaTeX source file.',
              )}
        </p>
      ) : (
        <>
          <p class="fine">
            {selected
              ? t('当前选中 · ', 'Selected · ') + locationText(selected.at) + ' · ' + selected.text
              : range && range.start !== range.end
                ? t('请一次只选一条公式，也可以用下方列表。', 'Select one formula at a time or use the lists.')
                : t('点选原稿中的公式或使用下方列表。', 'Click a formula in the draft or use the lists below.')}
          </p>
          {slot(t('前提', 'Premise'), t('选作前提', 'Use as premise'), premise, choosePremise)}
          {slot(t('结论', 'Conclusion'), t('选作结论', 'Use as conclusion'), conclusion, chooseConclusion)}
          {same && <p role="alert">{t('请选择两处不同的原句。', 'Select two different occurrences.')}</p>}
          {pair && !same && (
            <>
              <label class="scope-target">
                {t('要核对的主张', 'Claim to check')}
                <ScopePicker
                  target
                  label={t('要核对的主张', 'Claim to check')}
                  value={scopes.target}
                  change={target => setScopes({ ...scopes, target })}
                  t={t}
                />
              </label>
              <SourceConditions
                pair={pair}
                choices={choices}
                change={changeConditions}
                scope={{
                  settings: scopes,
                  change: (row, value) => setScopes({ ...scopes, source: { ...scopes.source, [row.at.start]: value } }),
                }}
                t={t}
                locate={locate}
              />
            </>
          )}
          <label>
            {choices.length > 2
              ? t('手写补充条件（选填，每行一条）', 'Typed conditions (optional, one per line)')
              : t('补充条件（选填，每行一条）', 'Added conditions (optional, one per line)')}
            <textarea
              rows={2}
              spellcheck={false}
              placeholder={t('勾选和手写共至多六条线性条件', 'Up to six checked and typed linear conditions')}
              value={extra}
              onInput={e => update(e.currentTarget.value)}
            />
          </label>
          {extra.trim() && (
            <label class="question-select">
              {t('手写条件适用方向', 'Typed assumptions apply to')}
              <ScopePicker
                label={t('手写条件适用方向', 'Typed assumptions apply to')}
                value={scopes.typed}
                change={typed => setScopes({ ...scopes, typed })}
                t={t}
              />
            </label>
          )}
          {demo && (
            <div class="row pair-presets">
              <button onClick={() => update('y ≥ 0')}>y ≥ 0</button>
              <button onClick={() => update('x ≥ 0\ny ≥ 0')}>x ≥ 0, y ≥ 0</button>
              <button onClick={() => update('x ≤ 0\ny ≤ 0')}>x ≤ 0, y ≤ 0</button>
            </div>
          )}
          <div class="row pair-run">
            <button
              class="primary"
              disabled={!pair || same}
              onClick={() => {
                seen();
                setChecked(true);
              }}
            >
              {scopes.target === 'both'
                ? t('核对正推和反推', 'Check both directions')
                : scopes.target === 'forward'
                  ? t('核对正推', 'Check forward')
                  : t('核对反推', 'Check converse')}
            </button>
            {extra && (
              <button class="plain" onClick={() => update('')}>
                {conditions.length ? t('清空手写条件', 'Clear typed conditions') : t('清空条件', 'Clear conditions')}
              </button>
            )}
          </div>
          {pair &&
            review &&
            (typeof review === 'string' ? (
              <p role="alert">{review}</p>
            ) : 'checks' in review ? (
              <ClaimScopeReview key={JSON.stringify(scopes)} review={review} choices={choices} locate={locate} t={t} />
            ) : (
              <PairAnswer
                key={conditions.map(c => c.at.start).join(',')}
                pair={pair}
                review={review}
                choices={choices}
                locate={locate}
                t={t}
              />
            ))}
        </>
      )}
    </section>
  );
}

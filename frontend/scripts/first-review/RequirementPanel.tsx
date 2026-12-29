import { useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Translate } from './frame';
import { locationText, type Origin } from './texProof';
import type { RepairComparison } from './repairChoices';
import {
  initialRequirements,
  describeCase,
  citationRule,
  reviewRequirements,
  type Requirements,
  type RequirementContext,
  type RequirementReview,
} from './repairRequirements';

type Props = {
  ctx: RequirementContext;
  v: RepairComparison;
  t: Translate;
  locate: (at: Origin) => void;
  results: (review: RequirementReview) => ComponentChildren;
};
export function RequirementPanel({ ctx, v, t, locate, results }: Props) {
  const [rules, setRules] = useState(initialRequirements);
  const [shown, show] = useState(false);
  const review = useMemo(() => (shown ? reviewRequirements(v, ctx, rules, t) : undefined), [v, ctx, rules, shown, t]);
  function update(patch: Partial<Requirements>) {
    show(false);
    setRules(prev => ({ ...prev, ...patch }));
  }
  function check(label: string, value: boolean, change: (state: boolean) => void) {
    return (
      <label class="preserve-option">
        <input type="checkbox" checked={value} onChange={e => change(e.currentTarget.checked)} />
        {label}
      </label>
    );
  }
  const names = ctx.local.names.join(', ');
  const premises = ctx.local.given.map(x => x.text).join(' · ');
  return (
    <>
      <div class="preserve-rules">
        <div>
          <button class="plain" onClick={() => locate(v.at)}>
            {v.owner + ' · ' + locationText(v.at)}
          </button>
          <div>{t('本段题设', 'Local premises') + ' · ' + (premises || '∅')}</div>
          <div>{ctx.name + t(' 要求 ', ' requires ') + v.issue}</div>
        </div>
        <fieldset>
          <legend>{t('哪些取值必须保留？', 'Which cases must remain?')}</legend>
          {check(t('本段全部适用范围', 'Entire local domain'), rules.keepScope, keepScope => update({ keepScope }))}
          {ctx.later.length > 0 &&
            check(t('后续陈述的全部适用范围', 'All dependent domains'), rules.keepLater, keepLater =>
              update({ keepLater }),
            )}
          {ctx.boundaries.map(b =>
            check(describeCase(b), rules.boundaries.includes(b.id), checked =>
              update({
                boundaries: checked ? [...rules.boundaries, b.id] : rules.boundaries.filter(id => id !== b.id),
              }),
            ),
          )}
          {names && (
            <label>
              {t('另填本段等式（可选）', 'Another local equality (optional)')}
              <input
                type="text"
                aria-label={t('本段等式', 'Local equality')}
                placeholder={t('可用变量 ', 'Variables ') + names}
                value={rules.custom}
                onInput={e => update({ custom: e.currentTarget.value })}
              />
            </label>
          )}
          {ctx.local.names.length > 1 && (
            <small>
              {t(
                '保留所有满足原题设和所填等式的取值。',
                'Keep every point satisfying the original premises and your equality.',
              )}
            </small>
          )}
        </fieldset>
        <fieldset>
          <legend>{t('允许怎样修改？', 'Which edits are allowed?')}</legend>
          <label>
            {t('本处引用', 'This citation')}
            <select
              aria-label={t('本处引用', 'This citation')}
              value={rules.citation}
              onChange={e => update({ citation: e.currentTarget.value as Requirements['citation'] })}
            >
              {(['any', 'same', 'noSwap'] as const).map(c => (
                <option value={c}>{citationRule(c, ctx, t)}</option>
              ))}
            </select>
          </label>
          {check(t('不新增证明行', 'No added proof lines'), !rules.allowExtra, checked =>
            update({ allowExtra: !checked }),
          )}
          {check(t('符合要求时，优先少改行数', 'Prefer fewer edits among matches'), rules.fewest, fewest =>
            update({ fewest }),
          )}
        </fieldset>
        <div class="row">
          <button class="primary" onClick={() => show(true)}>
            {t('按要求比较', 'Compare with requirements')}
          </button>
          <button class="plain" onClick={() => update(initialRequirements)}>
            {t('清空要求', 'Clear requirements')}
          </button>
        </div>
      </div>
      {typeof review === 'string' ? (
        <p role="alert">{review}</p>
      ) : (
        review && (
          <>
            <div role="status" class={'chain-verdict' + (review.fits.length ? '' : ' pending')}>
              <strong>{review.counts}</strong>
              {review.summary.map(s => (
                <div>{s}</div>
              ))}
              <div>{review.note}</div>
            </div>
            {results(review)}
          </>
        )
      )}
    </>
  );
}

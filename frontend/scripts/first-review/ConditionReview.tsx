import type { Translate } from './frame';
import { scopeLabel, scopeOf, targetLabel, type Scopes, type Scope } from './claimScope';
import {
  conditionChoices,
  conditionOrigin,
  linearClause,
  omissionDetails,
  omissionScope,
  sourceLabel,
} from './selectedConditions';
import type { Clause, Pair, PairResult } from './stepPair';
import { locationText, type Origin } from './texProof';

export function ScopePicker({
  label,
  value,
  change,
  t,
  target = false,
}: {
  label: string;
  value: Scope;
  change: (v: Scope) => void;
  t: Translate;
  target?: boolean;
}) {
  const display = target ? targetLabel : scopeLabel;
  return (
    <select
      class="scope-picker"
      aria-label={label}
      value={value}
      onChange={e => change(e.currentTarget.value as Scope)}
    >
      {(['both', 'forward', 'converse'] as const).map(v => (
        <option key={v} value={v}>
          {display(v, t)}
        </option>
      ))}
    </select>
  );
}

type SelectionProps = {
  pair: Pair;
  choices: Clause[];
  added?: Clause[];
  scope?: { settings: Scopes; change: (row: Clause, value: Scope) => void };
  change: (items: Clause[]) => void;
  locate: (at: Origin) => void;
  t: Translate;
};
export function SourceConditions({ pair, choices, added, scope, change, locate, t }: SelectionProps) {
  const options = added ? choices : conditionChoices(choices, pair);
  if (!options.length) return null;
  const selected = added ?? pair.selected ?? [];
  function toggle(c: Clause, checked: boolean) {
    change(options.filter(item => (item === c ? checked : selected.includes(item))));
  }
  return (
    <fieldset class="source-conditions">
      <legend>
        {added
          ? t('反例漏用了哪些条件？', 'Which assumptions did the counterexample miss?')
          : t('从原稿勾选条件', 'Choose conditions from the draft')}
      </legend>
      <p class="fine">
        {added
          ? t(
              '只复核这一个方向。保留已有条件，勾选后立即代入原取值。',
              'Recheck this direction only. Keep existing conditions and test each selection at the original values.',
            )
          : t(
              '勾选后可指定每条条件适用的方向。默认两个方向共用。',
              'Choose where each checked assumption applies. The default is both directions.',
            )}
      </p>
      <div class="condition-list">
        {options.map(c => {
          const term = linearClause(c.text);
          const checked = selected.includes(c);
          return (
            <div key={c.at.start} class={'condition-row' + (checked ? ' active' : '')}>
              <label>
                <input
                  type="checkbox"
                  aria-label={(added ? t('补入 ', 'Add ') : '') + sourceLabel(c)}
                  checked={checked}
                  disabled={!term}
                  onChange={e => toggle(c, e.currentTarget.checked)}
                />
                <span>
                  {term ? conditionOrigin(c, term.text, t) : sourceLabel(c)}
                  {!term && (
                    <small>
                      {t('需人工核对，请选择线性条件。', 'Manual review required. Choose a linear comparison.')}
                    </small>
                  )}
                </span>
              </label>
              <button class="plain" onClick={() => locate(c.at)}>
                {(added ? t('查看原文', 'View source') : t('定位', 'Locate')) + ' ' + locationText(c.at)}
              </button>
              {checked && scope && (
                <ScopePicker
                  label={locationText(c.at) + t(' 适用方向', ' applies to')}
                  value={scopeOf(scope.settings, c)}
                  change={v => scope.change(c, v)}
                  t={t}
                />
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ConditionReview({ review, t }: { review: PairResult; t: Translate }) {
  const trials = omissionDetails(review, t);
  if (!trials.length) return null;
  return (
    <section class="condition-review">
      <h3>{t('逐条撤去', 'One condition at a time')}</h3>
      <p class="fine">{t(...omissionScope)}</p>
      {trials.map(({ clause, title, tests }) => (
        <div class="condition-trial" key={clause.at.start}>
          <strong>{title}</strong>
          {tests.map(({ title, lines, changed }) => (
            <details key={title} open={changed}>
              <summary>{title}</summary>
              {lines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </details>
          ))}
        </div>
      ))}
    </section>
  );
}

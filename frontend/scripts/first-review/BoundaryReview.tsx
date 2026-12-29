import { useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import type { FixedDeclaration } from './fixedMesh';
import {
  argument,
  boundaryReport,
  bounds,
  conditionText,
  direct,
  explain,
  finding,
  flags,
  initialConditions,
  restrictions,
  titles,
  trialProof,
  witness,
  type Conditions,
  type BoundaryClaim,
} from './boundary';

declare const PAPER_REFERENCES: { boundary: string };

function Experiment({
  t,
  trial,
  set,
  closed,
}: {
  t: Translate;
  trial: Conditions;
  set: (value: Conditions) => void;
  closed: boolean;
}) {
  const bad = witness(trial);
  const [example, why] = explain(trial, t);
  return (
    <div class="spread detail fixed-findings boundary-experiment">
      <section class="sheet">
        <h2>{t('哪些假设可以删？', 'Which assumptions can go?')}</h2>
        <label class="bound-choice">
          {t('步长条件', 'Step bound')}
          <select
            value={trial.bound}
            onChange={e => set({ ...trial, bound: e.currentTarget.value as Conditions['bound'] })}
          >
            {Object.entries(bounds).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <fieldset aria-label={t('保留的假设', 'Retained assumptions')}>
          {flags.map(key => (
            <label key={key}>
              <input
                type="checkbox"
                checked={trial[key]}
                onChange={e => set({ ...trial, [key]: e.currentTarget.checked })}
              />
              {restrictions[key]}
            </label>
          ))}
        </fieldset>
        <div class="row">
          <button onClick={() => set(direct)}>{t('试试只留两条', 'Try two assumptions')}</button>
          <button class="plain" onClick={() => set(initialConditions(closed))}>
            {t('恢复原稿条件', 'Reset to draft')}
          </button>
        </div>
      </section>
      <section class="paper" aria-live="polite">
        <h2 class={bad ? 'different' : 'same'}>
          {bad
            ? t('反例', 'Counterexample')
            : t('对所有满足条件的实数成立', 'Valid for all reals satisfying the assumptions')}
        </h2>
        <pre>{example}</pre>
        <p>{why}</p>
        <p class="fine">
          {t(
            '只试算上面的假设，修订副本另行决定。',
            'Exploring these assumptions is independent of edits to the copy.',
          )}
        </p>
      </section>
    </div>
  );
}

export function BoundaryReview({
  claim,
  decl,
  t,
  copy,
}: {
  claim: BoundaryClaim;
  decl: FixedDeclaration;
  t: Translate;
  copy?: FixedDeclaration;
}) {
  const { kind, at } = claim;
  const step = decl.boundary;
  const [trial, set] = useState(() => initialConditions(step?.closed ?? claim.closed));
  if (step?.kind !== kind)
    return (
      <p class="notice">
        {t(
          '这条声明的前提或结论与已核对的形式不同。请人工确认选择和附加条件。',
          'The assumptions or conclusion differ from the checked forms. Check the pairing and any additional restrictions.',
        )}
      </p>
    );
  const same = claim.closed === step.closed;
  const basis = argument(kind, t);
  return (
    <div class="boundary-review">
      <div class="spread detail fixed-quotes">
        <section class="sheet">
          <h2>
            {t(...titles[kind])} · {t('原文', 'Manuscript')} L{at.line}
          </h2>
          <pre>{at.text}</pre>
          <strong>{conditionText(kind, claim.closed)}</strong> · {finding(kind, claim.closed, t)}
        </section>
        <section class="sheet">
          <h2>
            Lean · {decl.heading.qualifiedName} · L{step.line}
          </h2>
          <pre>{step.text}</pre>
          <strong class={same ? 'same' : 'different'}>
            {same ? t('与原文一致', 'Matches manuscript') : t('与原文有差异', 'Differs from manuscript')}
          </strong>{' '}
          · {finding(kind, step.closed, t)}
          {decl.heading.sorry && (
            <p class="fine">{t('原稿仍有证明占位符。', 'A proof placeholder remains in the draft.')}</p>
          )}
        </section>
      </div>
      <section class="paper boundary-argument">
        <h2>{t('取等号时会怎样？', 'What happens at equality?')}</h2>
        <div class="spread detail">
          <div>
            <pre>{basis.formula}</pre>
            <p>{basis.reason}</p>
          </div>
          <div>
            <p>{basis.proof}</p>
            <p class="fine">Boundary.lean · {basis.names}</p>
          </div>
        </div>
      </section>
      {kind === 'divide' && <Experiment trial={trial} set={set} t={t} closed={step.closed} />}
      <div class="row fixed-actions">
        <button
          onClick={() =>
            save('Boundary.lean', PAPER_REFERENCES.boundary + (kind === 'divide' ? trialProof(trial) : ''))
          }
        >
          {kind === 'divide'
            ? t('下载本次试算的 Lean 证明', 'Download Lean proof for this selection')
            : t('下载 Lean 证明', 'Download Lean proofs')}
        </button>
        <button onClick={() => save('BoundaryReview.md', boundaryReport(claim, decl, t, trial, copy))}>
          {t('下载本条复核报告', 'Download step report')}
        </button>
      </div>
    </div>
  );
}

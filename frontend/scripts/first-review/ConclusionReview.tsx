import type { Translate } from './frame';
import type { Application } from './lemmaApplication';
import { actionLines, actionTitle, focusHeading, proofSections, scopeNote, type LemmaAction } from './lemmaConclusions';
import type { Lemma } from './lemmaSource';
import { locationText } from './texProof';

type PickerProps = { lemma: Lemma; value?: number; onPick: (index?: number) => void; t: Translate };
export function ConclusionPicker({ lemma, value, onPick, t }: PickerProps) {
  if (lemma.results.length < 2) return null;
  return (
    <label class="question-select">
      {t('本行用到哪条结论？', 'Which conclusion is used here?')}
      <select
        value={value ?? ''}
        onChange={e => onPick(e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value))}
      >
        <option value="">{t('合用全部结论', 'Use all conclusions together')}</option>
        {lemma.results.map((site, i) => (
          <option key={i} value={i}>
            {i + 1} · {locationText(site.at)} · {site.term.text}
          </option>
        ))}
      </select>
    </label>
  );
}
export function ConclusionProofs({ r, t }: { r: Application; t: Translate }) {
  const f = r.focus;
  if (!f) return null;
  return (
    <>
      <strong>{focusHeading(r, t)}</strong>
      <p class="fine">{scopeNote(t)}</p>
      {proofSections(r, t).map((s, i) => (
        <details
          key={i}
          open={i === 0 || f.source.status !== 'valid' || f.local.status !== 'valid' || f.line !== f.local}
        >
          <summary>
            {s.title} · {s.result}
          </summary>
          {s.lines.map((line, j) => (
            <div key={j}>{line}</div>
          ))}
        </details>
      ))}
      <strong>{t('引用原引理的全部假设', 'All hypotheses for the citation')}</strong>
    </>
  );
}
type PlanProps = { r: Application; t: Translate; action?: LemmaAction; choose?: (v?: LemmaAction) => void };
export function ConclusionPlan({ r, t, action, choose }: PlanProps) {
  if (!r.focus && !r.path) return null;
  const allowed = (r.path?.status ?? r.focus?.line.status) === 'valid';
  return (
    <div class="conclusion-plan">
      {choose ? (
        <label class="question-select">
          {t('你打算如何处理本行？', 'How do you plan to handle this line?')}
          <select
            value={action ?? ''}
            onChange={e => choose((e.currentTarget.value || undefined) as LemmaAction | undefined)}
          >
            <option value="">{actionTitle(undefined, t)}</option>
            <option value="keep">{actionTitle('keep', t)}</option>
            <option value="supply">{actionTitle('supply', t)}</option>
            <option value="derive" disabled={!allowed}>
              {actionTitle('derive', t)}
            </option>
          </select>
        </label>
      ) : (
        <strong>
          {t('上次选择 · ', 'Previous plan · ')}
          {actionTitle(action, t)}
        </strong>
      )}
      {choose && !allowed && (
        <p class="fine">
          {t('当前允许的条件还无法支持直接改写。', 'The local assumptions do not support a direct rewrite yet.')}
        </p>
      )}
      {action && (
        <div class="condition-trial">
          {actionLines(r, action, t).map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
}

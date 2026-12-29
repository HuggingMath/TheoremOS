import type { Translate } from './frame';
import type { Application } from './lemmaApplication';
import { pathChange, pathNote, pathTitle, type PathChoice, type PathPreference } from './proofPaths';
import { locationText, type Origin } from './texProof';

type SelectorProps = { at: Origin; value: PathChoice; t: Translate; change: (mode: PathPreference) => void };
export function PathPreferencePicker({ at, value, t, change }: SelectorProps) {
  const mode = value.prefer?.includes(at.start) ? 'prefer' : value.avoid?.includes(at.start) ? 'avoid' : 'normal';
  return (
    <select
      class="path-pref"
      aria-label={t('直证偏好 ', 'Direct proof preference ') + locationText(at)}
      value={mode}
      onChange={e => change(e.currentTarget.value as PathPreference)}
    >
      <option value="normal">{t('可用', 'Allow')}</option>
      <option value="prefer">{t('优先', 'Prefer')}</option>
      <option value="avoid">{t('避开', 'Avoid')}</option>
    </select>
  );
}

type Props = { r: Application; previous?: Application; t: Translate; choose?: (use?: number[]) => void };
export function ProofPathReview({ r, previous, t, choose }: Props) {
  const path = r.path;
  if (!path) return null;
  const difference = pathChange(r, previous, t);
  return (
    <section class="proof-paths">
      <strong>{pathTitle(path, t)}</strong>
      {path.summary.map((s, i) => (
        <div key={i}>{s}</div>
      ))}
      <div class={'pair-direction ' + (path.status === 'valid' ? 'valid' : 'false')}>
        {path.derivation.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      {path.options.length > 1 && (
        <>
          <p class="fine">{t('下列反例只比较两组条件。', 'Each witness below compares just the two groups.')}</p>
          {path.options.map(
            (o, i) =>
              o.comparison && (
                <div class="path-alternative" key={i}>
                  <strong>{o.label}</strong>
                  <div>{o.comparison.title}</div>
                  {o.comparison.lines.map((line, j) => (
                    <div key={j}>{line}</div>
                  ))}
                  {choose && (
                    <button class="plain" onClick={() => choose(o.offsets)}>
                      {t('采用方案 ', 'Use option ') + (i + 1)}
                    </button>
                  )}
                </div>
              ),
          )}
          {choose && path.manual && (
            <button class="plain" onClick={() => choose()}>
              {t('按偏好自动选择', 'Select by preference')}
            </button>
          )}
        </>
      )}
      {difference && (
        <details open>
          <summary>{difference.title}</summary>
          {difference.lines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </details>
      )}
      {!choose && <p class="fine">{pathNote(t)}</p>}
    </section>
  );
}

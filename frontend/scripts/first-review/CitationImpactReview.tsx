import { useMemo, useState } from 'preact/hooks';
import type { CompareMode } from './repairRequirements';
import { RepairChoices } from './RepairChoicePanel';
import { save, type Translate } from './frame';
import { impactIndex, impactReport, reviewImpact, type Substitutions } from './citationImpact';
import { locationText, type Origin } from './texProof';

type Props = { compare?: CompareMode; source: string; baseline: string; t: Translate; locate: (at: Origin) => void };
export function CitationImpactReview({ source, baseline, t, locate, compare = 'closed' }: Props) {
  const [root, setRoot] = useState('');
  const [overrides, setOverrides] = useState<Substitutions>({});
  const index = useMemo(() => (source ? impactIndex(source, baseline, t) : undefined), [source, baseline, t]);
  const v = useMemo(
    () =>
      index && typeof index !== 'string' ? reviewImpact(index, root || index.roots[0]!.key, overrides, t) : undefined,
    [index, root, overrides, t],
  );
  function update(start: number, name: string, value: string) {
    setOverrides(all => ({ ...all, [start]: { ...all[start], [name]: value } }));
  }
  return (
    <section class="sheet lemma-review chain-repair impact-review">
      <h2>{t('哪些证明受影响？', 'Which proofs are affected?')}</h2>
      {!source && (
        <p>
          {t(
            '打开新稿可追踪引用。也可以先把原稿设为上版，再编辑或打开新稿。',
            'Open a draft to trace citations. To compare, set a baseline before editing or opening a revised draft.',
          )}
        </p>
      )}
      {typeof index === 'string' && <p role="alert">{index}</p>}
      {index && typeof index !== 'string' && v && (
        <>
          <label>
            {t('追踪的引理或定理', 'Statement to trace')}
            <select
              aria-label={t('追踪来源', 'Trace source')}
              value={v.root.key}
              onChange={e => setRoot(e.currentTarget.value)}
            >
              {index.roots.map(r => (
                <option value={r.key}>
                  {r.name}
                  {r.key.startsWith('#') && r.name !== r.key ? ' · ' + r.key : ''}
                  {r.changed ? t(' · 陈述有变化', ' · statement changed') : ''}
                </option>
              ))}
            </select>
          </label>
          <div class="lemma-evidence">
            {v.before && (
              <div class="lemma-formula">
                {t('上版', 'Earlier')} · {v.before}
              </div>
            )}
            <div class="lemma-formula">
              {t('本稿', 'Current')} ·{' '}
              {v.root.now ? (
                <button class="plain" onClick={() => locate(v.root.now!.at)}>
                  {v.now}
                </button>
              ) : (
                v.now
              )}
            </div>
          </div>
          <div class={'chain-verdict' + (v.counts.needsReview || v.earlier.length ? ' pending' : '')} role="status">
            <strong>{v.summary}</strong>
            {v.attention.map(x => (
              <div>
                <button class="plain" onClick={() => locate(x.at)}>
                  {x.text}
                </button>
              </div>
            ))}
          </div>
          <RepairChoices
            key={v.root.key + JSON.stringify(overrides)}
            index={index}
            impact={v}
            overrides={overrides}
            t={t}
            locate={locate}
            open={compare}
          />
          {v.entries.map((item, i) => {
            const { u, substitution: sub } = item;
            const title = locationText(u.at) + ' · ' + item.title;
            const alert = item.status !== 'ready' || item.claimFails;
            return (
              <div class={'chain-row' + (alert ? ' affected' : '')} key={v.root.key + ':' + i}>
                <strong>{item.heading}</strong>
                <div>
                  <button class="plain finding" onClick={() => locate(u.at)}>
                    {title}
                  </button>
                </div>
                {u.goal && (
                  <div class="lemma-formula">
                    {t('本行', 'This line')} ·{' '}
                    <button class="plain" onClick={() => locate(u.goal!.at)}>
                      {u.goal.text}
                    </button>
                  </div>
                )}
                {sub &&
                  sub.names.length > 0 &&
                  sub.options.length > 0 &&
                  (sub.options.length > 1 || sub.names.length > 1) && (
                    <fieldset class="lemma-fields">
                      <legend>
                        {item.sameSymbols
                          ? t('核实两版共用的变量对应', 'Check the substitution for both drafts')
                          : t('核实本稿的变量对应', 'Check the current substitution')}
                      </legend>
                      <div class="row">
                        {sub.names.map(name => (
                          <label>
                            {name} →
                            <select
                              aria-label={locationText(u.at) + t(' 代入变量 ', ' Map ') + name}
                              value={sub.values[name] ?? ''}
                              onChange={e => update(u.at.start, name, e.currentTarget.value)}
                            >
                              <option value="">{t('选择', 'Select')}</option>
                              {sub.options.map(n => (
                                <option value={n}>{n}</option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                {item.claim && <div>{item.claim}</div>}
                <details open={alert && item.status !== 'upstream'}>
                  <summary>{t('本稿依据', 'Current evidence')}</summary>
                  {item.lines.map(line => (
                    <div class="lemma-formula">{line}</div>
                  ))}
                </details>
                {item.prior ? (
                  <details>
                    <summary>
                      {t('上版对照', 'Compare earlier use')} · {item.change}
                    </summary>
                    {item.priorLines.map(line => (
                      <div class="lemma-formula">{line}</div>
                    ))}
                  </details>
                ) : (
                  v.before && <small>{t('上版无唯一对应的引用。', 'No unique match in the earlier draft.')}</small>
                )}
              </div>
            );
          })}
          {v.earlier.length > 0 && (
            <div class="lemma-evidence">
              <h3>{t('上版引用在本次范围中未配对', 'Earlier uses unmatched in this trace')}</h3>
              {v.earlier.map(line => (
                <div>{line}</div>
              ))}
            </div>
          )}
          <p>
            <small>{v.note}</small>
          </p>
          <button class="primary" onClick={() => save('TheoremOS-impact.md', impactReport(v, t))}>
            {t('下载影响报告（含原文）', 'Save impact report with excerpts')}
          </button>
        </>
      )}
    </section>
  );
}

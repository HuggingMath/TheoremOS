import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import type { Impact, Index, Substitutions } from './citationImpact';
import { canCompare, compareRepairs, choicesReport, lineCount, type RepairComparison } from './repairChoices';
import { RequirementPanel } from './RequirementPanel';
import { requirementContext, requirementReport, type CompareMode, type RequirementReview } from './repairRequirements';
import { locationText, type Origin } from './texProof';

type Props = {
  index: Index;
  impact: Impact;
  overrides: Substitutions;
  t: Translate;
  locate: (at: Origin) => void;
  open: CompareMode;
};
export function RepairChoices({ index, impact, overrides, t, locate, open }: Props) {
  const [mode, setMode] = useState(open);
  const expanded = mode !== 'closed';
  const requirements = mode === 'requirements';
  const [selected, select] = useState(-1);
  const candidates = impact.entries.filter(canCompare);
  const row = candidates.find(r => r.u.at.start === selected) ?? candidates[0];
  const review = useMemo(
    () => (expanded && row ? compareRepairs(index, row, overrides, t) : undefined),
    [expanded, index, row, overrides, t],
  );
  const ctx = useMemo(
    () => (requirements && row ? requirementContext(index, row) : undefined),
    [requirements, index, row],
  );
  if (!row) return null;
  return (
    <div class="repair-choices">
      <div class="row">
        <h3>{t('比较修法', 'Compare repairs')}</h3>
        <button
          class={expanded ? 'plain' : 'primary'}
          aria-expanded={requirements}
          onClick={() => setMode(requirements ? 'closed' : 'requirements')}
        >
          {requirements ? t('收起要求', 'Hide requirements') : t('先选保留要求', 'Set requirements')}
        </button>
        <button
          class="plain"
          aria-expanded={mode === 'compare'}
          onClick={() => setMode(mode === 'compare' ? 'closed' : 'compare')}
        >
          {mode === 'compare' ? t('收起比较', 'Hide comparison') : t('比较修改代价', 'Compare revision costs')}
        </button>
      </div>
      {review && (
        <>
          {candidates.length > 1 && (
            <label>
              {t('要修改的引用', 'Citation to revise')}
              <select
                aria-label={t('要修改的引用', 'Citation to revise')}
                value={row.u.at.start}
                onChange={e => select(Number(e.currentTarget.value))}
              >
                {candidates.map(r => (
                  <option value={r.u.at.start}>
                    {locationText(r.u.at) + ' · ' + r.u.owner.name + ' · ' + (r.requirement ?? r.title)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {requirements ? (
            ctx ? (
              <RequirementPanel
                key={row.u.at.start}
                ctx={ctx}
                v={review}
                t={t}
                locate={locate}
                results={a => <RepairTable v={review} t={t} locate={locate} review={a} />}
              />
            ) : (
              <p role="alert">{t('请人工核实本段题设和目标。', 'Review the original premises and goal manually.')}</p>
            )
          ) : (
            <RepairTable key={row.u.at.start} v={review} t={t} locate={locate} />
          )}
        </>
      )}
    </div>
  );
}
function RepairTable({
  v,
  t,
  locate,
  review,
}: {
  v: RepairComparison;
  t: Translate;
  locate: (at: Origin) => void;
  review?: RequirementReview;
}) {
  const [method, choose] = useState('');
  const rows = review?.ordered ?? v.plans.map(plan => ({ plan }));
  const plan = rows.find(r => r.plan.method === method)?.plan ?? rows[0]?.plan;
  const assessment = review?.ordered.find(r => r.plan === plan);
  return (
    <>
      {!review && (
        <div class="choice-context">
          <button class="plain" onClick={() => locate(v.at)}>
            {locationText(v.at) + ' · ' + v.owner}
          </button>
          <div>
            {v.issue +
              ' · ' +
              t('后续引用 ', 'Dependent uses ') +
              v.downstream +
              t(' · 当前待核 ', ' · Flagged ') +
              v.before.length}
          </div>
        </div>
      )}
      {v.limitations.map(s => (
        <p class="fine">{s}</p>
      ))}
      {plan && (
        <>
          <table aria-label={t('修法对照', 'Revision comparison')}>
            <thead>
              <tr>
                <th>{t('选择修法', 'Choose an edit')}</th>
                <th>{t('改动行数', 'Lines edited')}</th>
                <th>{t('适用范围', 'Scope')}</th>
                <th>{t('后文待核', 'To review')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ plan: p }, i) => (
                <tr class={p === plan ? 'choice-active' : ''}>
                  <th scope="row">
                    <button aria-pressed={p === plan} class="plain" onClick={() => choose(p.method)}>
                      {p.name}
                    </button>
                    {review && (
                      <span class={'preserve-status ' + review.ordered[i]!.status}>{review.ordered[i]!.label}</span>
                    )}
                  </th>
                  <td>{lineCount(p, t)}</td>
                  <td class={p.lost.length ? 'choice-alert' : ''}>
                    {p.lost.length ? t('缩小 ', 'Narrower ') + p.lost.length + t(' 条', '') : t('保留', 'Kept')}
                  </td>
                  <td class={p.remaining ? 'choice-alert' : ''}>{p.remaining}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div class="choice-detail" aria-live="polite">
            <strong>
              {plan.name}
              {assessment && ' · ' + assessment.label}
            </strong>
            {assessment?.checks.map(check => (
              <div class={check.ok ? '' : 'choice-alert'}>
                {(check.ok ? t('满足', 'Met') : t('冲突', 'Conflict')) + ' · ' + check.label + ' · ' + check.text}
              </div>
            ))}
            {plan.scope.map(s => (
              <div class="choice-alert">{s}</div>
            ))}
            {plan.notes.map(s => (
              <div class="choice-alert">{s}</div>
            ))}
            {plan.changed.map(change => (
              <div class="choice-edit">
                <button class="plain" onClick={() => locate(change.at)}>
                  {t('定位原文 ', 'Original ') + locationText(change.at)}
                </button>
                <pre class="choice-before">{'− ' + change.before}</pre>
                <pre class="choice-after">{'+ ' + change.after.replace(/\r\n?|\n/gu, '\n+ ')}</pre>
              </div>
            ))}
            {plan.checks.length > 0 && (
              <div class="choice-later">
                <strong>{t('试改后的后文引用', 'Dependent uses after editing')}</strong>
                {plan.checks.map(r => (
                  <div class={r.pending ? 'choice-alert' : ''}>{r.text}</div>
                ))}
              </div>
            )}
            <details key={plan.method}>
              <summary>{t('查看本处推导与题设', 'Check the local reasoning')}</summary>
              {plan.evidence.map(s => (
                <div class="lemma-formula">{s}</div>
              ))}
            </details>
          </div>
          <div class="row choice-save">
            {(!assessment || assessment.status === 'fits') && (
              <button class="primary" onClick={() => save('TheoremOS-' + plan.method + '.tex', plan.source)}>
                {t('下载所选试改稿', 'Save selected draft')}
              </button>
            )}
            {review ? (
              <button onClick={() => save('TheoremOS-requirements.md', requirementReport(review, t))}>
                {t('下载要求与修法对照', 'Save requirements and repairs')}
              </button>
            ) : (
              <button onClick={() => save('TheoremOS-choices.md', choicesReport(v, t))}>
                {t('下载全部修法对照', 'Save full comparison')}
              </button>
            )}
          </div>
          <p class="fine">
            {v.note +
              ' ' +
              t(
                '试改稿含全文，对照报告含摘录。',
                'The draft contains the full source and the report includes excerpts.',
              )}
          </p>
        </>
      )}
    </>
  );
}

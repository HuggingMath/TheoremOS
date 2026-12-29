import { useState } from 'preact/hooks';
import { diagnosisLabels } from '../../apps/web/client/proofDiagnosisReport';
import { issueOrder, type ProofReport } from './proofReport';

type Props = { report: ProofReport; english: boolean };
export function ProofView({ report, english }: Props) {
  const l = diagnosisLabels(english ? 'en' : 'zh');
  const { tx } = l;
  const order = issueOrder(report);
  const [selected, select] = useState(order[0] ?? report.steps.length);
  const row = report.steps[selected - 1]!;
  const { manuscript } = report;
  const leanLabels: Record<string, string> = {
    checked: tx('已核对所列命题', 'Listed claim checked'),
    not_run: tx('未提交核验', 'Not submitted'),
    busy: tx('服务繁忙', 'Service busy'),
    timeout: tx('核验超时', 'Timed out'),
  };
  const title = (s: typeof row) =>
    s.category
      ? l.category[s.category]
      : s.issue
        ? tx('请核查', 'Check step')
        : s.given
          ? tx('题设', 'Given')
          : s.impact
            ? l.impact[s.impact]
            : s.ai
              ? l.verdict[s.ai.verdict]
              : tx('原文', 'Source');
  const related = report.steps.filter(s => s.uses?.includes(selected)).map(s => s.step);
  return (
    <div class="evidence proof-view">
      <h3>{tx('原稿与核查意见', 'Draft and review')}</h3>
      {manuscript.problem && (
        <p>
          {manuscript.problemGiven ? tx('额外题设 · ', 'Additional given · ') : ''}
          {manuscript.problem}
        </p>
      )}
      {manuscript.citations.map((s, i) => (
        <details key={i}>
          <summary>{s.label}</summary>
          <blockquote>{s.quote}</blockquote>
        </details>
      ))}
      {report.model && !report.model.aligned && (
        <p role="alert">{tx('初审未能完整定位。请对照原答。', 'Incomplete mapping. Check the original reply.')}</p>
      )}
      {order.length > 0 && (
        <p>
          {tx('核查顺序', 'Review order')}　{order.join(' → ')}
        </p>
      )}
      <label>
        {tx('选择原文行', 'Choose a source line')}
        <select value={selected} onChange={e => select(Number(e.currentTarget.value))}>
          {report.steps.map(s => (
            <option value={s.step} key={s.step}>
              {tx('第 ' + s.sourceLine + ' 行', 'Line ' + s.sourceLine)} · {title(s)}
            </option>
          ))}
        </select>
      </label>
      <div key={row.step} aria-live="polite">
        <blockquote>{row.quote}</blockquote>
        <strong>{title(row)}</strong>
        {row.guidance?.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
        {!row.guidance && row.referenceGap && (
          <p>
            {tx('引用待核对 · 第 ', 'Check reference · Step ')}
            {row.referenceGap}
            {tx(' 步', '')}
          </p>
        )}
        {!row.guidance && row.arithmetic?.witness && (
          <p>
            {tx('请核对取值', 'Check the value')}　{row.arithmetic.variable} = {row.arithmetic.witness.x}
          </p>
        )}
        {row.uses?.length ? (
          <p>
            {tx('用到的步骤', 'Uses steps')}　{row.uses.join(', ')}
          </p>
        ) : null}
        {related.length > 0 && (
          <p>
            {tx('直接使用本步', 'Directly used by')}　{related.join(', ')}
          </p>
        )}
        {row.impact && title(row) !== l.impact[row.impact] && <p>{l.impact[row.impact]}</p>}
        {row.ai && (
          <details open={!row.guidance && row.issue}>
            <summary>
              {tx('初审 AI', 'Initial review')} · {l.verdict[row.ai.verdict]}
            </summary>
            <p>{row.ai.basis}</p>
            <p>{row.ai.conditions}</p>
            <p>{row.ai.next}</p>
          </details>
        )}
        {row.appeals?.map((item, i) => (
          <details key={i}>
            <summary>
              {tx('复议', 'Reconsideration')} · {l.decision[item.decision]}
            </summary>
            <p>{item.reason}</p>
            <p>{item.opinion?.basis}</p>
            <p>{item.opinion?.next}</p>
          </details>
        ))}
        {row.arithmetic?.lean && (
          <details>
            <summary>
              {tx('报告中的 Lean 核验', 'Reported Lean result')} ·{' '}
              {leanLabels[row.leanStatus] ?? tx('未确认', 'Unconfirmed')}
            </summary>
            <pre>{row.arithmetic.lean}</pre>
          </details>
        )}
      </div>
      <details>
        <summary>{tx('完整原稿与核验范围', 'Full text and scope')}</summary>
        <pre>{manuscript.text}</pre>
        <p>{report.scope}</p>
      </details>
    </div>
  );
}

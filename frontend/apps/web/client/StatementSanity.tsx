import type { StatementRisk, StatementSanity } from '../shared';
import { t } from '../i18n';
import { tx } from './researchShared';

type PanelProps = {
  sanity: StatementSanity;
  compact?: boolean;
  onJump?(position: { line: number; column: number }): void;
};

function suggestion({ kind, symbol }: StatementRisk) {
  switch (kind) {
    case 'timeDerivative':
      return tx(
        `请核查 ${symbol} 各分量随时间的变化。Lean 的 deriv 在跳点取 0。可先试终点跳变，再按原意要求各分量在闭区间连续、内部可微。`,
        `Check the time dependence of ${symbol}. Lean's deriv returns 0 at a jump. Try a jump at the endpoint and consider continuity on the closed interval and differentiability in the interior.`,
      );
    case 'derivative':
      return tx(
        `请核查 ${symbol} 的可微性。Lean 在不可微处将导数取为 0。按所需阶数检查 Differentiable 或 ContDiff。`,
        `Check differentiability of ${symbol}. Lean assigns zero at points of non-differentiability. Check Differentiable or ContDiff at the required order.`,
      );
    case 'denominator':
      return tx(
        `分母 ${symbol} 可能为 0。先代入 0 检查结论。若原题要求分母非零，可补充 ${symbol} ≠ 0。`,
        `The denominator ${symbol} may vanish. Try zero and add ${symbol} ≠ 0 if required by the original problem.`,
      );
    case 'integral':
      return tx(
        `请核查 ${symbol} 的可积性。Lean 将不可积函数的 Bochner 积分取为 0。检查积分域上的 Integrable 或 IntegrableOn。`,
        `Check integrability of ${symbol}. Lean assigns zero to the Bochner integral of a non-integrable function. Check Integrable or IntegrableOn on this domain.`,
      );
    case 'continuity':
      return tx(
        `请核查 ${symbol} 在极限点的取值。如果需要函数值等于极限，可检查 ContinuousAt。`,
        `Check the value of ${symbol} at the limit point. Consider ContinuousAt if the value needs to equal the limit.`,
      );
  }
}

export function StatementSanityPanel({ sanity, compact, onJump }: PanelProps) {
  const { refutations, risks, search, phase } = sanity;
  const refuted = search === 'refuted';
  const title = phase === 'stalled' ? tx('停滞复查', 'Stall review') : tx('可证性预检', 'Statement check');
  const status = refuted
    ? t('Lean 已验证 {0} 个目标的反例', refutations.length)
    : search === 'unavailable'
      ? tx('反例搜索暂不可用', 'Counterexample search unavailable')
      : tx(
          `有限搜索未发现反例（${sanity.targets} 个目标）`,
          `No counterexample in the limited search (${sanity.targets} checked)`,
        );
  function line({ line, column }: { line: number; column: number }) {
    if (!onJump) return <span class="source-check-line">{t('第 {0} 行', line)}</span>;
    return (
      <button class="text-button" type="button" onClick={() => onJump({ line, column })}>
        {t('第 {0} 行', line)}
      </button>
    );
  }
  const advisory = (risk: StatementRisk) => (
    <div class="sanity-item" key={risk.line + '-' + risk.column}>
      {!refutations.some(item => item.target === risk.name && item.line === risk.line) && (
        <div>
          {line(risk)} <code translate={false}>{risk.name}</code>
        </div>
      )}
      <p>{suggestion(risk)}</p>
    </div>
  );
  const content = (
    <div class="sanity-content">
      {refutations.map(item => (
        <div key={item.target} class="sanity-item">
          <div>
            {line(item)} <code translate={false}>{item.target}</code>
          </div>
          {item.witness && (
            <p>
              {tx('反例取值', 'Witness')} <code translate={false}>{item.witness}</code>
            </p>
          )}
          {item.evidence && (
            <p>
              {tx('反证见', 'Proof at')} {line(item.evidence)} <code translate={false}>{item.evidence.name}</code>
            </p>
          )}
          <details>
            <summary>{tx('查看 Lean 反证与公理', 'View Lean refutation and axioms')}</summary>
            <pre translate={false}>
              {(item.opens.length ? 'open ' + item.opens.join(' ') + ' in\n' : '') +
                'example : ¬ type_of% @' +
                item.target +
                ' := ' +
                item.proof}
            </pre>
            <p>
              {tx('公理依赖', 'Axioms')} · {item.axioms.join(', ') || tx('无', 'None')}
            </p>
          </details>
        </div>
      ))}
      {risks.length > 0 && advisory(risks[0])}
      {risks.length > 1 && (
        <details>
          <summary>
            {tx(`另有 ${risks.length - 1} 处待核查`, `More assumptions to review (${risks.length - 1})`)}
          </summary>
          {risks.slice(1).map(advisory)}
        </details>
      )}
      {!refuted && risks.length > 0 && (
        <p class="sanity-hint">
          {tx(
            '可在源码末尾补充形如 theorem checkExample : ¬ type_of% @目标名 := … 的反证，再重新检查。',
            'Append a proof such as theorem checkExample : ¬ type_of% @target := … and recheck.',
          )}
        </p>
      )}
    </div>
  );
  if (compact)
    return (
      <details class="statement-sanity sanity-run" data-search={search}>
        <summary>
          {title} · {status}
          {!refuted && risks.length > 0 && ' · ' + t('核查假设')}
        </summary>
        {content}
      </details>
    );
  return (
    <div class="statement-sanity" data-search={search}>
      {!refuted && (
        <p class="sanity-status">
          {title} · {status}
        </p>
      )}
      {content}
    </div>
  );
}

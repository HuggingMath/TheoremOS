import { useMemo } from 'preact/hooks';
import { save, type Translate } from './frame';
import { chainLean, endpointLabel, linkLabel, signRule, suggestMiddle, traceChain, type Chain } from './paperChain';
import type { Analysis, Finding, Span } from './paperTex';
import type { Decision, Responses } from './paperAnalysis';

function Download({ chain, revised = false, t }: { chain: Chain; revised?: boolean; t: Translate }) {
  if (!chain.canCertify) return null;
  return (
    <button class="plain" onClick={() => save(revised ? 'RevisedChain.lean' : 'OriginalChain.lean', chainLean(chain)!)}>
      {revised
        ? t('下载修订后的 Lean 核验文件', 'Download revised Lean check')
        : t('下载原式的 Lean 核验文件', 'Download original Lean check')}
    </button>
  );
}

function revisedFinding(
  item: Finding,
  analysis: Analysis,
  revision: Analysis,
  responses: Responses,
  replacement: string,
) {
  let start = item.at.start;
  analysis.findings.forEach(({ at }, i) => {
    const change = responses[i];
    if (change?.choice === 'revise' && at.end <= item.at.start) start += change.replacement.length - at.text.length;
  });
  return revision.findings.find(f => f.at.start === start && f.at.text === replacement);
}

export function ChainReview({
  chain,
  item,
  source,
  analysis,
  decision,
  responses,
  revision,
  decide,
  locate,
  t,
}: {
  chain: Chain;
  item: Finding;
  source: string;
  analysis: Analysis;
  decision: Decision;
  responses: Responses;
  revision?: Analysis;
  decide: (change: Partial<Decision>) => void;
  locate: (s: Span) => void;
  t: Translate;
}) {
  const edit = useMemo(() => suggestMiddle(chain, source, analysis.marks), [chain, source, analysis.marks]);
  const { links, sides, endpoints, middle, point } = chain;
  const rule = edit && signRule(chain, edit.at.start);
  const first = links.findIndex(l => l && !l.equal);
  const editing = decision.choice === 'revise';
  const applied = editing && decision.replacement === edit?.replacement;
  const changed = editing && revision && revisedFinding(item, analysis, revision, responses, decision.replacement);
  const after = changed ? traceChain(changed) : undefined;
  const closed = after?.canCertify && after.links.length === links.length && after.links.every(l => l?.equal);
  return (
    <section class="chain-review">
      <div class="row">
        <h3>{t('逐个核对等号', 'Check each equality')}</h3>
        <strong>
          {t(...endpointLabel)} · {linkLabel(endpoints, t)}
        </strong>
      </div>
      {first >= 0 && (
        <p>
          {t(
            '第 ' + (first + 1) + ' 个等号右侧（L' + sides[first + 1]!.line + '）首次出现系数差异。',
            'Coefficients first differ at equality ' + (first + 1) + ' (L' + sides[first + 1]!.line + ').',
          )}
          {middle !== undefined && t('它与下一步共用同一个中间式。', ' It shares an expression with the next step.')}
        </p>
      )}
      {!chain.canCertify && (
        <p>
          {t(
            '下表按展开式比较独立变量的系数，题设仍需确认。',
            'The table compares polynomial coefficients. Check the hypotheses separately.',
          )}
        </p>
      )}
      {point && (
        <p class="chain-point">
          {t('统一代入', 'At')} {point}
        </p>
      )}
      <div class="chain-rows">
        {links.map((link, i) => {
          const side = sides[i + 1]!;
          const previous = sides[i]!;
          const text = source.slice(previous.start, side.end);
          const label = t('定位等号 ', 'Locate equality ') + (i + 1);
          return (
            <button
              class={!link ? 'open' : link.equal ? 'equal' : 'mismatch'}
              key={side.start}
              aria-label={label}
              title={label}
              onClick={() => locate({ start: previous.start, end: side.end, line: previous.line, text, formula: text })}
            >
              <span class="chain-where">
                {i + 1} · L{side.line}
              </span>
              <span class="chain-claim">
                <code>= {side.text}</code>
                {link?.coefficient && (
                  <small>
                    {t('系数 ', 'Coefficient ')}
                    {link.coefficient}
                  </small>
                )}
              </span>
              <strong>
                {link && !link.equal && link.evidence?.includes(' = ')
                  ? linkLabel(link, t)
                  : (link?.evidence ?? linkLabel(link, t))}
              </strong>
            </button>
          );
        })}
      </div>
      {edit &&
        middle !== undefined &&
        (applied ||
          (!editing && (decision.replacement === item.at.text || decision.replacement === edit.replacement))) && (
          <div class="chain-edit">
            {rule && (
              <p>
                {t('括号前的负号作用于两项。', 'The minus sign applies to both terms. ')} <code>{rule}</code>
              </p>
            )}
            <button class="plain" onClick={() => locate(edit.at)}>
              {t('定位建议改动', 'Locate proposed edit')} · L{edit.at.line} ↗
            </button>
            <div class="chain-diff">
              <code>
                {source.slice(sides[middle]!.start, edit.at.start)}
                <del>{edit.before}</del>
                {source.slice(edit.at.end, sides[middle]!.end)}
              </code>
              <span>→</span>
              <code>
                {source.slice(sides[middle]!.start, edit.at.start)}
                <ins>{edit.after}</ins>
                {source.slice(edit.at.end, sides[middle]!.end)}
              </code>
            </div>
            {applied ? (
              <button onClick={() => decide({ choice: undefined, replacement: item.at.text })}>
                {t('撤回这处修改', 'Undo this edit')}
              </button>
            ) : (
              <button onClick={() => decide({ choice: 'revise', replacement: edit.replacement })}>
                {t('只改这一处并重查', 'Apply just this edit and recheck')}
              </button>
            )}
          </div>
        )}
      {after && (
        <div class="chain-after" role="status">
          <strong>
            {closed
              ? t(
                  '修订稿中的 ' + links.length + ' 个等号逐项恒等。',
                  'All ' + links.length + ' revised equalities are identities.',
                )
              : t('修订后仍需复核。', 'Review the revised steps.')}
          </strong>
          <p>{after.links.map((link, i) => i + 1 + ' · ' + linkLabel(link, t)).join('　')}</p>
          <Download chain={after} revised t={t} />
        </div>
      )}
      {chain.canCertify && (
        <details>
          <summary>{t('用 Lean 独立复核', 'Check independently in Lean')}</summary>
          <p>
            {t(
              '文件按独立实变量核对展开式。逐项证明恒等式，或用具体数值反驳它，并单独核对首尾。在本机用 Mathlib 运行。原文定义与题设仍需核对。',
              'Run with Mathlib locally. The file checks adjacent steps and endpoints over independent real variables. Each expanded identity has a proof or a witness against it. Review the source definitions and hypotheses separately.',
            )}
          </p>
          <Download chain={chain} t={t} />
        </details>
      )}
    </section>
  );
}

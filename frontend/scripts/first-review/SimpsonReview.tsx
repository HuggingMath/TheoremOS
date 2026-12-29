import { useState } from 'preact/hooks';
import type { FixedDeclaration } from './fixedMesh';
import { save, type Translate } from './frame';
import { meshAt, reviewSimpson, type SimpsonClaim } from './simpson';

declare const PAPER_REFERENCES: { simpson: string };

type Props = { claim: SimpsonClaim; decl: FixedDeclaration; t: Translate };

function Partition({ t, even }: { t: Translate; even: boolean }) {
  const [count, setCount] = useState(even ? 4 : 3);
  const example = meshAt(count);
  const missing = count % 2 === 1;
  return (
    <section class="sheet simpson-example">
      <div class="row">
        <h2>{t('求和覆盖了多长的区间？', 'How far does the sum reach?')}</h2>
        <label>
          {t('分段数', 'Intervals')}
          <select value={String(count)} onChange={e => setCount(Number(e.currentTarget.value))}>
            {Array.from({ length: 11 }, (_, i) => (
              <option key={i} value={String(i + 2)}>
                N = {i + 2}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div aria-hidden="true" class="simpson-grid">
        {Array.from({ length: count }, (_, j) => (
          <span key={j} class={j >= 2 * example.pairs ? 'leftover' : ''}>
            {j + 1}
          </span>
        ))}
      </div>
      <div role="status">
        <strong class={missing ? 'different' : 'same'}>
          {t('覆盖至 ', 'Covered through ')}
          {example.stop}
          {' · '}
          {missing ? t('末段遗漏', 'Last interval omitted') : t('覆盖整个区间', 'Full interval')}
        </strong>
        <p>
          {t(
            count + ' 段中，' + 2 * example.pairs + ' 段可以配成 ' + example.pairs + ' 组。',
            2 * example.pairs +
              ' of ' +
              count +
              ' intervals form ' +
              example.pairs +
              (example.pairs === 1 ? ' pair.' : ' pairs.'),
          )}
          {even &&
            missing &&
            t('Lean 的偶数条件已排除这个取值。', ' The evenness hypothesis excludes this odd example.')}
        </p>
        <p class="simpson-values">
          <span>
            {t('实际误差', 'Actual error')}
            <b>{example.value}</b>
          </span>
          <strong>{example.equal ? '=' : '≠'}</strong>
          <span>
            {t('目标误差', 'Target error')}
            <b>{example.target}</b>
          </span>
        </p>
      </div>
    </section>
  );
}

export function SimpsonReview({ claim, decl, t }: Props) {
  const s = decl.simpson;
  const { agreement } = reviewSimpson(claim, decl);
  const known = s && s.status !== 'manual';
  const even = s?.status === 'even';
  const required = claim.even ? t('偶数 N ≥ 2', 'Even N ≥ 2') : t('所有整数 N ≥ 2', 'Every integer N ≥ 2');
  const alignment =
    agreement === 'unknown'
      ? t('待人工核对', 'Manual check')
      : agreement === 'same'
        ? t('分段条件一致', 'Matching conditions')
        : t('分段条件有差异', 'Different conditions');
  const consequence = !known
    ? t(
        '请核对变量、附加前提与求和式。此处无法确定这条声明能否使用覆盖结论。',
        'Check the variables, additional assumptions and summand. Applicability is unresolved.',
      )
    : even
      ? t(
          '偶数条件保证每段都配对。对该四次函数，误差公式成立。',
          'Evenness covers every interval. The error formula holds for this quartic.',
        )
      : t(
          '仅有 N ≥ 2，允许 N = 3。此时只算到 2/3，无法得到覆盖 [0,1] 的结论。',
          'N ≥ 2 allows N = 3. The sum stops at 2/3, so it does not cover [0,1].',
        );
  const broader = t(
    '原文允许奇数。请先确认原本要证明的命题，再决定是否缩小适用范围。',
    'The source permits odd counts. Decide which claim you intend before narrowing its domain.',
  );
  return (
    <>
      <div class="spread detail fixed-quotes">
        <section class="sheet">
          <h2>
            {t('原文要求', 'Source requirement')} · L{claim.at.line}
          </h2>
          <pre>{claim.at.text}</pre>
          <strong>{required}</strong> · q(x) = x⁴ · h = 1/N
          <p class="fine">
            {t(
              '要核对的等式为求积值减去 1/5 等于 2h⁴/15。',
              'The claim is that the quadrature minus 1/5 equals 2h⁴/15.',
            )}
          </p>
          {!claim.even && <p class="fixed-warn">{broader}</p>}
        </section>
        <section class="sheet">
          <h2>
            Lean · L{decl.heading.line} · {decl.heading.qualifiedName}
          </h2>
          <pre>{s?.header ?? decl.statement.split('\n')[0]}</pre>
          <strong class={agreement}>{alignment}</strong>
          {decl.heading.sorry && <span class="fine"> · {t('证明含占位符', 'Proof placeholder present')}</span>}
        </section>
      </div>
      {known ? (
        <div class="spread detail fixed-findings">
          <section class="sheet simpson-basis">
            <h2>{t('哪一步用到了偶数条件？', 'Which step needs evenness?')}</h2>
            <p>
              <code>
                L{s.range.line} · {s.range.text}
              </code>
            </p>
            <p>
              {t(
                '每项合并相邻两段。自然数除法向下取整，完整的组数为 ⌊N/2⌋。',
                'Each summand covers two adjacent intervals. Natural division gives ⌊N/2⌋ complete pairs.',
              )}
            </p>
            <p class="simpson-formula">2 ⌊N/2⌋ = N　⇔　{t('N 是偶数', 'N is even')}</p>
            <p>
              <code>
                L{s.bound!.line} · {s.bound!.text}
              </code>
              {s.parity && (
                <code>
                  {' '}
                  · L{s.parity.line} · {s.parity.text}
                </code>
              )}
            </p>
            <p class={even ? 'same' : 'different'}>{consequence}</p>
          </section>
          <Partition t={t} even={even} />
        </div>
      ) : (
        <p class="notice">{consequence}</p>
      )}
      <details class="simpson-proof">
        <summary>{t('用 Lean 核对覆盖范围与误差公式', 'Verify coverage and the error formula in Lean')}</summary>
        <p>
          {t(
            '参考题设为 q(x) = x⁴，h = 1/N，积分区间 [0,1]，N 是不小于 2 的自然数。',
            'The reference assumes q(x) = x⁴, h = 1/N on [0,1], with natural N ≥ 2.',
          )}
        </p>
        <p>
          <code>pairs</code> ·{' '}
          {t(
            '记 t = 2⌊N/2⌋h。完整组的求积值之和为 t⁵/5 + 2th⁴/15。',
            'Write t = 2⌊N/2⌋h. The complete pairs contribute t⁵/5 + 2th⁴/15.',
          )}
        </p>
        <p>
          <code>cover_iff</code> · {t('恰在 N 是偶数时，t = 1。', 'The endpoint t is 1 exactly when N is even.')}
        </p>
        <p>
          <code>error_iff</code> ·{' '}
          {t(
            '减去整个区间的积分 1/5 后，误差等于 2h⁴/15 当且仅当 N 是偶数。',
            'Subtracting the full integral 1/5 gives the target error 2h⁴/15 exactly for even N.',
          )}
        </p>
        <button onClick={() => save('Simpson.lean', PAPER_REFERENCES.simpson)}>
          {t('下载 Simpson 参考证明', 'Download Simpson proof')}
        </button>
      </details>
    </>
  );
}

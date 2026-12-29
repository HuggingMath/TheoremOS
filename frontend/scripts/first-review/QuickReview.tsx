import { useMemo, useState } from 'preact/hooks';
import type { Asked } from './stepQuestion';
import type { Translate } from './frame';
import { Review } from './PaperReview';
import { TexProofReview } from './TexProofReview';
import { explainIssue } from './texEvidence';
import { FormulaRoutes } from './RouteGuide';
import { locationText, type Origin, type readManuscript } from './texProof';
import type { Words } from './paperTex';
import { asDefinitions, quickTargets, type QuickTarget } from './quickTargets';

const topics: Record<QuickTarget['kind'], Words> = {
  proof: ['实数线性证明', 'Real linear proof'],
  mesh: ['复合梯形公式', 'Composite trapezoidal rule'],
  identity: ['多项式等式', 'Polynomial equality'],
  columns: ['定理 3.4 的递推下标', 'Theorem 3.4 indices'],
};
type Input = { source: string; t: Translate };

export function QuickChoices({
  source,
  doc,
  t,
  open,
  locate,
  busy,
}: Input & {
  doc: ReturnType<typeof readManuscript>;
  open: (target: QuickTarget) => void;
  locate: (at: Origin) => void;
  busy: boolean;
}) {
  const { targets, manual, issue, guide } = useMemo(() => quickTargets(source, doc), [source, doc]);
  return (
    <section class="sheet quick-choices">
      <h2>{t('选择要核对的原句', 'Choose a step to check')}</h2>
      {busy ? (
        <p role="status">{t('正在读取稿件…', 'Reading the draft…')}</p>
      ) : !source ? (
        <>
          <p>
            {t(
              '打开一份 .tex 或粘贴片段。这里会按原稿顺序列出可选的公式。',
              'Open a .tex file or paste a passage. Available steps appear here in source order.',
            )}
          </p>
          <dl>
            <dt>{t('有定理和证明', 'Statement and proof')}</dt>
            <dd>
              {t(
                '保留 theorem 或 lemma 及随后的 proof。用 Then、则或 \\implies 标明结论。',
                'Keep the theorem or lemma and the following proof. Use Then, 则 or \\implies before the conclusion.',
              )}
            </dd>
            <dt>{t('只有公式或习题', 'Formulas or exercise sheets')}</dt>
            <dd>
              {t(
                '可核对多项式等式、复合梯形公式和定理 3.4 的递推式。请保留前面的定义与条件。',
                'Check polynomial equalities, the composite trapezoidal rule or the Theorem 3.4 recurrence. Include preceding definitions and assumptions.',
              )}
            </dd>
          </dl>
        </>
      ) : (
        <>
          {!!targets.length && (
            <>
              {guide ? (
                <FormulaRoutes guide={guide} open={open} locate={locate} t={t} />
              ) : (
                <p class="fine">
                  {t(
                    '点击原句查看依据。请核对原文中的条件和记号。',
                    'Choose a line to see the reasoning. Check assumptions and notation against the text.',
                  )}
                </p>
              )}
              <div class="quick-targets">
                {targets.map(item => (
                  <button
                    key={item.kind + '-' + item.at.start + '-' + ('step' in item ? item.step : '')}
                    onClick={() => open(item)}
                  >
                    <span>
                      {locationText(item.at)} · {t(...topics[item.kind])}
                      {item.kind === 'identity' &&
                        item.definitions &&
                        t(' · 先确认定义', ' · Confirm definitions first')}
                    </span>
                    <code>{item.text}</code>
                  </button>
                ))}
              </div>
            </>
          )}
          {issue && <p role="status">{t(...issue)}</p>}
          {!!manual.length && (
            <div role="status">
              <h3>{t('需要人工核对', 'Manual review needed')}</h3>
              {manual.map(({ at, reason }) => (
                <p key={at.start}>
                  {locationText(at)} · {explainIssue(reason, t)}
                </p>
              ))}
            </div>
          )}
          {!targets.length && !manual.length && !issue && (
            <p role="status">
              {t(
                '没有找到可直接核对的原句。请用 $…$ 标出等式，或粘贴含题设和结论的一小段线性证明。',
                'No supported step found. Enclose an equality in $…$ or paste a short linear proof with its assumptions and conclusion.',
              )}
            </p>
          )}
          {(!targets.length || !!manual.length) && (
            <p class="fine">
              {t(
                '可单独粘贴含前提的原文片段。请保留原有推导。',
                'You can paste a self-contained excerpt with its premises. Keep the original reasoning.',
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function QuickResult({
  source,
  target,
  t,
  close,
  asked,
}: Input & { target: QuickTarget; close: () => void; asked?: Asked }) {
  const [confirmed, setConfirmed] = useState<boolean>();
  if (target.kind === 'proof')
    return <TexProofReview t={t} initial={source} focus={target} close={close} asked={asked} />;
  if (target.definitions && confirmed === undefined)
    return (
      <section class="sheet quick-definitions">
        <h1>{t('这些式子是你给出的定义吗？', 'Did you intend these as definitions?')}</h1>
        {target.definitions.map(at => (
          <code key={at.start}>
            L{at.line} · {at.text}
          </code>
        ))}
        <p>
          {t(
            '确认后，页面会将这些定义代入所选等式。',
            'If you confirm, the review will substitute these definitions in the selected equality.',
          )}
        </p>
        <code>
          {locationText(target.at)} · {target.text}
        </code>
        <div class="row">
          <button class="primary" onClick={() => setConfirmed(true)}>
            {t('按以上定义核对', 'Use these definitions')}
          </button>
          <button onClick={() => setConfirmed(false)}>{t('我来标注原文', 'Mark the source myself')}</button>
          <button class="plain" onClick={close}>
            {t('返回选择原句', 'Back to step selection')}
          </button>
        </div>
      </section>
    );
  return (
    <div class="field quick-review">
      <Review
        t={t}
        field={{
          kind: target.kind,
          source,
          target: target.at.start,
          asked,
          previewRoles: target.previewRoles,
          marks: confirmed && target.definitions ? asDefinitions(target.definitions) : undefined,
          controls: () => (
            <div class="row quick-bar">
              <div>
                <h1>
                  {locationText(target.at)} · {t(...topics[target.kind])}
                </h1>
                <p class="fine">
                  {t(
                    '返回前，请下载要保留的修订和记录。',
                    'Download any revisions and records you want to keep before returning.',
                  )}
                </p>
              </div>
              <button onClick={close}>{t('返回选择原句', 'Back to step selection')}</button>
            </div>
          ),
        }}
      />
    </div>
  );
}

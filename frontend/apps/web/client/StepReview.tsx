import { useState } from 'preact/hooks';
import { locale } from '../i18n';
import { lineReviews, matchesReview, type LineReview, type Notebook, type ResponseNote } from './derivationNotebook';
import { integerTrial, trialBound } from './integerTrial';
import { stepName, verdicts } from './NotebookTimeline';
import { ChatMessageContent } from './ui/ChatMessageContent';
import { Rich } from './richText';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const locate = (i: number) => tx('定位', 'Locate ') + stepName(i, i);

type ReviewActions = {
  disabled: boolean;
  focus: (index: number) => void;
  experiment: (index: number) => void;
};

export function LocalReview({
  lines,
  start,
  end,
  focus,
  experiment,
  disabled,
}: ReviewActions & {
  lines: string[];
  start: number;
  end: number;
}) {
  const [limit, setLimit] = useState(6);
  return (
    <div class="nb-checks">
      <small>
        {tx(
          '本机预检只比较相邻两行，未计入其他假设。',
          'Local check of adjacent lines only, excluding other assumptions.',
        )}{' '}
        −{trialBound} ≤ x ≤ {trialBound}
      </small>
      {lines.slice(start, Math.min(start + limit, end + 1)).map((line, offset) => {
        const index = start + offset;
        const result = index ? integerTrial(lines[index - 1]!, line) : undefined;
        let message = tx('请核对题设与起点', 'Check the starting assumptions');
        if (index) {
          if (!result) message = tx('需核对依据与适用条件', 'Check justification and conditions');
          else if (result.witness) message = tx('发现反例', 'Counterexample') + ' x = ' + result.witness.x;
          else
            message = result.tested
              ? tx('范围内未发现反例', 'No counterexample in range')
              : tx('没有满足前提的整数', 'No eligible integers');
        }
        return (
          <div key={index} class="nb-check-row" data-failed={!!result?.witness}>
            <button aria-label={locate(index)} disabled={disabled} onClick={() => focus(index)}>
              {stepName(index, index)}
            </button>
            <span>{message}</span>
            <button disabled={disabled} onClick={() => experiment(index)}>
              {tx('做实验', 'Test')}
            </button>
          </div>
        );
      })}
      {end - start + 1 > limit && (
        <button onClick={() => setLimit(limit + 6)}>{tx('查看更多步骤', 'More steps')}</button>
      )}
    </div>
  );
}

export function ReviewAnswer({
  work,
  response,
  focus,
  experiment,
  annotated,
  verify,
  disabled,
}: ReviewActions & {
  work: Notebook;
  response: ResponseNote;
  annotated: ReadonlySet<number>;
  verify: (row: LineReview) => void;
}) {
  const rows = lineReviews(response);
  if (!rows)
    return (
      <>
        {response.reviewPrefix && (
          <small>
            {tx(
              '部分行无法定位，请对照原回答核查。',
              'Could not reliably match every line. Review the original reply.',
            )}
          </small>
        )}
        <ChatMessageContent text={response.answer} />
      </>
    );
  const current = matchesReview(work, response);
  return (
    <div class="nb-review">
      <small>{tx('AI 判断 · 尚未经形式化验证', 'AI assessment · no formal verification')}</small>
      {!current && (
        <p>
          {tx(
            '原推导或依据已改动，以下为当时的审查。',
            'The argument or sources changed. This is the earlier assessment.',
          )}
        </p>
      )}
      {rows.map(row => (
        <article key={row.index}>
          <div class="nb-check-row" data-failed={row.verdict === 'incorrect' || row.verdict === 'gap'}>
            <button aria-label={locate(row.index)} disabled={disabled || !current} onClick={() => focus(row.index)}>
              {stepName(row.index, row.index)}
            </button>
            <strong>{verdicts[row.verdict]}</strong>
            {current && (
              <div class="nb-options">
                {row.verdict !== 'sound' && !annotated.has(row.index) && (
                  <button disabled={disabled} onClick={() => verify(row)}>
                    {tx('标为待验证', 'Flag')}
                  </button>
                )}
                <button disabled={disabled} onClick={() => experiment(row.index)}>
                  {tx('做实验', 'Test')}
                </button>
              </div>
            )}
          </div>
          <dl>
            <dt>{tx('依据', 'Basis')}</dt>
            <dd>
              <Rich text={row.basis} />
            </dd>
            <dt>{tx('条件', 'Conditions')}</dt>
            <dd>
              <Rich text={row.conditions} />
            </dd>
            <dt>{tx('核查', 'Check')}</dt>
            <dd>
              <Rich text={row.next} />
            </dd>
          </dl>
        </article>
      ))}
    </div>
  );
}

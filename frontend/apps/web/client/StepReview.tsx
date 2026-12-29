import { useState } from 'preact/hooks';
import type { RequestAppeal } from './AppealPanel';
import { locale } from '../i18n';
import {
  lineReviews,
  linesOf,
  matchesReview,
  plainMath,
  reviewIssues,
  type LineReview,
  type Notebook,
  type ResponseNote,
} from './derivationNotebook';
import { stepTrial, trialBound, type Trial } from './integerTrial';
import { stepName, verdicts } from './NotebookTimeline';
import { ChatMessageContent } from './ui/ChatMessageContent';
import { ProofDiagnosis, type useStepChecks } from './ProofDiagnosis';
import { Rich } from './richText';
import { problemRelation } from './informalProof';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const locate = (i: number) => tx('定位', 'Locate ') + stepName(i, i);

type ReviewActions = {
  disabled: boolean;
  focus: (index: number) => void;
  experiment: (index: number) => void;
  replay: (start: number, end: number, trial: Trial) => void;
};

function witnessText({ x, lhs, rhs }: { x: bigint; lhs: bigint; rhs: bigint }) {
  return 'x = ' + x + tx(' 时，左侧为 ', ' gives left side ') + lhs + tx('，右侧为 ', ', right side ') + rhs;
}

function references(indices: number[]) {
  const list = indices.map(index => index + 1).join(tx('、', ', '));
  return tx('第 ' + list + ' 步', (indices.length === 1 ? 'step ' : 'steps ') + list);
}

export function LocalReview({
  work,
  checks,
  reconsider,
  lines,
  start,
  end,
  premiseCount,
  setPremises,
  setProblemGiven,
  focus,
  experiment,
  replay,
  disabled,
}: ReviewActions & {
  work: Notebook;
  checks: ReturnType<typeof useStepChecks>;
  reconsider: RequestAppeal;
  lines: string[];
  premiseCount: number;
  setPremises: (count: number) => void;
  setProblemGiven: (checked: boolean) => void;
  start: number;
  end: number;
}) {
  const [limit, setLimit] = useState(6);
  const whole = start === 0 && end === lines.length - 1;
  return (
    <div class="nb-checks">
      {whole && (
        <label class="nb-row nb-premises">
          {tx('开头有几行是题设？', 'How many opening lines are givens?')}
          <input
            type="number"
            min={0}
            max={lines.length}
            placeholder="0"
            value={premiseCount || ''}
            disabled={disabled}
            onInput={event => {
              const value = Number(event.currentTarget.value);
              setPremises(Math.min(lines.length, Math.max(0, Math.trunc(value))));
            }}
          />
        </label>
      )}
      {whole && (work.problemGiven || problemRelation(work.problem)) && (
        <label class="nb-problem-given">
          <input
            type="checkbox"
            checked={!!work.problemGiven}
            disabled={disabled}
            onChange={e => setProblemGiven(e.currentTarget.checked)}
          />
          <span>
            {tx('将题目栏的算式作为额外题设', 'Treat the formula in the problem field as an additional given')}
            <small>{work.problem}</small>
          </span>
        </label>
      )}
      {whole ? (
        <ProofDiagnosis
          work={work}
          checks={checks}
          reconsider={reconsider}
          focus={focus}
          experiment={experiment}
          replay={replay}
          disabled={disabled}
        />
      ) : (
        <>
          <small>
            {tx(
              '本机预检只比较相邻两行，未计入其他假设。',
              'Local check of adjacent lines only, excluding other assumptions.',
            )}{' '}
            −{trialBound} ≤ x ≤ {trialBound}
          </small>
          {lines.slice(start, Math.min(start + limit, end + 1)).map((_, offset) => {
            const index = start + offset;
            const result = stepTrial(lines, index, false);
            let message = tx('请核对题设与起点', 'Check the starting assumptions');
            if (index) {
              if (!result) message = tx('需核对依据与适用条件', 'Check justification and conditions');
              else if (result.witness)
                message = tx('仅按前文代入 · ', 'Using preceding lines · ') + witnessText(result.witness);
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
                {result ? (
                  <button disabled={disabled} onClick={() => replay(result.start, index, result.trial)}>
                    {tx('复算', 'Replay')}
                  </button>
                ) : (
                  <button disabled={disabled} onClick={() => experiment(index)}>
                    {tx('做实验', 'Test')}
                  </button>
                )}
              </div>
            );
          })}
          {end - start + 1 > limit && (
            <button onClick={() => setLimit(limit + 6)}>{tx('查看更多步骤', 'More steps')}</button>
          )}
        </>
      )}
    </div>
  );
}

export function ReviewAnswer({
  work,
  response,
  focus,
  experiment,
  replay,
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
  const current = matchesReview(work, response);
  const outdated = response.reviewPrefix && !current && (
    <p class="nb-warning">
      {tx(
        '原稿、题设或引用已修改，以下为旧稿意见。',
        'The argument, problem or sources changed. Earlier review shown.',
      )}
    </p>
  );
  if (!rows)
    return (
      <>
        {outdated}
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
  const original = linesOf(response.reviewPrefix!);
  const label = (index: number) =>
    response.wholeReview ? tx('第 ' + (index + 1) + ' 步', 'Step ' + (index + 1)) : stepName(index, index);
  const { first, affected } = reviewIssues(rows);
  const trialAt = (index: number) =>
    stepTrial(
      original,
      index,
      !!response.wholeReview,
      response.premiseCount,
      response.problemGiven ? response.problem : undefined,
    );
  const test = first && trialAt(first.index);
  return (
    <div class="nb-review">
      <small>
        {tx('AI 评估原推导 · 尚未经形式化验证', 'AI assessment of the submitted steps · no formal verification')}
      </small>
      {outdated}
      {first ? (
        <div class="nb-first-issue">
          <div class="nb-row">
            <strong>
              {response.wholeReview
                ? tx('初审首条意见 · ', 'First initial finding · ')
                : tx('首个待核查步骤 · ', 'First step to check · ')}
              {label(first.index)} · {verdicts[first.verdict]}
            </strong>
            {current && (
              <button disabled={disabled} onClick={() => focus(first.index)}>
                {tx('回到原稿', 'Go to step')}
              </button>
            )}
          </div>
          <div>
            <Rich text={plainMath(original[first.index]!)} />
          </div>
          <div>
            <Rich text={first.basis} />
          </div>
          {test?.witness && (
            <div class="nb-evidence">
              <strong>
                {tx('本机代入 · ', 'Local check · ')}
                {stepName(test.start, first.index - 1)}
              </strong>
              <p>{witnessText(test.witness)}</p>
              <small>
                {tx('请核对该取值是否满足题目中的其他条件。', 'Check any other assumptions in the problem.')}
              </small>
              {current && (
                <button disabled={disabled} onClick={() => replay(test.start, first.index, test.trial)}>
                  {tx('复算这一步', 'Replay this check')}
                </button>
              )}
            </div>
          )}
          <div class="nb-repair">
            <strong>{tx('适用条件', 'Conditions')}</strong>
            <div>
              <Rich text={first.conditions} />
            </div>
            <strong>{tx('建议核查或修正', 'Suggested check or repair')}</strong>
            <div>
              <Rich text={first.next} />
            </div>
          </div>
          {affected.size > 0 && (
            <p>
              {tx('按 AI 标注的依赖，修改后还需复查', 'Dependencies identified by AI. Recheck ')}
              {references([...affected])}
            </p>
          )}
        </div>
      ) : (
        <p>{tx('AI 在所查步骤中未指出缺口。', 'AI flagged no gaps in the reviewed steps.')}</p>
      )}
      {rows.map(row => (
        <article key={row.index}>
          <div class="nb-check-row" data-failed={row.verdict === 'incorrect' || row.verdict === 'gap'}>
            <button aria-label={locate(row.index)} disabled={disabled || !current} onClick={() => focus(row.index)}>
              {label(row.index)}
            </button>
            <strong>
              {affected.has(row.index) && row.verdict === 'sound'
                ? tx('依赖待核查步骤', 'Depends on a disputed step')
                : row.citation
                  ? tx('引用或表述建议', 'Citation or wording suggestion')
                  : verdicts[row.verdict]}
            </strong>
            {current && (
              <div class="nb-options">
                {row.verdict !== 'sound' && !annotated.has(row.index) && (
                  <button disabled={disabled} onClick={() => verify(row)}>
                    {tx('标为待验证', 'Flag')}
                  </button>
                )}
                {row.index >= (response.premiseCount ?? 0) && (
                  <button
                    disabled={disabled}
                    onClick={() => {
                      const check = trialAt(row.index);
                      if (check) replay(check.start, row.index, check.trial);
                      else experiment(row.index);
                    }}
                  >
                    {tx('做实验', 'Test')}
                  </button>
                )}
              </div>
            )}
          </div>
          <dl>
            <dt>{tx('原稿', 'Draft')}</dt>
            <dd>
              <Rich text={plainMath(original[row.index]!)} />
            </dd>
            {response.wholeReview && row.uses?.length !== 0 && (
              <>
                <dt>{tx('依赖', 'Uses')}</dt>
                <dd>{row.uses ? references(row.uses) : tx('待确认', 'Unclear')}</dd>
              </>
            )}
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

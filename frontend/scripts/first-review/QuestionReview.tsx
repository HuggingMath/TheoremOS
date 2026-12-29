import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { locationText } from './texProof';
import {
  answerFor,
  questionRecord,
  questionReport,
  questions,
  type Answer,
  type Asked,
  type Context,
  type Feedback,
  type Question,
} from './stepQuestion';

export function QuestionSelect({
  t,
  value,
  change,
  optional = false,
}: {
  t: Translate;
  value?: Question;
  change: (value: Question | undefined) => void;
  optional?: boolean;
}) {
  return (
    <label class="question-select">
      {optional ? t('我想核对（选填）', 'My question (optional)') : t('核对同一步', 'Ask about this step')}
      <select value={value ?? ''} onChange={e => change((e.currentTarget.value || undefined) as Question | undefined)}>
        {optional && <option value="">{t('常规复核', 'Standard review')}</option>}
        {(Object.keys(questions) as Question[]).map(key => (
          <option key={key} value={key}>
            {t(...questions[key])}
          </option>
        ))}
      </select>
    </label>
  );
}

function Downloads({
  asked,
  question,
  answer,
  t,
  source,
}: {
  asked: Asked;
  question: Question;
  answer: Answer;
  t: Translate;
  source: string;
}) {
  const [feedback, setFeedback] = useState<Feedback>();
  const record = JSON.stringify(questionRecord(asked, question, answer, feedback), null, 2) + '\n';
  return (
    <>
      <label class="question-select">
        {t('回应了你的疑问吗？（选填）', 'Did this answer your question? (optional)')}
        <select
          value={feedback ?? ''}
          onChange={e => setFeedback((e.currentTarget.value || undefined) as Feedback | undefined)}
        >
          <option value="">{t('暂不评价', 'Leave blank')}</option>
          <option value="yes">{t('已解答', 'Yes')}</option>
          <option value="partly">{t('部分解答', 'Partly')}</option>
          <option value="no">{t('没答到', 'No')}</option>
        </select>
      </label>
      <div class="row">
        <button onClick={() => save('Question.md', questionReport(asked, source, question, answer, t))}>
          {t('下载问答（含原文）', 'Save answer with source')}
        </button>
        <details>
          <summary>{t('预览反馈记录', 'Preview feedback')}</summary>
          <p class="fine">
            {t(
              '仅含位置和选项，保存在本机。切换问题或重新计算前请先下载。',
              'Only positions and choices are saved locally. Download before switching questions or rechecking.',
            )}
          </p>
          <pre>{record}</pre>
          <button onClick={() => save('Question.json', record)}>{t('下载反馈记录', 'Save feedback')}</button>
        </details>
      </div>
    </>
  );
}

export function QuestionReview({ asked, context, t }: { asked: Asked; context: Context; t: Translate }) {
  const [question, choose] = useState(asked.question);
  const reading = context.kind === 'proof' ? context.reading : undefined;
  const row = context.kind === 'proof' ? context.row : undefined;
  const analysis = context.kind === 'proof' ? undefined : context.analysis;
  const source = context.kind === 'proof' ? context.reading.source : context.source;
  const answer = useMemo(
    () => answerFor(asked, context, question, t),
    [asked, reading, row, analysis, question, source, t],
  );
  if (!answer) return null;
  return (
    <section class="question-review" aria-label={t('我的疑问', 'My question')}>
      <strong>
        {locationText(asked.target.at)} · {t('我的疑问', 'My question')}
      </strong>
      <QuestionSelect t={t} value={question} change={value => value && choose(value)} />
      <div role="status">
        <p>{answer.summary}</p>
        {!!answer.lines.length && (
          <div class="question-lines">
            {answer.lines.map((line, i) => (
              <div key={i} class={line.startsWith(t('反向 · ', 'Converse · ')) ? 'reverse-claim' : undefined}>
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
      <Downloads
        key={JSON.stringify([
          question,
          answer,
          analysis?.marks,
          analysis?.challenge,
          analysis?.textConditions,
          analysis?.functionScope,
        ])}
        {...{ asked, question, answer, t, source }}
      />
    </section>
  );
}

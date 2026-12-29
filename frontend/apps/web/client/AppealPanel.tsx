import { useState } from 'preact/hooks';
import { locale } from '../i18n';
import type { Notebook, ResponseNote } from './derivationNotebook';
import { testAppealWitness, type Diagnosis } from './informalProof';
import { evidenceChoices, parseReassessment, type AppealInput, type Reassessment } from './proofAppeal';
import { diagnosisLabels } from './proofDiagnosisReport';
import { Rich } from './richText';

const labels = diagnosisLabels(locale);
const { tx } = labels;
export type RequestAppeal = (input: AppealInput) => Promise<boolean>;

export function AppealRecord({ item }: { item: Reassessment }) {
  return (
    <div class="nb-appeal-record">
      <strong>{labels.decision[item.decision]}</strong>
      <small>
        {new Date(item.time).toLocaleString(locale)} · {item.model || tx('本机代入', 'Local substitution')}
      </small>
      <div class="nb-repair">
        <strong>{tx('作者异议', 'Objection')}</strong>
        <div>{item.reason}</div>
        <strong>{labels.evidence(item.reference)}</strong>
        <div>{item.quote ? <Rich text={item.quote} /> : tx('见补充说明', 'See author statement')}</div>
        {item.opinion && (
          <>
            <strong>
              {tx('AI 建议', 'AI recommendation')} · {labels.decision[item.opinion.decision]}
            </strong>
            <div>
              <Rich text={item.opinion.basis} />
            </div>
            <strong>{tx('条件', 'Conditions')}</strong>
            <div>
              <Rich text={item.opinion.conditions} />
            </div>
            <strong>{tx('核查', 'Check')}</strong>
            <div>
              <Rich text={item.opinion.next} />
            </div>
          </>
        )}
      </div>
      {item.calculation && <strong>{item.calculation}</strong>}
      {item.constraint && <p>{labels.explanation(item)}</p>}
    </div>
  );
}

// Historical answers remain available even after another review or an edit.
export function appealHistory(note: ResponseNote) {
  const opinion = parseReassessment(note);
  return [
    labels.evidence(note.appeal!.reference),
    note.selected,
    note.question,
    ...(opinion
      ? [
          tx('AI 建议 · ', 'AI recommendation · ') + labels.decision[opinion.decision],
          opinion.basis,
          opinion.conditions,
          opinion.next,
        ]
      : [tx('本机代入', 'Local substitution')]),
  ]
    .filter(Boolean)
    .join('\n');
}

export function AppealPanel({
  work,
  row,
  disabled,
  submit,
}: {
  work: Notebook;
  row: Diagnosis['steps'][number];
  disabled: boolean;
  submit: RequestAppeal;
}) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState('');
  const [reason, setReason] = useState('');
  const latest = row.appeals[0];
  const choices = open ? evidenceChoices(work, row.step) : [];
  const canSubstitute = (item: (typeof choices)[number]) =>
    testAppealWitness(row.arithmetic, item.reference, item.quote, work.premiseCount) !== undefined;
  const evidence =
    choices.find(item => item.reference === selection) ??
    choices.find(item => item.reference === 'problem' && canSubstitute(item)) ??
    (row.arithmetic?.witness && [...choices].reverse().find(canSubstitute)) ??
    choices[0];
  const canCheck = evidence && canSubstitute(evidence);
  async function send(local?: true) {
    if (!evidence || !reason.trim()) return;
    if (await submit({ step: row.step, reference: evidence.reference, reason, local })) {
      setReason('');
      setOpen(false);
    }
  }
  return (
    <div class="nb-appeal" data-step={row.step}>
      {latest && <AppealRecord item={latest} />}
      {row.appeals.length > 1 && (
        <details>
          <summary>
            {tx('此前的复议记录', 'Earlier decisions')} ({row.appeals.length - 1})
          </summary>
          {row.appeals.slice(1).map(item => (
            <AppealRecord key={item.time} item={item} />
          ))}
        </details>
      )}
      {!open && (
        <button class="nb-challenge" disabled={disabled} onClick={() => setOpen(true)}>
          {latest ? tx('再次复议', 'Reconsider again') : tx('对这一步提出异议', 'Challenge this step')}
        </button>
      )}
      {open && evidence && (
        <div class="nb-appeal-form">
          <label>
            {tx('复议依据', 'Evidence for reconsideration')}
            <select disabled={disabled} value={evidence.reference} onChange={e => setSelection(e.currentTarget.value)}>
              {choices.map(item => (
                <option value={item.reference} key={item.reference}>
                  {labels.evidence(item.reference)}
                </option>
              ))}
            </select>
          </label>
          {evidence.quote ? (
            <blockquote>
              <Rich text={evidence.quote} />
            </blockquote>
          ) : (
            <small>
              {tx(
                '新条件需要在原稿中找到依据，或写入修订稿。',
                'Locate new assumptions in the manuscript or add them in a revision.',
              )}
            </small>
          )}
          <label>
            {tx('你的异议', 'Your objection')}
            <textarea
              rows={3}
              maxLength={4000}
              value={reason}
              disabled={disabled}
              onInput={e => setReason(e.currentTarget.value)}
              placeholder={tx(
                '哪条条件被漏读了？它如何影响这一步？',
                'Which condition was missed? How does it affect this step?',
              )}
            />
          </label>
          <div class="nb-options">
            {canCheck && (
              <button disabled={disabled || !reason.trim()} onClick={() => void send(true)}>
                {tx('本机重查反例', 'Retest witness locally')}
              </button>
            )}
            <button class="nb-main" disabled={disabled || !reason.trim()} onClick={() => void send()}>
              {tx('请 AI 复议', 'Ask AI to reconsider')}
            </button>
            <button disabled={disabled} onClick={() => setOpen(false)}>
              {tx('取消', 'Cancel')}
            </button>
          </div>
          <small>
            {tx(
              'AI 将收到题目、本步及前文、所引文献、原意见和异议。',
              'AI receives the problem, steps through this one, sources, original assessment and objection.',
            )}
          </small>
        </div>
      )}
    </div>
  );
}

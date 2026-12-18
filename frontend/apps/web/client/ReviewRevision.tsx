import { useState } from 'preact/hooks';
import { routeSteps, replaceProofStep, type TeamLemma, type StudyGroup, type ExternalReview } from '../communityTypes';
import { Rich } from './richText';
import { deskTarget } from './collaborationFeed';

type Props = {
  lemma: TeamLemma;
  reviews: ExternalReview[];
  members: StudyGroup['members'];
  owner: boolean;
  busy: boolean;
  language: 'zh' | 'en';
  questionId: string;
  generation: number;
  onWriting: (value: boolean) => void;
  write: (value: Record<string, unknown>) => Promise<boolean>;
};

export function ReviewRevision({
  lemma,
  reviews,
  members,
  owner,
  busy,
  language,
  questionId,
  generation,
  onWriting,
  write,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [selected, setSelected] = useState(() => deskTarget(location.hash)?.reviewId ?? '');
  const [editor, setEditor] = useState('');
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<{
    reviewId: string;
    version: number;
    generation: number;
    body: string;
    step: number;
  }>();
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const current = lemma.versions.length;
  const proof = lemma.versions.at(-1)!;
  const correction = proof.correction;
  const origin = reviews.find(item => item.id === correction?.reviewId);
  const disputes = reviews.filter(item => item.version === current && item.response?.verdict === 'dispute');
  const issue =
    reviews.find(item => item.id === draft?.reviewId) ?? disputes.find(item => item.id === selected) ?? disputes[0];
  const followup =
    origin && reviews.find(item => item.version === current && item.reviewer.id === origin.reviewer.id && !item.closed);
  const me = members.find(item => item.mine)!;
  const task = lemma.corrections?.find(item => item.reviewId === issue?.id);
  const index = draft?.step ?? task?.step ?? issue?.focusStep ?? step;
  const base = lemma.versions[(draft?.version ?? current) - 1]!;
  const parts = routeSteps(base.body);
  const before = parts[index - 1] ?? '';
  const after = draft?.body ?? task?.body;
  const stale = draft && draft.generation !== generation;
  const valid =
    draft &&
    draft.body.trim() !== before &&
    routeSteps(draft.body).length === 1 &&
    replaceProofStep(base.body, index, draft.body.trim()).length <= 8000;
  const end = () => {
    setDraft(undefined);
    setConfirm('');
    setError('');
    onWriting(false);
  };
  const save = async (payload: Record<string, unknown>) => {
    if (busy || stale) return;
    if (await write(payload)) end();
    else setError(tx('未保存，请检查最新版本和组员状态。', 'Not saved. Check the version and group membership.'));
  };
  const change = (kind: string, extra: Record<string, unknown> = {}) =>
    void save({
      action: 'lemma',
      questionId,
      generation: draft?.generation ?? generation,
      change: { kind, number: lemma.number, reviewId: issue!.id, ...extra },
    });
  if (!issue && !origin) return null;
  return (
    <section class="review-revision" data-report={issue?.id}>
      {origin && correction && (
        <div class="revision-return">
          <strong>
            {tx('已采纳修订', 'Revision adopted')} · v{current - 1} → v{current} · §{correction.step}
          </strong>
          <div class="team-muted">
            {tx('修订：', 'Edited by ')}
            <bdi>{correction.editor.name}</bdi> · {tx('原审稿人：', 'Original reviewer: ')}
            <bdi>{origin.reviewer.name}</bdi>
          </div>
          <details open={!followup}>
            <summary>{tx('对照修订', 'Compare changes')}</summary>
            <div class="revision-pair">
              <div>
                <b>v{current - 1}</b>
                <Rich text={routeSteps(lemma.versions[current - 2]!.body)[correction.step - 1]!} />
              </div>
              <div>
                <b>v{current}</b>
                <Rich text={routeSteps(proof.body)[correction.step - 1]!} />
              </div>
            </div>
          </details>
          {followup ? (
            <div class="team-muted">
              {followup.response
                ? tx('原审稿人已回复，见下方意见。', 'The original reviewer has replied below.')
                : tx('等待原审稿人回复。', 'Awaiting the original reviewer.')}
            </div>
          ) : (
            owner &&
            !draft && (
              <>
                <p>
                  {tx(
                    '原审稿人将看到新版证明、原段落和本人的原意见。',
                    'The reviewer will see the new proof, previous passage and their original report.',
                  )}
                </p>
                <button
                  class="button primary"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void save({
                      action: 'requestExternal',
                      number: lemma.number,
                      version: current,
                      questionId,
                      handle: origin.reviewer.name,
                      recipientId: origin.reviewer.id,
                      focusStep: correction.step,
                      recheckOf: origin.id,
                      prompt: tx(
                        '请对照原段落，核对修订是否已回应您指出的缺口。',
                        'Please compare the passages and check whether this resolves your concern.',
                      ),
                    })
                  }
                >
                  {tx('邀请原审稿人复查', 'Request follow-up')}
                </button>
              </>
            )
          )}
        </div>
      )}
      {issue && (
        <>
          <div class="revision-head">
            <strong>{tx('外审修订', 'Review revision')}</strong>
            <span>
              v{issue.version} · §{index}
            </span>
            <bdi>@{issue.reviewer.name}</bdi>
          </div>
          {disputes.length > 1 && !draft && (
            <select
              aria-label={tx('选择意见', 'Select report')}
              value={issue.id}
              onChange={event => {
                setSelected(event.currentTarget.value);
                setStep(1);
                setEditor('');
                setConfirm('');
              }}
            >
              {disputes.map(item => (
                <option key={item.id} value={item.id}>
                  {item.reviewer.name} · {item.response?.body.slice(0, 42)}
                </option>
              ))}
            </select>
          )}
          <div class="revision-comment">
            <Rich text={issue.response!.body} />
          </div>
          <div class="revision-track">
            {[tx('指派', 'Assign'), tx('修订', 'Revise'), tx('采纳', 'Adopt'), tx('复查', 'Recheck')].map(
              (label, position) => (
                <span key={label} aria-current={position === (task?.body ? 2 : task ? 1 : 0) ? 'step' : undefined}>
                  {label}
                </span>
              ),
            )}
          </div>
          <div class="revision-pair">
            <div>
              <b>
                {tx('原文', 'Original')} · §{index}
              </b>
              <Rich text={before} />
            </div>
            {after !== undefined && (
              <div>
                <b>
                  {tx('改稿', 'Proposed change')} · <bdi>{task?.editor.name}</bdi>
                </b>
                <Rich text={after} />
              </div>
            )}
          </div>
          {task && (
            <div class="team-muted">
              {task.body ? tx('待引理负责人核对', 'Awaiting the lemma lead') : tx('待修订', 'Assigned')} ·{' '}
              <bdi>{task.body ? lemma.assignee?.name : task.editor.name}</bdi>
            </div>
          )}
          {owner && !task?.body && !draft && (
            <div class="revision-tools">
              {!issue.focusStep && !task && (
                <select
                  aria-label={tx('修订段落', 'Passage')}
                  value={index}
                  onChange={event => setStep(Number(event.currentTarget.value))}
                >
                  {parts.map((part, position) => (
                    <option value={position + 1} key={position}>
                      §{position + 1} · {part.slice(0, 25)}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label={tx('修订人', 'Editor')}
                disabled={busy}
                value={editor || task?.editor.id || ''}
                onChange={event => setEditor(event.currentTarget.value)}
              >
                <option value="">{tx('选择组员', 'Choose member')}</option>
                {members.map(person => (
                  <option value={person.id} key={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                class="button primary"
                disabled={busy || !editor || editor === task?.editor.id}
                onClick={() => change('assignCorrection', { editor, step: index })}
              >
                {task ? tx('重新指派', 'Reassign') : tx('指派修订', 'Assign revision')}
              </button>
            </div>
          )}
          {task?.editor.id === me.id && !draft && (
            <button
              type="button"
              class="community-link"
              disabled={busy}
              onClick={() => {
                setDraft({ reviewId: issue.id, version: current, generation, step: index, body: task.body ?? before });
                setConfirm('');
                onWriting(true);
              }}
            >
              {task.body ? tx('继续修订', 'Revise again') : tx('修订此段', 'Edit passage')}
            </button>
          )}
          {draft && (
            <>
              <textarea
                aria-label={tx('修订正文', 'Replacement passage')}
                disabled={busy}
                rows={5}
                maxLength={8000}
                value={draft.body}
                onInput={event => setDraft({ ...draft, body: event.currentTarget.value })}
              />
              {stale ? (
                <p role="alert">
                  {tx('组内有更新，请复制改稿后重新打开。', 'The group has updates. Copy your edits before reopening.')}
                </p>
              ) : (
                !valid && (
                  <p>
                    {tx(
                      '只修改这一段，段内请勿插入空行，全文不超过 8000 字。',
                      'Change this passage without blank lines. Keep the proof within 8,000 characters.',
                    )}
                  </p>
                )
              )}
              <div class="revision-tools">
                <button type="button" class="community-link" disabled={busy} onClick={end}>
                  {tx('取消', 'Cancel')}
                </button>
                <button
                  type="button"
                  class="button primary"
                  disabled={busy || !!stale || !valid}
                  onClick={() => change('draftCorrection', { body: draft.body })}
                >
                  {tx('提交改稿', 'Send revision')}
                </button>
              </div>
            </>
          )}
          {task?.body && lemma.assignee?.id === me.id && !draft && (
            <>
              <p>
                {tx(
                  '采纳将创建新版本，并要求受影响的下游引理重新复核。',
                  'Adoption creates a new version and reopens affected reviews.',
                )}
              </p>
              <button
                type="button"
                class="button primary"
                disabled={busy}
                onClick={() => (confirm === issue.id ? change('applyCorrection') : setConfirm(issue.id))}
              >
                {confirm === issue.id
                  ? tx('确认生成 v', 'Confirm v') + (current + 1)
                  : tx('采纳修订', 'Adopt revision')}
              </button>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

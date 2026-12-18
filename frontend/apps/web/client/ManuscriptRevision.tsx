import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { AnnotationCheck, ProofAnnotation, ProofStep } from '../communityTypes';
import { proofQuote } from '../shared';
import { researcherLink } from './ResearchProfile';
import type { AnnotationActions } from './ManuscriptAnnotations';
import { compareEditions } from './manuscriptComparison';
import { manuscriptLink } from './proofReviews';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  base: string;
  rootId: string;
  previous: ProofStep;
  revision: ProofStep;
  annotationId?: string;
  actions: AnnotationActions;
  number: (id: string) => string;
  premise: (id: string) => ComponentChildren;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
};

function Reassessment({ note, context }: { note: ProofAnnotation; context: Props }) {
  const { previous, revision, actions, language, base, rootId, source } = context;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { busy, write, error } = actions;
  const [decision, setDecision] = useState<AnnotationCheck['decision']>();
  const [body, setBody] = useState('');
  const [confirm, setConfirm] = useState('');
  const check = revision.adopts?.checks?.find(item => item.annotationId === note.id);
  const target = { id: revision.id, annotationId: note.id };
  const labels = { resolved: tx('问题已解决', 'Issue resolved'), upheld: tx('仍有异议', 'Still open') };
  const quote = proofQuote(previous.body, note);
  return (
    <article class="ms-annotation" data-active={context.annotationId === note.id}>
      <div class="ms-credit">
        <strong>{tx('原批注', 'Original annotation')}</strong>
        <a href={researcherLink(note.author.id)}>
          <bdi>{note.author.name}</bdi>
        </a>
        <a href={manuscriptLink(base, rootId, previous.id, note.id)}>{tx('查看上下文', 'Read in context')} ↗</a>
      </div>
      {quote && (
        <blockquote>
          <Rich text={quote} />
        </blockquote>
      )}
      <div class="research-prose">
        <Rich text={note.body} />
      </div>
      {source(note)}
      {check ? (
        <div class="ms-response" data-decision={check.decision} role="status">
          <div class="ms-credit">
            <strong>{labels[check.decision]}</strong>
            <bdi>{check.author.name}</bdi>
            <time dateTime={check.createdAt}>{new Date(check.createdAt).toLocaleDateString(language)}</time>
            {note.canWithdraw &&
              (confirm === check.id ? (
                <>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (await write({ ...target, action: 'withdrawAnnotationCheck', checkId: check.id }))
                        setConfirm('');
                    }}
                  >
                    {tx('确认撤回复核', 'Confirm withdrawal')}
                  </button>
                  <button disabled={busy} onClick={() => setConfirm('')}>
                    {tx('取消', 'Cancel')}
                  </button>
                  {error && <span role="alert">{error}</span>}
                </>
              ) : (
                <button disabled={busy} onClick={() => setConfirm(check.id)}>
                  {tx('撤回复核', 'Withdraw reassessment')}
                </button>
              ))}
          </div>
          <div class="research-prose">
            <Rich text={check.body} />
          </div>
          {source(check)}
        </div>
      ) : revision.supersededBy ? (
        <p class="ms-notice">{tx('此版已有后续修订，复核已关闭。', 'Reassessment closed for this earlier version.')}</p>
      ) : note.mine && actions.signed ? (
        <form
          class="ms-response research-form"
          onSubmit={async event => {
            event.preventDefault();
            if (
              decision &&
              body.trim() &&
              (await write({ ...target, action: 'recheckAnnotation', decision, body }, true))
            ) {
              setBody('');
              setDecision(undefined);
            }
          }}
        >
          <fieldset disabled={busy}>
            <legend>{tx('这次修订解决了你指出的问题吗？', 'Does this revision address your annotation?')}</legend>
            <div class="ms-tools">
              {(['resolved', 'upheld'] as const).map(value => (
                <button key={value} type="button" aria-pressed={decision === value} onClick={() => setDecision(value)}>
                  {labels[value]}
                </button>
              ))}
            </div>
            {decision && (
              <>
                {actions.identity}
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={body}
                  aria-label={tx('复核理由', 'Reason for reassessment')}
                  placeholder={tx(
                    '指出已补上的条件，或说明还缺哪一步。',
                    'Explain what changed or what is still missing.',
                  )}
                  onInput={event => setBody(event.currentTarget.value)}
                />
                {body.includes('$') && (
                  <div class="research-prose">
                    <Rich text={body} />
                  </div>
                )}
                {error && <span role="alert">{error}</span>}
                <div class="ms-tools">
                  <button class="ms-annotate" disabled={!body.trim()}>
                    {tx('发布复核', 'Publish reassessment')}
                  </button>
                  <button type="button" onClick={() => setDecision(undefined)}>
                    {tx('取消', 'Cancel')}
                  </button>
                </div>
              </>
            )}
          </fieldset>
        </form>
      ) : (
        <p class="ms-notice">{tx('待原批注者复核', 'Awaiting the original annotator')}</p>
      )}
    </article>
  );
}

export function ManuscriptRevision(props: Props) {
  const { previous, revision, language, base, rootId, number, premise, source, annotationId } = props;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const diff = useMemo(() => compareEditions(previous, revision), [previous, revision]);
  const adoption = revision.adopts;
  const notes =
    previous.annotations?.filter(
      note => adoption?.stepId === previous.id && adoption.annotationIds.includes(note.id),
    ) ?? [];
  const selected = notes.find(note => note.id === annotationId);
  return (
    <div class="ms-comparison">
      <div class="ms-line">
        <strong>
          {tx('修订对比', 'Compare revisions')}　{number(previous.id)} → {number(revision.id)}
        </strong>
        <a href={manuscriptLink(base, rootId, revision.id)}>{tx('返回正文', 'Back to text')}</a>
      </div>
      {revision.changeSummary && (
        <p class="ms-notice">
          <Rich text={revision.changeSummary} inline />
        </p>
      )}
      {diff.abbreviated && (
        <p class="ms-notice">
          {tx('改动较多，展示两版全文。', 'Extensive changes. Showing both texts without highlights.')}
        </p>
      )}
      {diff.unchanged ? (
        <>
          <p class="ms-notice">{tx('正文未改动', 'Text unchanged')}</p>
          <div class="research-prose">
            <Rich text={revision.body} />
          </div>
        </>
      ) : (
        <div class="ms-editions">
          <div data-version="old">
            <a href={manuscriptLink(base, rootId, previous.id)}>
              {tx('前版', 'Previous')} {number(previous.id)}
            </a>
            {!!diff.removed.length && <span>− {tx('删去', 'Removed')}</span>}
            <div class="research-prose">
              <Rich text={previous.body} marks={diff.removed} />
            </div>
          </div>
          <div data-version="new">
            <a href={manuscriptLink(base, rootId, revision.id)}>
              {tx('修订版', 'Revised')} {number(revision.id)}
            </a>
            {!!diff.added.length && <span>+ {tx('新增', 'Added')}</span>}
            <div class="research-prose">
              <Rich text={revision.body} marks={diff.added} />
            </div>
          </div>
        </div>
      )}
      {!!diff.removedPremises.length && (
        <div class="ms-credit">
          − {tx('移除前提', 'Removed premises')} {diff.removedPremises.map(premise)}
        </div>
      )}
      {!!diff.addedPremises.length && (
        <div class="ms-credit">
          + {tx('新增前提', 'Added premises')} {diff.addedPremises.map(premise)}
        </div>
      )}
      {diff.referenceChanged && previous.reference && <div class="ms-credit">− {source(previous)}</div>}
      {diff.referenceChanged && revision.reference && <div class="ms-credit">+ {source(revision)}</div>}
      {annotationId && !selected && (
        <p role="status">{tx('此版找不到这条批注。', 'Annotation unavailable for this revision.')}</p>
      )}
      {!!notes.length && (
        <>
          <h4>
            {tx('采纳的批注', 'Adopted annotations')} · {notes.length}
          </h4>
          <p class="ms-notice">
            {tx(
              '复核只针对本版的具体批注，不代表证明成立或通过 Lean 核验。',
              'Reassessment concerns this annotation only. It is not proof or Lean verification.',
            )}
          </p>
          {(selected ? [selected, ...notes.filter(note => note !== selected)] : notes).map(note => (
            <Reassessment key={note.id} context={props} note={note} />
          ))}
        </>
      )}
    </div>
  );
}

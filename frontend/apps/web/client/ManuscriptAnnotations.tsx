import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ProofAnnotation, ProofStep } from '../communityTypes';
import { loginHref, proofQuote } from '../shared';
import { researcherLink } from './ResearchProfile';
import { SelectableProse, type Passage } from './SelectableProse';
import { comparisonLink, manuscriptLink } from './proofReviews';
import { Rich } from './richText';
export type AnnotationActions = {
  signed: boolean;
  identity: ComponentChildren;
  busy: boolean;
  error: string;
  write: (data: Record<string, unknown>, publishing?: boolean) => Promise<boolean | undefined>;
  revise?: (step: ProofStep, annotationId: string) => void;
  revision?: { id: string; editor: ComponentChildren };
};
type Props = {
  language: 'zh' | 'en';
  step: ProofStep;
  base: string;
  rootId: string;
  annotationId?: string;
  actions: AnnotationActions;
  adoptions: Map<string, ProofStep>;
  number: (id: string) => string;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
};

function AuthorReply({ note, context }: { note: ProofAnnotation; context: Props }) {
  const { language, step, actions, base, rootId, adoptions, number, source } = context;
  const { busy, error, write, revise } = actions;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [draft, setDraft] = useState<string>();
  const [confirm, setConfirm] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const response = note.response;
  const version = adoptions.get(note.id);
  const author = step.mine && !step.supersededBy && !actions.revision;
  const target = { id: step.id, annotationId: note.id };
  return (
    <>
      {response && (
        <div class="ms-response">
          <div class="ms-credit">
            <strong>{tx('作者回应', 'Author response')}</strong>
            <a href={researcherLink(response.author.id)}>
              <bdi>{response.author.name}</bdi>
            </a>
            <time dateTime={response.createdAt}>{new Date(response.createdAt).toLocaleDateString(language)}</time>
            {step.canWithdraw &&
              (confirm === response.id ? (
                <>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (await write({ ...target, action: 'withdrawAnnotationResponse', responseId: response.id }))
                        setConfirm('');
                    }}
                  >
                    {tx('确认撤回回应', 'Confirm withdrawal')}
                  </button>
                  <button disabled={busy} onClick={() => setConfirm('')}>
                    {tx('取消', 'Cancel')}
                  </button>
                  {error && <span role="alert">{error}</span>}
                </>
              ) : (
                <button disabled={busy} onClick={() => setConfirm(response.id)}>
                  {tx('撤回回应', 'Withdraw response')}
                </button>
              ))}
          </div>
          <div class="research-prose">
            <Rich text={response.body} />
          </div>
          {source(response)}
        </div>
      )}
      {version && (
        <div class="ms-credit ms-adopted">
          <a href={manuscriptLink(base, rootId, version.id)}>
            {tx('已采纳 · 查看修订版', 'Adopted · Read revision')} {number(version.id)} →
          </a>
          <a href={comparisonLink(base, rootId, version.id, note.id)}>{tx('对比与复核', 'Compare and reassess')}</a>
          {version.changeSummary && <Rich text={version.changeSummary} inline />}
        </div>
      )}
      {author && draft === undefined && (
        <div class="ms-tools">
          {!response && (
            <button
              disabled={busy}
              onClick={() => {
                setDraft('');
                requestAnimationFrame(() => input.current?.focus());
              }}
            >
              {tx('回应批注', 'Reply to annotation')}
            </button>
          )}
          {revise && !step.joint && step.kind !== 'reference' && (
            <button disabled={busy} onClick={() => revise(step, note.id)}>
              {tx('采纳并修订', 'Adopt and revise')} →
            </button>
          )}
        </div>
      )}
      {author && !response && draft !== undefined && (
        <form
          class="ms-response research-form"
          onSubmit={async event => {
            event.preventDefault();
            if (await write({ ...target, action: 'respondAnnotation', body: draft }, true)) setDraft(undefined);
          }}
        >
          <fieldset disabled={busy}>
            <textarea
              required
              ref={input}
              rows={3}
              maxLength={2000}
              aria-label={tx('作者回应正文', 'Author response text')}
              placeholder={tx(
                '解释这一步的条件、推导或仍待解决之处。',
                'Explain the assumptions, argument or remaining issue.',
              )}
              value={draft}
              onInput={event => setDraft(event.currentTarget.value)}
            />
            {draft.includes('$') && (
              <div class="research-prose">
                <Rich text={draft} />
              </div>
            )}
            {error && <span role="alert">{error}</span>}
            <div class="ms-tools">
              <button class="ms-annotate" disabled={!draft.trim()}>
                {tx('发布作者回应', 'Publish author response')}
              </button>
              <button type="button" onClick={() => setDraft(undefined)}>
                {tx('取消', 'Cancel')}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </>
  );
}

export function ManuscriptAnnotations(props: Props) {
  const { language, step, base, rootId, annotationId, actions, source } = props;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { signed, identity, busy, error, write } = actions;
  const notes = step.annotations ?? [];
  const pending = notes.filter(note => !note.response && !props.adoptions.has(note.id)).length;
  const active = notes.find(note => note.id === annotationId);
  const ordered = active ? [active, ...notes.filter(note => note !== active)] : notes;
  const link = (noteId?: string) => manuscriptLink(base, rootId, step.id, noteId);
  const [expanded, setExpanded] = useState(!!annotationId);
  const [candidate, setCandidate] = useState<Passage>();
  const [passage, setPassage] = useState<Passage>();
  const [intent, setIntent] = useState<ProofAnnotation['intent']>('question');
  const [body, setBody] = useState('');
  const [reference, setReference] = useState('');
  const [confirm, setConfirm] = useState('');
  const prose = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const labels = {
    question: tx('提出质疑', 'Question'),
    derivation: tx('补充推导', 'Add a derivation'),
    suggestion: tx('建议修订', 'Suggest a revision'),
  };
  const selected = passage ?? (expanded ? active : undefined);
  const quote = passage && proofQuote(step.body, passage);
  const editable = !step.supersededBy && !passage;
  useEffect(() => {
    if (annotationId) setExpanded(true);
    setConfirm('');
  }, [annotationId]);
  const begin = ({ start, end }: Passage) => {
    setCandidate(undefined);
    setPassage({ start, end });
    window.getSelection()?.removeAllRanges();
    requestAnimationFrame(() => editor.current?.focus());
  };
  const close = () => {
    setPassage(undefined);
    setBody('');
    setReference('');
    setIntent('question');
  };
  return (
    <>
      <SelectableProse text={step.body} {...{ language, editable, selected, begin, candidate, setCandidate, prose }} />
      {(candidate || notes.length > 0 || annotationId) && (
        <div class="ms-credit ms-note-tools">
          {candidate &&
            (proofQuote(step.body, candidate) ? (
              <button
                class="ms-annotate"
                onMouseDown={event => event.preventDefault()}
                onClick={() => begin(candidate)}
              >
                {tx('批注所选文字', 'Annotate selection')}
              </button>
            ) : (
              <span role="status">{tx('请在同一段中选取原文。', 'Select within one paragraph.')}</span>
            ))}
          {!!notes.length && (
            <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? tx('收起批注', 'Hide annotations') : tx('同行批注', 'Annotations')} · {notes.length}
              {step.mine &&
                !step.supersededBy &&
                pending > 0 &&
                tx(` · ${pending} 待回应`, ` · ${pending} awaiting response`)}
            </button>
          )}
          {annotationId && !active && (
            <span role="status">{tx('这条批注已撤回或不存在。', 'Annotation unavailable.')}</span>
          )}
        </div>
      )}
      {quote && passage && (
        <form
          class="ms-annotation research-form"
          onSubmit={async event => {
            event.preventDefault();
            if (await write({ action: 'annotate', id: step.id, ...passage, quote, intent, body, reference }, true))
              close();
          }}
        >
          <blockquote>
            <Rich text={quote} />
          </blockquote>
          <fieldset disabled={busy}>
            {signed ? (
              <>
                {identity}
                <div class="ms-tools">
                  {(Object.keys(labels) as ProofAnnotation['intent'][]).map(kind => (
                    <button key={kind} type="button" aria-pressed={intent === kind} onClick={() => setIntent(kind)}>
                      {labels[kind]}
                    </button>
                  ))}
                </div>
                <textarea
                  ref={editor}
                  required
                  rows={4}
                  maxLength={2000}
                  value={body}
                  aria-label={tx('批注正文', 'Annotation text')}
                  placeholder={tx('写下理由或推导，可用 $…$ 输入公式。', 'Explain your reasoning. Use $…$ for math.')}
                  onInput={event => setBody(event.currentTarget.value)}
                />
                <input
                  maxLength={1000}
                  value={reference}
                  aria-label={tx('引用文献', 'Reference')}
                  placeholder={tx('文献或出处（可选）', 'Reference (optional)')}
                  onInput={event => setReference(event.currentTarget.value)}
                />
                {body.includes('$') && (
                  <div class="research-prose">
                    <Rich text={body} />
                  </div>
                )}
              </>
            ) : (
              <a href={loginHref(`/community.html?lang=${language}${link()}`)}>
                {tx('登录后批注', 'Sign in to annotate')}
              </a>
            )}
            {error && <span role="alert">{error}</span>}
            <div class="ms-tools">
              {signed && (
                <button class="ms-annotate" disabled={!body.trim()}>
                  {tx('公开发表批注', 'Publish annotation')}
                </button>
              )}
              <button type="button" onClick={close}>
                {tx('取消', 'Cancel')}
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {expanded &&
        ordered.map(note => (
          <article key={note.id} class="ms-annotation" data-active={note === active}>
            <div class="ms-credit">
              <strong>{labels[note.intent]}</strong>
              <a href={researcherLink(note.author.id)}>
                <bdi>{note.author.name}</bdi>
              </a>
              <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleDateString(language)}</time>
              <a
                href={link(note.id)}
                onClick={() => {
                  if (note === active) prose.current?.querySelector('mark')?.scrollIntoView({ block: 'center' });
                }}
              >
                {tx('定位原文', 'Locate passage')} ↗
              </a>
              {note.canWithdraw &&
                (confirm === note.id ? (
                  <>
                    <button
                      disabled={busy}
                      onClick={async () => {
                        if (await write({ action: 'withdrawAnnotation', id: step.id, annotationId: note.id }))
                          setConfirm('');
                      }}
                    >
                      {tx('确认撤回', 'Confirm withdrawal')}
                    </button>
                    <button disabled={busy} onClick={() => setConfirm('')}>
                      {tx('取消', 'Cancel')}
                    </button>
                    {error && <span role="alert">{error}</span>}
                  </>
                ) : (
                  <button disabled={busy} onClick={() => setConfirm(note.id)}>
                    {tx('撤回', 'Withdraw')}
                  </button>
                ))}
            </div>
            <blockquote>
              <Rich text={step.body.slice(note.start, note.end)} />
            </blockquote>
            <div class="research-prose">
              <Rich text={note.body} />
            </div>
            {source(note)}
            <AuthorReply note={note} context={props} />
          </article>
        ))}
    </>
  );
}

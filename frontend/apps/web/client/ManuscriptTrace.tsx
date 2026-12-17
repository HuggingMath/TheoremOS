import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import type { manuscriptTrace } from './manuscriptModel';
import { manuscriptLink, reviewLabel, reviewLink, reviewStatus } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Trace = NonNullable<ReturnType<typeof manuscriptTrace>>;
type Props = {
  trace: Trace;
  language: 'zh' | 'en';
  base: string;
  number: (id: string) => string;
  source: (entry: Pick<ProofStep, 'reference'>) => ComponentChildren;
  flag: Record<Trace['premises'][number]['state'], string>;
};

export function ManuscriptShare({ language, href, section }: { language: 'zh' | 'en'; href: string; section?: true }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [result, setResult] = useState<'copied' | 'manual'>();
  const url = new URL(href, location.href).href;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch {
      setResult('manual');
    }
  };
  const label = section ? tx('复制本段链接', 'Copy section link') : tx('分享本路线', 'Share approach');
  return (
    <>
      <button onClick={() => void copy()} aria-live="polite">
        <Icon name={result === 'copied' ? 'check' : 'copy'} />
        {result === 'copied' ? tx('已复制', 'Copied') : label}
      </button>
      {result === 'manual' && (
        <label class="ms-share">
          {tx('手动复制链接', 'Copy this link manually')}
          <input readOnly value={url} onFocus={event => event.currentTarget.select()} />
        </label>
      )}
    </>
  );
}

export function ManuscriptTrace({ trace, language, base, number, source, flag }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { roots, section, premises, path, citedBy, notes } = trace;
  const root = roots.get(section.id);
  const read = (id: string) => manuscriptLink(base, roots.get(id), id);
  const renderNotes = (items: Trace['notes']) =>
    items.map(({ step, quote, review, recheck }) => (
      <blockquote key={`${step.id}-${review?.author.id ?? 'gap'}`}>
        <div class="ms-credit">
          {review ? (
            <a href={reviewLink(base, 'all', step.id, review.author.id)}>
              {recheck ? tx('新版待复核', 'Revision awaiting review') : reviewLabel(review, language)} →
            </a>
          ) : (
            <a href={`${base}@gap-${step.id}`}>
              {step.gapResolution
                ? tx('提出者已确认回应', 'Reply confirmed by questioner')
                : tx('论证缺口', 'Proof gap')}{' '}
              →
            </a>
          )}
          <bdi>{quote.author.name}</bdi>
        </div>
        <div class="research-prose">
          <Rich text={quote.body} />
        </div>
        {source(quote)}
      </blockquote>
    ));
  return (
    <div class="ms-trace" role="region" aria-label={tx('论证溯源', 'Argument trace')}>
      <div class="ms-line">
        <h4>
          {tx('论证溯源', 'Argument trace')} · {number(section.id)}
        </h4>
        <ManuscriptShare language={language} href={read(section.id)} section />
      </div>
      {renderNotes(notes)}
      {path.length ? (
        <p class="ms-path">
          {tx('沿前提回溯', 'Following premises')} <strong>{path.map(number).join(' → ')}</strong>
        </p>
      ) : (
        <p class="ms-path">{tx('作者未列出前提。', 'The author listed no premises.')}</p>
      )}
      {premises.map(({ id, parent, step, state, notes: issues }) => (
        <details key={id} open={id === path.at(-1)}>
          <summary>
            <strong>{number(id)}</strong>{' '}
            {parent === section.id
              ? tx('直接前提', 'Direct premise')
              : tx(`经 ${number(parent)} 引用`, `Via ${number(parent)}`)}
            {roots.has(id) && roots.get(id) !== root && <span>{tx('其他路线', 'Other approach')}</span>}
            {state !== 'current' && <span class="ms-warning">{flag[state]}</span>}
            {state === 'current' && step && reviewStatus(step) === 'pending' && (
              <span>{tx('待评议', 'Awaiting review')}</span>
            )}
            {!!issues.length && <span>{tx(`${issues.length} 条待核`, `Open issues: ${issues.length}`)}</span>}
          </summary>
          {step ? (
            <>
              <div class="research-prose">
                <Rich text={step.body} />
              </div>
              {source(step)}
              <div class="ms-credit">
                <bdi>{step.author.name}</bdi>
                <a href={read(id)}>{tx('到该段阅读', 'Read in context')} →</a>
                {step.supersededBy && (
                  <a href={read(step.supersededBy)}>
                    {tx('另看新版', 'See newer version')} {number(step.supersededBy)}
                  </a>
                )}
              </div>
              {renderNotes(issues)}
            </>
          ) : (
            <p>{tx('无法查看被引用的原文。', 'The cited text is unavailable.')}</p>
          )}
        </details>
      ))}
      {!!citedBy.length && (
        <div class="ms-credit ms-uses">
          {tx('直接引用本段', 'Cited directly by')}
          {citedBy.map(step => (
            <a key={step.id} href={read(step.id)}>
              {number(step.id)} · <bdi>{step.author.name}</bdi>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PremiseReply } from '../communityTypes';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  concern?: Pick<PremiseReply, 'condition'>;
  direction?: ComponentChildren;
  disabled: boolean;
  identity: ComponentChildren;
  publish: (data: { title: string; body: string; reference?: string }) => Promise<boolean | undefined>;
  cancel: () => void;
  refresh: () => void;
};

export function SubproblemForm({ language, concern, disabled, identity, publish, cancel, refresh, direction }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reference, setReference] = useState('');
  const [failed, setFailed] = useState(false);
  const ready = concern?.condition && title.trim() && body.trim();
  useEffect(() => input.current?.focus(), []);
  return (
    <form
      class="research-form proof-editor subproblem-form"
      onSubmit={async event => {
        event.preventDefault();
        if (disabled || !ready) return;
        setFailed(false);
        if (await publish({ title: title.trim(), body: body.trim(), reference: reference.trim() || undefined }))
          cancel();
        else setFailed(true);
      }}
    >
      <fieldset disabled={disabled}>
        <legend>
          {direction
            ? tx('研究分支（公开署名）', 'Research branch (public, signed)')
            : tx('研究子问题（公开署名）', 'Research question (public, signed)')}
        </legend>
        {concern?.condition && (
          <div>
            {direction ? tx('待核条件：', 'Condition: ') : tx('分歧：', 'Disputed condition: ')}
            <Rich inline text={concern.condition} />
          </div>
        )}
        {direction}
        {identity}
        <label>
          {tx('题名', 'Title')}
          <input
            ref={input}
            required
            maxLength={160}
            value={title}
            onInput={event => setTitle(event.currentTarget.value)}
          />
        </label>
        <label>
          {tx('问题陈述', 'Problem statement')}
          <textarea
            required
            rows={5}
            maxLength={8000}
            value={body}
            onInput={event => setBody(event.currentTarget.value)}
            placeholder={tx(
              '写清对象、假设和待证结论，让读者不看原帖也能讨论。支持 $…$。',
              'Define the objects, hypotheses and claim so the question stands on its own. Use $…$ for math.',
            )}
          />
        </label>
        {body.trim() && (
          <div class="research-prose research-preview">
            <Rich text={body} />
          </div>
        )}
        <label>
          {tx('参考文献（可选）', 'Reference (optional)')}
          <input maxLength={1000} value={reference} onInput={event => setReference(event.currentTarget.value)} />
        </label>
        {!concern ? (
          <p role="alert">
            {tx(
              '这条分歧已变更或已有子问题。请先复制草稿。',
              'This concern changed or already has a question. Copy your draft before closing.',
            )}
          </p>
        ) : (
          failed && (
            <p role="alert">
              {tx('未发布，草稿已保留。', 'Not posted. Your draft is retained.')}{' '}
              <button type="button" class="community-link" onClick={refresh}>
                {direction ? tx('刷新复核', 'Refresh review') : tx('刷新前提', 'Refresh premises')}
              </button>
            </p>
          )
        )}
        <div class="proof-bar">
          <button type="button" class="community-link" onClick={cancel}>
            {tx('取消', 'Cancel')}
          </button>
          <button class="button primary" disabled={!ready}>
            {direction ? tx('发布研究分支', 'Publish branch') : tx('发布子问题', 'Publish question')}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { PremiseCheck, PremiseReply } from '../communityTypes';
import { Rich } from './richText';

type Props = {
  language: 'zh' | 'en';
  checkId: string;
  note?: PremiseCheck;
  numbers: Map<string, number>;
  disabled: boolean;
  identity: ComponentChildren;
  publish: (data: Pick<PremiseReply, 'premiseId' | 'verdict' | 'condition' | 'body'>) => Promise<boolean | undefined>;
  cancel: () => void;
  refresh: () => void;
};

export function PremiseReplyForm({
  language,
  checkId,
  note,
  numbers,
  disabled,
  identity,
  publish,
  cancel,
  refresh,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [premiseId, setPremiseId] = useState('');
  const [verdict, setVerdict] = useState<PremiseReply['verdict'] | ''>('');
  const [condition, setCondition] = useState('');
  const [body, setBody] = useState('');
  const [failed, setFailed] = useState(false);
  const stale = note?.id !== checkId;
  const options = stale
    ? []
    : note.issues.filter(issue => !note.replies?.some(reply => reply.mine && reply.premiseId === issue.id));
  const allowed =
    options.some(issue => issue.id === premiseId) &&
    verdict &&
    body.trim() &&
    (verdict !== 'concern' || condition.trim());
  return (
    <form
      class="research-form proof-editor premise-reply-form"
      onSubmit={async event => {
        event.preventDefault();
        if (!allowed || !verdict || disabled) return;
        setFailed(false);
        const posted = await publish({
          premiseId,
          verdict,
          ...(verdict === 'concern' && { condition: condition.trim() }),
          body: body.trim(),
        });
        if (posted) cancel();
        else setFailed(true);
      }}
    >
      <fieldset disabled={disabled}>
        <legend>{tx('回应作者说明（公开署名）', 'Respond to the author note (public, signed)')}</legend>
        {identity}
        <label>
          {tx('所指前提', 'Premise')}
          <select required value={premiseId} onChange={event => setPremiseId(event.currentTarget.value)}>
            <option value="">{tx('选择一项前提', 'Choose a premise')}</option>
            {options.map(issue => (
              <option key={issue.id} value={issue.id}>
                #{numbers.get(issue.id) ?? '?'} · {issue.direct ? tx('直接引用', 'Direct') : tx('间接依赖', 'Indirect')}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tx('对这项说明的判断', 'Your assessment')}
          <select
            required
            value={verdict}
            onChange={event => setVerdict(event.currentTarget.value as PremiseReply['verdict'] | '')}
          >
            <option value="">{tx('请选择', 'Choose an assessment')}</option>
            <option value="concern">{tx('仍有分歧', 'Still in dispute')}</option>
            <option value="agree">{tx('认可这项说明', 'Agree with this explanation')}</option>
          </select>
        </label>
        {verdict === 'concern' && (
          <label>
            {tx('有分歧的条件', 'Disputed condition')}
            <input
              required
              maxLength={160}
              value={condition}
              onInput={event => setCondition(event.currentTarget.value)}
              placeholder={tx(
                '例如：两个估计能否取相同的指数？',
                'For example: can both estimates use the same exponent?',
              )}
            />
          </label>
        )}
        <label>
          {tx('论证依据', 'Reasoning')}
          <textarea
            required
            maxLength={2000}
            rows={4}
            value={body}
            onInput={event => setBody(event.currentTarget.value)}
            placeholder={tx(
              '指出具体推导、适用范围或文献依据。支持 $…$。',
              'Identify the inference, applicable range or source. Use $…$ for math.',
            )}
          />
        </label>
        {body.trim() && (
          <div class="research-prose research-preview">
            <Rich text={body} />
          </div>
        )}
        {stale ? (
          <p role="alert">
            {tx(
              '这版说明已失效，不能发布。请先复制草稿。',
              'This note is out of date. Copy your draft before closing.',
            )}
          </p>
        ) : (
          failed && (
            <p role="alert">
              {tx('未发布，草稿已保留。', 'Not posted. Your draft is retained.')}{' '}
              <button type="button" class="community-link" onClick={refresh}>
                {tx('刷新前提', 'Refresh premises')}
              </button>
            </p>
          )
        )}
        <div class="proof-bar">
          <button type="button" class="community-link" onClick={cancel}>
            {tx('取消', 'Cancel')}
          </button>
          <button class="button primary" disabled={!allowed}>
            {tx('发布同行回应', 'Publish peer response')}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

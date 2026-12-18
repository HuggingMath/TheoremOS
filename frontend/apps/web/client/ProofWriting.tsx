import { useRef } from 'preact/hooks';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  label: string;
  placeholder: string;
  value: string;
  limit: number;
  onChange: (value: string) => void;
  preview: boolean;
  onPreview: (show: boolean) => void;
};

export function ProofWriting({ language, label, placeholder, value, limit, onChange, preview, onPreview }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const input = useRef<HTMLTextAreaElement>(null);
  const insert = (delimiter: string) => {
    const area = input.current;
    if (!area || value.length + delimiter.length * 2 > limit) return;
    const start = area.selectionStart;
    const end = area.selectionEnd;
    area.setRangeText(delimiter + value.slice(start, end) + delimiter, start, end);
    area.focus({ preventScroll: true });
    area.setSelectionRange(start + delimiter.length, end + delimiter.length);
    onChange(area.value);
  };
  return (
    <div class="proof-writing">
      <div class="writing-tools">
        <label class="sr-only" htmlFor="proof-body">
          {label}
        </label>
        <div role="group" aria-label={tx('公式排版', 'Math formatting')}>
          <button
            type="button"
            disabled={value.length + 2 > limit}
            onClick={() => insert('$')}
            title={tx('行内公式 $…$', 'Inline math $…$')}
          >
            <span aria-hidden="true">ƒ</span>
            {tx('行内公式', 'Inline')}
          </button>
          <button
            type="button"
            disabled={value.length + 4 > limit}
            onClick={() => insert('$$')}
            title={tx('独立公式 $$…$$', 'Display math $$…$$')}
          >
            <span aria-hidden="true">∑</span>
            {tx('独立公式', 'Display')}
          </button>
          <button type="button" aria-pressed={preview} onClick={() => onPreview(!preview)}>
            <Icon name={preview ? 'eye-off' : 'eye'} />
            {preview ? tx('收起预览', 'Hide preview') : tx('预览', 'Preview')}
          </button>
        </div>
      </div>
      <div class={preview ? 'writing-panes is-preview' : 'writing-panes'}>
        <textarea
          id="proof-body"
          ref={input}
          required
          maxLength={limit}
          rows={5}
          value={value}
          onInput={event => onChange(event.currentTarget.value)}
          placeholder={placeholder}
        />
        {preview && (
          <div class="research-prose writing-preview" role="region" aria-label={tx('公式预览', 'Math preview')}>
            {value.trim() ? (
              <Rich text={value} />
            ) : (
              <small>{tx('输入正文后在此查看排版。', 'Start typing to see the typeset text.')}</small>
            )}
          </div>
        )}
      </div>
      <div class="writing-count">
        <span>{label}</span>
        <span>
          {value.length} / {limit}
        </span>
      </div>
    </div>
  );
}

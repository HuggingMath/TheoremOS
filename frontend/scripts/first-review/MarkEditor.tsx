import { useMemo, useState } from 'preact/hooks';
import type { Translate } from './frame';
import type { Span } from './paperTex';
import {
  calls,
  definitionName,
  describeMark,
  groupedDefinitions,
  markable,
  roleLabels,
  validRange,
  type Mark,
} from './paperMarks';

type Props = {
  source: string;
  marks: Mark[];
  locate: (at: Span) => void;
  change: (marks: Mark[], focus?: Span) => void;
  t: Translate;
};

function Range({ value, apply, t }: { value: string; apply: (range: string) => void; t: Translate }) {
  const [input, setInput] = useState(value);
  const range = input.trim();
  const valid = !range || validRange(range);
  return (
    <form
      class="mark-range"
      onSubmit={event => {
        event.preventDefault();
        if (valid) apply(range);
      }}
    >
      <label>
        {t('本式取值范围（可选）', 'Range for this step (optional)')}
        <input
          value={input}
          placeholder="0 < q < 1"
          maxLength={64}
          aria-invalid={!valid}
          onInput={e => setInput(e.currentTarget.value)}
        />
      </label>
      <button disabled={!valid || range === value}>{t('应用范围', 'Apply range')}</button>
      {!valid && (
        <p role="alert">
          {t(
            '请用一个小写字母和整数端点，例如 -2<x<1。',
            'Use one lower-case letter and integer endpoints, e.g. -2<x<1.',
          )}
        </p>
      )}
    </form>
  );
}

export function MarkEditor({ source, marks, locate, change, t }: Props) {
  const [open, setOpen] = useState(false);
  const formulas = useMemo(() => markable(source), [source]);
  const groups = useMemo(() => groupedDefinitions(formulas, source), [formulas, source]);
  if (!formulas.length) return null;
  const byStart = new Map(marks.map(mark => [mark.at.start, mark]));
  function setRole(at: Span, value: string, range?: string) {
    const next = marks.filter(m => m.at.start !== at.start);
    if (value === 'definition' || value === 'given') next.push({ at, role: value });
    if (value === 'check') next.push({ at, role: 'check', range: range || undefined });
    if (value.startsWith('fn-')) next.push({ at, role: 'function', symbol: value.slice(3) });
    change(next, value === 'check' || value.startsWith('fn-') ? at : undefined);
  }
  return (
    <div class="mark-editor">
      <div class="mark-actions">
        {groups.map(group => {
          const names = group.map(definitionName).join(t('、', ', '));
          const roles = group.map(at => byStart.get(at.start)?.role);
          const active = roles.every(role => role === 'definition');
          if (!active && roles.some(Boolean)) return null;
          const others = marks.filter(m => !group.some(at => at.start === m.at.start));
          return (
            <button
              class="mark-batch"
              key={group[0]!.start}
              aria-pressed={active}
              onClick={() =>
                change(active ? others : [...others, ...group.map(at => ({ at, role: 'definition' as const }))])
              }
            >
              {active
                ? t('撤销 ' + names + ' 的定义', 'Undo definitions of ' + names)
                : t('将 ' + names + ' 设为定义', 'Define ' + names)}
            </button>
          );
        })}
        <button class="mark-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('收起标注', 'Hide annotations') : t('逐式标注', 'Annotate formulas')}
          {!!marks.length && ' · ' + marks.length}
        </button>
        {!!marks.length && (
          <button class="plain" onClick={() => change([])}>
            {t('清除标注', 'Clear marks')}
          </button>
        )}
      </div>
      {open ? (
        <div class="mark-list">
          {formulas.map(at => {
            const mark = byStart.get(at.start);
            const value = mark?.role === 'function' ? 'fn-' + mark.symbol : (mark?.role ?? 'auto');
            return (
              <div class="mark-item" key={at.start}>
                <button class="mark-location" onClick={() => locate(at)}>
                  <span>L{at.line}</span>
                  <code>{at.text}</code>
                </button>
                <select
                  aria-label={t('标注 ', 'Annotate ') + 'L' + at.line + ' · ' + at.text}
                  value={value}
                  onChange={e => setRole(at, e.currentTarget.value)}
                >
                  <option value="auto">{t('自动解读', 'Automatic')}</option>
                  {definitionName(at) && <option value="definition">{t(...roleLabels.definition)}</option>}
                  <option value="given">{t(...roleLabels.given)}</option>
                  <option value="check">{t(...roleLabels.check)}</option>
                  {calls(at).map(symbol => (
                    <option key={symbol} value={'fn-' + symbol}>
                      {t(...roleLabels.function)} {symbol}
                    </option>
                  ))}
                </select>
                {mark?.role === 'check' && (
                  <Range
                    key={mark.range ?? ''}
                    value={mark.range ?? ''}
                    apply={range => setRole(at, 'check', range)}
                    t={t}
                  />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        !!marks.length && (
          <div class="citations">
            {marks.map(m => (
              <button key={m.at.start} onClick={() => locate(m.at)}>
                {describeMark(m, t)} · {m.at.text}
              </button>
            ))}
          </div>
        )
      )}
    </div>
  );
}

import { useState } from 'preact/hooks';
import type { Translate } from './frame';
import type { Analysis, Finding, Span, TextCondition } from './paperTex';
import { normalizeReading, selectedPassage, strictConvex } from './paperContext';

type Props = {
  source: string;
  analysis: Analysis;
  item: Finding;
  editor: { current: HTMLTextAreaElement | null };
  locate: (at: Span) => void;
  change: (rows: TextCondition[]) => void;
  t: Translate;
};

export function ContextEditor({ source, analysis, item, editor, locate, change, t }: Props) {
  const [quote, setQuote] = useState<Span>();
  const [input, setInput] = useState('');
  const [all, setAll] = useState(false);
  const [error, setError] = useState('');
  const rows = analysis.textConditions ?? [];
  const target = item.at.start;
  const current = rows.filter(c => c.target === target);
  const later = analysis.findings.filter(f => f.at.start > target);
  const reading = normalizeReading(input);
  function select() {
    const area = editor.current!;
    const selected = selectedPassage(source, area.selectionStart, area.selectionEnd);
    setQuote(undefined);
    setAll(false);
    if (!selected || selected.end > target) {
      setError(
        t(
          '请在原稿中选中本式之前的题设文字，最多 1,000 字符，避开 TeX 注释。',
          'Select up to 1,000 characters preceding this step, excluding TeX comments.',
        ),
      );
      return;
    }
    setError('');
    setQuote(selected);
    setInput(current.find(c => c.quote.start === selected.start && c.quote.end === selected.end)?.reading ?? '');
  }
  function apply() {
    if (!quote || reading === undefined) return;
    const targets = new Set([target]);
    if (all) for (const row of later) targets.add(row.at.start);
    const next = rows.filter(c => !targets.has(c.target) || c.quote.start !== quote.start || c.quote.end !== quote.end);
    for (const step of targets) next.push({ quote, target: step, reading });
    if (next.length > 1200) {
      setError(t('请缩小题设的适用范围。', 'Choose fewer steps.'));
      return;
    }
    change(next.sort((a, b) => a.target - b.target || a.quote.start - b.quote.start || a.quote.end - b.quote.end));
    setQuote(undefined);
    setError('');
  }
  return (
    <section class="context-editor">
      <div class="row">
        <strong>{t('文字题设', 'Text assumptions')}</strong>
        <button onClick={select}>{t('引用选中的原文', 'Quote selection')}</button>
      </div>
      <p class="fine">
        {t('在上方选一句题设，关联到', 'Select an assumption above for')}{' '}
        <code>
          L{item.at.line} · {item.at.text}
        </code>
      </p>
      {current.map(c => (
        <div class="context-quote" key={c.quote.start + '-' + c.quote.end}>
          <button class="plain" onClick={() => locate(c.quote)}>
            L{c.quote.line} · {c.quote.text} ↗
          </button>
          <div class="row">
            <span>
              {c.reading ? t('作者读法', 'Author reading') + ' · ' + c.reading : t('人工核对', 'Manual review')}
            </span>
            <div>
              <button
                class="plain"
                onClick={() => {
                  setQuote(c.quote);
                  setInput(c.reading);
                  setAll(false);
                  setError('');
                }}
              >
                {t('编辑读法', 'Edit reading')}
              </button>
              <button
                class="plain"
                onClick={() => {
                  change(rows.filter(other => other !== c));
                  setQuote(undefined);
                  setError('');
                }}
              >
                {t('从本式移除', 'Remove here')}
              </button>
            </div>
          </div>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      {quote && (
        <div class="context-quote">
          <blockquote>
            L{quote.line} · {quote.text}
          </blockquote>
          <label>
            {t('作者确认的关系（选填）', 'Relation confirmed by the author (optional)')}
            <input
              aria-label={t('作者确认的关系', 'Author relation')}
              placeholder="x=0"
              maxLength={64}
              value={input}
              aria-invalid={reading === undefined}
              onInput={e => setInput(e.currentTarget.value)}
            />
          </label>
          {item.direction && (
            <button class="plain" onClick={() => setInput(strictConvex)}>
              {t('指定 f 严格凸', 'Set f strictly convex')}
            </button>
          )}
          <p class="fine" role={reading === undefined ? 'alert' : undefined}>
            {t('可填 x=0、x≠y 或 0<x≤2。留空交给人判断。', 'Enter x=0, x≠y or 0<x≤2. Leave blank for manual review.')}
          </p>
          {!!later.length && (
            <label class="identity-intent">
              <input type="checkbox" checked={all} onChange={e => setAll(e.currentTarget.checked)} />
              {t('同时用于后续全部 ' + later.length + ' 步', 'Also apply to all ' + later.length + ' later steps')}
            </label>
          )}
          <p class="fine">
            {t(
              '分享时，合作者会在初判前看到这段原文和读法。',
              'Readers see this quote and reading before their initial judgment.',
            )}
          </p>
          <div class="mark-actions">
            <button disabled={reading === undefined} onClick={apply}>
              {t('应用题设', 'Apply assumption')}
            </button>
            <button class="plain" onClick={() => setQuote(undefined)}>
              {t('取消', 'Cancel')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

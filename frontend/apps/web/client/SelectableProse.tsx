import type { RefObject } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { proseOffset, proseSpans } from './explainText';
import { Segments } from './richText';

export type Passage = { start: number; end: number };
function selectionRange(host: HTMLElement, spans: ReturnType<typeof proseSpans>) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return;
  const range = selection.getRangeAt(0);
  if (!host.contains(range.commonAncestorContainer)) return;
  const offset = (node: Node, index: number, edge: 'start' | 'end') => {
    if (node === host) return spans[index]?.start ?? spans.at(-1)?.end;
    const element = node instanceof Element ? node : node.parentElement;
    const part = element?.closest<HTMLElement>('[data-ms-part]');
    const span = spans[Number(part?.dataset.msPart)];
    if (!part || !span) return;
    if (node === part) return index === 0 ? span.start : span.end;
    if (span.kind !== 'text') return span[edge];
    const prefix = document.createRange();
    prefix.selectNodeContents(part);
    prefix.setEnd(node, index);
    return proseOffset(span, prefix.toString().length, edge);
  };
  const start = offset(range.startContainer, range.startOffset, 'start');
  const end = offset(range.endContainer, range.endOffset, 'end');
  if (start !== undefined && end !== undefined && start < end) return { start, end };
}

export function SelectableProse({
  text,
  language,
  editable,
  selected,
  begin,
  candidate,
  setCandidate,
  prose,
  className = 'research-prose',
}: {
  text: string;
  language: 'zh' | 'en';
  editable: boolean;
  selected?: Passage;
  begin: (passage: Passage) => void;
  candidate?: Passage;
  setCandidate: (value: Passage | undefined) => void;
  prose: RefObject<HTMLDivElement>;
  className?: string;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const spans = useMemo(() => proseSpans(text), [text]);
  useEffect(() => {
    if (!candidate) return;
    const update = () => setCandidate(prose.current ? selectionRange(prose.current, spans) : undefined);
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, [!!candidate, spans]);
  const selectText = () => {
    if (editable && prose.current) setCandidate(selectionRange(prose.current, spans));
  };
  return (
    <div
      class={className + ' ms-annotatable'}
      ref={prose}
      onPointerUp={selectText}
      onKeyUp={selectText}
      onTouchEnd={() => requestAnimationFrame(selectText)}
    >
      {spans.map((span, index) => {
        const formula = editable && (span.kind === 'math' || span.kind === 'display');
        const marked = selected && span.start < selected.end && span.end > selected.start;
        const plain = span.kind === 'text' && span.end - span.start === span.text.length;
        const start = marked && plain ? Math.max(0, selected.start - span.start) : 0;
        const end = marked && plain ? Math.min(span.text.length, selected.end - span.start) : span.text.length;
        const content = plain ? span.text.slice(start, end) : <Segments segments={[span]} />;
        if (formula) {
          return (
            <button
              key={span.start}
              type="button"
              class="ms-formula"
              data-ms-part={index}
              data-display={span.kind === 'display'}
              aria-label={tx(`批注公式 ${span.text}`, `Annotate formula ${span.text}`)}
              onClick={event => {
                if (!event.detail || !selectionRange(event.currentTarget.parentElement!, spans)) begin(span);
              }}
            >
              {marked ? <mark>{content}</mark> : content}
            </button>
          );
        }
        return (
          <span key={span.start} data-ms-part={index}>
            {marked ? (
              <>
                {span.text.slice(0, start)}
                <mark>{content}</mark>
                {span.text.slice(end)}
              </>
            ) : (
              content
            )}
          </span>
        );
      })}
    </div>
  );
}

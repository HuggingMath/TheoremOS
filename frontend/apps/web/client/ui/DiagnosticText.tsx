import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../../i18n';

export function DiagnosticText({ text }: { text: string }) {
  const body = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    const element = body.current!;
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
      const needsToggle = element.scrollHeight > lineHeight * 6 + 1;
      if (!needsToggle && toggle.current && document.activeElement === toggle.current) {
        element.closest<HTMLElement>('.live-code, .live-task-reason, .live-summary-reason')?.focus({ preventScroll: true });
      }
      setLong(needsToggle);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [text]);
  return (
    <>
      <span ref={body} class="live-diagnostic" data-collapsed={long && !expanded ? 'true' : undefined}>
        {text.split('\n').map((row, index) => (
          <span key={index} class="lean-mark-row">{row || ' '}</span>
        ))}
      </span>
      {long && <button ref={toggle} type="button" class="text-button live-diagnostic-toggle" aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}>
        {expanded ? (locale === 'en' ? 'Collapse' : '收起') : (locale === 'en' ? 'Show full message' : '展开完整诊断')}
      </button>}
    </>
  );
}

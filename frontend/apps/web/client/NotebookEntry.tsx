import { createPortal } from 'preact/compat';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import type { ReadingAccess } from './ReadingRoom';
import type { Settings } from './ReadingModel';
import type { WorkContext } from './derivationNotebook';
import { NotebookDialog } from './NotebookDialog';
import { Icon } from './ui/Icon';
import { pastedImage } from './readingFiles';

export type NotebookProps = {
  access: ReadingAccess;
  context: WorkContext;
  insert: (text: string) => void;
  disabled?: boolean;
  insertLimit?: number;
  settings?: Settings;
  onSettings?: (settings: Settings) => void;
};
export function NotebookEntry(
  props: NotebookProps & {
    input: { current: HTMLTextAreaElement | null };
    otherInput?: { current: HTMLTextAreaElement | null };
  },
) {
  const [open, setOpen] = useState<{ file?: File; context: WorkContext; resume?: string } | undefined>(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get('notebook');
    const active =
      params.get('mode') === 'solve'
        ? props.context.scope.startsWith('solve:')
        : props.context.scope.startsWith('read:');
    if (active && id && /^(?:new|[a-f0-9-]{36})$/u.test(id))
      return { context: props.context, resume: id === 'new' ? undefined : id };
    return undefined;
  });
  const [settings, setSettings] = useState<Settings>({ providerId: '', model: '', key: '' });
  const [host] = useState(() => document.createElement('div'));
  useLayoutEffect(() => {
    if (!open) return;
    host.className = 'notebook-host';
    document.body.append(host);
    return () => host.remove();
  }, [open, host]);
  const trigger = useRef<HTMLButtonElement>(null);
  const latestContext = useRef(props.context);
  latestContext.current = props.context;
  const back = useRef<string>();
  const closing = useRef(false);
  const dirty = useRef(false);
  const address = useRef(location.href);
  function setAddress(id = 'new', push = false) {
    const url = new URL(location.href);
    if (props.context.scope.startsWith('solve:')) url.searchParams.set('mode', 'solve');
    url.searchParams.set('notebook', id);
    address.current = url.href;
    if (push) history.pushState({ notebook: props.context.scope }, '', url);
    else history.replaceState(history.state, '', url);
  }
  function begin(file?: File) {
    back.current = location.href;
    setAddress('new', true);
    setOpen({ file, context: props.context });
  }
  function finish() {
    setOpen(undefined);
    dirty.current = false;
    trigger.current?.focus({ preventScroll: true });
  }
  function leave(insert = false) {
    if (back.current) {
      closing.current = true;
      history.back();
      return;
    }
    const url = new URL(location.href);
    if (!insert && url.searchParams.get('from') === 'notebooks') {
      const source = document.referrer && new URL(document.referrer);
      if (
        source &&
        source.origin === location.origin &&
        source.pathname.endsWith('/workspace.html') &&
        history.length > 1
      )
        history.back();
      else location.replace('workspace.html?tab=notebooks&lang=' + locale);
      return;
    }
    url.searchParams.delete('notebook');
    url.searchParams.delete('from');
    if (url.searchParams.get('mode') === 'solve') url.searchParams.delete('mode');
    history.replaceState(history.state, '', url);
    finish();
  }
  useLayoutEffect(() => {
    // The host also redraws the composer on popstate. Keep the listener stable across those renders.
    function navigate(event: PopStateEvent) {
      const context = latestContext.current;
      if (open && back.current === location.href) {
        event.stopImmediatePropagation();
        if (
          dirty.current &&
          !closing.current &&
          !confirm(locale === 'zh' ? '放弃未保存的修改？' : 'Discard unsaved changes?')
        ) {
          history.pushState({ notebook: context.scope }, '', address.current);
          return;
        }
        closing.current = false;
        finish();
      } else if (!open && back.current && event.state?.notebook === context.scope) {
        event.stopImmediatePropagation();
        const id = new URLSearchParams(location.search).get('notebook');
        if (id) setOpen({ context, resume: id === 'new' ? undefined : id });
      }
    }
    window.addEventListener('popstate', navigate, true);
    return () => window.removeEventListener('popstate', navigate, true);
  }, [open]);
  useEffect(() => {
    if (props.disabled || open) return;
    const paste = (event: ClipboardEvent) => {
      if (event.target !== props.input.current && event.target !== props.otherInput?.current) return;
      const file = pastedImage(event);
      if (file) begin(file);
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [props.input, props.otherInput, props.context, props.disabled, open]);
  const label = props.context.scope.startsWith('solve:')
    ? locale === 'zh'
      ? '检查证明'
      : 'Check proof'
    : locale === 'zh'
      ? '手写推导'
      : 'Handwriting';
  return (
    <>
      <button
        type="button"
        class="chat-toolbar-control notebook-trigger"
        ref={trigger}
        disabled={props.disabled}
        title={label}
        aria-label={label}
        onClick={() => begin()}
      >
        <Icon name="file-pen" />
        <span>{label}</span>
      </button>
      {open &&
        createPortal(
          <NotebookDialog
            {...props}
            context={open.context}
            file={open.file}
            resume={open.resume}
            settings={props.settings ?? settings}
            onSettings={props.onSettings ?? setSettings}
            close={leave}
            onDirty={value => {
              dirty.current = value;
            }}
            onRecord={setAddress}
          />,
          host,
        )}
    </>
  );
}

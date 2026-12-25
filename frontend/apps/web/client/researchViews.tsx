import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale, mountLocaleSwitch, t } from '../i18n';
import { PeoplePage } from './researchPeople';
import { DirectMessages, MessagesLink } from './DirectMessages';
import { PublicTheorem, TheoremsPage, usePublicTheorem } from './researchTheorems';
import { LibraryPage } from './researchLibrary';
import { WorkspacePage } from './researchWorkspace';
import { ProblemPage } from './researchProblem';
import { ResearchInvitePage } from './researchInvite';
import {
  bindResearchSession,
  clearResearchSession,
  errorText,
  ErrorBox,
  readResearchSession,
  readResearchWebSession,
  ResearchSessionChangedError,
  tx,
  type ResearchContext,
} from './researchShared';
import { webDraftOwner } from './ownedDrafts';
import { loginHref, researchContextHref, researchNavigation } from '../shared';
import { huggingMathOrigin } from '../huggingMathProblem';
import { ResearchRunNotifications } from './researchRunNotifications';
import { Icon } from './ui/Icon';

const page = document.body.dataset.researchPage ?? 'people';
const messages = page === 'people' && new URLSearchParams(location.search).get('messages') === '1';
const communityPage = ['theorems', 'people', 'library'].includes(page);
const discovery = `${huggingMathOrigin}/?lang=${locale}`;
const brand = communityPage ? 'HuggingMath' : 'TheoremOS';
const pageNames = {
  workspace: ['我的研究', 'My research'],
  theorems: ['定理', 'Theorems'],
  people: ['社区成员', 'Members'],
  library: ['研究资源', 'Resources'],
} as const;
const label = pageNames[page as keyof typeof pageNames] ?? pageNames.people;
const currentLabel = messages
  ? tx('私信', 'Messages')
  : page === 'problem'
    ? t('题目工作区')
    : page === 'invite'
      ? tx('研究邀请', 'Research invitation')
      : tx(label[0], label[1]);
const title = `${currentLabel} · ${brand}`;
function Header({ owner }: { owner?: string }) {
  const language = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDetailsElement>(null),
    [open, setOpen] = useState(false);
  const navigation = researchNavigation(location.search);
  const close = (focus = false) => {
    setOpen(false);
    if (menu.current) menu.current.open = false;
    if (focus) menu.current?.querySelector('summary')?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (language.current) mountLocaleSwitch(language.current);
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <header class="topbar simple-topbar">
      <a class="brand" href={communityPage ? discovery : navigation.workbench} aria-label={brand} rel="noreferrer">
        <img src="assets/mark.svg" alt="" width="26" height="26" />
        <span>
          {communityPage ? 'Hugging' : 'Theorem'}
          <span class="brand-os">{communityPage ? 'Math' : 'OS'}</span>
        </span>
      </a>
      <nav class="topbar-primary research-nav" aria-label={tx('当前位置', 'Current location')}>
        <a class="topbar-control" href={navigation.workbench}>
          <Icon name="arrow-left" />
          <span>{tx('工作台', 'Workbench')}</span>
        </a>
        {messages ? (
          <a class="topbar-control" href={navigation.people}>
            {tx('社区成员', 'Members')}
          </a>
        ) : (
          <span class="navigation-current" data-navigation-current aria-current="page">
            {currentLabel}
          </span>
        )}
        {owner && <MessagesLink key={owner} active={messages} />}
      </nav>
      <details
        class="navigation-menu"
        data-navigation-menu
        ref={menu}
        open={open}
        onToggle={event => setOpen((event.currentTarget as HTMLDetailsElement).open)}
        onFocusOut={event => {
          if (!menu.current?.contains(event.relatedTarget as Node)) close();
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close(true);
          }
        }}
      >
        <summary data-navigation-toggle aria-controls="research-navigation-panel">
          <Icon name="ellipsis" />
          <span>{tx('菜单', 'Menu')}</span>
        </summary>
        <div id="research-navigation-panel" class="navigation-panel" data-navigation-panel>
          <nav class="navigation-links" aria-label={tx('研究空间', 'Research space')} onClick={() => close()}>
            {Object.entries(pageNames)
              .filter(([id]) => page !== id && (communityPage || id === 'workspace'))
              .map(([id, label]) => (
                <a key={id} href={navigation[id as keyof typeof pageNames]}>
                  {tx(label[0], label[1])}
                </a>
              ))}
            {!communityPage && (
              <a href={discovery} target="_blank" rel="noopener noreferrer" data-huggingmath>
                HuggingMath <Icon name="arrow-up-right" />
              </a>
            )}
            <a href={researchContextHref('workspace.html?tab=help', location.search)}>{tx('帮助', 'Help')}</a>
          </nav>
          <div class="navigation-actions">
            <button ref={language} type="button" class="navigation-item locale-switch" onClick={() => close()} />
          </div>
        </div>
      </details>
    </header>
  );
}
export function ResearchApp() {
  const [context, setContext] = useState<ResearchContext>(),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(true),
    [verifyingOwner, setVerifyingOwner] = useState(false),
    current = useRef<ResearchContext>();
  const confirmation = useRef<AbortController>();
  const loginParameters = new URLSearchParams(location.search);
  loginParameters.set('lang', locale);
  const loginAddress = loginHref(`${location.pathname}?${loginParameters}${location.hash}`);
  const publicId =
    page === 'theorems' && !loginParameters.has('accountDraft') && !loginParameters.has('create')
      ? (loginParameters.get('id') ?? '')
      : '';
  const preview = usePublicTheorem(publicId, attempt);
  current.current = context;
  const changed = useCallback(() => {
    confirmation.current?.abort();
    clearResearchSession();
    current.current = undefined;
    setContext(undefined);
    setVerifyingOwner(false);
    setError('');
    setAttempt(value => value + 1);
  }, []);
  // Install the next owner's API binding only after the previous owner's components have unmounted.
  useLayoutEffect(() => {
    if (context) bindResearchSession(context.web, changed);
    else clearResearchSession();
  }, [context, changed]);
  useEffect(() => () => clearResearchSession(), []);
  useEffect(() => {
    document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN';
    document.title = title;
    const skip = document.querySelector('.skip-link');
    if (skip) skip.textContent = tx('跳到主要内容', 'Skip to main content');
    let live = true,
      pending: Promise<void> | undefined;
    const controller = new AbortController();
    confirmation.current = controller;
    const read = () => {
      if (pending) return pending;
      setChecking(true);
      pending = (async () => {
        try {
          // A delayed bootstrap may describe an anonymous session while the browser has already signed in.
          // Verify the complete pair before replacing an owner's components, with one fresh read on mismatch.
          const signal =
            publicId && !current.current
              ? AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
              : controller.signal;
          for (let check = 0; check < 2; check++) {
            const web = await readResearchWebSession(signal);
            if (!live || controller.signal.aborted) return;
            const previous = current.current;
            if (previous && webDraftOwner(previous.web) === webDraftOwner(web)) {
              bindResearchSession(web, changed);
              setContext({ ...previous, web });
            } else {
              if (previous) setVerifyingOwner(true);
              let session: ResearchContext['session'];
              try {
                session = await readResearchSession(web, signal);
              } catch (cause) {
                if (check === 0 && cause instanceof ResearchSessionChangedError) continue;
                throw cause;
              }
              if (!live || controller.signal.aborted) return;
              clearResearchSession();
              current.current = undefined;
              setContext({ web, session });
            }
            setVerifyingOwner(false);
            setError('');
            return;
          }
        } catch (cause) {
          if (live && !controller.signal.aborted) {
            if (cause instanceof DOMException && cause.name === 'AbortError') setAttempt(value => value + 1);
            else if (cause instanceof DOMException && cause.name === 'TimeoutError')
              setError(tx('连接协作空间超时，请重试。', 'The workspace took too long to connect. Please retry.'));
            else setError(errorText(cause));
          }
        } finally {
          if (live) {
            pending = undefined;
            setChecking(false);
          }
        }
      })();
      return pending;
    };
    const resume = () => {
      if (!document.hidden) void read();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) resume();
    };
    const accountLeft = (event: StorageEvent) => {
      if (event.key !== 'theorem-os.web-account-left.v1' || !event.newValue) return;
      try {
        const owner: unknown = JSON.parse(event.newValue).owner;
        if (typeof owner === 'string' && (!current.current || owner === webDraftOwner(current.current.web))) changed();
      } catch {
        /* Ignore invalid notifications. */
      }
    };
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', restore);
    window.addEventListener('storage', accountLeft);
    const timer = setInterval(resume, 60_000);
    void read();
    return () => {
      live = false;
      controller.abort();
      clearInterval(timer);
      if (confirmation.current === controller) confirmation.current = undefined;
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('storage', accountLeft);
    };
  }, [attempt, changed, publicId]);
  const draftNeedsLogin =
    page === 'theorems' && loginParameters.has('accountDraft') && Boolean(context && !context.session.authenticated);
  const unavailable = Boolean(error) || !context || verifyingOwner || draftNeedsLogin;
  return (
    <>
      <Header owner={!unavailable && context?.session.authenticated ? webDraftOwner(context.web) : undefined} />
      <main
        id="main"
        class={context || preview ? 'research-shell' : 'research-loading'}
        tabIndex={-1}
        aria-busy={checking}
      >
        {context && !draftNeedsLogin && (
          <div
            class={unavailable ? 'research-session-pending' : undefined}
            aria-hidden={unavailable}
            inert={unavailable}
            key={webDraftOwner(context.web)}
          >
            {!unavailable && <ResearchRunNotifications context={context} title={title} />}
            {page === 'invite' ? (
              <ResearchInvitePage context={context} />
            ) : page === 'problem' ? (
              <ProblemPage context={context} />
            ) : page === 'workspace' ? (
              <WorkspacePage context={context} />
            ) : page === 'theorems' ? (
              <TheoremsPage context={context} preview={preview} />
            ) : page === 'library' ? (
              <LibraryPage context={context} />
            ) : messages ? (
              <DirectMessages context={context} />
            ) : (
              <PeoplePage context={context} />
            )}
          </div>
        )}
        {!context && preview && <PublicTheorem project={preview} />}
        {unavailable && (
          <div class={!context && preview ? 'research-status' : 'research-session-notice'}>
            {error ? (
              <>
                <ErrorBox message={error} />
                <div class="research-actions">
                  <button class="button" type="button" onClick={() => setAttempt(value => value + 1)}>
                    {tx('重新连接', 'Reconnect')}
                  </button>
                  <a class="button" href={loginAddress}>
                    {tx('登录', 'Sign in')}
                  </a>
                </div>
              </>
            ) : draftNeedsLogin ? (
              <>
                <p>{tx('登录后恢复这份账号草稿。', 'Sign in to restore this account draft.')}</p>
                <a class="button" href={loginAddress} data-account-draft-login>
                  {tx('登录', 'Sign in')}
                </a>
              </>
            ) : (
              <p role="status">
                {preview
                  ? tx('正在连接协作空间…', 'Connecting to the workspace…')
                  : tx('正在读取研究空间…', 'Loading the research space…')}
              </p>
            )}
          </div>
        )}
      </main>
    </>
  );
}

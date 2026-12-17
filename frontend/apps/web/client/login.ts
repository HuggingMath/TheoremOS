import { createIcons, LogIn, MailCheck, RefreshCw } from 'lucide';
import { accountLogin, loginReturn, type WebSession } from '../shared';
import { locale, localizeMessage, mountLocaleSwitch, t } from '../i18n';
import { readHuggingMathProblem } from '../huggingMathProblem';
import { communityGuideLink, exactLeanUrl, statementPreviewUrl } from './huggingMathRevision';
import { localizeSiteLinks } from './feedback';
import { forgetKey } from './keyMemory';
import { OwnedDrafts } from './ownedDrafts';
import { shareLoginDestination } from './shareContinuation';

createIcons({ icons: { LogIn, MailCheck, RefreshCw }, attrs: { 'aria-hidden': 'true' } });
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
mountLocaleSwitch($<HTMLButtonElement>('#locale-switch'), rememberLogin);
localizeSiteLinks();
if (locale === 'en') {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-en-href]')) {
    link.href = link.dataset.enHref!;
    if (link.dataset.enText) link.textContent = link.dataset.enText;
  }
}
const emailStep = $<HTMLFormElement>('#email-step'),
  codeStep = $<HTMLFormElement>('#code-step'),
  passwordStep = $<HTMLFormElement>('#password-step');
const email = $<HTMLInputElement>('#login-email'),
  captcha = $<HTMLInputElement>('#login-captcha'),
  code = $<HTMLInputElement>('#login-code');
const sendCode = $<HTMLButtonElement>('#send-code'),
  retrySession = $<HTMLButtonElement>('#retry-session'),
  refreshCaptcha = $<HTMLButtonElement>('#refresh-captcha'),
  usePassword = $<HTMLButtonElement>('#use-password'),
  verify = $<HTMLButtonElement>('#verify-code'),
  resend = $<HTMLButtonElement>('#resend-code');
const passwordLogin = $<HTMLInputElement>('#password-email'),
  password = $<HTMLInputElement>('#login-password');
const passwordSubmit = $<HTMLButtonElement>('#password-submit');
const termsOption = $('#terms-option'),
  acceptTerms = $<HTMLInputElement>('#accept-terms');
const termsStep = $<HTMLFormElement>('#terms-step');
let termsVersion: string | undefined, termsAccount: string | undefined, termsOwner: string | undefined;
let csrf = '',
  captchaId = '',
  sentTo = '',
  resendTimer: ReturnType<typeof setInterval> | undefined;
type LoginStep = 'email' | 'password' | 'code';
type CodeChallenge = { email: string; expiresAt: number; resendAt: number };
const progressKey = 'theorem-os.login-progress.v1';
let step: LoginStep = 'email',
  stepRevision = 0,
  progressOwner = '',
  challenge: CodeChallenge | undefined;
// Keep a research page's filters and intended action, or an existing workbench run/chat, through every login method.
const destination = shareLoginDestination(location.search) ?? loginReturn(location.search);
$<HTMLAnchorElement>('[data-guide]').href = communityGuideLink('guide.html', location.search, locale);
const community = readHuggingMathProblem(new URLSearchParams(location.search));
if (community) {
  const link = $<HTMLAnchorElement>('[data-community-return]');
  const { leanVersion } = community;
  if (leanVersion === undefined) {
    link.href = statementPreviewUrl(community);
    link.textContent = locale === 'en' ? `Back to Statement v${community.version}` : `返回题面 v${community.version}`;
  } else {
    link.href = exactLeanUrl({ ...community, leanVersion });
    link.textContent = locale === 'en' ? `Back to Lean revision v${leanVersion}` : `返回 Lean 修订 v${leanVersion}`;
  }
}

/** `message` is what the visitor sees; `reason` keeps the server's own text for the session check. */
class LoginError extends Error {
  constructor(
    readonly reason: string,
    readonly status: number,
  ) {
    super(localizeMessage(reason));
  }
}
async function call<T>(url: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const signal = url === '/api/session' || url === '/api/auth/captcha' ? AbortSignal.timeout(15_000) : undefined;
  const response = await fetch(url, {
    signal,
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch((error: unknown) => {
    if (signal?.aborted || error instanceof TypeError) throw new Error(t('暂时无法连接服务，请稍后重试。'));
    throw error;
  });
  const payload = (await response.json().catch(() => undefined)) as { error?: string } | undefined;
  if (signal?.aborted) throw new Error(t('暂时无法连接服务，请稍后重试。'));
  if (!response.ok) throw new LoginError(payload?.error ?? t('请求失败 ({0})', response.status), response.status);
  return payload as T;
}
function showError(text = '') {
  // Changing sign-in methods cannot resolve a failed session check.
  if (!retrySession.hidden) return;
  $('#login-error').textContent = text;
  $('#login-error').hidden = !text;
}
function clearLogin() {
  challenge = undefined;
  sentTo = '';
  clearInterval(resendTimer);
  try {
    sessionStorage.removeItem(progressKey);
  } catch {
    /* Login also works without browser storage. */
  }
}
/** Keep only the address and non-secret verification state across a language reload. */
function rememberLogin() {
  if (!progressOwner) return;
  try {
    sessionStorage.setItem(
      progressKey,
      JSON.stringify({
        owner: progressOwner,
        step,
        termsVersion,
        email: step === 'password' ? passwordLogin.value : email.value,
        challenge,
      }),
    );
  } catch {
    /* The current form remains usable when storage is unavailable. */
  }
}
function setStep(next: LoginStep) {
  step = next;
  stepRevision++;
  emailStep.hidden = next !== 'email';
  passwordStep.hidden = next !== 'password';
  codeStep.hidden = next !== 'code';
  rememberLogin();
}
function drawResend() {
  const left = Math.max(0, Math.ceil(((challenge?.resendAt ?? 0) - Date.now()) / 1000));
  resend.disabled = left > 0;
  resend.textContent = left ? t('{0} 秒后可重新发送', left) : t('重新发送');
  if (!left) clearInterval(resendTimer);
}
function showCodeStep() {
  if (!challenge || challenge.expiresAt <= Date.now()) return false;
  sentTo = challenge.email;
  $('#code-sent').textContent = t(
    '验证码已发送至 {0}，{1} 分钟内有效。',
    sentTo,
    Math.max(1, Math.ceil((challenge.expiresAt - Date.now()) / 60_000)),
  );
  setStep('code');
  code.value = '';
  code.focus();
  clearInterval(resendTimer);
  drawResend();
  if (resend.disabled) resendTimer = setInterval(drawResend, 1000);
  return true;
}
function restoreLogin() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(progressKey) ?? 'null') as {
      owner?: unknown;
      step?: unknown;
      email?: unknown;
      termsVersion?: unknown;
      challenge?: CodeChallenge;
    } | null;
    if (!saved || saved.owner !== progressOwner || saved.termsVersion !== termsVersion) {
      clearLogin();
      setStep('email');
      return;
    }
    if (typeof saved.email === 'string') {
      passwordLogin.value = saved.email.slice(0, 254);
      if (saved.email.includes('@')) email.value = passwordLogin.value;
    }
    const pending = saved.challenge;
    if (
      pending &&
      typeof pending.email === 'string' &&
      Number.isFinite(pending.expiresAt) &&
      Number.isFinite(pending.resendAt) &&
      pending.expiresAt > Date.now()
    )
      challenge = pending;
    else {
      challenge = undefined;
      sentTo = '';
    }
    if (saved.step === 'code' && showCodeStep()) return;
    setStep(saved.step === 'password' ? 'password' : 'email');
  } catch {
    clearLogin();
    setStep('email');
  }
}
const captchaImage = $<HTMLImageElement>('#captcha-image');
const blankCaptcha = captchaImage.src;
const captchaNote = $('#captcha-note');
const captchaHint = captchaNote.textContent;
async function loadCaptcha() {
  // The initial session will request the first image once it has a CSRF token.
  if (!csrf || refreshCaptcha.disabled) return;
  refreshCaptcha.disabled = true;
  captchaImage.src = blankCaptcha;
  captchaNote.textContent = locale === 'en' ? 'Loading image…' : '正在加载图形验证码…';
  captchaId = '';
  captcha.value = '';
  sendCode.disabled = true;
  try {
    const next = await call<{ id: string; image: string }>('/api/auth/captcha', {});
    if (!next?.id || !next.image) throw new Error(t('暂时无法连接服务，请稍后重试。'));
    captchaId = next.id;
    captchaImage.src = next.image;
    captchaNote.textContent = captchaHint;
    sendCode.disabled = false;
  } catch (error) {
    captchaNote.textContent = locale === 'en' ? 'Refresh the image to try again.' : '请刷新图形验证码后重试。';
    if (!emailStep.hidden) throw error;
  } finally {
    refreshCaptcha.disabled = false;
  }
}
async function start() {
  const revision = stepRevision;
  // Keep edits made before the module loaded or while waiting to retry the first session.
  const earlyInput = !csrf && (revision > 0 || email.value !== email.defaultValue);
  let session: WebSession;
  try {
    session = await call<WebSession>('/api/session');
    if (!session?.auth || (session.auth === 'email' && !session.csrfToken))
      throw new Error(t('暂时无法连接服务，请稍后重试。'));
  } catch (error) {
    showError(error instanceof Error ? error.message : t('登录失败，请稍后重试。'));
    retrySession.hidden = false;
    return;
  }
  if (!retrySession.hidden) {
    retrySession.hidden = true;
    showError();
  }
  if (session.auth !== 'email' || (session.account && !session.termsRequired)) {
    clearLogin();
    location.replace(destination);
    return;
  }
  $('#login-access').hidden = session.signup === 'open' || Boolean(session.termsRequired);
  csrf = session.csrfToken;
  progressOwner = session.draftOwner ?? '';
  if (termsVersion !== session.termsVersion) acceptTerms.checked = false;
  termsVersion = session.termsVersion;
  termsAccount = session.account && accountLogin(session.account);
  termsOwner = session.draftOwner ?? (session.account ? `account:${accountLogin(session.account)}` : undefined);
  termsOption.hidden = !termsVersion;
  const wasTerms = !termsStep.hidden;
  termsStep.hidden = !session.termsRequired;
  if (session.termsRequired) {
    clearLogin();
    emailStep.hidden = true;
    codeStep.hidden = true;
    passwordStep.hidden = true;
    $('#login-heading').textContent = t('请确认更新后的条款');
    $('#login-lead').textContent = t('使用条款已更新。请阅读当前版本并确认，已有记录和运行会保留。');
    acceptTerms.focus();
    return;
  }
  if (wasTerms) {
    emailStep.hidden = false;
    codeStep.hidden = true;
    passwordStep.hidden = true;
  }
  $('#login-heading').textContent = t('登录研究工作台');
  // Signed out, the workbench is not loaded at all, so the tab's remembered API Key is cleared here.
  forgetKey(() => sessionStorage);
  // An open signup admits any inbox, so the page says so and asks for consent; the allowlist keeps its beta wording.
  const openSignup = session.signup === 'open';
  $('#login-lead').textContent = openSignup
    ? t('用邮箱登录，新用户会自动创建账号。')
    : t('可使用已分配的用户名和密码，或已获准邮箱的验证码登录。');
  // The password form waits for the session cookie and CSRF token; sent earlier, it reads as an expired page.
  passwordSubmit.disabled = false;
  if (!earlyInput && stepRevision === revision) restoreLogin();
  else rememberLogin();
  refreshCaptcha.disabled = false;
  await loadCaptcha();
}
/** An expired login-page session is replaced; the visitor only has to repeat the current step. */
async function guarded(action: () => Promise<void>) {
  showError();
  try {
    await action();
  } catch (error) {
    if (error instanceof LoginError && error.status === 428) {
      if (!codeStep.hidden) {
        emailStep.hidden = false;
        codeStep.hidden = true;
      }
      await start().catch(() => undefined);
      showError(error.message);
    } else if (error instanceof LoginError && [401, 403].includes(error.status) && /会话/u.test(error.reason)) {
      await start().catch(() => undefined);
      showError(t('登录页面已过期，已经刷新，请重新输入。'));
    } else showError(error instanceof Error ? error.message : t('登录失败，请稍后重试。'));
  }
}
function showEmailStep(focus: HTMLInputElement) {
  setStep('email');
  clearInterval(resendTimer);
  focus.focus();
  void guarded(loadCaptcha);
}
let emailWhenLeavingPassword: string | undefined;
function showPasswordStep() {
  if (email.value !== emailWhenLeavingPassword) {
    const nextLogin = email.value || sentTo;
    if (nextLogin !== passwordLogin.value && (nextLogin || emailWhenLeavingPassword !== undefined)) {
      password.value = '';
      passwordLogin.value = nextLogin;
    }
  }
  setStep('password');
  showError();
  passwordLogin.focus();
}

email.addEventListener('input', () => {
  // Editing the visible form before the first session reply takes precedence over saved progress.
  if (!csrf) stepRevision++;
  rememberLogin();
});
passwordLogin.addEventListener('input', rememberLogin);
emailStep.addEventListener('submit', event => {
  event.preventDefault();
  if (sendCode.disabled) return;
  if (!email.checkValidity() || !email.value.trim()) {
    showError(t('请输入有效的邮箱地址。'));
    email.focus();
    return;
  }
  if (!/^\d{5}$/u.test(captcha.value.trim())) {
    showError(t('请输入图中的 5 位数字。'));
    captcha.focus();
    return;
  }
  if (termsVersion && !acceptTerms.checked) {
    showError(t('请先阅读并同意使用条款与隐私说明。'));
    acceptTerms.focus();
    return;
  }
  sendCode.disabled = true;
  const revision = stepRevision,
    requestedEmail = email.value.trim().toLowerCase();
  void guarded(async () => {
    try {
      const sent = await call<{ email: string; resendAfterSeconds: number; expiresInSeconds: number }>(
        '/api/auth/code',
        { email: requestedEmail, captchaId, captcha: captcha.value.trim() },
      );
      sentTo = sent.email;
      challenge = {
        email: sent.email,
        expiresAt: Date.now() + sent.expiresInSeconds * 1000,
        resendAt: Date.now() + sent.resendAfterSeconds * 1000,
      };
      if (step === 'email' && stepRevision === revision && email.value.trim().toLowerCase() === requestedEmail)
        showCodeStep();
      else rememberLogin();
    } catch (error) {
      // Every code request spends its captcha, so a failed attempt always needs a new image.
      await loadCaptcha().catch(() => undefined);
      throw error;
    } finally {
      sendCode.disabled = !captchaId;
    }
  });
});
codeStep.addEventListener('submit', event => {
  event.preventDefault();
  if (verify.disabled) return;
  if (!/^\d{6}$/u.test(code.value.trim())) {
    showError(t('请输入邮件中的 6 位验证码。'));
    code.focus();
    return;
  }
  verify.disabled = true;
  void guarded(async () => {
    try {
      await call('/api/auth/verify', {
        email: sentTo,
        code: code.value.trim(),
        ...(termsVersion ? { terms: acceptTerms.checked, termsVersion } : {}),
      });
      clearLogin();
      location.replace(destination);
    } finally {
      verify.disabled = false;
    }
  });
});
passwordStep.addEventListener('submit', event => {
  event.preventDefault();
  if (passwordSubmit.disabled) return;
  if (!passwordLogin.checkValidity() || !passwordLogin.value.trim()) {
    showError(t('请输入用户名或邮箱。'));
    passwordLogin.focus();
    return;
  }
  if (!password.value) {
    showError(t('请输入密码。'));
    password.focus();
    return;
  }
  if (termsVersion && !acceptTerms.checked) {
    showError(t('请先阅读并同意使用条款与隐私说明。'));
    acceptTerms.focus();
    return;
  }
  passwordSubmit.disabled = true;
  void guarded(async () => {
    try {
      await call('/api/auth/password/login', {
        login: passwordLogin.value.trim(),
        password: password.value,
        ...(termsVersion ? { terms: acceptTerms.checked, termsVersion } : {}),
      });
      password.value = '';
      clearLogin();
      location.replace(destination);
    } finally {
      passwordSubmit.disabled = false;
    }
  });
});
termsStep.addEventListener('submit', event => {
  event.preventDefault();
  if (!acceptTerms.checked) {
    showError(t('请先阅读并同意使用条款与隐私说明。'));
    acceptTerms.focus();
    return;
  }
  const button = $<HTMLButtonElement>('#confirm-terms');
  if (button.disabled) return;
  button.disabled = true;
  void guarded(async () => {
    try {
      await call('/api/auth/terms', { terms: true, termsVersion });
      location.replace(destination);
    } finally {
      button.disabled = false;
    }
  });
});
function forgetAccountDrafts() {
  clearLogin();
  try {
    localStorage.setItem(
      'theorem-os.web-account-left.v1',
      JSON.stringify({ owner: termsOwner, nonce: crypto.randomUUID() }),
    );
  } catch {
    /* Other tabs also check their session on the next request. */
  }
  new OwnedDrafts(() => sessionStorage).clear();
  forgetKey(() => sessionStorage);
  try {
    for (const key of Object.keys(sessionStorage))
      if (
        key.startsWith('theorem-os.natural-research-draft.v1:') ||
        key.startsWith('theorem-os.chat-draft.') ||
        key === 'theorem-os.research-entry.v1'
      )
        sessionStorage.removeItem(key);
  } catch {
    /* Browser storage is optional. */
  }
}
$('#terms-logout').addEventListener(
  'click',
  () =>
    void guarded(async () => {
      await call('/api/auth/logout', {});
      forgetAccountDrafts();
      acceptTerms.checked = false;
      await start();
    }),
);
$('#terms-delete-account').addEventListener(
  'click',
  () =>
    void guarded(async () => {
      const confirmation = $<HTMLInputElement>('#terms-delete-email');
      if (!termsAccount || confirmation.value.trim().toLowerCase() !== termsAccount) {
        showError(t('请输入当前账号的用户名或邮箱以确认删除。'));
        confirmation.focus();
        return;
      }
      const button = $<HTMLButtonElement>('#terms-delete-account');
      if (button.disabled) return;
      button.disabled = true;
      try {
        await call('/api/auth/account', { login: termsAccount }, 'DELETE');
        forgetAccountDrafts();
        confirmation.value = '';
        acceptTerms.checked = false;
        await start();
      } finally {
        button.disabled = false;
      }
    }),
);
code.addEventListener('input', () => {
  code.value = code.value.replace(/\D/gu, '').slice(0, 6);
});
captcha.addEventListener('input', () => {
  captcha.value = captcha.value.replace(/\D/gu, '').slice(0, 5);
});
retrySession.addEventListener('click', () => {
  retrySession.hidden = true;
  if (step === 'password') passwordLogin.focus();
  else if (step === 'email') email.focus();
  void guarded(start);
});
refreshCaptcha.addEventListener('click', () => {
  captcha.focus();
  void guarded(loadCaptcha);
});
$('#change-email').addEventListener('click', () => showEmailStep(email));
resend.addEventListener('click', () => showEmailStep(captcha));
usePassword.addEventListener('click', showPasswordStep);
usePassword.disabled = false;
$('#use-code').addEventListener('click', () => {
  if (passwordLogin.value.includes('@')) email.value = passwordLogin.value;
  emailWhenLeavingPassword = email.value;
  showError();
  if (challenge?.email === email.value.trim().toLowerCase() && showCodeStep()) return;
  showEmailStep(email);
});
void guarded(start);

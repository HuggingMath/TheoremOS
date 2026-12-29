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
const tx = (zh: string, en: string) => (locale === 'en' ? en : zh);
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
const revealPassword = $<HTMLButtonElement>('#reveal-password');
function showPassword(visible: boolean) {
  password.type = visible ? 'text' : 'password';
  revealPassword.textContent = visible ? tx('隐藏密码', 'Hide password') : tx('显示密码', 'Show password');
}
showPassword(false);
revealPassword.addEventListener('click', () => showPassword(password.type === 'password'));
const termsOption = $('#terms-option'),
  acceptTerms = $<HTMLInputElement>('#accept-terms');
const termsStep = $<HTMLFormElement>('#terms-step');
let termsVersion: string | undefined, termsAccount: string | undefined, termsOwner: string | undefined;
let csrf = '',
  captchaId = '',
  sendingCode = false,
  sentTo = '',
  resendTimer: ReturnType<typeof setInterval> | undefined;
type LoginStep = 'email' | 'password' | 'code';
type CodeChallenge = { email: string; expiresAt: number; resendAt: number };
const progressKey = 'theorem-os.login-progress.v1';
let openSignup = false,
  step: LoginStep = 'email',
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
function showError(text = '', input?: HTMLInputElement) {
  // Changing sign-in methods cannot resolve a failed session check.
  if (!retrySession.hidden) return;
  $('#login-error').textContent = text;
  $('#login-error').hidden = !text;
  const previous = document.querySelector<HTMLInputElement>('[aria-errormessage="login-error"]');
  previous?.removeAttribute('aria-invalid');
  previous?.removeAttribute('aria-errormessage');
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-errormessage', 'login-error');
    input.focus();
  }
}
function consentReady() {
  if (!termsVersion || acceptTerms.checked) return true;
  showError(t('请先阅读并同意使用条款与隐私说明。'), acceptTerms);
  return false;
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
// Before the initial session arrives there is no owner to bind an address or challenge to.
const pendingModeKey = 'theorem-os.login-locale-password.v1';
mountLocaleSwitch($<HTMLButtonElement>('#locale-switch'), () => {
  if (progressOwner) return rememberLogin();
  if (step === 'password' && !passwordStep.hidden) {
    try {
      sessionStorage.setItem(pendingModeKey, '1');
    } catch {
      /* Switching languages still works without storage. */
    }
  }
});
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
function renderStep() {
  const heading = $('#login-heading'),
    lead = $('#login-lead');
  if (step === 'code') {
    heading.textContent = tx('查收邮箱验证码', 'Check your email');
    lead.textContent = tx(
      '输入邮件中的 6 位数字。没收到邮件？请检查垃圾邮件。',
      'Enter the six digits from the email. Check spam if it hasn’t arrived.',
    );
    verify.before(termsOption);
  } else if (step === 'password') {
    heading.textContent = tx('密码登录', 'Sign in with a password');
    lead.textContent = tx('输入邮箱或管理员分配的用户名。', 'Enter your email or assigned username.');
    passwordSubmit.before(termsOption);
  } else {
    heading.textContent = openSignup ? tx('登录或注册', 'Sign in or create an account') : t('登录研究工作台');
    if (openSignup)
      lead.textContent = tx(
        '用邮箱验证码登录。首次验证后自动注册，无需设置密码。',
        'Your first email verification creates an account. No password needed.',
      );
    else lead.textContent = csrf ? t('可使用已分配的用户名和密码，或已获准邮箱的验证码登录。') : '';
    sendCode.before(termsOption);
  }
  $('#login-access').hidden = !csrf || openSignup || step !== 'email';
}
function setStep(next: LoginStep) {
  step = next;
  stepRevision++;
  emailStep.hidden = next !== 'email';
  passwordStep.hidden = next !== 'password';
  codeStep.hidden = next !== 'code';
  if (next !== 'password') showPassword(false);
  renderStep();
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
  captchaNote.textContent = tx('正在加载图形验证码…', 'Loading image…');
  captchaId = '';
  captcha.value = '';
  sendCode.disabled = true;
  try {
    const next = await call<{ id: string; image: string }>('/api/auth/captcha', {});
    if (!next?.id || !next.image) throw new Error(t('暂时无法连接服务，请稍后重试。'));
    captchaId = next.id;
    captchaImage.src = next.image;
    captchaNote.textContent = captchaHint;
    sendCode.disabled = sendingCode;
  } catch (error) {
    captchaNote.textContent = tx('请刷新图形验证码后重试。', 'Refresh the image to try again.');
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
  openSignup = session.signup === 'open';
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
    $('#login-access').hidden = true;
    termsStep.before(termsOption);
    emailStep.hidden = true;
    codeStep.hidden = true;
    passwordStep.hidden = true;
    $('#login-heading').textContent = t('请确认更新后的条款');
    $('#login-lead').textContent = t('使用条款已更新。请阅读当前版本并确认，已有记录和运行会保留。');
    acceptTerms.focus();
    return;
  }
  // Signed out, the workbench is not loaded at all, so the tab's remembered API Key is cleared here.
  forgetKey(() => sessionStorage);
  // The password form waits for the session cookie and CSRF token; sent earlier, it reads as an expired page.
  passwordSubmit.disabled = false;
  if (wasTerms) setStep('email');
  else if (!earlyInput && stepRevision === revision) restoreLogin();
  else {
    renderStep();
    rememberLogin();
  }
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
      if (!codeStep.hidden) setStep('email');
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
    showError(t('请输入有效的邮箱地址。'), email);
    return;
  }
  if (!/^\d{5}$/u.test(captcha.value.trim())) {
    showError(t('请输入图中的 5 位数字。'), captcha);
    return;
  }
  if (!consentReady()) return;
  sendingCode = true;
  sendCode.disabled = true;
  const label = $('#send-code span');
  const original = label.textContent;
  label.textContent = tx('正在发送…', 'Sending…');
  const revision = stepRevision,
    submittedCaptcha = captchaId,
    requestedEmail = email.value.trim().toLowerCase();
  const sameEmailForm = () =>
    step === 'email' && stepRevision === revision && email.value.trim().toLowerCase() === requestedEmail;
  void guarded(async () => {
    try {
      const sent = await call<{ email: string; resendAfterSeconds: number; expiresInSeconds: number }>(
        '/api/auth/code',
        { email: requestedEmail, captchaId: submittedCaptcha, captcha: captcha.value.trim() },
      );
      sentTo = sent.email;
      challenge = {
        email: sent.email,
        expiresAt: Date.now() + sent.expiresInSeconds * 1000,
        resendAt: Date.now() + sent.resendAfterSeconds * 1000,
      };
      if (sameEmailForm()) showCodeStep();
      else {
        rememberLogin();
        if (step === 'email' && captchaId === submittedCaptcha) await loadCaptcha();
      }
    } catch (error) {
      // An image refreshed during delivery belongs to the next attempt.
      if (step === 'email' && captchaId === submittedCaptcha) await loadCaptcha().catch(() => undefined);
      if (sameEmailForm()) throw error;
    } finally {
      sendingCode = false;
      label.textContent = original;
      sendCode.disabled = !captchaId;
    }
  });
});
codeStep.addEventListener('submit', event => {
  event.preventDefault();
  if (verify.disabled) return;
  if (!/^\d{6}$/u.test(code.value.trim())) {
    showError(t('请输入邮件中的 6 位验证码。'), code);
    return;
  }
  if (!consentReady()) return;
  verify.disabled = true;
  const revision = stepRevision;
  void guarded(async () => {
    try {
      await call('/api/auth/verify', {
        email: sentTo,
        code: code.value.trim(),
        ...(termsVersion ? { terms: acceptTerms.checked, termsVersion } : {}),
      });
      clearLogin();
      location.replace(destination);
    } catch (error) {
      if (stepRevision !== revision) return;
      if (
        error instanceof LoginError &&
        error.status === 400 &&
        [t('验证码已过期，请重新获取。'), t('验证码错误次数过多，请重新获取。')].includes(localizeMessage(error.reason))
      ) {
        clearLogin();
        code.value = '';
        showEmailStep(captcha);
      } else if (error instanceof LoginError && localizeMessage(error.reason) === t('验证码不正确。')) {
        showError(error.message, code);
        code.select();
        return;
      }
      throw error;
    } finally {
      verify.disabled = false;
    }
  });
});
passwordStep.addEventListener('submit', event => {
  event.preventDefault();
  if (passwordSubmit.disabled) return;
  if (!passwordLogin.checkValidity() || !passwordLogin.value.trim()) {
    showError(t('请输入用户名或邮箱。'), passwordLogin);
    return;
  }
  if (!password.value) {
    showError(t('请输入密码。'), password);
    return;
  }
  if (!consentReady()) return;
  passwordSubmit.disabled = true;
  const revision = stepRevision,
    requestedLogin = passwordLogin.value.trim();
  void guarded(async () => {
    try {
      await call('/api/auth/password/login', {
        login: requestedLogin,
        password: password.value,
        ...(termsVersion ? { terms: acceptTerms.checked, termsVersion } : {}),
      });
      password.value = '';
      clearLogin();
      location.replace(destination);
    } catch (error) {
      if (stepRevision === revision && passwordLogin.value.trim() === requestedLogin) throw error;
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
for (const input of [email, captcha, code, password, passwordLogin, acceptTerms]) {
  input.addEventListener('input', () => {
    if (input === code || input === captcha)
      input.value = input.value
        .normalize('NFKC')
        .replace(/\D/gu, '')
        .slice(0, input === code ? 6 : 5);
    if (input.hasAttribute('aria-invalid')) showError();
  });
}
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
try {
  if (sessionStorage.getItem(pendingModeKey) === '1') {
    sessionStorage.removeItem(pendingModeKey);
    setStep('password');
  }
} catch {
  /* Default to email when storage is unavailable. */
}
void guarded(start);

#!/usr/bin/env bun
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Page } from 'playwright';
import { readWebConfig } from '../../apps/web/config';
import { createWebService } from '../../apps/web/server';
import type { WebRunner } from '../../apps/web/runner';
import { localeStorageKey } from '../../apps/web/i18n';
import { deferred, freePort, startBrowser } from './web-scenario';
import { clickWorkbenchAction } from './web-ui-controls';

const root = path.resolve(import.meta.dirname, '../..');
const output = path.join(root, 'out/frontend-round2/login');
await fs.mkdir(output, { recursive: true });
const data = await fs.mkdtemp(path.join(os.tmpdir(), 'theoremos-round2-login-'));
const port = await freePort(),
  origin = `http://127.0.0.1:${port}`;
let workerCalls = 0;
const runner: WebRunner = {
  async readiness() {
    return { ready: true, message: 'Local login fixture' };
  },
  async run() {
    workerCalls++;
    throw new Error('Login must not start a worker.');
  },
};
const mail: { to: string; text: string }[] = [];
const config = readWebConfig({
  THEOREMOS_WEB_PORT: String(port),
  THEOREMOS_WEB_PUBLIC_URL: origin,
  THEOREMOS_WEB_STATIC_ROOT: path.join(root, 'out/web'),
  THEOREMOS_WEB_DATA_ROOT: data,
  THEOREMOS_WEB_AUTH: 'email',
  THEOREMOS_WEB_SMTP_URL: 'log:',
  THEOREMOS_WEB_CLIENT_IP_HEADER: 'x-fixture-client-ip',
  THEOREMOS_WEB_ALLOWLIST: 'alice@example.org,bob@example.org',
});
const service = createWebService(config, runner, {
  sample: null,
  mailer: async message => {
    mail.push(message);
  },
  captchaAnswer: () => '24680',
});
const errors: string[] = [],
  external: string[] = [],
  checks: object[] = [];
let browser: Awaited<ReturnType<typeof startBrowser>> | undefined;
let failure: string | undefined;
const releases: Array<() => void> = [];
const progressKey = 'theorem-os.login-progress.v1';
let clientNumber = 0;

async function loginPage(width = 1440) {
  const context = await browser!.newContext({
    extraHTTPHeaders: { 'x-fixture-client-ip': `192.0.2.${++clientNumber}` },
    viewport: { width, height: 900 },
    locale: 'zh-CN',
    reducedMotion: 'reduce',
  });
  await context.addInitScript(key => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, 'zh');
  }, localeStorageKey);
  await context.route(/^https?:\/\//, async route => {
    if (new URL(route.request().url()).origin !== origin) {
      external.push(route.request().url());
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/login.html`);
  await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
  return { page, context };
}
async function send(page: Page, email: string) {
  await page.locator('#login-email').fill(email);
  await page.locator('#login-captcha').fill('24680');
  if (await page.locator('#terms-option').isVisible()) await page.locator('#accept-terms').check();
  await page.locator('#send-code').click();
}
async function forms(page: Page) {
  return page.locator('form.login-form:visible').evaluateAll(items => items.map(item => item.id));
}
async function secretsAbsent(page: Page, ...secrets: string[]) {
  const progress = await page.evaluate(key => sessionStorage.getItem(key), progressKey);
  assert.ok(progress, 'There should be recoverable login progress.');
  const saved = JSON.parse(progress);
  assert.deepEqual(Object.keys(saved).sort(), ['challenge', 'email', 'owner', 'step']);
  for (const secret of secrets)
    assert.equal(progress.includes(secret), false, 'A credential was stored with login progress.');
  return saved;
}
try {
  browser = await startBrowser(service.server, port);
  {
    const { page, context } = await loginPage(390);
    const pending = deferred(),
      release = deferred();
    releases.push(release.resolve);
    await page.route('**/api/session', async route => {
      pending.resolve();
      await release.promise;
      await route.abort().catch(() => {});
    }, { times: 1 });
    const query = '?communityProblem=res_b664f8339431956ace082369&communityVersion=1&communityLean=1';
    await page.goto(origin + '/login.html' + query, { waitUntil: 'domcontentloaded' });
    await pending.promise;
    await page.locator('#use-password').click();
    await page.locator('#login-password').fill('local-fixture-only');
    await page.locator('#locale-switch').click();
    release.resolve();
    await page.locator('html[lang="en-US"]').waitFor({ state: 'attached' });
    await page.locator('#password-submit:enabled').waitFor();
    assert.deepEqual(await forms(page), ['password-step']);
    assert.equal(await page.locator('#login-password').inputValue(), '');
    assert.equal(new URL(page.url()).search, query);
    assert.equal(
      await page.evaluate(() => Object.values(sessionStorage).some(value => value.includes('local-fixture-only'))),
      false,
    );
    checks.push({ name: 'Switching language before session setup keeps the password form and the Lean destination' });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    const pending = deferred(),
      release = deferred();
    releases.push(release.resolve);
    await page.route('**/api/auth/password/login', async route => {
      pending.resolve();
      await release.promise;
      await route.fulfill({ status: 401, json: { error: 'Previous password form' } });
    });
    await page.locator('#use-password').click();
    await page.locator('#password-email').fill('fixture');
    await page.locator('#login-password').fill('local-fixture-only');
    if (await page.locator('#terms-option').isVisible()) await page.locator('#accept-terms').check();
    await page.locator('#password-submit').click();
    await pending.promise;
    await page.locator('#use-code').click();
    const email = page.locator('#login-email');
    await email.fill('bob@example.org');
    release.resolve();
    await page.locator('#password-submit:enabled').waitFor({ state: 'attached' });
    assert.equal(await page.locator('#login-error').isVisible(), false);
    assert.equal(await email.evaluate(input => document.activeElement === input), true);
    checks.push({ name: 'A late password error stays off the email form' });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    const pending = deferred(),
      release = deferred();
    releases.push(release.resolve);
    await page.route('**/api/auth/code', async route => {
      pending.resolve();
      await release.promise;
      await route.fulfill({ status: 400, json: { error: 'Previous address' } });
    });
    await send(page, 'alice@example.org');
    await pending.promise;
    await page.locator('#login-email').fill('bob@example.org');
    await page.locator('#refresh-captcha').click();
    await page.locator('#refresh-captcha:enabled').waitFor();
    assert.equal(await page.locator('#send-code').isDisabled(), true);
    const imageCode = page.locator('#login-captcha');
    await imageCode.fill('24680');
    release.resolve();
    await page.locator('#send-code:enabled').waitFor();
    assert.equal(await imageCode.inputValue(), '24680');
    assert.equal(await page.locator('#login-error').isVisible(), false);
    checks.push({ name: 'Refreshing during delivery preserves the next image and prevents a second submission' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(320);
    const retry = page.locator('#retry-session');
    const error = page.locator('#login-error');
    const secret = 'only-in-the-current-form';
    let submits = 0;
    page.on('request', request => {
      if (request.url().endsWith('/api/auth/password/login')) submits++;
    });
    await page.route('**/api/session', route => route.abort(), { times: 2 });
    await page.reload();
    await error.waitFor();
    await page.locator('#use-password').click();
    await page.locator('#password-email').fill('bob');
    await page.locator('#login-password').fill(secret);
    assert.equal(await error.isVisible(), true);
    assert.equal(await page.locator('#password-submit').isDisabled(), true);
    await retry.click();
    await retry.waitFor();
    await retry.press('Enter');
    await page.locator('#password-submit:enabled').waitFor();
    assert.deepEqual(await forms(page), ['password-step']);
    assert.equal(await page.locator('#password-email').inputValue(), 'bob');
    assert.equal(await page.locator('#login-password').inputValue(), secret);
    assert.equal(await retry.isVisible(), false);
    assert.equal(await error.isVisible(), false);
    assert.equal(submits, 0);
    const progress = await page.evaluate(key => sessionStorage.getItem(key), progressKey);
    assert.ok(progress);
    assert.equal(progress.includes(secret), false);
    const saved = JSON.parse(progress);
    assert.deepEqual(Object.keys(saved).sort(), ['email', 'owner', 'step']);
    assert.equal(saved.step, 'password');
    assert.equal(saved.email, 'bob');
    checks.push({ name: 'Retrying session failures preserves password mode without sending or storing the password' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(390);
    const release = deferred();
    releases.push(release.resolve);
    await page.route('**/api/auth/captcha', async route => {
      await release.promise;
      await route.abort();
    }, { times: 2 });
    await page.reload();
    await page.locator('#password-submit:enabled').waitFor({ state: 'attached' });
    await page.locator('#use-password').click();
    release.resolve();
    await page.locator('#refresh-captcha:enabled').waitFor({ state: 'attached' });
    assert.equal(await page.locator('#login-error').isVisible(), false);
    await page.locator('#use-code').click();
    await page.locator('#login-error').waitFor();
    assert.equal(await page.locator('#retry-session').isVisible(), false);
    await page.locator('#refresh-captcha').click();
    await page.locator('#send-code:enabled').waitFor();
    assert.equal(await page.locator('#login-error').isVisible(), false);
    checks.push({ name: 'Captcha errors stay on the email form and a new image restores it' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(320);
    const email = page.locator('#login-email');
    const login = page.locator('#password-email');
    const password = page.locator('#login-password');
    await email.fill('alice@example.org');
    await page.locator('#use-password').click();
    assert.equal(await login.inputValue(), 'alice@example.org');
    await login.fill('researcher');
    await password.fill('draft-only');
    await page.locator('#use-code').click();
    await page.locator('#use-password').click();
    assert.equal(await login.inputValue(), 'researcher');
    assert.equal(await password.inputValue(), 'draft-only');
    await page.locator('#use-code').click();
    await email.fill('bob@example.org');
    await page.locator('#use-password').click();
    assert.equal(await login.inputValue(), 'bob@example.org');
    assert.equal(await password.inputValue(), '');
    checks.push({ name: 'Switching methods preserves a username until the email changes' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(390);
    await page.locator('#login-email').fill('alice@example.org');
    await page.locator('#use-password').click();
    const release = deferred();
    releases.push(release.resolve);
    await page.route(/\/login(?:\.[a-f0-9]+)?\.js$/u, async route => {
      await release.promise;
      await route.continue();
    }, { times: 1 });
    await page.reload({ waitUntil: 'commit' });
    const email = page.locator('#login-email');
    await email.fill('bob@example.org');
    const usePassword = page.locator('#use-password');
    const refresh = page.locator('#refresh-captcha');
    const disabled = [await usePassword.isDisabled(), await refresh.isDisabled()];
    release.resolve();
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['email-step'], 'Early input must take priority over saved password mode.');
    assert.equal(await email.inputValue(), 'bob@example.org');
    assert.equal(await email.evaluate(input => document.activeElement === input), true);
    assert.deepEqual(disabled, [true, true], 'Actions must wait for their click handlers.');
    assert.equal(await refresh.isEnabled(), true);
    await usePassword.click();
    assert.deepEqual(await forms(page), ['password-step']);
    assert.equal(await page.locator('#password-email').inputValue(), 'bob@example.org');
    assert.equal(await page.locator('#password-email').evaluate(input => document.activeElement === input), true);
    checks.push({ name: 'A slow login module preserves early input and the first enabled password switch' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(390);
    const release = deferred();
    releases.push(release.resolve);
    let captchaRequests = 0;
    page.on('request', request => {
      if (request.url().endsWith('/api/auth/captcha')) captchaRequests++;
    });
    await page.route('**/api/session', async route => {
      await release.promise;
      await route.continue();
    }, { times: 1 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#use-password').click();
    await page.locator('#use-code').click();
    await page.locator('#login-email').fill('bob@example.org');
    assert.equal(captchaRequests, 0);
    release.resolve();
    await page.locator('#send-code:enabled').waitFor();
    assert.equal(captchaRequests, 1);
    assert.equal(await page.locator('#login-error').isVisible(), false);
    assert.equal(await page.locator('#login-email').inputValue(), 'bob@example.org');
    checks.push({ name: 'Switching back to email during startup waits for the session and loads one captcha' });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    for (const action of ['refresh', 'switch']) {
      const release = deferred();
      releases.push(release.resolve);
      await page.route('**/api/auth/captcha', async route => {
        await release.promise;
        await route.continue();
      }, { times: 1 });
      if (action === 'refresh') await page.locator('#refresh-captcha').click();
      else {
        await page.locator('#use-password').click();
        await page.locator('#use-code').click();
      }
      const field = page.locator(action === 'refresh' ? '#login-email' : '#login-captcha');
      const value = action === 'refresh' ? 'bob@example.org' : '24';
      await field.fill(value);
      assert.equal(await page.locator('#refresh-captcha').isDisabled(), true);
      release.resolve();
      await page.locator('#send-code:enabled').waitFor();
      assert.equal(await field.evaluate(input => document.activeElement === input), true);
      assert.equal(await field.inputValue(), value);
    }
    checks.push({ name: 'Late captcha responses preserve focus and input after refresh and mode changes' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(390);
    const received = deferred(),
      release = deferred();
    releases.push(release.resolve);
    await page.route('**/api/auth/code', async route => {
      const response = await route.fetch();
      received.resolve();
      await release.promise;
      await route.fulfill({ response });
    });
    await send(page, 'alice@example.org');
    await received.promise;
    await page.locator('#use-password').click();
    const passwordText = 'round-two-password-never-store';
    await page.locator('#login-password').fill(passwordText);
    release.resolve();
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['password-step']);
    assert.equal(await page.locator('#login-password').inputValue(), passwordText);
    assert.equal(
      await page.locator('#login-password').evaluate(input => document.activeElement === input),
      true,
      'A late code response must not steal password focus.',
    );
    const count = mail.length;
    await page.locator('#use-code').click();
    await page.locator('#code-step:visible').waitFor();
    assert.deepEqual(await forms(page), ['code-step']);
    assert.equal(mail.length, count, 'Returning to the already sent code must not send another mail.');
    assert.equal(await page.locator('#resend-code').isDisabled(), true);
    await secretsAbsent(page, passwordText, mail.at(-1)!.text.match(/\b\d{6}\b/u)![0]);
    await page.screenshot({ path: path.join(output, 'late-response-390.png'), fullPage: true });
    checks.push({
      name: 'A01: a delayed successful code response preserves the last login mode and focus; returning resumes the original code',
      width: 390,
      mailCount: count,
    });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    await send(page, 'bob@example.org');
    await page.locator('#code-step:visible').waitFor();
    const otp = mail.at(-1)!.text.match(/\b\d{6}\b/u)![0],
      count = mail.length;
    await page.locator('#login-code').fill(otp);
    const original = await secretsAbsent(page, otp);
    await page.locator('#locale-switch').click();
    await page.locator('html[lang="en-US"]').waitFor({ state: 'attached' });
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['code-step']);
    assert.match(await page.locator('#code-sent').innerText(), /bob@example\.org/u);
    assert.equal(await page.locator('#login-code').inputValue(), '', 'The OTP is not persisted.');
    assert.equal(await page.locator('#resend-code').isDisabled(), true);
    const restored = await secretsAbsent(page, otp);
    assert.deepEqual(
      restored.challenge,
      original.challenge,
      'A language switch must not restart the cooldown or validity period.',
    );
    await page.screenshot({ path: path.join(output, 'verification-english-1440.png'), fullPage: true });
    await page.locator('#locale-switch').click();
    await page.locator('html[lang="zh-CN"]').waitFor({ state: 'attached' });
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['code-step']);
    assert.equal(mail.length, count, 'No resend is needed after either language switch.');
    await page.locator('#login-code').fill(otp);
    await page.locator('#verify-code').click();
    await page.waitForURL(url => url.pathname === '/');
    await page.locator('#open-account').waitFor({ state: 'attached' });
    assert.equal(
      await page.evaluate(key => sessionStorage.getItem(key), progressKey),
      null,
      'Successful login clears progress.',
    );
    checks.push({
      name: 'A02: both language switches preserve the code step and absolute cooldown; the original code signs in',
      mailCount: count,
    });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    await page.locator('#login-email').fill('alice@example.org');
    await page.locator('#use-password').click();
    const secret = 'password-only-in-the-current-form';
    await page.locator('#login-password').fill(secret);
    await page.locator('#locale-switch').click();
    await page.locator('html[lang="en-US"]').waitFor({ state: 'attached' });
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['password-step']);
    assert.equal(await page.locator('#password-email').inputValue(), 'alice@example.org');
    assert.equal(await page.locator('#login-password').inputValue(), '');
    const progress = await page.evaluate(key => sessionStorage.getItem(key), progressKey);
    assert.equal(progress!.includes(secret), false);
    await context.clearCookies();
    await page.reload();
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['email-step']);
    assert.equal(
      await page.locator('#login-email').inputValue(),
      '',
      'Another anonymous session must not inherit the stored email.',
    );
    checks.push({
      name: 'The selected password mode and email survive language changes; passwords and another session do not',
    });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    await page.locator('#login-email').fill('alice@example.org');
    await page.locator('#use-password').click();
    const release = deferred();
    releases.push(release.resolve);
    await page.route('**/api/session', async route => {
      await release.promise;
      await route.continue();
    }, { times: 1 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#login-email').fill('bob@example.org');
    release.resolve();
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['email-step'], 'An edit during session loading selects the visible email form.');
    assert.equal(await page.locator('#login-email').inputValue(), 'bob@example.org');
    assert.equal(await page.locator('#login-email').evaluate(input => document.activeElement === input), true);
    checks.push({ name: 'Editing the visible email field during session loading retains the new address and focus' });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    await page.locator('#login-email').fill('alice@example.org');
    await page.reload();
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.equal(await page.locator('#login-email').inputValue(), 'alice@example.org');
    await page.locator('#use-password').click();
    for (const login of ['bob', '']) {
      await page.locator('#password-email').fill(login);
      await page.reload();
      await page.locator('#password-step:visible').waitFor();
      assert.equal(await page.locator('#password-email').inputValue(), login);
    }
    checks.push({ name: 'Refreshing preserves the latest email, edited username, and explicitly cleared username' });
    await context.close();
  }
  {
    const { page, context } = await loginPage();
    const old = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)!), progressKey);
    old.step = 'code';
    old.email = 'alice@example.org';
    old.challenge = { email: 'alice@example.org', expiresAt: Date.now() - 1000, resendAt: Date.now() - 2000 };
    await page.evaluate(({ key, value }) => sessionStorage.setItem(key, JSON.stringify(value)), {
      key: progressKey,
      value: old,
    });
    await page.reload();
    await page.locator('#send-code:enabled').waitFor({ state: 'attached' });
    assert.deepEqual(await forms(page), ['email-step']);
    assert.equal(await page.locator('#login-email').inputValue(), 'alice@example.org');
    checks.push({ name: 'An expired challenge returns to the email step without reviving an expired code' });
    await context.close();
  }
  {
    config.auth!.signup = 'open';
    config.auth!.termsVersion = 'signup-v1';
    const { page, context } = await loginPage(390);
    const address = 'new.reader+signup@example.net';
    const secret = 'local-fixture-password';
    const terms = page.locator('#accept-terms');
    const submitCode = page.locator('#verify-code');
    const account = page.locator('#account-dialog');
    let attempts = 0;
    page.on('request', request => {
      if (request.url().endsWith('/api/auth/verify')) attempts++;
    });
    assert.match(await page.locator('#login-heading').innerText(), /注册/u);
    assert.equal(await page.locator('#login-access').isVisible(), false);
    for (const width of [1440, 1024, 820, 768, 320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width <= 390) {
        const smallLinks = await page
          .locator('.login-footer a, .login-masthead button')
          .evaluateAll(links =>
            links.filter(link => link.getBoundingClientRect().height < 44).map(link => link.textContent),
          );
        assert.deepEqual(smallLinks, [], `Undersized login links at ${width}px`);
      }
      if (width === 390 || width === 1440)
        await page.screenshot({ path: path.join(output, `signup-${width}.png`), fullPage: true });
    }
    await send(page, address);
    await submitCode.waitFor();
    assert.equal(mail.at(-1)?.to, address);
    const otp = mail.at(-1)!.text.match(/\b\d{6}\b/u)![0];
    await page.locator('#locale-switch').click();
    await page.locator('html[lang="en-US"] #code-step:visible').waitFor();
    assert.equal(await terms.isChecked(), false);
    await page.locator('#login-code').fill(`${otp.slice(0, 3)} ${otp.slice(3)}`);
    assert.equal(await page.locator('#login-code').inputValue(), otp);
    await submitCode.click();
    assert.equal(await terms.getAttribute('aria-invalid'), 'true');
    assert.equal(attempts, 0);
    assert.equal(service.auth!.getAccount(address), undefined);
    await terms.check();
    await submitCode.click();
    await page.waitForURL(url => url.pathname === '/');
    assert.equal(attempts, 1);
    assert.equal(service.auth!.getAccount(address)?.termsVersion, 'signup-v1');
    await page.locator('#open-account').waitFor({ state: 'attached' });
    await clickWorkbenchAction(page, '#open-account');
    await account.waitFor();
    assert.equal(await page.locator('#account-email').innerText(), address);
    assert.equal(await page.locator('#account-current-wrap').isVisible(), false);
    await page.locator('#account-new-password').fill(secret);
    await page.locator('#account-repeat-password').fill(secret);
    await page.locator('#save-password').click();
    await page.locator('#account-current-wrap').waitFor();
    await page.locator('#logout').click();
    await page.locator('#use-password').click();
    await page.locator('#password-email').fill(address);
    const password = page.locator('#login-password');
    await password.fill(secret);
    await page.locator('#reveal-password').click();
    assert.equal(await password.getAttribute('type'), 'text');
    await page.locator('#use-code').click();
    assert.equal(await password.getAttribute('type'), 'password');
    await page.locator('#use-password').click();
    await terms.check();
    await page.locator('#password-submit').click();
    await page.waitForURL(url => url.pathname === '/');
    const beforeReset = await (await page.request.get(`${origin}/api/session`)).json();
    assert.equal(beforeReset.account.email, address);
    assert.equal(beforeReset.account.passwordResetAllowed, false);
    checks.push({
      name: 'Open signup keeps the code through a language change and password login returns to the same account',
    });
    await page.locator('#open-account').waitFor({ state: 'attached' });
    await clickWorkbenchAction(page, '#open-account');
    await page.locator('#account-current-password').waitFor();
    const start = page.locator('#account-reset-start'),
      captcha = page.locator('#account-captcha'),
      submit = page.locator('#account-reset-submit'),
      code = page.locator('#account-code'),
      error = page.locator('#account-password-error');
    assert.match(await start.innerText(), /Verify by email/u);
    await start.click();
    await page.locator('#account-reset-submit:enabled').waitFor();
    await captcha.fill('11111');
    await captcha.press('Enter');
    await error.waitFor();
    await page.locator('#account-reset-submit:enabled').waitFor();
    assert.equal(await captcha.inputValue(), '');
    await captcha.fill('24680');
    await submit.click();
    await code.waitFor();
    assert.equal(mail.at(-1)?.to, address);
    assert.match(mail.at(-1)!.text, /reset your TheoremOS password/u);
    assert.equal(await page.locator('#account-resend-code').isDisabled(), true);
    const sent = mail.at(-1)!.text.match(/\b\d{6}\b/u)![0];
    await code.fill(sent === '111111' ? '222222' : '111111');
    await code.press('Enter');
    await error.waitFor();
    assert.match(await error.innerText(), /Wrong code/u);
    await page.locator('#close-account').click();
    await account.waitFor({ state: 'hidden' });
    await clickWorkbenchAction(page, '#open-account');
    await start.click();
    await code.waitFor();
    assert.equal(await code.inputValue(), '');
    await page.screenshot({ path: path.join(output, 'account-reset-390-en.png'), fullPage: true });
    await code.fill(`${sent.slice(0, 3)} ${sent.slice(3)}`);
    await code.press('Enter');
    await page.locator('#account-new-password').waitFor();
    assert.equal(await page.locator('#account-current-password').isVisible(), false);
    const newPassword = 'recovered-local-password';
    await page.locator('#account-new-password').fill(newPassword);
    await page.locator('#account-repeat-password').fill(newPassword);
    await page.locator('#save-password').click();
    await page.locator('#account-current-password').waitFor();
    const afterReset = await (await page.request.get(`${origin}/api/session`)).json();
    assert.equal(afterReset.csrfToken, beforeReset.csrfToken);
    assert.equal(afterReset.account.email, address);
    assert.equal(afterReset.account.passwordResetAllowed, false);
    assert.equal(await account.isVisible(), true);
    checks.push({ name: 'Email verification resets a forgotten password without leaving the workbench session' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(390);
    const address = 'code-only@example.net';
    await send(page, address);
    await page.locator('#code-step:visible').waitFor();
    await page.locator('#login-code').fill(mail.at(-1)!.text.match(/\b\d{6}\b/u)![0]);
    await page.route('**/api/session*', async route => {
      const response = await route.fetch();
      const session = await response.json();
      if (session.account) session.account.passwordResetAllowed = false;
      await route.fulfill({ response, json: session });
    });
    await page.locator('#verify-code').click();
    await page.waitForURL(url => url.pathname === '/');
    await page.locator('#open-account').waitFor({ state: 'attached' });
    await clickWorkbenchAction(page, '#open-account');
    await page.locator('#account-dialog').waitFor();
    assert.equal(await page.locator('#account-password-form').isVisible(), false);
    assert.match(await page.locator('#account-reset-start').innerText(), /验证邮箱并设置密码/u);
    assert.equal(await page.locator('#logout').isEnabled(), true);
    await page.screenshot({ path: path.join(output, 'account-code-only-390.png'), fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.locator('input[name="theme"][value="dark"] + span').click();
    await page.locator('#account-reset-start').click();
    await page.locator('#account-reset-submit:enabled').waitFor();
    assert.ok(await page.locator('#account-dialog').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth));
    await page.screenshot({ path: path.join(output, 'account-reset-320-dark.png'), fullPage: true });
    await page.locator('#account-captcha').fill('24680');
    await page.locator('#account-reset-submit').click();
    await page.locator('#account-code').waitFor();
    assert.equal(mail.at(-1)?.to, address);
    await page.locator('#account-code').fill(mail.at(-1)!.text.match(/\b\d{6}\b/u)![0]);
    await page.locator('#account-reset-submit').click();
    await page.locator('#account-new-password').waitFor();
    assert.equal(await page.locator('#account-current-password').isVisible(), false);
    checks.push({ name: 'A code-only account outside its verification window gets a usable recovery path' });
    await context.close();
  }
  {
    const { page, context } = await loginPage(390);
    const address = 'retry@example.net';
    await send(page, address);
    await page.locator('#code-step:visible').waitFor();
    const otp = mail.at(-1)!.text.match(/\b\d{6}\b/u)![0];
    for (let attempt = 0; attempt < 5; attempt++) {
      await page.locator('#login-code').fill(otp === '111111' ? '000000' : '111111');
      await page.locator('#verify-code').click();
      await page.locator('#login-error:visible').waitFor();
    }
    await page.locator('#send-code:enabled').waitFor();
    assert.equal(await page.locator('#login-email').inputValue(), address);
    assert.equal(await page.locator('#login-captcha').inputValue(), '');
    assert.equal(service.auth!.getAccount(address), undefined);
    checks.push({ name: 'An exhausted code returns to a fresh image with the same email' });
    await context.close();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.equal(workerCalls, 0);
} catch (error) {
  failure = error instanceof Error ? error.stack : String(error);
} finally {
  for (const release of releases) release();
  await browser?.close();
  await service.close();
  await fs.rm(data, { recursive: true, force: true });
  await fs.writeFile(
    path.join(output, 'report.json'),
    JSON.stringify(
      {
        status: failure ? 'failed' : 'passed',
        checks,
        failure,
        uncaughtPageErrors: errors,
        externalRequests: external,
        realModelCalls: 0,
        realLeanCalls: 0,
        workerCalls,
        actualEmailsSent: 0,
        cleanup: { browserClosed: true, serviceClosed: true, temporaryDataRemoved: true },
      },
      null,
      2,
    ) + '\n',
  );
}
if (failure) throw new Error(failure);
console.log(`Passed ${checks.length} login recovery scenarios.`);

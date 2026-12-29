#!/usr/bin/env bun
import { cubeTactic } from '../../tests/helpers/residueFixture';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readWebConfig } from '../../apps/web/config';
import { huggingMathOrigin } from '../../apps/web/huggingMathProblem';
import { createWebService } from '../../apps/web/server';
import { freePort, startBrowser } from './web-scenario';

const root = path.resolve(import.meta.dirname, '../..');
const staticRoot = process.env.THEOREMOS_FRONTEND_TEST_STATIC_ROOT ?? path.join(root, 'out/web');
await fs.access(path.join(staticRoot, 'login.js'));
const dataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'theoremos-huggingmath-entry-'));
const port = await freePort();
const origin = `http://127.0.0.1:${port}`;
const address = 'community-entry@example.org';
const problemId = 'res_0123456789abcdef01234567';
const statement = 'For every natural number n, prove that n ^ 3 % 6 = n % 6.';
const leanSource = 'import Mathlib\n\ntheorem communityPinned (n : ℕ) : n ^ 3 % 6 = n % 6 := by\n  sorry\n';
const leanSha256 = createHash('sha256').update(leanSource).digest('hex');
const replacementSource = `theorem alternative (n : Nat) : n ^ 3 % 6 = n % 6 := by ${cubeTactic}\n`;
const replacementSha256 = createHash('sha256').update(replacementSource).digest('hex');
const entry = (version: number, lean?: number) =>
  `${origin}/?communityProblem=${problemId}&communityVersion=${version}${lean ? `&communityLean=${lean}` : ''}&lang=en`;
const mail: string[] = [];
const writes: string[] = [];
const reads: string[] = [];
const submissions: { original: string; communitySource?: unknown }[] = [];
const runs: { source: string; communityLean?: unknown }[] = [];
let starts = 0;
const unexpectedStart = async (): Promise<never> => {
  starts++;
  throw new Error('Opening a draft must never start research');
};
const service = createWebService(
  readWebConfig({
    THEOREMOS_WEB_PORT: String(port),
    THEOREMOS_WEB_PUBLIC_URL: origin,
    THEOREMOS_WEB_STATIC_ROOT: staticRoot,
    THEOREMOS_WEB_DATA_ROOT: dataRoot,
    THEOREMOS_WEB_AUTH: 'email',
    THEOREMOS_WEB_SMTP_URL: 'log:',
    THEOREMOS_WEB_ALLOWLIST: address,
    THEOREMOS_WEB_ADMINS: address,
    THEOREMOS_WEB_ADMIN_KEYS: JSON.stringify({
      openai: 'sk-draft-test-fixture',
      sub2api: 'sk-draft-test-fixture',
    }),
  }),
  {
    async readiness() {
      return {
        ready: true,
        nativeTeam: true,
        message: 'Community entry fixture',
      };
    },
    run: unexpectedStart,
    formalize: unexpectedStart,
  },
  {
    sample: null,
    captchaAnswer: () => '24680',
    mailer: async message => {
      mail.push(message.text);
    },
  },
);
const browser = await startBrowser(service.server, port);

try {
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  try {
    const problemUrl = `${huggingMathOrigin}/problems/${problemId}`;
    for (const [start, returnUrl] of [
      [entry(1), `${problemUrl}/files?preview=statement-v1#preview`],
      [entry(1, 3).replace('lang=en', 'lang=zh'), `${problemUrl}/formalizations/3`],
    ] as const) {
      const { search } = new URL(start);
      await staticPage.goto(start);
      const loginUrl = `${origin}/login.html${search}`;
      assert.equal(staticPage.url(), loginUrl);
      const back = staticPage.locator('[data-community-return]');
      assert.equal(await back.getAttribute('href'), returnUrl);
      await staticPage.locator('[data-guide]').click();
      assert.equal(staticPage.url(), `${origin}/guide.html${search}`);
      await staticPage.locator('[data-workbench]').click();
      assert.equal(staticPage.url(), loginUrl);
      assert.equal(await back.getAttribute('href'), returnUrl);
    }
  } finally {
    await staticPage.close();
  }
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === huggingMathOrigin) {
      reads.push(url.pathname);
      assert.equal(request.headers().cookie, undefined);
      const headers = { 'access-control-allow-origin': '*' };
      if (!url.pathname.endsWith('/1')) return route.fulfill({ status: 404, headers, json: {} });
      const lean = url.searchParams.get('lean');
      if (lean && lean !== '3' && lean !== '5') return route.fulfill({ status: 404, headers, json: {} });
      return route.fulfill({
        headers,
        json: {
          schema: 'huggingmath-problem-statement/1',
          problem_id: problemId,
          version: 1,
          title: 'Cubes modulo six',
          statement,
          sources: 'HuggingMath fixture source',
          content_sha256: 'a'.repeat(64),
          ...(lean
            ? {
                lean_version: Number(lean),
                lean_statement: lean === '5' ? replacementSource : leanSource,
                lean_sha256: lean === '5' ? replacementSha256 : leanSha256,
              }
            : {}),
        },
      });
    }
    if (url.origin !== origin) return route.abort();
    if (request.method() === 'POST' && url.pathname === '/api/formalizations') {
      submissions.push(request.postDataJSON());
      return route.fulfill({
        status: 503,
        json: { error: 'Stopped at the submission fixture' },
      });
    }
    if (request.method() === 'POST' && url.pathname === '/api/runs') {
      runs.push(request.postDataJSON());
      return route.fulfill({
        status: 400,
        json: { error: 'Stopped at the Lean submission fixture' },
      });
    }
    if (request.method() === 'POST' && !url.pathname.startsWith('/api/auth/')) {
      writes.push(url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const redirect = await context.request.get(entry(1, 3), { maxRedirects: 0 });
  assert.equal(new URL(redirect.headers().location, origin).search, new URL(entry(1, 3)).search);
  await page.goto(`${origin}/login.html?lang=en`);
  assert.equal(await page.getByRole('link', { name: 'HuggingMath community' }).getAttribute('href'), `${huggingMathOrigin}/`);
  await page.goto(entry(1, 3));
  await page.reload();
  const leanReturn = `${huggingMathOrigin}/problems/${problemId}/formalizations/3`;
  await page.getByRole('link', { name: 'Guide', exact: true }).click();
  await page.getByRole('link', { name: 'Open the workbench', exact: true }).click();
  await page.waitForURL(url => url.pathname === '/login.html');
  assert.equal(new URL(page.url()).searchParams.get('lang'), 'en');
  assert.equal(await page.getByRole('link', { name: 'Back to Lean revision v3' }).getAttribute('href'), leanReturn);
  await page.locator('#locale-switch').click();
  assert.equal(await page.getByRole('link', { name: '返回 Lean 修订 v3' }).getAttribute('href'), leanReturn);
  await page.goto(entry(1) + '&statement=ignore-me');
  await page.waitForURL(url => url.pathname === '/login.html');
  assert.equal(new URL(page.url()).search, new URL(entry(1)).search);
  assert.equal(await page.getByRole('link', { name: 'Back to Statement v1' }).getAttribute('href'),
    `${huggingMathOrigin}/problems/${problemId}/files?preview=statement-v1#preview`);
  assert.deepEqual(reads, []);
  await page.locator('#login-email').fill(address);
  await page.locator('#login-captcha').fill('24680');
  if (await page.locator('#terms-option').isVisible()) await page.locator('#accept-terms').check();
  await page.locator('#send-code').click();
  await page.locator('#code-step:visible').waitFor();
  const code = mail.at(-1)?.match(/\b\d{6}\b/u)?.[0];
  assert.ok(code);
  await page.locator('#login-code').fill(code);
  const [verification] = await Promise.all([
    page.waitForResponse(response => response.url() === `${origin}/api/auth/verify` && response.request().method() === 'POST'),
    page.locator('#verify-code').click(),
  ]);
  assert.ok(verification.ok(), `Community entry sign-in returned HTTP ${verification.status()}`);
  await page.waitForURL(entry(1));

  const dialog = page.locator('#huggingmath-entry');
  await dialog.getByRole('heading', { name: 'Cubes modulo six' }).waitFor();
  assert.equal(await dialog.locator('[data-statement]').textContent(), statement);
  assert.match(
    (await dialog.getByRole('link', { name: /Statement v1/u }).getAttribute('href'))!,
    /preview=statement-v1/u,
  );
  assert.equal(
    await dialog.getByRole('link', { name: 'View discussion on HuggingMath' }).getAttribute('href'),
    `https://huggingmath.com/problems/${problemId}/community?version=1`,
  );
  assert.notEqual(await page.locator('#formalize-original').inputValue(), statement);
  await dialog.getByRole('button', { name: 'Open research draft' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#formalize-original').inputValue(), statement);
  assert.equal(new URL(page.url()).search, '?lang=en');

  await page.goto(entry(2));
  await dialog.getByText('This statement version is unavailable.').waitFor();
  assert.equal(await dialog.locator('[data-discussion]').isVisible(), false);
  assert.equal(await dialog.getByRole('button', { name: 'Open research draft' }).isDisabled(), true);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.waitForURL(url => url.search === '?lang=en');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(
    reads,
    [1, 2].map(version => `/api/v1/problems/${problemId}/versions/${version}`),
  );
  assert.deepEqual(writes, []);
  assert.equal(submissions.length, 0);
  assert.equal(starts, 0);

  await page.reload();
  await page.waitForFunction(
    text => document.querySelector<HTMLTextAreaElement>('#formalize-original')?.value === text,
    statement,
  );
  async function start() {
    await page.locator('#formalize-start').click();
    await page.locator('.chat-error', { hasText: 'Stopped at the submission fixture' }).waitFor();
  }
  await start();
  assert.equal(submissions[0].original, statement);
  assert.deepEqual(submissions[0].communitySource, {
    id: problemId,
    version: 1,
    contentSha256: 'a'.repeat(64),
  });

  await page.locator('#topbar-draft').click();
  await page.goto(entry(1));
  await dialog.getByRole('button', { name: 'Open research draft' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.locator('#formalize-original').fill('Prove a different problem.');
  await start();
  assert.equal(submissions[1].original, 'Prove a different problem.');
  assert.equal(submissions[1].communitySource, undefined);

  const openLean = dialog.getByRole('button', { name: 'Open Lean draft' });
  await page.goto(entry(1, 4));
  await dialog.getByText('This Lean statement version is unavailable.').waitFor();
  assert.equal(await openLean.isDisabled(), true);
  await page.goto(entry(1, 3));
  await dialog.locator('[data-lean]:visible').waitFor();
  assert.equal(await dialog.locator('[data-lean]').textContent(), leanSource);
  assert.equal(
    await dialog.getByRole('link', { name: 'HuggingMath · Lean statement v3' }).getAttribute('href'),
    `${huggingMathOrigin}/problems/${problemId}/formalizations/3`,
  );
  await openLean.click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(new URL(page.url()).search, '?lang=en');
  await page.reload();
  await page.locator('body[data-entry="lean"]').waitFor();
  assert.equal(await page.locator('#source').inputValue(), leanSource);
  assert.equal(runs.length, 0);
  async function replaceAndUndo(expectedSource: string) {
    await page.goto(entry(1, 5));
    await openLean.click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#source').inputValue(), replacementSource);
    await page.reload();
    await page.locator('#restore-draft').click();
    await page.waitForFunction(text => document.querySelector<HTMLTextAreaElement>('#source')?.value === text, expectedSource);
    await page.reload();
    await page.locator('body[data-entry="lean"]').waitFor();
    assert.equal(await page.locator('#source').inputValue(), expectedSource);
  }
  async function startLean() {
    await page.locator('#submit-run').click();
    await page
      .locator('#form-error', {
        hasText: 'Stopped at the Lean submission fixture',
      })
      .waitFor();
  }
  await replaceAndUndo(leanSource);
  await startLean();
  assert.deepEqual(runs[0].communityLean, {
    id: problemId,
    version: 1,
    contentSha256: 'a'.repeat(64),
    leanVersion: 3,
    leanSha256,
  });
  assert.equal(runs[0].source, leanSource);
  await page.locator('#source').fill(leanSource + '-- edit\n');
  await replaceAndUndo(leanSource + '-- edit\n');
  await startLean();
  assert.equal(runs[1].source, leanSource + '-- edit\n');
  assert.equal(runs[1].communityLean, undefined);
  assert.deepEqual(writes, []);
  assert.equal(starts, 0);
  console.log(
    'HuggingMath entry retains the version through login, opens a draft after confirmation, and handles an unavailable version.',
  );
} finally {
  await browser.close();
  await new Promise<void>(resolve => service.server.close(() => resolve()));
  await fs.rm(dataRoot, { recursive: true, force: true });
}

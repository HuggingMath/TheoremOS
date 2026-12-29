#!/usr/bin/env bun
// A disposable service on built assets (run build:web first): email login is logged locally, the Lean checker is a stand-in,
// and no model, sandbox or production data is used.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Page } from 'playwright';
import { practiceProofs } from '../../tests/communityPracticeProofs';
import { cubeTactic, fifthTactic } from '../../tests/helpers/residueFixture';
import { WebCommunity } from '../../apps/web/community';
import { WebStorage } from '../../apps/web/storage';
import { readWebConfig } from '../../apps/web/config';
import type { WebPrecheckRunner } from '../../apps/web/precheck';
import type { WebRunner } from '../../apps/web/runner';
import { createWebService } from '../../apps/web/server';
import type { WorkerInput, WorkerMessage } from '../../apps/web/shared';

const root = path.resolve(import.meta.dirname, '../..'),
  staticRoot = path.join(root, 'out/web');
const output = process.env.THEOREMOS_TEST_OUTPUT ?? path.join(root, 'out/product-continuity/community');
assert.ok(fs.existsSync(path.join(staticRoot, 'community.html')), 'Run bun run build:web first.');
fs.mkdirSync(output, { recursive: true });
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'theoremos-community-'));
const cubeProof = 'intro n\n' + cubeTactic;
const fifthProof = 'intro n\n' + fifthTactic;
const normalizeProof = (proof: string) => proof.replace(/\s+/gu, ' ').trim();
const acceptedProofs = [...Object.values(practiceProofs), cubeProof, fifthProof].map(normalizeProof);
const check: WebPrecheckRunner = async input =>
  !input.candidateTarget
    ? { output: '', exitCode: 0, timedOut: false }
    : acceptedProofs.some(proof => normalizeProof(input.source).includes(proof))
      ? { output: '', exitCode: 0, timedOut: false, checkedTarget: input.candidateTarget.name }
      : {
          output: JSON.stringify({
            severity: 'error',
            pos: { line: input.source.split('\n').findIndex(line => line.includes('simp')) + 1, column: 2 },
            data: 'simp made no progress',
          }),
          exitCode: 1,
          timedOut: false,
        };
const runner: WebRunner & { check: WebPrecheckRunner } = {
  async readiness() {
    return { ready: true, message: 'ready' };
  },
  async run(_value: WorkerInput, send: (message: WorkerMessage) => void) {
    send({ type: 'result', result: { status: 'evaluated_failed', proof: '', report: {} } });
  },
  check,
};
const reservation = net.createServer();
await new Promise<void>(resolve => reservation.listen(0, '127.0.0.1', resolve));
const port = (reservation.address() as net.AddressInfo).port;
await new Promise<void>(resolve => reservation.close(() => resolve()));
const origin = `http://127.0.0.1:${port}`,
  mail: { text: string }[] = [];
const config = {
  ...readWebConfig({
    THEOREMOS_WEB_AUTH: 'email',
    THEOREMOS_WEB_SMTP_URL: 'log:',
    THEOREMOS_WEB_ADMINS: 'admin@example.org',
    THEOREMOS_WEB_ALLOWLIST: 'bob@example.org,learner@example.org,peer@example.org',
    THEOREMOS_WEB_DATA_ROOT: data,
    THEOREMOS_WEB_PORT: String(port),
    THEOREMOS_WEB_PUBLIC_URL: origin,
  }),
  staticRoot,
};
const samples = new WebCommunity(new WebStorage(data), check, { now: () => Date.now() - 60 * 86_400_000 });
for (const [taskId, passed] of [
  ['P046', 4],
  ['P047', 17],
] as const) {
  const { digest } = samples.practice().problems.find(task => task.id === taskId)!;
  for (let index = 0; index < 20; index++) {
    samples.submitPractice(
      { key: (index + 100).toString(16).padStart(64, '0') },
      { taskId, digest, proof: index < passed ? practiceProofs[taskId]! : 'simp' },
    );
  }
  await samples.settled();
}
await samples.close();
const service = createWebService(config, runner, {
  mailer: async message => {
    mail.push(message);
  },
  captchaAnswer: () => '12345',
});
await new Promise<void>(resolve => service.server.listen(port, '127.0.0.1', resolve));

type Client = { cookie: string; csrf: string };
const api = (route: string, client?: Client, body?: unknown) =>
  fetch(`${origin}${route}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(client ? { Cookie: client.cookie, 'X-CSRF-Token': client.csrf } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
async function login(email: string): Promise<Client> {
  const first = await api('/api/session');
  const anonymous = { cookie: first.headers.get('set-cookie')!.split(';')[0]!, csrf: (await first.json()).csrfToken };
  const { id } = await (await api('/api/auth/captcha', anonymous, {})).json();
  assert.equal((await api('/api/auth/code', anonymous, { email, captchaId: id, captcha: '12345' })).status, 200);
  const verified = await api('/api/auth/verify', anonymous, { email, code: mail.at(-1)!.text.match(/\b\d{6}\b/u)![0] });
  return { cookie: verified.headers.get('set-cookie')!.split(';')[0]!, csrf: (await verified.json()).csrfToken };
}
const errors: string[] = [];
const browser = await chromium.launch({ headless: true });
let failure: unknown;
try {
  const admin = await login('admin@example.org'),
    bob = await login('bob@example.org');
  for (const [title, statement] of [
    ['Coprime consecutive powers', '∀ n : Nat, Nat.gcd (n ^ 2) ((n + 1) ^ 3) = 1'],
    ['Cubes modulo six', '∀ n : Nat, n ^ 3 % 6 = n % 6'],
    ['Squares modulo four', '∀ n : Nat, n ^ 2 % 4 = 0 ∨ n ^ 2 % 4 = 1'],
  ] as const)
    assert.equal(
      (
        await api('/api/community/tasks', admin, {
          title,
          environment: 'standard',
          statement,
          description: 'Prove the goal in Lean core.',
          tags: ['number theory'],
        })
      ).status,
      201,
    );
  assert.equal((await api('/api/community/profile', bob, { handle: 'bob' })).status, 200);
  const guest = await browser.newContext({ reducedMotion: 'reduce' });
  const visit = async (
    client: Client | 'sign-in' | undefined,
    language: string,
    width: number,
    hash: string,
    name: string,
    act?: (page: Page) => Promise<void>,
    colorScheme: 'light' | 'dark' = 'light',
  ) => {
    const context = client === undefined ? guest : await browser.newContext({ reducedMotion: 'reduce' });
    if (client && client !== 'sign-in')
      await context.addCookies([
        { name: client.cookie.split('=')[0]!, value: client.cookie.slice(client.cookie.indexOf('=') + 1), url: origin },
      ]);
    const page = await context.newPage(),
      label = `${name}-${language}-${width}${colorScheme === 'dark' ? '-dark' : ''}`;
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme });
    page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
    page.on('response', response => {
      if (response.status() >= 400 && !response.url().endsWith('/api/community/me'))
        errors.push(`${label}: ${response.status()} ${response.url()}`);
    });
    await page.goto(`${origin}/community.html?lang=${language}${hash}`);
    await page.waitForSelector('[data-community]');
    await act?.(page);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Overflow: ${label}`);
    assert.ok(
      await page.locator('.community-tabs').evaluate(tabs => tabs.scrollWidth <= tabs.clientWidth + 1),
      `Tabs scroll: ${label}`,
    );
    await page.evaluate(() => scrollTo(0, 0)); // a fixed skip link parked above a scrolled viewport would otherwise land inside the full-page capture
    await page.screenshot({ path: path.join(output, `${label}.png`), fullPage: true });
    if (context === guest) await page.close();
    else await context.close();
  };
  for (const language of ['zh', 'en'])
    for (const width of [1440, 390, 320])
      await visit(undefined, language, width, '#tasks', 'tasks', async page => {
        assert.equal(
          await page.locator('.community-guide').evaluate(guide => (guide as HTMLDetailsElement).open),
          width > 820,
          'the join guide starts open for a visitor on a wide screen',
        );
        assert.equal(await page.locator('.community-latest').count(), 0);
      });
  // A signed-in solver gets a token, opens a problem, claims it and has a proof checked from the page.
  await visit(bob, 'zh', 1440, '#join', 'join', async page => {
    await page.getByRole('button', { name: '生成令牌' }).click();
    assert.match(await page.locator('.community-token code').innerText(), /^tosc_[a-f0-9]{64}$/u);
    assert.match(
      await page.locator('.community-join pre').innerText(),
      /Authorization: Bearer \$THEOREMOS_COMMUNITY_TOKEN/u,
    );
  });
  // An open problem as a signed-in solver sees it, before any claim, in both themes.
  for (const colorScheme of ['light', 'dark'] as const)
    await visit(
      bob,
      'zh',
      1440,
      '#task-T1',
      'open',
      async page => {
        await page.getByRole('button', { name: '认领', exact: true }).waitFor();
      },
      colorScheme,
    );
  await visit(bob, 'en', 390, '#task-T1', 'open', async page => {
    await page.getByRole('button', { name: 'Claim', exact: true }).waitFor();
  });
  await visit(bob, 'zh', 1440, '#task-T2', 'detail', async page => {
    await page.getByRole('button', { name: '认领', exact: true }).click();
    await page.getByRole('button', { name: '续期认领' }).waitFor();
    await page
      .locator('.community-work textarea')
      .fill('import TheoremOSCommunity.T2\n\ntheorem solution : TheoremOSCommunity.T2.Goal := by\n  simp\n');
    await page.getByRole('button', { name: '提交校验' }).click();
    await page.locator('.community-submissions .is-rejected').waitFor({ timeout: 20_000 });
    await page
      .locator('.community-work textarea')
      .fill(
        'import TheoremOSCommunity.T2\n\ntheorem solution : TheoremOSCommunity.T2.Goal := by\n  intro n\n  ' +
          cubeTactic +
          '\n',
      );
    await page.getByRole('button', { name: '提交校验' }).click();
    await page.locator('.community-submissions .is-accepted').waitFor({ timeout: 20_000 });
    assert.match(await page.locator('.community-submissions').innerText(), /simp made no progress/u);
  });
  // Enough claim/release churn to push the activity feed past one page.
  for (let index = 0; index < 8; index++)
    for (const action of ['claim', 'release'])
      assert.equal((await api(`/api/community/tasks/T1/${action}`, bob, {})).status, 200);
  await visit(undefined, 'en', 1440, '#tasks', 'pulse', async page => {
    assert.equal(await page.locator('.community-progress output').innerText(), '1 / 3');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await page.getByRole('button', { name: 'Copy instructions' }).click();
    await page.locator('.community-steps [role=status]', { hasText: 'Copied.' }).waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /THEOREMOS_COMMUNITY_TOKEN/u);
    assert.match(await page.locator('.community-latest').innerText(), /Latest check[\s\S]*Accepted[\s\S]*T2 · bob/u);
    await page.locator('.community-latest').click();
    await page.getByRole('heading', { name: 'Cubes modulo six' }).waitFor();
  });
  for (const width of [1440, 390]) {
    await visit(undefined, 'zh', width, '#boards', 'boards', async page => {
      assert.match(await page.locator('.community-board').first().innerText(), /bob/u);
      await page.getByRole('button', { name: '最近 7 天' }).click();
      assert.match(await page.locator('.community-board').first().innerText(), /bob/u);
      assert.equal(await page.locator('.community-rank').innerText(), '#2');
    });
    await visit(
      undefined,
      'zh',
      width,
      '#tasks',
      'solved',
      async page => {
        await page.getByRole('button', { name: /^全部/u }).click();
      },
      width === 1440 ? 'dark' : 'light',
    );
    await visit(undefined, 'en', width, '#activity', 'activity', async page => {
      assert.match(await page.locator('.community-activity').innerText(), /released/u);
      assert.equal(await page.locator('.community-pager span').innerText(), '1 / 2');
      await page.getByRole('button', { name: 'Next page' }).click();
      assert.equal(await page.locator('.community-pager span').innerText(), '2 / 2');
      assert.match(await page.locator('.community-activity').innerText(), /published/u);
      await page.getByRole('button', { name: /^Check results/u }).click();
      assert.equal(await page.locator('.community-pager').count(), 0);
      assert.deepEqual(
        await page.locator('.community-activity li').evaluateAll(items => items.map(item => item.className)),
        ['is-accepted', 'is-rejected'],
      );
    });
  }
  // Rows, tabs and activity links are real history entries: Back returns to where the reader was, with focus on what they opened.
  await visit(undefined, 'en', 1440, '#tasks', 'navigate', async page => {
    await page.locator('[data-task="T1"]').click();
    await page.locator('.community-detail h2:focus').waitFor();
    await page.goBack();
    await page.locator('[data-task="T1"]:focus').waitFor();
    await page.getByRole('tab', { name: 'Bounties' }).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.getByRole('tab', { name: 'Activity', selected: true }).and(page.locator(':focus')).waitFor();
    assert.equal(new URL(page.url()).hash, '#activity');
    await page.locator('.community-activity .community-link', { hasText: 'T2' }).first().click();
    await page.getByRole('heading', { name: 'Cubes modulo six' }).waitFor();
    await page.goBack();
    await page.locator('.community-activity').waitFor();
    await page.goBack();
    await page.goBack();
    await page.getByRole('tab', { name: 'Bounties', selected: true }).waitFor();
    await page.getByRole('button', { name: /^All/u, pressed: true }).click(); // opening the solved T2 widened the filter so its row is there to return to
  });
  await visit(admin, 'zh', 1440, '#join', 'admin', async page => {
    await page.locator('.community-publish').waitFor();
    await page.getByLabel('标题').fill('Seventh powers modulo 42');
    await page.getByLabel('目标命题（Goal : Prop 的右边）').fill('∀ n : Nat, n ^ 7 % 42 = n % 42');
    await page.getByRole('button', { name: '编译并发布' }).click();
    await page.getByRole('heading', { name: 'Seventh powers modulo 42' }).waitFor({ timeout: 20_000 });
    assert.equal(new URL(page.url()).hash, '#task-T4');
  });
  for (const language of ['zh', 'en']) {
    for (const width of [1440, 390, 320]) {
      await visit(undefined, language, width, '#practice', 'practice', async page => {
        await page.locator('[data-problem="P033"]').waitFor();
        const rows = page.locator('[data-problem]');
        assert.equal(await rows.count(), 80);
        const pager = page.locator('.lesson-pager').first();
        await pager.getByText('1–80 / 11072').waitFor();
        await pager.getByRole('button').last().click();
        await page.locator('[data-problem="P911000"]').waitFor();
        assert.equal(await rows.count(), 32);
        await page.getByRole('searchbox').fill('Algebra.Algebra.Epi:34');
        await page.locator('[data-problem="P901001"]').waitFor();
        assert.equal(await rows.count(), 1);
        assert.equal(await page.locator('.lesson-pager').count(), 0);
        await page.getByRole('searchbox').fill('imo 1988 q6');
        assert.equal(await page.locator('[data-problem]').count(), 1);
        await page.locator('[data-problem="P078"] small', { hasText: 'IMO 1988 Q6' }).waitFor();
        await page.getByRole('searchbox').fill('usamo 2008 q6');
        await page.locator('[data-problem="P113"]').waitFor();
        assert.equal(await page.locator('[data-problem]').count(), 1);
        await page.getByRole('searchbox').fill('Analysis.Calculus.Darboux:30');
        await page.locator('[data-problem="P900184"]').waitFor();
        await page.getByRole('searchbox').fill('Lean Workbook 21526');
        await page.locator('[data-problem="P901000"]').waitFor();
        assert.equal(await page.locator('[data-problem]').count(), 1);
        await page.getByRole('searchbox').fill('P057');
        assert.equal(await page.locator('[data-problem]').count(), 1);
        await page.getByRole('searchbox').fill('');
        await page.getByRole('combobox').first().selectOption('1800');
        assert.equal(await rows.count(), 80);
        await page.locator('[data-problem="P057"]').click();
        await page.locator('.lesson-title').waitFor();
        await page.goBack();
        await page.locator('[data-problem="P057"]:focus').waitFor();
        assert.equal(await rows.count(), 80);
        for (const [level, count] of [
          ['1800', 3334],
          ['2000', 7738],
        ] as const) {
          await page.getByRole('combobox').first().selectOption(level);
          await pager.getByText(`1–80 / ${count}`).waitFor();
        }
        await page.locator('[data-problem="P060"]').waitFor();
        await page.getByRole('combobox').first().selectOption('');
        await page.getByRole('combobox').first().blur();
      });
    }
  }
  await visit(undefined, 'en', 320, '#problem-P061', 'putnam-source', async page => {
    await page.locator('.lesson-meta', { hasText: 'Source · Putnam 1993 A2' }).waitFor();
    await page.locator('.lesson-editor', { hasText: 'Mathlib' }).waitFor();
    await page.locator('.lesson-hint summary').click();
    await page.locator('.lesson-hint p', { hasText: 'Cross-multiply' }).waitFor();
  });
  await visit(undefined, 'zh', 1440, '#practice', 'calibration-detail', async page => {
    await page.getByRole('combobox').first().selectOption('1800');
    assert.equal(await page.locator('[data-problem="P046"]').count(), 0);
    await page.getByRole('combobox').first().selectOption('2000');
    const row = page.locator('[data-problem="P046"]');
    await row.locator('.lesson-level', { hasText: '2000 ↑' }).waitFor();
    await row.click();
    await page.locator('.lesson-calibration summary', { hasText: '1800 → 2000' }).click();
    await page.locator('.calibration-rate', { hasText: '20% · 4 / 20' }).waitFor();
  });
  await visit(
    undefined,
    'en',
    320,
    '#practice-training-numbertheory',
    'calibration-mobile',
    async page => {
      await page.locator('[data-problem="P047"]').waitFor();
      const order = await page
        .locator('.training-task')
        .evaluateAll(rows => rows.map(row => row.getAttribute('data-problem')));
      assert.deepEqual(order.slice(0, 7), ['P045', 'P047', 'P070', 'P071', 'P072', 'P046', 'P048']);
      await page.locator('[data-problem="P047"]').click();
      await page.locator('.lesson-calibration summary', { hasText: '2000 → 1800' }).click();
      await page.locator('.calibration-rate', { hasText: '85% · 17 / 20' }).waitFor();
    },
    'dark',
  );
  await visit(undefined, 'zh', 390, '#problem-P033', 'calibration-pending', async page => {
    await page.locator('.lesson-calibration summary', { hasText: '样本不足' }).click();
    assert.equal(await page.locator('.calibration-rate').count(), 0);
  });
  await visit(undefined, 'en', 320, '#practice', 'training-guest', async page => {
    await page.getByRole('link', { name: 'Training', exact: true }).click();
    await page.getByRole('heading', { name: 'Training tracks' }).waitFor();
    assert.equal(await page.locator('.training-topics a').count(), 73);
    assert.equal(await page.locator('.training-week').count(), 0);
    await page.locator('.training-topics a[href="#practice-training-numbertheory"]').click();
    await page.locator('[data-problem="P045"]').waitFor();
    assert.equal(await page.locator('.training-task').count(), 72);
    assert.equal(new URL(page.url()).hash, '#practice-training-numbertheory');
    await page.locator('[data-problem="P045"]').click();
    const signIn = page.getByRole('link', { name: 'Sign in to submit' });
    assert.match(decodeURIComponent((await signIn.getAttribute('href'))!), /#practice-training-P045/u);
    await page.getByRole('link', { name: 'Back to track' }).click();
    await page.locator('[data-problem="P045"]:focus').waitFor();
    await page.getByRole('link', { name: 'Sign in to see your progress' }).waitFor();
  });
  await visit(undefined, 'zh', 1440, '#practice-training-combinatorics', 'expanded-track', async page => {
    await page.locator('.training-topics [aria-current]', { hasText: '组合数学' }).waitFor();
    assert.equal(await page.locator('.training-task').count(), 61);
    await page.locator('[data-problem="P060"]').click();
    await page.locator('.lesson-title', { hasText: '杨辉三角的行和' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-training-P060');
    await page.goBack();
    await page.locator('[data-problem="P060"]:focus').waitFor();
  });
  await visit(
    undefined,
    'en',
    320,
    '#practice-training-algebra',
    'expanded-mobile',
    async page => {
      await page.locator('[data-problem="P036"]', { hasText: 'Fibonacci addition formula' }).waitFor();
      await page.locator('.training-topics a[href="#practice-training-numbertheory"]').click();
      assert.equal(new URL(page.url()).hash, '#practice-training-numbertheory');
      await page.locator('[data-problem="P048"]').waitFor();
      assert.equal(await page.locator('.training-task').count(), 72);
    },
    'dark',
  );
  await visit(undefined, 'en', 320, '#practice', 'home-empty', async page => {
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await page.getByText('No contests scheduled.').waitFor();
    await page.getByText(/No matching activity/u).waitFor();
    assert.equal(await page.locator('.home-problems > a').count(), 5);
    await page.locator('.home-problems > a').first().click();
    await page.locator('.lesson-title').waitFor();
    assert.equal(new URL(page.url()).hash, '#problem-P033');
    await page.goBack();
    await page.locator('.home-problems').waitFor();
  });
  await visit(undefined, 'en', 320, '#practice', 'contributor-empty', async page => {
    await page.getByRole('link', { name: 'Rankings', exact: true }).click();
    await page.getByRole('link', { name: 'Overall', exact: true }).click();
    await page.getByRole('button', { name: 'Last 7 days' }).click();
    await page.getByText('No public contributions in this period.').waitFor();
    const link = page.getByRole('link', { name: 'Sign in for your rank' });
    assert.match(decodeURIComponent((await link.getAttribute('href'))!), /#practice-contributors/u);
  });
  await visit(undefined, 'zh', 390, '#practice-inbox', 'home-login', async page => {
    const link = page.getByRole('link', { name: '登录查看通知' });
    assert.match(decodeURIComponent((await link.getAttribute('href'))!), /#practice-inbox/u);
  });
  await visit('sign-in', 'en', 320, '#problem-P057', 'guest-proof', async page => {
    await page.getByLabel('My proof').fill('intro k n');
    await page.reload();
    const login = page.getByRole('link', { name: 'Sign in to submit' });
    assert.match(decodeURIComponent((await login.getAttribute('href'))!), /#problem-P057/u);
    assert.equal(await page.getByLabel('My proof').inputValue(), 'intro k n');
    await login.click();
    await page.locator('#send-code:enabled').waitFor();
    await page.locator('#login-email').fill('learner@example.org');
    await page.locator('#login-captcha').fill('12345');
    await page.locator('#send-code').click();
    await page.locator('#code-step:not([hidden])').waitFor();
    await page.locator('#login-code').fill(mail.at(-1)!.text.match(/\b\d{6}\b/u)![0]!);
    await page.locator('#login-code').press('Enter');
    await page.waitForURL(`${origin}/community.html?lang=en#problem-P057`);
    await page.getByRole('button', { name: 'Submit proof' }).waitFor();
    assert.equal(await page.getByLabel('My proof').inputValue(), 'intro k n');
    assert.equal(await page.locator('.lesson-history').count(), 0);
  });
  for (const client of [bob, admin]) {
    await visit(client, 'zh', client === bob ? 1440 : 390, '#practice', 'practice-solved', async page => {
      await page.locator('[data-problem="P033"]').click();
      await page.locator('.practice-offer', { hasText: '首次通过 +20 XP' }).waitFor();
      const submit = page.getByRole('button', { name: '提交校验' });
      await page.getByLabel('我的证明').fill('simp');
      await submit.click();
      await page.locator('.lesson-feedback', { hasText: '第 1 行：simp made no progress' }).waitFor();
      await page.locator('.practice-offer', { hasText: '通过即可解锁「第一份证明」「迎难而上」' }).waitFor();
      await page.getByLabel('我的证明').fill(practiceProofs.P033!);
      await submit.click();
      const receipt = page.locator('.practice-receipt');
      await receipt.locator('.lesson-success', { hasText: '通过 +30 XP' }).waitFor();
      await receipt.getByText('第一份证明').waitFor();
      await receipt.getByText('迎难而上').waitFor();
      await receipt.locator('.practice-daily', { hasText: '今日首过 1 / 3' }).waitFor();
      await page.locator('.practice-continue .practice-offer', { hasText: '通过即可升至 Lv. 2' }).waitFor();
      await page.getByRole('link', { name: /下一题/u }).waitFor();
      await page.locator('.lesson-history summary').first().click();
      await page.locator('.lesson-history pre', { hasText: 'Nat.mul_comm q' }).waitFor();
    });
  }
  const practice = await (await api('/api/community/practice')).json();
  assert.equal(practice.problems[0].solvers, 2);
  assert.deepEqual(practice.attempts, []);
  const peer = await login('peer@example.org');
  assert.equal((await api('/api/community/profile', peer, { handle: 'peer' })).status, 200);
  await visit(undefined, 'en', 320, '#practice-insights', 'insights-guest', async page => {
    const signIn = page.getByRole('link', { name: 'Sign in to see your insights' });
    assert.match(decodeURIComponent((await signIn.getAttribute('href'))!), /#practice-insights/u);
    assert.equal(await page.locator('.insights-track').count(), 0);
  });
  await visit(peer, 'zh', 390, '#practice-training', 'insights-empty', async page => {
    await page.getByRole('link', { name: '个人能力画像' }).click();
    await page.getByText('还没有专题首过记录。').waitFor();
    assert.equal(await page.locator('.insights-track', { hasText: '未尝试' }).count(), 73);
    await page.getByRole('link', { name: /练习 · P033/u }).click();
    await page.locator('.lesson-title').waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-training-P033');
    await page.goBack();
    await page.getByRole('heading', { name: '个人能力画像' }).waitFor();
  });
  await visit(bob, 'zh', 390, '#practice-contributors', 'contributor-solution', async page => {
    const next = page.locator('.contributor-next', { hasText: '写首篇题解' });
    assert.equal(await next.getAttribute('href'), '#problem-P033-solution');
    await next.click();
    await page.locator('.discussion textarea:focus').waitFor();
    await page.getByRole('button', { name: '写题解', pressed: true }).waitFor();
  });
  await visit(peer, 'en', 320, '#problem-P033', 'discussion-mobile', async page => {
    await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
    await page.getByRole('button', { name: 'Bookmarked', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Write solution' }).isDisabled(), true);
    await page.getByLabel('Public post').fill('Can I induct on the number of terms?');
    await page.getByRole('button', { name: 'Post discussion' }).click();
    await page.locator('.post-body', { hasText: 'Can I induct on the number of terms?' }).waitFor();
    await page.getByText('+1 problem in the last 7 days').waitFor();
    await page.locator('.contribution-placement', { hasText: 'New to the board' }).getByText('#1').waitFor();
    await page.getByRole('link', { name: 'View my rank' }).click();
    await page.locator('.contributor-board tr.is-mine').waitFor();
  });
  await visit('sign-in', 'en', 320, '#practice-contributors', 'contributor-reply', async page => {
    await page.getByRole('link', { name: 'Sign in for your rank' }).waitFor();
    assert.equal(await page.locator('.contributor-next').count(), 0);
    await page.locator('.contributor-total button').click();
    await page.locator('.contribution-item a', { hasText: 'Discussions' }).click();
    await page.locator('.discussion-post:focus', { hasText: 'Can I induct' }).waitFor();
  });
  await visit(bob, 'zh', 1440, '#problem-P033', 'discussion-solution', async page => {
    await page.getByRole('button', { name: '点赞 0' }).click();
    await page.getByRole('button', { name: '已赞 1' }).waitFor();
    await page.getByRole('button', { name: '回复', exact: true }).click();
    await page.getByLabel('公开内容').fill('可以，先展开等比和的递推定义。');
    await page.getByRole('button', { name: '发布回复' }).click();
    await page.locator('.post-replies .post-body').waitFor();
    await page.getByRole('button', { name: '写题解' }).click();
    await page.getByLabel('公开内容').fill('展开末项，再用归纳假设消去前面的和。');
    await page.getByRole('button', { name: '公开发布题解' }).click();
    await page.locator('.solution-post summary').waitFor();
    await page.getByText('题解榜 +1 题').waitFor();
    await page.locator('.contribution-placement', { hasText: '新上榜' }).getByText('#1').waitFor();
    assert.equal(
      await page.getByRole('link', { name: '查看我的排名' }).getAttribute('href'),
      '#practice-contributors-solutions',
    );
    assert.equal(await page.locator('.solution-post .post-body').isVisible(), false);
  });
  await visit(undefined, 'zh', 390, '#problem-P033', 'discussion-guest', async page => {
    await page.locator('.solution-post summary').click();
    await page.getByText('展开末项，再用归纳假设消去前面的和。').waitFor();
    await page.getByRole('link', { name: '登录参与讨论' }).waitFor();
    assert.equal(await page.locator('.discussion textarea').count(), 0);
  });
  await visit(undefined, 'zh', 1440, '#practice-home', 'home-feed', async page => {
    await page.locator('.home-event').first().waitFor();
    assert.equal(await page.locator('.home-event').count(), 3);
    assert.equal(await page.locator('.home-problems strong').innerText(), '2');
    assert.equal(await page.locator('.home-author').count(), 2);
    assert.doesNotMatch(await page.locator('.practice-home').innerText(), /展开末项|Nat.mul_comm|example.org/u);
    await page.getByRole('button', { name: '题解', exact: true }).click();
    assert.equal(await page.locator('.home-event').count(), 1);
    await page.locator('.home-event').click();
    await page.locator('.solution-post[open] .discussion-post:focus').waitFor();
    await page.goBack();
    await page.locator('.home-problems').waitFor();
  });
  await visit(peer, 'zh', 390, '#practice-home', 'contributor-standings', async page => {
    await page.locator('.home-authors a[href="#practice-contributors"]').click();
    const board = page.locator('.contributor-board');
    await board.getByRole('button', { name: '最近 7 天', pressed: true }).waitFor();
    await board.getByRole('button', { name: /我的排名 #1/u }).click();
    await board.locator('tr.is-mine a:focus').waitFor();
    assert.deepEqual(await board.locator('.contributor-total strong').allTextContents(), ['1', '1']);
    assert.deepEqual(await board.locator('tbody [data-place]').allTextContents(), ['1', '1']);
    const details = board.getByRole('button', { name: /bob 的贡献明细/u });
    await details.click();
    const item = board.locator('.contribution-item');
    await item.getByRole('link', { name: '题解' }).waitFor();
    assert.equal(await item.count(), 1);
    await item.getByRole('link', { name: '讨论' }).waitFor();
    await board.getByRole('button', { name: '累计' }).click();
    await board.getByRole('button', { name: '累计', pressed: true }).waitFor();
    assert.equal(await item.count(), 0);
    await details.click();
    await item.getByRole('link', { name: '题解' }).click();
    await page.locator('.solution-post[open] .discussion-post:focus').waitFor();
    await page.goBack();
    await board.locator('tr.is-mine a').click();
    await page.locator('.member-contributions').waitFor();
    assert.match(new URL(page.url()).hash, /^#practice-player-[a-f0-9]{24}$/u);
  });
  await visit(
    peer,
    'zh',
    320,
    '#practice-contributors',
    'liked-contributions',
    async page => {
      const board = page.locator('.contributor-board');
      await board.getByRole('link', { name: '获赞榜' }).click();
      await board.getByRole('heading', { name: '获赞排行榜' }).waitFor();
      await board.getByRole('button', { name: '累计' }).click();
      await page.waitForURL(`${origin}/community.html?lang=zh#practice-contributors-liked-all`);
      const detail = board.getByRole('button', { name: /peer 的获赞明细/u });
      await detail.click();
      await board.locator('.contribution-item').getByRole('link', { name: /讨论/u }).click();
      await page.locator('.discussion-post:focus', { hasText: 'Can I induct' }).waitFor();
      await page.goBack();
      await board.getByRole('button', { name: '累计', pressed: true }).waitFor();
      await detail.click();
      await board.locator('.contribution-likes', { hasText: '1' }).waitFor();
      assert.equal(await board.locator('tbody').count(), 1);
    },
    'dark',
  );
  await visit(peer, 'zh', 320, '#practice-contributors-solutions', 'contribution-categories', async page => {
    const board = page.locator('.contributor-board');
    await board.getByRole('heading', { name: '题解排行榜' }).waitFor();
    await board.getByRole('button', { name: /bob 的题解明细/u }).click();
    const details = board.locator('.contribution-item');
    await details.getByRole('link', { name: '题解' }).waitFor();
    assert.equal(await details.getByRole('link', { name: '讨论' }).count(), 0);
    assert.equal(await board.locator('tbody').count(), 1);
    await board.getByRole('button', { name: '累计' }).click();
    await board.getByRole('button', { name: '累计', pressed: true }).waitFor();
    await board.getByRole('link', { name: '讨论榜' }).click();
    await page.waitForURL(`${origin}/community.html?lang=zh#practice-contributors-discussions-all`);
    await board.getByRole('button', { name: /我的排名 #1/u }).click();
    await board.locator('tr.is-mine th a:focus').waitFor();
    assert.deepEqual(await board.locator('tbody [data-place]').allTextContents(), ['1', '1']);
    await board.getByRole('button', { name: /bob 的讨论明细/u }).click();
    await details.getByRole('link', { name: '讨论' }).waitFor();
    assert.equal(await details.getByRole('link', { name: '题解' }).count(), 0);
    await board.getByRole('link', { name: '出题榜' }).click();
    await board.getByText('这段时间还没有新题发布。').waitFor();
    await page.goBack();
    await board.getByRole('heading', { name: '讨论排行榜' }).waitFor();
    await board.getByRole('button', { name: '累计', pressed: true }).waitFor();
    await board.locator('tr.is-mine .contributor-latest a').click();
    await page.locator('.discussion-post:focus', { hasText: 'Can I induct' }).waitFor();
  });
  await visit(peer, 'en', 320, '#practice-home', 'home-inbox', async page => {
    await page.locator('.inbox-link strong', { hasText: '2' }).waitFor();
    await page.locator('.inbox-link').click();
    await page.getByText('2 unread').waitFor();
    assert.equal(await page.locator('.inbox-row.is-unread').count(), 2);
    await page
      .locator('.inbox-row', { hasText: 'liked your post' })
      .getByRole('button', { name: 'Mark as read' })
      .click();
    await page.getByText('1 unread').waitFor();
    await page.reload();
    await page.getByText('1 unread').waitFor();
  });
  await visit(peer, 'zh', 390, '#practice-inbox', 'home-read', async page => {
    await page.getByRole('button', { name: '全部已读' }).click();
    await page.getByText('0 条未读').waitFor();
    assert.equal(await page.locator('.inbox-link strong').count(), 0);
    await page.locator('.inbox-row', { hasText: '回复了你的讨论' }).getByRole('link').click();
    await page.locator('.post-replies .discussion-post:focus').waitFor();
    await page.goBack();
    await page.getByText('0 条未读').waitFor();
  });
  await visit(peer, 'zh', 390, '#practice-library', 'discussion-library', async page => {
    await page.locator('.saved-exercise').waitFor();
    assert.deepEqual(await page.locator('.contribution-totals dd').allTextContents(), ['0', '1', '0', '1']);
    await page.locator('.library-post').click();
    await page.locator('.discussion-post:focus').waitFor();
    await page.goBack();
    await page.getByRole('button', { name: '取消收藏' }).click();
    await page.getByText(/暂无收藏/u).waitFor();
  });
  await visit(bob, 'zh', 1440, '#practice-new', 'author', async page => {
    await page.getByLabel('标题').fill('五次幂模三十');
    await page.getByLabel('题意').fill('证明任意自然数与它的五次幂模三十同余。');
    await page.getByLabel('主题').fill('数论');
    await page.getByLabel('来源与许可').fill('原创，允许公开使用');
    await page.getByLabel(/目标命题/u).fill('∀ n : Nat, n ^ 5 % 30 = n % 30');
    await page.getByLabel('预估难度').selectOption('1800');
    await page.getByLabel(/私有参考证明/u).fill(fifthProof + ' -- private-example');
    await page.getByRole('button', { name: '保存草稿' }).click();
    await page.getByText('已保存到我的出题').waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-edit-P1001');
    await page.locator('[data-community-language]').click();
    await page.waitForURL(`${origin}/community.html?lang=en#practice-edit-P1001`);
    assert.match(await page.getByLabel(/Private reference proof/u).inputValue(), /private-example/u);
    assert.equal(await page.getByLabel('Difficulty').inputValue(), '1800');
    await page.locator('[data-community-language]').click();
    await page.waitForURL(`${origin}/community.html?lang=zh#practice-edit-P1001`);
    await page.reload();
    assert.match(await page.getByLabel(/私有参考证明/u).inputValue(), /private-example/u);
    assert.equal(await page.getByLabel('预估难度').inputValue(), '1800');
  });
  await visit(bob, 'en', 320, '#practice-mine', 'draft-mobile', async page => {
    await page.getByRole('link', { name: 'Edit draft' }).click();
    await page.getByLabel(/Private reference proof/u).waitFor();
  });
  await visit(bob, 'zh', 390, '#practice-edit-P1001', 'published', async page => {
    await page.getByRole('button', { name: '校验参考证明' }).click();
    await page.getByText('参考证明已通过').waitFor();
    assert.doesNotMatch(await page.locator('.lesson-preview').innerText(), /private-example/u);
    const publish = page.getByRole('button', { name: '发布到社区' });
    assert.equal(await publish.isDisabled(), true);
    await page.getByRole('checkbox').check();
    await publish.click();
    await page.getByText('作者自测，不计入通过人数或榜单。').waitFor();
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await page.getByRole('button', { name: '复制链接' }).click();
    await page.getByText('链接已复制').waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      `${origin}/community.html?lang=zh#problem-P1001`,
    );
  });
  await visit(undefined, 'en', 320, '#problem-P1001', 'member-author', async page => {
    await page.locator('.lesson-actions a', { hasText: '@bob' }).click();
    await page.locator('.member-publication', { hasText: 'P1001' }).waitFor();
    await page.getByText('Unrated', { exact: true }).waitFor();
    assert.equal(await page.locator('.member-visibility, .member-practice, .rating-chart').count(), 0);
    assert.match(new URL(page.url()).hash, /^#practice-player-[a-f0-9]{24}$/u);
  });
  await visit(peer, 'zh', 390, '#problem-P1001', 'following-publication', async page => {
    await page.locator('.lesson-actions a', { hasText: '@bob' }).click();
    await page.getByRole('button', { name: '关注', exact: true }).click();
    await page.getByRole('button', { name: '取消关注', exact: true }).waitFor();
    await page.getByRole('link', { name: '关注', exact: true }).click();
    await page.locator('.following-event a[href="#problem-P1001"]').waitFor();
    assert.equal(await page.locator('.following-person').count(), 1);
    assert.equal(await page.locator('.rating-board').count(), 0);
  });
  for (const solver of [peer, admin]) {
    await visit(solver, 'en', solver === peer ? 320 : 1440, '#practice-shared', 'community-solve', async page => {
      await page.locator('[data-problem="P1001"]').click();
      await page.getByLabel('My proof').fill(fifthProof);
      await page.getByRole('button', { name: 'Submit proof' }).click();
      await page.locator('.lesson-feedback', { hasText: 'Accepted' }).waitFor();
      if (solver === peer) {
        await page.getByRole('button', { name: 'Report', exact: true }).click();
        await page.getByRole('button', { name: 'Send report' }).click();
        await page.getByText('Report sent to moderators.').waitFor();
      } else {
        await page.getByText(/Reports · Statement mismatch/u).waitFor();
        await page.getByRole('button', { name: 'Feature', exact: true }).click();
        await page.getByRole('button', { name: 'Unfeature' }).waitFor();
      }
    });
  }
  const published = await (await api('/api/community/practice')).json();
  await visit(
    bob,
    'en',
    390,
    '#practice-home',
    'home-publication',
    async page => {
      await page.locator('.home-filters').getByRole('button', { name: 'Problems', exact: true }).click();
      await page.locator('.home-event', { hasText: 'published a problem' }).waitFor();
      assert.equal(await page.locator('.home-event').getAttribute('href'), '#problem-P1001');
      assert.doesNotMatch(await page.locator('.practice-home').innerText(), /private-example/u);
    },
    'dark',
  );
  assert.equal(published.problems.at(-1).solvers, 2);
  assert.doesNotMatch(JSON.stringify(published), /private-example|Nat.pow_mod|example\.org/u);
  await visit(bob, 'zh', 1440, '#practice', 'featured-author', async page => {
    await page.getByRole('searchbox').fill('P1001');
    await page.locator('[data-problem="P1001"]').waitFor();
    assert.equal(await page.locator('.lesson-intro progress').getAttribute('max'), '11072');
  });
  await visit(peer, 'zh', 390, '#practice-board', 'practice-board', async page => {
    await page.getByRole('button', { name: '最近 7 天' }).click();
    const solves = page.locator('[data-ranking="solved"]');
    await solves.locator('tbody tr.is-mine').waitFor();
    assert.deepEqual(await solves.locator('tbody td:first-child').allTextContents(), ['1', '1']);
    await solves.getByRole('link', { name: /^未解难题/u }).click();
    const research = page.locator('.research-ranking');
    await research.getByRole('button', { name: '最近 7 天', pressed: true }).waitFor();
    await research.getByRole('link', { name: '引理首证' }).click();
    await research.getByText('这段时间还没有通过 Lean 核验的引理首证。').waitFor();
    await research.getByRole('button', { name: '累计' }).click();
    await page.waitForURL(url => url.hash === '#research-contributors-verified-all');
    await research.getByRole('link', { name: /^练习题/u }).click();
    await solves.getByRole('button', { name: '累计', pressed: true }).waitFor();
  });
  await visit(bob, 'zh', 320, '#problem-P1001', 'withdrawn', async page => {
    await page.getByRole('button', { name: '撤下', exact: true }).click();
    await page.getByRole('button', { name: '确认撤下' }).click();
    await page.getByText(/已撤下 · P1001/u).waitFor();
  });
  assert.equal((await (await api('/api/community/practice')).json()).problems.length, 11072);
  assert.equal((await api('/api/community/profile', admin, { handle: 'host' })).status, 200);
  await visit(peer, 'zh', 390, '#practice-ratings', 'ratings-empty', async page => {
    await page.getByText('暂无已结算的计分周赛。').waitFor();
    await page.locator('.rating-rules summary').click();
    assert.equal(await page.locator('.rating-rules li').count(), 6);
  });
  const created = await api('/api/community/practice/drafts', admin, {
    title: 'Cubic residues',
    description: 'Prove that cubing preserves every residue modulo six.',
    topic: 'Number theory',
    difficulty: 1800,
    source: 'Original',
    environment: 'standard',
    prelude: '',
    statement: '∀ n : Nat, n ^ 3 % 6 = n % 6',
    proof: cubeProof + ' -- contest-private',
    hint: 'Reduce the base modulo six',
  });
  const { draft } = await created.json();
  assert.equal(
    (await api(`/api/community/practice/${draft.id}/check`, admin, { revision: draft.revision })).status,
    202,
  );
  await visit(admin, 'zh', 1440, '#practice-contests', 'scheduled', async page => {
    await page.getByRole('button', { name: '安排周赛' }).click();
    await page.getByLabel('比赛名称').fill('Lean Weekly');
    await page.getByLabel(/Cubic residues/u).check();
    assert.equal(await page.getByLabel(/计入个人等级分/u).isChecked(), false);
    await page.getByLabel(/计入个人等级分/u).check();
    await page.getByLabel(/我确认有权发布/u).check();
    const start = await page.evaluate(() => {
      const date = new Date(Date.now() + 8000);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
    });
    await page.getByLabel(/开赛时间/u).fill(start);
    await page.getByRole('button', { name: '确认排期' }).click();
    await page.getByText(/开赛后公布/u).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-contest-C1');
  });
  const upcoming = await (await api('/api/community/contests/C1')).json();
  assert.deepEqual(upcoming.problems, []);
  assert.equal(upcoming.rated, true);
  await visit(peer, 'en', 320, '#practice-contest-C1', 'contest-standings', async page => {
    await page.getByRole('link', { name: /Cubic residues/u }).click({ timeout: 20000 });
    assert.equal(await page.locator('.discussion').count(), 0);
    assert.equal(await page.locator('.lesson-hint').count(), 0);
    await page.getByLabel('My proof').fill(cubeProof);
    await page.getByRole('button', { name: 'Submit to contest' }).click();
    await page.getByRole('link', { name: 'Contest overview' }).click();
    await page.locator('.lesson-standings tr.is-mine').waitFor();
    assert.deepEqual(await page.locator('.lesson-standings tr.is-mine td').allTextContents(), ['#1', 'peer', '1', '0']);
  });
  await visit(undefined, 'zh', 390, '#practice', 'contest-guest', async page => {
    await page.getByRole('link', { name: '周赛', exact: true }).click();
    await page.getByRole('link', { name: /Lean Weekly/u }).click();
    await page.getByRole('link', { name: '登录参赛' }).waitFor();
    await page.getByText('peer', { exact: true }).waitFor();
  });
  assert.doesNotMatch(
    await (await api('/api/community/contests/C1')).text(),
    /contest-private|Reduce the base modulo six|example\.org/u,
  );
  assert.equal((await (await api('/api/community/practice')).json()).problems.length, 11072);
  const live = await (await api('/api/community/contests/C1')).json();
  await visit(undefined, 'zh', 390, '#practice-home', 'home-contest', async page => {
    await page.locator('.home-contests a', { hasText: '进行中' }).waitFor();
    assert.doesNotMatch(
      await page.locator('.practice-home').innerText(),
      /P1001|Cubic residues|contest-private|P1002/u,
    );
    assert.equal(await page.locator('.home-contests > a').getAttribute('href'), '#practice-contest-C1');
  });
  const attempt = { taskId: live.problems[0].id, digest: live.problems[0].digest, proof: 'simp' };
  assert.equal((await api('/api/community/contests/C1/submissions', bob, attempt)).status, 202);
  assert.deepEqual((await (await api('/api/community/ratings')).json()).players, []);
  const realNow = Date.now;
  try {
    Date.now = () => Date.parse(live.endsAt) + 1000;
    await visit(peer, 'zh', 1440, '#practice-contest-C1', 'ratings-result', async page => {
      await page.getByText(/等级分已结算/u).waitFor();
      assert.equal(await page.locator('.lesson-standings .is-mine td').last().innerText(), '+32');
      await page.locator('.lesson-standings .is-mine a').click();
      await page.locator('.rating-chart svg').waitFor();
      assert.equal(await page.locator('.rating-history td').last().innerText(), '1232');
      await page.locator('.rating-history a').click();
      await page.getByText(/等级分已结算/u).waitFor();
    });
    await visit(peer, 'en', 320, '#practice-ratings', 'rating-profile', async page => {
      await page.locator('.rating-board tr.is-mine').waitFor();
      await page.getByRole('searchbox').fill('bob');
      assert.equal(await page.locator('.rating-board tbody tr').count(), 1);
      assert.equal(await page.locator('.rating-board tbody td').first().innerText(), '#2');
      await page.locator('.rating-board tbody a').click();
      await page.locator('.rating-chart svg').waitFor();
      assert.equal(await page.locator('.rating-facts .rating-down').innerText(), '-32');
      await page.reload();
      await page.locator('.rating-history a').waitFor();
    });
    await visit(undefined, 'zh', 390, '#practice-ratings', 'ratings-board', async page => {
      await page.locator('.rating-board a').first().waitFor();
      assert.deepEqual(await page.locator('.rating-board a').allTextContents(), ['peer', 'bob']);
    });
    await visit(
      peer,
      'en',
      320,
      '#practice-following',
      'following-mobile',
      async page => {
        await page.locator('.following-event a[href="#practice-contest-C1"]').waitFor();
        assert.equal(await page.locator('.following-event a[href="#problem-P1001"]').count(), 0);
        assert.deepEqual(await page.locator('.rating-board a').allTextContents(), ['peer', 'bob']);
        assert.equal(await page.locator('.rating-board tr.is-mine a').innerText(), 'peer');
        await page.locator('.following-filters').getByText('Contests', { exact: true }).click();
        assert.equal(await page.locator('.following-event .rating-down').innerText(), '-32');
      },
      'dark',
    );
    const original = await (await api('/api/community/contests/C1')).json();
    const beforeReplay = await (await api('/api/community/ratings')).json();
    await visit(undefined, 'en', 320, '#practice-contest-C1', 'virtual-guest', async page => {
      const login = page.getByRole('link', { name: 'Sign in to replay' });
      assert.match(decodeURIComponent((await login.getAttribute('href'))!), /#practice-contest-C1/u);
    });
    await visit(bob, 'zh', 1440, `#problem-${attempt.taskId}`, 'virtual-live', async page => {
      await page.getByLabel('我的证明').fill('ordinary draft');
      await page.goto(`${origin}/community.html?lang=zh#practice-contest-C1`);
      await page.getByRole('button', { name: '开始虚拟赛' }).click();
      await page.getByRole('button', { name: '取消', exact: true }).click();
      await page.getByRole('button', { name: '开始虚拟赛' }).click();
      await page.getByRole('button', { name: '确认开赛' }).click();
      await page.waitForURL(`${origin}/community.html?lang=zh#practice-virtual-C1`);
      await page.getByRole('timer').waitFor();
      assert.equal(await page.locator('.lesson-standings').count(), 0);
      await page.getByRole('link', { name: /Cubic residues/u }).click();
      assert.equal(await page.getByLabel('我的证明').inputValue(), '');
      assert.equal(await page.locator('.discussion,.lesson-hint').count(), 0);
      await page.getByLabel('我的证明').fill(cubeProof);
      await page.getByRole('button', { name: '提交虚拟赛' }).click();
      await page.getByRole('link', { name: '返回虚拟赛' }).click();
      await page.locator('.virtual-score', { hasText: '通过 1 / 1' }).waitFor();
      await page.reload();
      await page.locator('.virtual-score', { hasText: '通过 1 / 1' }).waitFor();
    });
    await visit(
      bob,
      'en',
      320,
      '#practice-contests',
      'virtual-resume',
      async page => {
        await page.getByRole('link', { name: /Virtual contest live/u }).click();
        await page.getByRole('link', { name: 'Resume virtual contest' }).click();
        await page.getByRole('timer').waitFor();
        await page.locator('.virtual-score', { hasText: 'Solved 1 / 1' }).waitFor();
      },
      'dark',
    );
    const replay = await (await api('/api/community/contests/C1/virtual', bob)).json();
    Date.now = () => Date.parse(replay.endsAt);
    await visit(bob, 'zh', 390, '#practice-contest-C1', 'virtual-results', async page => {
      await page.getByRole('link', { name: '虚拟赛成绩' }).click();
      await page.locator('.virtual-score', { hasText: '模拟第 1 名' }).waitFor();
      await page.getByRole('heading', { name: '原赛最终排名' }).waitFor();
      assert.equal(await page.locator('.lesson-standings tbody tr').count(), 2);
      assert.equal(await page.getByRole('timer').count(), 0);
      await page.locator('.lesson-history summary').first().click();
      await page.locator('.lesson-history pre', { hasText: 'Nat.pow_mod' }).waitFor();
    });
    assert.deepEqual((await (await api('/api/community/contests/C1')).json()).standings, original.standings);
    assert.deepEqual(await (await api('/api/community/ratings')).json(), beforeReplay);
  } finally {
    Date.now = realNow;
  }
  await visit(peer, 'zh', 1440, '#practice-training', 'training-progress', async page => {
    await page.locator('.training-picks section').first().getByRole('link', { name: /P033/u }).click();
    await page.getByLabel('我的证明').fill(practiceProofs.P033!);
    await page.getByRole('button', { name: '提交校验' }).click();
    await page.getByRole('link', { name: /下一题 · P034/u }).click();
    await page.locator('.lesson-title', { hasText: '平方和的下界' }).waitFor();
    await page.locator('.practice-offer', { hasText: '通过即可升至 Lv. 2' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-training-P034');
    await page.getByRole('link', { name: '返回专题' }).click();
    await page.locator('.training-topics [aria-current]', { hasText: '1/40' }).waitFor();
    const achievements = page.locator('.practice-achievements');
    await achievements.locator('summary').click();
    await achievements.locator('.is-earned', { hasText: '第一份证明' }).waitFor();
    await achievements.getByText('还差 20 XP 升至 Lv. 2').waitFor();
    await achievements.locator('.practice-challenge[href="#practice-training-P035"]').waitFor();
    await achievements.locator('.practice-origin[href="#practice-training-P033"]').waitFor();
    assert.equal(await page.locator('.training-week strong').last().innerText(), '1');
    assert.equal(await page.locator('.training-level').count(), 2);
    await page.reload();
    await page.locator('.training-picks section').first().getByText(/P034/u).waitFor();
    await page.getByText('连续 1 天').waitFor();
  });
  await visit(
    bob,
    'en',
    320,
    '#practice-training',
    'training-daily',
    async page => {
      const daily = page.locator('.training-picks section').last();
      const link = daily.getByRole('link');
      const href = await link.getAttribute('href');
      assert.match(href!, /^#practice-training-P\d{3,6}$/u);
      await link.click();
      await page.getByLabel('My proof').fill(practiceProofs[href!.split('-').at(-1)!]!);
      await page.getByRole('button', { name: 'Submit proof' }).click();
      await page.locator('.lesson-feedback .lesson-success').waitFor();
      await page.getByText(/Completed today/u).waitFor();
      await page.getByRole('link', { name: 'Back to track' }).first().click();
      await daily.getByText(/Completed today/u).waitFor();
      assert.equal(await link.getAttribute('href'), href);
    },
    'dark',
  );
  await visit(peer, 'zh', 390, '#practice-training-combinatorics', 'training-combinatorics', async page => {
    await page.locator('.training-topics [aria-current]', { hasText: '组合数学' }).waitFor();
    assert.deepEqual(
      await page
        .locator('.training-task')
        .evaluateAll(rows => rows.slice(0, 4).map(row => row.getAttribute('data-problem'))),
      ['P057', 'P058', 'P059', 'P060'],
    );
    await page.locator('.training-topics a[href="#practice-training-algebra"]').click();
    await page.locator('[data-problem="P036"]').waitFor();
    await page.goBack();
    await page.locator('[data-problem="P057"]').waitFor();
  });
  let listHash = '';
  await visit(bob, 'zh', 1440, '#practice-lists', 'list-editor', async page => {
    await page.getByRole('link', { name: '新建题单' }).click();
    await page.getByLabel('题单名称').fill('代数与数论');
    await page.getByLabel('简介').fill('练习等比和、平方和估计和模运算。');
    for (const id of ['P033', 'P034', 'P045', 'P057']) {
      await page.getByLabel('搜索题目').fill(id);
      await page.locator('.list-choice', { hasText: id }).click();
      assert.equal(await page.locator('.list-choice', { hasText: id }).isDisabled(), true);
    }
    await page.getByRole('button', { name: '移除 P057' }).click();
    await page.getByRole('button', { name: '上移 P045' }).click();
    await page.getByRole('button', { name: '保存私有题单' }).click();
    await page.getByText(/仅自己可见/u).waitFor();
    listHash = new URL(page.url()).hash;
    assert.match(listHash, /^#practice-lists-L[a-f0-9]{16}$/u);
    assert.equal((await api(`/api/community/practice/lists/${listHash.split('-')[2]}`)).status, 404);
    await page.getByRole('link', { name: '全部题单' }).click();
    await page.getByRole('button', { name: '我的题单' }).click();
    await page.getByRole('link', { name: /代数与数论/u }).click();
    await page.getByRole('link', { name: '编辑题单' }).click();
    await page.getByRole('button', { name: '上移 P034' }).waitFor();
    assert.match(await page.locator('.list-order li').nth(1).innerText(), /P045/u);
  });
  await visit(
    bob,
    'en',
    320,
    `${listHash}-edit`,
    'list-public',
    async page => {
      await page.getByRole('button', { name: 'Publish list' }).click();
      await page.getByRole('button', { name: 'Copy link' }).click();
      await page.locator('.practice-lists button:has-text("Copied"), .list-search input[readonly]').waitFor();
      assert.equal(new URL(page.url()).hash, listHash);
    },
    'dark',
  );
  await visit(undefined, 'en', 320, '#practice-lists', 'list-guest', async page => {
    await page.getByRole('searchbox').fill('P045');
    await page.locator('.list-entry').click();
    await page.getByRole('link', { name: 'Sign in to see your progress' }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Edit list' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: /Bookmark list|Make private copy/u }).count(), 0);
    await page.locator('[data-problem="P033"]').click();
    const login = await page.locator('.lesson-submit a').getAttribute('href');
    assert.ok(decodeURIComponent(login!).includes(`${listHash}-P033`));
    await page.getByRole('link', { name: 'Back to list' }).click();
    await page.locator('[data-problem="P045"]').waitFor();
  });
  await visit(peer, 'zh', 390, listHash, 'list-progress', async page => {
    await page.getByText('已通过 1 / 3').waitFor();
    await page.getByRole('link', { name: /继续练习 · P045/u }).click();
    await page.getByLabel('我的证明').fill(practiceProofs.P045!);
    await page.getByRole('button', { name: '提交校验' }).click();
    await page.getByRole('link', { name: /下一题 · P034/u }).click();
    await page.locator('.lesson-title', { hasText: '平方和的下界' }).waitFor();
    await page.locator('.lesson-submit .practice-offer', { hasText: '今日达标 +20 XP' }).waitFor();
    assert.equal(new URL(page.url()).hash, `${listHash}-P034`);
    await page.getByRole('link', { name: '返回题单' }).click();
    await page.getByText('已通过 2 / 3').waitFor();
    await page.reload();
    await page.getByText('已通过 2 / 3').waitFor();
    assert.deepEqual(
      await page.locator('.training-task').evaluateAll(rows => rows.map(row => row.getAttribute('data-problem'))),
      ['P033', 'P045', 'P034'],
    );
  });
  await visit(peer, 'zh', 390, listHash, 'list-bookmarked', async page => {
    await page.getByRole('button', { name: '收藏题单' }).click();
    await page.getByRole('button', { name: '已收藏', pressed: true }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: '已收藏', pressed: true }).waitFor();
    await page.getByRole('link', { name: '全部题单' }).click();
    await page.getByRole('button', { name: '已收藏' }).click();
    await page.locator('.list-entry', { hasText: '2 / 3' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-lists-saved');
    await page.reload();
    await page.locator('.list-entry').click();
    await page.getByRole('link', { name: /继续练习 · P034/u }).waitFor();
  });
  await visit(
    peer,
    'en',
    320,
    '#practice-library',
    'list-saved-library',
    async page => {
      await page.locator('.practice-library .list-entry', { hasText: '2 / 3' }).waitFor();
      await page.getByRole('link', { name: 'View all', exact: true }).click();
      await page.getByRole('button', { name: 'Saved', pressed: true }).waitFor();
      await page.locator('.list-entry').click();
      await page.getByRole('button', { name: 'Bookmarked', pressed: true }).waitFor();
      await page.getByRole('button', { name: 'Make private copy' }).click();
      await page.getByRole('link', { name: 'Edit list' }).waitFor();
      const duplicate = new URL(page.url()).hash;
      assert.notEqual(duplicate, listHash);
      assert.equal((await api(`/api/community/practice/lists/${duplicate.split('-')[2]}`, bob)).status, 404);
      await page.getByRole('link', { name: 'Edit list' }).click();
      await page.getByLabel('List title').fill('My algebra review');
      await page.getByRole('button', { name: 'Remove P033' }).click();
      await page.getByRole('button', { name: 'Save privately' }).click();
      await page.getByRole('heading', { name: 'My algebra review' }).waitFor();
      await page.getByText('1 / 2 solved').waitFor();
      await page.getByRole('link', { name: 'Library', exact: true }).click();
      await page.locator('.practice-library .list-entry', { hasText: '2 / 3' }).waitFor();
    },
    'dark',
  );
  await visit(peer, 'zh', 1440, '#practice-lists-saved', 'list-private-copy', async page => {
    await page.locator('.list-entry', { hasText: '代数与数论' }).click();
    await page.getByRole('button', { name: '已收藏', pressed: true }).click();
    await page.getByRole('button', { name: '收藏题单', pressed: false }).waitFor();
    await page.getByRole('link', { name: '全部题单' }).click();
    await page.getByRole('button', { name: '已收藏' }).click();
    await page.getByText('暂无收藏的题单。').waitFor();
    await page.getByRole('button', { name: '我的题单' }).click();
    await page.locator('.list-entry', { hasText: 'My algebra review' }).click();
    await page.getByText('已通过 1 / 2').waitFor();
  });
  await visit(undefined, 'en', 320, '#practice-review', 'review-guest', async page => {
    const signIn = page.getByRole('link', { name: 'Sign in to review' });
    await signIn.waitFor();
    assert.ok(decodeURIComponent((await signIn.getAttribute('href'))!).includes('#practice-review'));
    assert.equal(await page.locator('.review-row').count(), 0);
  });
  await visit(peer, 'zh', 1440, '#problem-P057', 'review-queue', async page => {
    const proof = page.getByLabel('我的证明');
    const submit = page.getByRole('button', { name: '提交校验' });
    const failed = page.locator('.lesson-feedback', { hasText: '第 1 行：simp made no progress' });
    await proof.fill('simp');
    await submit.click();
    await failed.waitFor();
    await page.goto(`${origin}/community.html?lang=zh#problem-P033`);
    await page.locator('.lesson-title', { hasText: '等比和的错位相消' }).waitFor();
    await proof.fill('simp');
    await submit.click();
    await failed.waitFor();
    await page.goto(`${origin}/community.html?lang=zh#practice-training`);
    await page.getByRole('link', { name: '错题本', exact: true }).click();
    await page.locator('.review-row[data-problem="P033"]').waitFor();
    await page.locator('.review-row[data-problem="P057"]').waitFor();
    await page.getByLabel('筛选专题').selectOption({ label: '代数' });
    assert.equal(await page.locator('.review-row[data-problem="P057"]').count(), 0);
    await page.getByLabel('筛选专题').selectOption('');
    await page.getByRole('link', { name: /开始复习 · P033/u }).waitFor();
  });
  await visit(peer, 'zh', 390, '#practice-review', 'review-scheduled', async page => {
    await page.getByRole('link', { name: /开始复习 · P033/u }).click();
    const proof = page.getByLabel('我的证明');
    const diagnostic = page.locator('.review-diagnostic');
    await diagnostic.locator('summary').click();
    await diagnostic.getByText('第 1 行：simp made no progress').waitFor();
    assert.equal(await page.getByRole('link', { name: /下一题/u }).count(), 0);
    assert.equal(await proof.inputValue(), '');
    const answer = practiceProofs.P033!;
    await proof.fill(answer);
    await page.goto(`${origin}/community.html?lang=zh#problem-P033`);
    await diagnostic.waitFor({ state: 'detached' });
    assert.equal(await proof.inputValue(), '');
    await page.goto(`${origin}/community.html?lang=zh#practice-review-P033`);
    await diagnostic.waitFor();
    assert.equal(await proof.inputValue(), answer);
    await page.getByRole('button', { name: '提交校验' }).click();
    await page.getByRole('link', { name: /下一题 · P057/u }).click();
    await page.locator('.lesson-title', { hasText: '杨辉三角的斜线和' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-review-P057');
    await page.getByRole('link', { name: '返回错题本' }).click();
    await page.getByRole('button', { name: /已安排/u }).click();
    await page.locator('.review-row[data-problem="P033"]', { hasText: /下次复习/u }).waitFor();
  });
  await visit(
    peer,
    'en',
    320,
    '#practice-review',
    'review-mobile',
    async page => {
      await page.locator('.review-row[data-problem="P057"]', { hasText: 'Retry' }).waitFor();
      assert.equal(await page.locator('.review-row[data-problem="P033"]').count(), 0);
      await page.getByRole('button', { name: /Upcoming/u }).click();
      await page.locator('.review-row[data-problem="P033"]').waitFor();
      await page.getByRole('button', { name: /Today/u }).click();
      await page.getByRole('link', { name: /Start review · P057/u }).waitFor();
    },
    'dark',
  );
  const snapshot = await (await api('/api/community/practice', peer)).json();
  const today = realNow();
  try {
    for (const [taskId, ago] of [
      ['P035', 24],
      ['P036', 18],
      ['P047', 17],
      ['P048', 9],
      ['P058', 5],
    ] as const) {
      Date.now = () => today - ago * 86_400_000;
      const { digest } = snapshot.problems.find((problem: { id: string }) => problem.id === taskId);
      const response = await api('/api/community/practice/submissions', peer, {
        taskId,
        digest,
        proof: practiceProofs[taskId]!,
      });
      assert.equal(response.status, 202);
    }
  } finally {
    Date.now = realNow;
  }
  await visit(peer, 'zh', 1440, '#practice-training', 'insights-progress', async page => {
    await page.getByRole('link', { name: '个人能力画像' }).click();
    await page.getByRole('heading', { name: '个人能力画像' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-insights');
    assert.equal(await page.locator('.insights-track').count(), 73);
    assert.equal(await page.locator('.insights-level').count(), 2);
    const solved = await page
      .locator('.insights-level .is-solved')
      .evaluateAll(parts => parts.reduce((total, part) => total + Number(getComputedStyle(part).flexGrow), 0));
    assert.equal(solved, 7);
    assert.ok((await page.locator('.insights-level i').count()) <= 6);
    const slider = page.getByRole('slider', { name: '查看日期' });
    await slider.press('Home');
    await page.locator('.insights-growth output', { hasText: /累计 0/u }).waitFor();
    await slider.press('End');
    await page.locator('.insights-growth output', { hasText: /累计 7/u }).waitFor();
    await slider.press('ArrowLeft');
    await page.locator('.insights-growth output', { hasText: /累计 5/u }).waitFor();
    await page.getByRole('link', { name: /重做 · P057/u }).click();
    await page.locator('.review-diagnostic').waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-review-P057');
    await page.goBack();
    await page.locator('.insights-next').waitFor();
  });
  await visit(peer, 'zh', 390, '#practice-insights', 'insights-topics', async page => {
    await page.locator('.insights-track[href="#practice-training-algebra"]').click();
    await page.locator('.training-topics [aria-current]', { hasText: '代数' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-training-algebra');
    await page.goBack();
    await page.locator('.insights-level').first().waitFor();
  });
  await visit(
    peer,
    'en',
    320,
    '#practice-insights',
    'insights-mobile',
    async page => {
      await page.getByRole('link', { name: /Retry · P057/u }).waitFor();
      await page.getByRole('heading', { name: 'By difficulty' }).waitFor();
      assert.match(await page.locator('.insights-track').first().innerText(), /1 failed attempt\b/u);
      await page.getByRole('link', { name: 'Back to training' }).click();
      await page.getByRole('link', { name: 'Training insights' }).click();
      await page.locator('.insights-plot svg').waitFor();
    },
    'dark',
  );
  await visit(undefined, 'en', 320, '#practice-plan', 'plan-guest', async page => {
    const signIn = page.getByRole('link', { name: 'Sign in to see your plan' });
    assert.match(decodeURIComponent((await signIn.getAttribute('href'))!), /#practice-plan/u);
    assert.equal(await page.locator('.plan-settings, .plan-week').count(), 0);
  });
  await visit(peer, 'zh', 390, '#practice-insights', 'plan-settings', async page => {
    await page.getByRole('link', { name: '本周计划' }).click();
    await page.getByLabel('难度上限').selectOption('1800');
    await page.getByLabel('每日题量').selectOption('3');
    assert.equal(new URL(page.url()).hash, '#practice-plan');
  });
  await visit(peer, 'zh', 1440, '#practice-training', 'plan-week', async page => {
    await page.getByRole('link', { name: '本周计划' }).click();
    await page.getByLabel('难度上限').selectOption('1800');
    await page.getByLabel('每日题量').selectOption('3');
    await page.getByRole('button', { name: '生成本周计划' }).click();
    await page.locator('.plan-week [aria-current="date"]').waitFor();
    assert.equal(await page.locator('.plan-week button').count(), 7);
    assert.equal(await page.locator('.plan-day .review-row').count(), 3);
    const retry = page.locator('.plan-day [data-problem="P057"]');
    await retry.getByText(/重做/u).waitFor();
    await page.getByRole('link', { name: /继续练习 · P057/u }).click();
    await page.locator('.lesson-title').waitFor();
    assert.equal(new URL(page.url()).hash, '#practice-plan-P057');
    await page.getByLabel('我的证明').fill(practiceProofs.P057!);
    await page.getByRole('button', { name: '提交校验' }).click();
    await page.getByRole('link', { name: /下一题 · P/u }).waitFor();
    await page.getByRole('link', { name: '返回周计划' }).click();
    await retry.getByText('已完成').waitFor();
    await page.reload();
    await retry.getByText('已完成').waitFor();
    await page.locator('.plan-week button').last().click();
    assert.equal(await page.locator('.plan-week button').last().getAttribute('aria-pressed'), 'true');
    await page.locator('.plan-week [aria-current="date"]').click();
    await page.locator('.plan-week [aria-current="date"]').blur();
    await retry.getByText('已完成').waitFor();
  });
  await visit(
    peer,
    'en',
    320,
    '#practice-plan',
    'plan-mobile',
    async page => {
      await page.getByRole('button', { name: 'Edit goals' }).click();
      assert.equal(await page.getByLabel('Difficulty limit').inputValue(), '1800');
      await page.getByLabel('Difficulty limit').selectOption('2000');
      await page.getByLabel('Problems per day').selectOption('2');
      await page.getByRole('button', { name: 'Update plan' }).click();
      await page.locator('.plan-summary', { hasText: 'Up to 2 per day' }).waitFor();
      await page.locator('.plan-day [data-problem="P057"]').getByText('Done').waitFor();
      assert.equal(await page.locator('.plan-day .review-row').count(), 2);
    },
    'dark',
  );
  await visit(bob, 'zh', 390, '#practice-plan', 'plan-personal', async page => {
    await page.getByRole('button', { name: '生成本周计划' }).waitFor();
    assert.equal(await page.locator('.plan-week').count(), 0);
  });
  let memberHash = '';
  await visit(peer, 'zh', 1440, '#practice-board', 'member-owner', async page => {
    await page.locator('[data-ranking="solved"] tr.is-mine a').click();
    const toggle = page.getByRole('checkbox', { name: '公开已通过的内置题和专题进度' });
    await toggle.waitFor();
    assert.equal(await toggle.isChecked(), false);
    await toggle.check();
    await page.locator('.member-solves a', { hasText: 'P033' }).waitFor();
    await page.reload();
    await page.locator('.member-tracks button').first().waitFor();
    assert.equal(await toggle.isChecked(), true);
    memberHash = new URL(page.url()).hash;
    assert.match(memberHash, /^#practice-player-[a-f0-9]{24}$/u);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await page.getByRole('button', { name: '复制主页链接' }).click();
    await page.getByText('已复制链接', { exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      `${origin}/community.html?lang=zh${memberHash}`,
    );
    assert.equal(await page.locator('.member-publication[href="#problem-P1001"]').count(), 0);
  });
  await visit(
    undefined,
    'en',
    320,
    memberHash,
    'member-mobile',
    async page => {
      await page.locator('.member-tracks button', { hasText: 'Algebra' }).click();
      assert.equal(await page.locator('.member-visibility').count(), 0);
      assert.equal(await page.locator('.member-solves a[href="#problem-P047"]').count(), 0);
      await page.getByRole('button', { name: 'Show all' }).click();
      await page.locator('.member-solves a[href="#problem-P047"]').click();
      await page.locator('.lesson-title').waitFor();
      await page.goBack();
      await page.locator('.rating-chart svg').waitFor();
      await page.locator('.member-solves a[href="#problem-P047"]').waitFor();
    },
    'dark',
  );
  await visit(peer, 'zh', 390, '#practice', 'member-hidden', async page => {
    await page.getByRole('link', { name: '我的主页' }).click();
    await page.locator('.member-solves').waitFor();
    assert.equal(new URL(page.url()).hash, memberHash);
    await page.getByRole('checkbox', { name: '公开已通过的内置题和专题进度' }).uncheck();
    await page.locator('.member-visibility [role="status"]', { hasText: '未公开' }).waitFor();
    assert.equal(await page.locator('.member-practice').count(), 0);
  });
  await visit(undefined, 'zh', 390, memberHash, 'member-guest', async page => {
    await page.locator('.rating-chart svg').waitFor();
    await page.getByRole('link', { name: '登录后关注' }).waitFor();
    assert.equal(await page.locator('.member-practice, .member-visibility').count(), 0);
  });
  await visit(bob, 'zh', 1440, memberHash, 'following-feed', async page => {
    await page.getByRole('button', { name: '关注', exact: true }).click();
    await page.getByRole('button', { name: '取消关注', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: '取消关注', exact: true }).waitFor();
    await page.getByRole('link', { name: '关注', exact: true }).click();
    await page.locator('.following-event a[href="#practice-contest-C1"]').waitFor();
    assert.equal(await page.locator('.following-event a[href^="#problem-P033-d"]').count(), 0);
    assert.equal(await page.locator('.following-event .rating-up').innerText(), '+32');
  });
  await visit(peer, 'zh', 1440, '#practice-following', 'following-solutions', async page => {
    const solution = page.locator('.following-event a[href^="#problem-P033-d"]');
    await solution.waitFor();
    assert.doesNotMatch(await page.locator('.following').innerText(), /展开末项|Nat.mul_comm|example.org/u);
    await page.locator('.following-filters').getByText('题解', { exact: true }).click();
    assert.equal(await page.locator('.following-event').count(), 1);
    await solution.click();
    await page.locator('.solution-post[open] .discussion-post:focus').waitFor();
    await page.goBack();
    await solution.waitFor();
  });
  await visit(bob, 'zh', 390, '#practice-following', 'following-empty', async page => {
    await page.getByRole('button', { name: '取消关注 peer' }).click();
    await page.getByText('还没有关注任何成员。').waitFor();
    assert.equal(await page.locator('.following-event, .following-person, .rating-board').count(), 0);
  });
  await visit(undefined, 'en', 320, '#practice-following', 'following-guest', async page => {
    const link = await page.getByRole('link', { name: 'Sign in to see your feed' }).getAttribute('href');
    assert.match(decodeURIComponent(link!), /#practice-following/u);
    assert.equal(await page.locator('.following-person, .rating-board').count(), 0);
  });
  await visit(
    peer,
    'en',
    320,
    '#practice-hosted',
    'hosted-form',
    async page => {
      await page.getByRole('button', { name: 'Host a contest' }).click();
      await page.getByLabel('Contest title').fill('Algebra practice');
      await page.locator('.hosted-schedule select').selectOption('private');
      await page.getByLabel('Invitee handles').fill('bob');
      await page.getByLabel('Find problems').fill('P033');
      await page.locator('.hosted-picker input').check();
      await page.getByLabel('Find problems').fill('P034');
      await page.getByRole('button', { name: 'Remove P033' }).waitFor();
    },
    'dark',
  );
  let hostedHash = '';
  await visit(peer, 'zh', 1440, '#practice-contests', 'hosted-invitation', async page => {
    await page.getByRole('link', { name: '自办赛', exact: true }).click();
    await page.getByRole('button', { name: '创建比赛' }).click();
    await page.getByLabel('比赛名称').fill('代数训练赛');
    await page.locator('.hosted-schedule select').selectOption('private');
    await page.getByLabel('受邀成员的公开名称').fill('bob');
    for (const task of ['P033', 'P034']) {
      await page.getByLabel('搜索题库').fill(task);
      await page.locator('.hosted-picker input').check();
    }
    await page.getByLabel(/确认排期后/u).check();
    await page.getByRole('button', { name: '确认创建' }).click();
    await page.getByText('已邀请 · bob').waitFor();
    hostedHash = new URL(page.url()).hash;
    assert.match(hostedHash, /^#practice-contest-H[a-f0-9]{16}$/u);
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await page.getByRole('button', { name: '复制比赛链接' }).click();
    await page.getByText('链接已复制', { exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      `${origin}/community.html?lang=zh${hostedHash}`,
    );
    assert.equal(await page.locator('.contest-problems').count(), 0);
  });
  const hostedPath = `/api/community/contests/${hostedHash.split('-').at(-1)}`;
  assert.equal((await api(hostedPath)).status, 404);
  assert.equal((await api(hostedPath, admin)).status, 404);
  await visit(bob, 'zh', 390, '#practice-inbox', 'hosted-register', async page => {
    await page.locator('.inbox-row a', { hasText: '邀请你参赛' }).click();
    await page.getByRole('button', { name: '报名参赛' }).click();
    await page.getByRole('button', { name: '取消报名' }).click();
    await page.getByRole('button', { name: '报名参赛' }).click();
    await page.getByRole('button', { name: '取消报名' }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: '取消报名' }).waitFor();
  });
  await visit(peer, 'zh', 1440, hostedHash, 'hosted-edit', async page => {
    await page.locator('.hosted-management .lesson-meta', { hasText: 'bob' }).waitFor();
    await page.getByRole('button', { name: '修改赛程' }).click();
    await page.getByLabel('时长（分钟）').fill('75');
    await page.getByRole('button', { name: '保存赛程' }).click();
    await page.locator('.contest-head time', { hasText: '75 分钟' }).waitFor();
    await page.getByRole('button', { name: '修改赛程' }).click();
    await page.getByLabel('比赛名称').waitFor();
  });
  const hostedRound = await (await api(hostedPath, bob)).json();
  const beforeHosted = await (await api('/api/community/ratings')).json();
  try {
    Date.now = () => Date.parse(hostedRound.startsAt) + 120000;
    await visit(bob, 'zh', 390, '#practice-hosted', 'hosted-live', async page => {
      await page.getByRole('button', { name: '受邀参赛' }).click();
      await page.locator('.contest-row', { hasText: '代数训练赛' }).click();
      await page.locator('.contest-problems .contest-row').first().click();
      await page.getByLabel('我的证明').fill(practiceProofs.P033!);
      const submitted = page.waitForResponse(
        response => new URL(response.url()).pathname === `${hostedPath}/submissions`,
      );
      await page.getByRole('button', { name: '提交赛题' }).click();
      assert.equal((await submitted).status(), 202);
      await page.getByRole('link', { name: '赛题与排名' }).click();
      await page.locator('.lesson-standings tr.is-mine td:last-child', { hasText: /^2$/u }).waitFor();
      assert.equal(await page.locator('.contest-problems a').count(), 2);
    });
    Date.now = () => Date.parse(hostedRound.endsAt);
    await visit(peer, 'zh', 1440, hostedHash, 'hosted-final', async page => {
      await page.getByRole('heading', { name: '最终排名' }).waitFor();
      assert.deepEqual(await page.locator('.lesson-standings tbody td').allTextContents(), ['#1', 'bob', '1', '2']);
      assert.equal(await page.locator('.virtual-entry').count(), 0);
      assert.deepEqual(await page.locator('.hosted-results tbody tr').first().locator('td').allTextContents(), [
        '1',
        '1 / 1',
        '2',
      ]);
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: '导出成绩 CSV' }).click();
      const file = await download;
      assert.equal(file.suggestedFilename(), `${hostedRound.id}-standings.csv`);
      assert.match(await fs.promises.readFile(await file.path(), 'utf8'), /"1","bob","1","2"/u);
    });
    await visit(
      bob,
      'en',
      320,
      hostedHash,
      'hosted-stats',
      async page => {
        await page.getByRole('heading', { name: 'Problem statistics' }).waitFor();
        assert.equal(await page.getByRole('button', { name: 'Export CSV' }).count(), 0);
      },
      'dark',
    );
    assert.deepEqual(await (await api('/api/community/ratings')).json(), beforeHosted);
  } finally {
    Date.now = realNow;
  }
  let groupHash = '';
  await visit(peer, 'zh', 1440, '#practice-groups', 'groups-create', async page => {
    await page.getByLabel('小组名称').fill('代数研习社');
    await page.getByRole('button', { name: '创建小组' }).click();
    await page.getByRole('heading', { name: '代数研习社' }).waitFor();
    groupHash = new URL(page.url()).hash;
    for (const name of ['bob', 'host']) {
      await page.getByLabel('邀请成员').fill(name);
      await page.getByRole('button', { name: '邀请', exact: true }).click();
      await page.locator('.group-line', { hasText: name }).getByRole('button', { name: '撤回邀请' }).waitFor();
    }
    await page.getByRole('button', { name: '新建组内题单' }).click();
    await page.getByLabel('题单名称').fill('等比和与平方和');
    for (const task of ['P033', 'P034']) {
      await page.getByLabel('搜索题库').fill(task);
      await page.locator('.hosted-picker input').check();
    }
    await page.getByRole('button', { name: '发布题单' }).click();
    await page.locator('.group-sheet a[href="#problem-P034"]').waitFor();
  });
  await visit(bob, 'zh', 390, '#practice-inbox', 'groups-joined', async page => {
    await page.locator('.inbox-row a', { hasText: '邀请你加入小组' }).click();
    await page.getByRole('button', { name: '接受邀请' }).click();
    await page.getByLabel('向组内分享题单通过总数').click();
    await page.locator('.group-rank', { hasText: 'bob' }).waitFor();
    assert.equal(await page.locator('.group-invite').count(), 0);
  });
  await visit(
    admin,
    'en',
    320,
    '#practice-groups',
    'groups-mobile',
    async page => {
      await page.getByRole('button', { name: 'Accept invitation' }).click();
      await page.locator('.group-sheet').waitFor();
      await page.locator('.group-rank', { hasText: 'bob' }).waitFor();
    },
    'dark',
  );
  await visit(peer, 'zh', 1440, groupHash, 'groups-match', async page => {
    await page.getByRole('button', { name: '安排团队赛' }).click();
    const selects = page.locator('.group-match select');
    await selects.first().selectOption('A');
    await selects.last().selectOption('B');
    await page.getByLabel(/确认分队/u).check();
    await page.getByRole('button', { name: '确认排赛' }).click();
    await page.locator('.group-rosters', { hasText: 'bob' }).waitFor();
    await page.locator('.group-rosters', { hasText: 'host' }).waitFor();
  });
  await visit(bob, 'zh', 1440, '#research-open-goldbach', 'research-desk', async page => {
    const desk = page.locator('.research-desk');
    const prerequisites = (id: string) => desk.getByRole('group', { name: `${id} 的前置引理` });
    await prerequisites('L104').waitFor();
    assert.equal(await desk.locator('.lemma-work').count(), 0);
    assert.deepEqual(await prerequisites('L104').locator('code').allTextContents(), ['L101', 'L102', 'L103']);
    assert.deepEqual(await prerequisites('L107').locator('code').allTextContents(), ['L101', 'L105', 'L106']);
    await prerequisites('L104').getByRole('link', { name: /L101/u }).click();
    await desk.locator('.lemma-work[aria-label="L101"]').waitFor();
    const proof = desk.getByLabel('引理证明');
    await desk.locator('.desk-submit summary').click();
    const template = await proof.inputValue();
    const draft = `${template}unfold Positivity`;
    await proof.fill(draft);
    await prerequisites('L107').getByRole('link', { name: /L106/u }).click();
    await desk.locator('.lemma-work[aria-label="L106"] .desk-submit summary').click();
    assert.notEqual(await proof.inputValue(), draft);
    await prerequisites('L107').getByRole('link', { name: /L101/u }).click();
    await page.waitForURL(url => url.hash === '#research-open-goldbach@lemma-l101');
    await page.reload();
    await desk.locator('.lemma-work[aria-label="L101"] .desk-submit summary').click();
    assert.equal(await proof.inputValue(), draft);
    page.once('dialog', dialog => void dialog.accept());
    await desk.getByRole('button', { name: '恢复模板' }).click();
    assert.equal(await proof.inputValue(), template);
    await desk.locator('.desk-submit summary').click();
    await desk.getByRole('button', { name: '认领引理' }).click();
    await desk.locator('.lemma-work[aria-label="L101"]').getByRole('button', { name: '续期认领' }).waitFor();
    await page.waitForURL(url => url.hash === '#research-open-goldbach@lemma-l101');
    await desk.getByRole('button', { name: '释放认领' }).click();
    await desk.getByRole('button', { name: '认领引理' }).waitFor();
    await desk.locator('.desk-node[href$="@lemma-l104"]').click();
    await desk.locator('.lemma-work[aria-label="L104"]').waitFor();
    assert.equal(await desk.locator('.desk-route').count(), 2);
    assert.equal(await desk.locator('.desk-relations a').count(), 3);
    await desk.getByRole('button', { name: '认领引理' }).click();
    await desk.getByRole('button', { name: '续期认领' }).waitFor();
    await page.reload();
    await desk.getByRole('button', { name: '续期认领' }).waitFor();
    await desk.getByRole('button', { name: '搜索与筛选' }).click();
    await desk.getByLabel('引理状态').selectOption('mine');
    assert.equal(await desk.locator('.desk-node').count(), 1);
    await desk.getByRole('button', { name: '释放认领' }).click();
    await desk.getByRole('button', { name: '认领引理' }).waitFor();
    await desk.getByLabel('引理状态').selectOption('all');
    await desk.locator('.desk-relations a').first().click();
    await desk.locator('.lemma-work[aria-label="L101"]').waitFor();
    await desk.getByRole('button', { name: '讨论这条引理' }).click();
    await page.locator('.proof-room').getByText('L101 · 引理讨论').waitFor();
  });
  let stepLink = '';
  let gapLink = '';
  await visit(bob, 'zh', 1440, '#research', 'proof-route', async page => {
    await page.locator('.proof-feature').click();
    await page.getByRole('heading', { name: '强哥德巴赫猜想' }).waitFor();
    const room = page.locator('.proof-room');
    await room.getByText('0 人参与 · 0 条路线 · 0 条贡献').waitFor();
    await room.getByRole('button', { name: '从这里发起' }).first().click();
    assert.match(await room.getByLabel('路线标题').inputValue(), /圆法/u);
    await room.getByLabel('推导或问题').fill('先讨论 $R(N)$ 的积分表示。');
    await room.getByRole('button', { name: '预览公式' }).click();
    await room.locator('.research-preview .katex').waitFor();
    await room.getByRole('button', { name: '公开发布' }).click();
    await room.locator('.proof-step[aria-current] .proof-author').getByText('bob').waitFor();
    stepLink = new URL(page.url()).hash;
    assert.match(stepLink, /^#research-open-goldbach@s[a-f0-9]{16}$/u);
  });
  await visit(peer, 'zh', 390, stepLink, 'proof-gap', async page => {
    const room = page.locator('.proof-room');
    await room.getByRole('button', { name: '评议 #1' }).click();
    await room.getByRole('radio', { name: '缺少条件' }).check();
    const reasoning = room.getByLabel('评议理由');
    await reasoning.fill('需要说明对 $N$ 的一致性。');
    await room.getByRole('button', { name: '发布评议' }).click();
    await room.locator('.step-reviews article .katex').waitFor();
    await page.reload();
    await room.getByRole('button', { name: '修改评议' }).click();
    assert.equal(await reasoning.inputValue(), '需要说明对 $N$ 的一致性。');
    await room.getByRole('radio', { name: '推导成立' }).check();
    await reasoning.fill('积分表示本身可由正交性得到。');
    await room.getByRole('button', { name: '发布评议' }).click();
    await room.getByText('积分表示本身可由正交性得到。').waitFor();
    assert.equal(await room.locator('.step-reviews article').count(), 1);
    await room.getByRole('button', { name: '指出缺口' }).click();
    assert.equal(await room.getByLabel('贡献类型').inputValue(), 'gap');
    await room.getByLabel('推导或问题').fill('这里的次弧估计对每个偶数都成立吗？');
    await room.getByRole('button', { name: '公开发布' }).click();
    await room.getByText('2 人参与 · 1 条路线 · 2 条贡献').waitFor();
    await room.locator('.proof-step[data-kind="gap"][aria-current]').waitFor();
    gapLink = (await room.getByRole('link', { name: '查看缺口讨论' }).getAttribute('href')) ?? '';
    assert.match(gapLink, /^#research-open-goldbach@gap-s[a-f0-9]{16}$/u);
    await page.reload();
    await room.locator('.proof-step[aria-current]').getByText('论证缺口').waitFor();
    await room.locator('.is-reply .proof-byline a').last().click();
    await page.waitForURL(url => url.hash === stepLink);
    await room.locator('.proof-step[aria-current] .katex').waitFor();
  });
  await visit(
    undefined,
    'en',
    320,
    stepLink,
    'proof-reader',
    async page => {
      const room = page.locator('.proof-room');
      await room.getByText('2 contributors · 1 approach · 2 contributions').waitFor();
      await room.getByRole('link', { name: 'Sign in to contribute' }).waitFor();
      assert.equal(await room.locator('form, button:has-text("Withdraw")').count(), 0);
      await page.goto(`${origin}/community.html?lang=en#research-open-twin-primes`);
      await room.getByText('0 contributors · 0 approaches · 0 contributions').waitFor();
      assert.equal(await room.locator('.proof-step').count(), 0);
    },
    'dark',
  );
  await visit(bob, 'zh', 1440, '#research-open-goldbach@gaps', 'proof-gap-discussion', async page => {
    await page.getByRole('link', { name: '查看讨论 · 0 条回应' }).click();
    await page.waitForURL(url => url.hash === gapLink);
    await page.locator('.gap-context .katex').waitFor();
    const reviews = page.locator('.gap-thread > .step-reviews');
    await reviews.locator('summary').click();
    await reviews.getByText('积分表示本身可由正交性得到。').waitFor();
    assert.equal(await reviews.getByRole('button').count(), 0);
    await page.locator('.gap-question').getByText('这里的次弧估计对每个偶数都成立吗？').waitFor();
    const respond = async (kind: string, text: string) => {
      await page.getByRole('button', { name: '回应缺口' }).click();
      await page.getByLabel('贡献类型').selectOption(kind);
      await page.getByLabel('推导或问题').fill(text);
      await page.getByRole('button', { name: '公开发布' }).click();
      await page.locator('.gap-responses .proof-step').getByText(text).waitFor();
    };
    await respond('gap', '仅有均方界能排除所有例外吗？');
    assert.equal(new URL(page.url()).hash, gapLink);
    await page.getByRole('link', { name: '查看缺口讨论' }).click();
    await page.locator('.gap-context').getByText('这里的次弧估计对每个偶数都成立吗？').waitFor();
    await respond('step', '均方界还需要配合逐点估计。');
    await page.goBack();
    await page.waitForURL(url => url.hash === gapLink);
    await page.getByRole('heading', { name: '直接回应 1' }).waitFor();
    assert.equal(await page.getByText('均方界还需要配合逐点估计。').count(), 0);
    await page.getByRole('link', { name: '全部缺口' }).click();
    await page.getByRole('button', { name: '已有回应 2', pressed: true }).waitFor();
    await page.locator(`.gap-entry a[href="${gapLink}"]`).click();
    await page.reload();
    await page.getByRole('heading', { name: '直接回应 1' }).waitFor();
  });
  await visit(
    undefined,
    'en',
    320,
    gapLink,
    'proof-gap-reader',
    async page => {
      const signIn = await page.getByRole('link', { name: 'Sign in to reply' }).getAttribute('href');
      assert.equal(new URL(signIn!, origin).searchParams.get('returnTo'), `/community.html?lang=en${gapLink}`);
      assert.equal(await page.locator('.proof-step').count(), 1);
      assert.equal(await page.locator('.proof-editor').count(), 0);
    },
    'dark',
  );
  await visit(peer, 'zh', 1440, '#research-open-goldbach', 'proof-review-map', async page => {
    await page.locator('.desk-reviews').click();
    const map = page.locator('.review-map');
    const reading = map.locator('.review-reading');
    await map.locator('.review-index a').nth(1).waitFor();
    assert.equal(await map.locator('.review-index a').count(), 2);
    await map.locator('.review-banner a[href$="-pending"]').click();
    await reading.getByText('均方界还需要配合逐点估计。').waitFor();
    await reading.getByRole('button', { name: '评议 #4' }).click();
    await reading.getByRole('radio', { name: '缺少条件' }).check();
    await reading.getByLabel('评议理由').fill('还需给出逐点界的有效范围。');
    await reading.getByRole('button', { name: '发布评议' }).click();
    await reading.getByText('此步骤已不在当前筛选中。').waitFor();
    await map.locator('.review-banner a[href$="-disputed"]').click();
    await map.locator('.review-index a[data-status="disputed"]').click();
    await page.waitForURL(url => /@reviews-disputed-s[a-f0-9]{16}$/u.test(url.hash));
    await page.reload();
    await reading.getByText('还需给出逐点界的有效范围。').waitFor();
    assert.equal(await map.locator('.review-index a').count(), 1);
    await map.locator('.review-banner a[href$="-supported"]').click();
    await reading.getByText('积分表示本身可由正交性得到。').waitFor();
    await reading.locator(`a[href="${gapLink}"]`).click();
    await page.getByRole('heading', { name: '直接回应 1' }).waitFor();
    await page.goBack();
    await reading.locator(`a[href="${stepLink}"]`).waitFor();
  });
  await visit(undefined, 'zh', 390, '#research-open-goldbach@atlas', 'proof-priorities', async page => {
    await page.getByRole('link', { name: '查看关键瓶颈' }).click();
    const detail = page.locator('.priority-detail');
    await detail.getByText('还需给出逐点界的有效范围。').waitFor();
    await page.locator('.priority-index a').click();
    await page.waitForURL(url => /@atlas-bottlenecks-s[a-f0-9]{16}$/u.test(url.hash));
    await page.reload();
    await detail.locator('summary').click();
    await detail.getByText('均方界还需要配合逐点估计。').waitFor();
    await detail.getByRole('link', { name: '查看完整评议' }).click();
    await page.locator('.review-reading').getByText('还需给出逐点界的有效范围。').waitFor();
    await page.goBack();
    await detail.getByText('还需给出逐点界的有效范围。').waitFor();
  });
  let revisionLink = '';
  await visit(bob, 'zh', 390, '#research-open-goldbach@reviews-disputed', 'proof-revise', async page => {
    const reading = page.locator('.review-reading');
    await reading.getByRole('button', { name: '修订推导' }).click();
    const argument = reading.getByLabel('新版推导');
    assert.equal(await argument.inputValue(), '均方界还需要配合逐点估计。');
    await reading.getByLabel('修订说明').fill('补充逐点界的适用范围。');
    const publish = reading.getByRole('button', { name: '发布新版' });
    assert.equal(await publish.isDisabled(), true);
    const picker = reading.locator('.premise-picker');
    await picker.locator('summary').click();
    await picker.getByRole('searchbox').fill('#1');
    await picker.getByRole('checkbox', { name: /#1/u }).check();
    await argument.fill('仅对 $N > N_0$ 的偶数要求逐点估计。');
    await publish.click();
    await reading.locator('.proof-versions nav a[aria-current]').getByText('待评议').waitFor();
    revisionLink = new URL(page.url()).hash;
    assert.match(revisionLink, /^#research-open-goldbach@reviews-s[a-f0-9]{16}$/u);
    assert.equal(await page.locator('.review-index a').count(), 2);
    assert.equal(await page.locator('.review-banner a[href$="-disputed"] strong').innerText(), '0');
    await reading.locator('.proof-flow a').getByText('#1').waitFor();
    await reading.getByText('对照上一版及评议').click();
    await reading.locator('.revision-opinion').getByText('还需给出逐点界的有效范围。').waitFor();
    await reading.locator('.proof-versions nav a').first().click();
    await reading.locator('.step-reviews').getByText('还需给出逐点界的有效范围。').waitFor();
    assert.equal(await reading.getByRole('button', { name: '修订推导' }).count(), 0);
  });
  await visit(peer, 'zh', 1440, revisionLink, 'proof-review-revision', async page => {
    const reading = page.locator('.review-reading');
    await reading.locator('.revision-note').getByText('补充逐点界的适用范围。').waitFor();
    await reading.getByRole('button', { name: '评议 #5' }).click();
    await reading.getByRole('radio', { name: '推导成立' }).check();
    await reading.getByLabel('评议理由').fill('新版已经明确限定了范围。');
    await reading.getByRole('button', { name: '发布评议' }).click();
    await reading.locator('.review-meta [data-status="supported"]').waitFor();
    await page.reload();
    await reading.locator('.step-reviews').getByText('新版已经明确限定了范围。').waitFor();
    await reading.locator('.proof-flow a').filter({ hasText: '#1' }).click();
    await reading.locator('.proof-flow a').filter({ hasText: '#5' }).click();
    await page.waitForURL(url => url.hash === revisionLink);
    await reading.locator('.proof-versions nav a').first().click();
    await reading.locator('.step-reviews').getByText('还需给出逐点界的有效范围。').waitFor();
    assert.equal(await reading.getByRole('button', { name: '修改评议' }).count(), 0);
  });
  await visit(undefined, 'zh', 390, '#research-open-goldbach', 'proof-atlas', async page => {
    await page.getByRole('link', { name: '全题证明图谱', exact: true }).click();
    await page.getByRole('link', { name: '查看关键瓶颈' }).click();
    await page.getByRole('link', { name: '查看待评议推导' }).waitFor();
    await page.goBack();
    const panel = page.locator('.atlas-detail');
    await page.locator('.atlas-node').filter({ hasText: '#5' }).click();
    await page.waitForURL(url => url.hash === revisionLink.replace('@reviews-', '@atlas-'));
    await page.reload();
    await panel.locator('.atlas-links a').filter({ hasText: '#1' }).click();
    await panel.locator('.atlas-links a').filter({ hasText: '#5' }).waitFor();
    assert.equal(await page.locator('.atlas-node').count(), 4);
    assert.equal(await page.locator('.atlas-sheet > svg > path').count(), 1);
    await page.locator('.atlas-banner a[href$="-gaps"]').click();
    await panel.getByText('暂无匹配节点。', { exact: false }).waitFor();
    await page.locator('.atlas-node').filter({ hasText: '#2' }).click();
    await panel.locator('.atlas-open').click();
    await page.waitForURL(url => url.hash === gapLink);
    await page.goBack();
    await panel.locator('.atlas-open').waitFor();
  });
  const checks = '#research-open-goldbach@atlas-bottlenecks';
  const checkQuestion = '检查次弧估计中的常数能否统一选取。';
  const checkResult = '固定截断参数后，常数仍依赖于截断参数。';
  await visit(peer, 'zh', 1440, revisionLink, 'check-question', async page => {
    const reading = page.locator('.review-reading');
    await reading.getByRole('button', { name: '修改评议' }).click();
    await reading.getByRole('radio', { name: '缺少条件' }).check();
    await reading.getByLabel('评议理由').fill('常数依赖于参数。');
    await reading.getByRole('button', { name: '发布评议' }).click();
    await reading.getByText('常数依赖于参数。', { exact: true }).waitFor();
  });
  await visit(bob, 'zh', 390, checks, 'check-request', async page => {
    await page.getByRole('button', { name: '发起协作复核' }).click();
    await page.getByLabel('需要复核的问题').fill(checkQuestion);
    await page.getByRole('button', { name: '发布复核邀请' }).click();
    await page.locator('.check-panel').getByText(checkQuestion).waitFor();
    assert.equal(await page.getByRole('button', { name: '认领复核' }).count(), 0);
  });
  await visit(undefined, 'en', 320, checks, 'check-reader', async page => {
    const panel = page.locator('.check-panel');
    await panel.getByText(checkQuestion).waitFor();
    const signIn = await panel.getByRole('link', { name: 'Sign in to participate' }).getAttribute('href');
    const step = revisionLink.slice(revisionLink.lastIndexOf('-') + 1);
    assert.equal(new URL(signIn!, origin).searchParams.get('returnTo'), `/community.html?lang=en${checks}-${step}`);
    assert.equal(await panel.locator('form').count(), 0);
  });
  await visit(peer, 'zh', 390, checks, 'check-claim', async page => {
    await page.getByRole('button', { name: '认领复核' }).click();
    await page.getByRole('button', { name: '退出复核' }).click();
    await page.getByRole('button', { name: '认领复核' }).click();
    await page.getByText('我已认领').waitFor();
    await page.reload();
    await page.getByRole('button', { name: '写独立论证' }).click();
    await page.getByLabel('贡献类型').selectOption('lemma');
    await page.getByLabel('推导或问题').fill(checkResult);
    await page.getByRole('button', { name: '提交独立论证' }).click();
    await page.locator('.proof-step').getByText(checkResult).waitFor();
  });
  await visit(bob, 'zh', 1440, checks, 'check-close', async page => {
    const result = page.getByRole('link', { name: /阅读独立论证/u });
    const href = await result.getAttribute('href');
    await result.click();
    await page.locator('.proof-step').getByText(checkResult).waitFor();
    await page.goBack();
    await page.getByRole('button', { name: '结束邀请' }).click();
    await page.getByRole('button', { name: '确认结束' }).click();
    await page.getByRole('button', { name: '发起协作复核' }).waitFor();
    await page.goto(new URL(href!, page.url()).href);
    await page.locator('.proof-step').getByText(checkResult).waitFor();
  });
  await visit(undefined, 'zh', 390, '#research-open-goldbach@atlas', 'proof-history', async page => {
    await page.getByRole('link', { name: '研究进展时间线' }).click();
    const history = page.locator('.proof-history');
    const stream = history.locator('.history-stream');
    await stream.getByText(checkResult).waitFor();
    assert.equal(await stream.getByText(checkQuestion).count(), 0);
    await history.getByRole('link', { name: /协作复核/u }).click();
    await stream.getByText(checkResult).waitFor();
    assert.equal(await stream.locator('article').count(), 1);
    await history.getByLabel('按证明路线筛选').selectOption({ index: 1 });
    await history.getByRole('link', { name: /从最早读起/u }).click();
    await page.waitForURL(url => /@timeline-checks-oldest-s[a-f0-9]{16}$/u.test(url.hash));
    await page.reload();
    await stream.getByText(checkResult).waitFor();
    await history.getByRole('link', { name: /作者修订/u }).click();
    await stream.locator('summary').click();
    await stream.locator('.katex').first().waitFor();
    await stream.getByRole('link', { name: '前版 #4' }).click();
    await page.locator('.review-reading').getByText('还需给出逐点界的有效范围。').waitFor();
    await page.goBack();
    await history.getByRole('link', { name: /缺口与评议/u }).click();
    await stream.getByText('还需给出逐点界的有效范围。').waitFor();
  });
  await visit(undefined, 'zh', 390, '', 'research-guest', async page => {
    await page.getByRole('tab', { name: '研究', selected: true }).waitFor();
    await page.locator('.research-row .katex').first().waitFor();
    const rows = page.locator('.research-row');
    assert.equal(await rows.count(), 10);
    await page.getByRole('button', { name: '下一页' }).click();
    await page.getByText('2 / 21', { exact: true }).waitFor();
    await rows.first().click();
    await page.getByRole('link', { name: '开放问题' }).click();
    await page.getByText('2 / 21', { exact: true }).waitFor();
    const search = page.getByLabel('搜索开放问题');
    const timelineFilter = page.getByLabel('有文献进展');
    await search.fill('Dimitrov 1912.12545');
    await timelineFilter.check();
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-lehmer');
    await search.fill('');
    await timelineFilter.uncheck();
    await page.getByLabel('研究领域').selectOption('convex');
    assert.equal(await rows.count(), 6);
    await timelineFilter.check();
    await search.fill('Lassak 2407.10314');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-illumination-pairs');
    await search.fill('');
    await timelineFilter.uncheck();
    await page.getByLabel('研究领域').selectOption('probability');
    assert.equal(await rows.count(), 10);
    await timelineFilter.check();
    assert.equal(await rows.count(), 6);
    await search.fill('二维首次通过渗流');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-fpp-variance-upper',
      '#research-open-fpp-wandering',
    ]);
    await search.fill('math/0204277');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-saw-count-exponent',
      '#research-open-saw-displacement',
      '#research-open-saw-polynomial',
    ]);
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('');
    await page.getByText('1 / 10', { exact: true }).waitFor();
    await page.getByLabel('研究领域').selectOption('commutative');
    await search.fill('Schwarcz 2606.16543');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-clutter-replication');
    await search.fill('2612.03012');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-symbolic-ordinary',
      '#research-open-symbolic-positive',
      '#research-open-symbolic-radical',
    ]);
    await page.getByLabel('研究领域').selectOption('algebraic');
    await search.fill('Malara 2610.08335');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-symbolic-point-ordinary');
    await search.fill('Moreno 2408.05466');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-rational-linear',
      '#research-open-rational-quadratic',
    ]);
    await search.fill('Bauer 1101.4363');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-seshadri-point',
      '#research-open-weighted-linear',
      '#research-open-weighted-quadratic',
    ]);
    await search.fill('Jacob 2601.21958');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-hirzebruch-curves',
      '#research-open-hirzebruch-nef',
    ]);
    await search.fill('Fontanari 1012.4989');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-negativity-exceptional',
      '#research-open-negativity-unit',
    ]);
    await search.fill('Bruce 2610.41931');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-shgh-ten-uniform',
      '#research-open-shgh-uniform',
    ]);
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('dynamics');
    await search.fill('Sarnak 2608.26976');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-sarnak');
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('approximation');
    assert.equal(await rows.count(), 7);
    await search.fill('2208.14359');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-cf-cube-root-two',
      '#research-open-cf-gauss-kuzmin',
      '#research-open-cf-khinchin',
    ]);
    await search.fill('Littlewood 2608.22078');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-littlewood-p-adic');
    await page.getByLabel('研究领域').selectOption('irrationality');
    await search.fill('0709.1560');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-borel-normality',
      '#research-open-sqrt-two-normality',
    ]);
    await search.fill('周期、权与维数');
    assert.equal(await rows.count(), 3);
    await search.fill('Zagier 1102.1310');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-mzv-dimension');
    await search.fill('狄利克雷 β 函数与 Catalan 常数');
    assert.equal(await rows.count(), 2);
    await search.fill('Eskandari 2609.26354');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-catalan-transcendence');
    await search.fill('从代数独立性到无理值计数');
    assert.equal(await rows.count(), 4);
    await search.fill('Davidson 2612.06858');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-odd-zeta-irrational');
    await search.fill('超越数论');
    assert.equal(await rows.count(), 4);
    await search.fill('Waldschmidt math/0312440');
    assert.deepEqual(await rows.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-e-pi-independence',
      '#research-open-four-exponentials',
      '#research-open-logarithm-independence',
      '#research-open-schanuel',
    ]);
    await search.fill('2611.11404');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-schanuel');
    await page.getByLabel('研究领域').selectOption('');
    await search.fill('Mandelbrot 集与参数射线');
    assert.equal(await rows.count(), 3);
    await search.fill('Jiang math/9508212');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-mandelbrot-mlc');
    await search.fill('  GEOMETRIC   group theory  ');
    assert.equal(await rows.count(), 3);
    await search.fill('等差数列中的最小素数');
    assert.equal(await rows.count(), 2);
    await search.fill('Bruna 2603.25612');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-least-prime-exponent');
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('geometricGroup');
    assert.equal(await rows.count(), 3);
    await search.fill('2611.13458');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('href'), '#research-open-surface-subgroup');
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('topology');
    assert.equal(await rows.count(), 3);
    await page.getByLabel('研究领域').selectOption('');
    await search.fill('丢番图猜想与有理点');
    assert.equal(await rows.count(), 3);
    await search.fill('极小模型纲领');
    assert.equal(await rows.count(), 3);
    await search.fill('代数循环与动机');
    assert.equal(await rows.count(), 4);
    await search.fill('Langlands');
    assert.equal(await rows.count(), 3);
    await search.fill('黎曼 ζ 函数');
    assert.equal(await rows.count(), 4);
    await search.fill('Rampazzo');
    assert.equal(await rows.count(), 1);
    await rows.first().click();
    const timeline = page.locator('.research-literature');
    await timeline.getByText('相关命题的反例').waitFor();
    assert.deepEqual(await timeline.locator('time').allTextContents(), ['2017-10', '2024-10', '2026-12']);
    await timeline.getByText(/不是 K 等价方向的反例/u).waitFor();
    assert.equal(await timeline.locator('a[href="https://arxiv.org/abs/2612.01502"]').count(), 1);
    assert.equal(await timeline.getByRole('link', { name: '登录后引用' }).count(), 3);
    await page.locator('.research-paper a[href="#research"]').click();
    assert.ok(await timelineFilter.isChecked());
    await search.fill('#5');
    await page.getByRole('button', { name: '清除筛选' }).click();
    assert.ok(!(await timelineFilter.isChecked()));
    await search.fill('素数间距与元组');
    assert.equal(await rows.count(), 5);
    await page.getByRole('link', { name: '素数间距与元组' }).click();
    await page.locator('.research-topic .katex').first().waitFor();
    const reading = await page
      .locator('.topic-sources a')
      .evaluateAll(links => links.map(link => link.getAttribute('href')));
    assert.equal(reading.length, 4);
    assert.equal(new Set(reading).size, reading.length);
    await page.locator('.research-row[href="#research-open-prime-tuples-asymptotic"]').click();
    await page.locator('.research-paper .katex-display').waitFor();
    await page.locator('.research-relations a[href="#research-open-prime-tuples"]').click();
    await page.locator('.research-paper a[href="#research-topic-prime-gaps"]').click();
    await page.locator('.research-topic a[href="#research"]').click();
    assert.equal(await search.inputValue(), '素数间距与元组');
    assert.equal(await rows.count(), 5);
    await search.fill('#5');
    await page.locator('.research-row[href="#research-open-erdos-5"]').waitFor();
    assert.equal(await rows.count(), 1);
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('geometry');
    await search.fill('Guth');
    await page.getByRole('link', { name: '平面不同距离问题的尖锐下界' }).click();
    await page.locator('.research-paper .katex-display').waitFor();
    assert.equal(new URL(page.url()).hash, '#research-open-erdos-89');
    assert.equal(await page.getByText('Erdős Problems #89').getAttribute('href'), 'https://www.erdosproblems.com/89');
    await page.getByRole('link', { name: '开放问题' }).click();
    assert.equal(await search.inputValue(), 'Guth');
    assert.equal(await page.getByLabel('研究领域').inputValue(), 'geometry');
    await search.fill('Hodge');
    await page.getByRole('button', { name: '清除筛选' }).click();
    await rows.first().waitFor();
    await page.getByLabel('研究领域').selectOption('harmonic');
    await page.getByLabel('问题关系').selectOption('weaker');
    await search.fill('2610.05500');
    await page.locator('.research-row[href="#research-open-falconer-dimension"]').click();
    await page.locator('.research-relations a[href="#research-open-falconer-plane"]').click();
    await page.locator('.research-relations a[href="#research-open-falconer-pinned"]').click();
    await page.getByRole('heading', { name: '固定中心的平面距离集正测度问题' }).waitFor();
    await page.getByRole('link', { name: '开放问题' }).click();
    assert.equal(await page.getByLabel('问题关系').inputValue(), 'weaker');
    assert.equal(await rows.count(), 1);
    await search.fill('Hodge');
    await page.getByRole('button', { name: '清除筛选' }).click();
    await rows.first().waitFor();
    assert.equal(await page.getByLabel('问题关系').inputValue(), '');
    await page.getByLabel('研究领域').selectOption('representation');
    await page.getByLabel('问题关系').selectOption('stronger');
    await search.fill('2602.12623');
    assert.equal(await rows.count(), 1);
    await page.locator('.research-row[href="#research-open-foulkes-ideals"]').click();
    await page.locator('.research-relations a[href="#research-open-foulkes"]').click();
    await page.locator('.research-paper .katex-display').waitFor();
    await page.locator('.research-paper a[href="#research"]').click();
    await search.fill('');
    await page.getByLabel('研究领域').selectOption('geometricAnalysis');
    await page.getByLabel('问题关系').selectOption('weaker');
    assert.equal(await rows.count(), 1);
    await page.locator('.research-row[href="#research-open-chern-second-gap"]').click();
    await page.locator('.research-relations a[href="#research-open-chern-isoparametric"]').click();
    await page.locator('.research-paper a[href="#research-topic-minimal-hypersurfaces"]').click();
    await page.locator('.research-topic a[href="#research"]').click();
    assert.equal(await page.getByLabel('研究领域').inputValue(), 'geometricAnalysis');
    assert.equal(await page.locator('.group-create, .lesson-nav').count(), 0);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-geometric-groups', 'research-groups', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://doi.org/10.83295/tn77-jcgb"]').waitFor();
    await topic.locator('aside a[href="https://arxiv.org/abs/2612.02155"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 3);
    await topic.locator('a[href="#research-open-quasiconvex-surface"]').click();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    const targets = () =>
      graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
    assert.deepEqual(await targets(), ['#research-open-surface-subgroup', '#research-open-surface-nonzero-homology']);
    await graph.getByLabel('选定命题').selectOption('surface-nonzero-homology');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(await targets(), ['#research-open-surface-subgroup', '#research-open-quasiconvex-surface']);
  });
  await visit(undefined, 'zh', 320, '#research-topic-clutter-packing', 'research-clutter', async page => {
    const panel = page.locator('.packing-check');
    const results = panel.getByRole('status');
    const compute = panel.getByRole('button', { name: '计算打包与覆盖' });
    await results.getByText('ν = 1', { exact: true }).waitFor();
    await results.getByText('τ = 2', { exact: true }).waitFor();
    await results.locator('.katex').first().waitFor();
    const minors = panel.locator('.packing-minors');
    await minors.getByText('不满足打包性质', { exact: true }).waitFor();
    assert.equal(await panel.locator('.packing-all').count(), 0);
    await minors.getByText('删除 ∅ · 收缩 ∅', { exact: true }).waitFor();
    await panel.getByRole('button', { name: '三角锥超图' }).click();
    await minors.getByText('原超图（无权） · ν = 1 · τ = 1', { exact: true }).waitFor();
    await minors.getByText('删除 ∅ · 收缩 {4}', { exact: true }).waitFor();
    await minors.getByText('保留的边: {1, 2} · {2, 3} · {1, 3}', { exact: true }).waitFor();
    await minors.getByText(/最大不交边集 \(ν = 1\)/u).waitFor();
    await minors.getByText(/最小覆盖 \(τ = 2\)/u).waitFor();
    const lift = panel.locator('.packing-lift');
    const replay = lift.getByRole('button', { name: '填入权重并复算原图' });
    await lift.getByText('1 1 1 2', { exact: true }).waitFor();
    await lift.locator('.katex').first().waitFor();
    await lift.locator('summary').click();
    await replay.click();
    assert.equal(await panel.getByLabel('顶点权重').inputValue(), '1 1 1 2');
    await lift.getByText('原图复算一致：ν = 1，τ = 2。', { exact: true }).waitFor();
    await panel.getByLabel('边列表').fill('1 2 4\n2 3 4\n1 3 4\n1 5');
    await panel.getByLabel('顶点权重').fill('1 1 1 1 1');
    await compute.click();
    await replay.click();
    assert.equal(await panel.getByLabel('顶点权重').inputValue(), '1 1 1 2 0');
    await lift.getByText(/原图复算一致/u).waitFor();
    await panel.getByLabel('边列表').fill(['1 2', '2 3', '1 3'].map(edge => `${edge} 4 5 6 7 8 9 10 11 12`).join('\n'));
    await panel.getByLabel('顶点权重').fill('1 1 1 1 1 1 1 1 1 1 1 1');
    await compute.click();
    await replay.click();
    assert.equal(await panel.getByLabel('顶点权重').inputValue(), '1 1 1 2 2 2 2 2 2 2 2 2');
    await lift.getByText(/原图复算一致/u).waitFor();
    assert.equal(await lift.locator('.katex-error').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await panel.getByLabel('顶点权重').fill('1 1 2 2 2 2 2 2 2 2 2 2');
    await compute.click();
    await results.getByText(/总和不超过 18/u).waitFor();
    await panel.getByLabel('边列表').fill('1 2\n2 3');
    assert.equal(await results.textContent(), '');
    await panel.getByLabel('顶点权重').fill('2 2 0');
    await compute.click();
    await results.getByText('ν = 2', { exact: true }).waitFor();
    await results.getByText('τ = 2', { exact: true }).waitFor();
    assert.ok((await results.textContent())?.includes('1, 1'));
    await minors.getByText('满足打包性质', { exact: true }).waitFor();
    assert.equal(await lift.count(), 0);
    await minors.getByText(/已检查 22 组.*跳过 5 组/u).waitFor();
    assert.equal(await minors.getByText(/极小非打包子式/u).count(), 0);
    const allWeights = panel.locator('.packing-all');
    await allWeights.getByRole('button', { name: '核验全部权重' }).click();
    await allWeights.getByText(/核验通过/u).waitFor();
    assert.deepEqual(await allWeights.locator('li').allTextContents(), ['k = 1: 2', 'k = 2: 3']);
    await allWeights.locator('summary').click();
    await allWeights.locator('a[href="https://arxiv.org/abs/2606.16543"]').waitFor();
    await allWeights.locator('.katex').first().waitFor();
    assert.equal(await allWeights.locator('.katex-error').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await panel.getByLabel('边列表').fill('1 2\n2');
    assert.equal(await allWeights.count(), 0);
    await compute.click();
    await results.getByText(/边不能重复/u).waitFor();
    await page.locator('a[href="#research-open-clutter-tau-two"]').click();
    await page.locator('.research-paper .map-link').click();
    await page.locator('.map-step h4 a[href="#research-open-clutter-replication"]').click();
    const dates = page.locator('.research-literature time');
    await dates.first().waitFor();
    assert.deepEqual(await dates.allTextContents(), ['2005-11', '2025-10', '2026-06']);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-symbolic-powers', 'research-symbolic', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2612.03012"]').waitFor();
    await topic.locator('a[href="#research-open-symbolic-radical"]').click();
    assert.deepEqual(await page.locator('.research-literature time').allTextContents(), ['2020-09', '2026-12']);
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 3' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-symbolic-point-ordinary"]').count(), 2);
    await graph.getByLabel('选定命题').selectOption('symbolic-point-ordinary');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-symbolic-radical"]').count(), 2);
    assert.equal(await graph.locator('a[href="#research-open-symbolic-positive"]').count(), 0);
  });
  await visit(
    undefined,
    'zh',
    1440,
    '#research-topic-rational-negativity',
    'research-rational-negativity',
    async page => {
      const topic = page.locator('.research-topic');
      await topic.locator('aside a[href="https://arxiv.org/abs/1411.2431"]').waitFor();
      await topic.locator('a[href="#research-open-rational-linear"]').click();
      await page.locator('.research-paper .map-link').click();
      const graph = page.locator('.research-map');
      await graph.getByRole('heading', { name: '可推出的命题 · 3' }).waitFor();
      assert.equal(await graph.locator('.map-step h4 a[href="#research-open-plane-quadratic"]').count(), 2);
      await graph.getByLabel('选定命题').selectOption('plane-quadratic');
      await graph.getByRole('link', { name: '若不成立' }).click();
      await graph.getByRole('heading', { name: '由逆否命题排除 · 7' }).waitFor();
      await graph.locator('.map-step h4 a[href="#research-open-negativity-plane"]').waitFor();
      assert.equal(await graph.locator('.map-step h4 a[href="#research-open-seshadri-point"]').count(), 0);
    },
  );
  await visit(undefined, 'zh', 1440, '#research-topic-weighted-negativity', 'research-weighted', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-seshadri-point"]').click();
    await page.locator('.research-literature').getByText('条件性结果', { exact: true }).waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    const select = graph.getByLabel('选定命题');
    await select.selectOption('weighted-linear');
    await graph.getByRole('heading', { name: '可推出的命题 · 6' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-seshadri-point"]').waitFor();
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-seshadri-global"]').count(), 0);
    await select.selectOption('seshadri-point');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 4' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-seshadri-global"]').waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-hirzebruch', 'research-hirzebruch', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2601.21958"]').waitFor();
    await topic.locator('a[href="#research-open-hirzebruch-curves"]').click();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    await graph.getByLabel('选定命题').selectOption('hirzebruch-bounded');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      ['#research-open-hirzebruch-curves', '#research-open-hirzebruch-sharp', '#research-open-negativity'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-negativity', 'research-negativity', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-shgh"]').waitFor();
    await topic.locator('a[href="#research-open-negativity-general"]').click();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 5' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      [
        '#research-open-negativity',
        '#research-open-negativity-exceptional',
        '#research-open-negativity-plane',
        '#research-open-negativity-unit',
        '#research-open-shgh',
      ],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-shgh', 'research-shgh', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2610.41931"]').waitFor();
    await topic.locator('a[href="#research-open-shgh-ten-uniform"]').click();
    await page.locator('.research-literature').getByText('较弱结论', { exact: true }).waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 1' }).waitFor();
    const select = graph.getByLabel('选定命题');
    await select.selectOption('shgh');
    await graph.getByRole('heading', { name: '可推出的命题 · 7' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-negativity-exceptional"]').waitFor();
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-shgh-ten-uniform"]').count(), 2);
    await select.selectOption('shgh-ten-square');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 4' }).waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-lehmer', 'research-lehmer', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/1408.0195"]').waitFor();
    await topic.locator('a[href="#research-open-salem-lehmer"]').click();
    await page.locator('.research-literature').getByText('有限范围验证', { exact: true }).waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    const select = graph.getByLabel('选定命题');
    await select.selectOption('lehmer-sharp');
    await graph.getByRole('heading', { name: '可推出的命题 · 4' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-salem-gap"]').count(), 2);
    await select.selectOption('salem-boyd');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      ['#research-open-salem-gap', '#research-open-salem-minimum'],
    );
    await select.selectOption('salem-gap');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 5' }).waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-illumination', 'research-illumination', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2612.09159"]').waitFor();
    await topic.locator('a[href="#research-open-illumination"]').click();
    const literature = page.locator('.research-literature');
    await literature.getByText('较弱结论', { exact: true }).waitFor();
    await literature.getByText('特例', { exact: true }).waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 3' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-illumination-symmetric-four"]').count(), 2);
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-illumination-pairs"]').count(), 0);
    await graph.getByLabel('选定命题').selectOption('illumination-symmetric-four');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 5' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-illumination-pairs"]').waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-chowla-sarnak', 'research-chowla', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2611.28392"]').waitFor();
    await topic.locator('a[href="#research-open-chowla-three"]').click();
    await page.locator('.research-literature').getByText('较弱结论', { exact: true }).waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByLabel('选定命题').selectOption('chowla');
    await graph.getByRole('heading', { name: '可推出的命题 · 5' }).waitFor();
    const steps = graph.locator('.map-step h4 a');
    assert.equal(await steps.count(), 6);
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-chowla-four-log"]').count(), 2);
    await graph.getByLabel('选定命题').selectOption('chowla-four-log');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 4' }).waitFor();
    assert.deepEqual(await steps.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-chowla',
      '#research-open-chowla',
      '#research-open-chowla-four',
      '#research-open-chowla-log',
      '#research-open-sarnak',
    ]);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-normal-numbers', 'research-normality', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-erdos-247"]').waitFor();
    await topic.locator('a[href="#research-open-borel-normality"]').click();
    await page.locator('.research-literature a[href="https://arxiv.org/abs/math/0511674"]').waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 5' }).waitFor();
    assert.equal(await graph.locator('.map-step').count(), 6);
    assert.equal(await graph.locator('.map-step h4 a[href="#research-open-sqrt-two-balance"]').count(), 2);
    await graph.getByLabel('选定命题').selectOption('erdos-247');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['#research-open-binary-balance', '#research-open-binary-normality', '#research-open-borel-normality'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-continued-fractions', 'research-fractions', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-cf-cube-root-two"]').click();
    await page.locator('.research-literature a[href="https://arxiv.org/abs/2603.00571"]').waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['#research-open-cf-unbounded', '#research-open-cf-gauss-kuzmin', '#research-open-cf-normality'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-littlewood', 'research-littlewood', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2612.15829"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 4);
    await topic.locator('a[href="#research-open-littlewood-mixed"]').click();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    const targets = () =>
      graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
    assert.deepEqual(await targets(), ['#research-open-littlewood-p-adic', '#research-open-littlewood-2-adic']);
    await graph.getByLabel('选定命题').selectOption('littlewood-2-adic');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(await targets(), ['#research-open-littlewood-p-adic', '#research-open-littlewood-mixed']);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-multiple-zeta', 'research-mzv', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('.katex').first().waitFor();
    assert.equal(await topic.locator('.research-row').count(), 5);
    await topic.locator('a[href="#research-open-mzv-periods"]').click();
    await page.locator('.research-paper .katex-display').waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 9' }).waitFor();
    await graph.getByLabel('选定命题').selectOption('mzv-dimension');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    const steps = graph.locator('.map-step h4 a');
    assert.deepEqual(await steps.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-mzv-weight-five',
      '#research-open-mzv-weight-six',
    ]);
    await graph.getByLabel('选定命题').selectOption('mzv-weight-six');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.deepEqual(
      await steps.evaluateAll(links => [...new Set(links.map(link => link.getAttribute('href')))].sort()),
      ['#research-open-mzv-dimension', '#research-open-mzv-periods', '#research-open-odd-zeta-algebraic'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-dirichlet-beta', 'research-beta', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2609.04176"]').waitFor();
    await topic.locator('aside a[href="https://arxiv.org/abs/2609.22339"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 6);
    await topic.locator('a[href="#research-open-catalan-transcendence"]').click();
    const timeline = page.locator('.research-literature');
    await timeline.getByText(/定理 1.1 构造显式有理逼近/u).waitFor();
    assert.deepEqual(await timeline.locator('time').allTextContents(), ['2002-10', '2026-09']);
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByLabel('选定命题').selectOption('catalan-pi');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    const steps = graph.locator('.map-step h4 a');
    assert.deepEqual(await steps.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-catalan-ratio',
      '#research-open-catalan-transcendence',
    ]);
    await graph.getByLabel('选定命题').selectOption('catalan-ratio');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(await steps.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-catalan-pi',
      '#research-open-even-beta-ratios',
    ]);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-odd-zeta', 'research-odd-zeta', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2612.06858"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 5);
    await topic.locator('a[href="#research-open-odd-zeta-density"]').click();
    const timeline = page.locator('.research-literature');
    await timeline.getByText(/Hankel 行列式/u).waitFor();
    assert.deepEqual(await timeline.locator('time').allTextContents(), ['2018-03', '2026-11']);
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 4' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      [
        '#research-open-mzv-periods',
        '#research-open-odd-zeta-algebraic',
        '#research-open-odd-zeta-irrational',
        '#research-open-odd-zeta-linear',
      ],
    );
    await graph.getByLabel('选定命题').selectOption('apery-transcendence');
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.deepEqual(
      await graph
        .locator('.map-step h4 a')
        .evaluateAll(links => [...new Set(links.map(link => link.getAttribute('href')))].sort()),
      ['#research-open-mzv-grading', '#research-open-mzv-periods', '#research-open-odd-zeta-algebraic'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-transcendence', 'research-transcendence', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('.katex').first().waitFor();
    assert.equal(await topic.locator('.research-row').count(), 5);
    await topic.locator('a[href="#research-open-schanuel"]').click();
    const paper = page.locator('.research-paper');
    await paper.locator('.katex-display').waitFor();
    await paper
      .locator('.research-literature')
      .getByText(/定理 1.4 假设 Schanuel 猜想成立/u)
      .waitFor();
    assert.deepEqual(await paper.locator('.research-literature time').allTextContents(), ['2003-12', '2026-11']);
    await paper.locator('.map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 4' }).waitFor();
    const steps = graph.locator('.map-step h4 a');
    assert.deepEqual(await steps.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-e-pi-independence',
      '#research-open-e-pi-sum',
      '#research-open-four-exponentials',
      '#research-open-logarithm-independence',
    ]);
    await graph.getByLabel('选定命题').selectOption('four-exponentials');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(await steps.evaluateAll(links => links.map(link => link.getAttribute('href')).sort()), [
      '#research-open-logarithm-independence',
      '#research-open-schanuel',
    ]);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-mandelbrot', 'research-mandelbrot', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2610.11793"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 4);
    await topic.locator('a[href="#research-open-mandelbrot-mlc"]').click();
    const timeline = page.locator('.research-literature');
    await timeline.getByText(/单点纤维/u).waitFor();
    assert.deepEqual(await timeline.locator('time').allTextContents(), ['1995-08', '1999-02']);
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 3' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      [
        '#research-open-mandelbrot-accessibility',
        '#research-open-mandelbrot-ray-landing',
        '#research-open-quadratic-hyperbolicity',
      ],
    );
    await graph.getByLabel('选定命题').selectOption('mandelbrot-ray-landing');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-mandelbrot-mlc');
  });
  await visit(undefined, 'zh', 1440, '#research-topic-first-passage', 'research-fpp', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2610.42124"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 5);
    await topic.locator('a[href="#research-open-fpp-variance"]').click();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      ['#research-open-fpp-variance-lower', '#research-open-fpp-variance-upper'],
    );
    await graph.locator('.map-step h4 a[href="#research-open-fpp-variance-upper"]').click();
    await page
      .locator('.research-literature')
      .getByText(/分母中的对数/u)
      .waitFor();
    await page.locator('.research-paper a[href="#research-topic-first-passage"]').click();
    await topic.locator('a[href="#research-open-fpp-strip"]').click();
    await page.locator('.research-paper .map-link').click();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-fpp-wandering');
  });
  await visit(undefined, 'zh', 1440, '#research-topic-self-avoiding-walks', 'research-saw', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-saw-polynomial"]').click();
    const timeline = page.locator('.research-literature');
    await timeline.getByText(/上自然密度为一/u).waitFor();
    assert.deepEqual(await timeline.locator('time').allTextContents(), ['2018-09', '2026-12']);
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-saw-count-exponent');
    await graph.locator('.map-step h4 a').click();
    await page.locator('.research-paper a[href="#research-topic-self-avoiding-walks"]').click();
    await topic.locator('a[href="#research-open-saw-displacement"]').click();
    await page.locator('.research-paper .map-link').click();
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      ['#research-open-saw-power-saving', '#research-open-saw-superdiffusion'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-least-primes', 'research-least-primes', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-least-prime-fiori"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 3);
    await topic.locator('a[href="#research-open-least-prime-fiori"]').click();
    await page
      .locator('.research-literature')
      .getByText(/限制的是模数/u)
      .waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    const targets = () =>
      graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
    assert.deepEqual(await targets(), ['#research-open-least-prime-uniform', '#research-open-least-prime-exponent']);
    await graph.getByLabel('选定命题').selectOption('least-prime-exponent');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(await targets(), ['#research-open-least-prime-uniform', '#research-open-least-prime-fiori']);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-topology', 'research-topology', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('aside a[href="https://arxiv.org/abs/2612.09805"]').waitFor();
    assert.equal(await topic.locator('.research-row').count(), 5);
    await topic.locator('a[href="#research-open-smooth-schoenflies"]').click();
    await page.locator('.research-paper a[href="https://arxiv.org/abs/2212.02004"]').waitFor();
    assert.equal(await page.locator('.research-paper .map-link').count(), 0);
    await page.locator('.research-paper a[href="#research-topic-topology"]').click();
    await topic.locator('a[href="#research-open-slice-ribbon"]').click();
    await page
      .locator('.research-literature')
      .getByText(/并未验证这个范围内的全部情形/u)
      .waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      ['#research-open-fibered-slice-ribbon', '#research-open-homotopy-ribbon'],
    );
    await graph.getByLabel('选定命题').selectOption('homotopy-ribbon');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-slice-ribbon');
  });
  await visit(undefined, 'zh', 1440, '#research-topic-diophantine', 'research-diophantine', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('a[href="#research-open-vojta-truncated"]').click();
    await page.locator('.research-literature a[href="https://arxiv.org/abs/math/9806171"]').waitFor();
    await page.locator('.research-paper .map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 4' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-abc"]').waitFor();
    await graph.getByLabel('选定命题').selectOption('genus-two-uniformity');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['#research-open-curve-uniformity', '#research-open-bombieri-lang', '#research-open-vojta-truncated'],
    );
    await graph.locator('.map-step h4 a[href="#research-open-curve-uniformity"]').click();
    await page
      .locator('.research-literature')
      .getByText(/指数仍随曲线变化/u)
      .waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-mmp', 'research-mmp', async page => {
    const topic = page.locator('.research-topic');
    const paper = page.locator('.research-paper');
    await topic.locator('a[href="#research-open-kawamata-effective-nonvanishing"]').click();
    await paper.locator('.research-literature a[href="https://arxiv.org/abs/math/0003169"]').waitFor();
    assert.equal(await paper.locator('.map-link, .research-relations').count(), 0);
    await paper.locator('a[href="#research-topic-mmp"]').click();
    await topic.locator('a[href="#research-open-log-abundance"]').click();
    await paper.locator('.map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-nef-nonvanishing');
    await graph.getByLabel('选定命题').selectOption('nef-nonvanishing');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href')).sort()),
      ['#research-open-log-abundance', '#research-open-log-nonvanishing'],
    );
  });
  await visit(undefined, 'zh', 1440, '#research-topic-cycles', 'research-cycles', async page => {
    const topic = page.locator('.research-topic');
    const paper = page.locator('.research-paper');
    await topic.locator('a[href="#research-open-tate-finite-fields"]').click();
    await paper.locator('.research-literature a[href="https://arxiv.org/abs/1301.6326"]').waitFor();
    assert.equal(await paper.locator('.map-link, .research-relations').count(), 0);
    await paper.locator('a[href="#research-topic-cycles"]').click();
    await topic.locator('a[href="#research-open-hodge"]').click();
    await paper.locator('.map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 4' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-hodge-fourfold"]').waitFor();
    assert.equal(await graph.locator('.map-wires path').count(), 4);
    await graph.getByLabel('选定命题').selectOption('kunneth-standard');
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['#research-open-lefschetz-standard', '#research-open-hodge'],
    );
    await graph.getByLabel('选定命题').selectOption('bloch-regular-surfaces');
    await graph.getByRole('heading', { name: '由逆否命题排除 · 1' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-bloch-correspondences"]').click();
    await paper
      .locator('.research-literature')
      .getByText(/幂零不等于作用为零/u)
      .waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-langlands', 'research-langlands', async page => {
    const topic = page.locator('.research-topic');
    const paper = page.locator('.research-paper');
    await topic.locator('a[href="#research-open-fontaine-mazur"]').click();
    await paper.locator('.research-literature a[href="https://arxiv.org/abs/math/0212403"]').waitFor();
    assert.equal(await paper.locator('.map-link, .research-relations').count(), 0);
    await paper.locator('a[href="#research-topic-langlands"]').click();
    await topic.locator('a[href="#research-open-galois-automorphy"]').click();
    await paper
      .locator('.research-literature')
      .getByText(/有限全实 Galois 扩张/u)
      .waitFor();
    await paper.locator('.map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-artin-automorphy');
    await graph.getByLabel('选定命题').selectOption('maass-symmetric-powers');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 1' }).waitFor();
    await graph.locator('.map-step h4 a[href="#research-open-symmetric-power-functoriality"]').click();
    await paper.locator('.research-literature a[href="https://arxiv.org/abs/2009.07180"]').waitFor();
    assert.deepEqual(await paper.locator('.research-literature time').allTextContents(), ['2019-12', '2020-09']);
  });
  await visit(undefined, 'zh', 1440, '#research-topic-bsd', 'research-bsd', async page => {
    const topic = page.locator('.research-topic');
    await topic.locator('.research-row[href="#research-open-bsd-refined"]').click();
    await page.locator('.research-literature a[href="https://arxiv.org/abs/1512.06894"]').waitFor();
    await page.locator('.map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 4' }).waitFor();
    assert.equal(await graph.locator('.map-wires path').count(), 4);
    await graph.getByLabel('选定命题').selectOption('bsd-rank');
    await graph.getByRole('heading', { name: '可推出的命题 · 1' }).waitFor();
    assert.equal(await graph.locator('.map-step h4 a').getAttribute('href'), '#research-open-bsd-rank-two');
    await graph.getByLabel('选定命题').selectOption('selmer-two-corank');
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['#research-open-sha-finite', '#research-open-bsd-refined'],
    );
    await graph.locator('.map-focus a').click();
    await page.locator('.research-paper .katex-display').nth(1).waitFor();
    await page.locator('.research-paper a[href="#research-topic-bsd"]').click();
    await topic.locator('.research-row[href="#research-open-sha-finite"]').click();
    await page.locator('.research-literature').getByText('启发式预测').waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research-topic-zeta', 'research-zeta', async page => {
    await page.locator('.research-row[href="#research-open-riemann-hypothesis"]').click();
    await page.locator('.research-literature').getByText('有限范围验证').waitFor();
    await page.locator('.map-link').click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 2' }).waitFor();
    assert.deepEqual(
      await graph.locator('.map-step h4 a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
      ['#research-open-zeta-moment-upper', '#research-open-lindelof'],
    );
    await graph.locator('.map-step a[href="#research-open-zeta-moment-upper"]').click();
    const timeline = page.locator('.research-literature');
    await timeline.locator('a[href="https://arxiv.org/abs/1305.4618"]').waitFor();
    assert.equal(await timeline.getByText('条件性结果', { exact: true }).count(), 2);
    await page.locator('.research-relations a[href="#research-open-zeta-moment-asymptotic"]').click();
    await timeline.getByText('启发式预测').waitFor();
    await page.locator('.research-paper .katex-display').waitFor();
  });
  await visit(undefined, 'zh', 1440, '#research', 'research-map', async page => {
    const search = page.getByLabel('搜索开放问题');
    await search.fill('孪生素数');
    await page.getByRole('link', { name: '问题依赖图谱' }).click();
    const graph = page.locator('.research-map');
    await graph.getByRole('heading', { name: '可推出的命题 · 3' }).waitFor();
    assert.equal(await graph.locator('.map-level a').count(), 4);
    assert.equal(await graph.locator('.map-wires path').count(), 4);
    assert.equal(await graph.locator('.map-step').count(), 4);
    assert.equal(await graph.locator('.map-step a[href="#research-open-twin-primes"]').count(), 2);
    await graph.locator('.map-level a[href="#research-map-twin-primes"]').click();
    await graph.getByRole('heading', { name: '可推出的命题 · 0' }).waitFor();
    await graph.getByRole('link', { name: '若不成立' }).click();
    await graph.getByRole('heading', { name: '由逆否命题排除 · 3' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#research-map-twin-primes@contra');
    assert.equal(await graph.locator('.map-step').count(), 4);
    await graph.getByLabel('选定命题').selectOption('falconer-dimension');
    await graph.getByRole('heading', { name: '由逆否命题排除 · 2' }).waitFor();
    assert.deepEqual(await graph.locator('.map-step h4 span').allTextContents(), ['¬C ⇒ ¬B', '¬B ⇒ ¬A']);
    await graph.getByLabel('选定命题').selectOption('furstenberg-23');
    await graph
      .locator('.map-level [aria-current]')
      .getByText(/不存在倍二/u)
      .waitFor();
    await graph.locator('.map-step .katex').first().waitFor();
    await graph.locator('.map-focus a').click();
    await page.locator('.research-paper a[href="#research-map-furstenberg-23"]').waitFor();
    await page.locator('.research-paper a[href="#research"]').click();
    assert.equal(await search.inputValue(), '孪生素数');
  });
  await visit(
    undefined,
    'en',
    320,
    '#research-map-unknown',
    'research-map-mobile',
    async page => {
      await page.getByRole('link', { name: 'Back to map' }).click();
      const select = page.getByLabel('Selected proposition');
      await select.waitFor();
      const ids = await select
        .locator('option')
        .evaluateAll(options => options.map(option => (option as HTMLOptionElement).value));
      assert.equal(ids.length, 149);
      for (const id of ids) {
        await select.selectOption(id);
        await page.locator(`.map-level [aria-current][href="#research-map-${id}"]`).waitFor();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id);
        assert.equal(await page.locator('.research-map .katex-error').count(), 0, id);
      }
      await select.selectOption('quadratic-periods');
      await page.locator('.map-step a[href="https://arxiv.org/abs/math/9512217"]').waitFor();
    },
    'dark',
  );
  await visit(undefined, 'en', 320, '#research-topic-unknown', 'research-topic-missing', async page => {
    await page.getByText('Collection not found.').waitFor();
    await page.getByRole('link', { name: 'Open problems' }).click();
    for (const [id, count] of [
      ['clutter-packing', 2],
      ['symbolic-powers', 5],
      ['rational-negativity', 5],
      ['weighted-negativity', 5],
      ['hirzebruch', 5],
      ['negativity', 6],
      ['shgh', 5],
      ['lehmer', 6],
      ['illumination', 6],
      ['chowla-sarnak', 6],
      ['normal-numbers', 6],
      ['continued-fractions', 5],
      ['littlewood', 4],
      ['multiple-zeta', 5],
      ['dirichlet-beta', 6],
      ['odd-zeta', 5],
      ['transcendence', 5],
      ['mandelbrot', 4],
      ['first-passage', 5],
      ['self-avoiding-walks', 5],
      ['least-primes', 3],
      ['geometric-groups', 3],
      ['topology', 5],
      ['diophantine', 5],
      ['mmp', 5],
      ['cycles', 7],
      ['langlands', 5],
      ['bsd', 5],
      ['zeta', 4],
      ['derived-categories', 2],
      ['arithmetic-dynamics', 2],
      ['plethysm', 2],
      ['minimal-hypersurfaces', 2],
      ['planar-distances', 5],
      ['four-cycles', 4],
    ] as const) {
      await page.locator(`.research-topics a[href="#research-topic-${id}"]`).click();
      await page.locator('.research-topic .katex').first().waitFor();
      assert.equal(await page.locator('.research-row').count(), count);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.getByRole('link', { name: 'Open problems', exact: true }).click();
    }
  });
  await visit(
    undefined,
    'en',
    320,
    '#research-open-hodge',
    'research-open',
    async page => {
      const paper = page.locator('.research-paper');
      await paper.getByRole('heading', { name: 'Algebraicity of rational Hodge classes' }).waitFor();
      await paper.getByRole('link', { name: 'Open problems', exact: true }).click();
      await page.locator('.research-row').first().waitFor();
      const seen = new Set<string>();
      let milestones = 0;
      const next = page.getByRole('button', { name: 'Next page' });
      for (;;) {
        await page.locator('.research-row').first().waitFor();
        const links = await page
          .locator('.research-row')
          .evaluateAll(rows => rows.map(row => row.getAttribute('href') ?? ''));
        for (const href of links) {
          assert.ok(!seen.has(href), href);
          seen.add(href);
          assert.match(href ?? '', /^#research-open-[a-z0-9-]+$/u);
          await page.locator(`.research-row[href="${href}"]`).click();
          await paper.getByRole('heading', { name: 'What remains open' }).waitFor();
          await paper.locator('.katex').first().waitFor();
          assert.equal(await paper.locator('[data-math-state]:not([data-math-state="ready"])').count(), 0, href ?? '');
          assert.ok((await paper.locator('li a[href^="https://"]').count()) >= 2);
          const timeline = paper.locator('.research-literature');
          const dates = await timeline.locator('time').allTextContents();
          const links = await timeline
            .locator('a[href^="https://arxiv.org/abs/"]')
            .evaluateAll(items => items.map(item => item.getAttribute('href')));
          assert.deepEqual(dates, [...dates].sort(), href);
          assert.equal(new Set(links).size, dates.length, href);
          milestones += dates.length;
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          await paper.getByRole('link', { name: 'Open problems', exact: true }).click();
        }
        if (await next.isDisabled()) break;
        await next.click();
      }
      assert.equal(seen.size, 207);
      assert.equal(milestones, 126);
      await page.getByLabel('Search open problems').fill('50');
      await page.locator('a[href="#research-open-erdos-50"]').click();
      await paper.locator('.katex-display').waitFor();
    },
    'dark',
  );
  let researchHash = '';
  const title = 'Erdős–Straus 猜想的素数情形';
  await visit(peer, 'zh', 1440, '#research', 'research-question', async page => {
    assert.equal(await page.getByText('代数研习社').count(), 0);
    await page.getByLabel('研究组名称').fill('解析数论讨论组');
    await page.getByRole('button', { name: '创建研究组' }).click();
    await page.getByLabel('邀请成员').fill('bob');
    await page.getByRole('button', { name: '邀请', exact: true }).click();
    await page.getByRole('button', { name: '撤回邀请' }).waitFor();
    await page.getByLabel('问题标题').fill(title);
    await page
      .getByLabel('问题与假设')
      .fill('对素数 $p$，能否构造正整数 $x,y,z$，使得\n$$\\frac{4}{p}=\\frac{1}{x}+\\frac{1}{y}+\\frac{1}{z} \\,?$$');
    await page.getByLabel('文献或出处（可选）').fill('R. K. Guy, Unsolved Problems in Number Theory, D11');
    await page.getByRole('button', { name: '预览公式' }).click();
    await page.locator('.research-preview .katex').first().waitFor();
    await page.getByRole('button', { name: '发到研究组' }).click();
    await page.getByRole('heading', { name: title }).waitFor();
    researchHash = new URL(page.url()).hash;
    assert.match(researchHash, /^#research-G[a-f0-9]{16}-Q[a-f0-9]{16}$/u);
    assert.equal(await page.locator('.lesson-nav, .group-sheet, .group-match, .group-rank').count(), 0);
  });
  await visit(peer, 'zh', 1440, '#research', 'research-catalog', async page => {
    await page.getByRole('link', { name: '解析数论讨论组' }).waitFor();
    await page.locator('.research-row .katex').first().waitFor();
    assert.equal(await page.getByText(title, { exact: true }).count(), 0);
  });
  await visit(peer, 'zh', 1440, '#research-open-erdos-241', 'research-source', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.getByRole('link', { name: '起草讨论' }).click();
    await page.getByLabel('问题标题').waitFor();
    assert.equal(await page.getByLabel('问题标题').inputValue(), '三重和互异集的渐近常数');
    assert.match(await page.getByLabel('问题与假设').inputValue(), /Bose/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://www.erdosproblems.com/241');
    await page.getByRole('link', { name: '返回开放问题' }).click();
    await page.locator('.research-paper .katex-display').waitFor();
    await page.getByRole('link', { name: '开放问题' }).click();
    await page.locator('.research-row[href="#research-open-navier-swirl"]').click();
    await page.getByRole('link', { name: '起草讨论' }).click();
    await page.getByLabel('问题标题').waitFor();
    assert.match(
      await page.getByLabel('问题与假设').inputValue(),
      /主问题: 三维全空间无外力 Navier–Stokes 整体光滑性 · 特例/u,
    );
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/pdf/2610.24142#page=2');
    await page.getByRole('link', { name: '返回开放问题' }).click();
    await page.locator('.research-relations a[href="#research-open-navier-stokes-r3"]').waitFor();
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-surface-subgroup', 'research-groups-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2611.13458"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Lafont/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /子群可随商映射改变/u);
    assert.doesNotMatch(body, /0910\.5501/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2611.13458');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-cf-khinchin', 'research-fractions-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2208.14359"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Sibbertsen/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /部分商几何平均是否趋于 Khinchin 常数/u);
    assert.doesNotMatch(body, /相对熵/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2208.14359');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-littlewood-p-adic', 'research-littlewood-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2608.22078"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Badziahin/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /以反例存在为前提/u);
    assert.doesNotMatch(body, /对每个固定素数/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2608.22078');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-mzv-grading', 'research-mzv-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@1102.1310"]').click();
    await page.locator('.research-citation').getByText(/Brown/u).waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /猜想 1 的分次陈述/u);
    assert.doesNotMatch(body, /Hoffman 基定理/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1102.1310');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-catalan-transcendence', 'research-beta-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2609.26354"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Eskandari/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /特定序列的误差上界/u);
    assert.doesNotMatch(body, /二阶递推|Wachs/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2609.26354');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-odd-zeta-density', 'research-odd-zeta-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@1803.08905"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Sprang/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /定理 2 用消元法/u);
    assert.doesNotMatch(body, /定理 1 回顾|Hankel 行列式/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1803.08905');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-schanuel', 'research-transcendence-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2611.11404"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Eterović/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /定理 1.4 假设 Schanuel 猜想成立/u);
    assert.doesNotMatch(body, /猜想 3.1/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2611.11404');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-quadratic-hyperbolicity', 'research-mandelbrot-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite').click();
    await page
      .locator('.research-citation')
      .getByText(/Schleicher/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /在整个 Mandelbrot 集局部连通的假设下/u);
    assert.doesNotMatch(body, /单点纤维/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/math/9902155');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-fpp-wandering', 'research-fpp-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@1105.4566"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Chatterjee/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /指数存在性等条件下/u);
    assert.match(body, /不足以验证该定理的假设/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1105.4566');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-saw-displacement', 'research-saw-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite').click();
    await page
      .locator('.research-citation')
      .getByText(/Lawler/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /弱收敛并不保证二阶矩收敛/u);
    assert.doesNotMatch(body, /11\/32/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/math/0204277');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-least-prime-exponent', 'research-least-prime-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2603.25612"]').click();
    await page.locator('.research-citation').getByText(/Bruna/u).waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /广义 Lindelöf 假设下/u);
    assert.deepEqual(body.match(/文献进展: .*?arXiv:[\d.]+/gu), ['文献进展: M. Bruna · arXiv:2603.25612']);
    assert.ok(body.includes('问题出处: https://arxiv.org/abs/0906.2749'));
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2603.25612');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-slice-ribbon', 'research-topology-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@0706.3398"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Jabuka/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /均为奇数且绝对值至少为 \$3\$/u);
    assert.doesNotMatch(body, /2512\.21825/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/0706.3398');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-curve-uniformity', 'research-uniformity-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@2001.10276"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Habegger/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /弱 Bombieri–Lang/u);
    assert.match(body, /指数仍随曲线变化/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/2001.10276');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-klt-flip-termination', 'research-mmp-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@1010.2577"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Fujino/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /缩放除子相对大/u);
    assert.match(body, /不在相对可动锥的闭包中/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1010.2577');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-bloch-correspondences', 'research-cycles-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    const checkDraft = async (id: string, expected: RegExp, excluded: RegExp) => {
      await page.locator(`.research-cite[href="#research-open-${id}@1210.3935"]`).click();
      await page
        .locator('.research-citation')
        .getByText(/Voisin/u)
        .waitFor();
      await page.getByRole('link', { name: '起草讨论' }).click();
      const body = await page.getByLabel('问题与假设').inputValue();
      assert.match(body, expected);
      assert.doesNotMatch(body, excluded);
      assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1210.3935');
    };
    await checkDraft('bloch-correspondences', /幂零不等于作用为零/u, /定理 0\.6/u);
    await page.getByRole('link', { name: '返回开放问题' }).click();
    await page.locator('.research-relations a[href="#research-open-bloch-regular-surfaces"]').click();
    await checkDraft('bloch-regular-surfaces', /定理 0\.6/u, /幂零不等于作用为零/u);
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-galois-automorphy', 'research-langlands-draft', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@1010.2561"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Barnet-Lamb/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = await page.getByLabel('问题与假设').inputValue();
    assert.match(body, /剩余表示限制到/u);
    assert.match(body, /未给出原域上的下降/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1010.2561');
    assert.deepEqual(writes, []);
  });
  await visit(peer, 'zh', 390, '#research-open-twin-primes', 'research-citation', async page => {
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST') writes.push(request.url());
    });
    await page.locator('.research-cite[href$="@1311.4600"]').click();
    await page
      .locator('.research-citation')
      .getByText(/Maynard/u)
      .waitFor();
    await page.getByRole('link', { name: '起草讨论' }).click();
    const body = page.getByLabel('问题与假设');
    await body.waitFor();
    assert.match(await body.inputValue(), /Maynard · arXiv:1311\.4600/u);
    assert.match(await body.inputValue(), /600/u);
    assert.match(await body.inputValue(), /主问题: 可容许素数元组/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/abs/1311.4600');
    await page.getByRole('link', { name: '返回开放问题' }).click();
    await page.locator('.research-citation a').click();
    await page.locator('.research-citation').waitFor({ state: 'hidden' });
    await page.getByRole('link', { name: '起草讨论' }).click();
    await body.waitFor();
    assert.doesNotMatch(await body.inputValue(), /Maynard/u);
    assert.equal(await page.getByLabel('文献或出处（可选）').inputValue(), 'https://arxiv.org/pdf/1407.4897#page=2');
    await page.evaluate(() => {
      location.hash += '@2612.01502';
    });
    await page.getByText('目录中未找到该问题。').waitFor();
    assert.equal(await page.locator('.research-form').count(), 0);
    assert.deepEqual(writes, []);
  });
  await visit(bob, 'zh', 390, '#practice-inbox', 'research-lemma', async page => {
    await page.locator('.inbox-row a', { hasText: '邀请你加入研究组' }).click();
    await page.getByRole('button', { name: '接受邀请' }).click();
    await page.getByRole('link', { name: title }).click();
    assert.equal(new URL(page.url()).hash, researchHash);
    await page.getByRole('button', { name: '记录进展' }).click();
    await page.getByLabel('记录类型').selectOption('lemma');
    await page.getByLabel('进展正文').fill('若 $p=4k-1$，则取 $x=k$ 以及 $y=z=2kp$，两边相等。');
    await page.getByRole('button', { name: '保存记录' }).click();
    await page.locator('.research-entry', { hasText: '候选引理' }).getByText('bob').waitFor();
  });
  await visit(peer, 'zh', 1440, researchHash, 'research-discussion', async page => {
    await page.getByRole('button', { name: '记录进展' }).click();
    await page.getByLabel('记录类型').selectOption('gap');
    await page
      .getByLabel('进展正文')
      .fill('该构造要求 $p \\equiv 3 \\pmod{4}$。对于 $p \\equiv 1 \\pmod{4}$，是否存在另一组参数化？');
    await page.getByRole('button', { name: '保存记录' }).click();
    await page.locator('.research-entry', { hasText: '论证缺口' }).locator('.katex').first().waitFor();
  });
  await visit(
    bob,
    'en',
    320,
    researchHash,
    'research-mobile',
    async page => {
      const entries = page.locator('.research-entry');
      await entries.getByText('Proposed lemma', { exact: true }).waitFor();
      await entries.getByText('Proof gap', { exact: true }).waitFor();
      const notes = page.locator('.research-timeline .research-entry');
      await page.getByLabel('Note order').selectOption('newest');
      await notes.first().getByText('Proof gap', { exact: true }).waitFor();
      const filter = page.getByLabel('Filter group notes');
      await filter.selectOption('lemma');
      assert.equal(await notes.count(), 1);
      await notes.getByText('bob', { exact: true }).waitFor();
      await filter.selectOption('counterexample');
      await page.getByText('No notes of this type.').waitFor();
      await filter.selectOption('');
      await page.getByLabel('Note order').selectOption('oldest');
      await notes.first().getByText('Proposed lemma', { exact: true }).waitFor();
      await page.locator('.research-entry .katex').first().waitFor();
    },
    'dark',
  );
  const overview = await (await api('/api/community/overview')).text();
  assert.ok(!overview.includes(title));
  assert.doesNotMatch(overview, /example\.org/u);
  assert.deepEqual(errors, []);
  console.log(`Community page checks passed; screenshots in ${output}`);
} catch (error) {
  failure = error;
}
await browser.close();
await service.close();
fs.rmSync(data, { recursive: true, force: true });
if (failure) {
  console.error(errors.join('\n'));
  throw failure;
}

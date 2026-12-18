#!/usr/bin/env bun
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { readWebConfig } from '../../apps/web/config';
import { DockerWebRunner } from '../../apps/web/runner';
import { createWebService } from '../../apps/web/server';
import type { WebPrecheck } from '../../apps/web/shared';
import { freePort, ready } from './web-scenario';
import { enterLean } from './web-ui-controls';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'lean-project-smoke-'));
const folder = path.join(root, 'Lean 项目');
const port = await freePort();
const origin = `http://127.0.0.1:${port}`;
const config = {
  ...readWebConfig({
    THEOREMOS_WEB_PORT: String(port),
    THEOREMOS_WEB_PUBLIC_URL: origin,
    THEOREMOS_WEB_STATIC_ROOT: path.resolve('out/web'),
    THEOREMOS_WEB_WORKER_IMAGE: process.env.THEOREMOS_WEB_WORKER_IMAGE || 'theorem-os-worker:local',
  }),
  dataRoot: path.join(root, 'data'),
};
const runner = new DockerWebRunner(config);
const attempts: { file: string; signal: AbortSignal; finished: boolean }[] = [];
const errors: string[] = [];
const service = createWebService(
  config,
  {
    readiness: async () => ({ ready: true, message: 'Project smoke' }),
    check: async (input, signal) => {
      if (!input.projectCheck) return runner.check(input, signal);
      const attempt = { file: input.sourceFile!, signal, finished: false };
      attempts.push(attempt);
      try {
        return await runner.check(input, signal);
      } finally {
        attempt.finished = true;
      }
    },
    run: async () => assert.fail('Unexpected run'),
  },
  { sample: null },
);

async function choose(page: Page, target: string) {
  await page.locator('#lean-project-folder').setInputFiles(folder);
  await page.locator('#lean-project-target').fill(target);
}

async function check(page: Page, status: WebPrecheck['status'], cached = false) {
  const response = page.waitForResponse(
    item => item.url() === `${origin}/api/precheck` && Boolean(item.request().postDataJSON()?.project),
    { timeout: 120_000 },
  );
  await page.locator('#check-lean-project').click();
  const reply = await response;
  assert.equal(reply.status(), 200);
  const { precheck }: { precheck: WebPrecheck } = await reply.json();
  assert.equal(precheck.status, status, JSON.stringify(precheck));
  assert.equal(Boolean(precheck.cached), cached);
  await page.locator(`#lean-project-result[data-status="${status}"]`).waitFor();
  console.log(status, cached ? 'cached' : 'compiled', precheck.modules, precheck.diagnostics[0]?.file ?? '');
  return precheck;
}

async function until(condition: () => boolean, message: string) {
  const deadline = Date.now() + 15_000;
  while (!condition()) {
    assert.ok(Date.now() < deadline, message);
    await new Promise(resolve => setTimeout(resolve, 50));
  }
}

let browser: Browser | undefined;
try {
  await fs.mkdir(path.join(folder, 'Demo'), { recursive: true });
  const original = 'def commonValue : Nat := 1';
  const files = {
    'Main.lean': 'import Demo.Left\nimport Demo.Right\nmutual\n  def total := leftValue + rightValue\nend',
    'mutual.lean': 'def unrelated : Nat := "broken"',
    'Demo/Left.lean': 'import Demo.«Base»\n' + '#check Nat.add\n'.repeat(5000) + 'def leftValue := commonValue',
    'Demo/Right.lean': 'import Demo.Base\ndef rightValue := commonValue',
    'Demo/Base.lean': original,
    'Other.lean': 'def other := 1',
    'Slow.lean': 'import Mathlib\nexample : True := trivial',
    'Independent.lean': 'import Mathlib\nexample : (1 : ℝ) ≤ 1 := le_rfl',
  };
  for (const [name, source] of Object.entries(files)) await fs.writeFile(path.join(folder, name), source);
  await new Promise<void>(resolve => service.server.listen(port, '127.0.0.1', resolve));
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const drafts = new Map<Page, string>();
  async function open() {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', item => {
      if (item.method() === 'POST' && item.url() === `${origin}/api/runs`) errors.push('Unexpected run request');
    });
    await page.goto(origin);
    await page.locator('#new-research:enabled').waitFor({ state: 'attached' });
    await enterLean(page);
    await ready(page);
    drafts.set(page, await page.locator('#source').inputValue());
    await page.locator('#open-lean-project').click();
    return page;
  }
  const page = await open();
  await choose(page, 'Main.lean');
  assert.equal((await check(page, 'complete')).modules, 4);
  await check(page, 'complete', true);
  await fs.writeFile(path.join(folder, 'Other.lean'), 'invalid unrelated source');
  await choose(page, 'Main.lean');
  await check(page, 'complete', true);
  const base = path.join(folder, 'Demo/Base.lean');
  await fs.writeFile(base, 'def commonValue : Nat := "wrong"');
  await choose(page, 'Main.lean');
  const broken = await check(page, 'errors');
  assert.equal(broken.diagnostics[0].file, 'Demo/Base.lean');
  assert.match(await page.locator('#lean-project-result').innerText(), /Demo\/Base\.lean:1:/u);
  const nested = path.join(folder, 'Nested project');
  await fs.mkdir(path.join(nested, 'Demo'), { recursive: true });
  await fs.writeFile(path.join(nested, 'lakefile.lean'), 'import Lake');
  for (const file of ['Main.lean', 'Demo/Left.lean', 'Demo/Right.lean', 'Demo/Base.lean'])
    await fs.copyFile(path.join(folder, file), path.join(nested, file));
  await choose(page, 'Nested project/Main.lean');
  await check(page, 'errors', true);
  assert.match(await page.locator('#lean-project-result').innerText(), /Nested project\/Demo\/Base\.lean:1:/u);
  await fs.writeFile(base, 'def commonValue : Nat := 2');
  await choose(page, 'Main.lean');
  await check(page, 'complete');
  await fs.writeFile(base, original);
  await choose(page, 'Main.lean');
  await check(page, 'complete', true);
  assert.equal(attempts.length, 3);

  const other = await open();
  await choose(page, 'Slow.lean');
  await choose(other, 'Independent.lean');
  await page.locator('#check-lean-project').click();
  await until(() => attempts.length === 4, 'First tab never reached Docker');
  const slow = attempts[3];
  const independent = check(other, 'complete');
  await until(() => attempts.length === 5, 'Second tab did not start concurrently');
  assert.equal(slow.file, 'Slow.lean');
  assert.ok(!slow.finished && !slow.signal.aborted);
  await page.locator('#cancel-lean-project').click();
  await until(() => slow.finished && slow.signal.aborted, 'Cancelling the tab did not stop the compile');
  await independent;
  assert.ok(!attempts[4].signal.aborted);
  assert.equal(await page.locator('#lean-project-result').innerText(), '');
  await check(page, 'complete');
  assert.equal(attempts.length, 6);
  for (const [tab, draft] of drafts) {
    await tab.locator('#close-lean-project').click();
    assert.equal(await tab.locator('#source').inputValue(), draft);
  }
  assert.deepEqual(errors, []);
  console.log('PASS project cache invalidation, concurrent tabs, cancellation, retry, draft isolation, no runs');
} finally {
  await browser?.close();
  await service.close();
  await fs.rm(root, { recursive: true, force: true });
}

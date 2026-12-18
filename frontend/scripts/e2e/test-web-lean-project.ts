#!/usr/bin/env bun
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Route } from 'playwright';
import { readWebConfig } from '../../apps/web/config';
import { localeStorageKey } from '../../apps/web/i18n';
import { createWebService } from '../../apps/web/server';
import { audit } from './web-a11y';
import { freePort, ready, settled, startBrowser } from './web-scenario';
import { enterLean } from './web-ui-controls';

const port = await freePort();
const origin = `http://127.0.0.1:${port}`;
const staticRoot = path.resolve('out/web');
await fs.access(path.join(staticRoot, 'app.js'));
const service = createWebService(
  readWebConfig({
    THEOREMOS_WEB_PORT: String(port),
    THEOREMOS_WEB_PUBLIC_URL: origin,
    THEOREMOS_WEB_STATIC_ROOT: staticRoot,
  }),
  {
    readiness: async () => ({ ready: true, message: 'Project fixture' }),
    check: async () => ({ output: '', exitCode: 0, timedOut: false }),
    run: async () => assert.fail('Unexpected run'),
  },
);
const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'lean-project-'));
const source = 'import Demo.Helper\ntheorem fixture : True := by sorry\n';
const helper = 'def helper := 1\n';
const files: Record<string, string> = {
  'lakefile.toml': 'name = "demo"\n[[lean_lib]]\nname = "Demo"\n',
  'lean-toolchain': 'leanprover/lean4:v4.25.0\n',
  'Demo/Target.lean': source,
  'Demo/Helper.lean': helper,
};
const success = { status: 'ready', modules: 2, sorries: 1, targets: 1, diagnostics: [], environment: 'mathlib' };
const commit = 'a'.repeat(40);
let browser: Awaited<ReturnType<typeof startBrowser>> | undefined;
try {
  await fs.mkdir(path.join(folder, 'Demo'));
  for (const [name, text] of Object.entries(files)) await fs.writeFile(path.join(folder, name), text);
  for (let index = 0; index < 128; index++) await fs.writeFile(path.join(folder, `Extra${index}.lean`), helper);
  browser = await startBrowser(service.server, port);
  for (const locale of ['zh', 'en']) {
    const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [localeStorageKey, locale]);
    const page = await context.newPage();
    const errors: string[] = [];
    const external: string[] = [];
    const requests: { source: string; checkScope: string; project: { target: string; dependencies: unknown[] } }[] = [];
    const runs: string[] = [];
    let hold: (route: Route) => void;
    const held = new Promise<Route>(resolve => (hold = resolve));
    let response: 'errors' | 'failure' | 'hold' | 'ready' = 'errors';
    page.on('pageerror', error => errors.push(error.message));
    await context.route(/^https?:\/\//u, async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) {
        external.push(url.href);
        const file = files[url.pathname.split(`/${commit}/`)[1]];
        await route.fulfill({
          status: file ? 200 : 404,
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: file ?? '',
        });
        return;
      }
      if (request.method() === 'POST' && url.pathname === '/api/runs') runs.push(request.url());
      if (url.pathname !== '/api/precheck' || !request.postDataJSON().project) return route.continue();
      requests.push(request.postDataJSON());
      if (response === 'hold') return hold(route);
      if (response === 'failure') return route.fulfill({ status: 400, json: { error: 'Fixture rejected' } });
      const precheck =
        response === 'ready'
          ? success
          : {
              ...success,
              status: 'errors',
              diagnostics: [{ severity: 'error', file: 'Demo/Helper.lean', line: 7, column: 1, message: 'Bad helper' }],
            };
      await route.fulfill({ json: { precheck } });
    });
    await page.goto(origin);
    await page.locator('#new-research:enabled').waitFor({ state: 'attached' });
    await enterLean(page);
    await ready(page);
    const draft = 'theorem unchanged : True := by sorry';
    await page.locator('#source').fill(draft);
    await page.locator('#source-check-chip[data-tone="good"],#source-check-chip[data-tone="neutral"]').waitFor();
    const originalStatus = await page.locator('#source-check').innerText();
    await page.locator('#open-lean-project').click();
    const dialog = page.locator('#lean-project');
    const target = page.locator('#lean-project-target');
    const result = page.locator('#lean-project-result');
    const check = page.locator('#check-lean-project');
    const waitFor = (status: string) => page.locator(`#lean-project-result[data-status="${status}"]`).waitFor();
    assert.match(await dialog.innerText(), locale === 'zh' ? /仅预检/u : /Precheck only/u);
    await page.locator('#lean-project-folder').setInputFiles(folder);
    await target.fill('target');
    assert.deepEqual(
      await page
        .locator('#lean-project-paths option')
        .evaluateAll(items => items.map(item => item.getAttribute('value'))),
      ['Demo/Target.lean'],
    );
    assert.ok(await check.isDisabled());
    await target.fill('Demo/Target.lean');
    assert.equal(requests.length, 0);
    await check.click();
    await waitFor('errors');
    assert.match(await result.innerText(), /Demo\/Helper\.lean:7:2[\s\S]*Bad helper/u);
    assert.deepEqual(Object.keys(requests[0]).sort(), ['checkScope', 'environment', 'project', 'source']);
    assert.equal(requests[0].source, source);
    assert.equal(requests[0].project.target, 'Demo/Target.lean');
    assert.deepEqual(requests[0].project.dependencies, [{ file: 'Demo/Helper.lean', source: helper }]);
    assert.deepEqual(await audit(page, { scope: '#lean-project' }), []);
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 760 });
      await settled(page);
      assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), `${width}px overflow`);
    }
    response = 'hold';
    await check.click();
    await waitFor('checking');
    const pending = await held;
    await page.locator('#cancel-lean-project').click();
    assert.equal(await result.innerText(), '');
    await pending.fulfill({ json: { precheck: success } });
    response = 'failure';
    await check.click();
    await waitFor('failed');
    assert.match(await result.innerText(), /Fixture rejected/u);
    response = 'ready';
    await check.click();
    await waitFor('ready');
    assert.match(await result.innerText(), /Demo\/Target\.lean[\s\S]*2[\s\S]*sorry (?:警告：|warnings: )1/u);
    assert.match(await result.innerText(), locale === 'zh' ? /未验收证明/u : /Proofs have not been verified/u);
    assert.equal(await result.locator('.source-check').getAttribute('data-tone'), 'warn');
    await target.fill('Demo/Helper.lean');
    assert.equal(await result.innerText(), '');
    await page.locator('#lean-project-github').click();
    const url = page.locator('#lean-project-url');
    await url.fill('https://github.com/owner/repo/blob/main/Demo/Target.lean');
    await check.click();
    await waitFor('failed');
    assert.equal(external.length, 0);
    await url.fill(`https://github.com/owner/repo/blob/${commit}/Demo/Target.lean`);
    assert.equal(await result.innerText(), '');
    assert.equal(external.length, 0);
    await check.click();
    await waitFor('ready');
    assert.ok(external.some(item => item.endsWith(`/${commit}/Demo/Target.lean`)));
    assert.equal(requests.at(-1)?.source, source);
    await page.locator('#close-lean-project').click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#source').inputValue(), draft);
    assert.equal(await page.locator('#source-check').innerText(), originalStatus);
    assert.deepEqual(runs, []);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS Lean project precheck: local and GitHub, retry, cancellation, draft isolation (${locale})`);
  }
} finally {
  await browser?.close();
  service.server.close();
  await fs.rm(folder, { recursive: true, force: true });
}

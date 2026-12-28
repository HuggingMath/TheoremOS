import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { WebStorage } from '../../apps/web/storage';
import { WebTrajectories } from '../../apps/web/trajectory';
import { loadWebSample } from '../../apps/web/sample';

const output = path.resolve(import.meta.dirname, '../../out');
const assets = path.join(output, 'web');
const chunk = (await fs.readdir(path.join(assets, 'chunks'))).find(name => /^runViews-.*\.js$/u.test(name));
assert.ok(chunk);
const storage = new WebStorage();
const fixture = loadWebSample()!.run;
const at = (sequence: number) => new Date(Date.UTC(2026, 9, 1, 1, 0, sequence)).toISOString();
const sample = {
  id: fixture.id,
  source: 'theorem demo (n : Nat) : n ^ 3 % 6 = n % 6 := by sorry',
  researchMode: 'skill',
  nativeTeamCapacity: 4,
  status: 'running',
  createdAt: at(0),
  updatedAt: at(4000),
  actions: { count: 3000, dropped: 1000 },
  events: [{ sequence: 1, at: at(4000), type: 'turn_started', details: { turn: 406 }, message: '' }],
  observation: {
    solverRunId: 'solver-local',
    sequence: 4000,
    inspection: { tasks: [], workers: [], edits: [], groups: [] },
    guidance: [],
  },
};
const base = { workerId: 'solver', phase: 'completed', status: 'done' } as const;
for (let sequence = 1; sequence <= 3000; sequence++)
  storage.saveAction('local', sample.id, {
    ...base,
    sequence,
    itemId: String(sequence),
    at: at(sequence),
    ...(sequence % 40 === 0
      ? ({
          kind: 'message',
          textSource: 'commentary',
          text: `检查各个余数的立方，第 ${sequence / 40} 次记录。`,
        } as const)
      : ({ kind: 'reasoning', text: 'internal-only' } as const)),
  });
storage.saveResearchTail('local', sample.id, {
  ...base,
  sequence: 3999,
  itemId: 'check',
  at: at(3999),
  kind: 'command',
  status: 'failed',
  lean: { passed: false, messages: [{ severity: 'error', file: 'Trial.lean', text: 'unsolved goals: n ^ 3 % 6 = n % 6' }] },
});
storage.saveResearchTail('local', sample.id, {
  ...base,
  sequence: 4000,
  itemId: 'update',
  at: at(4000),
  kind: 'message',
  textSource: 'commentary',
  text: '已检查零值情况。接下来会核对自然数各个余数的立方，确认能否直接处理一般情形。',
});
const service = new WebTrajectories(storage);
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [600, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 1010 }, locale: 'zh-CN' });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://localhost') return route.abort();
      if (url.pathname === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html lang="zh"><meta charset="utf-8"><link rel="stylesheet" href="/app.css"><body style="overflow:auto;height:auto;background:white"><main style="padding:12px" class="trajectory-workspace"></main></body></html>',
        });
      return route.fulfill({ path: path.join(assets, url.pathname) });
    });
    await page.exposeFunction('trajectoryPage', (address: string) => {
      const query = new URL(address, 'http://localhost').searchParams;
      const trajectory = service.page(
        'local',
        sample.id,
        {
          after: Number(query.get('after')),
          since: Number(query.get('since')),
          instance: query.get('instance') ?? undefined,
        },
        sample.actions,
      );
      return { trajectory: { ...trajectory, context: { targets: ['demo'], workers: [] } } };
    });
    await page.goto('http://localhost/');
    await page.evaluate(
      async ({ chunk, sample }) => {
        const { TrajectoryView } = await import(`/chunks/${chunk}`);
        const test = window as any;
        test.requests = [];
        const api = async (url: string, init?: RequestInit) => {
          if (url.includes('/trajectory?')) return test.trajectoryPage(url);
          if (url.endsWith('/lead-guidance')) {
            const body = JSON.parse(String(init?.body));
            test.requests.push(body);
            return { receipt: { id: body.id, status: 'queued' } };
          }
          throw new Error(url);
        };
        const view = new TrajectoryView(api, undefined, { allowed: () => test.owner, start: () => {} });
        const root = document.querySelector('main');
        test.owner = true;
        test.run = sample;
        test.render = () => view.update(root, sample);
        view.update(root, sample, (id: string) => {
          test.render();
          view.showNode(sample.id, id);
        });
      },
      { chunk, sample },
    );
    const check = page.locator('[data-research-entry="3999"]');
    const update = page.locator('[data-research-entry="4000"]');
    const draft = page.locator('[data-lead-guidance] textarea');
    const guide = page.locator('[data-lead-guidance] > button');
    await update.waitFor({ timeout: 10_000 });
    assert.doesNotMatch(await page.locator('main').innerText(), /internal-only|0 个任务/u);
    assert.equal(await guide.count(), 0);
    await check.click();
    await page.locator('[data-solution-heading="research:3999"]').waitFor({ timeout: 3000 });
    assert.match(await page.locator('[data-solution-inspector]').innerText(), /unsolved goals/u);
    await guide.click();
    await draft.fill('请先核对这里所用的定义。');
    await update.click();
    assert.equal(await draft.isVisible(), false);
    await check.click();
    assert.equal(await draft.inputValue(), '请先核对这里所用的定义。');
    assert.deepEqual(await page.evaluate(() => (window as any).requests), []);
    await page.screenshot({ path: path.join(output, `native-roadmap-${width}.png`), fullPage: true });
    await page.getByRole('button', { name: '发送指导' }).click();
    const requests = await page.evaluate(() => (window as any).requests);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].solverRunId, sample.observation.solverRunId);
    assert.match(requests[0].text, /#3999.*unsolved goals.*\n请先核对/u);
    assert.match(await page.locator('[data-lead-guidance]').innerText(), /等待 Lead/u);
    await page.evaluate(() => {
      const test = window as any;
      test.run.observation.guidance = [{ id: test.requests[0].id, status: 'delivered' }];
      test.render();
    });
    assert.match(await page.locator('[data-lead-guidance]').innerText(), /已送达 Lead/u);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.evaluate(() => {
      const test = window as any;
      test.owner = false;
      test.render();
    });
    assert.equal(await guide.count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`Native roadmap ${width}px: passed`);
  }
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';
import type { WebLeadGuidance } from '../../apps/web/collaboration';
import { collaborationDetailStorageKey } from '../../apps/web/client/runAwareness';
import type { WebConversation } from '../../apps/web/conversationTypes';
import { webFormalizationDefaults, webFormalizationLimits } from '../../apps/web/formalizationTypes';
import { localeStorageKey } from '../../apps/web/i18n';
import { webAgentActionLimits, webLimits, type WebRun, type WebSession } from '../../apps/web/shared';
import { WebStorage } from '../../apps/web/storage';
import { WebTrajectories } from '../../apps/web/trajectory';

const output = path.resolve(import.meta.dirname, '../../out');
const assets = path.join(output, 'web');
const origin = 'http://localhost';
const started = Date.now() - 4_000_000;
const at = (sequence: number) => new Date(started + 1000 * sequence).toISOString();
const runId = crypto.randomUUID();
const solverRunId = 'solver-local';
const snapshot = {
  schema: 'theoremos.run-observation.v1',
  runId: solverRunId,
  stateDigest: 'a'.repeat(64),
  resultDigest: null,
};
const task = '证明对任意自然数 n，都有 n ^ 3 % 6 = n % 6。';
const source = 'theorem demo (n : Nat) : n ^ 3 % 6 = n % 6 := by sorry';
const latest = '已检查零值情况，接下来核对自然数各个余数的立方。';
const diagnostic = 'unsolved goals: n ^ 3 % 6 = n % 6';
const identifier = `Nat.${'recursiveAddition_'.repeat(18)}lemma`;
const expansion = Array.from({ length: 35 }, (_, index) => `n_{${index}}`).join(' + ');
const provider = { id: 'fixture', name: 'Local fixture', baseUrl: origin };
const defaults = {
  model: 'fixture',
  effort: 'high',
  environment: 'mathlib',
  workers: 1,
  coordination: 'independent',
  maxTurns: 0,
  maxRunSeconds: 0,
} as const;
const actions = { count: 2, dropped: 3998 };
const run: WebRun = {
  ...defaults,
  id: runId,
  title: '立方模六',
  providerId: provider.id,
  researchMode: 'skill',
  status: 'running',
  phase: 'solving',
  createdAt: at(0),
  updatedAt: at(4000),
  task,
  source,
  actions,
  events: [
    { sequence: 1, at: at(3998), type: 'turn_started', details: { workerId: 'solver', turn: 406 }, message: '' },
  ],
  observation: {
    schema: 'theorem-os.web-observation.v1',
    webRunId: runId,
    solverRunId,
    snapshot,
    observedAt: at(4000),
    sequence: 406,
    evidence: 'recorded-not-replayed',
    acceptance: 'not-assessed',
    plan: null,
    sources: [],
    checks: [],
    guidance: [],
    coverage: { sources: 'recorded', checks: 'recorded' },
    inspection: {
      schema: 'theorem-os.run-inspection.v1',
      runId: solverRunId,
      snapshot,
      evidence: 'recorded-not-replayed',
      phase: 'solving',
      problem: {
        id: 'demo',
        statement: task,
        formalStatement: source,
        assumptions: [],
        targets: [{ proofPath: 'Submission.lean', theoremName: 'demo' }],
      },
      configuration: {
        ...defaults,
        researchMode: 'skill',
        buildDigest: 'b'.repeat(64),
        environmentDigest: 'c'.repeat(64),
      },
      turns: 406,
      scheduling: {
        evidence: 'recorded',
        observedWorkers: 1,
        working: 1,
        proofAssignments: 0,
        preparing: 0,
        stopping: 0,
        idle: 0,
        stopped: 0,
      },
      knowledge: {
        status: 'unused',
        evidence: 'recorded',
        attribution: 'fixture',
        retrievalCoverage: 'recorded',
        droppedRetrievals: 0,
        retrievals: [],
        originalUses: [],
        uses: [],
      },
      tokenBudget: null,
      continuation: null,
      mathematics: {
        snapshot: {
          schema: 'theoremos.obligation-snapshot.v1',
          evidence: 'recorded-not-replayed',
          acceptance: 'not-assessed',
          digest: 'd'.repeat(64),
          obligations: [],
          goals: [],
          blockers: [],
          routes: [],
          advisory: [],
        },
        recentChanges: [],
        retainedChangeLimit: 64,
      },
      progress: { checkedProofTasks: 0, conditionalProofTasks: 0, completedResearchTasks: 0, openProofTasks: [] },
      groups: [],
      tasks: [],
      workers: [],
      statementReviews: [],
      edits: [],
    },
  },
};
const conversation: WebConversation = {
  id: crypto.randomUUID(),
  title: run.title,
  createdAt: run.createdAt,
  updatedAt: run.updatedAt,
  runId,
  messages: [
    { id: 'question', role: 'user', kind: 'text', text: task, createdAt: at(0), status: 'complete' },
    { id: 'task', role: 'assistant', kind: 'task', text: '', createdAt: at(0), status: 'complete' },
  ],
};
const session: WebSession = {
  draftOwner: 'local',
  csrfToken: 'local-fixture',
  auth: 'none',
  providers: [provider],
  environments: [
    { id: 'mathlib', name: 'Mathlib', description: 'Local fixture', toolchain: 'leanprover/lean4:v4.36.0' },
  ],
  templates: [],
  defaults,
  limits: webLimits,
  runtime: { ready: true, message: 'Local replay' },
  runs: { runs: [run], version: 'live-research' },
};
const generation = {
  available: true,
  providerId: provider.id,
  model: defaults.model,
  key: 'server',
  limits: webFormalizationLimits,
  defaults: webFormalizationDefaults,
  providers: [{ ...provider, defaultModel: defaults.model, key: 'server' }],
};
const storage = new WebStorage();
const base = { workerId: 'solver', phase: 'completed', status: 'done' } as const;
storage.saveAction('local', runId, {
  ...base,
  sequence: 1,
  itemId: 'begin',
  at: at(1),
  kind: 'message',
  textSource: 'commentary',
  text: '先检查 n 为零的情况。',
});
storage.saveAction('local', runId, {
  ...base,
  sequence: 2,
  itemId: 'source',
  at: at(2),
  kind: 'edit',
  changes: [{ change: 'update', path: 'Submission.lean' }],
});
storage.saveResearchTail('local', runId, {
  ...base,
  sequence: 3997,
  itemId: 'long-diagnostic',
  at: at(3997),
  kind: 'command',
  status: 'failed',
  lean: { passed: false, messages: [{ severity: 'error', text: `unknown identifier: ${identifier}` }] },
});
storage.saveResearchTail('local', runId, {
  ...base,
  sequence: 3998,
  itemId: 'expansion',
  at: at(3998),
  kind: 'message',
  textSource: 'commentary',
  text: `先检查有限和的最后一项是否可以消去。\n\n$$${expansion} + 0$$`,
});
storage.saveResearchTail('local', runId, {
  ...base,
  sequence: 3999,
  itemId: 'check',
  at: at(3999),
  kind: 'command',
  status: 'failed',
  lean: { passed: false, messages: [{ severity: 'error', file: 'Submission.lean', text: diagnostic }] },
});
storage.saveResearchTail('local', runId, {
  ...base,
  sequence: 4000,
  itemId: 'next',
  at: at(4000),
  kind: 'message',
  textSource: 'commentary',
  text: latest,
});
const trajectories = new WebTrajectories(storage);
const browser = await chromium.launch({ headless: true });
try {
  for (const [width, mode] of [
    [1440, 'simple'],
    [1440, 'full'],
    [1024, 'simple'],
    [768, 'simple'],
    [390, 'simple'],
    [320, 'simple'],
  ] as const) {
    const context = await browser.newContext({
      locale: 'zh-CN',
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      viewport: { width, height: width === 320 ? 690 : width === 390 ? 844 : 960 },
    });
    await context.addInitScript(
      ({ locale, detail, mode }) => {
        localStorage.setItem(locale, 'zh');
        localStorage.setItem(detail, mode);
      },
      { locale: localeStorageKey, detail: collaborationDetailStorageKey, mode },
    );
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    const writes: WebLeadGuidance[] = [];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const json = (body: unknown) => route.fulfill({ json: body });
      const base = `/api/runs/${runId}`;
      if (url.origin !== origin) {
        errors.push(`External request: ${url.origin}`);
        return route.abort();
      }
      const endpoint = url.pathname;
      if (request.method() === 'POST' && endpoint === `${base}/lead-guidance`) {
        const guidance = request.postDataJSON() as WebLeadGuidance;
        writes.push(guidance);
        return json({ receipt: { id: guidance.id, status: 'queued' } });
      }
      if (request.method() !== 'GET') {
        errors.push(`Unexpected ${request.method()} ${endpoint}`);
        return route.abort();
      }
      if (!endpoint.startsWith('/api/'))
        return route.fulfill({ path: path.join(assets, endpoint === '/' ? 'index.html' : endpoint) });
      if (endpoint === '/api/session') return json(session);
      if (endpoint === '/api/research/overview') return json({ projects: [], notifications: [] });
      if (endpoint === '/api/runs') return json(session.runs);
      if (endpoint === '/api/runs/stream') return route.fulfill({ status: 204, contentType: 'text/event-stream' });
      if (endpoint === '/api/formalizations') return json({ formalizations: [], generation });
      if (endpoint === '/api/conversations') {
        const { messages: _messages, ...summary } = conversation;
        return json({ conversations: [{ ...summary, answering: false }] });
      }
      if (endpoint === `/api/conversations/${conversation.id}`) return json({ conversation });
      if (endpoint === base) return json({ run });
      const after = Number(url.searchParams.get('after'));
      if (endpoint === `${base}/events`) return json({ events: run.events.filter(event => event.sequence > after) });
      if (endpoint === `${base}/actions`) {
        const page = storage.listActionsAfter('local', runId, after, webAgentActionLimits.page);
        return json({
          actions: page,
          dropped: actions.dropped,
          researchTail:
            (page.at(-1)?.sequence ?? after) >= actions.count ? storage.researchTail('local', runId) : undefined,
        });
      }
      if (endpoint === `${base}/trajectory`) {
        const since = Number(url.searchParams.get('since'));
        const instance = url.searchParams.get('instance') ?? undefined;
        return json({ trajectory: trajectories.page('local', runId, { after, since, instance }, actions) });
      }
      if (writes.length && endpoint === `${base}/commands/${writes[0].id}`)
        return json({ receipt: { id: writes[0].id, status: 'delivered' } });
      errors.push(`Unexpected GET ${endpoint}`);
      return route.fulfill({ status: 404 });
    });
    const screenshot = path.join(output, `live-research-${width}-${mode}`);
    try {
      await page.goto(`${origin}/?chat=${conversation.id}`);
      const summary = page.locator('[data-chat-research]');
      const live = page.locator('[data-live-research]');
      const composer = page.locator('#natural-research');
      const discussion = composer.locator('#formalize-original');
      const guide = composer.locator('[data-lead-guidance]');
      const draft = guide.locator('textarea');
      const question = '为什么要先检查零值？';
      const suggestion = '请核对这一步使用的定义。';
      await summary.filter({ hasText: latest }).waitFor();
      await discussion.fill(question);
      if (width === 1440) {
        await live.waitFor();
        await page.locator('#close-research-output').click();
        await live.waitFor({ state: 'hidden' });
        await discussion.press('End');
        await discussion.press('Space');
        await discussion.press('Backspace');
        assert.equal(await live.isVisible(), false);
      } else assert.equal(await live.isVisible(), false);
      await page.locator('[data-open-research]').click();
      if (width === 320) {
        const first = live.locator('[data-live-entry="1"]');
        assert.equal(await first.count(), 0);
        await live.getByRole('button', { name: /查看更早/u }).click();
        await first.waitFor();
        await live.locator('[data-live-entry="3998"]').click();
        await live.locator('.research-evidence .chat-math-display').waitFor();
        assert.ok(await live.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
        await live.locator('[data-live-entry="3997"]').click();
        const feedback = live.locator('.research-evidence pre');
        assert.ok((await feedback.innerText()).includes(identifier));
        assert.ok(await feedback.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
        assert.ok(await live.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
      }
      await live.getByRole('button', { name: /思路与计划/u }).click();
      assert.equal(await live.locator('[data-live-entry="3999"]').count(), 0);
      assert.equal(await live.locator('[data-live-entry="4000"]').count(), 1);
      await live.getByRole('button', { name: /Lean 检查/u }).click();
      assert.equal(await live.locator('[data-live-entry="4000"]').count(), 0);
      await live.getByRole('button', { name: /全部/u }).click();
      const failure = live.locator('button[data-live-entry="3999"]');
      await failure.click();
      const address = live.locator('[data-guide-entry="3999"]');
      await address.waitFor();
      assert.ok((await live.innerText()).includes(diagnostic));
      assert.match(await live.innerText(), /仅展示部分研究记录/u);
      assert.ok(await live.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: `${screenshot}.png` });
      await address.click();
      await draft.waitFor();
      assert.ok(await draft.evaluate(element => document.activeElement === element));
      assert.equal(await discussion.isVisible(), false);
      assert.ok(await composer.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
      assert.equal(await draft.inputValue(), '');
      assert.match(await guide.innerText(), /#3999/u);
      await draft.fill(suggestion);
      await draft.press('Enter');
      await draft.press('Backspace');
      await guide.getByRole('button', { name: '改为指导整题' }).click();
      assert.equal(await draft.inputValue(), '');
      if (width !== 1440) await page.locator('[data-open-research]').click();
      await address.click();
      assert.equal(await draft.inputValue(), suggestion);
      await composer.locator('[data-chat-discussion-mode]').click();
      await discussion.waitFor();
      assert.equal(await discussion.inputValue(), question);
      await composer.locator('[data-chat-guidance-mode-open]').click();
      await draft.waitFor();
      assert.equal(await draft.inputValue(), suggestion);
      assert.equal(writes.length, 0);
      await page.screenshot({ path: `${screenshot}-guidance.png` });
      await guide.getByRole('button', { name: '发送指导', exact: true }).click();
      await guide.getByText(/等待 Lead 下一轮接收/u).waitFor();
      assert.equal(writes.length, 1);
      const sent = writes[0];
      assert.ok(sent.id);
      assert.equal(sent.solverRunId, solverRunId);
      assert.match(sent.text, /#3999/u);
      assert.ok(sent.text.endsWith(suggestion));
      assert.ok(!sent.text.includes(question));
      assert.ok((await guide.innerText()).includes(sent.id));
      await guide.getByRole('button', { name: '核对指导回执' }).click();
      await guide.getByText(/已送达 Lead/u).waitFor();
      await composer.locator('[data-chat-discussion-mode]').click();
      assert.equal(await discussion.inputValue(), question);
      assert.equal(writes.length, 1);
      assert.deepEqual(errors, []);
      console.log(`Live research ${width}px ${mode}: passed`);
    } catch (error) {
      console.error({ width, mode, errors });
      await page.screenshot({ path: `${screenshot}-failed.png` });
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

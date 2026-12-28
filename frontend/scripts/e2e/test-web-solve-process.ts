#!/usr/bin/env bun
import { cubeTactic } from '../../tests/helpers/residueFixture';
import { clickWorkbenchAction, openAdvancedChatSettings, openChatResultDetails } from './web-ui-controls';
// The solving process: the checklist under the task's status, and the live workspace beside it on a wide screen.
// Local fixtures only: a formalization and a run are replayed through a runner. No model, no Lean.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { readWebConfig } from '../../apps/web/config';
import { createWebService } from '../../apps/web/server';
import type { WebRunner } from '../../apps/web/runner';
import type { WorkerFormalizationInput, WorkerFormalizationMessage } from '../../apps/web/formalizationTypes';
import type { WorkerInput, WorkerMessage } from '../../apps/web/shared';
import { localeStorageKey } from '../../apps/web/i18n';
import { webCheckedLeanFixture } from '../../tests/helpers/webCheckedLeanFixture';
import { webFormalizationEvidence, webFormalizationStatement } from '../../tests/helpers/webFormalizationFixture';
import { audit } from './web-a11y';
import { deferred, freePort, settled, startBrowser } from './web-scenario';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const output = globalThis.process.env.THEOREMOS_TEST_OUTPUT ?? path.join(root, 'out/web-solve-process');
await fs.access(path.join(root, 'out/web/app.js')).catch(() => {
  throw new Error('Run bun run build:web before the solve process check.');
});
await fs.mkdir(output, { recursive: true });
const original = webFormalizationStatement;
const statement = 'theorem cube_mod_six (n : Nat) : n ^ 3 % 6 = n % 6 := by\n  sorry';
// Both versions must be long enough to retain a stale scroll offset when switching checks.
const sourceTail = '\n-- proof context'.repeat(120);
const leanBin = globalThis.process.env.LEAN_TEST_BIN;
let realLeanProcesses = 0;
function diagnostic(source: string, severity: 'error' | 'warning', expectedLine: number, fallback: string) {
  if (!leanBin) return { severity, line: expectedLine, text: fallback };
  const result = spawnSync(leanBin, ['--stdin', '--json'], { input: source, encoding: 'utf8', timeout: 30000 });
  if (result.pid > 0) realLeanProcesses++;
  if (result.error) throw result.error;
  assert.equal(result.status, severity === 'error' ? 1 : 0, result.stderr);
  const messages = result.stdout.trim().split('\n').map(line => JSON.parse(line));
  const match = messages.find(message => message.severity === severity && message.pos?.line === expectedLine);
  assert.ok(match?.data, result.stdout);
  return { severity, line: match.pos.line, column: match.pos.column, text: match.data };
}
const sorryWarning = diagnostic(statement, 'warning', 1, 'declaration uses sorry');
let sameLineChecks = false;
let shortTrace = false;
const checkedText = statement.replace('sorry', 'unknown_tactic') + sourceTail;
const latestError = diagnostic(checkedText, 'error', 2, 'unknown tactic');
const solved = statement.replace('sorry', cubeTactic);
const lean = (passed: boolean, line?: number) => ({
  passed,
  messages: passed ? [] : [{ severity: 'error' as const, text: 'unknown tactic', ...(line ? { line } : {}) }],
});
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
let pending:
  { input: WorkerFormalizationInput; send(message: WorkerFormalizationMessage): void; resolve(): void } | undefined;
let runInput: WorkerInput | undefined;
function runNotStarted(): never {
  throw new Error('Expected an active proof run');
}
let appendEdits: (prefix: string) => Promise<void> = runNotStarted;
let repeatFailure: () => void = runNotStarted;
let longFailure: () => void = runNotStarted;
const longName = 'missing_' + 'lemma_'.repeat(42) + 'end';
let multipleErrors: () => void = runNotStarted;
// The proof stays live until the reader has looked at it; the test releases the end of the run itself.
let releaseRun: (() => void) | undefined;
const runner: WebRunner = {
  async readiness() {
    return { ready: true, nativeTeam: true, message: '本地解题过程验证环境' };
  },
  formalize(input, send, signal) {
    return new Promise<void>(resolve => {
      pending = { input: structuredClone(input), send, resolve };
      signal.addEventListener('abort', () => resolve(), { once: true });
    });
  },
  async run(input, send, signal) {
    const earlierSource = statement.replace('sorry', sameLineChecks ? 'exact earlier_tactic' : '\n  earlier_tactic') + sourceTail;
    const earlierError = diagnostic(earlierSource, 'error', sameLineChecks ? 2 : 3,
      sameLineChecks ? 'Unknown identifier `earlier_tactic`' : 'unknown tactic');
    runInput = structuredClone(input);
    const progress = (event: string, message: string, details?: Record<string, unknown>) =>
      send({ type: 'progress', event, message, ...(details ? { details } : {}) });
    const action = (body: Record<string, unknown>) => {
      if (shortTrace && body.itemId !== '1:c1') return;
      send({ type: 'action', action: body as never });
    };
    repeatFailure = () => action({
      workerId: 'solver', itemId: '1:repeat', phase: 'completed', kind: 'command', status: 'failed',
      command: "theorem-os check-lean --file 'Submission.lean'",
      lean: webCheckedLeanFixture(checkedText, false, [latestError]),
    });
    longFailure = () => {
      const source = statement.replace('sorry', `exact ${longName}`);
      const error = diagnostic(source, 'error', 2, `Unknown identifier ${longName}`);
      action({
        workerId: 'solver', itemId: '1:long', phase: 'completed', kind: 'command', status: 'failed',
        command: "theorem-os check-lean --file 'Submission.lean'",
        lean: webCheckedLeanFixture(source, false, [error]),
      });
    };
    multipleErrors = () => action({
      workerId: 'solver', itemId: '1:multiple', phase: 'completed', kind: 'command', status: 'failed',
      command: "theorem-os check-lean --file 'Submission.lean'",
      lean: webCheckedLeanFixture(checkedText, false, Array.from({ length: 10 }, (_, index) => ({
        ...latestError, line: 2 + index * 10,
      }))),
    });
    appendEdits = async prefix => {
      for (let index = 0; index < 7; index++) {
        action({
          workerId: 'solver', itemId: `1:${prefix}-edit-${index}`, phase: 'completed', kind: 'edit', status: 'done',
          changes: [{ path: `${prefix}${index}.lean` }],
        });
        progress('proof_checked', 'Lean 检查通过', { workerId: 'solver', passed: true });
        await sleep(5);
      }
    };
    progress('solve_started', '开始解题');
    progress('research_action', '直接求解', { workerId: 'solver', operation: 'direct' });
    await sleep(20);
    progress('turn_started', '第 1 轮', { workerId: 'solver', turn: 1 });
    for (let index = 0; !shortTrace && index < 4; index++) {
      action({
        workerId: 'solver',
        itemId: `1:earlier-edit-${index}`,
        phase: 'completed',
        kind: 'edit',
        status: 'done',
        changes: [{ path: `Draft${index}.lean` }],
      });
      progress('proof_checked', 'Lean 检查通过', { workerId: 'solver', passed: true });
      await sleep(5);
    }
    action({
      workerId: 'solver',
      itemId: '1:initial-edit',
      phase: 'completed',
      kind: 'edit',
      status: 'done',
      changes: [{ path: 'Submission.lean' }],
    });
    action({
      workerId: 'solver',
      itemId: '1:placeholder',
      phase: 'completed',
      kind: 'command',
      status: 'done',
      command: "theorem-os check-lean --file 'Submission.lean'",
      lean: webCheckedLeanFixture(statement, true, [sorryWarning]),
    });
    action({
      workerId: 'solver',
      itemId: '1:c0',
      phase: 'completed',
      kind: 'command',
      status: 'failed',
      command: "theorem-os check-lean --file 'Submission.lean'",
      lean: webCheckedLeanFixture(earlierSource, false, [earlierError]),
    });
    action({
      workerId: 'solver',
      itemId: '1:failed-edit',
      phase: 'completed',
      kind: 'edit',
      status: 'failed',
      changes: [{ path: 'Auxiliary.lean' }],
    });
    send({
      type: 'artifact',
      artifact: { source: checkedText, workerId: 'solver', capturedAt: new Date().toISOString(), status: 'candidate' },
    } as WorkerMessage);
    action({
      workerId: 'solver',
      itemId: '1:c1',
      phase: 'started',
      kind: 'command',
      status: 'running',
      command: "theorem-os check-lean --file 'Submission.lean'",
    });
    const finalSource = shortTrace ? statement.replace('sorry', 'exact true') : checkedText;
    const finalError = shortTrace
      ? diagnostic(finalSource, 'error', 2, 'Type mismatch\n  true\nhas type\n  Bool\nbut is expected to have type\n  n ^ 3 % 6 = n % 6')
      : latestError;
    action({
      workerId: 'solver',
      itemId: '1:c1',
      phase: 'completed',
      kind: 'command',
      status: 'failed',
      exitCode: 1,
      command: "theorem-os check-lean --file 'Submission.lean'",
      output: `error: ${finalError.text}`,
      lean: webCheckedLeanFixture(finalSource, false, [finalError]),
    });
    progress('proof_check_started', 'Lean 检查', { workerId: 'solver', turn: 1 });
    const held = deferred();
    releaseRun = held.resolve;
    await Promise.race([
      held.promise,
      new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true })),
    ]);
    if (signal.aborted) return;
    action({
      workerId: 'solver',
      itemId: '1:e1',
      phase: 'started',
      kind: 'edit',
      status: 'running',
      changes: [{ path: 'Submission.lean' }],
    });
    action({
      workerId: 'solver',
      itemId: '1:e1',
      phase: 'completed',
      kind: 'edit',
      status: 'done',
      changes: [{ path: 'Submission.lean' }],
    });
    progress('turn_started', '第 2 轮', { workerId: 'solver', turn: 2 });
    progress('proof_checked', 'Lean 检查通过', { workerId: 'solver', passed: true });
    progress('candidate_selected', '选定候选', { workerId: 'solver' });
    progress('evaluation_started', '独立验收', { workerId: 'solver' });
    progress('evaluation_finished', '验收通过', { status: 'passed' });
    send({
      type: 'result',
      result: { status: 'evaluated_passed', proof: solved, report: { status: 'evaluated_passed' } },
    } as WorkerMessage);
  },
};
const port = await freePort(),
  origin = `http://127.0.0.1:${port}`;
const dataRoot = await fs.mkdtemp(path.join(tmpdir(), 'theoremos-solve-process-'));
const config = readWebConfig({
  THEOREMOS_WEB_PORT: String(port),
  THEOREMOS_WEB_PUBLIC_URL: origin,
  THEOREMOS_WEB_STATIC_ROOT: path.join(root, 'out/web'),
  THEOREMOS_WEB_DATA_ROOT: dataRoot,
});
// Trusted test configuration bypasses the public configuration's HTTPS requirement for this loopback fixture.
config.providers = [{ id: 'sub2api', name: 'Local fixture', baseUrl: 'http://127.0.0.1:1/v1' }];
const service = createWebService(config, runner);
const checks: string[] = [],
  errors: string[] = [];
const mark = (name: string) => {
  checks.push(name);
  console.log(`PASS ${name}`);
};
async function eventually(check: () => boolean, _description: string) {
  const until = Date.now() + 15_000;
  while (!check()) {
    assert.ok(Date.now() < until, _description);
    await sleep(40);
  }
}
async function credentials(page: Page) {
  if (!(await page.locator('#formalize-key').isVisible())) await clickWorkbenchAction(page, '#open-settings');
  await page.locator('#formalize-key').fill('sk-disposable-browser-fixture');
  await openAdvancedChatSettings(page);
  if (await page.locator('#formalize-environment').isEnabled())
    await page.locator('#formalize-environment').selectOption('standard');
  await page.locator('#formalize-start:enabled').waitFor();
}
const process = (page: Page) => page.locator('[data-solve-process]');
const live = (page: Page) => page.locator('#chat-live-panel');
const visibleFraction = (element: Element) => new Promise<number>(resolve => {
  const observer = new IntersectionObserver(([entry]) => {
    observer.disconnect();
    resolve(entry!.intersectionRatio);
  });
  observer.observe(element);
});
const artifact = (page: Page) => page.evaluate(() => document.body.dataset.chatArtifact ?? '');

let browser: Browser | undefined, activePage: Page | undefined, failure: unknown;
try {
  browser = await startBrowser(service.server, port);
  for (const width of [1440, 390, 375]) {
    shortTrace = width === 375;
    sameLineChecks = width === 390;
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    {
      // Exercise identical displayed times even if the worker events cross a second boundary.
      await context.addInitScript(() => {
        const prototype = Intl.DateTimeFormat.prototype;
        const format = Object.getOwnPropertyDescriptor(prototype, 'format')!.get!;
        Object.defineProperty(prototype, 'format', {
          configurable: true,
          get() {
            const options = this.resolvedOptions();
            if (options.hour && options.minute && options.second && !options.year && !options.day) {
              return () => '12:34:56';
            }
            return format.call(this);
          },
        });
      });
    }
    context.setDefaultTimeout(15_000);
    context.setDefaultNavigationTimeout(30_000);
    await context.addInitScript(key => localStorage.setItem(key, 'zh'), localeStorageKey);
    const page = (activePage = await context.newPage());
    const writes: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (!['GET', 'HEAD'].includes(request.method()))
        writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });
    pending = undefined;
    runInput = undefined;
    releaseRun = undefined;
    await page.goto(origin);
    await page.locator('#formalize-original').waitFor();
    await page.locator('#formalize-original').fill(original);
    await credentials(page);
    await page.locator('#formalize-start').click();
    await eventually(() => Boolean(pending), 'The formalization starts');
    await page.locator('.research-conversation-status').waitFor();
    await page.locator('.chat-messages[data-conversation]').waitFor();
    assert.equal(
      await page.locator('[data-chat-mathematics], [data-chat-math-summary]').count(),
      0,
      'a formalization without mathematical records has no empty progress section',
    );
    const formalization = pending!;
    formalization.send({ type: 'progress', progress: { phase: 'compiling', round: 1, tokens: 1200 } });
    // Rounds the host recorded: a plan, a statement, a Lean compilation that failed, its feedback, a second try.
    formalization.send({
      type: 'activity',
      activity: {
        type: 'step',
        step: {
          round: 1,
          step: 'role',
          workerId: 'r1-plan-1',
          role: 'plan',
          slot: 'plan-1',
          state: 'finished',
          summary: { taskKind: 'prove', sections: [{ kind: 'conclusions', items: [original] }] },
        },
      },
    });
    formalization.send({
      type: 'activity',
      activity: { type: 'step', step: { round: 1, step: 'compile', state: 'started', source: statement } },
    });
    formalization.send({
      type: 'activity',
      activity: {
        type: 'step',
        step: { round: 1, step: 'compile', state: 'failed', source: statement, lean: lean(false, 2) },
      },
    });
    formalization.send({
      type: 'activity',
      activity: {
        type: 'step',
        step: { round: 1, step: 'revision', stage: 'round', text: 'Lean 报错：第 2 行 unknown tactic。' },
      },
    });
    await page.locator('[data-chat-math-finding]').waitFor({ state: 'attached' });
    assert.equal(
      await page.locator('[data-chat-math-summary]').count(),
      0,
      'the original task is not repeated as a new mathematical update',
    );
    assert.equal(
      await page.locator('[data-chat-result-more]').getAttribute('open'),
      null,
      'Detailed progress starts behind one disclosure',
    );
    await openChatResultDetails(page);
    assert.ok(
      (await page.locator('[data-chat-math-finding]').innerText()).includes(original),
      'opening the details retains the original recorded statement',
    );
    await process(page).waitFor();
    await page.locator('.solve-process-title').filter({ hasText: '解题过程' }).waitFor();
    // 简洁, the default reading, keeps the diagnostic records to one line while the task runs.
    assert.equal(await process(page).getAttribute('open'), null, 'The recorded diagnostic process starts folded');
    await process(page).locator(':scope > summary').click();
    await page.waitForFunction(() => document.querySelectorAll('.solve-stage[data-stage]').length >= 3);
    assert.equal(await process(page).getAttribute('open'), '', 'The reader can open the detailed execution records');
    assert.match(await page.locator('.solve-stage[data-stage="formalize"]').innerText(), /形式化原题/u);
    assert.match(await process(page).innerText(), /编译检查|第 1 轮/u);
    assert.equal(await page.locator('.solve-stage[data-stage="prove"]').count(), 1);
    assert.equal(await page.locator('.solve-stage[data-stage="verify"]').count(), 1);
    mark(`${width}px: the reader opens the formalization's rounds, compile and feedback when needed`);

    formalization.send({ type: 'result', status: 'approved', evidence: webFormalizationEvidence(formalization.input) });
    formalization.resolve();
    await eventually(() => Boolean(runInput), 'The confirmed statement starts one proof');
    await eventually(() => runInput!.input.source.length > 0, 'The proof receives the statement');
    assert.equal(runInput!.input.nativeTeamCapacity, 4, 'Automatic research uses the native team by default');
    assert.equal(runInput!.input.planApproval, undefined);
    // A wide screen's check rows open the workspace beside the chat; a phone's open their record in place.
    await page.waitForFunction(
      wide => document.querySelectorAll(wide ? '[data-solve-check]' : '.solve-row[data-solve-row]').length > 0,
      width === 1440,
      { timeout: 15_000 },
    );
    await page.locator('.research-conversation-meta').waitFor();
    assert.match(await page.locator('.research-conversation-meta').innerText(), /\d\d:\d\d/u);
    assert.match(await page.locator('.research-conversation-meta').innerText(), /Token 1200/u);
    assert.equal(await page.locator('[data-research-stop]').isVisible(), true);
    const runningDetails = page.locator('[data-chat-result-more]'),
      status = page.locator('.research-conversation-status');
    await runningDetails.locator(':scope > summary').click();
    assert.equal(await runningDetails.getAttribute('open'), null);
    assert.equal(
      await status.locator('.research-conversation-meta, [data-research-artifact="live"]').count(),
      0,
      'Simple status leaves timing, token use and the live workspace in the details',
    );
    assert.doesNotMatch(await status.innerText(), /\d\d:\d\d|Token 1200|实时工作区/u);
    assert.equal(await page.locator('.research-conversation-meta').isVisible(), false);
    assert.equal(await page.locator('[data-research-artifact="live"]').isVisible(), false);
    assert.equal(
      await status.locator('.chat-task-status-line [data-research-stop]').isVisible(),
      true,
      'Stopping remains available beside the running status with details closed',
    );
    await page.screenshot({ path: path.join(output, `running-status-${width}.png`), fullPage: true });
    await openChatResultDetails(page);
    assert.equal(
      await page.locator('.research-conversation-meta').count(),
      1,
      'Elapsed time and token use have one place',
    );
    assert.equal(await runningDetails.locator('.research-conversation-meta').isVisible(), true);
    assert.match(
      await runningDetails.locator('.research-conversation-meta').innerText(),
      /\d\d:\d\d[\s\S]*Token 1200/u,
    );
    assert.equal(await page.locator('[data-research-artifact="live"]').count(), 1, 'The live workspace has one entry');
    assert.equal(await runningDetails.locator('[data-research-artifact="live"]').isVisible(), true);
    // The run's own Lean check arrives with its action, a moment after the run starts.
    await page.waitForFunction(
      () => /自查|Lean 检查/u.test(document.querySelector('.solve-stage[data-stage="prove"]')?.textContent ?? ''),
      undefined,
      { timeout: 15_000 },
    );
    assert.match(await page.locator('.solve-stage[data-stage="prove"]').innerText(), /自查|Lean 检查/u);
    mark(`${width}px: the running proof shows its elapsed time, tokens, stop and its Agent's Lean check`);
    if (shortTrace) {
      await page.locator('[data-research-artifact="live"]').click();
      await live(page).locator('[data-live-tab="plan"]').click();
      const lane = live(page).locator('[data-agent-trace]').first();
      const latestFile = lane.locator('summary [data-trace-latest] bdi');
      await latestFile.waitFor();
      await lane.locator(':scope > summary').click();
      const check = lane.locator('ol [data-trace-check]');
      await check.locator('.pm-trace-error').waitFor();
      assert.ok(await latestFile.isHidden());
      const latestShortcut = lane.locator('[data-open-latest]');
      assert.ok(await latestShortcut.isHidden());
      assert.ok(await lane.locator('summary [data-trace-latest]').isHidden());
      assert.match(await check.innerText(), /Submission\.lean/u);
      await lane.locator(':scope > summary').click();
      assert.ok(await latestShortcut.isVisible());
      assert.ok(await latestFile.isVisible());
      await lane.locator(':scope > summary').click();
      assert.ok(await check.isVisible());
      assert.match(await check.locator('.pm-trace-error').innerText(), /type mismatch/iu);
      const mismatch = lane.locator('ol > li').filter({ hasText: /type mismatch/iu });
      const disclosure = mismatch.locator('.pm-trace-message summary');
      const message = mismatch.locator('.pm-trace-message pre');
      assert.ok(await message.isHidden());
      await disclosure.press('Enter');
      assert.match(await message.innerText(), /Bool[\s\S]+n \^ 3 % 6 = n % 6/u);
      assert.match(await check.locator('.pm-trace-error').innerText(), /type mismatch/iu);
      assert.ok(await message.evaluate(body => body.scrollWidth <= body.clientWidth + 1));
      await lane.screenshot({ path: path.join(output, 'trace-diagnostic-375.png') });
      await disclosure.press('Space');
      assert.ok(await message.isHidden());
      assert.equal(await lane.locator('[data-trace-history], .pm-trace-filter').count(), 0);
      await lane.screenshot({ path: path.join(output, 'short-trace-375.png') });
      const original = await check.getAttribute('data-trace-check');
      shortTrace = false;
      repeatFailure();
      await lane.locator('.pm-trace-error').nth(1).waitFor({ timeout: 5000 });
      assert.ok(await latestFile.isVisible());
      const reasons = await lane.locator('.pm-trace-error').allInnerTexts();
      assert.match(reasons[0]!, /unknown tactic/iu);
      assert.match(reasons[1]!, /type mismatch/iu);
      assert.equal(await lane.locator('[data-trace-history], .pm-trace-filter').count(), 0);
      await lane.screenshot({ path: path.join(output, 'compare-errors-375.png') });
      longFailure();
      const longRow = lane.locator('ol > li').filter({ hasText: 'missing_lemma_' });
      const preview = longRow.locator('.pm-trace-error');
      await preview.waitFor({ timeout: 5000 });
      assert.match(await preview.innerText(), /^.{1,72}…$/u);
      await lane.screenshot({ path: path.join(output, 'long-preview-375.png') });
      await longRow.locator('summary').press('Enter');
      const full = longRow.locator('pre');
      await preview.waitFor({ state: 'hidden' });
      assert.ok((await full.innerText()).includes(longName));
      assert.equal((await longRow.innerText()).match(/missing_lemma_/gu)?.length, 1);
      assert.ok(await full.evaluate(body => body.scrollWidth <= body.clientWidth + 1));
      await lane.screenshot({ path: path.join(output, 'long-expanded-375.png') });
      await longRow.locator('summary').press('Space');
      await full.waitFor({ state: 'hidden' });
      await preview.waitFor({ state: 'visible' });
      await disclosure.press('Enter');
      await message.waitFor();
      await appendEdits('Streaming');
      await lane.getByText('Streaming6.lean', { exact: true }).waitFor();
      const passedRows = lane.locator('ol > li:has([data-result="passed"])');
      await page.mouse.move(0, 0);
      assert.ok(await lane.locator('ol > li time').evaluateAll(times => times.every((time, index) => {
        const second = (element: Element) => Math.floor(Date.parse(element.getAttribute('datetime')!) / 1000);
        const repeated = index > 0 && second(time) === second(times[index - 1]!);
        return time.hasAttribute('data-repeated') === repeated;
      })), 'Only consecutive events from the same real second share a timestamp');
      const repeated = passedRows.locator('button:has(time[data-repeated])').first();
      const timestamp = repeated.locator('time');
      await timestamp.waitFor({ state: 'attached', timeout: 3000 });
      assert.notEqual(await timestamp.evaluate(time => getComputedStyle(time).clipPath), 'none');
      await repeated.focus();
      assert.equal(await timestamp.evaluate(time => getComputedStyle(time).clipPath), 'none');
      await disclosure.focus();
      assert.ok(await passedRows.evaluateAll(rows => rows.length > 0 && rows.every(row => {
        const boxes = ['.pm-tone-mark + span', '[data-result]', 'time'].map(selector =>
          row.querySelector(selector)!.getBoundingClientRect());
        return Math.max(...boxes.map(box => box.top)) < Math.min(...boxes.map(box => box.bottom)) &&
          boxes[0]!.right <= boxes[1]!.left && boxes[1]!.right <= boxes[2]!.left;
      })), 'Passed checks share a row with their timestamps without overlapping');
      assert.equal(await lane.locator('ol > li').count(), 7);
      assert.ok(await message.isVisible());
      assert.match(await message.innerText(), /Bool/u);
      await lane.screenshot({ path: path.join(output, 'streaming-diagnostic-375.png') });
      await page.setViewportSize({ width: 320, height: 1000 });
      const sample = await passedRows.first().evaluateHandle(row => {
        const copy = row.cloneNode(true) as HTMLElement;
        const file = document.createElement('code');
        file.textContent = 'ParityDecompositionUpperBound.lean';
        copy.querySelector('.pm-tone-mark + span')!.replaceChildren('Self-check #12 ', file);
        copy.querySelector('[data-result]')!.textContent = 'Passed';
        row.before(copy);
        return copy;
      });
      try {
        await sample.screenshot({ path: path.join(output, 'passed-file-320.png') });
        assert.ok(await sample.evaluate(row => {
          const label = row.querySelector('.pm-tone-mark + span')!.getBoundingClientRect();
          const result = row.querySelector('[data-result]')!.getBoundingClientRect();
          const time = row.querySelector('time')!.getBoundingClientRect();
          return label.bottom <= result.top && result.top === time.top && result.right <= time.left &&
            label.width >= row.clientWidth * 0.75 && row.scrollWidth <= row.clientWidth + 1;
        }), 'Long file names get the full label row above the result and time');
      } finally {
        await sample.evaluate(row => row.remove());
        await page.setViewportSize({ width, height: 1000 });
      }
      const history = lane.locator('[data-trace-history]');
      await history.press('Enter');
      await lane.locator('ol > li:nth-child(7):focus-within').waitFor({ timeout: 3000 });
      await history.press('Space');
      await lane.locator('ol > li:nth-child(8)').waitFor({ state: 'detached' });
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
      assert.ok(await history.evaluate(button => button === document.activeElement), 'Closing history keeps focus above the pinned diagnostic');
      assert.ok(await message.isVisible());
      await disclosure.press('Space');
      await message.waitFor({ state: 'detached' });
      assert.equal(await lane.locator('ol > li').count(), 6);
      await lane.locator('[data-trace-history]:focus').waitFor({ timeout: 3000 });
      await history.click();
      await lane.locator(`[data-trace-check="${original}"]`).click();
      await live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'exact true' }).waitFor();
      mark('375px: one failed check previews the error and opens the marked source');
      releaseRun!();
      await context.close();
      activePage = undefined;
      continue;
    }
    if (width === 1440) {
      assert.notEqual(
        await artifact(page),
        'live',
        'Simple reading keeps the conversation on one surface while the proof runs',
      );
      assert.equal(await live(page).isVisible(), false);
      await page.locator('[data-research-artifact="live"]').click();
      await page.waitForFunction(() => document.body.dataset.chatArtifact === 'live');
      assert.equal(await live(page).isVisible(), true);
      const planTab = live(page).locator('[data-live-tab="plan"]');
      const fileTab = live(page).locator('[data-live-tab="file"]');
      const fileOutcome = fileTab.locator('.live-tab-outcome[data-tone]');
      await planTab.click();
      const lane = live(page).locator('[data-agent-trace]').first();
      const shortcut = lane.locator('[data-open-latest]');
      await shortcut.press('Enter');
      const markedSource = live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'unknown_tactic' });
      await markedSource.waitFor();
      const startMarker = markedSource.locator('[data-lean-column]');
      if (leanBin) {
        assert.equal(await startMarker.count(), 1);
        assert.equal(await startMarker.evaluate(marker => {
          const range = document.createRange();
          range.selectNodeContents(marker.closest('.lean-line')!);
          range.setEndBefore(marker);
          return Array.from(range.toString()).length;
        }), latestError.column, 'The rendered marker follows the compiler’s zero-based code point column');
        assert.equal(await startMarker.evaluate(marker => getComputedStyle(marker, '::after').borderBottomWidth), '2px');
      } else {
        assert.equal(await startMarker.count(), 0, 'A line-only diagnostic has no invented source position');
      }
      await planTab.click();
      assert.equal(await lane.getAttribute('open'), null);
      assert.ok(await shortcut.evaluate(button => button === document.activeElement));
      assert.equal(await shortcut.getAttribute('data-open-latest'), await lane.locator('[data-trace-check]').first().getAttribute('data-trace-check'));
      await lane.locator('summary').click();
      const history = lane.locator('[data-trace-history]');
      await history.waitFor();
      assert.equal(await lane.locator('ol > li').count(), 6);
      assert.deepEqual(await lane.locator('.pm-trace-error').allInnerTexts(), [latestError.text.trim()]);
      assert.doesNotMatch(await lane.innerText(), /Draft0\.lean/u);
      const failures = lane.getByRole('checkbox', { name: /只看失败的 Lean 核验/u });
      await failures.check();
      assert.equal(await lane.locator('ol > li').count(), 2);
      assert.equal(await lane.locator('[data-trace-check] [data-result="failed"]').count(), 2);
      assert.equal(await history.count(), 0);
      await failures.press('Space');
      assert.equal(await lane.locator('ol > li').count(), 6);
      await history.press('Enter');
      await lane.getByText('Draft0.lean', { exact: true }).waitFor();
      const firstOlderRow = lane.locator('ol > li:nth-child(7):focus-within');
      await firstOlderRow.waitFor();
      assert.ok(await firstOlderRow.evaluate(visibleFraction) >= 0.99, 'First older operation fits the desktop trace');
      await history.press('Enter');
      assert.equal(await lane.locator('ol > li').count(), 6);
      assert.ok(await history.evaluate(visibleFraction) >= 0.99, 'Collapsed desktop history control is visible');
      await history.click();
      const traceCheck = lane.locator('ol [data-trace-check]').first();
      const earlier = lane.locator('ol [data-trace-check]').nth(1);
      const warningCheck = lane.locator('[data-trace-check]').filter({
        has: page.locator('[data-result="muted"]').filter({ hasText: /sorry/u }),
      });
      assert.ok(await warningCheck.locator('.pm-tone-mark[data-warning="sorry"] svg').isVisible());
      assert.equal(await warningCheck.locator('[data-pm-tone="done"]').count(), 0);
      assert.equal(await warningCheck.locator('[data-result]').getAttribute('data-warning'), 'sorry');
      await warningCheck.click();
      assert.equal(await fileOutcome.innerText(), '含 sorry');
      assert.ok(await fileOutcome.locator('svg').isVisible());
      await live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'theorem cube_mod_six' }).waitFor({ timeout: 5000 });
      await planTab.click();
      assert.ok(await warningCheck.evaluate(button => button === document.activeElement));
      assert.equal(await warningCheck.getAttribute('aria-current'), 'true');
      assert.equal(await lane.locator('[data-trace-check][aria-current="true"]').count(), 1);
      const edits = lane.locator('li > div').filter({ has: page.locator('code') });
      await edits.filter({ hasText: 'Submission.lean' }).locator('[data-pm-tone="done"]').waitFor();
      const failedEdit = edits.filter({ hasText: 'Auxiliary.lean' });
      await failedEdit.locator('[data-pm-tone="failed"]').waitFor();
      assert.ok(await failedEdit.locator('time').getAttribute('datetime'));
      for (const width of [640, 480, 280]) {
        await lane.evaluate((element, size) => { element.style.maxWidth = `${size}px`; }, width);
        assert.ok(await failedEdit.evaluate(row => {
          const label = row.querySelector('code')!.parentElement!.getBoundingClientRect();
          const result = row.querySelector('[data-result]')?.getBoundingClientRect();
          const time = row.querySelector('time')!.getBoundingClientRect();
          const narrow = row.closest('[data-agent-trace]')!.clientWidth <= 480;
          if (row.scrollWidth > row.clientWidth + 1) return false;
          if (!result) return label.right <= time.left && Math.abs(label.top - time.top) < 2;
          return result.right <= time.left + 1 && Math.abs(result.top - time.top) < 2 &&
            (narrow ? label.bottom <= result.top : label.right <= result.left);
        }), `Agent edit label, outcome and time fit at ${width}px`);
        await lane.screenshot({ path: path.join(output, `agent-rows-${width}.png`) });
      }
      await lane.evaluate(element => { element.style.removeProperty('max-width'); });
      assert.match(await lane.locator('ol').innerText(), /第 2 行出错[\s\S]*Auxiliary\.lean[\s\S]*第 3 行出错/u);
      assert.match(await earlier.innerText(), /第 3 行出错/u);
      assert.match(await traceCheck.innerText(), /第 2 行出错/u);
      await failures.check();
      await earlier.click();
      assert.equal(await fileTab.locator('[data-live-history]').count(), 1);
      assert.equal(await fileOutcome.textContent(), '第 3 行出错');
      await live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'earlier_tactic' }).waitFor();
      await planTab.click();
      assert.ok(await earlier.evaluate(button => button === document.activeElement));
      assert.ok(await failures.isChecked());
      await failures.uncheck();
      await lane.getByText('Draft0.lean', { exact: true }).waitFor();
      await traceCheck.focus();
      for (let visit = 0; visit < 2; visit++) {
        await page.keyboard.press('Enter');
        await live(page).locator('.live-code').waitFor();
        assert.ok(await fileTab.evaluate(tab => tab === document.activeElement));
        assert.equal(await fileOutcome.textContent(), '第 2 行出错');
        const newestId = await live(page).locator('[data-live-check]').first().getAttribute('data-live-check');
        const agentId = await traceCheck.getAttribute('data-trace-check');
        assert.equal(await fileTab.locator('[data-live-history]').count(), Number(agentId !== newestId));
        await page.keyboard.press('Shift+Tab');
        assert.ok(await planTab.evaluate(tab => tab === document.activeElement));
        await page.keyboard.press('Enter');
        await traceCheck.waitFor();
        assert.ok(await traceCheck.evaluate(button => button === document.activeElement));
      }
      await history.click();
      assert.equal(await lane.locator('ol > li').count(), 6);
      const originalId = await traceCheck.getAttribute('data-trace-check');
      assert.ok(originalId);
      await traceCheck.press('Enter');
      await live(page).locator('.live-code').waitFor();
      await appendEdits('Later');
      await lane.getByText('Later6.lean', { exact: true }).waitFor({ state: 'attached', timeout: 5000 });
      assert.equal(await fileTab.locator('[data-live-history]').count(), 1);
      assert.equal(await fileOutcome.textContent(), '第 2 行出错');
      await planTab.click();
      assert.equal(await history.getAttribute('aria-expanded'), 'false');
      assert.equal(await lane.locator('ol > li').count(), 7);
      assert.equal(await lane.locator('ol > li:last-child [aria-current="true"]').getAttribute('data-trace-check'), originalId);
      assert.equal(await lane.locator('.pm-trace-error').count(), 0, 'A newer passing check clears the default error preview');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-trace-check')), originalId);
      const visibleRatio = await lane.locator('[data-trace-check]:focus').evaluate(button =>
        new Promise<number>(resolve => {
          const observer = new IntersectionObserver(([entry]) => {
            observer.disconnect();
            resolve(entry!.intersectionRatio);
          });
          observer.observe(button);
        }),
      );
      assert.ok(visibleRatio >= 0.99, `Returning from Lean reveals the full original trace row: ${visibleRatio}`);
      await lane.screenshot({ path: path.join(output, 'pinned-source-1440.png') });
      const gap = lane.locator('ol > li:last-child > [data-trace-gap]');
      const skipped = Number(await gap.getAttribute('data-trace-gap'));
      assert.ok(skipped > 0);
      assert.ok(await gap.evaluate(label => {
        const bounds = label.getBoundingClientRect();
        const row = label.parentElement!;
        return bounds.top >= row.previousElementSibling!.getBoundingClientRect().bottom - 1 &&
          bounds.bottom <= label.nextElementSibling!.getBoundingClientRect().top + 1;
      }), 'The hidden count sits between the recent activity and the selected source');
      const originalLaneWidth = await lane.evaluate(element => element.style.maxWidth);
      try {
        await lane.evaluate(element => { element.style.maxWidth = '240px'; });
        await gap.evaluate(label => { label.style.fontSize = '24px'; });
        assert.ok(await gap.evaluate(label => {
          const row = label.parentElement!;
          const bounds = label.getBoundingClientRect();
          return bounds.height > parseFloat(getComputedStyle(label).lineHeight) &&
            bounds.top >= row.previousElementSibling!.getBoundingClientRect().bottom - 1 &&
            bounds.bottom <= label.nextElementSibling!.getBoundingClientRect().top + 1 &&
            label.scrollWidth <= label.clientWidth + 1;
        }), 'A wrapped history count at double text size stays between its adjacent operations');
        await lane.screenshot({ path: path.join(output, 'wrapped-gap-240.png') });
      } finally {
        await gap.evaluate(label => label.style.removeProperty('font-size'));
        await lane.evaluate((element, width) => { element.style.maxWidth = width; }, originalLaneWidth);
      }
      await history.press('Enter');
      await lane.locator('ol > li:nth-child(7):focus-within').waitFor({ timeout: 3000 });
      assert.equal(await lane.locator('[data-trace-gap]').count(), 0);
      assert.equal(await lane.locator(`ol > li:nth-child(${7 + skipped}) [data-trace-check]`).getAttribute('data-trace-check'), originalId);
      assert.equal(await lane.locator('ol [aria-current="true"]').getAttribute('data-trace-check'), originalId);
      await history.press('Enter');
      assert.equal(await lane.locator('ol > li').count(), 6);
      assert.ok(await history.evaluate(button => button === document.activeElement));
      await page.keyboard.press('Shift+Tab');
      await lane.locator('ol [data-trace-check]:focus').waitFor({ timeout: 5000 });
      assert.ok(await lane.locator('ol [data-trace-check]').last().evaluate(button => button === document.activeElement));
      await lane.locator('summary').click();
      const shortcutId = await shortcut.getAttribute('data-open-latest');
      assert.ok(shortcutId);
      await shortcut.press('Enter');
      await fileTab.waitFor();
      await appendEdits('Next');
      await lane.getByText('Next6.lean', { exact: true }).waitFor({ state: 'attached', timeout: 5000 });
      assert.notEqual(await shortcut.getAttribute('data-open-latest'), shortcutId);
      await planTab.click();
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-trace-check')), shortcutId);
      await failures.check();
      const returned = lane.locator('[data-trace-return]');
      assert.equal(await returned.getAttribute('data-trace-check'), shortcutId);
      assert.equal(await lane.locator('ol > li').count(), 2);
      await shortcut.press('Enter');
      await live(page).locator('[data-live-tab="file"][aria-selected="true"]').waitFor();
      const filteredId = await shortcut.getAttribute('data-open-latest');
      await appendEdits('Filtered');
      assert.ok(filteredId);
      await page.waitForFunction(id => {
        const latest = document.querySelector('[data-open-latest]')?.getAttribute('data-open-latest');
        return latest && latest !== id;
      }, filteredId);
      await planTab.click();
      assert.ok(await failures.isChecked());
      assert.equal(await lane.locator('ol > li').count(), 2);
      assert.equal(await returned.getAttribute('data-trace-check'), filteredId);
      assert.ok(await returned.evaluate(button => button === document.activeElement));
      await page.keyboard.press('Enter');
      await live(page).locator('[data-live-tab="file"][aria-selected="true"]').waitFor();
      const reopened = live(page).locator('[data-live-check][aria-current="true"]');
      assert.equal(await reopened.getAttribute('data-live-check'), filteredId);
      await planTab.click();
      assert.ok(await returned.evaluate(button => button === document.activeElement));
      assert.ok(await failures.isChecked());
      assert.equal(await lane.locator('ol > li').count(), 2);
      await failures.uncheck();
      assert.equal(await returned.count(), 0);
      await lane.getByText('Filtered6.lean', { exact: true }).waitFor({ timeout: 5000 });
      assert.equal(await history.getAttribute('aria-expanded'), 'false');
      assert.equal(await lane.locator('ol > li').count(), 7);
      assert.ok(await lane.locator('ol [data-trace-check]').evaluateAll(
        (buttons, id) => buttons.some(button => button.getAttribute('data-trace-check') === id), filteredId,
      ));
      await history.click();
      await lane.locator('[data-trace-check]').filter({ hasText: '第 2 行出错' }).press('Enter');
      await live(page).locator('.live-code').waitFor();
      await lane.evaluate(element => element.removeAttribute('open'));
      await planTab.click();
      assert.ok(await lane.locator('summary').evaluate(summary => summary === document.activeElement));
      await fileTab.click();
      await live(page).locator('.live-code .lean-line').first().waitFor();
      assert.match(await live(page).locator('.live-file-head').innerText(), /Submission\.lean/u);
      // The check list stays folded to one line under the code until the reader opens it.
      assert.equal(
        await live(page).locator('details.live-checks').getAttribute('open'),
        null,
        'The check list starts folded',
      );
      await live(page).locator('details.live-checks > summary').click();
      await live(page).locator('[data-live-check]').first().click();
      assert.equal(await fileTab.locator('[data-live-history]').count(), 0);
      await live(page).locator(`[data-live-check="${originalId}"]`).click();
      assert.equal(await fileTab.locator('[data-live-history]').count(), 1);
      const followLatest = live(page).locator('.live-checks-tools button');
      const newestCheck = live(page).locator('[data-live-check]').first();
      assert.equal(await followLatest.getAttribute('aria-pressed'), 'false');
      await followLatest.click();
      assert.equal(await followLatest.getAttribute('aria-pressed'), 'true');
      assert.equal(await fileTab.locator('[data-live-history]').count(), 0);
      assert.equal(await newestCheck.getAttribute('aria-current'), 'true');
      const beforeUpdate = await newestCheck.getAttribute('data-live-check');
      assert.ok(beforeUpdate);
      await appendEdits('Following');
      await page.waitForFunction(previous => {
        const first = document.querySelector('#chat-live-panel [data-live-check]');
        return first?.getAttribute('aria-current') === 'true' && first.getAttribute('data-live-check') !== previous;
      }, beforeUpdate, { timeout: 5000 });
      assert.equal(await followLatest.getAttribute('aria-pressed'), 'true');
      assert.equal(await fileTab.locator('[data-live-history]').count(), 0);
      assert.equal(await fileOutcome.count(), 0);
      await live(page).locator(`[data-live-check="${originalId}"]`).click();
      assert.equal(await followLatest.getAttribute('aria-pressed'), 'false');
      assert.equal(await fileOutcome.textContent(), '第 2 行出错');
      const sorryRow = live(page).locator('[data-live-check]').filter({ hasText: /sorry/u });
      await sorryRow.locator('[data-live-sorry] svg').waitFor({ state: 'visible', timeout: 5000 });
      const desktopViewport = page.viewportSize()!;
      const checkList = live(page).locator('details.live-checks');
      const originalWidth = await checkList.evaluate(element => element.style.maxWidth);
      try {
        await checkList.evaluate(element => { element.style.maxWidth = '360px'; });
        assert.ok(await sorryRow.evaluate(row => {
          const label = row.querySelector('.live-check-label')!.getBoundingClientRect();
          const result = row.querySelector('.route-item-outcome')!.getBoundingClientRect();
          return label.bottom <= result.top && row.scrollWidth <= row.clientWidth + 1;
        }), 'A narrow desktop pane stacks the check result below its label');
      } finally {
        await checkList.evaluate((element, width) => { element.style.maxWidth = width; }, originalWidth);
      }
      assert.ok(await sorryRow.evaluate(row => {
        const label = row.querySelector('.live-check-label')!.getBoundingClientRect();
        const result = row.querySelector('.route-item-outcome')!.getBoundingClientRect();
        return label.bottom > result.top && label.right <= result.left;
      }), 'Restoring a wide desktop pane restores the single-line layout');
      const diagnosticRows = live(page).locator('[data-live-check]').filter({ hasText: /sorry|第 [23] 行出错/u });
      for (const width of [480, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const positions = await diagnosticRows.evaluateAll(rows => rows.map(row => {
          const label = row.querySelector('.live-check-label')!.getBoundingClientRect();
          const result = row.querySelector('.route-item-outcome')!.getBoundingClientRect();
          const time = row.querySelector('time')!.getBoundingClientRect();
          const icon = row.firstElementChild!.getBoundingClientRect();
          return {
            fits: row.scrollWidth <= row.clientWidth + 1 && icon.right <= label.left && result.right <= time.left,
            aligned: Math.abs(label.left - result.left) <= 1 && label.bottom <= Math.min(result.top, time.top),
            timeRight: time.right,
          };
        }));
        assert.ok(positions.length >= 3, 'Includes the sorry warning and both failed Lean checks');
        assert.ok(positions.every(row => row.fits && row.aligned), `Lean diagnostics fit at ${width}px`);
        assert.ok(positions.every(row => Math.abs(row.timeRight - positions[0]!.timeRight) <= 1), `Times align at ${width}px`);
      }
      const label = sorryRow.locator('.live-check-label');
      const savedLabel = await label.textContent();
      try {
        await label.evaluate(element => { element.textContent = 'AuxiliaryLemma'.repeat(6) + '.lean'; });
        const fit = await sorryRow.evaluate(row => {
          const name = row.querySelector('.live-check-label')!.getBoundingClientRect();
          const result = row.querySelector('.route-item-outcome')!.getBoundingClientRect();
          const time = row.querySelector('time')!.getBoundingClientRect();
          return row.scrollWidth <= row.clientWidth + 1 && name.bottom <= result.top && result.right <= time.left;
        });
        assert.ok(fit, 'A long Lean check label leaves a separate row for the result and time at 320px');
      } finally {
        await label.evaluate((element, text) => { element.textContent = text; }, savedLabel);
        await page.setViewportSize(desktopViewport);
      }
      assert.equal(await sorryRow.locator('[data-pm-tone="done"]').count(), 0);
      assert.ok((await live(page).locator('[data-live-check]').count()) > 0);
      assert.equal(
        await live(page).locator('.live-check[aria-current=true]').count(),
        1,
        'It follows the latest check',
      );
      // The Agent's own check kept the file it read; picking it puts Lean's error under the line it names.
      const own = live(page)
        .locator('[data-live-check]')
        .filter({ hasText: '自查' })
        .filter({ hasText: '第 2 行出错' });
      await own.waitFor();
      await own.click();
      assert.equal(
        await live(page).locator('.live-check[aria-current=true]').count(),
        1,
        'A picked check stays current',
      );
      assert.match(await live(page).locator('.live-code .lean-marks').innerText(), /第 2 行/u);
      assert.ok(
        (await live(page).locator('.live-code .lean-line[data-marked]').count()) > 0,
        "Lean's error is shown under its line",
      );
      await page.locator('.live-code').screenshot({ path: path.join(output, 'live-code-1440.png') });
      const readingPane = live(page).locator('.live-code');
      const offset = await readingPane.evaluate(panel => {
        panel.scrollTop = 500;
        return panel.scrollTop;
      });
      assert.ok(offset > 0);
      repeatFailure();
      await live(page).locator('.live-file-head').filter({ hasText: '#1' }).waitFor({ timeout: 5000 });
      assert.equal(await readingPane.evaluate(panel => panel.scrollTop), offset, 'Renumbering a check preserves the reading position');
      mark("1440px: the live workspace shows the checked file with Lean's error under its line");
      // Back in the conversation, the checklist's check row reopens the same workspace.
      await page.locator('#close-research-output').click();
      await page.waitForFunction(() => document.body.dataset.chatArtifact !== 'live');
      assert.equal(await live(page).isVisible(), false, 'Returning to the chat closes the workspace');
      await page.locator('[data-solve-check]').first().click();
      await page.waitForFunction(() => document.body.dataset.chatArtifact === 'live');
      mark('1440px: a check row in the checklist opens the workspace beside the chat');
    } else {
      assert.equal(await live(page).isVisible(), false, 'A phone shows the checklist only');
      assert.equal(
        await page.locator('[data-research-artifact="live"]').isVisible(),
        true,
        'A phone can explicitly open the current source',
      );
      const row = page
        .locator('.solve-row')
        .filter({ has: page.locator('[data-solve-check]') })
        .first();
      const toggle = row.locator('.solve-row-toggle');
      if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
      assert.ok((await row.innerText()).includes(latestError.text.trim()), 'A phone can expand the saved check feedback in place');
      await toggle.press('Enter');
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      await toggle.press('Space');
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await toggle.evaluate(button => button.matches(':focus-visible') && getComputedStyle(button).outlineStyle === 'solid'), true);
      await page.setViewportSize({ width: 320, height: 1000 });
      await settled(page);
      const fits = await row.locator('.solve-row-title').first().evaluate(title => {
        const filename = document.createElement('code');
        filename.textContent = `${'Formalization'.repeat(8)}.lean`;
        title.append(filename);
        const wrapped = title.scrollWidth <= title.clientWidth + 1 && filename.scrollWidth <= filename.clientWidth + 1;
        filename.remove();
        return wrapped;
      });
      assert.ok(fits, 'Long Lean filenames stay within the check row');
      await page.screenshot({ path: path.join(output, 'feedback-320.png'), fullPage: true });
      await page.setViewportSize({ width, height: 1000 });
      mark('Keyboard feedback toggle and long filenames at 320px');
      await row.locator('[data-solve-check]').click();
      await live(page).waitFor();
      await page.setViewportSize({ width: 320, height: 1000 });
      const mobilePlan = live(page).locator('[data-live-tab="plan"]');
      await mobilePlan.click();
      const mobileLane = live(page).locator('[data-agent-trace]').first();
      const latest = mobileLane.locator('summary [data-trace-latest]');
      await latest.waitFor({ state: 'visible' });
      const latestText = await latest.innerText();
      const summaryLayout = await mobileLane.locator('summary').evaluate(summary => {
        const name = summary.querySelector('strong')!.getBoundingClientRect();
        const action = summary.querySelector(':scope > span[translate]')!.getBoundingClientRect();
        const source = summary.querySelector('[data-open-latest]')!.getBoundingClientRect();
        const outcome = summary.querySelector('[data-trace-latest] b')!.getBoundingClientRect();
        const file = summary.querySelector('[data-trace-latest] bdi')!.getBoundingClientRect();
        return {
          sameRow: name.top < action.bottom && action.top < name.bottom,
          singleLine: outcome.height <= 21 && file.top < outcome.bottom && outcome.top < file.bottom,
          sourceFits: source.width >= 36 && source.height >= 36 && source.left > outcome.right &&
            source.right <= summary.getBoundingClientRect().right,
        };
      });
      assert.deepEqual(summaryLayout, { sameRow: true, singleLine: true, sourceFits: true });
      await mobileLane.locator('summary').click();
      const newestResult = mobileLane.locator('[data-trace-check]').first().locator('[data-result]');
      const checkedFile = await mobileLane.locator('[data-trace-check]').first().locator('code').innerText();
      assert.equal(checkedFile, 'Submission.lean');
      assert.equal(latestText, `最近核验 #2 · ${checkedFile} · ${await newestResult.innerText()}`);
      assert.equal(await latest.locator('[data-open-latest]').getAttribute('aria-label'), `查看最近核验源码 #2 ${checkedFile}`);
      assert.equal(await latest.locator('b').innerText(), await newestResult.innerText());
      assert.notEqual(
        await latest.locator('bdi').evaluate(file => getComputedStyle(file).color),
        await latest.locator('b').evaluate(result => getComputedStyle(result).color),
        'Only the outcome and source action use the error color',
      );
      assert.equal(await latest.getAttribute('data-result'), await newestResult.getAttribute('data-result'));
      const mobileFilter = mobileLane.getByRole('checkbox', { name: /只看失败的 Lean 核验/u });
      const mobileHistory = mobileLane.locator('[data-trace-history]');
      await mobileHistory.press('Enter');
      const firstAdded = mobileLane.locator('ol > li:nth-child(7):focus-within');
      await firstAdded.waitFor();
      assert.ok(await firstAdded.evaluate(visibleFraction) >= 0.99, 'First older operation fits the mobile trace');
      const historyViewport = page.viewportSize()!;
      await page.setViewportSize({ width: 320, height: 568 });
      const oldestCheck = mobileLane.locator('ol [data-trace-check]').last();
      await oldestCheck.evaluate(button => button.scrollIntoView({ block: 'center' }));
      const workspace = live(page).locator('.live-workspace');
      assert.ok(await workspace.evaluate(panel => panel.scrollTop > 0));
      await oldestCheck.press('Enter');
      await live(page).locator('[data-live-tab="file"][aria-selected="true"]').waitFor();
      await page.screenshot({ path: path.join(output, 'deep-source-320.png') });
      const checkOrigin = workspace.locator('.live-check-origin');
      assert.match(await checkOrigin.innerText(), /平台检查 #1[\s\S]*本次核验未保存源码/u);
      assert.ok(await workspace.evaluate(panel => {
        const feedback = panel.querySelector('.live-check-origin + .solve-feedback');
        const toolbar = panel.querySelector('.live-file-toolbar')!;
        return feedback && feedback.getBoundingClientRect().bottom <= toolbar.getBoundingClientRect().top &&
          toolbar.nextElementSibling?.matches('.live-code') && !panel.querySelector('.lean-line[data-marked]');
      }), 'An unsaved check reports its result above the current file without annotating that source');
      assert.ok(await workspace.evaluate(panel => {
        const head = panel.querySelector('.live-head')!.getBoundingClientRect();
        const tabs = panel.querySelector('.live-tabs')!.getBoundingClientRect();
        return tabs.top >= head.bottom - 1 && tabs.bottom <= panel.getBoundingClientRect().bottom;
      }), 'Opening a deep trace entry keeps source navigation below the sticky head');
      await mobilePlan.press('Enter');
      await mobileLane.locator('ol [data-trace-check]:focus').waitFor({ timeout: 3000 });
      assert.ok(await oldestCheck.evaluate(button => button === document.activeElement));
      assert.ok(await oldestCheck.evaluate(button => {
        const panel = button.closest('.live-workspace')!;
        const bounds = button.getBoundingClientRect();
        return bounds.top >= panel.querySelector('.live-head')!.getBoundingClientRect().bottom - 1 &&
          bounds.bottom <= panel.getBoundingClientRect().bottom + 1;
      }), 'Returning to history exposes the focused check below the sticky head');
      await page.screenshot({ path: path.join(output, 'deep-return-320.png') });
      await page.setViewportSize(historyViewport);
      await mobileHistory.press('Space');
      await mobileLane.locator('ol > li:nth-child(7)').waitFor({ state: 'detached' });
      assert.equal(await mobileLane.locator('ol > li').count(), 6);
      assert.equal(await mobileHistory.getAttribute('aria-expanded'), 'false');
      assert.ok(await mobileHistory.evaluate(button => document.activeElement === button));
      const historyRatio = await mobileHistory.evaluate(visibleFraction);
      assert.ok(historyRatio >= 0.99, `Collapsed history control is fully visible: ${historyRatio}`);
      const recentCheck = mobileLane.locator('ol [data-trace-check]').first();
      await recentCheck.click();
      await live(page).locator('[data-live-tab="file"][aria-selected="true"]').waitFor();
      await mobilePlan.click();
      await recentCheck.locator('time').waitFor();
      const recentId = await recentCheck.getAttribute('data-trace-check');
      for (const expanded of [true, false]) {
        await mobileHistory.press('Enter');
        await mobileLane.locator(`button[data-trace-history][aria-expanded="${expanded}"]`).waitFor();
        const currentCheck = mobileLane.locator('ol [data-trace-check][aria-current="true"]');
        assert.equal(await currentCheck.count(), 1, 'Toggling history keeps the recent source selected');
        assert.equal(await currentCheck.getAttribute('data-trace-check'), recentId);
      }
      const failuresBeforeFilter = mobileLane.locator('[data-trace-check]').filter({ hasText: '第 2 行出错' });
      assert.deepEqual(await mobileLane.locator('.pm-trace-error').allInnerTexts(), [latestError.text.trim()]);
      await mobileLane.screenshot({ path: path.join(output, 'latest-trace-320.png') });
      const originalChecks = await failuresBeforeFilter.evaluateAll(rows => rows.map(row => row.getAttribute('data-trace-check')));
      assert.equal(new Set(originalChecks).size, 2);
      await mobileFilter.check();
      assert.equal(await latest.innerText(), latestText);
      const failedChecks = mobileLane.locator('[data-trace-check]');
      assert.equal(await failedChecks.count(), 2);
      assert.deepEqual(await failedChecks.evaluateAll(rows => rows.map(row => row.getAttribute('data-trace-check'))), originalChecks);
      const summaries = await failedChecks.locator('.pm-trace-error').allInnerTexts();
      assert.equal(summaries.length, 2);
      assert.match(summaries[0]!, /unknown tactic/iu);
      assert.match(summaries[1]!, /unknown identifier.*earlier_tactic/iu);
      const times = await failedChecks.locator('time').allInnerTexts();
      assert.deepEqual(times, ['12:34:56', '12:34:56']);
      assert.match(await failedChecks.first().innerText(), /自查 #2/u);
      assert.match(await failedChecks.last().innerText(), /自查 #1/u);
      assert.equal(await failedChecks.first().locator('code:not(.sr-only)').count(), 1);
      assert.equal(await failedChecks.last().locator('code.sr-only').textContent(), 'Submission.lean');
      assert.match(await failedChecks.last().getAttribute('title') ?? '', /Submission\.lean/);
      const mobileShortcut = mobileLane.locator('[data-open-latest]');
      assert.equal(await mobileShortcut.getAttribute('data-open-latest'), await failedChecks.first().getAttribute('data-trace-check'));
      await mobileShortcut.click();
      const mobileOutcome = live(page).locator('[data-live-tab="file"] .live-tab-outcome[data-tone]');
      const fileHeader = live(page).locator('.live-file-head');
      assert.match(await fileHeader.innerText(), /#2 ·/u);
      assert.equal(await mobileOutcome.textContent(), '第 2 行出错');
      const initialSourcePanel = await live(page).locator('.live-code').elementHandle();
      const diagnosticFits = await live(page).locator('.live-code').evaluate(box => {
        const message = box.querySelector<HTMLElement>('.live-diagnostic .lean-mark-row')!;
        const longCode = document.createTextNode('x'.repeat(200));
        const longError = document.createTextNode('unexpected token '.repeat(30));
        const originalLeft = box.scrollLeft;
        try {
          box.querySelector('.lean-line')!.append(longCode);
          message.append(longError);
          const gutter = getComputedStyle(box.querySelector('.lean-line[data-marked]')!, '::before');
          if (gutter.position !== 'sticky' || gutter.left !== '0px') return false;
          const panel = box.getBoundingClientRect();
          return box.scrollWidth > box.clientWidth && [0, box.scrollWidth].every(left => {
            box.scrollLeft = left;
            const rect = message.getBoundingClientRect();
            return rect.left >= panel.left - 1 && rect.right <= panel.right + 1 &&
              message.scrollWidth <= message.clientWidth + 1;
          });
        } finally {
          longCode.remove();
          longError.remove();
          box.scrollLeft = originalLeft;
        }
      });
      assert.ok(diagnosticFits, 'Lean line numbers stay pinned and diagnostics fit at both ends of a long source line');
      const sourceBox = live(page).locator('.live-code');
      await sourceBox.evaluate(box => { box.scrollLeft = box.scrollWidth; });
      await sourceBox.screenshot({ path: path.join(output, 'lean-horizontal-320.png') });
      await sourceBox.evaluate(box => { box.scrollLeft = 0; });
      const diagnostic = live(page).locator('.live-code .live-diagnostic').first();
      const diagnosticToggle = live(page).locator('.live-code .live-diagnostic-toggle').first();
      const narrowViewport = page.viewportSize()!;
      const errorLine = live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'unknown_tactic' });
      const errorInView = () => errorLine.evaluate(line => {
        const panel = line.closest('.live-code')!.getBoundingClientRect();
        const bounds = line.getBoundingClientRect();
        return bounds.top >= Math.max(0, panel.top) && bounds.bottom <= Math.min(innerHeight, panel.bottom);
      });
      await diagnostic.evaluate(body => {
        const extra = document.createElement('span');
        extra.className = 'lean-mark-row';
        extra.dataset.testLong = 'true';
        extra.textContent = 'LongNamespace_Name_'.repeat(30);
        body.append(extra);
      });
      try {
        await diagnosticToggle.waitFor({ state: 'visible' });
        assert.equal(await diagnosticToggle.getAttribute('aria-expanded'), 'false');
        assert.ok(await diagnostic.evaluate(body => body.clientHeight < body.scrollHeight &&
          body.clientHeight <= 6 * parseFloat(getComputedStyle(body).lineHeight) + 1));
        await diagnosticToggle.press('Enter');
        assert.equal(await diagnosticToggle.getAttribute('aria-expanded'), 'true');
        assert.ok(await diagnostic.evaluate(body => body.scrollHeight <= body.clientHeight + 1));
        await mobilePlan.click();
        assert.ok(await mobileShortcut.evaluate(button => button === document.activeElement), 'Return focuses the source shortcut');
        await live(page).locator('[data-live-tab="file"]').click();
        await diagnosticToggle.waitFor({ state: 'visible' });
        assert.equal(await diagnosticToggle.getAttribute('aria-expanded'), 'true', 'The diagnostic stays expanded across tab changes');
        assert.ok(await initialSourcePanel.evaluate(panel => panel.isConnected), 'A tab change preserves the source panel');
        assert.ok(await diagnostic.evaluate(body => body.scrollHeight <= body.clientHeight + 1));
        await diagnosticToggle.press('Space');
        assert.equal(await diagnosticToggle.getAttribute('aria-expanded'), 'false');
        assert.ok(await errorInView(), 'Collapsing a long diagnostic keeps the source line visible');
        // This identifier wraps beyond the preview only in the narrow panel.
        await diagnostic.locator('[data-test-long]').evaluate(row => {
          row.textContent = 'LongNamespace_Name_'.repeat(10);
        });
        assert.ok(await diagnosticToggle.evaluate(button => button === document.activeElement));
        await page.setViewportSize({ ...narrowViewport, width: 768 });
        await diagnosticToggle.waitFor({ state: 'hidden' });
        assert.ok(await diagnostic.evaluate(body => body.closest('.live-code') === document.activeElement),
          'When the focused toggle disappears, keyboard focus returns to the source panel');
        assert.ok(await diagnostic.evaluate(body => body.clientHeight > 0 && body.scrollHeight <= body.clientHeight + 1));
        assert.ok(await errorInView(), 'Widening the panel keeps the source line visible');
        await page.setViewportSize(narrowViewport);
        await diagnosticToggle.waitFor({ state: 'visible' });
        assert.equal(await diagnosticToggle.getAttribute('aria-expanded'), 'false');
        assert.ok(await diagnostic.evaluate(body => body.scrollHeight > body.clientHeight));
        assert.ok(await errorInView(), 'Restoring the narrow preview keeps the source line visible');
      } finally {
        if (page.viewportSize()?.width !== narrowViewport.width) await page.setViewportSize(narrowViewport);
        await diagnostic.evaluate(body => body.querySelector('[data-test-long]')?.remove());
      }
      await diagnosticToggle.waitFor({ state: 'hidden' });
      await live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'unknown_tactic' }).waitFor();
      const readingPosition = await initialSourcePanel.evaluate(panel => {
        const longLine = document.createElement('span');
        longLine.dataset.testWide = 'true';
        longLine.textContent = 'x'.repeat(200);
        panel.querySelector('.lean-line')!.append(longLine);
        panel.scrollLeft = panel.scrollWidth;
        panel.scrollTop = Math.floor((panel.scrollHeight - panel.clientHeight) / 2);
        return [panel.scrollLeft, panel.scrollTop];
      });
      assert.ok(readingPosition.every(offset => offset > 0));
      await mobilePlan.click();
      await live(page).locator('[data-live-tab="file"]').click();
      const restoredSource = live(page).locator('.live-code');
      await restoredSource.waitFor({ state: 'visible' });
      assert.deepEqual(await restoredSource.evaluate(panel => [panel.scrollLeft, panel.scrollTop]), readingPosition,
        'Returning to the same Lean check preserves the reading position');
      await initialSourcePanel.evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
      assert.equal(await errorInView(), false, 'The latest error has scrolled out of view');
      await mobilePlan.click();
      assert.ok(await mobileLane.evaluate(lane => lane.hasAttribute('open')), 'Opening source keeps the trace expanded');
      assert.ok(await mobileFilter.isChecked(), 'Opening source keeps the failure filter');
      assert.ok(await mobilePlan.evaluate(button => button === document.activeElement), 'Manual tab navigation keeps focus on the roadmap tab');
      // Some browsers activate a button without moving keyboard focus to it.
      await mobileFilter.focus();
      await mobileShortcut.evaluate(button => (button as HTMLButtonElement).click());
      await live(page).locator('.live-code').waitFor();
      assert.ok(await errorInView(), 'Reopening the same check from the trace brings its error back into view');
      assert.equal(await restoredSource.evaluate(panel => panel.scrollLeft), 0, 'The start of the error line is visible');
      await restoredSource.evaluate(panel => panel.querySelector('[data-test-wide]')?.remove());
      await mobilePlan.click();
      assert.ok(await mobileShortcut.evaluate(button => button === document.activeElement), 'Return follows the activated shortcut even when the filter held focus');
      const controls = mobileLane.locator('summary, label, [data-trace-check]');
      const controlsFit = () => controls.evaluateAll(elements => elements.length > 0 && elements.every(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth && element.scrollWidth <= element.clientWidth + 1;
      }));
      assert.ok(await controlsFit(), 'The filter and failed checks fit a 320px viewport');
      for (const viewport of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 414, height: 896 }]) {
        await page.setViewportSize(viewport);
        const size = `${viewport.width}x${viewport.height}`;
        assert.ok(await controlsFit(), `${size}: trace controls fit`);
        await mobileShortcut.click();
        await restoredSource.waitFor({ state: 'visible' });
        await restoredSource.evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
        assert.equal(await errorInView(), false, `${size}: the error has scrolled out of view`);
        await mobilePlan.click();
        await mobileShortcut.click();
        await restoredSource.waitFor({ state: 'visible' });
        assert.ok(await errorInView(), `${size}: reopening the check reveals its error`);
        await mobilePlan.click();
        assert.ok(await mobileShortcut.evaluate(button => button === document.activeElement), `${size}: shortcut regains focus`);
        assert.ok(await mobileFilter.isChecked(), `${size}: failure filter stays active`);
        assert.ok(await mobileLane.evaluate(lane => lane.hasAttribute('open')), `${size}: trace stays expanded`);
      }
      await page.setViewportSize(narrowViewport);
      const readyChecks = failedChecks.filter({ has: page.locator('code') })
        .filter({ has: page.locator('time') })
        .filter({ has: page.locator('[data-result="failed"]') });
      await readyChecks.nth(1).waitFor({ state: 'visible' });
      const aligned = await mobileLane.evaluate(lane => {
        const center = (element: Element) => {
          const rect = element.getBoundingClientRect();
          return rect.top + rect.height / 2;
        };
        const title = lane.querySelector('summary strong')!;
        const arrow = lane.querySelector('summary > svg:last-child')!;
        return Math.abs(center(title) - center(arrow)) < 3 &&
          [...lane.querySelectorAll('[data-trace-check]')].every(button => {
            const time = button.querySelector('time')!;
            const result = button.querySelector('[data-result]')!;
            const file = button.querySelector('.pm-tone-mark + span');
            return time && result && file && Math.abs(center(time) - center(result)) < 3 && center(time) > center(file);
          });
      });
      assert.ok(aligned, 'Trace arrow stays with the title and error locations align with timestamps');
      await mobileLane.screenshot({ path: path.join(output, 'filtered-trace-320.png') });
      // Live updates can replace the filename with a short status before layout is measured.
      const action = mobileLane.locator('summary span[translate]');
      const originalAction = await action.textContent();
      try {
        const layout = await action.evaluate(element => {
          element.textContent = '写 Auxiliary.lean';
          const range = document.createRange();
          range.selectNodeContents(element);
          const latest = element.parentElement!.querySelector('[data-trace-latest]')!;
          return {
            lines: new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size,
            aboveCheck: element.getBoundingClientRect().bottom <= latest.getBoundingClientRect().top,
            fits: element.scrollWidth <= element.clientWidth + 1,
          };
        });
        assert.deepEqual(layout, { lines: 1, aboveCheck: true, fits: true });
        assert.equal(await latest.innerText(), latestText, 'Editing Auxiliary.lean keeps the error linked to Submission.lean');
        await mobileLane.screenshot({ path: path.join(output, 'trace-filename-320.png') });
      } finally {
        await action.evaluate((element, text) => { element.textContent = text; }, originalAction);
      }
      await failedChecks.last().click();
      assert.match(await fileHeader.innerText(), /#1 ·/u);
      assert.equal(await checkOrigin.count(), 0, 'A saved source shows its own check without a fallback notice');
      assert.equal((await fileHeader.innerText()).match(/Submission\.lean/g)?.length, 1);
      const toolbar = live(page).locator('.live-file-toolbar');
      const toolbarFits = () => toolbar.evaluate(element => {
        const file = element.querySelector('code')!.getBoundingClientRect();
        const caption = element.querySelector('.live-file-head span')!.getBoundingClientRect();
        const actions = element.querySelector('.live-file-actions')!.getBoundingClientRect();
        return file.right <= actions.left && actions.top < caption.bottom && file.bottom <= caption.top &&
          Math.abs(file.left - caption.left) < 1 && element.scrollWidth <= element.clientWidth;
      });
      assert.ok(await toolbarFits(), 'Source actions sit beside the file and its check caption');
      await toolbar.screenshot({ path: path.join(output, 'source-attempt-320.png') });
      const filename = toolbar.locator('code');
      const originalName = await filename.textContent();
      try {
        await filename.evaluate(code => { code.textContent = 'ParityDecompositionUpperBound.lean'; });
        assert.ok(await toolbarFits(), 'A long source filename wraps clear of the action buttons');
        await toolbar.screenshot({ path: path.join(output, 'source-long-320.png') });
      } finally {
        await filename.evaluate((code, name) => { code.textContent = name; }, originalName);
      }
      assert.equal(await mobileOutcome.textContent(), '第 2 行出错');
      const previousError = live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'earlier_tactic' });
      assert.ok(await previousError.evaluate(line => {
        const source = line.closest('.live-code')!;
        const viewport = source.getBoundingClientRect();
        const bounds = line.getBoundingClientRect();
        return source.scrollHeight > source.clientHeight && bounds.top >= viewport.top && bounds.bottom <= viewport.bottom;
      }), 'The earlier error is visible without manually scrolling the new source');
      assert.ok(await initialSourcePanel.evaluate(panel => !panel.isConnected), 'A different check starts with its own source panel');
      await initialSourcePanel.dispose();
      const historyLabel = live(page).locator('[data-live-history]');
      await historyLabel.waitFor({ state: 'visible', timeout: 5000 });
      assert.equal(await historyLabel.innerText(), '历史记录');
      const englishContext = await browser.newContext({
        storageState: await context.storageState(),
        locale: 'en-US', viewport: { width: 320, height: 844 }, reducedMotion: 'reduce',
      });
      try {
        await englishContext.addInitScript(key => localStorage.setItem(key, 'en'), localeStorageKey);
        const english = await englishContext.newPage();
        english.setDefaultTimeout(6000);
        await english.goto(page.url());
        if (!(await live(english).isVisible())) {
          await openChatResultDetails(english);
          await english.locator('[data-research-artifact="live"]').first().click();
        }
        const panel = live(english);
        await panel.locator('[data-live-tab="file"]').click();
        await panel.locator('details.live-checks > summary').click();
        const selectedId = await failedChecks.last().getAttribute('data-trace-check');
        await panel.locator(`[data-live-check="${selectedId}"]`).click();
        await panel.locator('.lean-line[data-marked]').filter({ hasText: 'earlier_tactic' }).waitFor();
        assert.equal(await panel.locator('[data-live-history]').innerText(), 'History');
        assert.match(await panel.locator('.live-tab-outcome[data-tone]').innerText(), /line 2/i);
        const tabs = panel.locator('.live-tabs');
        assert.ok(await tabs.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
        await tabs.screenshot({ path: path.join(output, 'history-en-320.png') });
        const outcome = panel.locator('.live-tab-outcome[data-tone]');
        const labelFits = () => tabs.evaluate(bar => {
          const bounds = bar.getBoundingClientRect();
          return bar.scrollWidth <= bar.clientWidth + 1 &&
            Array.from(bar.querySelectorAll('.live-tab-outcome')).every(label => {
              const rect = label.getBoundingClientRect();
              return rect.left >= bounds.left && rect.right <= bounds.right + 1 &&
                rect.bottom <= bounds.bottom + 1 && label.scrollWidth <= label.clientWidth + 1;
            });
        });
        const originalOutcome = await outcome.textContent();
        try {
          await outcome.evaluate(label => { label.firstChild!.nodeValue = 'Error on line 123'; });
          assert.ok(await labelFits(), 'Three-digit line numbers fit the English history tab');
        } finally {
          await outcome.evaluate((label, text) => { label.firstChild!.nodeValue = text; }, originalOutcome);
        }
        await panel.locator('[data-live-check]').filter({ has: english.locator('[data-live-sorry]') }).click();
        await panel.locator('.lean-line[data-marked]').filter({ hasText: 'theorem cube_mod_six' }).waitFor();
        assert.match(await outcome.innerText(), /sorry/i);
        assert.equal(await panel.locator('[data-live-history]').innerText(), 'History');
        assert.ok(await labelFits(), 'The English sorry warning fits the history tab');
        assert.equal(await outcome.innerText(), 'Uses sorry');
        assert.ok(await outcome.locator('svg').isVisible());
        for (const theme of ['light', 'dark']) {
          await english.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
          assert.ok(await tabs.evaluate(bar => {
            const warning = bar.querySelector('.live-tab-outcome[data-live-sorry]')!;
            const history = bar.querySelector('[data-live-history]')!;
            return getComputedStyle(warning).color !== getComputedStyle(history).color;
          }), `History and sorry have distinct colors in ${theme} mode`);
          const warningLine = panel.locator('.live-code .lean-line[data-marked]').first();
          assert.ok(await warningLine.evaluate(line => {
            const title = line.nextElementSibling!.querySelector('.lean-mark-title')!;
            const gutter = getComputedStyle(line, '::before');
            return gutter.color === getComputedStyle(title).color &&
              gutter.backgroundColor === getComputedStyle(line).backgroundColor;
          }), `Warning line and gutter match the diagnostic in ${theme} mode`);
          await panel.locator('.live-code').screenshot({ path: path.join(output, `warning-source-${theme}-320.png`) });
          await tabs.screenshot({ path: path.join(output, `sorry-${theme}-320.png`) });
        }
        assert.match(await outcome.getAttribute('title') ?? '', /No errors.*sorry/i);
        assert.ok(await tabs.locator('[data-live-tab="file"]').evaluate(button => {
          const range = document.createRange();
          range.selectNodeContents(button);
          const lines = Array.from(range.getClientRects()).filter(rect => rect.width > 0);
          return Math.max(...lines.map(rect => rect.top)) < Math.min(...lines.map(rect => rect.bottom));
        }), 'Lean file, History and the warning share one line at 320px');
        await tabs.screenshot({ path: path.join(output, 'history-sorry-en-320.png') });
        mark('320px: English history label and failure line fit together');
      } finally {
        await englishContext.close();
      }
      assert.ok(await live(page).locator('.live-tabs').evaluate(tabs => tabs.scrollWidth <= tabs.clientWidth + 1));
      await live(page).locator('.live-code .lean-line[data-marked]').filter({ hasText: 'earlier_tactic' }).waitFor();
      await mobilePlan.click();
      assert.ok(await mobileFilter.isChecked());
      assert.ok(await failedChecks.last().evaluate(button => button === document.activeElement));
      assert.equal(await failedChecks.last().getAttribute('aria-current'), 'true');
      assert.equal(await failedChecks.first().getAttribute('aria-current'), null);
      const selectedFile = failedChecks.last().locator('code:not(.sr-only)');
      assert.equal(await selectedFile.innerText(), 'Submission.lean');
      assert.ok(await selectedFile.evaluate(file => {
        const bounds = file.getBoundingClientRect();
        const panel = file.closest('#chat-live-panel')!.getBoundingClientRect();
        return bounds.top >= Math.max(0, panel.top) && bounds.bottom <= Math.min(innerHeight, panel.bottom) &&
          bounds.left >= panel.left && bounds.right <= panel.right + 1;
      }), 'Returning from Lean keeps the selected filename in view before scrolling');
      await failedChecks.last().blur();
      assert.ok(await failedChecks.last().evaluate(row => getComputedStyle(row).boxShadow !== 'none'));
      await mobileLane.screenshot({ path: path.join(output, 'trace-current-320.png') });
      await failedChecks.last().focus();
      assert.equal(await latest.innerText(), latestText, 'Opening an older failure preserves the latest check summary');
      await mobileFilter.uncheck();
      await live(page).locator('[data-live-tab="file"]').click();
      await page.setViewportSize({ width, height: 1000 });
      mark('320px: failed Lean checks fit and retain selection on return');
      await mobilePlan.click();
      const priorCheck = await mobileShortcut.getAttribute('data-open-latest');
      multipleErrors();
      await page.waitForFunction(previous => {
        const current = document.querySelector('[data-open-latest]')?.getAttribute('data-open-latest');
        return current && current !== previous;
      }, priorCheck, { timeout: 5000 });
      await mobileShortcut.click();
      const lines = live(page).locator('.live-marks select');
      await lines.waitFor({ timeout: 5000 });
      assert.equal(await lines.locator('option:enabled').count(), 10);
      const messages = live(page).locator('.live-code .lean-mark');
      assert.equal(await messages.count(), 10);
      assert.ok(await messages.evaluateAll(marks => marks.every(mark => {
        const icon = mark.querySelector('svg')!.getBoundingClientRect();
        const message = mark.querySelector('.lean-mark-row')!.getBoundingClientRect();
        const line = mark.closest('[data-marks]')!.getAttribute('data-marks');
        return mark.querySelector('.lean-mark-title .sr-only')?.textContent?.includes(`第 ${line} 行`) &&
          icon.right < message.left && icon.top >= message.top && icon.bottom <= message.bottom;
      })), 'Inline diagnostics keep their accessible location and share a row with the severity icon');
      assert.ok(await lines.evaluate(menu => {
        const label = menu.parentElement!.previousElementSibling!.getBoundingClientRect();
        const bounds = menu.getBoundingClientRect();
        return label.right < bounds.left && label.top < bounds.bottom && label.bottom > bounds.top;
      }), 'Diagnostic count and line selector fit together');
      const previousDiagnostic = live(page).getByRole('button', { name: '上一处诊断' });
      const nextDiagnostic = live(page).getByRole('button', { name: '下一处诊断' });
      const currentRow = live(page).locator('.live-code .lean-line[aria-current="location"]');
      assert.equal(await currentRow.getAttribute('data-line'), '2');
      assert.ok(await previousDiagnostic.isDisabled());
      await nextDiagnostic.click();
      assert.equal(await lines.inputValue(), '12');
      await lines.selectOption('92');
      assert.ok(await nextDiagnostic.isDisabled());
      await previousDiagnostic.press('Enter');
      assert.equal(await lines.inputValue(), '82');
      assert.equal(await currentRow.getAttribute('data-line'), '82');
      assert.ok(await live(page).locator('.live-code [data-line="82"]').evaluate(visibleFraction) >= 0.99);
      for (const line of [92, 2]) {
        await lines.selectOption(String(line));
        const target = live(page).locator(`.live-code [data-line="${line}"]`);
        assert.ok(await target.evaluate(visibleFraction) >= 0.99, `Diagnostic line ${line} is in view`);
      }
      for (const [key, line] of [['ArrowDown', 12], ['ArrowDown', 22], ['ArrowUp', 12]] as const) {
        await lines.press(key);
        assert.equal(await lines.inputValue(), String(line), `${key} moves from the last selected diagnostic`);
        assert.ok(await live(page).locator(`.live-code [data-line="${line}"]`).evaluate(visibleFraction) >= 0.99);
      }
      await mobilePlan.click();
      await live(page).locator('[data-live-tab="file"]').click();
      assert.equal(await lines.inputValue(), '12', 'Returning to the file keeps the selected diagnostic');
      assert.equal(await currentRow.getAttribute('data-line'), '12');
      assert.ok(await currentRow.evaluate(row => parseFloat(getComputedStyle(row, '::before').borderInlineStartWidth) > 0));
      await live(page).locator('.live-file').screenshot({ path: path.join(output, 'many-errors-390.png') });
      mark('390px: all ten diagnostic lines are reachable');
      await page.locator('#close-research-output').click();
      await page.waitForFunction(() => document.body.dataset.chatArtifact !== 'live');
      mark('390px: check feedback expands in place and its source opens on request');
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    assert.deepEqual(await audit(page), []);
    await settled(page);
    await page.screenshot({ path: path.join(output, `process-${width}.png`), fullPage: true });
    await process(page).locator(':scope > summary').click();
    assert.equal(await process(page).getAttribute('open'), null, 'The reader can fold the detailed records again');
    if (await page.locator('#close-research-output').isVisible()) await page.locator('#close-research-output').click();
    await page.locator('[data-chat-result-more] > summary').click();
    releaseRun!();
    await page.waitForFunction(
      () => document.querySelector('.research-conversation-status')?.getAttribute('data-accepted') === 'true',
    );
    await page.waitForFunction(() => document.querySelector('details.solve-process')?.hasAttribute('open') === false);
    assert.equal(await process(page).getAttribute('open'), null, 'A finished task folds its checklist to one line');
    assert.equal(await page.locator('[data-research-stop]').count(), 0, 'A finished task has no stop button');
    assert.equal(
      await live(page).isVisible(),
      false,
      'Finishing does not reopen the workspace after the reader closed it',
    );
    assert.equal(
      await page.locator('#run-detail').isVisible(),
      false,
      'The result stays in the conversation until requested',
    );
    const result = page.locator('[data-chat-result-more]');
    assert.equal(await result.getAttribute('open'), null);
    assert.equal(await status.locator('.research-conversation-state strong').innerText(), 'Lean 陈述证明通过');
    assert.equal(
      await status.locator('[data-statement-verdict]').innerText(),
      '原题含义：请查看形式化记录。 Lean 验收证明的是这份陈述，不能替代对自然语言原意的核对。',
    );
    assert.equal(
      await status.locator('.research-conversation-description').count(),
      0,
      'An accepted simple status keeps its title and original-meaning note without repeating the technical description',
    );
    const acceptedDescription = result.locator('.research-conversation-description');
    assert.equal(await acceptedDescription.count(), 1);
    assert.equal(await acceptedDescription.textContent(), '冻结的 Lean 陈述已通过独立验收。');
    assert.equal(
      await acceptedDescription.isVisible(),
      false,
      'The acceptance description stays behind the closed details',
    );
    await page.screenshot({ path: path.join(output, `accepted-status-${width}.png`), fullPage: true });
    const savedWorkspace = page.locator('[data-research-artifact="live"]');
    assert.equal(
      await savedWorkspace.isVisible(),
      false,
      'An ended task keeps its saved workspace behind the result details',
    );
    await openChatResultDetails(page);
    assert.equal(
      await acceptedDescription.isVisible(),
      true,
      'Opening proof details recovers the complete acceptance description',
    );
    assert.equal(await page.locator('.research-conversation-meta').count(), 1);
    assert.equal(await result.locator('.research-conversation-meta').isVisible(), true);
    assert.equal(await savedWorkspace.isVisible(), true);
    const previousWrites = [...writes];
    await savedWorkspace.click();
    await live(page).waitFor();
    await live(page).locator('.live-code .lean-line').first().waitFor();
    assert.match(await live(page).locator('.live-code').innerText(), /theorem cube_mod_six/u);
    await page.locator('#close-research-output').click();
    await page.waitForFunction(() => document.body.dataset.chatArtifact !== 'live');
    assert.equal(await live(page).isVisible(), false);
    assert.deepEqual(writes, previousWrites, 'Opening and closing the saved workspace only reads the retained records');
    assert.match(await process(page).locator('summary').innerText(), /Lean 检查 \d+ 次|尝试 \d+ 次/u);
    await process(page).locator(':scope > summary').click();
    await page.locator('.solve-stage[data-stage="verify"]').waitFor();
    assert.match(await page.locator('.solve-stage[data-stage="verify"]').innerText(), /独立验收|验收通过/u);
    await page.locator('[data-research-artifact="result"]').click();
    await page.locator('.result-verdict').waitFor();
    await page.screenshot({ path: path.join(output, `finished-${width}.png`), fullPage: true });
    mark(`${width}px: the finished task folds to one line and keeps its record`);
    await page.context().close();
    activePage = undefined;
  }
  assert.deepEqual(errors, []);
  console.log(`PASS solve process: ${checks.length} checks`);
} catch (error) {
  failure = error;
  await activePage?.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => undefined);
  for (const test of checks) console.log(`passed: ${test}`);
  console.error(error);
  globalThis.process.exitCode = 1;
} finally {
  await browser?.close();
  await service.close();
  await fs.rm(dataRoot, { recursive: true, force: true });
  await fs.writeFile(
    path.join(output, 'report.json'),
    JSON.stringify(
      {
        status: failure ? 'failed' : 'passed',
        checks,
        errors,
        paidModelCalls: false,
        realLeanProcesses,
        ...(failure ? { error: failure instanceof Error ? failure.stack : String(failure) } : {}),
      },
      null,
      2,
    ) + '\n',
  );
}

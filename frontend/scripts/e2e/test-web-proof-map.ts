#!/usr/bin/env bun
// End-to-end Playwright verification for the Kervaire126-inspired Solving Progress Proof Map
// across native teams, planned DAGs, unplanned pipelines and the sample, in both locales and multiple viewports.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { readWebConfig } from '../../apps/web/config';
import { createWebService } from '../../apps/web/server';
import { loadCooperativeSample } from '../../tests/helpers/cooperativeSample';
import type { WebRunner } from '../../apps/web/runner';
import type { WebObservation } from '../../apps/web/collaboration';
import type { WorkerMessage } from '../../apps/web/shared';
import { localeStorageKey } from '../../apps/web/i18n';
import { mathDigest } from '../../src/math/mathRuntimeIo';
import { audit } from './web-a11y';
import { freePort, settled, startBrowser } from './web-scenario';
import { openChatResultDetails } from './web-ui-controls';

declare const Bun: {
  serve(options: { hostname: string; port: number; fetch(request: Request): Response | Promise<Response> }): {
    port: number;
    stop(force?: boolean): void;
  };
};

const root = path.resolve(import.meta.dirname, '../..');
const output = process.env.THEOREMOS_TEST_OUTPUT ?? path.join(root, 'out/web-proof-map');
const staticRoot = process.env.THEOREMOS_FRONTEND_TEST_STATIC_ROOT ?? path.join(root, 'out/web');
await fs.access(path.join(staticRoot, 'app.js'));
await fs.mkdir(output, { recursive: true });

const dataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'theoremos-proof-map-'));
const credential = 'sk-local-proof-map-fixture';
const now = () => new Date().toISOString();
const checks: object[] = [],
  errors: string[] = [],
  external: string[] = [],
  commands: object[] = [];
let phase = 'setup',
  mode: 'dag' | 'unplanned' | 'native' = 'dag',
  browser: Browser | undefined;

type Control = { observation: WebObservation; emit(): void; publish(message: WorkerMessage): void; finish(): void };
const controls = new Map<string, Control>();

function dagObservation(id: string): WebObservation {
  const snapshot = {
    schema: 'theoremos.run-observation.v1',
    runId: 'solver-' + id,
    stateDigest: mathDigest('dag-1'),
    resultDigest: null,
  };
  const tasks = [
    {
      id: 'research_lit',
      kind: 'research' as const,
      objective: 'Survey parity invariants and modular decomposition in Mathlib',
      group: 'stage1',
      status: 'completed',
      control: 'active',
      version: 'r-v1',
      premises: [],
      plannedDependencies: [],
      attempts: 1,
      owner: 'scout-1',
      finding: 'Mathlib Nat.even_or_odd and Finset.sum_congr isolate the quadratic residue split.',
      files: ['Mathlib/Data/Nat/Parity.lean'],
      proof: { status: 'none' },
      parkedBy: [],
      parkedRoutes: {},
    },
    {
      id: 'sketch_bridge',
      kind: 'sketch' as const,
      objective: 'Reduce the main inequality to a parity invariant and an upper tail bound',
      group: 'stage2',
      status: 'completed',
      control: 'active',
      version: 's-v1',
      theorem: 'reduction_bridge',
      type: '∀ n : ℕ, ParitySplit n → TailBound n → MainGoal n',
      declaration: 'lemma reduction_bridge (n : ℕ) (h₁ : ParitySplit n) (h₂ : TailBound n) : MainGoal n',
      premises: ['research_lit'],
      plannedDependencies: ['research_lit'],
      attempts: 1,
      assignedTo: 'architect-1',
      files: ['Submission/Bridge.lean'],
      proof: { status: 'draft' },
      parkedBy: [],
      parkedRoutes: {},
    },
    {
      id: 'lemma_parity',
      kind: 'lemma' as const,
      objective: 'Prove the parity invariant ParitySplit n for all natural numbers n',
      group: 'stage3',
      status: 'completed',
      control: 'active',
      version: 'lp-v1',
      theorem: 'parity_split_holds',
      type: '∀ n : ℕ, ParitySplit n',
      declaration: 'lemma parity_split_holds (n : ℕ) : ParitySplit n',
      premises: ['sketch_bridge'],
      plannedDependencies: ['sketch_bridge'],
      attempts: 2,
      assignedTo: 'prover-1',
      verifiedArtifact: { artifactId: 'art-parity', sha256: mathDigest('parity-ok') },
      files: ['Submission/Parity.lean'],
      proof: { status: 'checked' },
      parkedBy: [],
      parkedRoutes: {},
    },
    {
      id: 'lemma_bound',
      kind: 'lemma' as const,
      objective: 'Establish the sharper upper tail bound\n  TailBound n without auxiliary sorry',
      group: 'stage3',
      status: 'blocked',
      control: 'active',
      version: 'lb-v1',
      theorem: 'tail_bound_holds',
      type: '∀ n : ℕ, TailBound n',
      declaration: 'lemma tail_bound_holds (n : ℕ) : TailBound n',
      premises: ['sketch_bridge'],
      plannedDependencies: ['sketch_bridge'],
      attempts: 3,
      owner: 'prover-2',
      feedback: 'linarith failed on nonlinear product term (n + 1)^2; needs nlinarith or induction step.',
      files: ['Submission/Bound.lean'],
      proof: { status: 'failed' },
      parkedBy: [],
      parkedRoutes: {},
    },
    {
      id: 'goal_main',
      kind: 'goal' as const,
      objective: 'Combine parity_split_holds and tail_bound_holds via reduction_bridge to close main_theorem',
      group: 'stage4',
      status: 'pending',
      control: 'active',
      version: 'g-v1',
      theorem: 'main_theorem',
      type: '∀ n : ℕ, MainGoal n',
      declaration: 'theorem main_theorem (n : ℕ) : MainGoal n',
      premises: ['lemma_parity', 'lemma_bound'],
      plannedDependencies: ['lemma_parity', 'lemma_bound'],
      attempts: 0,
      files: ['Main.lean'],
      proof: { status: 'none' },
      parkedBy: [],
      parkedRoutes: {},
    },
  ];
  return {
    schema: 'theorem-os.web-observation.v1',
    webRunId: id,
    solverRunId: snapshot.runId,
    observedAt: now(),
    sequence: 1,
    evidence: 'recorded-not-replayed',
    acceptance: 'not-assessed',
    snapshot,
    inspection: {
      schema: 'deepscientist.math.inspection.v1',
      runId: snapshot.runId,
      snapshot,
      evidence: 'recorded-not-replayed',
      phase: 'cooperative',
      problem: {
        id: 'kervaire-dag-fixture',
        statement: '对任意自然数 $n$，证明奇偶分解与尾部上界共同蕴含目标性质 $\\mathrm{MainGoal}(n)$。',
        formalStatement: 'theorem main_theorem (n : ℕ) : MainGoal n',
        assumptions: [],
        targets: [{ theoremName: 'main_theorem', proofPath: 'Main.lean' }],
      },
      configuration: {
        model: 'fixture',
        effort: 'medium',
        workers: 3,
        coordination: 'cooperative',
        buildDigest: mathDigest('build'),
        environmentDigest: mathDigest('env'),
      },
      turns: 4,
      planVersion: 'plan-v1',
      scheduling: {
        evidence: 'recorded-dispatch-state',
        observedWorkers: 2,
        working: 1,
        proofAssignments: 1,
        preparing: 0,
        stopping: 0,
        idle: 1,
        stopped: 0,
      },
      knowledge: {
        status: 'enabled',
        evidence: 'recorded-not-replayed',
        attribution: 'model-reported-origin',
        retrievalCoverage: 'recorded',
        droppedRetrievals: 0,
        retrievals: [],
        originalUses: [],
        uses: [],
      },
      tokenBudget: {},
      continuation: {},
      mathematics: {
        snapshot: {
          schema: 'theorem-os.obligation.v1',
          evidence: 'recorded-not-replayed',
          acceptance: 'not-assessed',
          digest: mathDigest('math-dag'),
          obligations: [],
          goals: [],
          blockers: [],
          routes: [],
          advisory: [],
        },
        recentChanges: [],
        retainedChangeLimit: 64,
      },
      progress: {
        checkedProofTasks: 1,
        conditionalProofTasks: 1,
        completedResearchTasks: 1,
        openProofTasks: ['lemma_bound', 'goal_main'],
      },
      groups: [],
      tasks: tasks as any,
      workers: [
        {
          id: 'prover-2',
          role: 'prover',
          status: 'working',
          taskId: 'lemma_bound',
          summary: 'Refining nonlinear product inequality in Submission/Bound.lean',
          updatedAt: now(),
        } as any,
      ],
      statementReviews: [],
      edits: [],
    },
    plan: {
      schema: 'deepscientist.math.plan-edit.v1',
      baseVersion: 'plan-v1',
      tasks: [
        { id: 'research_lit', kind: 'research', objective: tasks[0]!.objective, dependsOn: [], revision: 0 },
        {
          id: 'sketch_bridge',
          kind: 'sketch',
          objective: tasks[1]!.objective,
          dependsOn: ['research_lit'],
          revision: 0,
          theoremName: 'reduction_bridge',
          proofPath: 'Submission/Bridge.lean',
          type: tasks[1]!.type,
        },
        {
          id: 'lemma_parity',
          kind: 'lemma',
          objective: tasks[2]!.objective,
          dependsOn: ['sketch_bridge'],
          revision: 0,
          theoremName: 'parity_split_holds',
          proofPath: 'Submission/Parity.lean',
          type: tasks[2]!.type,
        },
        {
          id: 'lemma_bound',
          kind: 'lemma',
          objective: tasks[3]!.objective,
          dependsOn: ['sketch_bridge'],
          revision: 0,
          theoremName: 'tail_bound_holds',
          proofPath: 'Submission/Bound.lean',
          type: tasks[3]!.type,
        },
        {
          id: 'goal_main',
          kind: 'goal',
          objective: tasks[4]!.objective,
          dependsOn: ['lemma_parity', 'lemma_bound'],
          revision: 0,
          theoremName: 'main_theorem',
          proofPath: 'Main.lean',
          type: tasks[4]!.type,
        },
      ],
    },
    history: [],
    sources: [
      {
        id: 'src-bound',
        at: now(),
        kind: 'candidate',
        actor: 'prover-2',
        file: 'Submission/Bound.lean',
        source: 'lemma tail_bound_holds (n : ℕ) : TailBound n := by\n  linarith\n',
      } as any,
    ],
    checks: [
      {
        id: 'chk-parity',
        record: { statementHash: mathDigest('problem'), leanStatementHash: mathDigest('formal') },
        at: now(),
        actor: 'prover-1',
        file: 'Submission/Parity.lean',
        source: 'lemma parity_split_holds (n : ℕ) : ParitySplit n := by\n  exact Nat.even_or_odd n\n',
        lean: { ok: true, exitCode: 0, durationMs: 420, messages: [], sorryCount: 0, axiomNames: [] },
      } as any,
      {
        id: 'chk-bound',
        record: { statementHash: mathDigest('problem'), leanStatementHash: mathDigest('formal') },
        at: now(),
        actor: 'prover-2',
        file: 'Submission/Bound.lean',
        source: 'lemma tail_bound_holds (n : ℕ) : TailBound n := by\n  linarith\n',
        lean: {
          ok: false,
          exitCode: 1,
          durationMs: 510,
          messages: [
            {
              severity: 'error',
              file: 'Submission/Bound.lean',
              line: 2,
              column: 3,
              text: 'linarith failed to find a contradiction',
            },
          ],
          sorryCount: 0,
          axiomNames: [],
        },
      } as any,
    ],
    guidance: [],
    coverage: { sources: 'recorded', checks: 'recorded' },
  };
}

function unplannedObservation(id: string): WebObservation {
  const obs = dagObservation(id);
  obs.inspection.tasks = [];
  obs.plan = null;
  obs.inspection.progress = {
    checkedProofTasks: 0,
    conditionalProofTasks: 0,
    completedResearchTasks: 0,
    openProofTasks: [],
  };
  return obs;
}

const runner: WebRunner = {
  async readiness() {
    return { ready: true, nativeTeam: mode === 'native', message: 'Proof map fixture runner' };
  },
  async check() {
    throw new Error('Proof map fixture must not invoke real Lean');
  },
  async run(input, send, signal) {
    await new Promise<void>(resolve => {
      const control: Control = {
        observation: mode === 'dag' ? dagObservation(input.id) : unplannedObservation(input.id),
        publish: send,
        finish: resolve,
        emit() {
          this.observation.sequence++;
          this.observation.observedAt = now();
          this.observation.snapshot.stateDigest = mathDigest('pm-' + this.observation.sequence);
          send({ type: 'observation', observation: structuredClone(this.observation) });
        },
      };
      if (mode === 'native') {
        control.observation.checks = [];
        Object.assign(control.observation.inspection.configuration, {
          workers: 1,
          coordination: 'independent',
          researchMode: 'skill',
          researchSkill: { name: 'theoremos-research', digest: mathDigest('fixture skill'), loading: 'native' },
          researchDelegation: { mode: 'team', maxAgents: input.input.nativeTeamCapacity },
        });
        control.observation.inspection.nativeTeam = {
          schema: 'theorem-os.web-native-team.v1',
          runId: control.observation.solverRunId,
          maxAgents: 8,
          memberCount: 0,
          taskCount: 0,
          taskOmissions: 0,
          tasks: [],
          findings: [],
          deliveries: [],
          adoptions: [],
        };
      }
      controls.set(input.id, control);
      signal.addEventListener('abort', () => resolve(), { once: true });
      control.emit();
    });
  },
  async command(runId, command) {
    const control = controls.get(runId)!;
    if (command.type === 'capture')
      return { id: 'capture', status: 'captured', observation: structuredClone(control.observation) };
    if (command.type !== 'guidance') throw new Error('Unexpected command');
    commands.push(structuredClone(command.guidance));
    const guidance = {
      ...command.guidance,
      status: 'delivered' as const,
      deliveredTo: ['prover-2'],
      createdAt: now(),
      updatedAt: now(),
    };
    control.observation.guidance.push(guidance);
    control.emit();
    return { id: guidance.id, status: 'delivered', guidance, observation: structuredClone(control.observation) };
  },
};

const provider = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  async fetch() {
    return Response.json({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'Fixture reply.' }] }] });
  },
});

const port = await freePort(),
  origin = `http://127.0.0.1:${port}`;
const config = readWebConfig({
  THEOREMOS_WEB_PORT: String(port),
  THEOREMOS_WEB_PUBLIC_URL: origin,
  THEOREMOS_WEB_STATIC_ROOT: staticRoot,
  THEOREMOS_WEB_DATA_ROOT: dataRoot,
  THEOREMOS_WEB_CONCURRENCY: '4',
});
config.providers = [{ id: 'local', name: 'Proof Map Fixture', baseUrl: `http://127.0.0.1:${provider.port}/v1` }];
const service = createWebService(config, runner, {
  sample: loadCooperativeSample(),
  mailer: async () => {
    throw new Error('No mail');
  },
});

async function openPage(width: number, locale: 'zh' | 'en', theme: 'light' | 'dark' = 'light') {
  const ctx = await browser!.newContext({
    viewport: {
      width,
      height: new Map([[768, 1024], [1024, 768], [1280, 800], [1366, 768]]).get(width) ?? (width < 850 ? 844 : 1000),
    },
    reducedMotion: 'reduce',
    locale: locale === 'zh' ? 'zh-CN' : 'en-US',
    colorScheme: theme,
  });
  await ctx.addInitScript(
    ({ key, locale, theme }) => {
      localStorage.setItem(key, locale);
      localStorage.setItem('theorem-os-theme', theme);
    },
    { key: localeStorageKey, locale, theme },
  );
  await ctx.route(/^https?:\/\//u, async route => {
    if (new URL(route.request().url()).origin !== origin) {
      external.push(route.request().url());
      await route.abort();
    } else await route.continue();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', err => errors.push(`${phase}: ${err.message}`));
  await page.goto(origin);
  await page.locator('#formalize-original').waitFor();
  return { ctx, page };
}

async function http(page: Page, method: string, pathname: string, input?: unknown): Promise<any> {
  return page.evaluate(
    async ({ method, pathname, input }) => {
      const session = await (await fetch('/api/session')).json();
      const res = await fetch(pathname, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrfToken },
        ...(input === undefined ? {} : { body: JSON.stringify(input) }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.error}`);
      return body;
    },
    { method, pathname, input },
  );
}

async function startRun(page: Page): Promise<{ runId: string; conversationId: string }> {
  const run = (
    await http(page, 'POST', '/api/runs', {
      requestId: crypto.randomUUID(),
      providerId: 'local',
      apiKey: credential,
      model: 'fixture',
      effort: 'medium',
      environment: 'mathlib',
      source: 'theorem main_theorem (n : ℕ) : MainGoal n := by\n  sorry\n',
      task: '对任意自然数 n，证明奇偶分解与尾部上界共同蕴含目标性质 MainGoal n。',
      maxTurns: 6,
      maxRunSeconds: 600,
      ...(mode === 'native' ? {} : { researchMode: 'legacy' }),
    })
  ).run;
  await page.waitForFunction(async id => !!(await (await fetch(`/api/runs/${id}`)).json()).run.observation, run.id);
  const conversation = (await http(page, 'POST', '/api/conversations', { runId: run.id })).conversation;
  await page.goto(`${origin}/?chat=${conversation.id}`);
  await page.locator(`[data-conversation="${conversation.id}"]`).waitFor();
  assert.ok(typeof run.id === 'string' && run.id.length > 0);
  assert.ok(typeof conversation.id === 'string' && conversation.id.length > 0);
  return { runId: run.id, conversationId: conversation.id };
}

async function assertWorkspaceLegend(page: Page) {
  const map = page.locator('[data-proof-map="workspace"]:visible');
  await map.locator('path[data-pm-edge-kind]').first().waitFor({ state: 'attached', timeout: 5000 });
  const { edges, legend } = await map.evaluate(root => {
    const paths = Array.from(root.querySelectorAll('path[data-pm-edge-kind]'));
    const lines = Array.from(root.querySelectorAll('.pm-legend-line'));
    return {
      edges: [...new Set(paths.map(path => path.getAttribute('data-pm-edge-kind')))].sort(),
      legend: lines.map(line => Array.from(line.classList).find(name => name.startsWith('pm-line-'))?.slice(8)).sort(),
    };
  });
  assert.deepEqual(legend, edges, 'Legend lists each rendered dependency type exactly once');
  const toggle = map.locator('.pm-legend-context > summary');
  assert.equal(await toggle.count(), edges.length ? 1 : 0);
  if (edges.length) {
    const key = map.locator('.pm-legend');
    assert.equal(await key.isVisible(), false, 'The legend starts collapsed');
    const flowOffset = () => map.evaluate(root =>
      root.querySelector('.pm-flow')!.getBoundingClientRect().top - root.getBoundingClientRect().top);
    const initialOffset = await flowOffset();
    await toggle.press('Enter');
    await key.waitFor({ state: 'visible' });
    assert.ok(await key.evaluate(panel => {
      const bounds = panel.getBoundingClientRect();
      return Array.from(panel.querySelectorAll('span')).every(label => {
        const rect = label.getBoundingClientRect();
        return rect.width > 0 && rect.left >= Math.max(0, bounds.left) - 1 &&
          rect.right <= Math.min(innerWidth, bounds.right) + 1 && label.scrollWidth <= label.clientWidth + 1;
      });
    }), 'Every dependency label fits the expanded legend');
    await toggle.press('Space');
    await key.waitFor({ state: 'hidden' });
    assert.ok(Math.abs(await flowOffset() - initialOffset) < 1, 'Closing the legend restores the map position');
  }
}

async function assertDependencyAnchors(page: Page) {
  await page.waitForFunction(() => {
    const map = document.querySelector('#chat-live-panel [data-proof-map="workspace"]');
    if (!map) return false;
    const nodes = Array.from(map.querySelectorAll<HTMLElement>('[data-pm-node]'));
    const paths = Array.from(map.querySelectorAll<SVGPathElement>('svg.pm-edges > path[data-pm-edge]'));
    return paths.length === 5 && paths.every(path => {
      const matrix = path.getScreenCTM();
      if (!matrix || !path.getTotalLength()) return false;
      const start = path.getPointAtLength(0).matrixTransform(matrix);
      const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(matrix);
      const attached = (point: DOMPoint, side: 'top' | 'bottom') => nodes.find(node => {
        const rect = node.getBoundingClientRect();
        const anchors = [rect.left + rect.width / 2, rect.left + 14, rect.right - 14];
        const heading = node.closest('.pm-stage')?.querySelector('.pm-stage-head');
        if (side === 'top' && heading) anchors.push(heading.getBoundingClientRect().right + 10);
        return anchors.some(x => Math.abs(x - point.x) <= 2) && Math.abs(rect[side] - point.y) <= 2;
      });
      const from = attached(start, 'bottom');
      const to = attached(end, 'top');
      return from && to && path.dataset.pmEdge === `${from.dataset.pmNode}->${to.dataset.pmNode}`;
    });
  }, undefined, { timeout: 5000 });
  const crossings = await page.locator('#chat-live-panel [data-proof-map="workspace"]').evaluate(map => {
    const titles = Array.from(map.querySelectorAll('.pm-node-title'), title => ({
      id: title.closest<HTMLElement>('[data-pm-node]')!.dataset.pmNode,
      rect: title.getBoundingClientRect(),
    }));
    const stageText = Array.from(map.querySelectorAll('.pm-stage-head h4, .pm-stage-head p, .pm-stage-number')).flatMap(label => {
      // Only the rendered text blocks routing, not the unused width of the heading.
      const range = document.createRange();
      range.selectNodeContents(label);
      return Array.from(range.getClientRects(), rect => ({ id: label.textContent, rect }));
    });
    const labels = [...titles, ...stageText];
    const splitWords: string[] = [];
    for (const heading of map.querySelectorAll('.pm-stage-head h4')) {
      const visibleTitle = [...heading.children].find(child => child.getClientRects().length);
      const text = (visibleTitle ?? heading).firstChild;
      if (!(text instanceof Text)) continue;
      for (const match of text.data.matchAll(/[A-Za-z]+/g)) {
        const word = document.createRange();
        word.setStart(text, match.index);
        word.setEnd(text, match.index + match[0].length);
        if (word.getClientRects().length > 1) splitWords.push(match[0]);
      }
    }
    const hits = new Set<string>();
    const clipped = new Set<string>();
    const svg = map.querySelector<SVGSVGElement>('svg.pm-edges')!;
    let left = 0;
    let right = document.documentElement.clientWidth;
    for (let element: Element | null = svg; element; element = element.parentElement) {
      if (getComputedStyle(element).overflowX === 'visible') continue;
      const bounds = element.getBoundingClientRect();
      left = Math.max(left, bounds.left + element.clientLeft);
      right = Math.min(right, bounds.left + element.clientLeft + element.clientWidth);
    }
    for (const path of map.querySelectorAll<SVGPathElement>('svg.pm-edges > path[data-pm-edge]')) {
      const bounds = path.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(path).strokeWidth) / 2;
      if (bounds.left - radius < left || bounds.right + radius > right) {
        clipped.add(`${path.dataset.pmEdge} spans ${bounds.left}..${bounds.right} within ${left}..${right}`);
      }
      const matrix = path.getScreenCTM()!;
      const length = path.getTotalLength();
      for (let distance = 0; distance < length; distance += 3) {
        const point = path.getPointAtLength(distance).matrixTransform(matrix);
        for (const { id, rect } of labels) {
          if (point.x > rect.left && point.x < rect.right && point.y > rect.top && point.y < rect.bottom) {
            hits.add(`${path.dataset.pmEdge} crosses ${id}`);
          }
        }
      }
    }
    return { count: titles.length, hits: [...hits], clipped: [...clipped], splitWords };
  });
  assert.equal(crossings.count, 5);
  assert.deepEqual(crossings.splitWords, [], 'Stage headings wrap between English words');
  assert.deepEqual(crossings.hits, [], 'Dependency lines stay clear of task titles and stage labels');
  assert.deepEqual(crossings.clipped, [], 'Dependency strokes fit the visible workspace width');
}

async function assertCleanFitAndA11y(page: Page) {
  await settled(page);
  const overflow = await page.evaluate(
    () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
  );
  assert.ok(overflow <= 1, `${phase}: expected zero horizontal overflow, got +${overflow}px`);
  const a11yIssues = await audit(page);
  assert.deepEqual(a11yIssues, [], `${phase}: accessibility issues: ${JSON.stringify(a11yIssues)}`);
}

async function openLiveWorkspace(page: Page) {
  const live = page.locator('#chat-live-panel');
  if (!(await live.isVisible())) {
    await openChatResultDetails(page);
    await page.locator('#research-chat-thread [data-research-artifact="live"]').click();
  }
  return live;
}

try {
  browser = await startBrowser(service.server, port);

  // The saved sample exposes its Proof Map in the workbench.
  for (const [width, locale, theme] of [
    [1440, 'zh', 'light'],
    [1440, 'en', 'dark'],
    [390, 'zh', 'light'],
    [320, 'en', 'light'],
  ] as const) {
    phase = `sample/${locale}/${theme}/${width}`;
    const { ctx, page } = await openPage(width, locale, theme);
    try {
      await page.goto(`${origin}/?sample`);
      await page.locator('[data-chat-sample-note]').waitFor();
      const live = await openLiveWorkspace(page);
      await live.locator('[data-live-tab="plan"]').click();
      const map = live.locator('[data-proof-map="workspace"]');
      const reductionText = await map.locator('[data-pm-reduction]').innerText();
      assert.doesNotMatch(reductionText, /%|百分比|预计|\bETA\b/iu, 'Never claim percentages or ETAs');
      await assertCleanFitAndA11y(page);
      await page.screenshot({
        path: path.join(output, `sample-proof-map-${locale}-${theme}-${width}.png`),
        fullPage: true,
      });
      checks.push({ phase, ok: true });
      console.log(`PASS ${phase}`);
    } finally {
      await ctx.close();
    }
  }

  // Live DAG, routed edges, task details, guidance and streamed progress.
  mode = 'dag';
  for (const [width, locale, theme] of [
    [1440, 'zh', 'light'],
    [1440, 'zh', 'dark'],
    [1440, 'en', 'light'],
    [1366, 'zh', 'light'],
    [1366, 'en', 'dark'],
    [1280, 'zh', 'light'],
    [1280, 'en', 'dark'],
    [1024, 'zh', 'light'],
    [1024, 'en', 'dark'],
    [768, 'zh', 'light'],
    [768, 'en', 'dark'],
    [390, 'zh', 'light'],
    [320, 'en', 'light'],
  ] as const) {
    phase = `dag/${locale}/${theme}/${width}`;
    const { ctx, page } = await openPage(width, locale, theme);
    let runId: string | undefined;
    try {
      const started = await startRun(page);
      runId = started.runId;

      const live = await openLiveWorkspace(page);
      const wsMap = live.locator('[data-proof-map="workspace"]');
      await live.locator('[data-live-tab="plan"]').click();
      await wsMap.waitFor({ state: 'visible' });
      assert.equal(await wsMap.locator('[data-pm-stage]').count(), 4);
      const waitingGoal = wsMap.locator('[data-live-task="goal_main"]');
      assert.equal(await waitingGoal.locator('.pm-status').innerText(), locale === 'zh' ? '等待上游' : 'Waiting on inputs');
      assert.match(await waitingGoal.locator('.pm-node-note').innerText(), /tail_bound_holds/u);
      assert.equal(await waitingGoal.locator('.pm-node-preview, .pm-node-ports').count(), 0);
      if (width === 320) {
        const waitingHead = waitingGoal.locator('.live-task-head');
        await waitingHead.click();
        await waitingGoal.locator('.pm-detail').waitFor();
        assert.ok(await waitingHead.evaluate(head => {
          const title = head.querySelector('.pm-node-title')!;
          const range = document.createRange();
          range.selectNodeContents(title);
          const name = title.getBoundingClientRect();
          const status = head.querySelector('.pm-status')!.getBoundingClientRect();
          const arrow = head.querySelector('.pm-node-top > svg:last-child')!.getBoundingClientRect();
          return range.getClientRects().length === 1 && name.right <= arrow.left && name.bottom <= status.top &&
            Math.abs(name.left - status.left) < 1 && head.scrollWidth <= head.clientWidth + 1;
        }), 'The English waiting status sits below the full theorem name at 320px');
        await waitingHead.screenshot({ path: path.join(output, 'waiting-header-320.png') });
        await waitingHead.click();
        await wsMap.evaluate(map => { map.closest('.live-workspace')!.scrollTop = 0; });
      }
      const singleStages = wsMap.locator('[data-pm-stage]:has(.pm-stage-grid[data-node-count="1"])');
      assert.equal(await singleStages.count(), 3);
      assert.equal(await singleStages.locator('.pm-stage-head p').count(), 0);
      const completedLabels = wsMap.locator('[data-tone="done"] > .live-task-head[aria-expanded="false"] .pm-status');
      const statusFits = await completedLabels.evaluateAll(labels => labels.map(label => {
        const text = document.createRange();
        text.selectNodeContents(label);
        const button = label.closest('button')!;
        return text.getClientRects().length === 1 && button.scrollWidth <= button.clientWidth + 1;
      }));
      assert.ok(statusFits.length > 0 && statusFits.every(Boolean), 'Completed statuses fit on one line');
      if (width === 1440) {
        const parity = wsMap.locator('.pm-node-title').filter({ hasText: 'parity_split_holds' });
        assert.equal(await parity.evaluate(title => {
          const range = document.createRange();
          range.selectNodeContents(title);
          return range.getClientRects().length;
        }), 1, 'The shorter branch uses enough of the available width for its theorem name');
      }
      const pairTitle = wsMap.locator('[data-pm-stage]:has(.pm-stage-grid[data-node-count="2"]) .pm-stage-head p');
      const desktop = width >= 1280;
      if (desktop) {
        const taskStarts = await wsMap.locator('.pm-stage-grid').evaluateAll(grids =>
          grids.map(grid => grid.getBoundingClientRect().left));
        assert.ok(Math.max(...taskStarts) - Math.min(...taskStarts) < 1, 'All stages share the same task column');
        assert.ok(await pairTitle.evaluate(label => {
          const header = label.closest('.pm-stage-head')!;
          const branch = header.nextElementSibling!.querySelector('.pm-node')!.getBoundingClientRect();
          const right = Math.max(...[header, ...header.children].map(item => item.getBoundingClientRect().right));
          return right + 10 <= branch.left + branch.width / 2;
        }), 'The stage title leaves room for the first branch arrow');
      }
      assert.equal(await pairTitle.innerText(), locale === 'zh' ? '2 项证明任务' : '2 proof tasks');
      assert.equal(await wsMap.locator('[data-pm-step]').count(), 4);
      assert.doesNotMatch(await wsMap.innerText(), /%|百分比|预计|\bETA\b/iu);
      assert.match(await wsMap.locator('.pm-current').innerText(), /tail_bound_holds/u);
      assert.ok(await live.locator('[data-live-progress]').evaluate(progress => {
        const bar = progress.querySelector('.live-progress-bar')!.getBoundingClientRect();
        const facts = progress.querySelector('.live-plan-facts')!.getBoundingClientRect();
        return bar.width >= 108 && bar.right <= facts.left && bar.top >= facts.top &&
          bar.bottom <= facts.bottom && progress.scrollWidth <= progress.clientWidth;
      }), 'The five-task progress bar fits beside its counts');
      if (width === 320) {
        assert.ok(await live.locator('[data-live-progress]').evaluate(progress => {
          const sample = progress.cloneNode(true) as HTMLElement;
          const bar = sample.querySelector('.live-progress-bar')!;
          const tasks = [...bar.children];
          for (let i = 0; i < 11; i++) bar.append(...tasks.map(task => task.cloneNode(true)));
          progress.after(sample);
          try {
            const facts = sample.querySelector('.live-plan-facts')!.getBoundingClientRect();
            return bar.getBoundingClientRect().bottom <= facts.top && sample.scrollWidth <= sample.clientWidth &&
              [...bar.children].every(task => task.getBoundingClientRect().width >= 1);
          } finally {
            sample.remove();
          }
        }), 'All 60 task segments remain visible above the counts at 320px');
      }
      const contextMenus = wsMap.locator(':scope > :is(.pm-target-context, .pm-stats-context, .pm-legend-context) > summary');
      assert.equal(await contextMenus.count(), 3);
      assert.ok(await contextMenus.evaluateAll(items => {
        const rects = items.map(item => item.getBoundingClientRect());
        return rects.every(rect => Math.abs(rect.top - rects[0]!.top) < 1 && rect.right <= window.innerWidth);
      }), 'Collapsed roadmap controls fit on one row');
      if (width <= 390) {
        if (locale === 'en') {
          assert.ok(await wsMap.locator('.pm-stage-head').evaluateAll(headings => headings.every(heading => {
            const number = heading.querySelector('.pm-stage-number')!.getBoundingClientRect();
            const title = heading.querySelector('.pm-stage-short')!.getBoundingClientRect();
            return title.width > 0 && title.top < number.bottom && title.bottom > number.top;
          })), 'English stage numbers share a row with the short heading');
        }
        await page.screenshot({ path: path.join(output, `context-${width}.png`) });
        for (const menu of await contextMenus.all()) {
          await menu.press('Enter');
          assert.ok(await menu.evaluate(item => item.nextElementSibling!.getBoundingClientRect().height > 0));
          await menu.press('Space');
          assert.ok(await menu.evaluate(item => document.activeElement === item && !item.parentElement!.hasAttribute('open')));
        }
      }
      const expectStatement = width >= 768;
      const initialContent = expectStatement
        ? wsMap.locator('.pm-current, [data-live-task="lemma_bound"] .pm-detail-statement')
        : wsMap.locator('.pm-current');
      assert.equal(await initialContent.count(), expectStatement ? 2 : 1);
      const visibleFractions = await initialContent.evaluateAll(elements => Promise.all(elements.map(element =>
        new Promise<number>(resolve => {
          const observer = new IntersectionObserver(([entry]) => {
            observer.disconnect();
            resolve(entry!.intersectionRatio);
          });
          observer.observe(element);
        }),
      )));
      assert.ok(visibleFractions.every(fraction => fraction >= 0.99),
        `Initial roadmap content is visible before navigation at ${width}px: ${visibleFractions}`);
      if (locale === 'zh') {
        assert.doesNotMatch(await page.locator('body').innerText(), /解题尚未开始|准备证明环境|Agent 正在开始工作/u);
      }
      const taskIndex = wsMap.locator('[data-task-index]');
      assert.equal(await taskIndex.getAttribute('open'), null);
      const taskSummary = taskIndex.locator('summary');
      assert.ok((await taskSummary.innerText()).includes(String(await taskIndex.locator('button').count())));
      await taskSummary.press('Enter');
      const boundTask = taskIndex.locator('button').filter({ hasText: 'tail_bound_holds' });
      await boundTask.press('Enter');
      await wsMap.locator('[data-live-task="lemma_bound"] .live-task-head:focus[aria-expanded="true"]').waitFor();
      assert.equal(await taskIndex.evaluate(element => (element as HTMLDetailsElement).open), true);
      await taskSummary.click();
      assert.equal(await taskIndex.getAttribute('open'), null);
      for (const selector of ['[data-pm-goal-bridge]', '[data-pm-reduction]']) {
        const section = wsMap.locator(selector);
        const summary = section.locator('..').locator('summary');
        assert.equal(await section.isVisible(), false);
        await summary.click();
        await section.waitFor({ state: 'visible' });
        await assertCleanFitAndA11y(page);
        await summary.click();
        await section.waitFor({ state: 'hidden' });
      }

      // Check SVG edges are non-empty orthogonal paths!
      await page.waitForFunction(
        () => document.querySelectorAll('#chat-live-panel svg.pm-edges > path[data-pm-edge][d^="M"]').length >= 5,
      );
      const edgeCount = await wsMap.locator('svg.pm-edges > path[data-pm-edge][d^="M"]').count();
      await assertWorkspaceLegend(page);
      if (theme === 'dark') {
        const otherEdges = wsMap.locator('.pm-edges[data-has-highlight="true"] > path[data-pm-edge]:not([data-highlighted])');
        await otherEdges.first().waitFor({ state: 'attached' });
        assert.ok(await otherEdges.evaluateAll(paths => paths.every(edge => Number(getComputedStyle(edge).opacity) >= 0.65)),
          'Secondary dependencies remain visible while a branch is highlighted in dark mode');
      }
      assert.equal(edgeCount, 5, '5 DAG dependency edges routed cleanly');
      await assertDependencyAnchors(page);
      const pair = wsMap.locator('.pm-stage-grid[data-node-count="2"] > .pm-node');
      const pairBounds = () => pair.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
      const [completed, blocked] = await pairBounds();
      assert.equal(completed.left, blocked.left);
      assert.equal(completed.right, blocked.right);
      if (width <= 390 || desktop) {
        const separateBranches = await wsMap.evaluate(map => {
          const incoming = map.querySelector('[data-pm-edge="sketch_bridge->lemma_bound"]')!.getBoundingClientRect();
          const outgoing = map.querySelector('[data-pm-edge="lemma_parity->goal_main"]')!.getBoundingClientRect();
          const card = map.querySelector('[data-pm-node="lemma_bound"]')!.getBoundingClientRect();
          const heading = map.querySelector('[data-pm-node="goal_main"]')!.closest('.pm-stage')!.querySelector('.pm-stage-head')!;
          return outgoing.left < card.left && incoming.right > card.right &&
            outgoing.right <= Math.max(card.left + 25, heading.getBoundingClientRect().right + 11) &&
            incoming.left >= card.right - 25;
        });
        assert.ok(separateBranches, 'Stacked parallel branches bypass opposite sides of the task cards');
      }

      // Failed/blocked node `lemma_bound` defaults to expanded in workspace variant, showing Use/Prove and failure reason!
      const boundCard = wsMap.locator('[data-live-task="lemma_bound"]');
      const locateInRoadmap = boundCard.getByRole('button', {
        name: locale === 'zh' ? '在完整路线图中定位' : 'Locate in full roadmap',
        exact: true,
      });
      await locateInRoadmap.waitFor({ state: 'visible' });
      const footer = boundCard.locator('.pm-detail-footer');
      assert.ok(await footer.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
      if (desktop) {
        assert.ok(await footer.evaluate(element => {
          const rows = [...element.children].map(child => child.getBoundingClientRect());
          return rows.length === 3 && Math.max(...rows.map(row => row.top)) < Math.min(...rows.map(row => row.bottom));
        }), 'Declaration, attempts and roadmap action share one row');
      }
      assert.equal(await boundCard.getAttribute('data-tone'), 'failed');
      assert.equal(await boundCard.locator('.pm-node-ports').count(), 0);
      if (width >= 1280 || width <= 390) {
        const header = boundCard.locator('.live-task-head');
        assert.ok(await header.evaluate(element => {
          const centers = ['.pm-node-title', '.pm-status'].map(selector => {
            const bounds = element.querySelector(selector)!.getBoundingClientRect();
            return bounds.top + bounds.height / 2;
          });
          return Math.max(...centers) - Math.min(...centers) < 3 && element.scrollWidth <= element.clientWidth + 1;
        }), 'The task and blocked status share the header without overflow');
      }
      assert.equal(await boundCard.locator('.live-task-head').getAttribute('aria-expanded'), 'true');
      assert.match(await boundCard.locator('[data-live-task-reason]').innerText(), /linarith failed/u);
      const diagnostic = boundCard.locator('[data-live-task-reason] .live-diagnostic');
      const toggle = boundCard.locator('.live-diagnostic-toggle');
      if (width === 1440 || width === 320) {
        await diagnostic.evaluate(body => {
          const row = document.createElement('span');
          row.className = 'lean-mark-row';
          row.dataset.extra = 'true';
          row.textContent = 'LongNamespace_Name_'.repeat(120);
          body.append(row);
        });
        await toggle.waitFor({ state: 'visible' });
        assert.ok(await diagnostic.evaluate(body => body.scrollHeight > body.clientHeight &&
          body.clientHeight <= 6 * parseFloat(getComputedStyle(body).lineHeight) + 1));
        await toggle.press('Enter');
        assert.ok(await diagnostic.evaluate(body => body.scrollHeight <= body.clientHeight + 1 &&
          body.scrollWidth <= body.clientWidth + 1));
        await toggle.press('Space');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await diagnostic.evaluate(body => body.querySelector('[data-extra]')?.remove());
        await toggle.waitFor({ state: 'hidden' });
        assert.ok(await diagnostic.evaluate(body => body.parentElement === document.activeElement));
      }
      const reason = await diagnostic.innerText();
      assert.equal(await boundCard.locator('.pm-detail-conditions').count(), 0, 'A diagnostic alone is not an open condition');
      const transfers = await boundCard.locator('.pm-detail-transfers').evaluateAll(groups =>
        groups.map(group => group.getBoundingClientRect().top));
      assert.equal(transfers.length, 2);
      const statementBottom = await boundCard.locator('.pm-detail-statement').evaluate(element => element.getBoundingClientRect().bottom);
      const transferGap = transfers[0]! - statementBottom;
      assert.ok(transferGap >= 8 && transferGap <= 16, `Statement and dependency spacing at ${width}px: ${transferGap}`);
      if (desktop) assert.equal(transfers[0], transfers[1], 'Upstream and downstream links share one row');
      if (width <= 390) assert.ok(transfers[1] > transfers[0], 'Narrow screens stack the links');
      const summary = wsMap.locator('.pm-current');
      const banner = await summary.evaluate(element => {
        const style = getComputedStyle(element);
        return [style.backgroundColor, style.borderInlineStartWidth];
      });
      assert.deepEqual(banner, ['rgba(0, 0, 0, 0)', '0px'], 'Only the task diagnostic needs a tinted background');
      assert.ok(!(await summary.innerText()).includes(reason), 'An expanded task owns its diagnostic');
      assert.match(await boundCard.locator('.pm-detail-statement').innerText(), /TailBound n without auxiliary sorry/u);
      assert.equal(await boundCard.locator('.pm-detail-io').count(), 0,
        'The upstream link and task statement already cover both inputs and obligation');
      assert.deepEqual(await boundCard.locator('button.pm-chip:not(.pm-handoff):visible').allInnerTexts(), ['reduction_bridge']);

      await assertCleanFitAndA11y(page);
      await page.screenshot({
        path: path.join(output, `dag-workspace-${locale}-${theme}-${width}.png`),
        fullPage: true,
      });

      const locate = wsMap.locator('.pm-current button.pm-rail-target');
      const statement = boundCard.locator('.pm-detail-statement');
      const longTask = width === 1440 || width === 320;
      if (longTask) {
        await statement.evaluate(element => {
          const extra = document.createElement('span');
          extra.dataset.longTask = 'true';
          if (!(element instanceof HTMLElement)) throw new Error('Expected an HTML statement');
          extra.textContent = ` ${element.innerText}`.repeat(90);
          element.append(extra);
        });
      }
      try {
        await locate.click();
        await boundCard.locator('.live-task-head:focus[aria-expanded="true"]').waitFor();
        if (longTask) assert.ok(await statement.evaluate(element => element.scrollHeight > innerHeight));
        const targets = boundCard.locator('.pm-node-title, [data-live-task-reason]');
        assert.equal(await targets.count(), 2);
        const ratios = await targets.evaluateAll(elements => Promise.all(elements.map(element =>
          new Promise<number>(resolve => {
            const observer = new IntersectionObserver(([entry]) => {
              observer.disconnect();
              resolve(entry!.intersectionRatio);
            });
            observer.observe(element);
          }),
        )));
        assert.ok(ratios.every(ratio => ratio >= 0.99), `Task title and failure reason at ${width}px: ${ratios}`);
        if (longTask) {
          const upstream = wsMap.locator('[data-pm-node="sketch_bridge"]');
          await boundCard.locator('button.pm-chip:not(.pm-handoff)').click();
          const upstreamHead = upstream.locator('.live-task-head:focus[aria-expanded="true"]');
          await upstreamHead.waitFor();
          await page.screenshot({ path: path.join(output, `upstream-${width}.png`) });
          assert.ok(await upstreamHead.locator('.pm-node-title').evaluate(title => {
            const range = document.createRange();
            range.selectNodeContents(title);
            return range.getClientRects().length === 1;
          }), 'The upstream theorem name fits beside its status on one line');
          const headerVisible = (head: Element) => {
            const rect = head.getBoundingClientRect();
            const top = head.closest('.live-workspace')!.querySelector('.live-head')!.getBoundingClientRect().bottom;
            const panel = head.closest('.live-plan')!.getBoundingClientRect();
            return rect.top >= Math.max(top, panel.top) - 1 && rect.bottom <= Math.min(innerHeight, panel.bottom) + 1;
          };
          assert.ok(await upstreamHead.evaluate(headerVisible), 'The upstream title clears the fixed workspace header');
          await upstream.locator('button.pm-handoff').filter({ hasText: 'tail_bound_holds' }).press('Enter');
          const returnedHead = boundCard.locator('.live-task-head:focus[aria-expanded="true"]');
          await returnedHead.waitFor();
          assert.ok(await returnedHead.evaluate(headerVisible), 'Returning to a tall task shows the title');
          await upstream.locator('.live-task-head').click();
        }
      } finally {
        if (longTask) await statement.evaluate(element => element.querySelector('[data-long-task]')?.remove());
      }
      const boundHead = boundCard.locator('.live-task-head');
      if (width === 320 || width === 1440) {
        const taskHeads = wsMap.locator('[data-pm-node] .pm-node-head');
        const expansion = () => taskHeads.evaluateAll(heads => heads.map(head => head.getAttribute('aria-expanded')));
        const beforeNavigation = await expansion();
        await boundHead.focus();
        for (const [key, target] of [['Home', 0], ['ArrowDown', 1], ['End', 4], ['ArrowUp', 3]] as const) {
          await page.keyboard.press(key);
          assert.ok(await taskHeads.nth(target).evaluate(head => {
            const bounds = head.getBoundingClientRect();
            const panel = head.closest('.live-plan')!.getBoundingClientRect();
            const header = head.closest('.live-workspace')!.querySelector('.live-head')!.getBoundingClientRect();
            return head === document.activeElement && bounds.top >= Math.max(header.bottom, panel.top) - 1 &&
              bounds.bottom <= Math.min(innerHeight, panel.bottom) + 1;
          }), `${key} focuses a visible task at ${width}px`);
        }
        assert.deepEqual(await expansion(), beforeNavigation);
        const upstreamLink = boundCard.locator('button.pm-chip:not(.pm-handoff)').first();
        await upstreamLink.evaluate(link => {
          if (!(link instanceof HTMLElement)) throw new Error('Expected an HTML link');
          link.focus();
          link.click();
          const head = link.closest('[data-pm-node]')!.querySelector<HTMLButtonElement>('.pm-node-head')!;
          head.focus();
          head.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
        });
        assert.ok(await taskHeads.first().evaluate(async head => {
          await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
          return document.activeElement === head;
        }), 'A deferred upstream jump respects a later keyboard destination');
        await taskHeads.nth(1).click();
        await boundHead.focus();
        await boundHead.evaluate(head => {
          if (!(head instanceof HTMLElement)) throw new Error('Expected an HTML task heading');
          head.click();
          head.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
        });
        assert.ok(await taskHeads.first().evaluate(async head => {
          await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
          const panel = head.closest('.live-plan')!.getBoundingClientRect();
          const header = head.closest('.live-workspace')!.querySelector('.live-head')!.getBoundingClientRect();
          return document.activeElement === head && head.getBoundingClientRect().top >= Math.max(panel.top, header.bottom) - 1;
        }), 'Immediate navigation takes precedence over the pending task scroll');
        await boundHead.click();
        await boundCard.locator('[data-live-task-reason]').waitFor();
      }
      await boundHead.click();
      if (desktop) {
        const [left, right] = await pairBounds();
        assert.ok(left.right < right.left && left.top === right.top, 'Collapsed branches return to adjacent columns');
        await assertDependencyAnchors(page);
        await boundHead.evaluate(head => head.scrollIntoView({ block: 'end' }));
        await boundHead.click();
        await boundCard.locator('[data-live-task-reason]').waitFor();
        assert.ok(await boundHead.evaluate(async head => {
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          const panel = head.closest('.live-plan')!.getBoundingClientRect();
          const title = head.getBoundingClientRect();
          const reason = head.parentElement!.querySelector('[data-live-task-reason]')!.getBoundingClientRect();
          return title.top >= panel.top - 1 && reason.top + 20 <= panel.bottom;
        }), 'Opening the second branch reveals its title and the beginning of the diagnostic');
        await boundHead.click();
      }
      assert.ok((await summary.innerText()).includes(reason), 'The summary restores the reason when the task closes');
      if (longTask) {
        const preview = summary.locator('.live-diagnostic');
        const expand = summary.locator('.live-diagnostic-toggle');
        await preview.evaluate(body => {
          const row = document.createElement('span');
          row.className = 'lean-mark-row';
          row.textContent = 'LongNamespace_Name_'.repeat(120);
          body.append(row);
        });
        await expand.waitFor({ state: 'visible' });
        assert.ok(await preview.evaluate(body => body.scrollHeight > body.clientHeight &&
          body.clientHeight <= 6 * parseFloat(getComputedStyle(body).lineHeight) + 1));
        await expand.press('Enter');
        assert.ok(await preview.evaluate(body => body.scrollHeight <= body.clientHeight + 1 &&
          body.scrollWidth <= body.clientWidth + 1));
        await expand.press('Space');
        assert.equal(await expand.getAttribute('aria-expanded'), 'false');
      }
      await assertDependencyAnchors(page);
      await locate.press('Enter');
      await boundCard.locator('.live-task-head:focus[aria-expanded="true"]').waitFor();
      assert.ok(!(await summary.innerText()).includes(reason), 'Locating the task removes the duplicate reason');
      await assertDependencyAnchors(page);
      await boundCard.locator('[data-live-task-reason]').waitFor();

      if (width === 1440 && locale === 'zh' && theme === 'light') {
        const { run } = await http(page, 'GET', `/api/runs/${runId}`);
        const guide = boundCard.locator('[data-live-guide="lemma_bound"]');
        if (run.coordination === 'cooperative' && run.workers > 1) {
          const beforeCmd = commands.length;
          await guide.click();
          await page.locator('[data-chat-guidance-mode-open][aria-pressed="true"]').waitFor();
          assert.equal(await page.locator('[data-chat-guidance-target]').inputValue(), 'lemma_bound');
          await page.locator('#formalize-original').fill('Use nlinarith on (n + 1)^2.');
          await page.locator('#formalize-start:enabled').click();
          await page.locator('[data-chat-guidance-receipt][data-guidance-status="delivered"]').waitFor();
          assert.equal(commands.length, beforeCmd + 1);
        } else {
          assert.equal(await guide.count(), 0);
        }

        // Stream live progress: `lemma_bound` passes verification and `goal_main` becomes active!
        await waitingGoal.screenshot({ path: path.join(output, 'waiting-goal.png') });
        const control = controls.get(runId)!;
        const boundTask = control.observation.inspection.tasks.find(t => t.id === 'lemma_bound')!;
        const premise = 'remaining_tail_estimate';
        boundTask.status = 'conditional';
        boundTask.proof = { status: 'conditional', conditions: [{ taskId: premise, taskDigest: mathDigest(premise) }] };
        control.emit();
        await boundCard.getByText('条件核验通过', { exact: true }).waitFor();
        assert.equal(await boundCard.getAttribute('data-pm-origin'), 'conditional');
        if ((await boundCard.locator('.live-task-head').getAttribute('aria-expanded')) === 'false')
          await boundCard.locator('.live-task-head').click();
        await boundCard.locator('.pm-detail-conditions').getByText(premise, { exact: true }).waitFor();
        await assertWorkspaceLegend(page);
        assert.doesNotMatch(await boundCard.innerText(), /尚未记录该任务的 Lean 核验/u);

        boundTask.status = 'completed';
        boundTask.proof = { status: 'checked' };
        (boundTask as any).feedback = undefined;
        (boundTask as any).verifiedArtifact = { artifactId: 'art-bound', sha256: mathDigest('bound-ok') };
        const goalTask = control.observation.inspection.tasks.find(t => t.id === 'goal_main')!;
        goalTask.attempts = 2;
        control.emit();
        await waitingGoal.locator('.pm-node-note').filter({ hasText: '已尝试 2 次' }).waitFor({ timeout: 5000 });
        assert.doesNotMatch(await waitingGoal.innerText(), /等待 tail_bound_holds/u);
        assert.notEqual(await waitingGoal.locator('.pm-status').innerText(), '等待上游');
        assert.match(await waitingGoal.locator('.pm-node-preview').innerText({ timeout: 3000 }), /main_theorem/u);
        assert.ok(await waitingGoal.locator('.pm-node-ports').isVisible());
        assert.ok(await waitingGoal.locator('.pm-node-ports').evaluate(ports =>
          ports.firstElementChild!.getBoundingClientRect().top === ports.querySelector('.pm-node-note')!.getBoundingClientRect().top
        ));
        await waitingGoal.screenshot({ path: path.join(output, 'ready-goal.png') });
        goalTask.status = 'running';
        control.observation.inspection.progress = {
          checkedProofTasks: 2,
          conditionalProofTasks: 1,
          completedResearchTasks: 1,
          openProofTasks: ['goal_main'],
        };
        control.emit();

        await page.waitForFunction(
          () =>
            document.querySelector('#chat-live-panel [data-live-task="lemma_bound"]')?.getAttribute('data-tone') ===
              'done' &&
            document.querySelector('#chat-live-panel [data-live-task="goal_main"]')?.getAttribute('data-tone') ===
              'active',
        );
        // Expand goal_main to inspect final closure card
        const activeItems = live.locator('[data-live-now-item]');
        assert.match(await live.innerText(), /正在证明/u);
        assert.doesNotMatch(await page.locator('body').innerText(), /解题尚未开始/u);
        assert.doesNotMatch(await live.innerText(), /准备证明环境/u);
        assert.equal(await activeItems.count(), 0, 'The roadmap already identifies the only running task');
        assert.match(await locate.innerText(), /main_theorem/u);
        const activeAgent = waitingGoal.locator('.pm-active-agent');
        assert.equal(await activeAgent.count(), 0, 'An unassigned goal does not inherit the upstream Agent');
        goalTask.owner = 'prover-2';
        control.emit();
        await activeAgent.waitFor({ state: 'visible' });
        assert.match(await activeAgent.innerText(), /·\s*\S/u);
        assert.equal(await boundCard.locator('.pm-active-agent').count(), 0, 'Completed tasks have no live Agent');
        await live.locator('[data-live-tab="file"]').click();
        assert.equal(await activeItems.count(), 1, 'The file tab keeps the current task shortcut');
        assert.match(await activeItems.locator('[data-live-now-task="goal_main"]').innerText(), /main_theorem/u);
        await live.locator('[data-live-tab="plan"]').click();
        assert.equal(await activeItems.count(), 0);
        assert.match(await summary.innerText(), /当前任务/u);
        assert.doesNotMatch(await summary.innerText(), /瓶颈/u);
        await locate.click();
        await wsMap.locator('[data-live-task="goal_main"] .live-task-head:focus[aria-expanded="true"]').waitFor();
        const goalCard = wsMap.locator('[data-live-task="goal_main"]');
        assert.equal(await goalCard.locator('.pm-node-code').count(), 0);
        const declaration = goalCard.locator('.pm-declaration');
        await declaration.locator('summary').click();
        assert.match(await declaration.locator('code').innerText(), /theorem main_theorem/u);
        assert.ok(await declaration.evaluate(section => section.scrollWidth <= section.clientWidth + 1));
        assert.ok(await declaration.evaluate(section =>
          Math.abs(section.clientWidth - section.parentElement!.clientWidth) <= 1
        ), 'Expanded Lean declaration uses the full footer width');
        await goalCard.screenshot({ path: path.join(output, 'goal-declaration.png') });
        await declaration.locator('summary').click();
        assert.equal((await goalCard.innerText()).match(/Combine parity_split_holds/g)?.length, 1);
        assert.equal(await goalCard.locator('button.pm-chip').count(), 2);
        assert.doesNotMatch(await goalCard.innerText(), /parity_split_holds, tail_bound_holds/u);
        assert.equal(await goalCard.locator('button.pm-handoff').count(), 0, 'Closure has no task to navigate to');
        await goalCard.getByRole('button', { name: 'tail_bound_holds', exact: true }).click();
        await boundCard.locator('.live-task-head:focus[aria-expanded="true"]').waitFor();
        for (const card of [boundCard, goalCard]) {
          assert.ok(await card.locator('.live-task-head').evaluate(head => {
            const title = head.querySelector('.pm-node-title')!.getBoundingClientRect();
            const status = head.querySelector('.pm-status')!.getBoundingClientRect();
            return title.top < status.bottom && status.top < title.bottom && head.scrollWidth <= head.clientWidth + 1;
          }), 'Completed and running tasks keep the same compact header after a transition');
        }
        await boundCard.locator('button.pm-handoff').filter({ hasText: 'main_theorem' }).press('Enter');
        await goalCard.locator('.live-task-head:focus[aria-expanded="true"]').waitFor();
        await assertDependencyAnchors(page);
        const desktop = page.viewportSize()!;
        await assertWorkspaceLegend(page);
        for (const nextWidth of [390, 320, desktop.width]) {
          await page.setViewportSize({ ...desktop, width: nextWidth });
          await wsMap.waitFor({ state: 'visible' });
          await assertDependencyAnchors(page);
          await assertWorkspaceLegend(page);
          assert.equal(await wsMap.locator('[data-live-task="goal_main"] .live-task-head').getAttribute('aria-expanded'), 'true');
        }
        await assertCleanFitAndA11y(page);
        await page.waitForFunction(() => {
          const card = document.querySelector('#chat-live-panel [data-live-task="lemma_bound"][data-open]');
          const status = card?.querySelector('.pm-status');
          if (!card || !status) return false;
          const border = getComputedStyle(card);
          return border.borderTopColor === getComputedStyle(status).color && border.borderLeftColor !== border.borderTopColor;
        }, undefined, { timeout: 3000 });
        await page.screenshot({
          path: path.join(output, `dag-workspace-progressed-zh-light-1440.png`),
          fullPage: true,
        });
      }

      await locateInRoadmap.click();
      const selectedTask = page.locator('[data-roadmap-node="task:lemma_bound"][aria-pressed="true"]');
      await selectedTask.waitFor({ state: 'visible', timeout: 5000 });
      checks.push({ phase, edgeCount, ok: true });
      console.log(`PASS ${phase}`);
    } finally {
      if (runId) controls.get(runId)?.finish();
      await ctx.close();
    }
  }

  for (const [width, entry] of [[1440, 'direct'], [320, 'direct'], [1440, 'manual'], [320, 'manual']] as const) {
    phase = `dag/live-task-count/${entry}/${width}`;
    const { ctx, page } = await openPage(width, 'zh');
    let runId: string | undefined;
    try {
      ({ runId } = await startRun(page));
      const control = controls.get(runId)!;
      const inspection = control.observation.inspection;
      const tasks = inspection.tasks;
      inspection.tasks = tasks.slice(0, 3);
      control.emit();
      const live = await openLiveWorkspace(page);
      await live.locator('[data-live-tab="plan"]').click();
      const index = live.locator('[data-task-index]');
      const summary = index.locator('summary');
      await summary.filter({ hasText: /· 3$/u }).waitFor();
      await index.locator('button').first().waitFor();
      if (entry === 'manual') {
        await summary.press('Enter');
        await summary.press('Enter');
      }
      const first = index.locator('button').first();
      await summary.press('Tab');
      assert.ok(await first.evaluate(button => button === document.activeElement));
      inspection.tasks = tasks.slice(0, 4);
      control.emit();
      await summary.filter({ hasText: /· 4$/u }).waitFor();
      await index.locator('button').nth(3).waitFor();
      assert.ok(await first.evaluate(button => button === document.activeElement));
      await summary.press('Enter');
      inspection.tasks = tasks;
      control.emit();
      await summary.filter({ hasText: /· 5$/u }).waitFor();
      assert.equal(await index.getAttribute('open'), null);
      assert.ok(await summary.evaluate(element => element === document.activeElement));
      await assertCleanFitAndA11y(page);
      checks.push({ phase, ok: true });
      console.log(`PASS ${phase}`);
    } finally {
      if (runId) controls.get(runId)?.finish();
      await ctx.close();
    }
  }

  // 3. Unplanned run (`tasks: []`) defaults LiveWorkspace to `file` tab (.live-code visible) and offers 3-stage pipeline ProofMap on `plan` tab.
  mode = 'unplanned';
  phase = 'pipeline/zh/light/1440';
  {
    const { ctx, page } = await openPage(1440, 'zh', 'light');
    let runId: string | undefined;
    try {
      const started = await startRun(page);
      runId = started.runId;
      const live = await openLiveWorkspace(page);
      await live.locator('.live-code').waitFor({ state: 'visible' });
      assert.equal(await live.locator('.live-workspace').getAttribute('data-live-tab-shown'), 'file');
      await live.locator('[data-live-tab="plan"]').click();
      const pipeMap = live.locator('[data-proof-map="workspace"][data-pm-mode="pipeline"]');
      await pipeMap.waitFor({ state: 'visible' });
      assert.equal(await pipeMap.locator('[data-pm-stage]').count(), 3);
      await assertWorkspaceLegend(page);
      await assertCleanFitAndA11y(page);
      await page.screenshot({ path: path.join(output, 'pipeline-workspace-zh-light-1440.png'), fullPage: true });
      checks.push({ phase, ok: true });
      console.log(`PASS ${phase}`);
    } finally {
      if (runId) controls.get(runId)?.finish();
      await ctx.close();
    }
  }

  mode = 'native';
  for (const width of [1440, 320]) {
    phase = `native/zh/light/${width}`;
    const { ctx, page } = await openPage(width, 'zh', 'light');
    let runId: string | undefined;
    try {
      ({ runId } = await startRun(page));
      const live = await openLiveWorkspace(page),
        map = live.locator('[data-pm-mode="native"]');
      await live.locator('[data-live-tab="plan"]').click();
      await map.getByText('尚未派工', { exact: true }).waitFor();
      assert.equal(await map.locator('.pm-node-ports').count(), 0);
      const control = controls.get(runId)!,
        team = control.observation.inspection.nativeTeam!;
      team.memberCount = 3;
      team.taskCount = 3;
      team.tasks = [
        {
          id: 'helper',
          memberId: 'prover',
          objective: 'Supply the auxiliary declaration.',
          revision: 1,
          profiles: ['prover'],
          status: 'running',
        },
        {
          id: 'consumer',
          memberId: 'engineer',
          objective: 'Apply the proposed helper.',
          revision: 1,
          profiles: ['engineer'],
          status: 'checking',
        },
        {
          id: 'second-consumer',
          memberId: 'solver',
          objective: 'Check the private suggestion. LongAuxiliaryDeclarationForNaturalNumberParityDecompositionAndTailEstimate',
          revision: 1,
          profiles: ['prover'],
          status: 'running',
        },
      ];
      control.emit();
      await map.locator('[data-team-task="helper"]').getByText('推进中，尚无发现记录').waitFor();
      await map.locator('[data-team-task="consumer"]').getByText('宿主正在检查交付').waitFor();
      assert.equal(await map.locator('[data-pm-edge]').count(), 0);
      const sourceDigest = mathDigest('saved source'),
        environmentDigest = mathDigest('environment'),
        commit = 'a'.repeat(40);
      const leadRef = 'message:' + crypto.randomUUID(),
        memberRef = 'message:' + crypto.randomUUID();
      team.findings.push({
        ref: leadRef,
        from: 'prover',
        to: 'lead',
        taskId: 'helper',
        status: 'accepted',
        text: 'Still searching the library.',
      });
      control.emit();
      const helperTask = map.locator('[data-team-task="helper"]');
      const taskIndex = map.locator('[data-task-index] button');
      assert.equal(await taskIndex.count(), 3);
      const overflow = await taskIndex.evaluateAll(rows => rows.map(row => row.scrollWidth - row.clientWidth));
      assert.ok(overflow.every(px => px <= 1), `${phase}: task row overflow in pixels: ${overflow.join(', ')}`);
      await map.locator('[data-task-index]').screenshot({ path: path.join(output, `native-tasks-${width}.png`) });
      await taskIndex.filter({ hasText: 'Supply the auxiliary declaration.' }).click();
      await helperTask.locator('button.pm-node-head[aria-expanded="true"]:focus').waitFor();
      await helperTask.getByText('消息已入队', { exact: false }).waitFor();
      await helperTask.getByText('推进中，尚无发现记录', { exact: true }).waitFor();
      await helperTask.locator('button.pm-node-head').click();
      const source = 'theorem helper : True := by trivial\n',
        receipt = 'lean-offline-delivery';
      const proof = {
        commit,
        sourceDigest,
        environmentDigest,
        sources: [{ file: 'Submission.lean', source }],
        declarations: [
          {
            file: 'Submission.lean',
            name: 'helper',
            type: 'True',
            checkedCommit: commit,
            receipts: [{ id: receipt, status: 'kernel_verified' }],
          },
        ],
      };
      const ref = 'research:' + mathDigest('research');
      team.tasks[0]!.status = 'delivered';
      team.tasks[0]!.deliveryId = mathDigest('delivery');
      team.tasks[1]!.status = 'rejected';
      team.tasks[1]!.reassignment = { ref, revision: 1 };
      team.findings.push({
        ref,
        from: 'prover',
        taskId: 'helper',
        status: 'recorded',
        text: 'The premise can be tested.',
      });
      team.deliveries.push({
        id: team.tasks[0]!.deliveryId!,
        taskId: 'helper',
        memberId: 'prover',
        proof,
        references: [],
      });
      control.emit();
      await map.locator('[data-team-task="consumer"]').getByText('交付检查未通过').waitFor();
      await map.locator('[data-team-reassignment]').waitFor();
      const card = map.locator('[data-team-delivery]');
      await card.locator('button.pm-node-head').click();
      await card.getByText('交付回执与源码').click();
      await card.getByText('查看固定源码').click();
      await card.locator('[data-team-frozen-source]').waitFor({ state: 'visible' });
      const adoptionProof = {
        ...proof,
        commit: 'b'.repeat(40),
        sources: [{ file: 'Submission.lean', source: source + '-- lead version\n' }],
      };
      team.adoptions.push({
        id: 'adoption',
        deliveryId: team.deliveries[0]!.id,
        targetId: 'lead',
        status: 'completed',
        commit: adoptionProof.commit,
        receiptId: 'offline-integration-receipt',
        proof: adoptionProof,
      });
      control.emit();
      await card.getByText('已采纳', { exact: true }).waitFor();
      assert.equal(await card.locator('[data-team-frozen-source]:visible').textContent(), source);
      assert.equal(await card.locator('[data-team-check-receipt="lean-offline-delivery"]:visible').count(), 1);
      await card.getByText('已采纳至 lead').click();
      await card.locator('[data-team-adoption-receipt]').waitFor();
      await map.getByText('原题尚未通过验收', { exact: true }).first().waitFor();

      const file = 'Trial.lean',
        probe = 'example : False := by\n  trivial\n',
        artifact = mathDigest('diagnostic'),
        otherRun = 'old-round';
      let probeNumber = 0;
      const probeAction = (
        solverRunId: string,
        checkedSource: boolean,
        workerId = 'engineer',
        candidateRef = ref,
        nativeRole?: 'lead' | 'member',
      ): WorkerMessage => ({
        type: 'action',
        action: {
          workerId,
          itemId: 'probe-' + ++probeNumber,
          phase: 'completed',
          kind: 'command',
          status: 'failed',
          command: 'math check-lean --file ' + file,
          exitCode: 1,
          lean: {
            passed: false,
            classification: 'lean',
            sourceDigest,
            environmentDigest,
            messages: [],
            firstBlocking: { severity: 'error', file, line: 2, text: 'unsolved goals', goalText: '⊢ False' },
            artifacts: [
              {
                path: '.lake/diagnostic-artifacts/' + artifact + '.json',
                digest: artifact,
                sourceDigest,
                environmentDigest,
              },
            ],
            ...(checkedSource && {
              checkedSource: { file, digest: mathDigest(probe), text: probe, artifact },
              candidate: { ref: candidateRef, solverRunId, nativeRole },
            }),
          },
        },
      });
      control.publish(probeAction(otherRun, true));
      control.publish(probeAction(team.runId, true));
      const task = map.locator('[data-team-task="helper"]');
      await task.locator('button.pm-node-head').click();
      await task.locator('[data-team-candidate-trial]').waitFor();
      assert.equal(await task.locator('[data-team-candidate-trial]').count(), 1);
      await task.getByRole('button', { name: '查看 Lean 检查' }).click();
      await live.locator('[data-marks="2"]').waitFor();
      assert.match((await live.locator('.live-code').textContent())!, /example : False/u);
      control.publish(probeAction(team.runId, false));
      await live.locator('[data-live-tab="plan"]').click();
      // The old check remains bound to its saved source after the new result arrives.
      await task.getByRole('button', { name: '查看 Lean 检查' }).click();
      await live.locator('[data-marks="2"]').waitFor();
      await live.locator('[data-live-tab="plan"]').click();
      // The root uses the process identity "solver". A child with that same name receives different private messages.
      team.findings.push({
        ref: memberRef,
        from: 'prover',
        to: 'solver',
        taskId: 'helper',
        status: 'accepted',
        text: 'Check the premise.',
      });
      control.emit();
      control.publish(probeAction(team.runId, true, 'solver', leadRef, 'member'));
      control.publish(probeAction(team.runId, true, 'solver', memberRef, 'lead'));
      control.publish(probeAction(team.runId, true, 'solver', leadRef)); // Historical ambiguous actor.
      control.publish(probeAction(team.runId, true, 'solver', memberRef, 'member'));
      control.publish(probeAction(team.runId, true, 'solver', leadRef, 'lead'));
      const trials = task.locator('[data-team-candidate-trial]');
      await trials.getByText('lead', { exact: true }).waitFor();
      await trials.getByText('solver', { exact: true }).waitFor();
      assert.equal(await trials.count(), 3, 'one public trial and one for each private recipient');
      team.deliveries[0]!.references = [
        { file: 'Submission.lean', name: 'helper', target: 'goal', relation: 'direct' },
      ];
      control.emit();
      control.publish({
        type: 'result',
        result: { status: 'evaluated_passed', proof: source, report: { theoremNames: ['goal'] } },
      });
      control.finish();
      await map.getByText('原题已通过验收', { exact: true }).first().waitFor();
      await card.locator('[data-team-final-reference="direct"]').waitFor();
      await assertCleanFitAndA11y(page);
      const screenshot = width === 1440 ? 'native-workspace-zh.png' : `native-workspace-zh-${width}.png`;
      await page.screenshot({ path: path.join(output, screenshot), fullPage: true });
      checks.push({ phase, ok: true });
      console.log(`PASS ${phase}`);
    } finally {
      if (runId) controls.get(runId)?.finish();
      await ctx.close();
    }
  }

  assert.deepEqual(errors, [], `Unexpected page errors: ${JSON.stringify(errors)}`);
  assert.deepEqual(external, [], `Unexpected external requests: ${JSON.stringify(external)}`);
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ ok: true, checks }, null, 2));
  console.log(`ALL PROOF MAP CHECKS PASSED (${checks.length} scenarios)`);
} catch (err) {
  console.error(`FAILED at phase ${phase}:`, err);
  process.exitCode = 1;
} finally {
  for (const control of controls.values()) control.finish();
  await browser?.close();
  await service.close();
  provider.stop(true);
  await fs.rm(dataRoot, { recursive: true, force: true });
}

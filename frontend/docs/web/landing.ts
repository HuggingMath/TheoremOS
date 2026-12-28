import {
  createIcons,
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Download,
  ExternalLink,
  FileCheck2,
  FileCode2,
  FileJson2,
  Files,
  FlaskConical,
  FolderOpen,
  GitFork,
  Globe,
  History,
  Info,
  KeyRound,
  Maximize2,
  Menu,
  Network,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Wallet,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide';
import { gsap } from 'gsap';
import { createSelectionIndicator } from './selectionIndicator';
import { initializeHumanDecision } from './humanDecision';
import { keepHashOnLanguageSwitch, localeOf } from './site';

const iconSet = {
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  ChevronDown,
  Download,
  ExternalLink,
  FileCheck2,
  FileCode2,
  FileJson2,
  Files,
  FlaskConical,
  FolderOpen,
  GitFork,
  Globe,
  History,
  Info,
  KeyRound,
  Maximize2,
  Menu,
  Network,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Wallet,
  X,
  ZoomIn,
  ZoomOut,
};
const icons = () => createIcons({ icons: iconSet, attrs: { 'aria-hidden': 'true' } });
const element = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const result = document.querySelector<T>(selector);
  if (!result) throw new Error(`Missing landing page element: ${selector}`);
  return result;
};
const locale = localeOf(document.documentElement.lang);
const text = {
  zh: {
    closeMenu: '关闭导航',
    openMenu: '打开导航',
  },
  en: {
    closeMenu: 'Close navigation',
    openMenu: 'Open navigation',
  },
}[locale];
icons();
document.documentElement.classList.add('js');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
if (matchMedia('(max-width: 600px)').matches) {
  document.querySelectorAll<HTMLDetailsElement>('[data-mobile-disclosure]').forEach(disclosure => {
    disclosure.open = false;
  });
}
const selectionTargets = new Set<Element>();
function animateSelection(targets: Element[], distance = 7) {
  for (const target of targets) selectionTargets.add(target);
  gsap.killTweensOf(targets);
  if (reducedMotion.matches) {
    gsap.set(targets, { clearProps: 'opacity,transform' });
    return;
  }
  gsap.set(targets, { opacity: 0.45, y: distance });
  gsap.to(targets, {
    opacity: 1,
    y: 0,
    duration: 0.28,
    stagger: 0.035,
    ease: 'power2.out',
    clearProps: 'opacity,transform',
  });
}

let introPlayed = false;
const revealed = new WeakSet<Element>();
const entranceMotion = gsap.matchMedia();
entranceMotion.add('(prefers-reduced-motion: no-preference)', context => {
  if (!introPlayed) {
    introPlayed = true;
    gsap.set('.hero-name', { yPercent: 110 });
    gsap.set('.hero-category, .hero-description', { opacity: 0, y: 12 });
    gsap.set('.hero-actions', { opacity: 0, y: 10 });
    gsap
      .timeline({ defaults: { duration: 0.65, ease: 'power3.out', clearProps: 'opacity,transform' } })
      .to('.hero-name', { yPercent: 0, duration: 0.85, stagger: 0.1 }, 0)
      .to('.hero-category, .hero-description', { opacity: 1, y: 0, stagger: 0.06 }, 0.16)
      .to('.hero-actions', { opacity: 1, y: 0 }, 0.28);
  }
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || revealed.has(entry.target)) continue;
        revealed.add(entry.target);
        observer.unobserve(entry.target);
        context.add(() => {
          const target = entry.target;
          const settle = { duration: 0.6, ease: 'power2.out', clearProps: 'opacity,transform' };
          if (target.matches('.proof-row')) {
            gsap.fromTo(target.children, { opacity: 0.4, x: 16 }, { ...settle, opacity: 1, x: 0, stagger: 0.06 });
          } else if (target.matches('.component-explorer')) {
            gsap.fromTo(
              target.querySelectorAll('.component-tab'),
              { opacity: 0.35, x: -20 },
              { ...settle, opacity: 1, x: 0, stagger: 0.07 },
            );
          } else if (target.matches('.faq-list')) {
            gsap.fromTo(target.children, { opacity: 0.4, x: 20 }, { ...settle, opacity: 1, x: 0, stagger: 0.08 });
          } else if (target.matches('.section-heading, .record-notes, .start-copy, .audience-grid')) {
            gsap.fromTo(target.children, { opacity: 0.4, y: 18 }, { ...settle, opacity: 1, y: 0, stagger: 0.08 });
          } else {
            gsap.fromTo(target, { opacity: 0.4, y: 20 }, { ...settle, opacity: 1, y: 0 });
          }
        });
      }
    },
    { rootMargin: '0px 0px -35px 0px', threshold: 0.08 },
  );
  document
    .querySelectorAll(
      '.section-heading, .workflow-steps li, .proof-row, .featured-proof, .component-explorer, .component-panel, .module-media, .archive-footer, .start-copy, .faq-list',
    )
    .forEach(target => observer.observe(target));
  return () => observer.disconnect();
});

const components = {
  zh: {
    m1: {
      contract: '03 · Codex 证明编写',
      title: '构造与修复 Lean 候选',
      description: '单智能体或 Codex 团队在隔离 Git 工作树中编写和修复 Lean 证明，保持单文件单写者与检查点记录。',
      input: '固定题面 · 上下文与引理库 · Codex 会话',
      output: '候选提交 · 工作树中的证明',
    },
    m2: {
      contract: '04 · Lean 诊断反馈',
      title: '检查候选与反例诊断',
      description: '运行本地 Lean 检查与草稿反例诊断并把报错交回探索循环。写者停止后，集成结果须接受宿主独立验收。',
      input: '固定题目 · 候选源码 · 固定 Lean 环境',
      output: '绑定源码摘要的诊断与反例反馈',
    },
    m3: {
      contract: '01 · 路线与预算',
      title: '规划路线与下一步任务',
      description: '结合研究路线、人工审批与共享预算，决定继续推进、重试修复或停止探索。',
      input: '研究状态 · 路线约束 · 共享预算',
      output: '下一步任务 · 审批后路线',
    },
    m4: {
      contract: '02 · 上下文与引理库',
      title: '整理题面、证据与引理库',
      description: '从固定声明、已验证引理库、定理知识库与前序失败记录中整理带来源的上下文。',
      input: '固定题目 · 当前任务 · 已验证证据',
      output: '带来源身份的上下文与引理索引',
    },
    m5: {
      contract: '团队 · Codex 协作与 Skill',
      title: '分工、工作树与审阅',
      description: '通过研究 Skill 与 Codex Lead 组织角色分工、共享工作树隔离与独立审阅，支持单人或多人团队模式。',
      input: '研究 Skill · 团队角色 · 路线审批',
      output: '工作树隔离 · 分工与审阅协同',
    },
  },
  en: {
    m1: {
      contract: '03 · Proof Authoring',
      title: 'Build and repair Lean candidates',
      description:
        'A solo Codex researcher or agent team writes and repairs Lean proof candidates in an isolated Git worktree with one writer per file.',
      input: 'Pinned statement · context & libraries · Codex session',
      output: 'Candidate commit · proof in the worktree',
    },
    m2: {
      contract: '04 · Lean Diagnostics',
      title: 'Inspect Lean checks and counterexamples',
      description:
        'Runs local Lean checks and draft counterexample diagnostics and returns exact errors to the loop. After writer shutdown, the integrated proof still requires independent host verification.',
      input: 'Fixed statement · candidate source · pinned Lean environment',
      output: 'Diagnostics and checks bound to a source digest',
    },
    m3: {
      contract: '01 · Plan & Budget',
      title: 'Choose the next task and route',
      description:
        'Coordinate route approval, open goals and shared budgets to decide whether to continue, retry or stop.',
      input: 'Research state · route constraints · shared budget',
      output: 'Next task · approved route',
    },
    m4: {
      contract: '02 · Context & Libraries',
      title: 'Assemble context and verified libraries',
      description:
        'Assembles pinned declarations, verified library packs, theorem knowledge and prior diagnostics with traceable source identities.',
      input: 'Pinned statement · current task · verified evidence',
      output: 'Context bundle and library index with source identities',
    },
    m5: {
      contract: 'Team · Codex Team & Skill',
      title: 'Assign roles, worktrees and review',
      description:
        'Uses the pinned research Skill and Codex Lead to coordinate specialty roles, isolated worktrees and independent review in solo or team runs.',
      input: 'Research Skill · team roles · route constraints',
      output: 'Worktree isolation · role and review coordination',
    },
  },
}[locale];
type Component = keyof typeof components;
const componentTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-component]'));
const componentIndicator = createSelectionIndicator(element('.component-tabs'), reducedMotion);
const graphNodes = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-graph-component]'));
const graphEdges = Array.from(document.querySelectorAll<SVGPathElement>('[data-graph-from]'));
const graphRoutes = {
  zh: {
    m1: '03 → 04 · 候选证明在工作树中交给本地 Lean 诊断与反例检查。',
    m2: '04 → 01 · 诊断反馈进入下一轮决策；写者退出后由宿主执行独立 Lean 验收。',
    m3: '01 → 02 · 根据当前路线与未解目标，整理下一步所需的上下文与引理库。',
    m4: '02 → 03 · 将固定题面、已验证引理与诊断记录交给证明编写会话。',
    m5: '团队 · 通过研究 Skill 与 Codex Lead 协调角色分工、工作树隔离与审阅。',
  },
  en: {
    m1: '03 → 04 · Candidate edits in the worktree go to local Lean diagnostics.',
    m2: '04 → 01 · Diagnostics guide the next step; after writer shutdown, the host runs independent Lean verification.',
    m3: '01 → 02 · Current route and open goals guide context and library selection.',
    m4: '02 → 03 · Pinned statements, verified libraries and diagnostics feed proof authoring.',
    m5: 'Team · Codex Lead and the research Skill coordinate roles, isolated worktrees and independent review.',
  },
}[locale];
function selectComponent(id: Component, focus = false) {
  const content = components[id];
  if (!content) return;
  const changed = element('#component-panel').getAttribute('aria-labelledby') !== `tab-${id}`;
  for (const tab of componentTabs) {
    const selected = tab.dataset.component === id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  }
  element('#component-panel').setAttribute('aria-labelledby', `tab-${id}`);
  for (const [key, value] of Object.entries({
    kicker: content.contract,
    title: content.title,
    description: content.description,
    input: content.input,
    output: content.output,
  })) {
    element(`#module-${key}`).textContent = value;
  }
  for (const node of graphNodes) node.setAttribute('aria-pressed', String(node.dataset.graphComponent === id));
  for (const edge of graphEdges) {
    const active = edge.dataset.graphFrom === id || edge.dataset.graphTo === id;
    edge.dataset.active = String(active);
    edge.setAttribute('marker-end', `url(#module-graph-arrow${active ? '-active' : ''})`);
  }
  element('#module-graph-route').textContent = graphRoutes[id];
  componentIndicator.update();
  if (changed) animateSelection([element('.module-details')]);
}
componentTabs.forEach(tab => tab.addEventListener('click', () => selectComponent(tab.dataset.component as Component)));

function handleTabKeys(event: KeyboardEvent, tabs: HTMLButtonElement[], select: (tab: HTMLButtonElement) => void) {
  const index = tabs.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  let next: number;
  if (['ArrowRight', 'ArrowDown'].includes(event.key)) next = (index + 1) % tabs.length;
  else if (['ArrowLeft', 'ArrowUp'].includes(event.key)) next = (index - 1 + tabs.length) % tabs.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = tabs.length - 1;
  else return;
  event.preventDefault();
  select(tabs[next]);
}

for (const node of graphNodes) {
  node.disabled = false;
  node.addEventListener('click', () => selectComponent(node.dataset.graphComponent as Component));
}
element('.module-graph').addEventListener('keydown', event =>
  handleTabKeys(event, graphNodes, node => {
    selectComponent(node.dataset.graphComponent as Component);
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }),
);
const graphCanvas = element('.module-graph-canvas');
const graphSvg = graphCanvas.querySelector<SVGSVGElement>('.module-graph-edges')!;
function drawGraphEdges() {
  const canvas = graphCanvas.getBoundingClientRect();
  if (!canvas.width || !canvas.height) return;
  const bounds = (id: string) => {
    const node = id === 's3' ? element('[data-graph-terminal="s3"]') : element(`[data-graph-component="${id}"]`);
    const rect = node.getBoundingClientRect();
    return {
      left: rect.left - canvas.left,
      right: rect.right - canvas.left,
      top: rect.top - canvas.top,
      bottom: rect.bottom - canvas.top,
      x: rect.left + rect.width / 2 - canvas.left,
      y: rect.top + rect.height / 2 - canvas.top,
    };
  };
  graphSvg.setAttribute('viewBox', `0 0 ${canvas.width} ${canvas.height}`);
  for (const edge of graphEdges) {
    const fromId = edge.dataset.graphFrom!;
    const toId = edge.dataset.graphTo!;
    const from = bounds(fromId),
      to = bounds(toId);
    let path: string;
    if (fromId === 'm5') path = `M ${to.x} ${from.bottom + 7} V ${to.top - 9}`;
    else if (toId === 's3') path = `M ${from.x} ${from.bottom + 7} V ${to.top - 9}`;
    else if ((fromId === 'm3' && toId === 'm4') || (fromId === 'm1' && toId === 'm2')) {
      const forward = to.x > from.x;
      path = `M ${forward ? from.right + 7 : from.left - 7} ${from.y} H ${forward ? to.left - 9 : to.right + 9}`;
    } else {
      const forward = to.y > from.y;
      path = `M ${from.x} ${forward ? from.bottom + 7 : from.top - 7} V ${forward ? to.top - 9 : to.bottom + 9}`;
    }
    edge.setAttribute('d', path);
  }
  graphSvg.dataset.ready = 'true';
}
new ResizeObserver(drawGraphEdges).observe(graphCanvas);
document.fonts.ready.then(drawGraphEdges);
selectComponent('m3');

drawGraphEdges();

initializeHumanDecision(locale);
reducedMotion.addEventListener('change', () => {
  if (selectionTargets.size) {
    gsap.killTweensOf([...selectionTargets]);
    gsap.set([...selectionTargets], { clearProps: 'opacity,transform' });
  }
});

element('.component-tabs').addEventListener('keydown', event =>
  handleTabKeys(event, componentTabs, tab => selectComponent(tab.dataset.component as Component, true)),
);
const componentGrid = matchMedia('(max-width: 900px)');
const orientComponents = () => {
  element('.component-tabs').setAttribute('aria-orientation', componentGrid.matches ? 'horizontal' : 'vertical');
};
orientComponents();
componentGrid.addEventListener('change', orientComponents);

const menuButton = element<HTMLButtonElement>('.menu-toggle');
const mobileNav = element('#mobile-nav');
function setMenu(open: boolean, restoreFocus = false) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? text.closeMenu : text.openMenu);
  mobileNav.hidden = !open;
  if (restoreFocus) menuButton.focus();
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
mobileNav.addEventListener('click', event => {
  if ((event.target as HTMLElement).closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileNav.hidden) setMenu(false, true);
});
document.addEventListener('click', event => {
  if (!(event.target as HTMLElement).closest('.site-header') && !mobileNav.hidden) setMenu(false);
});
const desktop = matchMedia('(min-width: 901px)');
desktop.addEventListener('change', () => {
  if (desktop.matches) setMenu(false);
});
const indicators = [componentIndicator];
document.addEventListener('visibilitychange', () => {
  if (document.hidden) indicators.forEach(indicator => indicator.update(false));
});
window.addEventListener('pagehide', event =>
  indicators.forEach(indicator => {
    if (event.persisted) indicator.update(false);
    else indicator.destroy();
  }),
);
window.addEventListener('pageshow', () => indicators.forEach(indicator => indicator.update(false)));
// Workbench stage: a fixed 1120×660 canvas of real HTML, scaled to its container. The markup is the finished
// run — collaboration feed, roadmap and explanation — so it reads fully without scripts; this function steps
// back to the confirmed statement and replays the run while the stage is visible.
function initializeProofStage() {
  const stage = document.querySelector<HTMLElement>('[data-proof-stage]');
  if (!stage) return;
  const canvas = stage.querySelector<HTMLElement>('.proof-stage-canvas');
  if (!canvas) return;
  const setScale = (width: number) => stage.style.setProperty('--stage-scale', String(width / 1120));
  setScale(stage.getBoundingClientRect().width);
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(entries => entries.forEach(entry => setScale(entry.contentRect.width))).observe(stage);
  } else {
    window.addEventListener('resize', () => setScale(stage.getBoundingClientRect().width));
  }
  // Every pane element is tagged with the step it appears at; the roadmap additionally advances node state.
  const revealed = Array.from(canvas.querySelectorAll<HTMLElement>('[data-step]'));
  // A node may appear before it starts work: T2 becomes visible with the plan but waits for T1.
  const nodes = Array.from(canvas.querySelectorAll<HTMLElement>('.proof-node')).map(node => ({
    node,
    start: Number(node.dataset.start ?? node.dataset.step ?? 0),
    step: Number(node.dataset.step ?? 0),
    fail: Number(node.dataset.fail ?? -1),
    done: Number(node.dataset.done ?? node.dataset.step ?? 0),
  }));
  const tabCount = canvas.querySelector<HTMLElement>('[data-tab-count]');
  const paint = (step: number) => {
    stage.dataset.step = String(step);
    revealed.forEach(item => {
      item.hidden = Number(item.dataset.step) > step;
    });
    let finished = 0;
    nodes.forEach(({ node, start, fail, done }) => {
      // A failed node stays failed until it finishes, so the red state persists while the repair runs.
      const state = step >= done ? 'done' : step >= fail && fail > 0 ? 'failed' : step >= start ? 'running' : 'waiting';
      node.dataset.state = state;
      if (state === 'done') finished += 1;
    });
    // The roadmap tab counter shows how many roadmap nodes have finished, matching the workbench.
    if (tabCount) tabCount.textContent = `${finished}/${nodes.length}`;
  };
  // [delay before the step, step]: statement confirmed, split into two tasks, omega fails on the parity
  // lemma, the case split passes, your descent guidance, both lemmas pass and the statement closes.
  const steps: Array<[number, number]> = [
    [900, 1],
    [1100, 2],
    [1200, 3],
    [1400, 4],
    [1200, 5],
    [1300, 6],
  ];
  const finalStep = steps[steps.length - 1]![1]!;
  let timer = 0;
  let next = 0;
  let visible = false;
  let finished = false;
  const run = () => {
    timer = 0;
    paint(steps[next++]![1]);
    if (next < steps.length) timer = window.setTimeout(run, steps[next]![0]);
    else finished = true;
  };
  const sync = () => {
    clearTimeout(timer);
    timer = 0;
    if (reducedMotion.matches) {
      stage.classList.remove('is-prepared');
      paint(finalStep);
      next = steps.length;
      finished = true;
      return;
    }
    if (finished) return;
    if (next === 0) {
      stage.classList.add('is-prepared');
      paint(0);
    }
    if (visible && !document.hidden && next < steps.length) timer = window.setTimeout(run, steps[next]![0]);
  };
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) {
      finished = false;
      next = 0;
    }
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      entries => {
        const now = entries[0]!.isIntersecting && entries[0]!.intersectionRatio >= 0.25;
        if (now !== visible) {
          visible = now;
          sync();
        }
      },
      { threshold: 0.25 },
    ).observe(stage);
  } else {
    visible = true;
  }
  sync();
}
initializeProofStage();

keepHashOnLanguageSwitch();
document.documentElement.dataset.landingReady = 'true';

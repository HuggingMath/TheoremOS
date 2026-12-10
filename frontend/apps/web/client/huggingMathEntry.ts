import {
  huggingMathDiscussionUrl,
  huggingMathOrigin,
  huggingMathStatementUrl,
  type HuggingMathLeanSource,
  type HuggingMathProblemRef,
  type HuggingMathProblemSource,
} from '../huggingMathProblem';
import { tx } from './researchShared';

type Statement = {
  schema: 'huggingmath-problem-statement/1';
  problem_id: string;
  version: number;
  title: string;
  statement: string;
  sources: string;
  content_sha256: string;
  lean_version?: number;
  lean_statement?: string;
  lean_sha256?: string;
};

export function exactLeanUrl(problem: HuggingMathProblemRef & { leanVersion: number }): string {
  return `${huggingMathOrigin}/problems/${problem.id}/formalizations/${problem.leanVersion}`;
}

export async function matchesLeanSource(source: string, sha256: string): Promise<boolean> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('') === sha256;
}

export function showHuggingMathEntry(
  problem: HuggingMathProblemRef,
  actions: {
    close(): void;
    openDraft(statement: string, source: HuggingMathProblemSource): void;
    openLeanDraft(source: string, pin: HuggingMathLeanSource): void;
  },
) {
  const dialog = document.querySelector<HTMLDialogElement>('#huggingmath-entry')!;
  const title = dialog.querySelector<HTMLElement>('[data-title]')!;
  const contents = dialog.querySelector<HTMLElement>('[data-contents]')!;
  const version = dialog.querySelector<HTMLAnchorElement>('[data-version]')!;
  const leanVersion = dialog.querySelector<HTMLAnchorElement>('[data-lean-version]')!;
  const lean = dialog.querySelector<HTMLElement>('[data-lean]')!;
  const discussion = dialog.querySelector<HTMLAnchorElement>('[data-discussion]')!;
  const text = dialog.querySelector<HTMLElement>('[data-statement]')!;
  const sources = dialog.querySelector<HTMLElement>('[data-sources]')!;
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  const retry = dialog.querySelector<HTMLButtonElement>('[data-retry]')!;
  const open = dialog.querySelector<HTMLButtonElement>('[data-open]')!;
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-cancel]')!;
  const path = `/problems/${problem.id}`;
  const controller = new AbortController();
  let current: Statement | undefined;
  const pinnedLean = problem.leanVersion;

  version.href = `${huggingMathOrigin}${path}/files?preview=statement-v${problem.version}#preview`;
  version.textContent = tx(`HuggingMath · 题面 v${problem.version}`, `HuggingMath · Statement v${problem.version}`);
  leanVersion.parentElement!.hidden = pinnedLean === undefined;
  lean.hidden = pinnedLean === undefined;
  if (pinnedLean !== undefined) {
    leanVersion.href = exactLeanUrl({ ...problem, leanVersion: pinnedLean });
    leanVersion.textContent = tx(
      `HuggingMath · Lean 陈述 v${pinnedLean}`,
      `HuggingMath · Lean statement v${pinnedLean}`,
    );
  }
  discussion.href = huggingMathDiscussionUrl(problem);
  discussion.textContent = tx('查看 HuggingMath 讨论', 'View discussion on HuggingMath');
  cancel.textContent = tx('取消', 'Cancel');
  retry.textContent = tx('重试', 'Try again');
  open.textContent =
    pinnedLean === undefined ? tx('打开研究草稿', 'Open research draft') : tx('打开 Lean 草稿', 'Open Lean draft');
  dialog.addEventListener(
    'close',
    () => {
      controller.abort();
      actions.close();
    },
    { once: true },
  );
  open.onclick = () => {
    if (!current) return;
    dialog.close();
    const source = {
      id: problem.id,
      version: problem.version,
      contentSha256: current.content_sha256,
    };
    if (pinnedLean !== undefined && current.lean_statement && current.lean_sha256)
      actions.openLeanDraft(current.lean_statement, {
        ...source,
        leanVersion: pinnedLean,
        leanSha256: current.lean_sha256,
      });
    else actions.openDraft(current.statement, source);
  };

  async function load() {
    current = undefined;
    contents.hidden = true;
    retry.hidden = true;
    open.disabled = true;
    status.textContent =
      pinnedLean === undefined
        ? tx('正在读取社区题面…', 'Loading the community statement…')
        : tx('正在读取 Lean 陈述…', 'Loading the Lean statement…');
    try {
      const response = await fetch(huggingMathStatementUrl(problem), {
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]),
      });
      if (controller.signal.aborted) return;
      if (response.status === 404) {
        status.textContent =
          pinnedLean === undefined
            ? tx('这个题面版本已不可用。', 'This statement version is unavailable.')
            : tx('这个 Lean 陈述版本已不可用。', 'This Lean statement version is unavailable.');
        return;
      }
      if (!response.ok) throw new Error('Statement request failed');
      const item: Partial<Statement> | null = await response.json();
      if (
        !item ||
        item.schema !== 'huggingmath-problem-statement/1' ||
        item.problem_id !== problem.id ||
        item.version !== problem.version ||
        typeof item.title !== 'string' ||
        typeof item.statement !== 'string' ||
        typeof item.sources !== 'string' ||
        typeof item.content_sha256 !== 'string' ||
        !/^[a-f0-9]{64}$/u.test(item.content_sha256)
      )
        throw new Error('Invalid statement response');
      if (
        pinnedLean !== undefined &&
        (item.lean_version !== pinnedLean ||
          typeof item.lean_statement !== 'string' ||
          !item.lean_statement.trim() ||
          typeof item.lean_sha256 !== 'string' ||
          !(await matchesLeanSource(item.lean_statement, item.lean_sha256)))
      )
        throw new Error('Invalid Lean statement response');
      if (controller.signal.aborted) return;
      current = item as Statement;
      title.textContent = item.title;
      text.textContent = item.statement;
      lean.textContent = item.lean_statement ?? '';
      sources.textContent = item.sources;
      sources.hidden = !item.sources;
      contents.hidden = false;
      open.disabled = false;
      status.textContent = '';
    } catch {
      if (controller.signal.aborted) return;
      status.textContent =
        pinnedLean === undefined
          ? tx('未能读取社区题面。', 'Could not load the community statement.')
          : tx('未能读取 Lean 陈述。', 'Could not load the Lean statement.');
      retry.hidden = false;
    }
  }
  retry.onclick = () => void load();
  dialog.showModal();
  void load();
}

import { huggingMathOrigin, type HuggingMathProblemRef } from '../huggingMathProblem';
import { tx } from './researchShared';

type Statement = {
  schema: 'huggingmath-problem-statement/1';
  problem_id: string;
  version: number;
  title: string;
  statement: string;
  sources: string;
  content_sha256: string;
};

export function showHuggingMathEntry(
  problem: HuggingMathProblemRef,
  actions: { close(): void; openDraft(statement: string): void },
) {
  const dialog = document.querySelector<HTMLDialogElement>('#huggingmath-entry')!;
  const title = dialog.querySelector<HTMLElement>('[data-title]')!;
  const contents = dialog.querySelector<HTMLElement>('[data-contents]')!;
  const version = dialog.querySelector<HTMLAnchorElement>('[data-version]')!;
  const text = dialog.querySelector<HTMLElement>('[data-statement]')!;
  const sources = dialog.querySelector<HTMLElement>('[data-sources]')!;
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  const retry = dialog.querySelector<HTMLButtonElement>('[data-retry]')!;
  const open = dialog.querySelector<HTMLButtonElement>('[data-open]')!;
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-cancel]')!;
  const path = `/problems/${problem.id}`;
  const controller = new AbortController();
  let original: string | undefined;

  version.href = `${huggingMathOrigin}${path}/files?preview=statement-v${problem.version}#preview`;
  version.textContent = tx(`HuggingMath · 题面 v${problem.version}`, `HuggingMath · Statement v${problem.version}`);
  cancel.textContent = tx('取消', 'Cancel');
  retry.textContent = tx('重试', 'Try again');
  open.textContent = tx('打开研究草稿', 'Open research draft');
  dialog.addEventListener(
    'close',
    () => {
      controller.abort();
      actions.close();
    },
    { once: true },
  );
  open.onclick = () => {
    if (original === undefined) return;
    dialog.close();
    actions.openDraft(original);
  };

  async function load() {
    original = undefined;
    contents.hidden = true;
    retry.hidden = true;
    open.disabled = true;
    status.textContent = tx('正在读取社区题面…', 'Loading the community statement…');
    try {
      const response = await fetch(`${huggingMathOrigin}/api/v1${path}/versions/${problem.version}`, {
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]),
      });
      if (controller.signal.aborted) return;
      if (response.status === 404) {
        status.textContent = tx('这个题面版本已不可用。', 'This statement version is unavailable.');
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
      if (controller.signal.aborted) return;
      original = item.statement;
      title.textContent = item.title;
      text.textContent = item.statement;
      sources.textContent = item.sources;
      sources.hidden = !item.sources;
      contents.hidden = false;
      open.disabled = false;
      status.textContent = '';
    } catch {
      if (controller.signal.aborted) return;
      status.textContent = tx('未能读取社区题面。', 'Could not load the community statement.');
      retry.hidden = false;
    }
  }
  retry.onclick = () => void load();
  dialog.showModal();
  void load();
}

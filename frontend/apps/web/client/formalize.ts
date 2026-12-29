import { h, render } from 'preact';
import { webLimits, type WebSession, type WebFormalizationReport } from '../shared';
import { Rich } from './richText';
import { downloadBlob } from './downloadLean';
import type { WebFormalization, WebFormalizationCapabilities, WebFormalizationRequest } from '../formalizationTypes';
import type { WebConversation } from '../conversationTypes';
import { webFormalizationDefaults } from '../formalizationTypes';
import { locale, localeTag, localizeDocument, localizeMessage, mountLocaleSwitch, sentences, t } from '../i18n';
import { researchExamples } from '../problemExamples';
import { webTaskEnvironment } from '../environment';
import { renderFormalization } from './formalizationView';
import { formalizationReasonText, formalizationNextStep } from '../formalizationReasons';
import { correspondenceSpans, fragmentLadder } from './correspondence';
import { buildLeanRows, highlightSpans } from './leanPane';
import { backgroundReviewPending, DraftReview } from './backgroundReview';
import {
  DraftRevision,
  revisionText,
  revisionNames,
  restoreRevision,
  type HeaderEdit,
  type RevisionDraft,
} from './draftRevision';
import { SubmissionIdentity } from './submissionIdentity';
import { automaticExplanationSettings } from './automaticExplanation';
import { webDraftOwner } from './ownedDrafts';

let submission: SubmissionIdentity | undefined,
  recoveringSubmission = false;

const embedded = document.body.dataset.formalizeEmbedded === 'true';
const shell = document.querySelector<HTMLElement>(embedded ? '#natural-research' : '.formalize-shell')!;
const $ = <T extends HTMLElement>(selector: string) => shell.querySelector<T>(selector)!;
if (embedded) {
  shell.classList.add('formalize-embedded');
  $('#formalize-start').textContent = t('发送');
  $('#history-heading').textContent = t('解题记录');
  $('#current-heading').textContent = t('当前解题');
  $<HTMLDetailsElement>('#formalize-settings').open = false;
  $<HTMLDetailsElement>('#formalize-history-details').open = false;
  $<HTMLTextAreaElement>('#formalize-original').placeholder = t('输入你想解决的数学问题…');
  $<HTMLTextAreaElement>('#formalize-original').rows = 3;
  $('#formalize-use').textContent = t('继续证明研究');
  localizeDocument(shell);
} else mountLocaleSwitch(document.querySelector<HTMLButtonElement>('#locale-switch')!);
const original = $<HTMLTextAreaElement>('#formalize-original'),
  key = $<HTMLInputElement>('#formalize-key');
const environment = $<HTMLSelectElement>('#formalize-environment'),
  effort = $<HTMLSelectElement>('#formalize-effort');
const draftMode = $<HTMLInputElement>('#formalize-draft-mode');
const draft = $<HTMLTextAreaElement>('#formalize-draft');
let revision: RevisionDraft | undefined;
const requestedReview = !embedded && new URLSearchParams(location.search).get('mode') === 'review';
const reviewingDraft = () => !embedded && draftMode.checked;
function setMode(review: boolean) {
  if (embedded) return;
  draftMode.checked = review;
  $<HTMLInputElement>('#formalize-generate-mode').checked = !review;
  draft.required = review;
  $('#formalize-draft-field').hidden = !review;
  $('.formalize-examples').hidden = review;
  $('#formalize-start').textContent = revision ? t('编译并复核修订稿') : review ? t('开始复核') : t('生成 Lean 陈述');
  $('#formalize-revision-tools').hidden = !revision;
  $('#formalize-draft-label').textContent = revision ? t('整份修订稿') : t('已有 Lean 草稿');
  $('#formalize-revision-back').textContent = revision?.proof ? t('返回修复方式') : t('返回逐条修订');
  $('#formalize-draft-note').textContent = revision?.proof
    ? t('只替换 {0} 的证明。提交后会重新检查整份草稿，另存为新记录。', revision.proof.name)
    : revision
      ? t('修订了 {0}。可返回逐条修订继续编辑。', revisionNames(revision).join(', '))
      : t('粘贴含导入、定义和具名定理的 Lean 源码。证明可用 by sorry 占位。');
  $('#formalize-intent').textContent = review
    ? t('Lean 检查原稿中的证明。独立复核对照原题与陈述，陈述副本已移除证明和注释。')
    : t('输入完整原题，直接生成并编译 Lean 陈述，用于证明研究。');
}
setMode(requestedReview);
let researchEffort: WebFormalizationRequest['effort'] = 'high';
let autoExplain: WebFormalizationRequest['autoExplain'] = true;
let explanationLanguage: WebFormalizationRequest['explanationLanguage'] = locale;
environment.value = webTaskEnvironment;
if (embedded) effort.value = 'high';
const exampleSelect = $<HTMLSelectElement>('#formalize-example');
for (const example of researchExamples)
  exampleSelect.add(new Option(locale === 'en' ? example.nameEn : example.name, example.id));
let selectedExample = '';
let draftStorageKey = '',
  draftEdited = false;
function saveDraft() {
  draftEdited = true;
  if (!draftStorageKey) return;
  // Keep edited inputs on reload. Explicit record links still load the submitted pair.
  if (!embedded && state.item && (reviewingDraft() || state.item.fixedDraft !== undefined) && !matchesInput(state.item))
    history.replaceState(null, '', reviewingDraft() ? 'formalize.html?mode=review' : 'formalize.html');
  try {
    sessionStorage.setItem(
      draftStorageKey,
      JSON.stringify({
        original: original.value,
        revision,
        ...(!embedded && (reviewingDraft() || draft.value) ? { draft: draft.value, review: reviewingDraft() } : {}),
        environment: environment.value,
        autoExplain,
        explanationLanguage,
        effort: effort.value,
        ...(researchEffort !== effort.value ? { researchEffort } : {}),
        selected: state.selected,
        example: selectedExample,
      }),
    );
  } catch {
    /* The editable draft remains usable when browser storage is unavailable. */
  }
}
function restoreDraft(session: WebSession) {
  const owner = webDraftOwner(session);
  submission = new SubmissionIdentity(sessionStorage, `theorem-os.formalization-submission.${owner}.${embedded}`);
  draftStorageKey = `theorem-os.natural-research-draft.v2:${owner}.${embedded}`;
  if (draftEdited) {
    saveDraft();
    return;
  }
  // A record or example link is an explicit destination, even while another submission is uncertain.
  if (!embedded && (state.selected || selectedExample)) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem(draftStorageKey) ?? 'null') as Record<string, unknown> | null;
    if (!saved || typeof saved.original !== 'string') return;
    if (requestedReview && !saved.review) return;
    draftEdited = true;
    original.value = saved.original;
    if (!embedded) {
      draft.value = typeof saved.draft === 'string' ? saved.draft : '';
      if (saved.review === true) revision = restoreRevision(saved.revision, saved.selected);
      setMode(saved.review === true);
    }
    const explanation = automaticExplanationSettings(
      {
        autoExplain: typeof saved.autoExplain === 'boolean' ? saved.autoExplain : undefined,
        explanationLanguage:
          saved.explanationLanguage === 'en' || saved.explanationLanguage === 'zh'
            ? saved.explanationLanguage
            : undefined,
      },
      locale,
      submission.unresolved,
    );
    autoExplain = explanation.autoExplain;
    explanationLanguage = explanation.explanationLanguage;
    environment.value =
      saved.environment === 'standard' &&
      (submission.unresolved || (typeof saved.selected === 'string' && !!saved.selected))
        ? 'standard'
        : webTaskEnvironment;
    effort.value = ['low', 'high', 'max'].includes(String(saved.effort)) ? String(saved.effort) : 'high';
    researchEffort = ['low', 'high', 'max'].includes(String(saved.researchEffort))
      ? (saved.researchEffort as WebFormalizationRequest['effort'])
      : ['low', 'high', 'max'].includes(String(saved.effort))
        ? (saved.effort as WebFormalizationRequest['effort'])
        : 'high';
    state.selected = typeof saved.selected === 'string' ? saved.selected : '';
    recoveringSubmission = submission.unresolved;
    const example = researchExamples.find(item => item.id === saved.example);
    if (example) {
      exampleSelect.value = selectedExample = example.id;
      $('#formalize-example-note').textContent = locale === 'en' ? example.summaryEn : example.summary;
    }
  } catch {
    /* A missing or invalid session draft starts with an empty problem. */
  }
}
function rememberSelection() {
  saveDraft();
  if (embedded) return;
  history.replaceState(
    null,
    '',
    state.selected ? `formalize.html?id=${encodeURIComponent(state.selected)}` : 'formalize.html',
  );
}
function loadExample(id: string) {
  const example = researchExamples.find(item => item.id === id);
  if (!example) {
    selectedExample = '';
    return;
  }
  original.value = locale === 'en' ? example.originalEn : example.original;
  autoExplain = true;
  explanationLanguage = locale;
  environment.value = webTaskEnvironment;
  exampleSelect.value = selectedExample = id;
  $('#formalize-example-note').textContent = locale === 'en' ? example.summaryEn : example.summary;
}
// Loading an example only fills the editable original; generation still needs an explicit submit.
if (!embedded) loadExample(new URLSearchParams(location.search).get('example') ?? '');
const state = {
  csrf: '',
  capabilities: undefined as WebFormalizationCapabilities | undefined,
  items: [] as WebFormalization[],
  selected: embedded ? '' : (new URLSearchParams(location.search).get('id') ?? ''),
  item: undefined as WebFormalization | undefined,
  busy: false,
  pane: 'prose' as 'prose' | 'lean',
  active: new Set<number>(),
};
let timer: ReturnType<typeof setTimeout> | undefined,
  rows: HTMLElement[] = [],
  report: WebFormalizationReport | undefined;
// Only the request started in this page can navigate automatically. Reloading a record only exposes its result link.
let autoOpen = '';
let conversationGeneration = 0;
const ladder = fragmentLadder();
const solving = (item: WebFormalization) => item.workflow === 'solve' && !item.humanReview;
const active = (item: WebFormalization) =>
  item.status === 'queued' ||
  item.status === 'running' ||
  (solving(item) && item.status === 'confirmed' && !item.runId && !item.researchError);
const needsPoll = (item: WebFormalization) =>
  active(item) || backgroundReviewPending(item.backgroundReview ?? item.report?.backgroundReview);
const statusNames: Record<WebFormalization['status'], string> = {
  queued: t('等待执行'),
  running: t('生成中'),
  review: t('待你确认'),
  audited: t('复核完成'),
  confirmed: t('已确认陈述'),
  exhausted: t('未在预算内完成'),
  cancelled: t('已取消'),
  error: t('生成失败'),
};
const phaseNames: Record<string, string> = {
  queued: t('等待执行'),
  preparing: t('准备环境'),
  planning: t('规划陈述'),
  generating: t('编写 Lean'),
  compiling: t('检查 Lean 编译'),
  translating: t('独立回译'),
  reviewing: t('审核原题一致性'),
  finishing: t('整理形式化结果'),
};
function statusName(item: WebFormalization) {
  if (item.fixedDraft !== undefined) {
    if (item.status === 'running') return t('复核中');
    if (item.status === 'error') return t('复核未完成');
    return t('草稿复核 · {0}', statusNames[item.status]);
  }
  if (item.compiled && ['queued', 'running'].includes(item.status))
    return item.runId ? t('证明与后台审核同时进行') : t('Lean 陈述已编译，原题含义审核中');
  if (['error', 'exhausted', 'cancelled'].includes(item.status)) return statusNames[item.status];
  if (!solving(item)) return statusNames[item.status];
  if (item.researchError) return t('证明研究未启动');
  if (item.runId) return t('已进入证明研究');
  if (item.status === 'confirmed') return t('正在启动证明研究');
  if (item.status === 'review') return t('检查原题一致性');
  return statusNames[item.status];
}
function error(message = '') {
  $('#formalize-error').textContent = message;
  $('#formalize-error').hidden = !message;
}
async function call<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(method === 'GET' ? {} : { 'X-CSRF-Token': state.csrf }),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = (await response.json().catch(() => undefined)) as { error?: string } | undefined;
  if (!response.ok) throw new Error(localizeMessage(payload?.error ?? t('请求失败 ({0})', response.status)));
  return payload as T;
}
const failure = (cause: unknown) => error(cause instanceof Error ? cause.message : t('请求失败，请稍后重试。'));
const endpoint = (id: string) => `/api/formalizations/${encodeURIComponent(id)}`;
// Textareas normalize line endings. Submit revisions against the original server bytes.
const textareaText = (source: string) => source.replace(/\r\n?/g, '\n');
const matchesInput = (item: WebFormalization) =>
  !revision &&
  environment.value === item.environment &&
  (reviewingDraft() ? draft.value : undefined) ===
    (item.fixedDraft === undefined ? undefined : textareaText(item.fixedDraft)) &&
  (original.value === textareaText(item.original) || (embedded && !original.value && state.selected === item.id));
function loadOriginal(item: WebFormalization) {
  revision = undefined;
  original.value = item.original;
  if (!embedded) {
    setMode(item.fixedDraft !== undefined);
    draft.value = item.fixedDraft ?? '';
    drawCapabilities();
  }
  environment.value = item.environment;
  effort.value = item.effort;
  researchEffort = item.researchEffort ?? item.effort;
  const explanation = automaticExplanationSettings(item, locale);
  autoExplain = explanation.autoExplain;
  explanationLanguage = explanation.explanationLanguage;
  clearExample();
  saveDraft();
  controls();
}
function mayReplaceOriginal(item: WebFormalization) {
  const unsavedDraft = !embedded && draft.value && draft.value !== textareaText(state.item?.fixedDraft ?? '');
  return (
    (matchesInput(item) && (!unsavedDraft || reviewingDraft())) ||
    (!original.value && !unsavedDraft && !state.item) ||
    (!unsavedDraft && state.item && matchesInput(state.item)) ||
    confirm(t('用这份记录替换当前输入的原题、草稿和环境？'))
  );
}
function releaseRevision() {
  revision = undefined;
  setMode(true);
  submission?.clear();
  error(t('无法恢复逐条修订。已保留整份草稿，请核对后提交。'));
  controls();
}
function changeRevision(edits: HeaderEdit[]) {
  setRevision(edits.length ? { baseId: state.selected, edits } : undefined);
}
function setRevision(next?: RevisionDraft, preview = false) {
  const item = state.item;
  if (state.busy || !item || item.id !== state.selected || (next && next.baseId !== item.id)) return;
  if ((!revision || preview) && !mayReplaceOriginal(item)) return;
  submission?.clear();
  error();
  if (!next) {
    loadOriginal(item);
    rememberSelection();
    return;
  }
  revision = next;
  clearExample();
  original.value = item.original;
  environment.value = item.environment;
  draft.value = revisionText(item, next);
  setMode(true);
  saveDraft();
  drawCapabilities();
  if (preview) {
    draft.focus({ preventScroll: true });
    draft.scrollIntoView({ block: 'center' });
  }
}
function drawRevision() {
  const item = state.item;
  const panel =
    !revision?.proof && item?.revisionTargets?.length
      ? h(DraftRevision, {
          key: item.id,
          item,
          edits: revision?.edits ?? [],
          change: changeRevision,
          disabled: state.busy,
          preview: () => {
            draft.focus({ preventScroll: true });
            draft.scrollIntoView({ block: 'center' });
          },
        })
      : null;
  render(panel, $('#formalize-revisions'));
}
function controls() {
  if (embedded && shell.getClientRects().length) {
    original.style.height = 'auto';
    original.style.height = `${Math.min(320, Math.max(116, original.scrollHeight))}px`;
  }
  const caps = state.capabilities;
  const retry = recoveringSubmission && !!submission?.unresolved;
  key.required = !embedded && !retry && caps?.key === 'required';
  const changed = Boolean(state.item && !matchesInput(state.item));
  $('#formalize-changed').hidden = embedded || !changed;
  if (!embedded) {
    $<HTMLFieldSetElement>('#formalize-mode').disabled = state.busy || !!revision;
    original.readOnly = draft.readOnly = environment.disabled = !!revision;
    $<HTMLButtonElement>('#formalize-revision-cancel').disabled = state.busy;
    drawRevision();
    $('#formalize-changed').textContent = revision
      ? t('下方复核结果对应原稿。提交修订稿后会生成新的复核记录。')
      : state.item?.fixedDraft !== undefined
        ? t('输入已修改。下方复核结果仅对应提交时的原题和草稿。')
        : t('原题或证明环境已修改，下面的结果属于之前的输入。请重新生成 Lean 陈述，再核对并继续研究。');
  }
  const checked = $<HTMLInputElement>('#formalize-checked');
  checked.disabled = changed || state.busy;
  if (changed) checked.checked = false;
  const use = $<HTMLAnchorElement>('#formalize-use');
  const usable = state.item?.status === 'confirmed' && !changed && !state.busy;
  const guided = Boolean(state.item?.humanReview);
  use.textContent = guided ? t('返回对话') : embedded ? t('继续证明研究') : t('带入研究草稿');
  $('#formalize-confirmed .field-note').textContent = guided
    ? t('返回原对话继续研究并审核初始路线。')
    : t('带入后可设置研究要求，不会自动启动证明。');
  use.setAttribute('aria-disabled', String(!usable));
  if (usable) use.href = guided ? '/' : `/?formalization=${encodeURIComponent(state.item!.id)}`;
  else use.removeAttribute('href');
  const queueFull = !retry && !!caps && state.items.filter(active).length >= caps.limits.perOwner;
  const available = embedded ? (caps?.solveAvailable ?? caps?.available) : caps?.available;
  $<HTMLButtonElement>('#formalize-start').disabled =
    state.busy ||
    !caps ||
    (!available && !retry) ||
    !original.value.trim() ||
    (reviewingDraft() && !draft.value.trim()) ||
    (!!revision && (state.item?.id !== revision.baseId || revision.edits?.some(edit => !edit.header.trim()))) ||
    queueFull ||
    (!embedded && !retry && caps?.key === 'required' && !key.value.trim());
  const sendStatus = $('#formalize-send-status');
  sendStatus.hidden = !embedded || (Boolean(caps) && !queueFull && !state.busy);
  sendStatus.textContent = !caps
    ? t('正在连接，连接后即可发送。')
    : state.busy
      ? t('正在发送…')
      : t('当前账号的形式化队列已满，输入内容会保留。');
  $<HTMLButtonElement>('#formalize-confirm').disabled =
    state.busy || changed || !checked.checked || state.item?.status !== 'review';
  for (const element of document.querySelectorAll<HTMLButtonElement>(
    '#formalize-actions button, .repair-choices button',
  ))
    element.disabled = state.busy;
  $<HTMLButtonElement>('#formalize-refresh').disabled = state.busy;
  exampleSelect.disabled = state.busy;
}
function drawCapabilities() {
  const caps = state.capabilities;
  if (!caps) return;
  $('#formalize-key-note').textContent =
    caps.key === 'saved'
      ? t('留空使用已保存的 Key，填写则仅用于本次任务。')
      : caps.key === 'server'
        ? t('留空使用服务器 Key，填写则仅用于本次任务。')
        : t('填写当前服务商的 Key，仅用于本次任务。');
  const budget: { maxRunSeconds: number; maxTotalTokens: number } = caps.defaults ?? webFormalizationDefaults;
  const time = budget.maxRunSeconds ? t('{0} 分钟', Math.ceil(budget.maxRunSeconds / 60)) : t('不限');
  const tokens = budget.maxTotalTokens ? budget.maxTotalTokens.toLocaleString(localeTag) : t('不限');
  $('#formalize-budget').textContent = reviewingDraft()
    ? t('模型 {0} · 时间：{1} · Token：{2} · 独立复核', caps.model, time, tokens)
    : t('模型 {0} · 时间：{1} · Token：{2} · 直接形式化', caps.model, time, tokens);
  if (embedded) {
    const research: { maxRunSeconds: number; maxTurns: number; maxTotalTokens: number } =
      caps.defaults?.research ?? webFormalizationDefaults.research;
    $('#formalize-budget').append(
      document.createTextNode(
        ' ' +
          t(
            '随后证明时间：{0}；轮次：{1}；Token：{2}，共用本次 Key。',
            research.maxRunSeconds ? t('{0} 分钟', Math.ceil(research.maxRunSeconds / 60)) : t('不限'),
            research.maxTurns || t('不限'),
            research.maxTotalTokens ? research.maxTotalTokens.toLocaleString(localeTag) : t('不限'),
          ),
      ),
    );
  }
  const available = embedded ? (caps.solveAvailable ?? caps.available) : caps.available;
  const note = $('#formalize-unavailable');
  note.hidden = available;
  note.textContent =
    caps.reason === 'provider'
      ? t('当前未配置支持形式化的服务商，请联系管理员配置。')
      : t('当前运行环境尚未支持在线形式化。已有结果仍可查看。');
  if (embedded && !available) $<HTMLDetailsElement>('#formalize-settings').open = true;
  controls();
}
function drawList() {
  if (embedded) $('.formalize-history').hidden = !state.items.length;
  const list = $('#formalize-list');
  for (const existing of list.querySelectorAll('.formalize-record-title')) render(null, existing);
  list.replaceChildren();
  if (!state.items.length) {
    const empty = document.createElement('p');
    empty.className = 'field-note';
    empty.textContent = t('还没有形式化记录。');
    list.append(empty);
  }
  for (const item of state.items) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'formalize-record';
    button.dataset.id = item.id;
    button.setAttribute('aria-pressed', String(item.id === state.selected));
    const title = document.createElement('span');
    title.className = 'formalize-record-title';
    title.translate = false;
    render(h(Rich, { text: item.original, inline: true }), title);
    const meta = document.createElement('span');
    meta.className = 'formalize-record-meta';
    meta.textContent = `${statusName(item)} · ${new Date(item.createdAt).toLocaleString(localeTag, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
    button.append(title, meta);
    button.addEventListener('click', () => {
      if (!state.busy) void select(item.id);
    });
    list.append(button);
  }
}
function store(item: WebFormalization) {
  state.items = [item, ...state.items.filter(other => other.id !== item.id)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  if (state.selected === item.id) state.item = item;
}
function drawReport() {
  if (!report) return;
  const step = ladder.step();
  renderFormalization(
    { toolbar: $('#formalize-report-toolbar'), chosen: $('#formalize-chosen'), prose: $('#formalize-prose') },
    {
      report,
      pane: state.pane,
      active: state.active,
      confirmed: state.item?.status === 'confirmed' && state.item.confirmation !== 'automatic',
      ...(step ? { step } : {}),
    },
  );
  $('#formalize-split').dataset.pane = state.pane;
  const spans = correspondenceSpans(report.correspondences, [...state.active]);
  rows.forEach(row =>
    row.classList.toggle(
      'is-active',
      spans.some(span => span.line === Number(row.dataset.line)),
    ),
  );
  highlightSpans('explain-use', rows, spans);
}
function draftFailure(reason: string) {
  if (reason === 'formalization_elaboration_failed')
    return t('Lean 陈述编译失败。请检查导入、定义、参数类型和定理声明后再复核。');
  if (
    [
      'formalization_targets_missing',
      'formalization_unsupported_declaration',
      'formalization_declarations_ambiguous',
      'formalization_source_invalid',
    ].includes(reason)
  )
    return t('无法提取 Lean 陈述。请保留必要的导入、定义和具名 theorem 或 lemma，移除额外命令。');
  if (reason.includes('time_limit') || reason.includes('token_limit') || reason.includes('timeout'))
    return t('复核已达到预算上限，题意仍待确认。');
  return t('本次未能完成复核。已保存两份输入，可查看故障详情或重新提交。');
}
function drawCurrent() {
  const item = state.item;
  $('#formalize-current').hidden = !item;
  if (!item) return;
  $('#formalize-progress').textContent = [
    statusName(item),
    item.queue
      ? t('排队第 {0} 位 · 前方 {1} 项等待 · {2} 项执行中', item.queue.position, item.queue.ahead, item.queue.running)
      : '',
    active(item) && item.progress ? phaseNames[item.progress.phase] : '',
    item.progress?.round ? t('第 {0} 轮', item.progress.round) : '',
    item.progress?.tokens !== undefined ? t('已用 {0} Token', item.progress.tokens.toLocaleString(localeTag)) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  $('#formalize-source-text').textContent = item.original;
  const fixed = item.fixedDraft !== undefined;
  if (!embedded) {
    $('#current-heading').textContent = fixed ? t('草稿复核') : t('当前形式化');
    $('#formalize-revised-names').hidden = !item.revision;
    $('#formalize-revised-names').textContent = item.revision
      ? t('本次修订了 {0}', item.revision.targets.join(', '))
      : '';
    const kit = $<HTMLDetailsElement>('#formalize-kit');
    kit.hidden = !item.draftReview;
    if (kit.dataset.record !== item.id) {
      kit.dataset.record = item.id;
      kit.open = false;
      $<HTMLTextAreaElement>('#formalize-kit-note').value = '';
      $('#formalize-kit-status').textContent = '';
    }
    $('#formalize-saved-draft').hidden = !fixed;
    $('#formalize-draft-text').textContent = item.fixedDraft ?? '';
    render(
      item.draftReview
        ? h(DraftReview, {
            result: item.draftReview,
            search: item.draftSearch,
            diagnosis: item.draftDiagnosis,
            impact: item.draftImpact,
            draft: item.fixedDraft,
            actions: { item, choose: next => setRevision(next, true) },
          })
        : null,
      $('#formalize-draft-result'),
    );
  }
  if (embedded) $<HTMLDetailsElement>('#formalize-source').open = true;
  const automatic = solving(item);
  const direct = item.reviewMode === 'direct';
  $('#formalize-stages').hidden = !automatic;
  const stage =
    item.runId || item.status === 'confirmed'
      ? 'research'
      : (direct ? ['compiling', 'finishing'] : ['translating', 'reviewing', 'finishing']).includes(
            item.progress?.phase ?? '',
          )
        ? 'review'
        : 'formalize';
  for (const node of shell.querySelectorAll<HTMLElement>('[data-stage]')) {
    if (node.dataset.stage === 'review') node.textContent = direct ? t('检查 Lean 编译') : t('检查原题一致性');
    if (node.dataset.stage === stage) node.setAttribute('aria-current', 'step');
    else node.removeAttribute('aria-current');
  }
  const researchStatus = $('#formalize-research-status');
  researchStatus.hidden = !automatic;
  researchStatus.textContent = item.researchError
    ? t('原题形式化已完成，但证明研究未能启动。没有生成证明结果，可重新发起解题。')
    : item.runId && ['queued', 'running'].includes(item.status)
      ? t('证明与原题含义审核同时进行，已有代码可以立即使用。')
      : item.runId
        ? direct
          ? t('Lean 编译通过，已进入证明研究。是否完成证明以最终独立验收为准。')
          : t('原题检查已通过，已进入证明研究。是否完成证明以最终 Lean 验证结果为准。')
        : item.status === 'confirmed'
          ? direct
            ? t('Lean 编译通过，正在创建证明研究。')
            : t('原题检查已通过，正在创建证明研究。')
          : direct
            ? t('正在生成并编译 Lean 陈述，通过后自动开始证明。')
            : t('正在生成 Lean 陈述，编译完成后开始证明，原题含义审核在后台继续。');
  if (['error', 'exhausted', 'cancelled'].includes(item.status))
    researchStatus.textContent = item.runId
      ? t('原题含义审核已停止，候选陈述与已有证明记录已保留。')
      : t('形式化尚未完成，未启动证明研究。');
  $('#formalize-result').hidden = !item.runId;
  const resultLink = $<HTMLAnchorElement>('#formalize-result-link');
  if (item.runId) resultLink.href = `/?run=${encodeURIComponent(item.runId)}`;
  else resultLink.removeAttribute('href');
  const reason = $('#formalize-reason');
  reason.hidden = !item.reason;
  reason.textContent = item.reason
    ? fixed
      ? draftFailure(item.reason)
      : sentences(formalizationReasonText(item.reason), formalizationNextStep(item.reason))
    : '';
  $('#formalize-failure').hidden = !item.reason;
  $('#formalize-failure-code').textContent = item.reason ?? '';
  const actions = $('#formalize-actions');
  actions.replaceChildren();
  function action(label: string, name: string, handler: () => void) {
    const button = document.createElement('button');
    button.className = 'button';
    button.type = 'button';
    button.textContent = label;
    button.dataset.action = name;
    button.addEventListener('click', handler);
    actions.append(button);
  }
  if (item.status === 'queued' || item.status === 'running')
    action(
      fixed ? t('取消复核') : item.runId ? t('停止解题与审核') : t('取消生成'),
      'cancel',
      () => void mutate('cancel'),
    );
  else
    action(fixed ? t('载入原题和草稿') : t('复制原题到输入框'), 'reuse', () => {
      if (!mayReplaceOriginal(item)) return;
      loadOriginal(item);
      original.focus();
      original.scrollIntoView({ block: 'center' });
    });
  const baseId = item.revision?.baseId;
  if (!embedded && baseId && state.items.some(record => record.id === baseId))
    action(t('查看修订前的记录'), 'base', () => void select(baseId));
  if (!active(item)) action(t('删除记录'), 'delete', () => void remove());
  drawCompiled(item);
  $('#formalize-review').hidden = !item.report;
  if (item.report) {
    const newStatement = report?.evidenceSha256 !== item.report.evidenceSha256;
    // A background review updates its own snapshot without changing the compiled evidence.
    report = item.report;
    if (newStatement) {
      state.active.clear();
      ladder.reset();
      rows = buildLeanRows(report.statement);
      $('#formalize-code').replaceChildren(...rows);
    }
  }
  if (item.report) drawReport();
  $('.formalize-review-note').textContent = direct
    ? t('Lean 编译通过。证明仍需独立验收。')
    : automatic
      ? t('下方保留原题形式化与一致性检查记录。陈述通过检查不等于证明完成，请查看研究中的最终 Lean 验证结果。')
      : t('请核对原题、Lean 陈述与独立回译。模型审核通过仅表示陈述待你确认，证明仍需研究与独立验收。');
  $('#formalize-confirmation').hidden = automatic || item.status !== 'review';
  $('#formalize-confirmed').hidden = automatic || item.status !== 'confirmed';
  controls();
  if (
    embedded &&
    autoOpen === item.id &&
    item.runId &&
    matchesInput(item) &&
    document.body.dataset.entry === 'natural'
  ) {
    autoOpen = '';
    window.postMessage({ type: 'theoremos:natural-run', id: item.runId }, location.origin);
  }
}
/** The compiler's frozen source is usable before a semantic report exists. */
function drawCompiled(item: WebFormalization) {
  let section = shell.querySelector<HTMLDetailsElement>('#formalize-compiled');
  if (!section && item.compiled) {
    section = document.createElement('details');
    section.id = 'formalize-compiled';
    section.open = true;
    const heading = document.createElement('summary');
    heading.textContent = t('已编译的候选 Lean 陈述');
    const actions = document.createElement('div');
    actions.className = 'formalize-actions';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'text-button';
    copy.dataset.compiledCopy = '';
    copy.textContent = t('复制代码');
    copy.addEventListener('click', () => {
      const source = state.item?.compiled?.source;
      if (!source) return;
      void (navigator.clipboard?.writeText(source) ?? Promise.reject()).then(
        () => {
          copy.textContent = t('代码已复制');
        },
        () => error(t('复制失败，请选择代码复制。')),
      );
    });
    const download = document.createElement('a');
    download.className = 'text-button';
    download.dataset.compiledDownload = '';
    download.textContent = t('下载 Lean');
    download.download = 'Formalization.lean';
    const code = document.createElement('pre');
    code.tabIndex = 0;
    code.translate = false;
    actions.append(copy, download);
    section.append(heading, actions, code);
    $('#formalize-review').before(section);
  }
  if (!section) return;
  section.hidden = !item.compiled || Boolean(item.report);
  if (item.compiled && section.dataset.digest !== item.compiled.digest) {
    section.dataset.digest = item.compiled.digest;
    section.querySelector('pre')!.textContent = item.compiled.source;
    section.querySelector<HTMLAnchorElement>('[data-compiled-download]')!.href =
      `data:text/plain;charset=utf-8,${encodeURIComponent(item.compiled.source)}`;
    section.querySelector('[data-compiled-copy]')!.textContent = t('复制代码');
  }
}
async function select(id: string) {
  const chosen = state.items.find(item => item.id === id);
  if (!chosen || !mayReplaceOriginal(chosen)) return;
  autoOpen = '';
  loadOriginal(chosen);
  state.selected = id;
  state.item = undefined;
  report = undefined;
  $<HTMLInputElement>('#formalize-checked').checked = false;
  $('#formalize-current').hidden = true;
  drawList();
  rememberSelection();
  try {
    const result = await call<{ formalization: WebFormalization }>(endpoint(id));
    if (state.selected !== id) return;
    store(result.formalization);
    drawCurrent();
    drawList();
  } catch (cause) {
    failure(cause);
  }
  schedule();
}
async function refresh() {
  const result = await call<{ formalizations: WebFormalization[]; generation: WebFormalizationCapabilities }>(
    '/api/formalizations',
  );
  state.items = embedded ? result.formalizations.filter(item => item.fixedDraft === undefined) : result.formalizations;
  state.capabilities = result.generation;
  drawCapabilities();
  drawList();
  if ((embedded || revision) && state.selected && !state.items.some(item => item.id === state.selected)) {
    if (revision) releaseRevision();
    state.selected = '';
    state.item = undefined;
    report = undefined;
    saveDraft();
    drawCurrent();
  }
  const id = state.selected;
  if (id) {
    const result = await call<{ formalization: WebFormalization }>(endpoint(id));
    if (state.selected === id) {
      const item = result.formalization;
      if (revision) {
        try {
          if (
            revision.baseId !== item.id ||
            environment.value !== item.environment ||
            original.value !== textareaText(item.original) ||
            draft.value !== textareaText(revisionText(item, revision))
          )
            releaseRevision();
        } catch {
          releaseRevision();
        }
      }
      store(item);
      drawCurrent();
      drawList();
    }
  }
}
function schedule() {
  clearTimeout(timer);
  if (state.items.some(needsPoll)) timer = setTimeout(() => void poll(), document.hidden ? 15_000 : 3_000);
}
async function poll() {
  try {
    await refresh();
  } catch (cause) {
    failure(cause);
  } finally {
    schedule();
  }
}
async function remove() {
  const item = state.item;
  if (!item || state.busy || !confirm(t('删除这份形式化记录及其对照结果？此操作无法撤销。'))) return;
  state.busy = true;
  controls();
  error();
  try {
    await call(endpoint(item.id), 'DELETE');
    if (revision) {
      revision = undefined;
      setMode(true);
    }
    state.selected = '';
    state.item = undefined;
    report = undefined;
    rememberSelection();
    $('#formalize-current').hidden = true;
    await refresh();
    if (!embedded && state.items[0]) await select(state.items[0].id);
  } catch (cause) {
    failure(cause);
  } finally {
    state.busy = false;
    controls();
    schedule();
  }
}
async function mutate(kind: 'cancel' | 'confirm') {
  const item = state.item;
  if (!item || state.busy) return;
  if (
    kind === 'confirm' &&
    (item.status !== 'review' ||
      !matchesInput(item) ||
      !item.report ||
      !$<HTMLInputElement>('#formalize-checked').checked)
  )
    return;
  state.busy = true;
  controls();
  error();
  try {
    const { formalization } = await call<{ formalization: WebFormalization }>(
      `${endpoint(item.id)}/${kind}`,
      'POST',
      kind === 'confirm' ? { evidenceSha256: item.report!.evidenceSha256 } : {},
    );
    store(formalization);
    drawCurrent();
    drawList();
  } catch (cause) {
    failure(cause); /* Re-read after an uncertain write; never automatically repeat it. */
    try {
      await refresh();
    } catch {
      /* Keep the original action error visible. */
    }
  } finally {
    state.busy = false;
    controls();
    schedule();
  }
}
$('#formalize-form').addEventListener('submit', async event => {
  event.preventDefault();
  if ($<HTMLButtonElement>('#formalize-start').disabled) return;
  const caps = state.capabilities!;
  if (embedded && !(recoveringSubmission && submission?.unresolved) && caps.key === 'required' && !key.value.trim()) {
    $<HTMLDetailsElement>('#formalize-settings').open = true;
    key.focus();
    key.scrollIntoView({ block: 'center' });
    return;
  }
  const originalText = revision ? state.item!.original : original.value;
  const draftText = revision ? revisionText(state.item!, revision) : reviewingDraft() ? draft.value : undefined;
  if (new TextEncoder().encode(originalText).length > caps.limits.maxOriginalBytes) {
    error(t('原题超过 {0} 字节，请缩短后重试。', caps.limits.maxOriginalBytes));
    return;
  }
  if (draftText !== undefined && new TextEncoder().encode(draftText).length > webLimits.maxSourceBytes) {
    error(t('Lean 草稿超过 {0} 字节，请缩短后重试。', webLimits.maxSourceBytes));
    return;
  }
  if (embedded) window.dispatchEvent(new CustomEvent('theoremos:begin-natural'));
  const generation = conversationGeneration;
  if (!revision && !(recoveringSubmission && submission?.unresolved)) environment.value = webTaskEnvironment;
  state.busy = true;
  controls();
  error();
  const input: WebFormalizationRequest = {
    original: originalText,
    ...(draftText !== undefined ? { fixedDraft: draftText } : {}),
    ...(revision
      ? {
          revision: {
            baseId: revision.baseId,
            targets: revisionNames(revision),
            ...(revision.proof ? { repairSha256: revision.proof.sha256 } : {}),
          },
        }
      : {}),
    environment: environment.value === 'mathlib' ? 'mathlib' : 'standard',
    autoExplain,
    explanationLanguage,
    effort: effort.value as WebFormalizationRequest['effort'],
    apiKey: key.value,
    ...(researchEffort !== effort.value ? { researchEffort } : {}),
    ...(embedded ? { solve: true } : {}),
  };
  key.value = '';
  saveDraft();
  // Reloading an uncertain new submission restores that draft; explicit record URLs remain read-only destinations.
  if (!embedded) history.replaceState(null, '', 'formalize.html');
  try {
    const requestId = await submission!.prepare(input);
    if (generation !== conversationGeneration) return;
    recoveringSubmission = true;
    input.requestId = requestId;
    const { formalization } = await call<{ formalization: WebFormalization }>('/api/formalizations', 'POST', input);
    submission!.clear(requestId);
    if (generation !== conversationGeneration) {
      store(formalization);
      drawList();
      return;
    }
    if (revision) {
      revision = undefined;
      setMode(true);
    }
    state.selected = formalization.id;
    autoOpen = embedded ? formalization.id : '';
    store(formalization);
    report = undefined;
    if (embedded) {
      if (original.value === input.original) original.value = '';
      $<HTMLDetailsElement>('#formalize-settings').open = false;
    }
    $<HTMLInputElement>('#formalize-checked').checked = false;
    rememberSelection();
    drawCurrent();
    drawList();
    $('#formalize-current').scrollIntoView({ block: 'start' });
  } catch (cause) {
    failure(cause);
    try {
      await refresh();
    } catch {
      /* No automatic retry of a paid request. */
    }
  } finally {
    state.busy = false;
    controls();
    schedule();
  }
});
function clearExample() {
  exampleSelect.value = selectedExample = '';
  $('#formalize-example-note').textContent = t('选择后填入完整原题与证明环境，可修改后再生成。');
}
exampleSelect.addEventListener('change', () => {
  const next = exampleSelect.value;
  if (!next) {
    clearExample();
    saveDraft();
    return;
  }
  if (next !== selectedExample && original.value.trim() && !confirm(t('用所选例题替换当前输入的原题？'))) {
    exampleSelect.value = selectedExample;
    return;
  }
  submission?.clear();
  autoOpen = '';
  loadExample(next);
  saveDraft();
  controls();
});
if (!embedded) {
  const download = $<HTMLButtonElement>('#formalize-kit-download');
  download.addEventListener('click', async () => {
    const item = state.item;
    if (!item?.draftReview || item.id !== state.selected) return;
    const status = $('#formalize-kit-status');
    const note = $<HTMLTextAreaElement>('#formalize-kit-note').value;
    download.disabled = true;
    status.textContent = t('正在准备验证包…');
    try {
      const response = await fetch(endpoint(item.id) + '/verification-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': state.csrf },
        body: JSON.stringify({ language: locale, note }),
      });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('application/zip')) {
        const payload = await response.json().catch(() => undefined);
        throw new Error(localizeMessage(payload?.error ?? t('请求失败 ({0})', response.status)));
      }
      downloadBlob(await response.blob(), 'theoremos-draft-' + item.id.slice(0, 8) + '-verify.zip');
      if (state.selected === item.id) status.textContent = '';
    } catch (cause) {
      if (state.selected === item.id)
        status.textContent = cause instanceof Error ? cause.message : t('请求失败，请稍后重试。');
    } finally {
      download.disabled = false;
    }
  });
  $('#formalize-revision-back').addEventListener('click', () =>
    $(revision?.proof ? '.repair-choices' : '#formalize-revisions').scrollIntoView({ block: 'start' }),
  );
  $('#formalize-revision-cancel').addEventListener('click', () => {
    if (confirm(t('撤销本次全部修订，恢复原稿？'))) changeRevision([]);
  });
  $('#formalize-mode').addEventListener('change', () => {
    submission?.clear();
    setMode(draftMode.checked);
    error();
    saveDraft();
    drawCapabilities();
  });
  draft.addEventListener('input', () => {
    submission?.clear();
    saveDraft();
    controls();
  });
}
original.addEventListener('input', () => {
  submission?.clear();
  autoOpen = '';
  clearExample();
  saveDraft();
  controls();
});
if (embedded) {
  original.addEventListener('focus', controls);
  window.addEventListener('resize', controls);
  original.addEventListener('keydown', event => {
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.isComposing ||
      event.altKey ||
      matchMedia('(pointer:coarse)').matches
    )
      return;
    event.preventDefault();
    if (!$<HTMLButtonElement>('#formalize-start').disabled) $<HTMLFormElement>('#formalize-form').requestSubmit();
  });
}
environment.addEventListener('change', () => {
  submission?.clear();
  autoOpen = '';
  clearExample();
  saveDraft();
  controls();
});
effort.addEventListener('change', () => {
  researchEffort = effort.value as WebFormalizationRequest['effort'];
  submission?.clear();
  saveDraft();
  controls();
});
key.addEventListener('input', controls);
$('#formalize-use').addEventListener('click', event => {
  if (state.busy || state.item?.status !== 'confirmed' || !matchesInput(state.item)) {
    event.preventDefault();
    controls();
    return;
  }
  if (state.item.humanReview) {
    event.preventDefault();
    void returnToConversation(state.item);
    return;
  }
  if (!embedded) return;
  event.preventDefault();
  window.postMessage({ type: 'theoremos:formalization-confirmed', id: state.item.id }, location.origin);
});
async function returnToConversation(item: WebFormalization) {
  state.busy = true;
  controls();
  error();
  try {
    // Association creation is idempotent: an existing problem returns its original conversation.
    const { conversation } = await call<{ conversation: WebConversation }>('/api/conversations', 'POST', {
      formalizationId: item.id,
    });
    location.assign(`/?chat=${encodeURIComponent(conversation.id)}`);
  } catch (cause) {
    failure(cause);
  } finally {
    state.busy = false;
    controls();
  }
}
$('#formalize-result-link').addEventListener('click', event => {
  if (!embedded || !state.item?.runId) return;
  event.preventDefault();
  window.postMessage({ type: 'theoremos:natural-run', id: state.item.runId }, location.origin);
});
if (embedded)
  window.addEventListener('theoremos:natural-original', event => {
    const text = (event as CustomEvent<{ original?: unknown }>).detail?.original;
    if (typeof text !== 'string' || !text.trim() || state.busy) return;
    if (original.value && original.value !== text && !confirm(t('用这段文字替换当前输入的原题？'))) return;
    autoOpen = '';
    original.value = text;
    clearExample();
    saveDraft();
    controls();
    original.focus();
    original.scrollIntoView({ block: 'center' });
  });
if (embedded)
  window.addEventListener('theoremos:new-natural', () => {
    conversationGeneration++;
    submission?.clear();
    autoOpen = '';
    original.value = '';
    key.value = '';
    environment.value = 'mathlib';
    effort.value = 'high';
    researchEffort = 'high';
    autoExplain = true;
    explanationLanguage = locale;
    state.selected = '';
    state.item = undefined;
    report = undefined;
    clearExample();
    saveDraft();
    error();
    drawCurrent();
    drawList();
    controls();
    $<HTMLDetailsElement>('#formalize-settings').open = false;
    $<HTMLDetailsElement>('#formalize-history-details').open = false;
    original.focus();
    original.scrollIntoView({ block: 'center' });
  });
$('#formalize-checked').addEventListener('change', controls);
$('#formalize-confirm').addEventListener('click', () => void mutate('confirm'));
$('#formalize-refresh').addEventListener('click', () => {
  error();
  void poll();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.items.some(needsPoll)) {
    clearTimeout(timer);
    void poll();
  }
});
$('#formalize-review').addEventListener('click', event => {
  if (!report || !(getSelection()?.isCollapsed ?? true)) return;
  const target = event.target as HTMLElement,
    action = target.closest<HTMLElement>('[data-action]'),
    row = target.closest<HTMLElement>('.lean-row');
  if (action?.dataset.action === 'pane') state.pane = action.dataset.pane === 'lean' ? 'lean' : 'prose';
  else if (action?.dataset.action === 'correspondence') {
    state.active = new Set(ladder.climb(action));
    if (
      matchMedia('(max-width:900px)').matches &&
      correspondenceSpans(report.correspondences, [...state.active]).length
    )
      state.pane = 'lean';
  } else if (action?.dataset.action === 'wider') {
    const next = ladder.next();
    if (next) state.active = new Set(next);
  } else if (row) {
    state.active = new Set(
      report.correspondences.flatMap((item, index) =>
        item.lean.some(span => span.line === Number(row.dataset.line)) ? [index] : [],
      ),
    );
    ladder.reset();
    if (state.active.size && matchMedia('(max-width:900px)').matches) state.pane = 'prose';
  } else return;
  drawReport();
  const spans = correspondenceSpans(report.correspondences, [...state.active]);
  const focus = row
    ? $('#formalize-prose').querySelector<HTMLElement>(`[data-item="${[...state.active][0]}"]`)
    : spans[0]
      ? rows[spans[0].line - 1]
      : undefined;
  if (focus) focus.scrollIntoView({ block: 'nearest' });
});
$('#formalize-prose').addEventListener('keydown', event => {
  const target = event.target as HTMLElement;
  if ((event.key === 'Enter' || event.key === ' ') && target.matches('[role="button"][data-action]')) {
    event.preventDefault();
    target.click();
  }
});
async function start() {
  try {
    const session = await call<WebSession>('/api/session');
    if (session.auth === 'email' && !session.account) {
      location.replace('login.html');
      return;
    }
    state.csrf = session.csrfToken;
    restoreDraft(session);
    await refresh();
    if (!embedded && !draftEdited && !selectedExample) {
      if (state.item) loadOriginal(state.item);
      else if (!requestedReview && !state.selected && state.items.length) await select(state.items[0]!.id);
    }
    schedule();
  } catch (cause) {
    failure(cause);
  }
}
void start();

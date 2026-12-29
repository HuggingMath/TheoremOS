import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { IntegerTrialPanel } from './IntegerTrialPanel';
import { trialBound, usesParameter, type Trial } from './integerTrial';
import { useStepChecks } from './ProofDiagnosis';
import { appealHistory, type RequestAppeal } from './AppealPanel';
import { diagnoseProof } from './informalProof';
import { parseReassessment, prepareAppeal } from './proofAppeal';
import { LocalReview, ReviewAnswer } from './StepReview';
import { Sources, Source, HypothesisAnswer } from './NotebookSources';
import { ManuscriptPhoto } from './ManuscriptPhoto';
import { NotebookProject, routeStatus } from './NotebookProject';
import { newProofRoute, routeName } from './notebookProjects';
import { AnnotationPanel, ResearchTimeline, noteLabel, stepName } from './NotebookTimeline';
import {
  downloadWork,
  notebookIndex,
  resumeWork,
  syncFailure,
  syncState,
  uploadWork,
  type SyncState,
} from './notebookSync';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { photoData, pastedImage } from './readingFiles';
import { ReadingModel, modelChoice, type Settings } from './ReadingModel';
import type { NotebookProps } from './NotebookEntry';
import {
  insertText,
  manuscriptSteps,
  plainMath,
  locateSteps,
  anchorSteps,
  EditConflict,
  freshWork,
  linesOf,
  matchesReview,
  selection,
  storeWork,
  workSummary,
  workRequest,
  type Analysis,
  type Experiment,
  type Help,
  type LineReview,
  type Notebook,
  type WorkSummary,
} from './derivationNotebook';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const actions: Record<Analysis, string> = {
  hint: tx('提示', 'Hint'),
  explain: tx('解释', 'Explain'),
  review: tx('逐行检查', 'Check steps'),
  complete: tx('补全', 'Fill gap'),
  solve: tx('完整求解', 'Solve'),
  conditions: tx('核对适用条件', 'Check hypotheses'),
  generalize: tx('假设分析', 'Hypothesis analysis'),
  compare: tx('对比已有工作', 'Compare results'),
  explore: tx('AI 找反例', 'Ask AI for cases'),
  audit: tx('独立审查', 'Independent review'),
};
const choices: Help[] = ['hint', 'explain', 'review', 'complete', 'solve'];
const syncLabels: Record<SyncState, string> = {
  local: tx('已保存到本机', 'Saved locally'),
  synced: tx('已同步到账户', 'Synced to account'),
  pending: tx('本机已保存，等待同步', 'Saved locally · pending'),
  offline: tx('同步暂不可用，已保留本机记录', 'Sync unavailable · kept locally'),
  session: tx('账户已变化，请刷新后重试', 'Session changed · reload to sync'),
  conflict: tx('另一台设备有新版本', 'Newer version on another device'),
  invalid: tx('本机已保存，内容无法同步', 'Saved locally · invalid for sync'),
  large: tx('已保存到本机，超过同步大小限制', 'Saved locally · too large to sync'),
};
const date = (time: number) =>
  new Date(time).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const storageError = tx(
  '无法保存或读取本机记录。请检查浏览器存储空间。',
  'Cannot read or save local notes. Check browser storage.',
);
const unsaved = tx('有尚未保存的修改，要放弃吗？', 'Discard unsaved changes?');
type DialogProps = NotebookProps & {
  file?: File;
  resume?: string;
  close: (insert?: boolean) => void;
  onRecord: (id?: string) => void;
  onDirty: (changed: boolean) => void;
  settings: Settings;
  onSettings: (s: Settings) => void;
};
export function NotebookDialog({
  access,
  context,
  settings,
  onSettings,
  file,
  resume,
  insert,
  insertLimit,
  close,
  onRecord,
  onDirty,
  disabled,
}: DialogProps) {
  const title = context.scope.startsWith('solve:')
    ? tx('检查我的证明', 'Check my proof')
    : tx('手写推导', 'Handwriting');
  const page = useRef<HTMLElement>(null);
  const [sync, setSync] = useState<SyncState>('local');
  const [more, setMore] = useState(false);
  const [lab, setLab] = useState<{ trial: Trial; replay: boolean }>();
  const labArea = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController>();
  const preferenceKey = 'theoremos.hintDepth.' + access.owner;
  function blank() {
    const note = freshWork(context);
    try {
      const depth = Number(localStorage.getItem(preferenceKey));
      if (depth === 2 || depth === 3) note.depth = depth;
    } catch {
      /* Preferences are optional when browser storage is unavailable. */
    }
    return note;
  }
  function setDepth(depth: number) {
    change({ depth });
    try {
      localStorage.setItem(preferenceKey, String(depth));
    } catch {
      /* Still kept with the saved draft. */
    }
  }
  const [work, setWork] = useState(blank);
  const checks = useStepChecks(work, access.checkStep);
  const [changed, setChanged] = useState(false);
  const [library, setLibrary] = useState<WorkSummary[]>([]);
  const [panel, setPanel] = useState<'write' | 'memory' | 'sources'>(() => {
    if (new URLSearchParams(location.search).get('from') !== 'notebooks') return 'write';
    if (location.hash === '#progress') return 'memory';
    return location.hash === '#sources' ? 'sources' : 'write';
  });
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('from') !== 'notebooks') return;
    url.hash = panel === 'memory' ? 'progress' : panel === 'sources' ? 'sources' : '';
    history.replaceState(history.state, '', url);
  }, [panel]);
  const [config, setConfig] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [conflict, setConflict] = useState(false);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(true);
  const steps = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);
  const answer = useRef<HTMLElement>(null);
  const live = useRef(true);
  const { provider, providerId, model, needsKey } = modelChoice(access, settings);
  const lines = linesOf(work.text);
  const busy = !!pending;
  const hasContent = !!(
    work.text.trim() ||
    work.photo ||
    work.gap.trim() ||
    work.next.trim() ||
    work.tried.trim() ||
    work.projectName?.trim() ||
    (work.serial && work.projectName === '') ||
    work.proofRoute ||
    work.problem.trim() ||
    work.sources.length ||
    work.origin
  );
  const ready = work.confirmed && lines.length > 0 && !editing;
  useLayoutEffect(() => {
    const list = steps.current;
    const selected = list?.children[work.start];
    if (!list || !selected || list.scrollHeight <= list.clientHeight) return;
    const box = list.getBoundingClientRect();
    const row = selected.getBoundingClientRect();
    if (row.top < box.top || row.bottom > box.bottom) selected.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [work.id, panel, ready, work.start, work.end]);
  const annotations = work.annotations ?? [];
  const marked = annotations.map(note => ({ note, range: locateSteps(lines, note) }));
  const selected = marked.find(({ range }) => range?.start === work.start && range.end === work.end)?.note;
  const related = marked.filter(
    ({ note, range }) => note !== selected && range && range.start <= work.start && range.end >= work.end,
  );
  const byLine = new Map<number, (typeof annotations)[number]>();
  const annotated = new Set<number>();
  for (const { note, range } of marked) {
    if (range && (note === selected || !byLine.has(range.start))) byLine.set(range.start, note);
    if (range && range.start === range.end) annotated.add(range.start);
  }
  function selectSteps(start: number, end: number) {
    setLab(undefined);
    setPanel('write');
    setMore(false);
    if (start !== work.start || end !== work.end || work.help === 'solve') {
      change({ start, end, help: start === end ? 'explain' : 'review' });
    }
  }
  function focusSteps(start: number, end: number) {
    selectSteps(start, end);
    requestAnimationFrame(() => {
      const row = steps.current?.children[start] as HTMLElement | undefined;
      row?.focus({ preventScroll: true });
      const block = window.matchMedia('(max-width: 850px)').matches ? 'center' : 'nearest';
      row?.scrollIntoView({ block, inline: 'nearest' });
    });
  }
  function openLab(start: number, end: number, recorded?: Trial) {
    selectSteps(start, end);
    const assumption = start === end ? '' : lines[start]!;
    const conclusion = lines[end]!;
    const trial: Trial = recorded ?? {
      assumption,
      conclusion,
      x: [-trialBound, trialBound],
      ...(usesParameter(assumption, conclusion) ? { a: [1, 3] as [number, number] } : {}),
    };
    setLab({ trial, replay: !!recorded });
    requestAnimationFrame(() => labArea.current?.scrollIntoView({ block: 'center' }));
  }
  function recordExperiment(entry: Experiment) {
    change({ experiments: [entry, ...(work.experiments ?? [])] });
  }
  function flagReview(row: LineReview) {
    if (annotated.has(row.index)) return;
    const anchor = anchorSteps(lines, { start: row.index, end: row.index });
    const body = ('AI · ' + row.conditions + '\n' + row.next).slice(0, 4000);
    change({
      annotations: [{ ...anchor, id: crypto.randomUUID(), kind: 'verify', time: Date.now(), body }, ...annotations],
    });
    focusSteps(row.index, row.index);
  }
  const reviewActions = {
    disabled: busy || !ready,
    focus: (index: number) => focusSteps(index, index),
    experiment: (index: number) => openLab(Math.max(0, index - 1), index),
    replay: openLab,
  };
  const primary: Help[] = work.start === work.end ? ['hint', 'explain', 'review'] : ['review', 'hint'];
  if (!primary.includes(work.help)) primary.push(work.help);
  const target = stepName(work.start, work.end);
  function change(patch: Partial<Notebook>) {
    setWork(current => ({ ...current, ...patch }));
    setChanged(true);
  }
  function open(next: Notebook, state = syncState(next), keepPanel = false) {
    setLab(undefined);
    setSync(state);
    setMore(false);
    onRecord(next.serial ? next.id : 'new');
    setWork(next);
    setChanged(false);
    if (next.id !== work.id && !keepPanel) setPanel('write');
    setEditing(!next.confirmed);
    setComment('');
    setError('');
    setConflict(false);
  }
  useEffect(() => {
    page.current?.focus({ preventScroll: true });
    const previousTitle = document.title;
    document.title = title + ' · TheoremOS';
    void notebookIndex(access)
      .then(({ rows }) => {
        if (!live.current) return;
        // A save can finish before the initial account index arrives.
        setLibrary(saved => {
          const known = new Set(saved.map(note => note.id));
          return [...saved, ...rows.filter(note => !known.has(note.id))];
        });
      })
      .catch(() => setError(storageError));
    if (file) void attach(file);
    if (resume) void load(resume, 'initial');
    return () => {
      document.title = previousTitle;
      live.current = false;
      controller.current?.abort();
    };
  }, []);
  useLayoutEffect(() => {
    onDirty(changed);
    if (!changed) return;
    function protect(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [changed]);
  useEffect(() => {
    if (!access.account || busy || changed || (!work.sync?.pending && sync !== 'offline')) return;
    const retry = () => void load(work.id);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [work, busy, changed, access.account, sync]);
  function exit() {
    if (busy) {
      controller.current?.abort();
      return;
    }
    if (!changed || confirm(unsaved)) close();
  }
  async function load(id: string, action: 'initial' | 'switch' | 'open' = 'open') {
    if (changed && action === 'switch') {
      if (!(await save())) return;
    } else if (changed && !confirm(unsaved)) return;
    if (!id) {
      open(blank());
      return;
    }
    setPending(tx('读取中…', 'Loading…'));
    try {
      const { note, state } = await resumeWork(access, id);
      if (!live.current) return;
      if (!note) {
        setError(
          tx(
            '此账户或设备上未找到推导。请确认账户与连接后重试。',
            'Check your account and connection to open this note.',
          ),
        );
        return;
      }
      open(note, state, action === 'initial');
    } catch {
      setError(storageError);
    } finally {
      setPending('');
    }
  }
  async function save(value = work, syncToAccount = !value.serial || !!value.sync) {
    if (!value.title.trim()) {
      setError(tx('请输入研究标题。', 'Enter a research title.'));
      return;
    }
    const toAccount = !!access.account && syncToAccount;
    setPending(tx('保存中…', 'Saving…'));
    setError('');
    try {
      let result = await storeWork(access.owner, value, toAccount);
      let status = syncState(result);
      if (toAccount) {
        setPending(tx('本机已保存，正在同步…', 'Saved locally · syncing…'));
        try {
          result = await uploadWork(access, result);
          status = 'synced';
        } catch (err) {
          status = syncFailure(err);
        }
      }
      if (!live.current) return;
      if (result.id !== work.id) open(result, status);
      else {
        setSync(status);
        setWork(result);
        onRecord(result.id);
        setChanged(false);
        setConflict(false);
      }
      setLibrary(rows => [workSummary(result), ...rows.filter(x => x.id !== result.id)]);
      return result;
    } catch (err) {
      setConflict(err instanceof EditConflict);
      setError(
        err instanceof EditConflict
          ? tx('其他页面已修改此记录。可以另存为副本。', 'This note changed in another tab. Save a copy.')
          : storageError,
      );
    } finally {
      setPending('');
    }
  }
  async function attach(newFile: File) {
    if (busy) return;
    setPending(tx('处理图片…', 'Opening image…'));
    setError('');
    try {
      const photo = await photoData(newFile);
      change({ photo, confirmed: false, transcription: '', regions: [] });
      setMore(false);
      setEditing(true);
      setPanel('write');
    } catch (e) {
      setError(e instanceof Error ? e.message : tx('图片读取失败。', 'Cannot read this image.'));
    } finally {
      setPending('');
    }
  }
  const reconsider: RequestAppeal = async input => {
    if (controller.current || busy || disabled || !ready) return false;
    const request = prepareAppeal(work, diagnoseProof(work), input, locale);
    if (!request) return false;
    const { note, body } = request;
    if (!input.local && (!provider || !model || needsKey)) {
      setConfig(true);
      setError(tx('请选择模型并填写 API Key。', 'Choose a model and enter an API key.'));
      return false;
    }
    const next = new AbortController();
    controller.current = next;
    setError('');
    try {
      if (!input.local) {
        if (body.source.length > 100000 || body.appeal.prior.length > 16000)
          throw new Error(tx('材料过长。请减少引用或缩短题目。', 'Shorten the problem or select fewer sources.'));
        setConfig(false);
        setPending(tx('正在复议…', 'Reconsidering…'));
        const response = await access.ask({ ...body, providerId, model, apiKey: settings.key.trim() }, next.signal);
        if (next.signal.aborted || !live.current) return false;
        note.answer = response.answer;
        note.model = model;
        if (response.truncated || !parseReassessment(note))
          throw new Error(
            tx(
              '复议回答未能对应原步骤和依据，请重试。',
              'The reply could not be matched to this step and source. Retry.',
            ),
          );
      }
      change({ responses: [note, ...work.responses] });
      requestAnimationFrame(() =>
        page.current?.querySelector('.nb-appeal[data-step="' + input.step + '"]')?.scrollIntoView({ block: 'center' }),
      );
      return true;
    } catch (e) {
      if (!next.signal.aborted) setError(e instanceof Error ? e.message : tx('操作失败。', 'Request failed.'));
      return false;
    } finally {
      controller.current = undefined;
      setPending('');
    }
  };
  async function ask(kind: Analysis | 'transcribe', sourceQuestion?: string) {
    if (controller.current || busy || disabled) return;
    const recognition = kind === 'transcribe';
    if (recognition ? !work.photo : !ready) return;
    if (!provider || !model || needsKey) {
      setConfig(true);
      setError(
        tx('请选择模型并填写 API Key，也可以直接手动录入。', 'Select a model and key, or type your work manually.'),
      );
      return;
    }
    const extra = sourceQuestion ?? comment;
    const request = kind === 'transcribe' ? undefined : workRequest(work, kind, locale, extra);
    if (request && request.body.source.length > 100000) {
      setError(tx('材料过长。请减少引用或缩短题目。', 'Shorten the problem or select fewer sources.'));
      return;
    }
    const next = new AbortController();
    controller.current = next;
    setPending(recognition ? tx('正在逐行转写…', 'Transcribing…') : tx('正在分析…', 'Thinking…'));
    setError('');
    setConfig(false);
    try {
      const response = await access.ask(
        {
          providerId,
          model,
          apiKey: settings.key.trim(),
          ...(request?.body ?? {
            kind: 'transcribe',
            locateSteps: true,
            language: locale,
            source: '',
            question: 'Transcribe.',
            photo: work.photo,
            history: [],
          }),
        },
        next.signal,
      );
      if (next.signal.aborted || !live.current) return;
      if (!response.answer.trim()) throw new Error(tx('模型没有返回内容。', 'Empty model response.'));
      if (kind === 'transcribe') {
        const { text, regions } = manuscriptSteps(response.answer);
        if (!text || text === '[?]' || response.truncated)
          throw new Error(
            tx('未能完整辨认手稿。请裁剪图片后重试。', 'Incomplete transcription. Try cropping the page.'),
          );
        if (
          work.text.trim() &&
          work.text !== text &&
          !confirm(tx('用转写结果替换编辑区里的内容？', 'Replace the current text with this transcription?'))
        )
          return;
        change({ text, transcription: text, confirmed: false, start: 0, end: 0, regions, premiseCount: undefined });
        setEditing(true);
      } else if (request) {
        const responseNote = {
          kind,
          model,
          answer: response.answer + (response.truncated ? tx('\n\n回答已截断。', '\n\nAnswer truncated.') : ''),
          time: Date.now(),
          question: kind === 'audit' ? '' : extra,
          problem: work.problem,
          problemGiven: work.problemGiven,
          depth: kind === 'hint' ? work.depth : undefined,
          selected: request.selected,
          reviewPrefix: request.reviewPrefix,
          wholeReview: request.body.wholeReview,
          premiseCount: request.body.wholeReview ? work.premiseCount : undefined,
          citations: work.sources,
        };
        change({ responses: [responseNote, ...work.responses] });
        if (kind !== 'audit' && sourceQuestion === undefined) setComment('');
        requestAnimationFrame(() => {
          const review = request.body.wholeReview && page.current?.querySelector('.nb-diagnosis');
          (review || answer.current)?.scrollIntoView({ block: 'start' });
        });
      }
    } catch (e) {
      if (next.signal.aborted) return;
      const detail = e instanceof Error ? e.message : tx('操作失败。', 'Request failed.');
      setError(
        recognition
          ? tx('请改用支持图片的模型或手动录入。', 'Use an image-capable model or enter the text manually. ') + detail
          : detail,
      );
    } finally {
      controller.current = undefined;
      setPending('');
    }
  }
  const replaceText = (text: string) => {
    const count = work.premiseCount;
    const updated = linesOf(text);
    const samePremises = count && lines.slice(0, count).every((line, i) => line === updated[i]);
    change({ text, confirmed: false, start: 0, end: 0, premiseCount: samePremises ? count : undefined });
  };
  const confirmWork = (whole = false) => {
    if (!lines.length) return;
    setLab(undefined);
    setMore(false);
    change({
      confirmed: true,
      start: whole ? 0 : Math.min(work.start, lines.length - 1),
      end: whole ? lines.length - 1 : Math.min(work.end, lines.length - 1),
      help: whole ? 'review' : work.help,
    });
    setEditing(false);
    setError('');
    if (whole)
      requestAnimationFrame(() => page.current?.querySelector('.nb-checks')?.scrollIntoView({ block: 'nearest' }));
  };
  const fileChanged = (input: HTMLInputElement) => {
    const image = input.files?.[0];
    input.value = '';
    if (image) void attach(image);
  };
  async function createRoute(name: string) {
    const parent = changed || !work.serial ? await save() : work;
    if (!parent?.projectName) return;
    // Local-only manuscripts keep their citations and source text on this device until explicit opt-in.
    await save(newProofRoute(parent, name), !!parent.sync);
  }
  async function saveAsCopy() {
    const suffix = tx(' · 副本', ' · Copy');
    const copy = await save({
      ...work,
      sync: undefined,
      id: crypto.randomUUID(),
      serial: 0,
      title: work.title.slice(0, 4096 - suffix.length) + suffix,
      proofRoute: work.proofRoute?.name
        ? { ...work.proofRoute, name: work.proofRoute.name.slice(0, 120 - suffix.length) + suffix }
        : work.proofRoute,
    });
    if (!copy || sync !== 'conflict') return;
    // The original can be refreshed only after the local edits are durable under their new id.
    try {
      const original = await downloadWork(access, work.id, work);
      setLibrary(rows => rows.map(item => (item.id === original.id ? workSummary(original) : item)));
    } catch {
      setError(tx('副本已保留。原记录有更新，稍后再打开原记录核对。', 'Copy saved. Reopen the original to compare.'));
    }
  }
  const insertWork = async () => {
    const text = insertText(work);
    if (insertLimit !== undefined && text.length > insertLimit) {
      setError(
        tx(
          '输入框剩余容量不足，请缩短推导或保存到研究记录。',
          'The input is too short for this draft. Shorten it or save it to the notebook.',
        ),
      );
      return;
    }
    if (
      context.initial &&
      text !== context.initial &&
      !confirm(tx('用已核对的推导替换练习区草稿？', 'Replace the current practice draft with these steps?'))
    )
      return;
    if ((changed || !work.serial) && !(await save())) return;
    close(true);
    insert(text);
  };
  return (
    <main
      class="notebook"
      ref={page}
      tabIndex={-1}
      aria-label={title}
      onPaste={e => {
        if (!busy) {
          const image = pastedImage(e);
          if (image) void attach(image);
        }
      }}
    >
      <header class="nb-top">
        <button type="button" class="nb-back" onClick={exit} aria-label={tx('返回', 'Back')}>
          <Icon name="arrow-left" />
          <span>
            {new URLSearchParams(location.search).get('from') === 'notebooks'
              ? tx('我的研究', 'Research')
              : context.scope.startsWith('solve:')
                ? tx('解题', 'Solve')
                : context.scope.startsWith('read:discussion:')
                  ? tx('讨论', 'Discuss')
                  : tx('读论文', 'Read')}
          </span>
        </button>
        <strong>
          <Icon name="file-pen" />
          {title}
        </strong>
        <select
          disabled={busy}
          aria-label={tx('打开研究记录', 'Open saved research')}
          value={work.serial ? work.id : ''}
          onChange={e => {
            const id = e.currentTarget.value;
            e.currentTarget.value = work.serial ? work.id : '';
            void load(id);
          }}
        >
          <option value="">{tx('新手稿', 'New notes')}</option>
          {library.map(n => (
            <option key={n.id} value={n.id}>
              {n.scope === context.scope ? '• ' : ''}
              {n.projectName ? n.projectName + ' / ' : ''}
              {routeName(n)} · {date(n.time)}
            </option>
          ))}
        </select>
        <button class="nb-icon" disabled={busy} onClick={() => void load('')} aria-label={tx('新建手稿', 'New notes')}>
          <Icon name="plus" />
        </button>
        <button
          class="nb-model"
          aria-expanded={config}
          onClick={() => setConfig(!config)}
          disabled={busy}
          aria-label={tx('模型设置', 'Model settings')}
        >
          <Icon name="sliders-horizontal" />
          <span>{model || tx('配置模型', 'Model')}</span>
        </button>
      </header>
      {config && (
        <ReadingModel
          access={access}
          settings={settings}
          onSettings={onSettings}
          done={() => {
            setConfig(false);
            setError('');
          }}
        />
      )}
      {error && (
        <div role="alert">
          {error}
          {conflict && <button onClick={saveAsCopy}>{tx('另存副本', 'Save copy')}</button>}
        </div>
      )}
      {sync === 'conflict' && !conflict && (
        <div role="alert" class="nb-conflict">
          {tx(
            '另一台设备已修改原记录。可将本机修改另存为副本，保留两个版本。',
            'This note changed elsewhere. Keep both by saving a copy.',
          )}
          <button disabled={busy} onClick={() => void saveAsCopy()}>
            {tx('保留我的副本', 'Keep my copy')}
          </button>
        </div>
      )}
      <div class="nb-scroll" key={work.id}>
        <div class="nb-title">
          <input
            aria-label={tx('研究标题', 'Research title')}
            maxLength={160}
            value={work.title}
            disabled={busy}
            onInput={e => change({ title: e.currentTarget.value })}
          />
          <nav>
            {(
              [
                ['write', tx('推导', 'Steps')],
                ['sources', tx('定理与文献', 'Sources')],
                ['memory', tx('研究记录', 'Progress')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                aria-pressed={panel === key}
                disabled={busy}
                onClick={() => {
                  if (key !== panel) setLab(undefined);
                  setPanel(key);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
        {work.origin && (
          <Origin
            key={work.origin.version}
            origin={work.origin}
            disabled={busy}
            include={text => {
              const combined = [work.text.trimEnd(), text].filter(Boolean).join('\n');
              if (combined.length > 24000) {
                setError(tx('请选择较短的片段。', 'Select a shorter excerpt.'));
                return;
              }
              replaceText(combined);
              setEditing(true);
              setPanel('write');
            }}
          />
        )}
        {panel === 'write' && (
          <div class="nb-grid" data-confirmed={ready}>
            <section
              class="nb-paper"
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                const image = e.dataTransfer?.files[0];
                if (image) void attach(image);
              }}
            >
              <div class="nb-row">
                <h2>{tx('手稿原图', 'Manuscript')}</h2>
                {work.photo && (
                  <>
                    <button disabled={busy} onClick={() => upload.current?.click()}>
                      {tx('换图', 'Replace')}
                    </button>
                    <button
                      aria-label={tx('移除原图', 'Remove image')}
                      disabled={busy}
                      onClick={() => change({ photo: '', regions: [] })}
                    >
                      <Icon name="trash-2" />
                    </button>
                  </>
                )}
              </div>
              <input
                hidden
                type="file"
                aria-label={tx('上传手稿', 'Upload image')}
                accept="image/png,image/jpeg,image/webp"
                ref={upload}
                onChange={e => fileChanged(e.currentTarget)}
              />
              <input
                hidden
                type="file"
                aria-label={tx('拍照上传', 'Capture page')}
                accept="image/*"
                capture="environment"
                ref={camera}
                onChange={e => fileChanged(e.currentTarget)}
              />
              {work.photo ? (
                <>
                  <ManuscriptPhoto
                    work={work}
                    lines={lines}
                    ready={ready}
                    disabled={busy}
                    onChange={regions => change({ regions })}
                    select={focusSteps}
                  />
                  {editing && (
                    <button
                      class={work.transcription ? 'nb-recognize' : 'nb-main nb-recognize'}
                      disabled={busy}
                      onClick={() => void ask('transcribe')}
                    >
                      <Icon name="list-ordered" />
                      {work.transcription
                        ? tx('重新识别', 'Transcribe again')
                        : tx('识别为 LaTeX', 'Transcribe to LaTeX')}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button class="nb-drop" disabled={busy} onClick={() => upload.current?.click()}>
                    <Icon name="image" />
                    <strong>{tx('上传手稿', 'Choose image')}</strong>
                    <span>{tx('也可直接粘贴或拖入图片', 'Or paste or drop an image')}</span>
                    <small>JPG · PNG · WebP · 16 MB</small>
                  </button>
                  <button class="nb-camera" disabled={busy} onClick={() => camera.current?.click()}>
                    {tx('拍照', 'Take photo')}
                  </button>
                </>
              )}
              <label class="nb-label">
                {tx('题目与假设', 'Problem and assumptions')}
                <textarea
                  rows={3}
                  placeholder={tx('要证明什么？已知哪些条件？', 'What is given? What needs proving?')}
                  value={work.problem}
                  maxLength={32000}
                  disabled={busy}
                  onInput={e => change({ problem: e.currentTarget.value, problemGiven: undefined })}
                />
              </label>
              {work.next && (
                <p class="nb-resume">
                  {tx('下一步', 'Next')} · {work.next}
                </p>
              )}
            </section>
            <section class="nb-argument">
              <div class="nb-row">
                <h2>
                  {editing
                    ? work.photo
                      ? tx('核对推导', 'Check transcription')
                      : tx('录入推导', 'Write steps')
                    : tx('选择推导步骤', 'Select steps')}
                </h2>
                {editing ? (
                  <small>{tx('每行一步', 'One step per line')}</small>
                ) : (
                  <div class="nb-options">
                    {(work.start > 0 || work.end < lines.length - 1 || work.help !== 'review' || lab) && (
                      <button disabled={busy} onClick={() => confirmWork(true)}>
                        {tx('检查整份证明', 'Check entire proof')}
                      </button>
                    )}
                    <button disabled={busy} onClick={() => setEditing(true)}>
                      <Icon name="square-pen" />
                      {tx('修改', 'Edit')}
                    </button>
                  </div>
                )}
              </div>
              {editing ? (
                <>
                  <textarea
                    class="nb-editor"
                    aria-label={tx('可编辑 LaTeX', 'Editable LaTeX')}
                    spellcheck={false}
                    rows={8}
                    value={work.text}
                    maxLength={24000}
                    disabled={busy}
                    onInput={e => replaceText(e.currentTarget.value)}
                    placeholder={tx(
                      '粘贴自然语言或 LaTeX，每行一步。例如\n已知 $x^2 = 4$。\n由第 1 步得 $x = 2$。',
                      'Paste prose or LaTeX, one step per line. For example,\nGiven $x^2 = 4$.\nFrom step 1, $x = 2$.',
                    )}
                  />
                  {work.text.includes('[?]') && (
                    <p class="nb-warning">{tx('请核对标记为 [?] 的模糊符号。', 'Check symbols marked [?].')}</p>
                  )}
                  {lines.length > 0 && (
                    <div class="nb-preview">
                      {lines.map((line, i) => (
                        <div key={i}>
                          <small>{i + 1}</small>
                          <Rich text={plainMath(line)} />
                        </div>
                      ))}
                    </div>
                  )}
                  <div class="nb-options">
                    <button
                      class="nb-main"
                      disabled={busy || !lines.length || work.text.includes('[?]')}
                      onClick={() => confirmWork(true)}
                    >
                      {tx('检查整份证明', 'Check entire proof')}
                      <Icon name="arrow-right" />
                    </button>
                    <button disabled={busy || !lines.length || work.text.includes('[?]')} onClick={() => confirmWork()}>
                      {tx('确认并选行', 'Confirm and select lines')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div class="nb-lines" ref={steps}>
                    {lines.map((line, i) => (
                      <button
                        key={i}
                        disabled={busy}
                        aria-label={tx('第 ' + (i + 1) + ' 行', 'Line ' + (i + 1))}
                        aria-pressed={i >= work.start && i <= work.end}
                        data-note={byLine.get(i)?.kind}
                        title={byLine.has(i) ? noteLabel[byLine.get(i)!.kind] : undefined}
                        onClick={e => {
                          const range = selection(i, e.shiftKey ? work.start : i);
                          selectSteps(range.start, range.end);
                        }}
                      >
                        <small>{i + 1}</small>
                        <Rich text={plainMath(line)} />
                        {byLine.has(i) && <span class="nb-step-status">{noteLabel[byLine.get(i)!.kind]}</span>}
                      </button>
                    ))}
                  </div>
                  <div class="nb-row">
                    <strong>{work.help === 'solve' ? tx('完整题目', 'Whole problem') : target}</strong>
                    {work.help !== 'solve' && (
                      <button
                        disabled={busy}
                        class="nb-lookup"
                        onClick={() => {
                          setLab(undefined);
                          setPanel('sources');
                          page.current?.querySelector('.nb-scroll')?.scrollTo(0, 0);
                        }}
                      >
                        <Icon name="book-open" />
                        {tx('查定理', 'Find theorem')}
                      </button>
                    )}
                    {lines.length > 1 && work.help !== 'solve' && (
                      <div class="nb-extend">
                        <button
                          disabled={busy || work.start === 0}
                          onClick={() => selectSteps(work.start - 1, work.end)}
                        >
                          {tx('＋ 上一行', '+ Above')}
                        </button>
                        <button
                          disabled={busy || work.end === lines.length - 1}
                          onClick={() => selectSteps(work.start, work.end + 1)}
                        >
                          {tx('＋ 下一行', '+ Below')}
                        </button>
                      </div>
                    )}
                  </div>
                  <AnnotationPanel
                    key={work.start + '-' + work.end}
                    anchor={anchorSteps(lines, work)}
                    current={selected}
                    disabled={busy}
                    update={note => {
                      const rest = annotations.filter(item => item.id !== selected?.id);
                      change({ annotations: note ? [note, ...rest] : rest });
                    }}
                  />
                  {related.length > 0 && (
                    <div class="nb-options nb-related">
                      {related.map(
                        ({ note, range }) =>
                          range && (
                            <button
                              key={note.id}
                              disabled={busy}
                              data-note={note.kind}
                              onClick={() => focusSteps(range.start, range.end)}
                            >
                              <Icon name="message-square" />
                              {stepName(range.start, range.end)} · {noteLabel[note.kind]}
                            </button>
                          ),
                      )}
                    </div>
                  )}
                  <div class="nb-options">
                    {primary.map(kind => (
                      <button
                        key={kind}
                        disabled={busy}
                        aria-pressed={!lab && kind === work.help}
                        onClick={() => {
                          setLab(undefined);
                          change({ help: kind });
                          setMore(false);
                        }}
                      >
                        {actions[kind]}
                      </button>
                    ))}
                    <button
                      disabled={busy}
                      aria-pressed={!!lab}
                      onClick={() =>
                        lab
                          ? setLab(undefined)
                          : openLab(work.start === work.end ? Math.max(0, work.start - 1) : work.start, work.end)
                      }
                    >
                      {tx('数学实验', 'Experiment')}
                    </button>
                    <button
                      aria-expanded={more}
                      disabled={busy}
                      onClick={() => {
                        setLab(undefined);
                        setMore(!more);
                      }}
                    >
                      <Icon name="ellipsis" />
                      {tx('更多', 'More')}
                    </button>
                  </div>
                  {more && (
                    <div class="nb-options nb-extra">
                      {choices
                        .filter(kind => !primary.includes(kind))
                        .map(kind => (
                          <button
                            key={kind}
                            disabled={busy}
                            onClick={() => {
                              change({ help: kind });
                              setMore(false);
                            }}
                          >
                            {actions[kind]}
                          </button>
                        ))}
                      <button disabled={busy} onClick={() => void ask('explore')}>
                        {actions.explore}
                      </button>
                      <button
                        disabled={busy}
                        title={tx('仅提交本次推导和选定的文献', 'Send only this argument and its citations')}
                        onClick={() => void ask('audit')}
                      >
                        {actions.audit}
                      </button>
                    </div>
                  )}
                  {lab ? (
                    <div ref={labArea}>
                      <IntegerTrialPanel
                        key={[work.start, work.end, JSON.stringify(lab.trial)].join('-')}
                        initial={lab.trial}
                        replay={lab.replay}
                        anchor={anchorSteps(lines, work)}
                        history={work.experiments ?? []}
                        disabled={busy}
                        record={recordExperiment}
                      />
                    </div>
                  ) : (
                    <>
                      {work.help === 'review' && (
                        <LocalReview
                          work={work}
                          checks={checks}
                          reconsider={reconsider}
                          key={work.id + target}
                          lines={lines}
                          start={work.start}
                          end={work.end}
                          premiseCount={work.premiseCount ?? 0}
                          setPremises={count => change({ premiseCount: count || undefined })}
                          setProblemGiven={checked => change({ problemGiven: checked || undefined })}
                          {...reviewActions}
                        />
                      )}
                      {work.help === 'hint' && (
                        <label class="nb-depth">
                          {tx('提示深度', 'Hint depth')}
                          <select
                            disabled={busy}
                            value={work.depth}
                            onChange={e => setDepth(Number(e.currentTarget.value))}
                          >
                            <option value="1">{tx('只给方向', 'One idea')}</option>
                            <option value="2">{tx('给出中间目标', 'Intermediate goal')}</option>
                            <option value="3">{tx('提示下一步', 'Next operation')}</option>
                          </select>
                        </label>
                      )}
                      <textarea
                        ref={question}
                        value={comment}
                        rows={2}
                        maxLength={4000}
                        disabled={busy}
                        aria-label={tx('补充问题', 'Your question')}
                        placeholder={tx('想追问什么？可留空', 'Optional question')}
                        onInput={e => setComment(e.currentTarget.value)}
                      />
                      <div class="nb-options nb-submit">
                        <button class="nb-main" disabled={busy} onClick={() => void ask(work.help)}>
                          {work.help === 'review'
                            ? tx('请 AI 逐行审查', 'Ask AI to review steps')
                            : tx('请求', 'Ask for ') + actions[work.help]}
                          <Icon name="arrow-up" />
                        </button>
                        {selected?.body.trim() && !comment && work.help !== 'solve' && (
                          <button
                            disabled={busy}
                            onClick={() => {
                              setComment(selected.body);
                              question.current?.focus();
                            }}
                          >
                            <Icon name="message-square" />
                            {tx('用批注提问', 'Use note as question')}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </section>
          </div>
        )}
        {panel === 'sources' && (
          <Sources
            work={work}
            owner={access.owner}
            change={change}
            ask={ask}
            disabled={busy}
            ready={ready}
            back={() => (ready ? focusSteps(work.start, work.end) : setPanel('write'))}
          />
        )}
        {panel === 'memory' && (
          <section class="nb-progress">
            <div class="nb-journal">
              <NotebookProject
                work={work}
                library={library}
                disabled={busy}
                changed={changed}
                change={change}
                create={name => void createRoute(name)}
                resume={id => void load(id, 'switch')}
              />
              <h2>{tx('研究笔记', 'Research notes')}</h2>
              {(['gap', 'tried', 'next'] as const).map((key, i) => (
                <label key={key} class="nb-label">
                  {
                    [
                      tx('卡在哪里', 'Open question'),
                      tx('试过的方法与失败原因', 'Attempts and failures'),
                      tx('下一步', 'Next step'),
                    ][i]
                  }
                  <textarea
                    rows={3}
                    value={work[key]}
                    maxLength={4000}
                    disabled={busy}
                    onInput={e => change({ [key]: e.currentTarget.value })}
                  />
                </label>
              ))}
              <h2 class="nb-versions">{tx('修改记录', 'Versions')}</h2>
              {work.transcription && (
                <details>
                  <summary>{tx('初始转写', 'Original transcription')}</summary>
                  <pre>{work.transcription}</pre>
                </details>
              )}
              {!work.versions.length && (
                <small>
                  {tx('每次保存修改时，上一版会保留在这里。', 'Previous versions appear here after saving edits.')}
                </small>
              )}
              {work.versions.map((v, i) => (
                <details key={i}>
                  <summary>
                    {date(v.time)} · {v.confirmed ? tx('已核对', 'Confirmed') : tx('草稿', 'Draft')}
                  </summary>
                  {(v.projectName || v.proofRoute) && (
                    <p>{[v.projectName, v.proofRoute?.name, routeStatus(v)].filter(Boolean).join(' · ')}</p>
                  )}
                  {v.problemGiven && <p>{tx('题目栏已标为额外题设', 'Problem field marked as an additional given')}</p>}
                  <pre>
                    {[v.problem, v.proofRoute?.idea, v.text, v.gap, v.tried, v.next].filter(Boolean).join('\n\n')}
                  </pre>
                  <button
                    disabled={busy}
                    onClick={() => {
                      change({
                        text: v.text,
                        premiseCount: v.premiseCount,
                        problemGiven: v.problemGiven,
                        projectName: v.projectName,
                        proofRoute: v.proofRoute,
                        problem: v.problem,
                        gap: v.gap,
                        tried: v.tried,
                        next: v.next,
                        annotations: v.annotations ?? [],
                        start: 0,
                        end: 0,
                        confirmed: false,
                      });
                      setEditing(true);
                      setPanel('write');
                    }}
                  >
                    {tx('用此版继续编辑', 'Continue from here')}
                  </button>
                </details>
              ))}
            </div>
            <ResearchTimeline
              work={work}
              disabled={busy}
              ready={ready}
              select={focusSteps}
              labels={actions}
              replay={openLab}
              record={recordExperiment}
              rebind={id => {
                const anchor = anchorSteps(lines, work);
                change({
                  annotations: annotations.map(note =>
                    note.id === id ? { ...note, ...anchor, time: Date.now() } : note,
                  ),
                });
                focusSteps(work.start, work.end);
              }}
            />
          </section>
        )}
        {panel !== 'memory' && !!work.responses.length && (
          <section ref={answer} class="nb-feedback">
            <h2>
              {work.responses.some(r => r.appeal)
                ? tx('审查与复议记录', 'Review and reconsideration history')
                : tx('AI 建议', 'AI suggestions')}
            </h2>
            {work.responses.map((r, i) => (
              <details key={r.time} open={i === 0 && !r.appeal && (!r.wholeReview || matchesReview(work, r))}>
                <summary>
                  {r.wholeReview && !matchesReview(work, r) && tx('旧稿 · ', 'Earlier draft · ')}
                  {r.appeal
                    ? tx('第 ' + r.appeal.step + ' 步复议', 'Reconsider step ' + r.appeal.step)
                    : r.wholeReview
                      ? tx('整份证明检查', 'Full proof review')
                      : actions[r.kind]}
                  {r.depth ? ' ' + r.depth + '/3' : ''} · {r.model || tx('本机代入', 'Local substitution')} ·{' '}
                  {date(r.time)}
                </summary>
                <details>
                  <summary>{tx('查看当时的步骤与依据', 'Steps and sources')}</summary>
                  {r.problemGiven && <p>{tx('题目栏已标为额外题设', 'Problem field marked as an additional given')}</p>}
                  {!!r.premiseCount && (
                    <p>
                      {stepName(0, r.premiseCount - 1)} · {tx('题设', 'Given')}
                    </p>
                  )}
                  <pre>
                    {r.problem && r.problem + '\n\n'}
                    {r.wholeReview ? r.reviewPrefix : r.selected}
                    {'\n'}
                    {r.question}
                  </pre>
                  {r.citations.map(c => (
                    <Source key={c.label} item={c} />
                  ))}
                </details>
                {r.appeal ? (
                  <pre>{appealHistory(r)}</pre>
                ) : r.kind === 'conditions' || r.kind === 'generalize' ? (
                  <HypothesisAnswer response={r} work={work} disabled={busy || !ready} focus={focusSteps} />
                ) : (
                  <ReviewAnswer response={r} work={work} annotated={annotated} verify={flagReview} {...reviewActions} />
                )}
              </details>
            ))}
          </section>
        )}
      </div>
      <footer>
        <small role="status">
          {pending ||
            (changed
              ? tx('修改待保存', 'Unsaved changes')
              : work.time
                ? syncLabels[sync] + ' · ' + date(work.time)
                : access.account
                  ? tx('保存时同步到账户', 'Sync on save')
                  : tx('手稿保存在此浏览器', 'Saved in this browser'))}
          <span>
            {access.account && (!work.serial || work.sync)
              ? tx(
                  '保存会同步原图和研究记录。识别时将原图发送给所选模型。',
                  'Saving syncs the image and notes. Transcription sends the image to the selected model.',
                )
              : tx(
                  '识别时发送原图，提问时发送文字与所选文献。',
                  'Transcription sends the photo. Questions send text and selected sources.',
                )}
          </span>
        </small>
        {access.account && work.serial > 0 && !work.sync && (
          <button disabled={busy} onClick={() => void save(work, true)}>
            {tx('同步到当前账户', 'Sync to this account')}
          </button>
        )}
        {access.account && work.sync && !changed && (sync === 'pending' || sync === 'offline') && (
          <button disabled={busy} onClick={() => void load(work.id)}>
            {tx('重试同步', 'Retry sync')}
          </button>
        )}
        {controller.current ? (
          <button class="nb-main" onClick={() => controller.current?.abort()}>
            {tx('停止', 'Stop')}
          </button>
        ) : (
          <>
            {ready && (
              <button disabled={busy || disabled} onClick={() => void insertWork()}>
                {tx('带回输入框', 'Insert steps')}
              </button>
            )}
            <button
              class="nb-save"
              disabled={busy || !hasContent || (!changed && !!work.time)}
              onClick={() => void save()}
            >
              <Icon name="bookmark" />
              {tx('保存研究', 'Save notes')}
            </button>
          </>
        )}
      </footer>
    </main>
  );
}

function Origin({
  origin,
  disabled,
  include,
}: {
  origin: NonNullable<Notebook['origin']>;
  disabled: boolean;
  include: (text: string) => void;
}) {
  const [selection, setSelection] = useState('');
  return (
    <div class="nb-origin">
      <a href={origin.href} target="_blank" rel="noreferrer">
        HuggingMath · {origin.title} ↗
      </a>
      <p>{origin.credit}</p>
      <details>
        <summary>
          {origin.proof
            ? tx('查看上游证明，选取片段', 'Select from upstream proof')
            : tx('查看上游陈述，选取片段', 'Select from upstream statement')}
        </summary>
        <small>SHA-256 · {origin.version}</small>
        <textarea
          readOnly
          rows={8}
          value={origin.code}
          aria-label={tx('上游 Lean 源码', 'Upstream Lean source')}
          onSelect={e => {
            const t = e.currentTarget;
            setSelection(t.value.slice(t.selectionStart, t.selectionEnd));
          }}
        />
        <button disabled={disabled || !selection.trim()} onClick={() => include(selection)}>
          {tx('引用选段到推导', 'Quote in my work')}
        </button>
      </details>
    </div>
  );
}

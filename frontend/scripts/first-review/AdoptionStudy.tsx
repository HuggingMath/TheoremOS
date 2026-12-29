import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useReviewClock } from '../author-study/ReviewTimer';
import { save, type Translate } from './frame';
import { type Words, maxSource } from './paperTex';
import { answers, decisions, seconds } from './paperTrialLabels';
import { gapExample } from './gapExamples';
import { repairSample } from './chainRepair';
import { recheckSample } from './chainRecheck';
import { ChainRepairReview } from './ChainRepairReview';
import { ProofIntentReview } from './ProofIntentReview';
import { CitationImpactReview } from './CitationImpactReview';
import type { CompareMode } from './repairRequirements';
import { choicesSample, choicesEarlier } from './repairChoices';
import { impactOriginal, impactSample, impactShift } from './citationImpact';
import { compareIntent, intentExample, movedSample, relaxedSample, readIntent, type Intent } from './proofIntent';
import { QuickChoices, QuickResult } from './QuickReview';
import type { QuickTarget } from './quickTargets';
import { questionFor, questionSample } from './stepQuestion';
import { PickPanel } from './PickPanel';
import { PairReview } from './PairReview';
import { ProofRolesReview } from './ProofRolesReview';
import { proofRoleSample } from './proofRoles';
import { pathSample, conclusionSample, lemmaSample, endpointLemmaSample } from './lemmaSource';
import { conditionsSample } from './selectedConditions';
import { objectionSample } from './pairObjection';
import { scopeSample } from './claimScope';
import { displayOffset, pickSample, recordOpening, type Pick as AuthorPick, type Range } from './sourcePick';
import { chainSample } from './paperChain';
import { groupSample } from './paperGroup';
import { challengeSample } from './paperChallenge';
import { conflictSample } from './paperConflict';
import { samplePaper } from './paperAnalysis';
import { locationText, readDraft, readManuscript, readTex } from './texProof';
import { texCertificate, texReport, explainIssue, outcome } from './texEvidence';
import { authorDecision, audienceName, audiences, actionName, type Version, type Respond } from './texAuthor';
import { PassageReview } from './TexProofReview';
import {
  adoptionVersion,
  codes,
  visitRecord,
  followRecord,
  compatible,
  isEdit,
  isEvaluated,
  type Visit,
  type Follow,
  type Feedback,
} from './adoptionRecords';
import {
  classify,
  compareDraft,
  decisionAction,
  localTicket,
  makeTicket,
  practiceKey,
  practiceSource,
  stepOptions,
  type LocalTicket,
  type TrialResult,
} from './adoptionProof';

type Lang = { t: Translate };
type Setup = Pick<Visit, 'before' | 'usualMs' | 'activity' | 'audience' | 'code'> & {
  original: string;
  which: number;
  line: number;
  started: number;
};
const activityLabels: Record<Visit['activity'], Words> = {
  first: ['首次试用', 'First visit'],
  same: ['继续上次的问题', 'Same question'],
  new: ['我主动带来的新问题', 'New question on my initiative'],
  requested: ['受邀再试', 'Asked to return'],
};
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
function Select<K extends string>({
  label,
  choices,
  value,
  change,
  t,
  placeholder,
}: Lang & {
  label: string;
  choices: Record<K, Words>;
  value?: K;
  change: (k: K) => void;
  placeholder?: string;
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value ?? ''} onChange={e => change(e.currentTarget.value as K)}>
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {(Object.keys(choices) as K[]).map(k => (
          <option key={k} value={k}>
            {t(choices[k][0], choices[k][1])}
          </option>
        ))}
      </select>
    </label>
  );
}
function FileButton({
  label,
  accept,
  open,
  disabled,
}: {
  label: string;
  accept: string;
  open: (file: File) => void;
  disabled?: boolean;
}) {
  return (
    <label class="upload">
      {label}
      <input
        type="file"
        accept={accept}
        aria-label={label}
        disabled={disabled}
        onChange={e => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (f) open(f);
        }}
      />
    </label>
  );
}
function Entry({ t, begin, follow, quick }: Lang & { begin: (s: Setup) => void; follow: () => void; quick: boolean }) {
  const [direct, setDirect] = useState(quick);
  const [opened, setOpened] = useState<QuickTarget>();
  const previewed = useRef(new Set<string>());
  const query = new URLSearchParams(location.search);
  const initial = quick ? query.get('example') : null;
  const [source, setSource] = useState(() => {
    const examples: Record<string, string> = {
      repair: repairSample,
      recheck: recheckSample,
      intent: relaxedSample,
      preserve: choicesSample,
      choices: impactSample,
      impact: impactSample,
      paths: pathSample,
      conclusions: conclusionSample,
      lemma: lemmaSample,
      endpoint: endpointLemmaSample,
      proofroles: proofRoleSample,
      scope: scopeSample,
      objection: objectionSample,
      conditions: conditionsSample,
      pair: conflictSample,
      roles: groupSample,
      pick: pickSample,
      question: questionSample,
    };
    return initial && Object.hasOwn(examples, initial) ? examples[initial]! : '';
  });
  const [mode, setMode] = useState<'pair' | 'pick' | 'all' | 'proofroles' | 'lemma' | 'repair' | 'impact'>(() => {
    if (initial === 'impact' || initial === 'choices' || initial === 'preserve') return 'impact';
    if (initial === 'repair' || initial === 'recheck' || initial === 'intent') return 'repair';
    if (['paths', 'conclusions', 'lemma', 'endpoint'].includes(initial ?? '')) return 'lemma';
    if (initial === 'proofroles') return 'proofroles';
    if (['pair', 'conditions', 'objection', 'scope'].includes(initial ?? '') || query.get('pair') === '1')
      return 'pair';
    if (initial === 'question' || initial === 'pick' || query.get('pick') === '1') return 'pick';
    return 'all';
  });
  const picking = mode === 'pick';
  function selectMode(mode: 'pair' | 'proofroles' | 'lemma' | 'repair' | 'impact') {
    if (mode !== 'repair') openReview(false);
    setMode(mode);
    setPick(undefined);
    setRange(undefined);
  }
  const [range, setRange] = useState<Range>();
  const [pick, setPick] = useState<AuthorPick>();
  const [sample, setSample] = useState(!!source);
  const shown = useRef(false);
  const [which, selectProof] = useState(0);
  const [saved, setSaved] = useState<Intent | undefined>(() => (initial === 'intent' ? intentExample() : undefined));
  const [intentError, failIntent] = useState(false);
  const [comparisonMode, setComparisonMode] = useState<CompareMode>(
    initial === 'preserve' ? 'requirements' : initial === 'choices' ? 'compare' : 'closed',
  );
  const [baseline, setBaseline] = useState(
    initial === 'preserve' ? choicesEarlier : initial === 'impact' || initial === 'choices' ? impactOriginal : '',
  );
  const [baselineError, failBaseline] = useState(false);
  const [openedReview, openReview] = useState(false);
  const [line, choose] = useState(0);
  const [code, identify] = useState<Visit['code']>('demo');
  const [activity, setActivity] = useState<Visit['activity']>('first');
  const [before, decide] = useState<Visit['before']>();
  const [audience, setLevel] = useState<Visit['audience']>('graduate');
  const [usual, setUsual] = useState('');
  const [own, confirm] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState(false);
  const request = useRef(0);
  const editor = useRef<HTMLTextAreaElement>(null);
  function scrollToLine(n: number) {
    const area = editor.current;
    if (!area) return;
    area.scrollLeft = 0;
    area.scrollTop = Math.max(0, (n - 1) * parseFloat(getComputedStyle(area).lineHeight) - area.clientHeight * 0.45);
  }
  function locateFormula(at: { start: number; end: number; line: number }) {
    const area = editor.current;
    if (!area) return;
    scrollToLine(at.line);
    area.focus();
    area.setSelectionRange(displayOffset(source, at.start), displayOffset(source, at.end));
  }
  function readSelection() {
    const area = editor.current;
    if (!area || !direct || mode === 'all' || pick || busy) return;
    setRange({ start: area.selectionStart, end: area.selectionEnd });
  }
  const doc = useMemo(() => readManuscript(source), [source]);
  const r = doc.passages[which]?.reading;
  const options = r ? stepOptions(r) : [];
  const validSource = !!source.trim() && source.length <= maxSource && !source.includes('\0');
  const comparing = direct && mode === 'repair' && validSource && !busy;
  useLayoutEffect(() => {
    if (direct && mode === 'impact' && validSource && !busy) markPreview();
  }, [direct, mode, validSource, busy, doc]);
  const comparison = useMemo(
    () => (comparing && saved ? compareIntent(saved, source, t, doc) : undefined),
    [comparing, saved, source, t, doc],
  );
  useLayoutEffect(() => {
    if (!comparison) return;
    markPreview();
    if (comparison.which !== undefined) {
      selectProof(comparison.which);
      choose(0);
      decide(undefined);
    }
  }, [comparison]);
  // A second attempt in this session cannot count as an unseen suggestion.
  useLayoutEffect(() => {
    if (direct && validSource && !busy && (mode === 'all' || pick)) shown.current = true;
  }, [direct, validSource, busy, mode, pick]);
  const example = !!source && practiceSource(source, r);
  const seen = r && previewed.current.has(practiceKey(r));
  const practice = code === 'demo' || example || seen;
  const validTime = !usual || (/^\d{1,5}(?:\.\d{1,3})?$/u.test(usual) && Number(usual) > 0);
  const ready = validSource && validTime && !busy && (practice || own) && before && (!options.length || line);
  function change(text: string, fromExample = false) {
    openReview(false);
    failIntent(false);
    if (!text.trim() || fromExample) setSaved(undefined);
    if (!text.trim() || fromExample) setEarlier('');
    setRange(undefined);
    setPick(undefined);
    setSample(fromExample);
    setComparisonMode('closed');
    request.current++;
    wait(false);
    warn(false);
    setSource(text);
    selectProof(0);
    choose(0);
    decide(undefined);
    confirm(false);
  }
  function setEarlier(value: string) {
    setBaseline(value);
    failBaseline(false);
  }
  function showImpactSample(value: string, compare: CompareMode = 'closed') {
    selectMode('impact');
    change(value, true);
    setEarlier(value === choicesSample ? choicesEarlier : impactOriginal);
    setComparisonMode(compare);
  }
  async function readSaved(file: File) {
    if (file.size > 512 * 1024) throw Error('size');
    return readIntent(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()));
  }
  async function loadBaseline(file: File) {
    const id = ++request.current;
    wait(true);
    setEarlier('');
    try {
      const previous = file.name.toLowerCase().endsWith('.json')
        ? (await readSaved(file)).review.r.source
        : await readDraft(file);
      if (id === request.current) setEarlier(previous);
    } catch {
      if (id === request.current) failBaseline(true);
    } finally {
      if (id === request.current) wait(false);
    }
  }
  function showIntentSample(text: string) {
    selectMode('repair');
    change(text, true);
    setSaved(intentExample());
  }
  async function importIntent(file: File) {
    const id = ++request.current;
    wait(true);
    warn(false);
    openReview(false);
    setSaved(undefined);
    failIntent(false);
    try {
      const next = await readSaved(file);
      if (id === request.current) setSaved(next);
    } catch {
      if (id === request.current) failIntent(true);
    } finally {
      if (id === request.current) wait(false);
    }
  }
  async function load(file: File) {
    const id = ++request.current;
    wait(true);
    warn(false);
    try {
      const text = await readDraft(file);
      if (id === request.current) change(text);
    } catch {
      if (id === request.current) {
        wait(false);
        warn(true);
      }
    }
  }
  function start() {
    if (!ready || !before) return;
    begin({
      original: source,
      which,
      line,
      started: Date.now(),
      code: practice ? 'demo' : code,
      activity,
      before,
      audience,
      usualMs: usual ? Math.round(Number(usual) * 60000) : null,
    });
  }
  function switchMode() {
    setDirect(!direct);
    openReview(false);
    decide(undefined);
    confirm(false);
    choose(0);
  }
  function markPreview() {
    shown.current = true;
    for (const { reading } of doc.passages) if (reading) previewed.current.add(practiceKey(reading));
  }
  function view(target?: QuickTarget) {
    if (target?.kind === 'proof') markPreview();
    if (target && pick) {
      setPick(recordOpening(pick, target));
      setMode('pick');
    }
    setOpened(target);
    window.scrollTo(0, 0);
  }
  if (opened)
    return <QuickResult t={t} asked={questionFor(pick, opened)} target={opened} source={source} close={() => view()} />;
  return (
    <div class="fixed-mesh assumption-review argument-review tex-proof adoption">
      <div class="intro">
        <div class="row">
          <h1>
            {direct && mode === 'impact'
              ? t('追踪引理改动', 'Trace citation impact')
              : t('核对稿件中的一步', 'Check one step in your draft')}
          </h1>
          <div class="row">
            <button class="plain" onClick={switchMode}>
              {direct ? t('参加采纳试用', 'Join the study') : t('直接核对', 'Quick check')}
            </button>
            <button onClick={follow}>{t('对照下一版', 'Compare a later draft')}</button>
          </div>
        </div>
        <p>
          {direct
            ? t(
                mode === 'impact'
                  ? '打开新稿，选择被引用的陈述。可加入上版稿件逐处对照。'
                  : '粘贴原稿，点选想核对的式子。稿件留在本机。',
                mode === 'impact'
                  ? 'Open the revised draft and choose a cited statement. Add an earlier draft to compare each use.'
                  : 'Paste your draft and choose a step. Your text stays on this device.',
              )
            : t(
                '先选原文并给出初判，再查看推导依据。稿件留在本机，回执可在下载前预览。',
                'Pick your step and record your first judgment before viewing the evidence. Your text stays on this device. Preview the receipt before saving.',
              )}
        </p>
      </div>
      <div class="spread adoption-entry">
        <section class="sheet">
          <div class="row">
            <h2>{t('LaTeX 原稿', 'LaTeX source')}</h2>
            <FileButton label={t('打开 .tex', 'Open .tex')} accept=".tex,.txt" open={load} disabled={busy} />
            {!direct && <button onClick={() => change(gapExample)}>{t('填入练习稿', 'Load practice draft')}</button>}
          </div>
          {direct && (
            <div class="pick-mode" role="group" aria-label={t('选择方式', 'Selection method')}>
              <button aria-pressed={picking} onClick={() => setMode('pick')}>
                {t('我先选原句', 'I choose first')}
              </button>
              <button aria-pressed={mode === 'pair'} onClick={() => selectMode('pair')}>
                {t('选前提和结论', 'Premise and conclusion')}
              </button>
              <button aria-pressed={mode === 'proofroles'} onClick={() => selectMode('proofroles')}>
                {t('指定公式用途', 'Assign formula roles')}
              </button>
              <button aria-pressed={mode === 'all'} onClick={() => setMode('all')}>
                {t('全部原句与建议', 'All steps and suggestions')}
              </button>
              <button aria-pressed={mode === 'lemma'} onClick={() => selectMode('lemma')}>
                {t('核对引理引用', 'Check a lemma application')}
              </button>
              <button aria-pressed={mode === 'repair'} onClick={() => selectMode('repair')}>
                {t('沿原证明找缺口', 'Trace the original proof')}
              </button>
              <button class="impact-option" aria-pressed={mode === 'impact'} onClick={() => selectMode('impact')}>
                {t('追踪引理改动', 'Trace citation impact')}
              </button>
            </div>
          )}
          <textarea
            ref={editor}
            wrap={source ? 'off' : 'soft'}
            spellcheck={false}
            aria-label={t('原稿内容', 'Source text')}
            value={source.replace(/\r\n?/gu, '\n')}
            onSelect={readSelection}
            onClick={readSelection}
            onKeyUp={e => {
              if (e.key.startsWith('Arrow') || ['Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) readSelection();
            }}
            onInput={e => change(e.currentTarget.value)}
            placeholder={
              direct
                ? t(
                    '在此粘贴原文，保留公式和必要的上下文。',
                    'Paste the original passage with its formulas and context.',
                  )
                : t(
                    '粘贴 theorem 或 lemma 及其后的 proof，也可以打开整份文件。',
                    'Paste a theorem or lemma followed by its proof, or open a full draft.',
                  )
            }
          />
          {(error || (source && !validSource)) && (
            <p role="alert">
              {t('请选择有效的 UTF-8 稿件，最多 32,000 字符。', 'Choose a valid UTF-8 file up to 32,000 characters.')}
            </p>
          )}
          {direct && mode === 'impact' && (
            <>
              <div class="row">
                <FileButton
                  label={t('打开上版稿件', 'Open earlier draft')}
                  accept=".tex,.txt,.json"
                  open={loadBaseline}
                  disabled={busy}
                />
                {validSource && !busy && (
                  <button class="plain" onClick={() => setEarlier(source)}>
                    {t('把当前稿设为上版', 'Set current draft as baseline')}
                  </button>
                )}
                {(baseline || baselineError) && (
                  <button class="plain" onClick={() => setEarlier('')}>
                    {t('移除上版稿件', 'Remove baseline')}
                  </button>
                )}
              </div>
              {baselineError && (
                <p role="alert">
                  {t(
                    '无法读取上版稿件。请选 UTF-8 原稿或上版证明意图 JSON。',
                    'Unable to read the baseline. Choose a UTF-8 draft or a proof intent JSON.',
                  )}
                </p>
              )}
              {baseline ? (
                <details class="impact-baseline">
                  <summary>{t('查看上版原文', 'View earlier draft')}</summary>
                  <pre>{baseline}</pre>
                </details>
              ) : (
                <small>
                  {t(
                    '上版可用 .tex、.txt 或证明意图 JSON。JSON 只读取原稿。',
                    'Use a .tex or .txt baseline, or the source from a proof intent JSON.',
                  )}
                </small>
              )}
              {sample &&
                ((baseline === impactOriginal && [impactSample, impactOriginal, impactShift].includes(source)) ||
                  (baseline === choicesEarlier && source === choicesSample)) && (
                  <div
                    class="pick-mode impact-examples"
                    role="group"
                    aria-label={t('试改引用条件', 'Try changing hypotheses')}
                  >
                    <button aria-pressed={source === impactOriginal} onClick={() => showImpactSample(impactOriginal)}>
                      {t('改动前', 'Original')}
                    </button>
                    <button
                      aria-pressed={source === impactSample}
                      onClick={() => showImpactSample(impactSample, 'compare')}
                    >
                      {t('收紧引理条件', 'Strengthen lemma')}
                    </button>
                    <button aria-pressed={source === impactShift} onClick={() => showImpactSample(impactShift)}>
                      {t('再收紧命题条件', 'Strengthen proposition too')}
                    </button>
                    <button
                      aria-pressed={source === choicesSample}
                      onClick={() => showImpactSample(choicesSample, 'compare')}
                    >
                      {t('换引理或恢复旧条件', 'Another lemma or an earlier premise')}
                    </button>
                  </div>
                )}
            </>
          )}
          {direct && mode === 'repair' && (
            <>
              <div class="row">
                <FileButton
                  label={t('导入上版意图', 'Import earlier intent')}
                  accept=".json"
                  open={importIntent}
                  disabled={busy}
                />
                {saved && (
                  <button
                    class="plain"
                    onClick={() => {
                      setSaved(undefined);
                      openReview(false);
                    }}
                  >
                    {t('移除上版意图', 'Remove earlier intent')}
                  </button>
                )}
                {comparison && openedReview && (
                  <button onClick={() => openReview(false)}>{t('返回版本对照', 'Back to comparison')}</button>
                )}
              </div>
              {saved && !source && (
                <p>{t('已读取上版意图。请打开或粘贴新稿。', 'Earlier intent loaded. Open or paste your new draft.')}</p>
              )}
              {intentError && (
                <p role="alert">
                  {t(
                    '意图文件无法核实。请重新选择保存证明意图时下载的 JSON。',
                    'Could not verify this intent. Choose the JSON saved with the proof.',
                  )}
                </p>
              )}
              {sample && saved && (source === relaxedSample || source === movedSample) && (
                <div class="pick-mode" role="group" aria-label={t('试改一处', 'Try an edit')}>
                  <button aria-pressed={source === movedSample} onClick={() => showIntentSample(movedSample)}>
                    {t('只移动段落', 'Move the proof')}
                  </button>
                  <button aria-pressed={source === relaxedSample} onClick={() => showIntentSample(relaxedSample)}>
                    {t('放宽端点条件', 'Include the endpoint')}
                  </button>
                </div>
              )}
            </>
          )}
          {direct && !source.trim() && (
            <div class="row quick-examples">
              <span>{t('试用示例', 'Examples')}</span>
              <button
                onClick={() => {
                  setMode('pick');
                  change(pickSample, true);
                }}
              >
                {t('同式两处', 'Repeated equation')}
              </button>
              <button
                onClick={() => {
                  setMode('pick');
                  change(questionSample, true);
                }}
              >
                {t('正推与反推', 'Converse')}
              </button>
              <button
                onClick={() => {
                  selectMode('pair');
                  change(conflictSample, true);
                }}
              >
                {t('平方与反推', 'Equal squares')}
              </button>
              <button
                onClick={() => {
                  selectMode('pair');
                  change(conditionsSample, true);
                }}
              >
                {t('逐条撤去条件', 'Remove one condition')}
              </button>
              <button
                onClick={() => {
                  selectMode('pair');
                  change(objectionSample, true);
                }}
              >
                {t('反例有疑问', 'Question a counterexample')}
              </button>
              <button
                onClick={() => {
                  selectMode('pair');
                  change(scopeSample, true);
                }}
              >
                {t('只主张正推', 'Forward claim only')}
              </button>
              <button
                onClick={() => {
                  selectMode('proofroles');
                  change(proofRoleSample, true);
                }}
              >
                {t('定义与外部引用', 'Definitions and citations')}
              </button>
              <button
                onClick={() => {
                  selectMode('lemma');
                  change(lemmaSample, true);
                }}
              >
                {t('引理的适用条件', 'Lemma hypotheses')}
              </button>
              <button
                onClick={() => {
                  selectMode('lemma');
                  change(endpointLemmaSample, true);
                }}
              >
                {t('引理的严格端点', 'Strict endpoint')}
              </button>
              <button
                onClick={() => {
                  selectMode('lemma');
                  change(conclusionSample, true);
                }}
              >
                {t('两个权重，只用一条结论', 'Two weights, one conclusion')}
              </button>
              <button
                onClick={() => {
                  selectMode('lemma');
                  change(pathSample, true);
                }}
              >
                {t('同一结论，两条证明路径', 'Two proofs of one bound')}
              </button>
              <button
                onClick={() => {
                  selectMode('repair');
                  change(repairSample, true);
                }}
              >
                {t('保留中间式，补一处引用', 'Keep the step and add a citation')}
              </button>
              <button
                onClick={() => {
                  selectMode('repair');
                  change(recheckSample, true);
                }}
              >
                {t('反例漏看了前文约定', 'A counterexample misses an earlier assumption')}
              </button>
              <button onClick={() => showImpactSample(choicesSample, 'requirements')}>
                {t('先选要求，再看修法', 'Choose requirements before repairs')}
              </button>
              <button onClick={() => showImpactSample(impactSample, 'compare')}>
                {t('比较修法，保留端点', 'Compare repairs at an endpoint')}
              </button>
              <button onClick={() => showImpactSample(impactSample)}>
                {t('引理改动影响了谁', 'Which proofs use this lemma?')}
              </button>
              <button onClick={() => showIntentSample(relaxedSample)}>
                {t('改稿后核对端点', 'Recheck an endpoint after editing')}
              </button>
              <button onClick={() => change(samplePaper('mesh'), true)}>{t('梯形公式', 'Trapezoidal rule')}</button>
              <button onClick={() => change(chainSample, true)}>{t('等式链', 'Equality chain')}</button>
              <button onClick={() => change(groupSample, true)}>{t('成组确认', 'Formula roles')}</button>
              <button onClick={() => change(challengeSample, true)}>{t('补充条件', 'Add assumptions')}</button>
              <button onClick={() => change(conflictSample, true)}>{t('前提冲突', 'Conflicting premise')}</button>
              <button onClick={() => change(gapExample, true)}>{t('线性证明', 'Linear proof')}</button>
            </div>
          )}
          {direct && source.trim() && (
            <button class="plain" onClick={() => change('')}>
              {t('清空输入', 'Clear input')}
            </button>
          )}
          {!direct && (
            <p class="fine">
              {t(
                '每段最多三个实变量。请用 Then、则或 \\implies 标出结论。只检查线性比较式和本段引用。',
                'Use up to three real variables per proof. Introduce the goal with Then, 则 or \\implies. Checks cover linear claims and local references.',
              )}
            </p>
          )}
          {(!direct || mode === 'repair') && validSource && doc.passages.length > 1 && (
            <label>
              {t('选择证明', 'Choose proof')}
              <select
                aria-label={t('选择证明', 'Choose proof')}
                value={which}
                onChange={e => {
                  const n = Number(e.currentTarget.value);
                  selectProof(n);
                  setSaved(undefined);
                  openReview(false);
                  choose(0);
                  decide(undefined);
                  scrollToLine(doc.passages[n]!.blocks[n]!.line);
                }}
              >
                {doc.passages.map((p, i) => {
                  const b = p.blocks[i]!;
                  return (
                    <option key={i} value={i}>
                      L{b.line} · {b.kind} {b.title}
                    </option>
                  );
                })}
              </select>
            </label>
          )}
          {!direct && validSource && !!options.length && (
            <label>
              {t('要核对的原句', 'Select the step')}
              <select
                aria-label={t('要核对的原句', 'Select the step')}
                value={line}
                onChange={e => {
                  const id = Number(e.currentTarget.value);
                  choose(id);
                  decide(undefined);
                  scrollToLine(options.find(o => o.step === id)!.at.line);
                }}
              >
                <option value={0} disabled>
                  {t('选择一句', 'Choose a step')}
                </option>
                {options.map(o => (
                  <option key={o.step} value={o.step}>
                    {locationText(o.at)} · {o.text}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!direct && validSource && !options.length && (
            <>
              <p>
                {t(
                  '这段原稿没有可选的线性证明步骤。可以按整段记录试用，也可切换到公式核对。',
                  'No linear proof step is available here. Record the whole passage or switch to formula review.',
                )}
              </p>
              <button onClick={switchMode}>{t('用这份原稿查公式', 'Check formulas in this draft')}</button>
            </>
          )}
        </section>
        {direct && mode === 'impact' && !busy ? (
          <CitationImpactReview
            key={JSON.stringify([source, baseline, comparisonMode])}
            compare={comparisonMode}
            source={validSource && !error && !baselineError ? source : ''}
            baseline={baseline}
            t={t}
            locate={locateFormula}
          />
        ) : comparison && !openedReview ? (
          <ProofIntentReview t={t} view={comparison} locate={locateFormula} open={() => openReview(true)} />
        ) : direct && mode === 'repair' && !busy ? (
          <ChainRepairReview
            restored={
              openedReview && comparison?.which === which ? (comparison.choice ?? comparison.checkpoints) : undefined
            }
            openLemma={() => selectMode('lemma')}
            key={String(openedReview) + String(sample) + which + ':' + source}
            t={t}
            passage={validSource ? doc.passages[which] : undefined}
            example={sample}
            locate={locateFormula}
            seen={markPreview}
          />
        ) : direct && (mode === 'proofroles' || mode === 'lemma') && !busy ? (
          <ProofRolesReview
            lemmaMode={mode === 'lemma'}
            key={String(sample) + source}
            t={t}
            source={validSource ? source : ''}
            example={sample}
            range={range}
            locate={locateFormula}
            seen={markPreview}
          />
        ) : direct && mode === 'pair' && !busy ? (
          <PairReview
            key={source}
            t={t}
            source={validSource ? source : ''}
            range={range}
            example={sample}
            locate={locateFormula}
            seen={markPreview}
          />
        ) : direct && picking && !busy ? (
          <PickPanel
            key={source}
            t={t}
            source={validSource ? source : ''}
            doc={doc}
            range={range}
            pick={pick}
            change={value => {
              setPick(value);
              setRange(undefined);
            }}
            open={view}
            locate={locateFormula}
            previouslyShown={shown.current}
            example={sample}
          />
        ) : direct ? (
          <QuickChoices
            source={validSource ? source : ''}
            doc={doc}
            busy={busy}
            t={t}
            open={view}
            locate={locateFormula}
          />
        ) : (
          <section class="sheet">
            <h2>{t('查看依据前', 'Before seeing the evidence')}</h2>
            <Select
              label={t('你原本打算怎么处理？', 'Your initial judgment')}
              choices={decisions}
              value={before}
              change={decide}
              placeholder={t('选择初判', 'Choose a judgment')}
              t={t}
            />
            <div class="adoption-pair">
              <label>
                {t('面向读者', 'Audience')}
                <select value={audience} onChange={e => setLevel(e.currentTarget.value as Visit['audience'])}>
                  {audiences.map(a => (
                    <option key={a} value={a}>
                      {audienceName(a, t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('平常用时（分钟，可选）', 'Usual minutes (optional)')}
                <input
                  inputMode="decimal"
                  value={usual}
                  onInput={e => setUsual(e.currentTarget.value)}
                  placeholder={t('同类问题', 'Similar task')}
                />
              </label>
            </div>
            {!validTime && (
              <p role="alert">{t('填写大于零的分钟数，或清空。', 'Enter positive minutes or leave blank.')}</p>
            )}
            <div class="adoption-pair">
              <label>
                {t('试用编号', 'Study code')}
                <select
                  aria-label={t('试用编号', 'Study code')}
                  value={code}
                  onChange={e => {
                    identify(e.currentTarget.value as Visit['code']);
                    confirm(false);
                  }}
                >
                  <option value="demo">{t('练习', 'Practice')}</option>
                  {codes.map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <Select
                label={t('这次来意', 'Visit type')}
                choices={activityLabels}
                value={activity}
                change={setActivity}
                t={t}
              />
            </div>
            {practice ? (
              <p class="fine">
                {example
                  ? t('示例自动计为练习。', 'Examples always count as practice.')
                  : seen
                    ? t(
                        '已查看这条命题的依据，本次按练习记录。',
                        'You already saw evidence for this statement. This visit counts as practice.',
                      )
                    : t('无试用编号时，可直接练习。', 'Use practice without a study code.')}
              </p>
            ) : (
              <label class="adoption-confirm">
                <input type="checkbox" checked={own} onChange={e => confirm(e.currentTarget.checked)} />
                {t('这是我的稿件，编号由组织者提供。', 'This is my draft and I received this code from the organizer.')}
              </label>
            )}
            <button class="primary" disabled={!ready} onClick={start}>
              {t('固定初判并复核', 'Lock judgment and review')}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

function Check({ setup, t, finish }: Lang & { setup: Setup; finish: (r: TrialResult) => void }) {
  const { original, which, line, audience } = setup;
  const [version, setVersion] = useState<Version>();
  const [firstMs, setFirst] = useState<number | null>(null);
  const [error, warn] = useState(false);
  const clock = useReviewClock();
  const doc = useMemo(() => readTex(original, which), [original, which]);
  const initial = doc.reading;
  const current = useMemo(
    () => (version && version.source !== original ? readTex(version.source, which).reading : initial),
    [initial, version, original, which],
  );
  const target = useMemo(() => current && stepOptions(current).find(o => o.step === line), [current, line]);
  const edited = !!version && version.source !== original;
  const author = { audience, entries: version ? [version.decision] : [] };
  const respond: Respond = (action, kind, id, at, source = original) => {
    if (id !== line || !clock.display.running) return;
    if (firstMs === null) setFirst(Math.round(clock.read().seconds * 1000));
    if (action === 'restore') setVersion(undefined);
    else setVersion({ source, decision: authorDecision(action, kind, which, id, at, audience) });
  };
  function stop(after: Visit['after']) {
    const activeMs = Math.round(clock.stop().seconds * 1000);
    const record = visitRecord.safeParse({
      version: adoptionVersion,
      type: 'visit',
      code: setup.code,
      session: crypto.randomUUID(),
      started: setup.started,
      ended: Date.now(),
      activeMs,
      decisionMs: firstMs,
      activity: setup.activity,
      before: setup.before,
      usualMs: setup.usualMs,
      audience,
      ...classify(initial, line),
      action: decisionAction(version?.decision),
      after,
      fits: 'unknown',
      explains: 'unknown',
      assisted: 'unknown',
      willing: 'unknown',
    });
    if (!record.success) {
      warn(true);
      return;
    }
    finish({ original, which, version, visit: record.data });
  }
  const running = clock.display.running;
  return (
    <>
      <div class="row">
        <h1>{t('核对原句', 'Review your step')}</h1>
        <span>
          {setup.code} · {audienceName(audience, t)} · {t('初判', 'Before')} {t(...decisions[setup.before])}
        </span>
        <button class="plain" onClick={running ? clock.stop : clock.resume}>
          {running ? t('暂停计时', 'Pause') : t('继续计时', 'Resume')} · {Math.floor(clock.display.seconds)}{' '}
          {t('秒', 's')}
        </button>
      </div>
      {error && (
        <p role="alert">{t('设备时间异常。请核对时钟后继续。', 'Check your device clock before continuing.')}</p>
      )}
      {/* Keep the source pane measurable while the foreground clock starts. */}
      <div class={running ? undefined : 'adoption-paused'}>
        {version && (
          <div class="row paper adoption-outcome">
            <strong>{actionName(version.decision.action, t)}</strong>
            {edited && current && <span>{outcome(current, t)}</span>}
            <button onClick={() => setVersion(undefined)}>{t('撤回操作', 'Undo action')}</button>
          </div>
        )}
        {current ? (
          <PassageReview
            pinned
            r={current}
            target={target}
            key={version?.decision.action ?? 'start'}
            t={t}
            author={author}
            respond={edited ? undefined : respond}
          />
        ) : (
          doc.issue && (
            <section class="sheet tex-manual">
              <h2>
                {t('待人工核对', 'Manual review')} · {locationText(doc.issue.at)}
              </h2>
              <p>{explainIssue(doc.issue.reason, t)}</p>
            </section>
          )
        )}
        <section class="paper adoption-outcome">
          <h2>{t('现在怎样处理原句？', 'Your judgment on the original step')}</h2>
          <div class="row">
            {(Object.keys(decisions) as Visit['before'][]).map(k => (
              <button key={k} onClick={() => stop(k)}>
                {t(...decisions[k])}
              </button>
            ))}
            <button class="plain" onClick={() => stop(null)}>
              {t('中途结束', 'Stop early')}
            </button>
          </div>
          <p class="fine">
            {t(
              '选定后停止计时。下一页可以保存稿件和回执。',
              'Choosing stops the clock. Save the draft and receipt on the next page.',
            )}
          </p>
        </section>
      </div>
      {!running && <p>{t('计时已暂停。点「继续计时」返回原句。', 'Paused. Choose Resume to return to the step.')}</p>}
    </>
  );
}

function Receipt({ t, item }: Lang & { item: Feedback }) {
  const name = item.type === 'visit' ? 'Visit' : 'Follow';
  return (
    <div class="paper adoption-outcome">
      <h2>
        {item.code === 'demo' ? t('练习回执', 'Practice receipt') : t('试用回执', 'Study receipt')} · {item.code}
      </h2>
      <p>
        {t(
          '只需交回这份回执。内含编号、随机会话标识、时间和选项。',
          'Only this receipt is for return. It contains a code, random session ID, times and choices.',
        )}
      </p>
      <details>
        <summary>{t('预览回执内容', 'Preview receipt')}</summary>
        <pre>{json(item)}</pre>
      </details>
      <button class="primary" onClick={() => save(name + '-' + item.code + '.json', json(item))}>
        {item.type === 'visit' ? t('下载试用回执', 'Save visit receipt') : t('下载对照回执', 'Save follow-up receipt')}
      </button>
    </div>
  );
}
function Answer({ result, t, complete }: Lang & { result: TrialResult; complete: (r: TrialResult) => void }) {
  const [visit, update] = useState(result.visit);
  type Question = 'fits' | 'explains' | 'assisted' | 'willing';
  const questions: Record<Question, Words> = {
    fits: ['工具读对了你的意思吗？', 'Did the tool read your intent correctly?'],
    explains: ['你能独立说明这一步的依据或错误吗？', 'Can you explain the step or the error yourself?'],
    assisted: ['有人指导你完成这次核对吗？', 'Did anyone guide this review?'],
    willing: ['你愿意在下一篇稿件上再用吗？', 'Would you use it on your next manuscript?'],
  };
  return (
    <section class="sheet">
      <h1>{t('回顾这次核对', 'Reflect on the review')}</h1>
      <p>
        {t('初判与复核后', 'Before and after')} · {t(...decisions[visit.before])} → {t(...decisions[visit.after!])}　
        {seconds(visit.activeMs)} {t('秒', 's')}
      </p>
      <div class="adoption-pair">
        {(Object.keys(questions) as Question[]).map(k => (
          <Select
            key={k}
            label={t(...questions[k])}
            choices={answers}
            value={visit[k]}
            change={value => update({ ...visit, [k]: value })}
            t={t}
          />
        ))}
      </div>
      <button class="primary" onClick={() => complete({ ...result, visit: visitRecord.parse(visit) })}>
        {t('生成本地回执', 'Create local receipt')}
      </button>
    </section>
  );
}
function Downloads({
  result,
  t,
  restart,
  follow,
}: Lang & { result: TrialResult; restart: () => void; follow: () => void }) {
  const { visit, original, version, which } = result;
  const [busy, wait] = useState(false);
  const [error, warn] = useState(false);
  const source = version?.source ?? original;
  const r = useMemo(() => readTex(source, which).reading, [source, which]);
  async function ticket() {
    wait(true);
    warn(false);
    try {
      save('Local-' + visit.code + '.json', json(await makeTicket(result)));
    } catch {
      warn(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div class="intro">
        <h1>{t('保存本次核对', 'Save this review')}</h1>
        <p>
          {visit.after === null
            ? t('中途结束', 'Stopped early')
            : t(...decisions[visit.before]) + ' → ' + t(...decisions[visit.after])}{' '}
          · {visit.action === 'none' ? t('未保留操作', 'No action kept') : actionName(visit.action, t)} ·{' '}
          {seconds(visit.activeMs)} {t('秒', 's')}
        </p>
      </div>
      <div class="spread">
        <Receipt item={visit} t={t} />
        <section class="sheet">
          <h2>{t('作者留存', 'Keep on your device')}</h2>
          <div class="row">
            <button onClick={() => save('Original.tex', original)}>{t('下载原稿', 'Save original')}</button>
            {isEdit(visit) && (
              <button onClick={() => save('Revised.tex', source)}>{t('下载修订稿', 'Save revision')}</button>
            )}
            {r && (
              <>
                <button
                  onClick={() =>
                    save(
                      'Review.md',
                      texReport(r, t, { audience: visit.audience, entries: version ? [version.decision] : [] }),
                    )
                  }
                >
                  {t('下载本段报告', 'Save passage report')}
                </button>
                <button onClick={() => save('Review.lean', texCertificate(r))}>
                  {t('下载 Lean 文件', 'Save Lean file')}
                </button>
              </>
            )}
          </div>
          {visit.after !== null && isEvaluated(visit) && (
            <>
              <p>
                {t(
                  '留存对照文件。下一版写好后，在本页选择「对照下一版」，用它和新稿核对。文件含原稿和修订稿的摘要，仅供自己使用。',
                  'Save the comparison file. When you have a later draft, use Compare a later draft with this file. Keep its source and revision digests private.',
                )}
              </p>
              <button onClick={ticket} disabled={busy}>
                {t('下载本地对照文件', 'Save local comparison file')}
              </button>
              {error && (
                <p role="alert">
                  {t(
                    '生成失败。请检查浏览器的本地摘要支持。',
                    'Could not create the file. Check local digest support.',
                  )}
                </p>
              )}
            </>
          )}
        </section>
      </div>
      <div class="row adoption-outcome">
        <button disabled={busy} onClick={restart}>
          {t('开始另一次核对', 'Review another step')}
        </button>
        <button disabled={busy} onClick={follow}>
          {t('对照下一版', 'Compare a later draft')}
        </button>
      </div>
    </>
  );
}
const matches: Record<Follow['match'], Words> = {
  copy: ['与上次保存的稿件相同，尚未观察到新版', 'Same saved file. No later version observed.'],
  original: ['与原稿相同，尚未观察到新版', 'Identical to the original. No later version observed.'],
  retained: ['稿件已有变化，所选证明与修订稿逐字一致', 'The file changed. The selected proof matches the revision.'],
  reverted: ['稿件已有变化，所选证明与原稿逐字一致', 'The file changed. The selected proof matches the original.'],
  changed: ['证明文字有变化，需作者确认改动是否保留', 'The proof text changed. Check which edits survived.'],
  missing: ['未找到可读取的相同命题', 'Could not find a readable matching statement.'],
  ambiguous: ['出现重复命题，无法唯一定位', 'Repeated statement. Cannot identify a unique proof.'],
  unchanged: ['稿件已有变化，所选证明与上次一致', 'The file changed. The selected proof is unchanged.'],
};
function Later({ t, restart }: Lang & { restart: () => void }) {
  const [ticket, setTicket] = useState<LocalTicket>();
  const [draft, read] = useState('');
  const [match, setMatch] = useState<Follow['match']>();
  const [fileName, name] = useState('');
  const [result, complete] = useState<Follow>();
  const [compiled, compile] = useState<Follow['compiled']>('unknown');
  const [kept, retain] = useState<Follow['kept']>('unknown');
  const [repeated, repeat] = useState<Follow['repeated']>('unknown');
  const [busy, wait] = useState(false);
  const [error, warn] = useState<Words>();
  const [confirmed, confirm] = useState(false);
  async function open(file: File, kind: 'ticket' | 'draft') {
    wait(true);
    warn(undefined);
    setMatch(undefined);
    confirm(false);
    compile('unknown');
    retain('unknown');
    repeat('unknown');
    try {
      let key = ticket,
        text = draft;
      if (kind === 'ticket') {
        setTicket(undefined);
        if (file.size > 16384) throw Error();
        key = localTicket.parse(JSON.parse(await file.text()));
        setTicket(key);
      } else {
        read('');
        name('');
        text = await readDraft(file);
        read(text);
        name(file.name);
      }
      if (key && text) setMatch(await compareDraft(key, text));
    } catch {
      warn(
        kind === 'ticket'
          ? ['请使用上次下载的 Local 文件。', 'Choose the saved Local file.']
          : ['请核对 UTF-8 稿件和浏览器的摘要支持。', 'Check the UTF-8 draft and local digest support.'],
      );
    } finally {
      wait(false);
    }
  }
  function finish() {
    if (!ticket || !match || !confirmed) return;
    const v = ticket.visit;
    const row = followRecord.parse({
      version: adoptionVersion,
      type: 'follow',
      session: v.session,
      code: v.code,
      match,
      observed: Date.now(),
      compiled,
      kept,
      repeated,
    });
    if (compatible(v, row)) complete(row);
    else warn(['请核对设备时间，需晚于上次试用。', 'Check the device clock. A follow-up must come after the visit.']);
  }
  return (
    <>
      <div class="intro">
        <div class="row">
          <h1>{t('对照下一版', 'Compare a later draft')}</h1>
          <button class="plain" disabled={busy} onClick={restart}>
            {t('回到试用页', 'Start page')}
          </button>
        </div>
        <p>
          {t(
            '选择上次保存的 Local 文件和后续稿件。按命题原文定位。文件只改空白或注释时视为同版。证明正文逐字比较，统一换行。',
            'Choose the saved Local file and your later draft. Only whitespace or comment changes count as the same file. Proof text must match exactly after line ending normalization.',
          )}
        </p>
      </div>
      {result ? (
        <Receipt t={t} item={result} />
      ) : (
        <section class="sheet">
          <div class="adoption-pair">
            <div class="row">
              <FileButton
                label={t('打开本地对照文件', 'Open Local file')}
                accept=".json"
                disabled={busy}
                open={file => open(file, 'ticket')}
              />
              <span>{ticket?.visit.code}</span>
            </div>
            <div class="row">
              <FileButton
                label={t('打开下一版 .tex', 'Open later .tex')}
                accept=".tex,.txt"
                disabled={busy}
                open={file => open(file, 'draft')}
              />
              <span>{fileName}</span>
            </div>
          </div>
          {error && <p role="alert">{t(...error)}</p>}
          {match && ticket && (
            <>
              <p class="paper" role="status">
                {t(...matches[match])}
              </p>
              <div class="adoption-pair">
                <Select
                  label={t('这份稿件在原项目编译通过了吗？', 'Did this draft compile in your project?')}
                  choices={answers}
                  value={compiled}
                  change={compile}
                  t={t}
                />
                {isEdit(ticket.visit) && (
                  <Select
                    label={t('你保留了这次改动的实质内容吗？', 'Did you keep the substance of this edit?')}
                    choices={answers}
                    value={kept}
                    change={retain}
                    t={t}
                  />
                )}
                {ticket.visit.action === 'intentional' && (
                  <Select
                    label={t('省略的地方再次受到打扰吗？', 'Were you bothered again about this omission?')}
                    choices={answers}
                    value={repeated}
                    change={repeat}
                    t={t}
                  />
                )}
              </div>
              <label class="adoption-confirm">
                <input type="checkbox" checked={confirmed} onChange={e => confirm(e.currentTarget.checked)} />
                {t('这是同一工作的后续版本。', 'This is a later version of the same work.')}
              </label>
              <button disabled={!confirmed || busy} class="primary" onClick={finish}>
                {t('生成对照回执', 'Create follow-up receipt')}
              </button>
            </>
          )}
        </section>
      )}
    </>
  );
}
export function AdoptionStudy({ t, quick = false }: Lang & { quick?: boolean }) {
  const [setup, begin] = useState<Setup>();
  const [result, setResult] = useState<TrialResult>();
  const [stage, show] = useState<'entry' | 'check' | 'answer' | 'save' | 'later'>('entry');
  function move(to: typeof stage) {
    if (to === 'entry' || to === 'later') {
      begin(undefined);
      setResult(undefined);
    }
    show(to);
    window.scrollTo(0, 0);
  }
  const restart = () => move('entry');
  const follow = () => move('later');
  if (stage === 'entry')
    return (
      <Entry
        t={t}
        quick={quick}
        begin={data => {
          begin(data);
          move('check');
        }}
        follow={follow}
      />
    );
  return (
    <div class="fixed-mesh assumption-review argument-review tex-proof adoption">
      {stage === 'check' && setup && (
        <Check
          t={t}
          setup={setup}
          finish={v => {
            setResult(v);
            move(v.visit.after === null ? 'save' : 'answer');
          }}
        />
      )}
      {stage === 'answer' && result && (
        <Answer
          t={t}
          result={result}
          complete={v => {
            setResult(v);
            move('save');
          }}
        />
      )}
      {stage === 'save' && result && <Downloads t={t} result={result} restart={restart} follow={follow} />}
      {stage === 'later' && <Later t={t} restart={restart} />}
    </div>
  );
}

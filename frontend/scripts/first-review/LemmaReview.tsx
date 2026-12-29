import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { PathPreferencePicker, ProofPathReview } from './ProofPathReview';
import { setPreference, pathNote } from './proofPaths';
import { ConclusionPicker, ConclusionPlan, ConclusionProofs } from './ConclusionReview';
import type { LemmaAction } from './lemmaConclusions';
import {
  applicationDetails,
  applicationHeading,
  checkLemma,
  conditionLines,
  conditionTitle,
  lemmaRecord,
  lemmaReport,
  mappingText,
  matchText,
  type Application,
  type LemmaSelection,
} from './lemmaApplication';
import {
  citationContext,
  conclusionSample,
  pathSample,
  lemmaCatalog,
  lemmaSample,
  endpointLemmaSample,
  preferredCitation,
  readLemma,
  type CitationContext,
  type Lemma,
} from './lemmaSource';
import type { RoleAssignments } from './proofRoles';
import { sourceLabel } from './selectedConditions';
import type { Clause } from './stepPair';
import type { Feedback } from './stepQuestion';
import { locationText, type Origin } from './texProof';

type Actions = {
  t: Translate;
  locate: (at: Origin) => void;
  seen: () => void;
  picks: RoleAssignments;
  example: boolean;
};
type PathHandler = (use?: number[]) => void;
function Evidence({
  r,
  t,
  previous,
  selectPath,
}: {
  r: Application;
  t: Translate;
  previous?: Application;
  selectPath?: PathHandler;
}) {
  return (
    <div class="lemma-evidence">
      <h3 role="status">{applicationHeading(r, t)}</h3>
      <ProofPathReview r={r} t={t} previous={previous} choose={selectPath} />
      <ConclusionProofs r={r} t={t} />
      {r.path && !r.focus && <strong>{t('引用原引理的全部假设', 'All hypotheses for the citation')}</strong>}
      {!r.focus && !r.path && r.status !== 'ready' && r.local.status === 'valid' && (
        <p>
          {t(
            '本行可由所选本段条件直接推出。请另查这处引用。',
            'This line follows independently from the selected local assumptions. Review the citation separately.',
          )}
        </p>
      )}
      {r.conditions.map((c, i) => (
        <div key={i} class={'pair-direction ' + (c.status === 'met' ? 'valid' : 'false')}>
          <strong>
            {conditionTitle(c.status, t)} · {locationText(c.site.at)}
          </strong>
          <div class="lemma-formula">
            {c.site.term.text} ↦ {c.term.text}
          </div>
          {conditionLines(c, t).map((s, n) => (
            <div key={n}>{s}</div>
          ))}
        </div>
      ))}
      {applicationDetails(r, t).map((d, i) => (
        <details
          key={i}
          open={
            i === 0 ||
            (!r.focus && !r.path && i === 1 && r.local.status === 'valid' && r.status !== 'ready') ||
            (i === (r.focus || r.path ? 1 : 2) && r.source.status !== 'valid')
          }
        >
          <summary>
            {d.title} · {d.result}
          </summary>
          {d.lines.map((line, n) => (
            <div key={n}>{line}</div>
          ))}
        </details>
      ))}
    </div>
  );
}
type CheckedInput = { input: LemmaSelection; action?: LemmaAction };
type AnswerProps = {
  r: Application;
  previous?: Application;
  t: Translate;
  action?: LemmaAction;
  previousAction?: LemmaAction;
  choose: (action?: LemmaAction) => void;
  selectPath: PathHandler;
};
function Answer({ r, previous, t, action, previousAction, choose, selectPath }: AnswerProps) {
  const [feedback, setFeedback] = useState<Feedback>();
  const record = JSON.stringify(lemmaRecord(r, previous, feedback, action, previousAction), null, 2) + '\n';
  return (
    <div class="pair-answer pair-evidence">
      <Evidence r={r} t={t} previous={previous} selectPath={selectPath} />
      <ConclusionPlan
        r={r}
        t={t}
        action={action}
        choose={v => {
          setFeedback(undefined);
          choose(v);
        }}
      />
      {previous && (
        <details>
          <summary>{t('对照上次引用核对', 'Compare the previous application')}</summary>
          <p>{mappingText(previous)}</p>
          {previous.selected.map(c => (
            <div key={c.at.start}>{sourceLabel(c)}</div>
          ))}
          <Evidence r={previous} t={t} />
          <ConclusionPlan r={previous} t={t} action={previousAction} />
        </details>
      )}
      <button onClick={() => save('Lemma.md', lemmaReport(r, previous, t, action, previousAction))}>
        {t('下载引用核对报告（含原文）', 'Save application report with source')}
      </button>
      <details>
        <summary>{t('预览引用反馈', 'Preview application feedback')}</summary>
        <label class="question-select">
          {t('这次引用核对符合原意吗？（选填）', 'Does this match the intended application? (optional)')}
          <select
            value={feedback ?? ''}
            onChange={e => setFeedback((e.currentTarget.value || undefined) as Feedback | undefined)}
          >
            <option value="">{t('暂不评价', 'Leave blank')}</option>
            <option value="yes">{t('符合', 'Yes')}</option>
            <option value="partly">{t('部分符合', 'Partly')}</option>
            <option value="no">{t('需要再改', 'No')}</option>
          </select>
        </label>
        <p class="fine">
          {t(
            '记录位置、来源类别、匹配方式、变量数、对应是否改变、判断和评价。',
            'Records locations, source type, match method, parameter count, whether the mapping changed, verdicts and rating.',
          )}
        </p>
        {(r.focus || previous?.focus) && (
          <p class="fine">
            {t(
              '另记所选结论、充分组合的序号和处理意向。',
              'Also records the conclusion number, sufficient groups by index and your plan.',
            )}
          </p>
        )}
        {(r.path || previous?.path) && (
          <p class="fine">
            {t(
              '路径记录包含条件偏好、方案序号、强弱关系和处理意向。',
              'Path data includes preferences, option numbers, strength relations and your plan.',
            )}
          </p>
        )}
        <pre>{record}</pre>
        <button onClick={() => save('Lemma.json', record)}>{t('下载引用反馈', 'Save application feedback')}</button>
      </details>
    </div>
  );
}

type FormProps = Actions & { context: CitationContext; lemma: Lemma; excerpt: string; manual?: number };
function ApplicationForm({ context, lemma, excerpt, manual, picks, example, t, locate, seen }: FormProps) {
  const available = [...context.parent, ...context.local];
  const [input, edit] = useState<LemmaSelection>(() => {
    const paths = example && context.source === pathSample && !excerpt.trim();
    const useFirst =
      (paths || (example && context.source === conclusionSample && !excerpt.trim())) && lemma.results.length === 2;
    const initial: Record<string, string> = useFirst
      ? { s: 't' }
      : example && (context.source === lemmaSample || context.source === endpointLemmaSample) && !excerpt.trim()
        ? { u: 'x', v: 'y' }
        : {};
    const mapping = Object.fromEntries(lemma.names.map(name => [name, initial[name] ?? name]));
    const assumptions = available
      .filter(c => (picks[c.at.start] ? picks[c.at.start] === 'given' : context.parent.includes(c)))
      .map(c => c.at.start);
    return {
      assumptions,
      mapping,
      excerpt,
      manual,
      conclusion: useFirst ? 0 : undefined,
      path: paths ? {} : undefined,
    };
  });
  const [last, setLast] = useState<CheckedInput>();
  const [previous, setPrevious] = useState<CheckedInput>();
  const checked = last?.input;
  const earlier = previous?.input;
  const [error, warn] = useState(false);
  const issue = error ? checkLemma(context, input, t) : undefined;
  const result = useMemo(() => checked && checkLemma(context, checked, t), [context, checked, t]);
  const old = useMemo(() => earlier && checkLemma(context, earlier, t), [context, earlier, t]);
  function change(next: LemmaSelection) {
    warn(false);
    if (next !== checked && next.path?.use) next = { ...next, path: { ...next.path, use: undefined } };
    edit(next);
  }
  function selectPath(use?: number[]) {
    if (!last || !input.path) return;
    const next = { ...input, path: { ...input.path, use } };
    edit(next);
    setPrevious(last);
    setLast({ input: next, action: last.action });
  }
  function run() {
    const r = checkLemma(context, input, t);
    if (typeof r === 'string') {
      warn(true);
      return;
    }
    seen();
    warn(false);
    setPrevious(last);
    setLast({ input });
  }
  return (
    <>
      <div class="condition-trial lemma-quote">
        <strong>
          {matchText(lemma.match, t)} · {lemma.external ? t('摘录', 'Excerpt') : t('原稿', 'Draft')}{' '}
          {locationText(lemma.at)}
        </strong>
        <div>{lemma.quote}</div>
        {!lemma.external && (
          <button class="plain" onClick={() => locate(lemma.at)}>
            {t('定位引理', 'Locate statement')}
          </button>
        )}
      </div>
      <ConclusionPicker
        lemma={lemma}
        value={input.conclusion}
        onPick={conclusion => change({ ...input, conclusion })}
        t={t}
      />
      {lemma.names.length > 0 && (
        <fieldset class="lemma-fields">
          <legend>{t('符号对应 · 引理 → 本文', 'Variables · lemma → draft')}</legend>
          <div class="row">
            {lemma.names.map(name => (
              <label key={name}>
                {name} →
                <select
                  aria-label={t('引理变量 ', 'Lemma variable ') + name}
                  value={input.mapping[name]}
                  onChange={e => change({ ...input, mapping: { ...input.mapping, [name]: e.currentTarget.value } })}
                >
                  {Array.from('abcdefghijklmnopqrstuvwxyz', c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset class="lemma-fields">
        <legend>{t('本行之前可用的条件', 'Assumptions available before this line')}</legend>
        <p class="fine">
          {t(
            '勾选的公式按已知条件使用。请确认每条都适用于这里。',
            'Checked formulas are taken as assumptions. Confirm that each applies here.',
          )}
        </p>
        {context.partial && (
          <p>
            {t('题设只读出一部分，请对照原稿核实条件。', 'Some hypotheses could not be read. Check the statement.')}
          </p>
        )}
        {!available.length && <p>{t('没有可选的前文公式。', 'No earlier formulas available.')}</p>}
        <label class="path-mode">
          <input
            type="checkbox"
            checked={!!input.path}
            onChange={e => change({ ...input, path: e.currentTarget.checked ? {} : undefined })}
          />
          {t('选择本行的证明路径', 'Choose a proof path for this line')}
        </label>
        {input.path && <p class="fine">{pathNote(t)}</p>}
        <div class="lemma-options">
          {available.map(c => {
            const start = c.at.start,
              checked = input.assumptions.includes(start);
            return (
              <div class="lemma-option" key={start}>
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    aria-label={t('采用 ', 'Use ') + locationText(c.at)}
                    onChange={() =>
                      change({
                        ...input,
                        path: checked && input.path ? setPreference(input.path, start, 'normal') : input.path,
                        assumptions: checked
                          ? input.assumptions.filter(a => a !== start)
                          : [...input.assumptions, start],
                      })
                    }
                  />
                  {sourceLabel(c)}
                </label>
                {checked && input.path && (
                  <PathPreferencePicker
                    at={c.at}
                    value={input.path}
                    t={t}
                    change={mode => change({ ...input, path: setPreference(input.path!, start, mode) })}
                  />
                )}
                <button class="plain" onClick={() => locate(c.at)}>
                  {t('定位 ', 'Locate ') + locationText(c.at)}
                </button>
              </div>
            );
          })}
        </div>
      </fieldset>
      <p class="fine">
        {t(
          '按实数线性公式核对。出处、版本和文字条件请另行确认。',
          'Checks real linear comparisons. Confirm the source, edition and prose conditions separately.',
        )}
      </p>
      <div class="row pair-run">
        <button class="primary" disabled={checked === input} onClick={run}>
          {last ? t('重新核对引用', 'Recheck application') : t('逐条核对引理假设', 'Check lemma hypotheses')}
        </button>
        {checked && checked !== input && (
          <button onClick={() => change(checked)}>{t('撤销改选', 'Cancel changes')}</button>
        )}
        {last && checked === input && previous && (
          <button
            onClick={() => {
              edit(previous.input);
              setLast(previous);
              setPrevious(last);
            }}
          >
            {checked.path || previous.input.path
              ? t('恢复上次路径和条件', 'Restore preceding path and assumptions')
              : lemma.results.length > 1
                ? t('恢复上次结论、对应和条件', 'Restore conclusion, mapping and assumptions')
                : t('恢复上次对应和条件', 'Restore mapping and assumptions')}
          </button>
        )}
      </div>
      {typeof issue === 'string' && <p role="alert">{issue}</p>}
      {checked === input && result && typeof result !== 'string' && (
        <Answer
          key={JSON.stringify([input.mapping, input.assumptions, input.conclusion, input.path])}
          selectPath={selectPath}
          action={last?.action}
          previousAction={previous?.action}
          choose={action => setLast({ input, action })}
          r={result}
          previous={typeof old === 'string' ? undefined : old}
          t={t}
        />
      )}
    </>
  );
}
function StatementPicker({ context, ...actions }: Actions & { context: CitationContext }) {
  const { t, locate } = actions;
  const [excerpt, paste] = useState('');
  const [manual, choose] = useState<number>();
  const catalog = lemmaCatalog(context, excerpt);
  const lemma = readLemma(context, excerpt, manual);
  const ref = context.refs[0];
  return (
    <>
      <div class="row lemma-links">
        <button class="plain" onClick={() => locate(context.goal.at)}>
          {t('定位本行 ', 'Locate line ') + locationText(context.goal.at)}
        </button>
        {ref && (
          <button class="plain" onClick={() => locate(ref.at)}>
            {t('定位引用 ', 'Locate citation ') + ref.text}
          </button>
        )}
      </div>
      <details open={!!excerpt || !context.blocks?.length}>
        <summary>{t('粘贴外部引理原文', 'Paste an external statement')}</summary>
        <textarea
          aria-label={t('引理原文', 'Lemma statement')}
          value={excerpt}
          spellcheck={false}
          placeholder={'Lemma 3.2. If $u+v \\le 5$ and $v>2$, then $u \\le 3$.'}
          onInput={e => {
            paste(e.currentTarget.value);
            choose(undefined);
          }}
        />
        <p class="fine">
          {t(
            '保留所引编号或标签。清空摘录可恢复在本稿查找。',
            'Keep the cited number or label. Clear the excerpt to search this draft again.',
          )}
        </p>
      </details>
      {!catalog.selected && catalog.options.length > 0 && (
        <label class="question-select">
          {t('指定引理原文', 'Select a statement')}
          <select
            value={manual ?? ''}
            onChange={e => choose(e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value))}
          >
            <option value="">{t('请按原文选择', 'Choose from source')}</option>
            {catalog.options.map(o => (
              <option key={o.at.start} value={o.at.start}>
                {locationText(o.at)} ·{' '}
                {o.label || o.title || (excerpt || context.source).slice(o.body, o.limit).trim().slice(0, 56)}
              </option>
            ))}
          </select>
        </label>
      )}
      {Array.isArray(lemma) ? (
        <p role="alert">{t(...lemma)}</p>
      ) : (
        <ApplicationForm
          key={JSON.stringify([manual, excerpt])}
          {...actions}
          context={context}
          lemma={lemma}
          manual={manual}
          excerpt={excerpt}
        />
      )}
    </>
  );
}
export function LemmaReview({ choices, source, ...actions }: Actions & { choices: Clause[]; source: string }) {
  const { t, picks } = actions;
  const [index, select] = useState(() => {
    const assigned = choices.findIndex(c => picks[c.at.start] === 'citation');
    const found = assigned >= 0 ? assigned : preferredCitation(source, choices);
    return found >= 0 ? found : choices.length - 1;
  });
  const goal = choices[index];
  const context = useMemo(() => goal && citationContext(source, choices, goal), [source, choices, goal]);
  return (
    <section class="sheet pair-review role-review lemma-review">
      <h2>{t('核对引理引用', 'Check a lemma application')}</h2>
      {context ? (
        <>
          <label class="question-select">
            {t('引用引理得到的公式', 'Line attributed to the lemma')}
            <select value={index} onChange={e => select(Number(e.currentTarget.value))}>
              {choices.map((c, i) => (
                <option value={i} key={c.at.start}>
                  {sourceLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <StatementPicker key={index} {...actions} context={context} />
        </>
      ) : (
        <p>
          {t(
            '粘贴含引用和公式的原稿，或试用「引理的适用条件」。',
            'Paste a draft with a citation and formulas, or try the lemma example.',
          )}
        </p>
      )}
    </section>
  );
}

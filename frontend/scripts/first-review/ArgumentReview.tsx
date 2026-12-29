import { useMemo, useRef, useState } from 'preact/hooks';
import { TexProofReview } from './TexProofReview';
import { maxSource } from './paperTex';
import { save, type Translate } from './frame';
import { pointText } from './affine';
import { premiseStatus, steps, type Check } from './assumptions';
import {
  affected,
  auditArgument,
  citationDraft,
  endpointDraft,
  parseArgument,
  reviseStep,
  suggestion,
  type Argument,
  type Audit,
  type Issue,
  type Judgment,
} from './argument';
import {
  argumentCertificate,
  argumentReport,
  citations,
  label,
  lineList,
  scope,
  goalAtWitness,
  substitutions,
  summary,
} from './argumentEvidence';

function issueMessage(issue: Issue, t: Translate) {
  const at = issue.line ? 'L' + issue.line + ' · ' : '';
  switch (issue.error) {
    case 'reference':
      return (
        at +
        t(
          '请在方括号内引用已有的非空行，每个行号只写一次。',
          'Cite earlier nonblank lines in brackets. Use each line number only once.',
        )
      );
    case 'order':
      return at + t('请把题设放在推导前，最后一行写结论。', 'Place assumptions first and the goal last.');
    case 'incomplete':
      return t('请至少写一行 → 推导，再用 ⇒ 写结论。', 'Include at least one → step followed by an ⇒ goal.');
    case 'size':
      return (
        at +
        t(
          '请用一至三个实变量，题设与中间步骤合计最多八行，结论最多三项。全文最多 4800 字符。',
          'Use 1–3 real variables, up to 8 premises and steps combined, and up to 3 goals. Limit the text to 4800 characters.',
        )
      );
    case 'expression':
      return (
        at +
        t(
          '这里需要一条线性等式或不等式。请核对变量、分母和行号。',
          'Expected a linear equality or inequality here. Check variables, denominators and citations.',
        )
      );
  }
}
function Evidence({ audit, result, row, t }: { audit: Audit; result: Check; row?: Judgment; t: Translate }) {
  if (result.verdict.status === 'false')
    return (
      <>
        <div class="assumption-point">{pointText(result.verdict.point)}</div>
        <table>
          <thead>
            <tr>
              <th>{t('行与公式', 'Line and claim')}</th>
              <th>{t('代入后', 'At this point')}</th>
              <th>{t('结果', 'Result')}</th>
            </tr>
          </thead>
          <tbody>
            {substitutions(audit, result, row).map((item, i) => (
              <tr key={i} class={item.missing ? 'omitted' : item.ok ? '' : 'failed-row'}>
                <td>
                  L{item.id}　{item.claim.text}
                  {item.missing && <small>{t('未引用', 'Omitted')}</small>}
                </td>
                <td>{item.values}</td>
                <td>{item.ok ? t('真', 'True') : t('假', 'False')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  return (
    <>
      {result.kept.length > 0 && (
        <pre>{result.kept.map(h => 'L' + citations(audit.draft, [h])[0] + '   ' + h.text).join('\n')}</pre>
      )}
      {result.kept.length === 0 && <p>{t('这一步对所有实数都成立。', 'This holds for all real inputs.')}</p>}
      <details class="assumption-steps">
        <summary>{t('查看消元过程', 'Show elimination')}</summary>
        <pre>{steps(result, t)}</pre>
      </details>
    </>
  );
}
function Inspection({
  audit,
  row,
  apply,
  t,
}: {
  audit: Audit;
  row: Judgment;
  apply: (next: Audit) => void;
  t: Translate;
}) {
  const { step, status, evidence, extra } = row;
  const [body, setBody] = useState(step.body);
  const [invalid, warn] = useState(false);
  const fix = useMemo(() => suggestion(audit, row), [audit, row]);
  const finalValues = goalAtWitness(audit, row, t);
  const later = affected(audit.rows, step.line);
  const ids = lineList(step.refs);
  return (
    <section class={'sheet argument-inspect ' + status} aria-live="polite">
      <h2>
        L{step.line} · {label(status, t)}
      </h2>
      <p class="argument-claim">{step.goals.map(c => c.text).join(' ∧ ')}</p>
      <p class="fine">
        {step.explicit ? t('作者引用', 'Cited') : t('默认引用全部前文', 'All earlier lines by default')} ·{' '}
        {ids || t('无', 'None')}
      </p>
      <p>{scope(row, t)}</p>
      {evidence && <Evidence {...{ audit, row, t }} result={evidence} />}
      {finalValues && <p class="witness-goal">{finalValues}</p>}
      {extra && (
        <details class="assumption-steps">
          <summary>{t('为什么补引后就成立？', 'Why does the additional citation work?')}</summary>
          <Evidence {...{ audit, t }} result={extra} />
        </details>
      )}
      {later.length > 0 && (
        <p class="fine">
          {t('等待这一步的后文', 'Dependent lines on hold')} · {lineList(later)}
        </p>
      )}
      {fix && (
        <div class="argument-fix">
          <strong>
            {status === 'gap'
              ? t('补全引用', 'Complete the citation')
              : t('把等号边界纳入本行', 'Include the endpoint')}
          </strong>
          <pre>{fix.body}</pre>
          <div class="row">
            <button class="primary" onClick={() => apply(fix.result)}>
              {t('只改第 ', 'Revise only L') + step.line + t(' 行', '')}
            </button>
            <span>
              {t('预检', 'Preview')} · {summary(fix.result, t)}
            </span>
          </div>
        </div>
      )}
      {status === 'refuted' && !!evidence?.cuts.length && (
        <details class="assumption-steps">
          <summary>{t('如坚持原写法，需要什么条件？', 'What would justify the original claim?')}</summary>
          <p>
            {t(
              '补充其中任一条件可使本行成立，但会缩小题设范围。',
              'Any one of these bounds justifies this line on a smaller domain.',
            )}
          </p>
          <pre>{evidence.cuts.map(c => c.text).join('\n')}</pre>
        </details>
      )}
      <details class="argument-manual">
        <summary>
          {step.final ? t('自己修改结论的引用', 'Edit goal citations') : t('自己改写这一行', 'Edit this line')}
        </summary>
        <form
          onSubmit={e => {
            e.preventDefault();
            const next = reviseStep(audit.draft, step, body);
            if (next) apply(next);
            else warn(true);
          }}
        >
          <label>
            {step.final
              ? t('保留结论，修改方括号中的行号', 'Keep the goal and edit the numbers in brackets')
              : t('写出本行公式及引用', 'Formula and citations')}
            <input
              type="text"
              spellcheck={false}
              value={body}
              onInput={e => {
                setBody(e.currentTarget.value);
                warn(false);
              }}
            />
          </label>
          {invalid && (
            <p role="alert">
              {t(
                '请检查公式和引用，保留原题设与结论。',
                'Check the formula and references. Preserve the premises and goal.',
              )}
            </p>
          )}
          <button disabled={!body.trim() || body.trim() === step.body}>{t('重查整段', 'Recheck draft')}</button>
        </form>
      </details>
    </section>
  );
}

function ReviewLines({ original, edit, t }: { original: Argument; edit: (text: string) => void; t: Translate }) {
  const initial = useMemo(() => auditArgument(original), [original]);
  const [history, record] = useState<Audit[]>([]);
  const [focus, select] = useState<number>();
  const audit = history.at(-1) ?? initial;
  const { draft, rows, theorem, first } = audit;
  const current = rows.find(row => row.step.line === focus) ?? first ?? rows.at(-1);
  const conflict = theorem.verdict.status === 'empty';
  const changed = draft.source !== original.source;
  function apply(next: Audit) {
    record([...history.slice(-39), next]);
    select(next.first?.step.line ?? current?.step.line);
  }
  return (
    <>
      <p role="status" class={'argument-summary ' + (first || conflict ? 'different' : 'same')}>
        {summary(audit, t)}
      </p>
      <div class="spread detail">
        <div>
          <section class="sheet argument-lines">
            <div class="row">
              <h2>{changed ? t('修订稿', 'Revised draft') : t('原稿', 'Original draft')}</h2>
              <button class="plain end" onClick={() => edit(draft.source)}>
                {t('编辑全文', 'Edit full text')}
              </button>
              {!!history.length && (
                <button
                  onClick={() => {
                    record(history.slice(0, -1));
                    select(undefined);
                  }}
                >
                  {t('撤回', 'Undo')}
                </button>
              )}
            </div>
            {draft.premises.map(f => (
              <div key={f.line} class="argument-line premise">
                <span>L{f.line}</span>
                <code>{f.claim.text}</code>
                <span>{t('题设', 'Given')}</span>
              </div>
            ))}
            {draft.inferences.map((step, i) => {
              const row = rows[i];
              const previous = original.inferences[i]!;
              return (
                <button
                  type="button"
                  key={step.line}
                  class={'argument-line ' + (row?.status ?? '')}
                  disabled={!row}
                  aria-pressed={step === current?.step}
                  onClick={() => select(step.line)}
                >
                  <span>L{step.line}</span>
                  <code>
                    {previous.body !== step.body && <del>{previous.body}</del>}
                    {step.final ? '⇒ ' : '→ '}
                    {step.body}
                  </code>
                  <span>{row ? label(row.status, t) : t('待查', 'Pending')}</span>
                </button>
              );
            })}
            {!conflict && (
              <p class="fine">
                {t(
                  '方括号标注引用的行号。点任一推导行查看依据。',
                  'Brackets cite source lines. Select a step to inspect it.',
                )}
              </p>
            )}
          </section>
          <section class="paper argument-goal">
            <h2>
              {t('只看题设与结论', 'Premises and goal alone')} ·{' '}
              <span class={theorem.verdict.status === 'valid' ? 'same' : 'different'}>
                {premiseStatus(theorem.verdict.status, t)}
              </span>
            </h2>
            <p class="argument-claim">{draft.goals.map(c => c.text).join(' ∧ ')}</p>
            {theorem.verdict.status === 'valid' ? (
              <details>
                <summary>{t('展开独立推导', 'Independent derivation')}</summary>
                <Evidence {...{ audit, t }} result={theorem} />
              </details>
            ) : (
              !conflict && <Evidence {...{ audit, t }} result={theorem} />
            )}
          </section>
        </div>
        {current ? (
          <Inspection key={current.step.line + '-' + draft.source} {...{ audit, apply, t }} row={current} />
        ) : (
          <section class="sheet argument-inspect refuted">
            <h2>{t('以下题设不能同时满足', 'These premises are incompatible')}</h2>
            <Evidence {...{ audit, t }} result={theorem} />
            <p>
              {t(
                '请编辑全文，核对冲突的条件后再检查证明。',
                'Edit the draft to resolve the conflict before checking the proof.',
              )}
            </p>
          </section>
        )}
      </div>
      <div class="row fixed-actions">
        <button onClick={() => save('Original.txt', original.source)}>{t('下载原稿', 'Download original')}</button>
        {changed && (
          <button onClick={() => save('Revised.txt', draft.source)}>{t('下载修订稿', 'Download revision')}</button>
        )}
        <button onClick={() => save('Argument.md', argumentReport(original.source, audit, t))}>
          {t('下载逐行报告', 'Download line report')}
        </button>
        <button onClick={() => save('Argument.lean', argumentCertificate(audit))}>
          {t('下载 Lean 核验文件', 'Download Lean checks')}
        </button>
      </div>
      <p class="fine">
        {t(
          '网页按精确分数消元。下载的 Lean 文件需另行运行。',
          'The page uses exact rational elimination. Run the Lean file separately.',
        )}
        {!first && !conflict
          ? t(' manuscript 按当前引用串联各步。', ' The manuscript theorem composes the cited steps.')
          : t(
              ' 文件包含独立结论检查和可判断的各步。',
              ' Includes the independent conclusion check and all decidable steps.',
            )}
      </p>
    </>
  );
}

export function ArgumentReview({ t, close, initial }: { t: Translate; close: () => void; initial?: string }) {
  const [source, setSource] = useState(initial ?? endpointDraft);
  const [tex, showTex] = useState(false);
  const [editing, setEditing] = useState(initial !== undefined);
  const [error, warn] = useState(false);
  const [busy, wait] = useState(false);
  const request = useRef(0);
  const input = useMemo(() => parseArgument(source), [source]);
  const manuscript = /\\(?:documentclass|begin\s*\{(?:theorem|lemma|proof|document))/u.test(source);
  if (tex) return <TexProofReview t={t} initial={source} close={() => showTex(false)} />;
  function edit(text: string) {
    request.current++;
    setSource(text);
    setEditing(true);
    warn(false);
    wait(false);
  }
  async function open(file: File) {
    const id = ++request.current;
    wait(true);
    try {
      if (file.size > 4 * maxSource) throw Error();
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
      if (!text.trim() || text.includes('\0') || text.length > maxSource) throw Error();
      if (id === request.current) edit(text);
    } catch {
      if (id === request.current) warn(true);
    } finally {
      if (id === request.current) wait(false);
    }
  }
  return (
    <div class="fixed-mesh assumption-review argument-review">
      <div class="intro">
        <div class="row">
          <h1>{t('哪一步缺少依据？', 'Which step needs support?')}</h1>
          {!editing && <button onClick={() => edit('')}>{t('检查我的证明', 'Check my proof')}</button>}
          <button class="plain" onClick={close}>
            {initial !== undefined
              ? t('返回假设复核', 'Back to assumptions')
              : t('返回原稿复核', 'Back to manuscript review')}
          </button>
        </div>
        <div class="row argument-tabs">
          <button
            aria-pressed={source === endpointDraft && !editing}
            onClick={() => {
              edit(endpointDraft);
              setEditing(false);
            }}
          >
            {t('输运权重', 'Advection weights')}
          </button>
          <button
            aria-pressed={source === citationDraft && !editing}
            onClick={() => {
              edit(citationDraft);
              setEditing(false);
            }}
          >
            {t('遗漏的引用', 'Missing citation')}
          </button>
        </div>
      </div>
      {editing || 'error' in input ? (
        <section class="sheet assumption-input">
          <div class="row">
            <h2>{t('我的证明', 'My proof')}</h2>
            <label class="upload">
              {t('打开文件', 'Open file')}
              <input
                type="file"
                accept=".txt,.md,.tex"
                disabled={busy}
                onChange={e => {
                  const f = e.currentTarget.files?.[0];
                  e.currentTarget.value = '';
                  if (f) void open(f);
                }}
              />
            </label>
          </div>
          <p>
            {t(
              '先写题设，每行一条。中间推导用 → 或 ->，末行结论用 ⇒ 或 =>。可在行尾写 [1,2] 引用原稿行号，空行计入行号。省略时引用全部前文。',
              'Write one premise per line, then → or -> for each step and ⇒ or => for the goal. Use [1,2] to cite physical lines, counting blanks. Without brackets every earlier line is cited.',
            )}
          </p>
          <textarea
            aria-label={t('证明输入', 'Proof input')}
            value={source}
            onInput={e => edit(e.currentTarget.value)}
            spellcheck={false}
            placeholder={citationDraft}
          />
          <p class="fine">
            {t(
              '使用 1 至 3 个小写字母表示实数。仅支持线性等式和不等式，题设与中间步骤合计最多 8 行。最多 3 项结论，用 ∧ 连接。',
              'Use 1–3 single lowercase real variables and linear comparisons. Up to 8 premise and intermediate lines combined. Join up to 3 goals with ∧.',
            )}
          </p>
          {error && (
            <p role="alert">
              {t('请打开最多 32,000 字符的 UTF-8 文本。', 'Open a UTF-8 text file of at most 32,000 characters.')}
            </p>
          )}
          {!manuscript && source.trim() && 'error' in input && <p role="alert">{issueMessage(input, t)}</p>}
          <div class="row fixed-actions">
            {manuscript ? (
              <button class="primary" onClick={() => showTex(true)} disabled={busy}>
                {t('复核 LaTeX 原稿', 'Review LaTeX source')}
              </button>
            ) : (
              <button class="primary" disabled={busy || 'error' in input} onClick={() => setEditing(false)}>
                {t('固定并逐行复核', 'Freeze and review')}
              </button>
            )}
            <button onClick={() => edit(citationDraft)}>{t('填入示例', 'Insert example')}</button>
          </div>
        </section>
      ) : (
        <ReviewLines original={input} edit={edit} t={t} />
      )}
    </div>
  );
}

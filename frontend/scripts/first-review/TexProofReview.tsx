import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { QuestionReview } from './QuestionReview';
import type { Asked } from './stepQuestion';
import { save, type Translate } from './frame';
import { affected, type Judgment } from './argument';
import { label, goalAtWitness, substitutions, citations } from './argumentEvidence';
import { premiseStatus, steps } from './assumptions';
import { pointText } from './affine';
import { maxSource } from './paperTex';
import { meshClaims } from './fixedMesh';
import { FixedMeshReview } from './FixedMeshReview';
import { gapExample } from './gapExamples';
import { explainOmission, noteLabel } from './texGaps';
import { Advice, AuthorBar, Ledger } from './AuthorTools';
import {
  authorDecision,
  preference,
  actionName,
  editedText,
  saveDecisions,
  loadDecisions,
  type Audience,
  type Decision,
  type Author,
  type Respond,
  type Version,
} from './texAuthor';
import type { Concern } from './texIssues';
import { exampleTex } from './texExamples';
import { explainIssue, detail, outcome, texCertificate, texReport } from './texEvidence';
import {
  readManuscript,
  readDraft,
  origin,
  locationText,
  siteOf,
  sourceRefs,
  proposeTex,
  type Reading,
  type Origin,
  type Proposal,
} from './texProof';

function Source({ source, at, t }: { source: string; at: Origin; t: Translate }) {
  const view = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = view.current,
      mark = selected.current;
    if (box && mark) {
      box.scrollTop = mark.offsetTop - box.clientHeight * 0.38;
      box.scrollLeft = Math.max(0, mark.offsetLeft - box.clientWidth * 0.4);
    }
  }, [at.start, at.end, source]);
  const lines = source.split(/\r\n?|\n/u);
  const first = Math.max(0, at.line - 18);
  return (
    <div class="tex-source" tabIndex={0} aria-label={t('LaTeX 源码定位', 'LaTeX source location')} ref={view}>
      {lines.slice(first, at.line + 17).map((line, i) => {
        const n = first + i + 1;
        const start = at.column - 1;
        const length = at.end - at.start;
        return (
          <div key={n} class={n === at.line ? 'tex-active' : ''}>
            <span>{n}</span>
            <code>
              {n === at.line ? (
                <>
                  {line.slice(0, start)}
                  <mark ref={selected}>{line.slice(start, start + length) || '▏'}</mark>
                  {line.slice(start + length)}
                </>
              ) : (
                line
              )}
            </code>
          </div>
        );
      })}
    </div>
  );
}
function Readback({
  r,
  focus,
  jump,
  t,
  author,
}: {
  r: Reading;
  focus: number;
  jump: (id: number) => void;
  t: Translate;
  author: Author;
}) {
  const notes = useMemo(() => r.audit.rows.map(row => explainOmission(r, row)), [r]);
  return (
    <div class="tex-rows">
      {r.audit.rows.map((row, i) => {
        const { step, status } = row;
        const site = siteOf(r, step.line);
        const note = notes[i];
        const pref = preference(r, row, author.entries);
        return (
          <button
            key={step.line}
            class={'argument-line ' + status}
            aria-pressed={focus === step.line}
            onClick={() => jump(step.line)}
          >
            <span>L{site.line}</span>
            <code>{step.final ? t('推出原结论', 'Conclude the claim') : site.text}</code>
            <span>{note && pref ? actionName(pref, t) : note ? noteLabel(note, t) : label(status, t)}</span>
          </button>
        );
      })}
    </div>
  );
}
function Finding({
  r,
  row,
  fix,
  author,
  respond,
  go,
  t,
}: {
  r: Reading;
  row: Judgment;
  fix?: Proposal;
  author: Author;
  respond?: Respond;
  go: (o: Origin) => void;
  t: Translate;
}) {
  const { step, evidence } = row;
  const site = siteOf(r, step.line);
  const later = affected(r.audit.rows, step.line);
  const goal = goalAtWitness(r.audit, row, t);
  const verified = row.extra ?? evidence;
  const note = useMemo(() => explainOmission(r, row), [r, row]);
  const pref = preference(r, row, author.entries);
  return (
    <section class={'sheet argument-inspect ' + row.status} aria-live="polite">
      <h2>
        L{site.line} · {note && pref ? label(row.status, t) : note ? noteLabel(note, t) : label(row.status, t)}
      </h2>
      {site.cue && (
        <button class="plain cue-link" onClick={() => go(site.cue!)}>
          {t('省略句', 'Omission cue')} · {locationText(site.cue)}　{r.source.slice(site.cue.start, site.cue.end)}
        </button>
      )}
      <p class="argument-claim">{site.text}</p>
      <div class="row tex-links">
        <span>
          {site.previousOnly
            ? t('由上一式推出', 'From the preceding bound')
            : step.final && r.implicitEnd
              ? t('末式推出结论', 'Goal from final formula')
              : site.refs.length
                ? t('原文引用', 'Citations')
                : t('默认使用前文', 'Earlier lines')}
        </span>
        {step.refs.map(id => {
          const cited = siteOf(r, id);
          return (
            <button key={id} onClick={() => go(cited)}>
              {cited.label ?? cited.text} · L{cited.line}
            </button>
          );
        })}
      </div>
      {note && respond ? (
        <Advice key={step.line} {...{ r, row, note, author, respond, t }} />
      ) : (
        <p>{detail(r, row, t)}</p>
      )}
      {evidence?.verdict.status === 'false' && (
        <>
          <div class="assumption-point">{pointText(evidence.verdict.point)}</div>
          <table>
            <thead>
              <tr>
                <th>{t('式子', 'Expression')}</th>
                <th>{t('代入后', 'Substitution')}</th>
                <th>{t('判断', 'Result')}</th>
              </tr>
            </thead>
            <tbody>
              {substitutions(r.audit, evidence, row).map((v, i) => (
                <tr key={i} class={v.missing ? 'omitted' : v.ok ? '' : 'failed-row'}>
                  <td>
                    L{siteOf(r, v.id).line}　{v.claim.text}
                    {v.missing && <small>{t('未引用', 'Omitted')}</small>}
                  </td>
                  <td>{v.values}</td>
                  <td>{v.ok ? t('真', 'True') : t('假', 'False')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {goal && <p class="witness-goal">{goal}</p>}
        </>
      )}
      {later.length > 0 && (
        <p class="fine">
          {t('等待此步的后文', 'Dependent steps')} · {sourceRefs(r, later)}
        </p>
      )}
      {fix && respond && (
        <>
          <button class="plain" onClick={() => go(fix.point)}>
            {t('定位', 'Locate')} {locationText(fix.point)}
          </button>
          <Advice key={step.line} {...{ r, row, fix, author, respond, t }} />
        </>
      )}
      {verified?.verdict.status === 'valid' && (
        <details class="assumption-steps">
          <summary>
            {row.extra ? t('核对补引后的推导', 'Check the corrected inference') : t('查看消元过程', 'Show elimination')}
          </summary>
          <p>{sourceRefs(r, citations(r.audit.draft, verified.kept))}</p>
          <pre>{steps(verified, t)}</pre>
        </details>
      )}
      {row.status === 'refuted' && !!evidence?.cuts.length && (
        <details>
          <summary>{t('若坚持原式，需补充什么条件？', 'Which additional bounds would suffice?')}</summary>
          <p>
            {t('以下条件任一条就够，但会缩小适用范围。', 'Any one of these conditions suffices on a smaller domain.')}
          </p>
          <pre>{evidence.cuts.map(c => c.text).join('\n')}</pre>
        </details>
      )}
    </section>
  );
}
export function PassageReview({
  asked,
  pinned,
  r,
  author,
  respond,
  target,
  t,
}: {
  r: Reading;
  author: Author;
  pinned?: boolean;
  asked?: Asked;
  respond?: Respond;
  target?: Pick<Concern, 'at' | 'step'>;
  t: Translate;
}) {
  const [focus, select] = useState<number | undefined>(target?.step);
  const [where, go] = useState<Origin | undefined>(target?.at);
  useLayoutEffect(() => {
    select(target?.step);
    go(target?.at);
  }, [target]);
  const { audit } = r;
  const { theorem, rows, first } = audit;
  const row =
    rows.find(item => item.step.line === focus) ??
    first ??
    rows.find(item => siteOf(r, item.step.line).cue) ??
    rows.at(-1);
  const fix = useMemo(() => row && proposeTex(r, row), [r, row]);
  const current = row ? siteOf(r, row.step.line) : r.sites[0]!;
  const at = where ?? current.cue ?? fix?.point ?? current;
  return (
    <>
      {asked && <QuestionReview asked={asked} context={{ kind: 'proof', reading: r, row }} t={t} />}
      <div class="row tex-summary">
        <p class={'argument-summary ' + (!row || first ? 'different' : 'same')} role="status">
          {outcome(r, t)}
        </p>
        <strong class={theorem.verdict.status === 'valid' ? 'same' : 'different'}>
          {t('题设单独核验', 'Premises alone')} · {premiseStatus(theorem.verdict.status, t)}
        </strong>
      </div>
      <div class="spread detail">
        <section class="sheet argument-lines">
          <div class="row">
            <h2>
              {t('源文件', 'Source')} · {locationText(at)}
            </h2>
            {row && (
              <button class="plain" onClick={() => go(siteOf(r, row.step.line))}>
                {t('定位当前式', 'Locate current line')}
              </button>
            )}
          </div>
          <Source source={r.source} at={at} t={t} />
          <div class="tex-statement">
            <div>
              {t('题设', 'Given')}{' '}
              {audit.draft.premises.map(f => (
                <button class="plain" key={f.line} onClick={() => go(siteOf(r, f.line))}>
                  {f.claim.text}
                </button>
              ))}
              {!theorem.given.length && '∅'}
            </div>
            <div>
              {t('结论', 'Goal')}{' '}
              {r.targets.map((s, i) => (
                <button class="plain" key={i} onClick={() => go(s)}>
                  {s.text}
                </button>
              ))}
            </div>
          </div>
          {!pinned && (
            <Readback
              r={r}
              author={author}
              focus={row?.step.line ?? 0}
              jump={id => {
                select(id);
                go(undefined);
              }}
              t={t}
            />
          )}
        </section>
        <div>
          {row ? (
            <Finding key={row.step.line} {...{ r, row, fix, author, respond, go, t }} />
          ) : (
            <section class="sheet argument-inspect refuted">
              <h2>{t('不能同时成立的条件', 'Conflicting premises')}</h2>
              <pre>{theorem.kept.map(c => c.text).join('\n')}</pre>
            </section>
          )}
          <details class="paper argument-goal" open={theorem.verdict.status === 'false'}>
            <summary>{t('仅从题设检查原结论', 'Check the goal from the premises alone')}</summary>
            <pre>{theorem.verdict.status === 'false' ? pointText(theorem.verdict.point) : steps(theorem, t)}</pre>
          </details>
        </div>
      </div>
    </>
  );
}

export function TexProofReview({
  asked,
  t,
  close,
  initial,
  focus,
  gaps,
}: {
  t: Translate;
  close: () => void;
  initial?: string;
  focus?: Pick<Concern, 'at' | 'step'> & { which: number };
  gaps?: boolean;
  asked?: Asked;
}) {
  const [original, setOriginal] = useState(initial || (gaps ? gapExample : exampleTex));
  const [filename, name] = useState(initial ? 'Manuscript.tex' : gaps ? 'Gaps.tex' : 'Example.tex');
  const [input, write] = useState(original);
  const [editing, edit] = useState<false | 'paste' | 'full'>(false);
  const [which, choose] = useState(focus?.which ?? 0);
  const [history, record] = useState<Version[]>([]);
  const [loading, wait] = useState(false);
  const [error, warn] = useState(false);
  const [compare, setCompare] = useState(false);
  const request = useRef(0);
  const [audience, setAudience] = useState<Audience>('graduate');
  const [imported, setImported] = useState<Decision[]>([]);
  const [target, setTarget] = useState<Pick<Concern, 'at' | 'step'> | undefined>(focus);
  const [message, notice] = useState('');
  const source = history.at(-1)?.source ?? original;
  const author: Author = { audience, entries: [...imported, ...history.map(v => v.decision)] };
  const doc = useMemo(() => readManuscript(source), [source]);
  const { blocks, reading, issue } = doc.passages[which] ?? doc.passages[0]!;
  function cancelRequest() {
    request.current++;
    wait(false);
    warn(false);
    notice('');
  }
  function selectProof(index: number, next?: Concern) {
    choose(index);
    setTarget(next && { at: next.at, step: next.step });
  }
  function load(text: string, file: string) {
    cancelRequest();
    setOriginal(text);
    write(text);
    name(file);
    selectProof(0);
    setImported([]);
    record([]);
    edit(false);
  }
  async function open(file: File) {
    const id = ++request.current;
    wait(true);
    try {
      const text = await readDraft(file);
      if (id === request.current) load(text, file.name);
    } catch {
      if (id === request.current) warn(true);
    } finally {
      if (id === request.current) wait(false);
    }
  }
  async function decisions(file?: File) {
    const id = ++request.current;
    wait(true);
    notice('');
    try {
      if (!file) {
        const json = await saveDecisions(source, author);
        if (id === request.current) save('Decisions.json', json);
        return;
      }
      if (file.size > 8 * 1024 * 1024 || author.entries.length) throw Error();
      const saved = await loadDecisions(source, await file.text());
      if (id !== request.current) return;
      setImported(saved.entries);
      setAudience(saved.audience);
      notice(
        t(
          '已恢复记录，数学判断按当前稿件重新计算。',
          'Decisions restored. Mathematical checks use the current source.',
        ),
      );
    } catch (e) {
      if (id === request.current)
        notice(
          e instanceof Error && e.message === 'revision'
            ? t(
                '记录与稿件版本不匹配。请先打开保存记录时的 .tex。',
                'Revision mismatch. Open the .tex saved with this record.',
              )
            : t(
                '无法读取或保存记录。请核对文件格式和浏览器的本地摘要支持。',
                'Could not read or save decisions. Check the file format and browser support for local digests.',
              ),
        );
    } finally {
      if (id === request.current) wait(false);
    }
  }
  const respond: Respond = (action, kind, line, at, next = source) => {
    cancelRequest();
    const decision = authorDecision(action, kind, which, line, at, audience);
    record([...history, { source: next, decision }]);
    if (kind === 'source') selectProof(0);
    else if (source !== next) setTarget(undefined);
    else setTarget({ at, step: line });
  };
  function commit() {
    if (editing === 'paste') return load(input, 'Manuscript.tex');
    const next = editedText(source, input);
    if (next !== source) {
      let pos = 0;
      while (pos < source.length && source[pos] === next[pos]) pos++;
      respond('manual', 'source', 0, origin(source, pos), next);
    }
    edit(false);
  }
  function undo() {
    cancelRequest();
    selectProof(history.at(-1)!.decision.passage - 1);
    record(history.slice(0, -1));
  }
  const mesh = issue?.reason === 'pair' ? meshClaims(source).claims : [];
  if (compare) return <FixedMeshReview initial={source} t={t} close={() => setCompare(false)} />;
  return (
    <div class="fixed-mesh assumption-review argument-review tex-proof">
      <div class="intro">
        <div class="row">
          <h1>{t('LaTeX 证明复核', 'LaTeX proof review')}</h1>
          <label class="upload">
            {t('打开 .tex', 'Open .tex')}
            <input
              type="file"
              accept=".tex,.txt"
              disabled={loading}
              onChange={e => {
                const f = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (f) void open(f);
              }}
            />
          </label>
          {!editing && (
            <button
              onClick={() => {
                cancelRequest();
                write('');
                edit('paste');
                warn(false);
              }}
            >
              {t('粘贴原稿', 'Paste source')}
            </button>
          )}
          <button class="plain" onClick={close}>
            {focus ? t('返回选择原句', 'Back to step selection') : t('返回原稿复核', 'Back to manuscript review')}
          </button>
        </div>
        <p>
          {t(
            '选择一段证明，核对题设、结论和引用。遇到“显然”或 Clearly，可查看所用依据。这里只检查实数线性式。',
            'Choose a proof and check its premises, goal and citations. For cues like “Clearly”, inspect the supporting lines. The review covers real linear formulas.',
          )}
        </p>
      </div>
      {error && (
        <p role="alert">
          {t('请打开 32,000 字符以内的 UTF-8 文件。', 'Open a UTF-8 file of up to 32,000 characters.')}
        </p>
      )}
      {editing ? (
        <section class="sheet assumption-input">
          <h2>
            {editing === 'full'
              ? t('编辑当前副本', 'Edit current copy')
              : t('粘贴定理及证明', 'Paste a statement and proof')}
          </h2>
          <p>
            {t(
              '请保留 theorem 或 lemma 及紧随的 proof。题设与结论用 Then、则或 \\implies 分开。证明可用 align、aligned 或独立公式。',
              'Include a theorem or lemma and its following proof. Separate assumptions from the goal with Then, 则 or \\implies. Use align, aligned or separate formulas.',
            )}
          </p>
          <textarea
            value={input}
            aria-label={t('LaTeX 输入', 'LaTeX input')}
            onInput={e => {
              request.current++;
              wait(false);
              write(e.currentTarget.value);
              warn(false);
            }}
            spellcheck={false}
            placeholder={exampleTex.split('\n').slice(-12).join('\n')}
          />
          {input.length > maxSource && <p role="alert">{explainIssue('size', t)}</p>}
          <div class="row fixed-actions">
            <button class="primary" disabled={loading || !input.trim() || input.length > maxSource} onClick={commit}>
              {editing === 'full' ? t('保存副本并复核', 'Save copy and review') : t('固定并复核', 'Freeze and review')}
            </button>
            <button onClick={() => edit(false)}>{t('取消', 'Cancel')}</button>
            <button onClick={() => write(exampleTex)}>{t('填入示例', 'Insert example')}</button>
            <button onClick={() => write(gapExample)}>{t('填入省略句示例', 'Insert omission examples')}</button>
          </div>
        </section>
      ) : (
        <>
          <div class="row tex-toolbar">
            <strong>{filename}</strong>
            {blocks.length > 0 && blocks.length === doc.passages.length && (
              <select
                aria-label={t('选择证明', 'Choose a proof')}
                value={String(which)}
                onChange={e => selectProof(Number(e.currentTarget.value))}
              >
                {blocks.map((block, i) => (
                  <option value={String(i)} key={i}>
                    L{block.line} · {block.kind} {block.title}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() => {
                cancelRequest();
                write(source);
                edit('full');
              }}
            >
              {t('编辑全文', 'Edit full text')}
            </button>
            {history.length > 0 && <button onClick={undo}>{t('撤回上次操作', 'Undo last action')}</button>}
            {original !== gapExample && (
              <button onClick={() => load(gapExample, 'Gaps.tex')}>{t('省略步骤示例', 'Omission examples')}</button>
            )}
            {original !== exampleTex && (
              <button onClick={() => load(exampleTex, 'Example.tex')}>
                {t('逐行证明示例', 'Step-by-step examples')}
              </button>
            )}
          </div>
          <AuthorBar
            doc={doc}
            level={audience}
            setLevel={a => {
              cancelRequest();
              setAudience(a);
            }}
            jump={f => selectProof(f.which!, f)}
            t={t}
          />
          {issue && (
            <section class="sheet tex-manual">
              <h2>
                {t('待人工核对', 'Manual review')} · {locationText(issue.at)}
              </h2>
              <p role="alert">{explainIssue(issue.reason, t)}</p>
              {mesh.length > 0 && (
                <div class="tex-no-proof">
                  <p>{t('原稿中可识别的步长关系', 'Step bounds identified in the statement')}</p>
                  {mesh.map(c => (
                    <pre key={c.at.start}>
                      L{c.at.line} ·{' '}
                      {c.direction === 'sufficient'
                        ? t('充分条件', 'Sufficient')
                        : c.direction === 'equivalent'
                          ? t('等价条件', 'Equivalent')
                          : t('逆向', 'Converse')}
                      {'\n'}
                      {c.at.text}
                    </pre>
                  ))}
                  <button onClick={() => setCompare(true)}>
                    {t('对照已有 Lean 声明', 'Compare a Lean statement')}
                  </button>
                </div>
              )}
              <Source source={source} at={issue.at} t={t} />
            </section>
          )}
          {reading && (
            <PassageReview
              asked={source === initial ? asked : undefined}
              r={reading}
              key={which + '-' + history.length + '-' + source}
              {...{ author, respond, target, t }}
            />
          )}
          <div class="row fixed-actions">
            <button onClick={() => save('Original.tex', original)}>
              {t('下载原稿 .tex', 'Download original .tex')}
            </button>
            {source !== original && (
              <button onClick={() => save('Revised.tex', source)}>
                {t('下载修订稿 .tex', 'Download revised .tex')}
              </button>
            )}
            {reading && (
              <>
                <button onClick={() => save('Review.md', texReport(reading, t, author))}>
                  {t('下载本段报告', 'Download passage report')}
                </button>
                <button onClick={() => save('Review.lean', texCertificate(reading))}>
                  {t('下载本段 Lean 文件', 'Download passage Lean file')}
                </button>
              </>
            )}
          </div>
          <Ledger
            author={author}
            download={() => void decisions()}
            restore={file => void decisions(file)}
            busy={loading}
            message={message}
            t={t}
          />
          <p class="fine">
            {t(
              '原稿、修订稿和全稿疑点覆盖整个文件。本段报告与 Lean 文件对应所选段落。页面按精确分数计算，Lean 需另行运行。',
              'Source downloads and the issues list cover the file. Passage reports and Lean files cover the selection. The page uses exact arithmetic. Run Lean separately.',
            )}
          </p>
        </>
      )}
    </div>
  );
}

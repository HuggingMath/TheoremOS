import { useMemo, useRef, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { meshSample } from './paperMesh';
import { BoundaryReview } from './BoundaryReview';
import { boundarySource, boundaryDraft, boundaryClaims, reviewBoundary, titles, type BoundaryClaim } from './boundary';
import { SimpsonReview } from './SimpsonReview';
import { reviewSimpson, simpsonClaims, simpsonDraft, simpsonSource, simpsonReport, type SimpsonClaim } from './simpson';
import { maxSource, type Words } from './paperTex';
import {
  appendix,
  applyChanges,
  meshClaims,
  meshDeclarations,
  reviewFixed,
  type Change,
  type Direction,
  type FixedDeclaration,
  type SourceClaim,
} from './fixedMesh';

declare const PAPER_REFERENCES: { mesh: string };

// A local exercise with two distinct issues and no external inputs.
const example = `import Mathlib

theorem square_error (N : ℕ) (hN : 1 ≤ N) (ε : ℝ) (he : 0 < ε) :
    let h := 1 / (N : ℝ)
    let q : ℝ → ℝ := fun x => x ^ 2
    let err := trapezoidal_error q 0 1 N
    err = h ^ 2 / 6 ∧ (|err| ≤ ε ↔ h ≤ Real.sqrt (6 * ε)) := by sorry

theorem step_bound (a b M ε : ℝ) (N : ℕ) (f : ℝ → ℝ)
    (hab : a < b) (hN : 1 ≤ N) (hm : 0 < M) (he : 0 < ε)
    (hf : ContDiffOn ℝ 2 f (Set.uIcc a b))
    (hd : ∀ x ∈ Set.uIcc a b, |iteratedDerivWithin 2 f (Set.uIcc a b) x| ≤ M) :
    let h := (b - a) / (N : ℝ)
    let err := trapezoidal_error f N a b
    h ≤ Real.sqrt (12 * ε / ((b - a) * M)) ↔ |err| ≤ ε := by sorry
`;

const directions: Record<Direction, Words> = {
  sufficient: ['步长限制 → 误差达标', 'Step bound → tolerance'],
  equivalent: ['步长限制 ↔ 误差达标', 'Step bound ↔ tolerance'],
  converse: ['误差达标 → 步长限制', 'Tolerance → step bound'],
};
const labels = {
  same: ['一致', 'Same'],
  different: ['有差异', 'Different'],
  unknown: ['待人工核对', 'Manual check'],
} satisfies Record<string, Words>;
const messages: Words[] = [
  ['我能指出原文和 Lean 稿之间的差异，并决定怎样处理。', 'I can identify the difference and decide how to handle it.'],
  ['我认为这条复核意见有误。', 'I think the review of this step is wrong.'],
  ['我还需要更多依据才能做决定。', 'I need more evidence to make a decision.'],
  ['页面没能读懂我关心的原文或声明。', 'The page could not read the passage or declaration I wanted checked.'],
];
const maxLean = 160000;
type Decision = { claim: number; edits: Change[] };
type Pair = { claim: SourceClaim; decl: FixedDeclaration; t: Translate };
type Props = {
  t: Translate;
  close: () => void;
  initial?: string;
  code?: string;
  sample?: 'fixed' | 'simpson' | 'boundary';
};
type Claim = SourceClaim | SimpsonClaim | BoundaryClaim;

function compare(claim: Claim, decl: FixedDeclaration) {
  if (claim.family === 'boundary') return reviewBoundary(claim, decl);
  return claim.family === 'simpson' ? reviewSimpson(claim, decl) : reviewFixed(claim, decl);
}

function excerpt(decl: FixedDeclaration, review: ReturnType<typeof compare>) {
  if ('agreement' in review) return decl.boundary?.text ?? decl.simpson?.header;
  return review.order === 'different' ? decl.call?.text : decl.relation?.text;
}

function Evidence({ claim, decl, t }: Pair) {
  const { order, direction, expected } = reviewFixed(claim, decl);
  const { call, relation } = decl;
  const valid = relation?.family === claim.family;
  const square = claim.family === 'square';
  const original = claim.at;
  const wrongOrder = order === 'different';
  const zeroPanels = square && valid && call?.args.slice(1).join(',') === '0,1,N';
  const converse = claim.direction !== 'sufficient' || (valid && relation.direction !== 'sufficient');
  const roles = [t('函数', 'Function'), t('分段数', 'Panels'), t('左端点', 'Left end'), t('右端点', 'Right end')];
  return (
    <>
      <div class="spread detail fixed-quotes">
        <section class="sheet">
          <h2>
            {t('原文', 'Manuscript')} · L{original.line}
          </h2>
          <pre>{original.text}</pre>
          <strong>{t(...directions[claim.direction])}</strong>
        </section>
        <section class="sheet">
          <h2>Lean · {decl.heading.qualifiedName}</h2>
          {relation ? (
            <>
              <pre>
                L{relation.line} · {relation.text}
              </pre>
              <strong>{t(...directions[relation.direction])}</strong>
            </>
          ) : (
            <p>
              {t(
                '该声明没有识别到对应的步长推论。全局误差界可以单独成一条定理。',
                'No recognized step implication here. The global estimate may be a separate theorem.',
              )}
            </p>
          )}
          {decl.heading.sorry && (
            <p class="fine">{t('此声明仍有证明占位符。', 'This declaration contains a proof placeholder.')}</p>
          )}
        </section>
      </div>
      <div class="spread detail fixed-findings">
        <section class="sheet">
          <h2>
            {t('调用参数', 'Call arguments')} <span class={order}>{t(...labels[order])}</span>
          </h2>
          {call ? (
            <>
              <pre>
                L{call.line} · {call.text}
              </pre>
              <div class="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{t('形参', 'Parameter')}</th>
                      <th>{t('按原式记号', 'Expected notation')}</th>
                      <th>{t('实参', 'Actual')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roles.map((label, i) => (
                      <tr class={wrongOrder && call.args[i] !== expected[i] ? 'attention' : ''} key={label}>
                        <td>{label}</td>
                        <td>{expected[i]}</td>
                        <td>{call.args[i]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {wrongOrder && (
                <p>
                  {t(
                    '分段数在两个端点之前。请核对这一处函数调用。',
                    'The panel count precedes the two endpoints. Check this call.',
                  )}
                </p>
              )}
              {zeroPanels && (
                <p class="fixed-warn">
                  {t(
                    'N = 1 时，草稿把分段数设为 0，区间为 [1,1]，调用值为 0。对 [0,1] 上的 x² 用一段，误差为 1/6。',
                    'At N = 1 this call uses zero panels on [1,1] and returns 0. One panel on [0,1] gives error 1/6 for x².',
                  )}{' '}
                  <code>parameter_order</code>
                </p>
              )}
            </>
          ) : (
            <p>
              {t(
                '请核对声明里的 trapezoidal_error。需要一次能读懂的四参数调用。',
                'Check the statement for a single readable four-argument trapezoidal_error call.',
              )}
            </p>
          )}
        </section>
        <section class="paper">
          <h2>
            {t('推理方向', 'Direction')} <span class={direction}>{t(...labels[direction])}</span>
          </h2>
          {valid && direction === 'different' && (
            <p class="fixed-warn">{t('原文和声明的箭头表达了不同的要求。', 'The two arrows make different claims.')}</p>
          )}
          {(!valid || order === 'unknown') && (
            <p>
              {t(
                '请核对所选原句与声明是否配对，尤其是变量、区间和量词。',
                'Check the pairing, especially variables, interval and quantifiers.',
              )}
            </p>
          )}
          <h3>{t('按标准假设核查数学依据', 'Mathematics under the reference assumptions')}</h3>
          {square ? (
            <p>
              {t(
                'q(x) = x²，区间 [0,1]，N ≥ 1，h = 1/N，ε > 0。绝对误差恰为 h²/6，故双向成立。',
                'For q(x) = x² on [0,1], N ≥ 1, h = 1/N and ε > 0, the absolute error is exactly h²/6. Both directions hold.',
              )}{' '}
              <code>quadratic_iff</code>
            </p>
          ) : (
            <>
              <p>
                {t(
                  '给定一个二阶连续可微的 f，若闭区间上 |f″| ≤ M，a < b，M、ε > 0，N ≥ 1，则步长条件保证 (b−a)Mh²/12 ≤ ε。',
                  'For a fixed C² function with |f″| ≤ M on [a,b], a < b, M, ε > 0 and N ≥ 1, the step bound implies (b−a)Mh²/12 ≤ ε.',
                )}{' '}
                <code>sufficient</code>
              </p>
              {converse && (
                <p class="fixed-warn">
                  {t(
                    '逆向有反例。取 f ≡ 0，区间 [0,1]，N = M = 1，ε = 1/48。误差 0 达标，步长 1 却超过 1/2。请检查稿件的附加条件是否允许零函数。',
                    'The converse fails for f ≡ 0 on [0,1], N = M = 1 and ε = 1/48. Error 0 meets tolerance, but step 1 exceeds 1/2. Check that your hypotheses allow this witness.',
                  )}{' '}
                  <code>fixed_counterexample</code>
                </p>
              )}
              <p>
                {t(
                  '若同一个网格必须对全体这样的函数达标，Mx²/2 会取到上界，此时条件也必要。',
                  'For a common mesh that must work for every such function, Mx²/2 attains the bound and makes the condition necessary.',
                )}{' '}
                <code>uniform_iff</code>
              </p>
            </>
          )}
          <button class="plain" onClick={() => save('Mesh.lean', PAPER_REFERENCES.mesh)}>
            {t('下载这些参考定理的 Lean 证明', 'Download Lean proofs of the reference results')}
          </button>
        </section>
      </div>
    </>
  );
}

function Editor({
  t,
  lean,
  value,
  update,
  loading,
  setLoading,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  t: Translate;
  lean?: boolean;
  value: string;
  update: (v: string) => void;
}) {
  const [error, setError] = useState(false);
  const active = useRef(0);
  const limit = lean ? maxLean : maxSource;
  const label = lean ? t('固定 Lean 稿', 'Fixed Lean draft') : t('原文', 'Manuscript');
  async function load(file: File) {
    setLoading(true);
    const id = ++active.current;
    try {
      if (file.size > limit * 4) throw Error('size');
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
      if (!text.trim() || text.includes('\0') || text.length > limit) throw Error('text');
      if (id !== active.current) return;
      update(text);
      setError(false);
    } catch {
      if (id === active.current) setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section class="sheet">
      <div class="row">
        <h2>{label}</h2>
        <label class="upload">
          {lean ? t('打开 .lean', 'Open .lean') : t('打开 .tex 或 .txt', 'Open .tex or .txt')}
          <input
            disabled={loading}
            type="file"
            accept={lean ? '.lean,.txt' : '.tex,.txt,.md'}
            onChange={e => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void load(file);
            }}
          />
        </label>
      </div>
      <textarea
        value={value}
        aria-label={label}
        spellcheck={false}
        placeholder={
          lean
            ? t(
                '粘贴一份已有的 theorem 或 lemma，保留原有假设。',
                'Paste an existing theorem or lemma with its hypotheses.',
              )
            : t(
                '粘贴步长边界、复合 Simpson 公式或梯形公式题面。',
                'Paste a step bound, composite Simpson or trapezoidal problem.',
              )
        }
        onInput={e => {
          active.current++;
          setError(false);
          update(e.currentTarget.value);
        }}
      />
      {(error || value.length > limit) && (
        <p role="alert">
          {error && t('打开失败，仍显示之前的输入。', 'Could not open the file. The previous input is still shown. ')}
          {t('请用 UTF-8 文本，字符上限为 ', 'Use UTF-8 text. Character limit ')}
          {limit}
        </p>
      )}
    </section>
  );
}
function Reply({ t, code, demo }: { t: Translate; code?: string; demo: boolean }) {
  const [choice, select] = useState('');
  const message = choice ? messages[Number(choice)] : undefined;
  return (
    <details class="fixed-reply">
      <summary>{t('给邀请人的一句话', 'A short reply to the organizer')}</summary>
      <p>
        {t(
          '可选一句，自行复制回信。此项独立于自稿计时试用。',
          'Copy a sentence into your reply if you wish. This check is separate from the timed manuscript study.',
        )}
      </p>
      <select aria-label={t('我的反馈', 'My feedback')} value={choice} onChange={e => select(e.currentTarget.value)}>
        <option value="">{t('选择我的看法', 'Select my assessment')}</option>
        {messages.map((m, i) => (
          <option key={i} value={String(i)}>
            {t(...m)}
          </option>
        ))}
      </select>
      {message && (
        <textarea
          readOnly
          rows={2}
          aria-label={t('回信文字', 'Reply text')}
          onFocus={e => e.currentTarget.select()}
          value={[demo ? t('内置示例', 'Built-in example') : code, t('固定稿对照', 'Fixed draft'), t(...message)]
            .filter(Boolean)
            .join(' · ')}
        />
      )}
    </details>
  );
}

export function FixedMeshReview({ t, close, initial = '', code, sample = 'fixed' }: Props) {
  const examples = {
    fixed: [initial, ''],
    simpson: [simpsonSource, simpsonDraft],
    boundary: [boundarySource, boundaryDraft],
  } as const;
  const [source, setSource] = useState<string>(examples[sample][0]);
  const [lean, setLean] = useState<string>(examples[sample][1]);
  const [frozen, freeze] = useState(sample !== 'fixed');
  const [selected, select] = useState(0);
  const [target, choose] = useState<number>();
  const [decisions, record] = useState<Record<number, Decision>>({});
  const [loading, setLoading] = useState(false);
  const combined = useMemo(() => (source.length <= maxSource ? appendix(source) : undefined), [source]);
  const { claims, issue } = useMemo(() => {
    const mesh = meshClaims(source);
    const claims: Claim[] = [...mesh.claims, ...simpsonClaims(source), ...boundaryClaims(source)];
    return { claims: claims.sort((a, b) => a.at.start - b.at.start), issue: mesh.issue };
  }, [source]);
  const decls = useMemo(() => meshDeclarations(lean.length <= maxLean ? lean : ''), [lean]);
  const claim = claims[selected];
  const matches = decls.filter(d => {
    if (claim?.family === 'boundary') return d.boundary?.kind === claim.kind;
    if (claim?.family === 'simpson') return !!d.simpson;
    return d.relation && d.relation.family === claim?.family;
  });
  const index = target ?? (decls.length === 1 ? 0 : matches.length === 1 ? decls.indexOf(matches[0]!) : -1);
  const decl = decls[index];
  const review = claim && decl ? compare(claim, decl) : undefined;
  const exampleSimpson = source === simpsonSource && lean === simpsonDraft;
  const exampleBoundary = source === boundarySource && lean === boundaryDraft;
  const demo = exampleBoundary || exampleSimpson || (source === meshSample && lean === example);
  const edits = Object.values(decisions).flatMap(d => d.edits);
  const copy = applyChanges(lean, edits);
  const edited = useMemo(() => (copy === lean ? decls : meshDeclarations(copy)), [copy, decls, lean]);
  const verified = edited[index];
  const after = verified && claim ? compare(claim, verified) : undefined;
  const decision = decisions[index];
  const proposed =
    frozen && !decision && review?.edits.length ? meshDeclarations(applyChanges(lean, review.edits))[index] : undefined;
  function changeSource(value: string) {
    setSource(value);
    select(0);
    choose(undefined);
  }
  function changeLean(value: string) {
    setLean(value);
    choose(undefined);
  }
  function decide(changes: Change[]) {
    record({ ...decisions, [index]: { claim: selected, edits: changes } });
  }
  function toggle(active: boolean) {
    freeze(active);
    record({});
    window.scrollTo(0, 0);
  }
  function describe(c: Claim) {
    if (c.family === 'boundary') return t(...titles[c.kind]);
    if (c.family === 'simpson')
      return c.even ? t('Simpson · 偶数分段', 'Simpson · even count') : t('Simpson · 任意分段', 'Simpson · any count');
    const family = c.family === 'square' ? t('二次函数', 'Quadratic') : t('一般函数', 'General function');
    return family + ' · ' + t(...directions[c.direction]);
  }
  return (
    <div class="fixed-mesh">
      <div class="intro">
        <div class="row">
          <h1>
            {claim?.family === 'boundary'
              ? t('假设能放宽到哪一步？', 'How far can the assumptions be relaxed?')
              : claim?.family === 'simpson'
                ? t('复合 Simpson 公式 · 核对前提', 'Composite Simpson rule · Check assumptions')
                : t('对照固定 Lean 稿', 'Check a fixed Lean draft')}
          </h1>
          {frozen && (exampleSimpson || exampleBoundary) && (
            <button
              onClick={() => {
                toggle(false);
                changeSource('');
                changeLean('');
              }}
            >
              {t('试用自己的稿件', 'Use my manuscript')}
            </button>
          )}
          {!frozen && (
            <button class="plain" onClick={close}>
              {t('返回原稿复核', 'Back to manuscript review')}
            </button>
          )}
        </div>
        <p>
          {t(
            '在本机对照题面与固定的 Lean 稿。逐条决定是否修改副本。参考证明可下载后用 Lean 核验。',
            'Compare the manuscript with a fixed Lean draft locally. Choose edits one at a time. Download the proofs to check them in Lean.',
          )}
        </p>
      </div>
      {!frozen && (
        <>
          <div class="spread detail fixed-inputs">
            <Editor t={t} value={source} update={changeSource} loading={loading} setLoading={setLoading} />
            <Editor t={t} value={lean} update={changeLean} lean loading={loading} setLoading={setLoading} />
          </div>
          {combined ? (
            <div class="notice">
              {t(
                '原文含一段 Lean 附录。可按代码围栏拆分到两个输入框。',
                'One fenced Lean appendix found. Split it into the two inputs.',
              )}
              <button
                disabled={loading}
                onClick={() => {
                  changeSource(combined.source);
                  changeLean(combined.lean);
                }}
              >
                {lean
                  ? t('用附录替换右侧稿件', 'Replace the draft with the appendix')
                  : t('提取 Lean 附录', 'Extract Lean appendix')}
              </button>
            </div>
          ) : (
            <div class="row fixed-actions">
              {!source && !lean && (
                <>
                  <button
                    disabled={loading}
                    onClick={() => {
                      changeSource(meshSample);
                      changeLean(example);
                    }}
                  >
                    {t('试用两条示例', 'Try two examples')}
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => {
                      changeSource(simpsonSource);
                      changeLean(simpsonDraft);
                    }}
                  >
                    {t('试用 Simpson 示例', 'Try the Simpson example')}
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => {
                      changeSource(boundarySource);
                      changeLean(boundaryDraft);
                    }}
                  >
                    {t('试用三道边界题', 'Try three boundary cases')}
                  </button>
                </>
              )}
              <span>
                {t(
                  '也可在左侧打开带 Lean 代码块的题面。',
                  'You can also open a problem with a fenced Lean appendix on the left.',
                )}
              </span>
            </div>
          )}
          {source && !combined && !claims.length && (
            <p role="alert">
              {issue
                ? t(...issue)
                : t(
                    '请按示例提供完整的边界条件与结论、Simpson 求和式或梯形公式的步长推论。',
                    'Follow an example with all assumptions and the goal, the Simpson sum, or a trapezoidal step bound.',
                  )}
            </p>
          )}
          {lean && !decls.length && (
            <p role="alert">
              {t(
                '请提供含具名 theorem 或 lemma 的 Lean 稿。',
                'Provide a Lean draft containing a named theorem or lemma.',
              )}
            </p>
          )}
        </>
      )}
      {!!claims.length && !!decls.length && (!combined || frozen) && (
        <div class="fixed-selection">
          <div class="spread detail">
            <label>
              {t('核对哪一句？', 'Which claim?')}
              <select
                value={String(selected)}
                onChange={e => {
                  select(Number(e.currentTarget.value));
                  choose(undefined);
                }}
              >
                {claims.map((s, i) => (
                  <option key={s.at.start} value={String(i)}>
                    L{s.at.line} · {describe(s)}
                    {(s.at.line === claims[i - 1]?.at.line || s.at.line === claims[i + 1]?.at.line) &&
                      t(' · 第 ' + (i + 1) + ' 条', ' · Claim ' + (i + 1))}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('对应的 Lean 声明', 'Corresponding declaration')}
              <select value={String(index)} onChange={e => choose(Number(e.currentTarget.value))}>
                <option value="-1">{t('选择声明', 'Choose a declaration')}</option>
                {decls.map((d, i) => (
                  <option key={d.start} value={String(i)}>
                    L{d.heading.line} · {d.heading.qualifiedName}
                    {decisions[i]
                      ? decisions[i].edits.length
                        ? t(' · 已改副本', ' · Edited copy')
                        : t(' · 保留', ' · Kept')
                      : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!frozen && (
            <button disabled={loading || !decl || !claim} class="primary" onClick={() => toggle(true)}>
              {t('固定两份输入并核对', 'Freeze inputs and compare')}
            </button>
          )}
        </div>
      )}
      {frozen && (
        <>
          {claim && decl && review && (
            <>
              {claim.family === 'boundary' ? (
                <BoundaryReview
                  key={index + '-' + selected}
                  t={t}
                  claim={claim}
                  decl={decl}
                  copy={decision?.claim === selected && decision.edits.length ? verified : undefined}
                />
              ) : claim.family === 'simpson' ? (
                <SimpsonReview key={index} t={t} claim={claim} decl={decl} />
              ) : (
                <Evidence t={t} claim={claim} decl={decl} />
              )}
              <details class="fixed-original">
                <summary>{t('查看整条声明与原文上下文', 'View statement and manuscript context')}</summary>
                <div class="spread detail">
                  <pre>{source}</pre>
                  <pre>{decl.statement}</pre>
                </div>
              </details>
              <section class="fixed-edit">
                {decision ? (
                  <>
                    <h2>
                      {t('原文', 'Source')} L{claims[decision.claim]!.at.line} · {decl.heading.qualifiedName} ·{' '}
                      {decision.edits.length ? t('已修改副本', 'Copy revised') : t('保留原稿', 'Draft kept')}
                    </h2>
                    {decision.edits.length > 0 && after && verified && (
                      <>
                        <pre>
                          {'agreement' in after ? (
                            (verified.boundary?.text ?? verified.simpson?.header)
                          ) : (
                            <>
                              {verified.call?.text}
                              {'\n'}
                              {verified.relation?.text}
                            </>
                          )}
                        </pre>
                        {decision.claim === selected ? (
                          <p role="status">
                            {t('副本重新对照结果', 'Rechecked copy')} ·{' '}
                            {'agreement' in after ? (
                              <>
                                {claim.family === 'boundary'
                                  ? t('边界条件', 'Boundary condition')
                                  : t('分段条件', 'Panel condition')}{' '}
                                {t(...labels[after.agreement])}
                                {after.agreement === 'same' &&
                                  verified.simpson?.status === 'even' &&
                                  t(
                                    '。偶数条件排除了 N = 3，完整组覆盖 [0,1]。',
                                    '. Evenness excludes N = 3. Complete pairs cover [0,1].',
                                  )}
                              </>
                            ) : (
                              <>
                                {t('参数', 'Arguments')} {t(...labels[after.order])} · {t('方向', 'Direction')}{' '}
                                {t(...labels[after.direction])}
                              </>
                            )}
                          </p>
                        ) : (
                          <p>
                            {t(
                              '这项决定来自另一条原句，请先核对配对。',
                              'This decision belongs to a different source claim. Check the pairing.',
                            )}
                          </p>
                        )}
                      </>
                    )}
                    <button
                      onClick={() => {
                        const next = { ...decisions };
                        delete next[index];
                        record(next);
                      }}
                    >
                      {t('撤回本条决定', 'Undo this decision')}
                    </button>
                  </>
                ) : (
                  <>
                    {!!review.edits.length && (
                      <>
                        <h2>{t('建议改动 · 仅此声明', 'Proposed change · This declaration only')}</h2>
                        <div class="fixed-diff">
                          <del>{excerpt(decl, review)}</del>
                          <ins>{proposed && excerpt(proposed, review)}</ins>
                        </div>
                      </>
                    )}
                    {!review.edits.length &&
                      ('agreement' in review
                        ? review.agreement !== 'same'
                        : review.direction !== 'same' || review.order !== 'same') && (
                        <p>
                          {t(
                            '请人工处理这一处。没有可自动替换的片段。',
                            'Check this step manually. No replacement is available.',
                          )}
                        </p>
                      )}
                    <div class="row fixed-actions">
                      {!!review.edits.length && (
                        <button class="primary" onClick={() => decide(review.edits)}>
                          {t('在副本中应用并重查', 'Apply to copy and recheck')}
                        </button>
                      )}
                      <button onClick={() => decide([])}>{t('保留这一条', 'Keep this statement')}</button>
                    </div>
                  </>
                )}
              </section>
            </>
          )}
          <div class="fixed-files">
            <p>
              {t('列出的定理', 'Listed theorems')} {decls.length} · {t('已作决定', 'Decisions')}{' '}
              {Object.keys(decisions).length} · {t('副本改动', 'Edited in copy')}{' '}
              {Object.values(decisions).filter(v => v.edits.length).length}
            </p>
            <div class="row fixed-actions">
              {claim?.family === 'simpson' && decl && (
                <button
                  onClick={() =>
                    save(
                      'SimpsonReview.md',
                      simpsonReport(claim, decl, t, decision?.edits.length ? verified : undefined),
                    )
                  }
                >
                  {t('下载本条复核报告', 'Download step report')}
                </button>
              )}
              <button onClick={() => save('Original.lean', lean)}>
                {t('下载原始 Lean 稿', 'Download original Lean')}
              </button>
              {edits.length > 0 && (
                <button class="primary" onClick={() => save('Revised.lean', copy)}>
                  {t('下载修订副本', 'Download revised copy')}
                </button>
              )}
              <button class="plain" onClick={() => toggle(false)}>
                {t('清除决定并返回输入', 'Clear decisions and edit inputs')}
              </button>
            </div>
            <p class="fine">
              {t(
                '上方对照始终显示原稿。副本只写入已应用的改动。请另行核对其他声明、假设和证明占位符。',
                'The comparison shows the original. Only accepted changes enter the copy. Check other statements, assumptions and proof placeholders separately.',
              )}
            </p>
          </div>
        </>
      )}
      <Reply key={String(frozen) + '-' + selected + '-' + index + '-' + String(demo)} t={t} demo={demo} code={code} />
    </div>
  );
}

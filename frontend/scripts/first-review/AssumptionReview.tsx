import { useMemo, useRef, useState } from 'preact/hooks';
import { ArgumentReview } from './ArgumentReview';
import { save, type Translate } from './frame';
import { comparison, evaluate, pointText, variables, type Comparison, type Point } from './affine';
import {
  certificate,
  check,
  declarations,
  formulaProblem,
  leanExample,
  leanProblem,
  premiseStatus,
  replay,
  report,
  sumExample,
  steps,
  weightExample,
  type Check,
  type Problem,
} from './assumptions';

declare const PAPER_REFERENCES: { advection: string };
function Calculation({ result, t, old }: { result: Check; t: Translate; old?: Point }) {
  const { given, goals, verdict, kept } = result;
  const prior = old && replay(old, given, goals);
  return (
    <section class={'sheet assumption-result ' + verdict.status} aria-live="polite">
      <h2>{premiseStatus(verdict.status, t)}</h2>
      {prior && (
        <p class="previous">
          {t('上一个反例', 'Earlier witness')} · {pointText(old!)}
          <br />
          {prior.stillFails
            ? t('仍满足所有前提，仍是反例。', 'Still satisfies every premise and refutes the goal.')
            : t('被以下条件排除', 'Excluded by') + '  ' + prior.excluded.map(l => l.text).join(', ')}
        </p>
      )}
      {verdict.status === 'empty' ? (
        <>
          <p>
            {t(
              '这些条件没有共同取值。请先修改下列冲突条件中的一条。',
              'No assignment satisfies the assumptions. Change one of these conflicting conditions.',
            )}
          </p>
          <pre>{kept.map(h => h.text).join('\n')}</pre>
        </>
      ) : (
        <>
          {verdict.status === 'valid' && (
            <>
              <p>
                {kept.length
                  ? t(
                      '保留下面这组前提就足够。再删其中任意一条都会出现反例。',
                      'These assumptions suffice. Removing any one from this set yields a counterexample.',
                    )
                  : t('对所有实数成立，可以去掉全部前提。', 'True for all real inputs. All premises may be removed.')}
              </p>
              {!!kept.length && <pre>{kept.map(h => h.text).join('   ∧   ')}</pre>}
            </>
          )}
          <p class="point-caption">
            {verdict.status === 'valid'
              ? t('满足前提的一组取值', 'A feasible assignment')
              : t('代入检查', 'Substitute')}
          </p>
          <div class="assumption-point">{pointText(verdict.point)}</div>
          <table>
            <thead>
              <tr>
                <th>{t('条件或结论', 'Statement')}</th>
                <th>{t('代入后', 'At this point')}</th>
                <th>{t('结果', 'Result')}</th>
              </tr>
            </thead>
            <tbody>
              {[...given, ...goals].map((line, i) => {
                const value = evaluate(line, verdict.point)!;
                return (
                  <tr key={i} class={value.ok ? '' : 'failed-row'}>
                    <td>
                      {i >= given.length ? '⇒ ' : ''}
                      {line.text}
                    </td>
                    <td>{value.values}</td>
                    <td>{value.ok ? t('真', 'True') : t('假', 'False')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {verdict.status === 'valid' && (
            <p class="fine">
              {t(
                '已用精确消元检查所有违反结论的情形。表中取值用于确认前提可满足。',
                'Elimination excludes every violation of the goal. The table shows that the premises can be satisfied.',
              )}
            </p>
          )}
        </>
      )}
      {result.derivation.length > 0 && (
        <details class="assumption-steps">
          <summary>{t('展开消元过程', 'Show elimination')}</summary>
          <p>
            {t(
              '把变量移到左边，清除正分母。每组只列实际用到的不等式。',
              'Move variables to the left and clear positive denominators. Each group lists the inequalities used.',
            )}
          </p>
          <pre>{steps(result, t)}</pre>
        </details>
      )}
    </section>
  );
}

type Selection = { all: Comparison[]; selected: Comparison[]; old?: Point };
function Experiment({ problem, t, onProof }: { problem: Problem; t: Translate; onProof: (draft: string) => void }) {
  const { goals, names, transport } = problem;
  const initial: Selection = { all: problem.given, selected: problem.given };
  const [history, record] = useState<Selection[]>([]);
  const [extra, type] = useState('');
  const [invalid, warn] = useState(false);
  const { all, selected, old } = history.at(-1) ?? initial;
  const result = useMemo(() => check(selected, goals, names), [selected, goals, names]);
  const { verdict, cuts, kept } = result;
  function update(next: Comparison[], items = all) {
    const previous = verdict.status === 'false' ? verdict.point : old;
    record([...history.slice(-39), { selected: next, all: items, old: previous }]);
    warn(false);
  }
  function toggle(item: Comparison) {
    update(all.filter(line => (line === item ? !selected.includes(line) : selected.includes(line))));
  }
  function add(raw: string) {
    const item = comparison(raw);
    if (!item || variables([item]).some(x => !names.includes(x))) {
      warn(true);
      return;
    }
    const same = all.find(line => line.text.replaceAll(' ', '') === item.text.replaceAll(' ', ''));
    if (same) {
      if (!selected.includes(same)) toggle(same);
      else warn(false);
    } else {
      if (selected.length >= 8) {
        warn(true);
        return;
      }
      const items = all.filter(line => selected.includes(line) || problem.given.includes(line));
      update([...selected, item], [...items, item]);
    }
    type('');
  }
  const removed = all.filter(h => !selected.includes(h));
  function prepareProof() {
    onProof([...selected.map(h => h.text), '→ ', '⇒ ' + goals.map(g => g.text).join(' ∧ ')].join('\n'));
  }
  return (
    <>
      {transport && (
        <div class="paper transport-note">
          <h2>
            {problem.name} · {t('先检查逆向推论', 'Check the reverse implication')}
          </h2>
          <pre>
            {transport.closed ? '|c * τ| ≤ dx' : 'c * τ ≤ dx'} ⇒ {transport.closed ? '−1 ≤ s ≤ 1' : 's ≤ 1'} · s = cτ/dx
          </pre>
          <p>
            {t(
              '因为 dx > 0，可同时除以 dx。下方检查这个步长条件能否保证两个权重非负。任意实数 s 都可取 τ = dx = 1，c = s 来实现。',
              'Divide by dx > 0. Does this bound ensure both weights are nonnegative? Any real s occurs at τ = dx = 1 and c = s.',
            )}
          </p>
        </div>
      )}
      <div class="spread detail">
        <section class="sheet assumption-choose">
          <h2>{t('保留哪些前提？', 'Which assumptions stay?')}</h2>
          <fieldset aria-label={t('本次前提', 'Selected assumptions')}>
            {all.map((line, i) => (
              <label key={i} class="tick">
                <input
                  type="checkbox"
                  checked={selected.includes(line)}
                  disabled={selected.length >= 8 && !selected.includes(line)}
                  onChange={() => toggle(line)}
                />
                {line.text}
                {!problem.given.includes(line) && <small>{t('试加', 'Added')}</small>}
              </label>
            ))}
          </fieldset>
          <form
            onSubmit={e => {
              e.preventDefault();
              add(extra);
            }}
          >
            <label for="assumption-extra">
              {t('再试一个条件', 'Test another condition')} · {names.join(', ')}
            </label>
            <div class="assumption-add">
              <input
                id="assumption-extra"
                type="text"
                value={extra}
                placeholder={problem.weights ? 's > -2' : names[0] + ' ≥ 0'}
                onInput={e => {
                  type(e.currentTarget.value);
                  warn(false);
                }}
              />
              <button disabled={!extra.trim()}>{t('加入试算', 'Add')}</button>
            </div>
          </form>
          {invalid && (
            <p role="alert">
              {t(
                '请用上面列出的变量写一个线性比较式，最多同时选八条。',
                'Use the listed variables in a single linear comparison. Select at most eight premises.',
              )}
            </p>
          )}
          {problem.weights && !selected.some(h => h.text === 's > -2') && (
            <button class="plain assumption-test" onClick={() => add('s > -2')}>
              {t('试加 s > -2', 'Try s > -2')}
            </button>
          )}
          <h3>{t('要推出的结论', 'Goal')}</h3>
          <pre>{goals.map(g => g.text).join('   ∧   ')}</pre>
          <div class="row fixed-actions">
            <button
              disabled={!history.length}
              onClick={() => {
                record(history.slice(0, -1));
                warn(false);
              }}
            >
              {t('撤回上一步', 'Undo last step')}
            </button>
            <button
              class="plain"
              disabled={!history.length}
              onClick={() => {
                record([]);
                type('');
                warn(false);
              }}
            >
              {t('恢复全部原条件', 'Restore original assumptions')}
            </button>
          </div>
        </section>
        <Calculation t={t} result={result} old={old} />
      </div>
      {verdict.status === 'false' && (
        <section class="paper assumption-cuts">
          <h2>{t('能补哪一个界？', 'Which bound is sufficient?')}</h2>
          {cuts.length > 0 ? (
            <>
              <p>
                {t(
                  '把所有反例投影到每个变量上。下面每个界单独加入就够，沿同一方向再放宽就会失败。',
                  'Each bound below excludes every counterexample on its own. Any weaker threshold in that direction would still admit a violation.',
                )}
              </p>
              <div class="row fixed-actions">
                {cuts.map(cut => (
                  <button key={cut.text} class="primary" onClick={() => add(cut.text)}>
                    {t('试加 ', 'Try ')}
                    {cut.text}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p>
              {t(
                '没有找到可显示且与结论写法不同的单变量补充界。可在左侧试加自己的条件。',
                'No new single-variable bound is available here. Try adding your own condition.',
              )}
            </p>
          )}
        </section>
      )}
      {verdict.status !== 'false' && kept.length < selected.length && (
        <div class="row fixed-actions">
          <button class="primary" onClick={() => update(kept)}>
            {verdict.status === 'valid'
              ? t('只保留充分的前提', 'Keep only the sufficient subset')
              : t('只看冲突条件', 'Keep only the conflicting subset')}
          </button>
        </div>
      )}
      {problem.weights && (
        <div class="guide">
          <h3>{t('两个权重分别需要什么？', 'What does each weight require?')}</h3>
          <p>(1 + s)/2 ≥ 0 ⇔ s ≥ −1　 ·　(1 − s)/2 ≥ 0 ⇔ s ≤ 1</p>
          <p>
            {t(
              '若已有 s ≤ 1，全部失败取值恰为 s < −1。只加 s > a 且 a < −1 时，取 s = (a−1)/2 仍会失败。',
              'Under s ≤ 1 the failures are exactly s < −1. Adding s > a with a < −1 still permits s = (a−1)/2.',
            )}
          </p>
        </div>
      )}
      <div class="row fixed-actions">
        <button
          onClick={() =>
            save('Assumptions.lean', certificate(result, problem.weights ? PAPER_REFERENCES.advection : undefined))
          }
        >
          {t('下载当前命题的 Lean 证明', 'Download Lean proof for this selection')}
        </button>
        {verdict.status !== 'empty' && selected.length < 8 && (
          <button onClick={prepareProof}>{t('用这组条件检查证明', 'Review proof with these premises')}</button>
        )}
        <button onClick={() => save('Assumptions.md', report(problem, result, removed, t, old))}>
          {t('下载复核报告', 'Download review report')}
        </button>
        {transport && (
          <button onClick={() => save('Original.lean', transport.lean)}>
            {t('下载原始 Lean 稿', 'Download original Lean')}
          </button>
        )}
        {transport?.copy && (
          <button onClick={() => save('Distance.lean', transport.copy!)}>
            {t('下载只改为 |c * τ| 的副本', 'Save copy with |c * τ| only')}
          </button>
        )}
      </div>
      <p class="fine">
        {t(
          '试算只改变当前命题。下载的证明按所选条件生成，需在本机运行 Lean 核验。',
          'The proof file uses the current selection. Run Lean locally to verify the generated theorem.',
        )}
        {transport?.copy &&
          t(
            ' 附件副本仅在原声明的 c * τ 两侧加绝对值，保留原有证明内容。',
            ' The draft copy adds absolute value bars to c * τ and retains the existing proof text.',
          )}
      </p>
    </>
  );
}

export function AssumptionReview({ t, close }: { t: Translate; close: () => void }) {
  const [proof, openProof] = useState<string>();
  const [input, setInput] = useState(weightExample);
  const [chosen, choose] = useState(0);
  const [fixed, freeze] = useState<Problem | undefined>(() => formulaProblem(weightExample));
  const [error, showError] = useState(false);
  const [loading, wait] = useState(false);
  const request = useRef(0);
  const { lean, entries } = useMemo(() => declarations(input), [input]);
  const decl = entries[chosen];
  const ready = useMemo(() => (decl ? leanProblem(lean, decl) : formulaProblem(input)), [decl, lean, input]);
  function replace(text: string) {
    request.current++;
    setInput(text);
    choose(0);
    freeze(undefined);
    showError(false);
    wait(false);
  }
  async function load(file: File) {
    const id = ++request.current;
    wait(true);
    try {
      if (file.size > 640000) throw Error();
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
      if (!text.trim() || text.length > 160000 || text.includes('\0')) throw Error();
      if (id === request.current) replace(text);
    } catch {
      if (id === request.current) showError(true);
    } finally {
      if (id === request.current) wait(false);
    }
  }
  return (
    <>
      {proof !== undefined && <ArgumentReview t={t} close={() => openProof(undefined)} initial={proof} />}
      <div class="fixed-mesh assumption-review" hidden={proof !== undefined}>
        <div class="intro">
          <div class="row">
            <h1>{t('哪些前提足以推出结论？', 'Which assumptions imply the goal?')}</h1>
            {fixed && <button onClick={() => replace('')}>{t('试用自己的定理', 'Try my theorem')}</button>}
            <button class="plain" onClick={close}>
              {t('返回原稿复核', 'Back to manuscript review')}
            </button>
          </div>
          <p>
            {t(
              '勾选或添加前提，检查反例是否仍然成立。可输入至多三个实变量的线性等式和不等式。',
              'Add or remove assumptions and retest each counterexample. Use linear equalities and inequalities in up to three real variables.',
            )}
          </p>
        </div>
        {fixed ? (
          <>
            <div class="assumption-source">
              <div class="row">
                <h2>
                  {t('固定原稿', 'Fixed input')}
                  {fixed.name ? ' · ' + fixed.name : ''}
                </h2>
                <button class="plain" onClick={() => freeze(undefined)}>
                  {t('编辑输入', 'Edit input')}
                </button>
              </div>
              <pre>{fixed.source}</pre>
            </div>
            <Experiment problem={fixed} t={t} onProof={openProof} />
          </>
        ) : (
          <section class="sheet assumption-input">
            <div class="row">
              <h2>{t('我的定理', 'My theorem')}</h2>
              <label class="upload">
                {t('打开文件', 'Open file')}
                <input
                  type="file"
                  accept=".lean,.txt,.tex,.md"
                  disabled={loading}
                  onChange={e => {
                    const file = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (file) void load(file);
                  }}
                />
              </label>
            </div>
            <p>
              {t(
                '每行一个前提，最后用 ⇒ 或 => 引出结论。多个结论以 ∧ 连接。也可粘贴具名的 Lean 声明。',
                'Write one premise per line, then ⇒ or => and a goal. Join goals with ∧. You can also paste a named Lean statement.',
              )}
            </p>
            <textarea
              aria-label={t('定理输入', 'Theorem input')}
              value={input}
              onInput={e => replace(e.currentTarget.value)}
              spellcheck={false}
              placeholder={sumExample}
            />
            <div class="row fixed-actions">
              <button onClick={() => replace(weightExample)}>{t('输运权重', 'Advection weights')}</button>
              <button onClick={() => replace(sumExample)}>{t('二元不等式', 'Two variables')}</button>
              <button onClick={() => replace(leanExample)}>{t('Lean 示例', 'Lean example')}</button>
            </div>
            {!!entries.length && (
              <label>
                {t('选择声明', 'Choose a declaration')}
                <select value={String(chosen)} onChange={e => choose(Number(e.currentTarget.value))}>
                  {entries.map((d, i) => (
                    <option key={i} value={String(i)}>
                      L{d.heading.line} · {d.heading.qualifiedName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p class="fine">
              {t(
                '变量用单个小写英文字母，最多八条前提、三条结论。分数用 1/2。Lean 请显式声明实变量和前提，乘法写 *。',
                'Use single lowercase letters, at most eight premises and three goals. Write fractions as 1/2. In Lean bind real variables and premises explicitly and write products with *.',
              )}
            </p>
            {input.trim() && !ready && (
              <p role="alert">
                {t(
                  '待人工核对。请检查整条声明、额外前提、非线性项和变量范围。',
                  'Manual review needed. Check the full statement, extra assumptions, nonlinear terms and variable scope.',
                )}
              </p>
            )}
            {error && (
              <p role="alert">
                {t(
                  '文件读取失败。请使用 UTF-8 文本，最多 160,000 字符。',
                  'Cannot read file. Use UTF-8 text with up to 160,000 characters.',
                )}
              </p>
            )}
            <div class="row fixed-actions">
              <button class="primary" disabled={loading || !ready} onClick={() => freeze(ready)}>
                {t('固定并检查', 'Freeze and check')}
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

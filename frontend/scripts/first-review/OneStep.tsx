import { useState } from 'preact/hooks';
import { showPage, save, type Translate } from './frame';
import { checkStep, example, bound } from './step';

function Answer({ result, t }: { result: ReturnType<typeof checkStep>; t: Translate }) {
  if ('error' in result) {
    const explanation = {
      empty: t('请填入前提和结论。', 'Enter the assumptions and the conclusion.'),
      length: t('最多填写 12 行前提。', 'Use up to 12 assumptions.'),
      syntax: t(
        '请将这一行写成一条整系数多项式等式或不等式。分式可以先乘去正的常数分母。',
        'Use one polynomial relation per line with integer coefficients. Clear positive numerical denominators first.',
      ),
      variables: t('请将问题缩小到至多两个实变量。', 'Use at most two real variables.'),
      constant: t('请至少使用一个实变量。', 'Include at least one real variable.'),
    };
    return (
      <div role="alert">
        <h2>{t('有一处需要确认', 'Please check the input')}</h2>
        {result.original && <blockquote>{result.original}</blockquote>}
        <p>{explanation[result.error!]}</p>
      </div>
    );
  }
  const { witness, tested, examined, variables } = result;
  if (!witness)
    return (
      <>
        <h2>
          {tested
            ? t('在试代范围内没有发现反例', 'No counterexample in this range')
            : t('范围内没有满足前提的整数取值', 'No integer sample met the assumptions')}
        </h2>
        <p>
          {t(
            '共检查 ' + examined + ' 组整数取值，其中 ' + tested + ' 组满足所有前提。',
            'Checked ' + examined + ' integer assignments. ' + tested + ' met all assumptions.',
          )}
        </p>
        <p class="notice">
          {t(
            '结论仍待证明。请检查非整数取值和范围之外的情形。',
            'The claim remains open. Check non-integers and values outside the range.',
          )}
        </p>
      </>
    );
  const value = variables.map((v, i) => v + ' = ' + witness.values[i]).join(', ');
  const binding = variables.map((v, i) => v + ' → ' + (i ? 'a' : 'x')).join(', ');
  return (
    <>
      <h2>{t('前提成立，结论失效', 'Assumptions hold, conclusion fails')}</h2>
      <div class="answer">{value}</div>
      <p>{t('请先核对这组取值是否符合原文的全部条件。', 'Check whether your manuscript allows these values.')}</p>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>{t('原行', 'Original')}</th>
              <th>{t('左侧', 'Left')}</th>
              <th>{t('右侧', 'Right')}</th>
              <th>{t('判断', 'Result')}</th>
            </tr>
          </thead>
          <tbody>
            {witness.rows.map((row, i) => (
              <tr key={i} class={row.holds ? '' : 'attention'}>
                <td>{row.original}</td>
                <td>{String(row.lhs)}</td>
                <td>{String(row.rhs)}</td>
                <td>{row.holds ? t('成立', 'Holds') : t('不成立', 'Fails')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>{t('查看 Lean 命题和变量对应', 'Lean statement and variable mapping')}</summary>
        <p>{binding}</p>
        <pre>{witness.proof}</pre>
      </details>
      <p>
        {t(
          '页面完成了整数代入。下载的实数反例证明需另用 Lean 核验。',
          'This page evaluates integers. Run Lean separately to check the generated real-valued witness.',
        )}
      </p>
      <button onClick={() => save('Step.lean', witness.proof)}>{t('下载 Step.lean', 'Download Step.lean')}</button>
    </>
  );
}
function Step({ t }: { t: Translate }) {
  const [given, setGiven] = useState(example.given),
    [goal, setGoal] = useState(example.goal);
  const [result, show] = useState<ReturnType<typeof checkStep> | undefined>(() => checkStep(given, goal));
  const initial = given === example.given && goal === example.goal;
  function reset(clear: boolean) {
    setGiven(clear ? '' : example.given);
    setGoal(clear ? '' : example.goal);
    show(clear ? undefined : checkStep(example.given, example.goal));
  }
  return (
    <>
      <div class="intro">
        <h1>{t('这一步能从前提推出吗？', 'Does this step follow?')}</h1>
        <p>
          {t(
            '写下需要核对的一步。本页在 −' + bound + ' 到 ' + bound + ' 之间找满足所有前提、却能推翻结论的整数取值。',
            'Check one inference. The search tests integers from −' +
              bound +
              ' to ' +
              bound +
              ' against every assumption and the conclusion.',
          )}
        </p>
      </div>
      <div class="spread">
        <form
          class="paper"
          onSubmit={event => {
            event.preventDefault();
            show(checkStep(given, goal));
          }}
        >
          <div class="row">
            <h2>{initial ? t('步长上界示例', 'Step-size example') : t('你的推理', 'Your inference')}</h2>
            <button type="button" class="plain" onClick={() => reset(initial)}>
              {initial ? t('换成我的原稿', 'Try my own step') : t('恢复示例', 'Load example')}
            </button>
          </div>
          <label>
            {t('前提，每行一条', 'Assumptions, one per line')}
            <textarea
              rows={4}
              value={given}
              spellcheck={false}
              onInput={e => {
                setGiven(e.currentTarget.value);
                show(undefined);
              }}
            />
          </label>
          <label>
            {t('需要核对的结论', 'Conclusion')}
            <input
              value={goal}
              spellcheck={false}
              onInput={e => {
                setGoal(e.currentTarget.value);
                show(undefined);
              }}
            />
          </label>
          <button type="submit" class="primary">
            {t('检查这一步', 'Check this step')}
          </button>
          <p>
            {t(
              '支持 1–2 个实变量，每项至多含一个字母变量，幂次为 1–12。可写 3x²、|E|、x^2、Δt 和 ≤。最多 12 条前提。',
              'Use one or two real variables, at most one letter per term, with powers 1–12. Try 3x², |E|, x^2, Δt or ≤. Up to 12 assumptions.',
            )}
          </p>
        </form>
        <section class="sheet" aria-live="polite">
          {result ? (
            <Answer result={result} t={t} />
          ) : (
            <>
              <h2>{t('待核查', 'Ready to check')}</h2>
              <p>
                {t(
                  '请完整列出原文中的边界、取值范围和额外假设。',
                  'Include all relevant bounds, domains and extra assumptions.',
                )}
              </p>
            </>
          )}
        </section>
      </div>
      {initial && (
        <div class="guide">
          <h3>{t('为什么这一步容易写错？', 'Where does this inference go wrong?')}</h3>
          <p>
            {t(
              '2|E| ≤ h² 和 |E| ≤ 2 都限制误差。若把前提第 2 行改成 2|E| = h²，就有 h² ≤ 4，进而 h ≤ 2。试着只改这一个符号。',
              'Both inequalities bound the error. Changing line 2 to 2|E| = h² gives h² ≤ 4 and hence h ≤ 2. Try changing just that symbol.',
            )}
          </p>
        </div>
      )}
    </>
  );
}
showPage(t => <Step t={t} />);

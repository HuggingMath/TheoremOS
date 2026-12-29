import { useEffect, useRef, useState } from 'preact/hooks';
import { cantorExample } from '../problemExamples';
import { Icon } from './ui/Icon';
import { MathFormula } from './ui/MathFormula';
import { researchEntryQuery, type ResearchEntry } from './researchEntry';
import {
  approvePracticePlan,
  changePracticePlan,
  currentPracticeGuidance,
  exportPracticeRecord,
  initialPracticeState,
  practiceAcceptedSource,
  practiceFailedSource,
  practiceHasRepair,
  practiceStorageKey,
  recordedPracticeEvidence,
  restorePracticeState,
  savePracticeReceipt,
  sendPracticeGuidance,
  type PracticeInstruction,
  type PracticePlan,
  type PracticeState,
} from './researchPracticeModel';

export type ResearchPracticeProps = { language?: 'zh' | 'en'; onExit?(): void; onPrepare?(entry: ResearchEntry): void };
type Panel = 'plan' | 'diagonal' | 'injection' | 'evidence';

export function ResearchPractice({ language = 'zh', onExit, onPrepare }: ResearchPracticeProps) {
  const tx = (zh: string, en: string) => (language === 'en' ? en : zh);
  const [persisted, setPersisted] = useState<{ state: PracticeState; storageError: boolean }>(() => {
    let state = initialPracticeState();
    try {
      state = restorePracticeState(localStorage.getItem(practiceStorageKey));
      localStorage.setItem(practiceStorageKey, JSON.stringify(state));
      return { state, storageError: false };
    } catch {
      return { state, storageError: true };
    }
  });
  const { state, storageError } = persisted;
  const [draft, setDraft] = useState<PracticePlan>({ ...state.plan });
  const [panel, setPanel] = useState<Panel>(state.savedReceipt ? 'evidence' : state.approvedRevision ? 'injection' : 'plan');
  const [instruction, setInstruction] = useState<PracticeInstruction>('swap-arguments'),
    [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const content = useRef<HTMLDivElement>(null),
    previousPanel = useRef(panel);
  const approved = state.approvedRevision === state.revision,
    repaired = practiceHasRepair(state);
  const guidance = currentPracticeGuidance(state);
  const dirty = draft.route !== state.plan.route || draft.note.trim() !== state.plan.note;
  const date = (at: string) => new Date(at).toLocaleString(language === 'en' ? 'en-US' : 'zh-CN');
  const entry: ResearchEntry = { kind: 'statement', template: cantorExample.id, environment: cantorExample.environment, language };
  function setState(next: PracticeState) {
    try {
      localStorage.setItem(practiceStorageKey, JSON.stringify(next));
      setPersisted({ state: next, storageError: false });
    } catch {
      setPersisted({ state: next, storageError: true });
    }
  }
  useEffect(() => {
    if (previousPanel.current === panel) return;
    previousPanel.current = panel;
    const heading = content.current?.querySelector('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }, [panel]);

  function updatePlan() {
    const next = changePracticePlan(state, draft);
    setState(next);
    setDraft({ ...next.plan });
    setPanel('plan');
    setMessage(
      tx(
        `计划已保存为 v${next.revision}，请核对后批准。`,
        `Plan v${next.revision} is saved. Review it before approving.`,
      ),
    );
  }
  function reset() {
    const next = initialPracticeState();
    setState(next);
    setDraft({ ...next.plan });
    setPanel('plan');
    setInstruction('swap-arguments');
    setNote('');
    setMessage(tx('练习已重置。', 'The exercise has been reset.'));
  }
  function download() {
    const objectUrl = URL.createObjectURL(
      new Blob([JSON.stringify(exportPracticeRecord(state), null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'theoremos-practice.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    setMessage(tx('已准备练习记录下载。', 'The exercise record is ready to download.'));
  }
  const nodes: { id: Panel; title: string; detail: string; disabled: boolean }[] = [
    { id: 'plan', title: tx('确认研究计划', 'Review the plan'), detail: `v${state.revision}`, disabled: false },
    {
      id: 'diagonal',
      title:
        state.plan.route === 'direct'
          ? tx('查看首次尝试', 'Inspect the first attempt')
          : tx('先排除满射', 'Rule out a surjection first'),
      detail: state.plan.route === 'direct' ? tx('查看两段证明', 'Review both proofs') : 'no_surjection',
      disabled: !approved,
    },
    {
      id: 'injection',
      title: tx('修正单射证明', 'Repair the injection argument'),
      detail: repaired ? 'inj q p hq' : 'inj p q hq',
      disabled: !approved,
    },
    {
      id: 'evidence',
      title: tx('查看检查回执', 'Read the check receipts'),
      detail: tx('完整原题 · 两个目标', 'Whole problem · Both goals'),
      disabled: !repaired,
    },
  ];

  return (
    <article class="research-practice" data-research-practice data-practice-revision={state.revision}>
      <div class="practice-heading">
        <div>
          <h1>{tx('练习证明康托尔定理', 'Practise proving Cantor’s theorem')}</h1>
          <p>
            {tx(
              '选择计划后点击「批准计划」。如果改过计划，请先保存。接着查看 Lean 的检查结果，选择怎样补全证明。',
              'Choose a plan, save any changes and click “Approve plan”. Then inspect the Lean checks and choose how to complete the proof.',
            )}
          </p>
        </div>
        {onExit && (
          <button type="button" class="text-button" onClick={onExit}>
            <Icon name="arrow-left" />
            {tx('返回', 'Back')}
          </button>
        )}
      </div>
      <nav class="practice-examples" aria-label={tx('其他练习', 'More exercises')}>
        <a href={`set-steps.html?lang=${language}`}>{tx('写集合证明', 'Prove set identities')}</a>
        <a href={`one-step.html?lang=${language}`}>{tx('核对自己的推理', 'Check an inference')}</a>
        <a href={`example-strip.html?lang=${language}`}>{tx('复算论文例 4.20', 'Recompute Example 4.20')}</a>
        <a href={`paper-review.html?lang=${language}`}>{tx('复核论文推导', 'Review a proof excerpt')}</a>
      </nav>
      <div class="practice-notice">
        <Icon name="play" />
        <p>
          {tx(
            '这次练习使用已保存的证明示例。你可以尝试不同的选择，比较对应的 Lean 检查结果。',
            'Try different choices and compare the Lean results from saved proofs.',
          )}
        </p>
      </div>
      <section class="practice-problem" aria-labelledby="practice-problem-title">
        <h2 id="practice-problem-title">{tx('集合与幂集', 'A set and its power set')}</h2>
        <p>
          {tx(
            '用 𝒫(α) 表示集合 α 的所有子集组成的集合。证明从 α 到 𝒫(α) 没有满射，从 𝒫(α) 到 α 也没有单射。',
            'Let 𝒫(α) be the set of all subsets of α. Prove that there is no surjection from α onto 𝒫(α) and no injection from 𝒫(α) into α.',
          )}
        </p>
        <div class="practice-targets">
          <div>
            <code>no_surjection</code>
            <MathFormula source="\nexists f : \alpha \twoheadrightarrow \mathcal{P}(\alpha)" />
          </div>
          <div>
            <code>no_injection</code>
            <MathFormula source="\nexists g : \mathcal{P}(\alpha) \hookrightarrow \alpha" />
          </div>
        </div>
      </section>
      <nav class="practice-roadmap" aria-label={tx('交互研究路线', 'Interactive research route')}>
        <ol>
          {nodes.map(node => (
            <li key={node.id}>
              <button
                type="button"
                data-practice-node={node.id}
                disabled={node.disabled}
                aria-current={panel === node.id ? 'step' : undefined}
                onClick={() => setPanel(node.id)}
              >
                <span>{node.title}</span>
                <small>{node.detail}</small>
              </button>
            </li>
          ))}
        </ol>
        <p>
          {state.plan.route === 'split'
            ? tx(
                '先核对对角线论证，再修正第二个目标中的参数顺序，最后查看两个目标的回执。',
                'Check the diagonal argument, correct the argument order in the second proof, then inspect both receipts.',
              )
            : tx(
                '查看完整候选，对照 Lean 需要的等式和已有的等式来修正证明。',
                'Inspect the whole candidate and compare the equality Lean expects with the one in the proof.',
              )}
        </p>
      </nav>
      <div class="practice-content" ref={content} data-practice-panel={panel}>
        {panel === 'plan' && (
          <section aria-labelledby="practice-plan-title">
            <h2 id="practice-plan-title">{tx('这条路线怎样推进', 'Choose how to approach the problem')}</h2>
            <form
              onSubmit={event => {
                event.preventDefault();
                updatePlan();
              }}
            >
              <fieldset class="practice-options">
                <legend>{tx('选择计划', 'Choose a plan')}</legend>
                <label>
                  <input
                    type="radio"
                    name="practice-route"
                    value="direct"
                    checked={draft.route === 'direct'}
                    onChange={() => setDraft({ ...draft, route: 'direct' })}
                  />
                  <span>
                    <strong>{tx('先看直接尝试', 'Inspect a direct attempt')}</strong>
                    <span>
                      {tx(
                        '查看两个目标的候选证明，找出 Lean 拒绝的那一步。',
                        'Inspect the candidate for both goals and locate the step Lean rejects.',
                      )}
                    </span>
                  </span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="practice-route"
                    value="split"
                    checked={draft.route === 'split'}
                    onChange={() => setDraft({ ...draft, route: 'split' })}
                  />
                  <span>
                    <strong>{tx('分开处理两个目标', 'Handle the goals separately')}</strong>
                    <span>
                      {tx(
                        '先用对角线法排除满射，再看假设有单射会导致什么矛盾。',
                        'Rule out surjectivity by diagonalization, then derive a contradiction from injectivity.',
                      )}
                    </span>
                  </span>
                </label>
              </fieldset>
              <label class="practice-field" htmlFor="practice-plan-note">
                {tx('计划备注（随练习保存）', 'Plan note (saved with the exercise)')}
                <textarea
                  id="practice-plan-note"
                  rows={2}
                  maxLength={600}
                  value={draft.note}
                  onInput={event => setDraft({ ...draft, note: event.currentTarget.value })}
                  placeholder={tx(
                    '例如，先检查对角集的定义，再核对单射性用到了哪条等式。',
                    'Check the definition of the diagonal set and the equality used for injectivity.',
                  )}
                />
              </label>
              <div class="practice-actions">
                <button type="submit" class="button" data-practice-save-plan disabled={!dirty}>
                  {tx('保存计划修改', 'Save plan changes')}
                </button>
                <button
                  type="button"
                  class="button primary"
                  data-practice-approve
                  disabled={dirty || approved}
                  onClick={() => {
                    setState(approvePracticePlan(state));
                    setPanel('diagonal');
                    setMessage(tx(`已批准计划 v${state.revision}。`, `Plan v${state.revision} is approved.`));
                  }}
                >
                  {approved
                    ? tx(`已批准 v${state.revision}`, `v${state.revision} approved`)
                    : tx(`批准计划 v${state.revision}`, `Approve plan v${state.revision}`)}
                </button>
              </div>
              {dirty && (
                <p class="practice-hint">
                  {tx('请先保存修改，再批准这一版计划。', 'Save your changes before approving this version.')}
                </p>
              )}
            </form>
            <p class="practice-hint">
              {tx(
                '修改已批准的计划后，需要重新批准；后续指导与回执会绑定到新版本。',
                'Changing an approved plan requires a new approval. Subsequent guidance and receipt references belong to that version.',
              )}
            </p>
          </section>
        )}
        {panel === 'diagonal' && (
          <section aria-labelledby="practice-diagonal-title">
            <h2 id="practice-diagonal-title">{tx('第二段证明卡在哪里？', 'Where does the second proof fail?')}</h2>
            <div class="practice-deductions">
              <div>
                <h3>
                  <code>no_surjection</code>
                </h3>
                <p>
                  {tx(
                    '给定 f，取对角集 D = {a | a ∉ f(a)}。若 f(x) = D，则 x ∈ D 当且仅当 x ∉ D，产生矛盾。',
                    'Take D = {a | a ∉ f(a)}. If f(x) = D, then x ∈ D exactly when x ∉ D, a contradiction.',
                  )}
                </p>
              </div>
              <div>
                <h3>
                  <code>inj p q hq</code>
                </h3>
                <p>
                  {tx(
                    '假设 g 是单射，把映到同一点的子集取并，就能构造上一步已排除的满射。要证明这个构造成立，需从 hq : g q = g p 推出 q = p。当前写法要求的等式方向相反。',
                    'Assume g is injective. Taking the union of all subsets mapped to each point would give the surjection just ruled out. This needs q = p from hq : g q = g p. The current call expects the reverse equality.',
                  )}
                </p>
              </div>
            </div>
            <details class="practice-source">
              <summary>{tx('查看失败的候选', 'Inspect the failed candidate')}</summary>
              <pre>
                <code>{practiceFailedSource}</code>
              </pre>
            </details>
            <button type="button" class="button primary" data-practice-next onClick={() => setPanel('injection')}>
              {tx('给出修复指导', 'Give repair guidance')}
              <Icon name="arrow-right" />
            </button>
          </section>
        )}
        {panel === 'injection' && (
          <section aria-labelledby="practice-injection-title">
            <h2 id="practice-injection-title">{tx('你的指导会改变哪一步', 'See what your guidance changes')}</h2>
            <p>
              {tx(
                `计划 v${state.revision} 中第一个目标已通过。第二段证明里的 hq 是 g q = g p，而 inj p q 要求 g p = g q。`,
                `Plan v${state.revision} proves the first goal. In the second proof, hq gives g q = g p, but inj p q expects g p = g q.`,
              )}
            </p>
            {guidance.map(item => (
              <div
                class={`practice-outcome${item.accepted ? ' is-accepted' : ''}`}
                key={item.id}
                data-practice-guidance={item.accepted ? 'accepted' : 'declined'}
              >
                <h3>
                  {tx('指导回执', 'Guidance receipt')} {item.id} ·{' '}
                  {item.accepted ? tx('已采纳', 'Accepted') : tx('未采纳', 'Declined')}
                </h3>
                <p>
                  {item.accepted
                    ? tx(
                        '交换参数后，inj q p hq 给出 q = p。代入后即可完成证明，核对两个目标的回执。',
                        'Swapping the arguments gives q = p by inj q p hq. Substitute this equality to finish the proof and inspect both receipts.',
                      )
                    : tx(
                        '原题还要求排除从幂集到原集合的单射。请保留两个目标，重新选择修复方法。',
                        'The problem also asks you to rule out an injection from the power set. Keep both goals and choose a repair.',
                      )}
                </p>
                {item.note && <blockquote>{item.note}</blockquote>}
                <p class="practice-meta">
                  {tx(`计划 v${item.revision}`, `Plan v${item.revision}`)} · {date(item.at)}
                </p>
              </div>
            ))}
            {!repaired && (
              <form
                onSubmit={event => {
                  event.preventDefault();
                  setState(sendPracticeGuidance(state, instruction, note, new Date().toISOString()));
                  setNote('');
                  setMessage(
                    instruction === 'swap-arguments'
                      ? tx('指导已采纳，路线已更新。', 'The guidance was accepted and the route changed.')
                      : tx(
                          '指导未采纳，请查看理由并重新选择。',
                          'The guidance was declined. Read the reason and choose again.',
                        ),
                  );
                }}
              >
                <fieldset class="practice-options">
                  <legend>{tx('选择一条指导，看看路线怎么变', 'Choose guidance and watch the route change')}</legend>
                  <label>
                    <input
                      type="radio"
                      name="practice-guidance"
                      value="swap-arguments"
                      checked={instruction === 'swap-arguments'}
                      onChange={() => setInstruction('swap-arguments')}
                    />
                    <span>
                      {tx(
                        '交换 p 和 q，改用 inj q p hq。',
                        'Swap p and q and use inj q p hq.',
                      )}
                    </span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="practice-guidance"
                      value="drop-goal"
                      checked={instruction === 'drop-goal'}
                      onChange={() => setInstruction('drop-goal')}
                    />
                    <span>
                      {tx(
                        '只提交对角线证明，略去第二个目标。',
                        'Submit only the diagonal argument and omit the second goal.',
                      )}
                    </span>
                  </label>
                </fieldset>
                <label class="practice-field" htmlFor="practice-guidance-note">
                  {tx('补充备注（随练习保存）', 'Additional note (saved with the exercise)')}
                  <textarea
                    id="practice-guidance-note"
                    rows={2}
                    maxLength={600}
                    value={note}
                    onInput={event => setNote(event.currentTarget.value)}
                  />
                </label>
                <button type="submit" class="button primary" data-practice-send-guidance>
                  {tx('发送指导', 'Send guidance')}
                  <Icon name="send" />
                </button>
              </form>
            )}
            {repaired && (
              <>
                <details class="practice-source" open>
                  <summary>{tx('查看修复后的源码', 'See the repaired source')}</summary>
                  <pre>
                    <code>{practiceAcceptedSource}</code>
                  </pre>
                </details>
                <button
                  type="button"
                  class="button primary"
                  data-practice-open-evidence
                  onClick={() => setPanel('evidence')}
                >
                  {tx('核对检查回执', 'Inspect the check receipts')}
                  <Icon name="arrow-right" />
                </button>
              </>
            )}
          </section>
        )}
        {panel === 'evidence' && (
          <section aria-labelledby="practice-evidence-title">
            <h2 id="practice-evidence-title">{tx('核对检查回执', 'Read the check receipts')}</h2>
            <p>
              {tx(
                '两个目标各有一次 Lean 内核检查。检查对象是保存的源码，不包括你在这次练习里写的计划和备注。',
                'Each goal has its own Lean kernel check. It covers the saved source, not the plan or notes you wrote in this exercise.',
              )}
            </p>
            <dl class="practice-evidence-meta">
              <div>
                <dt>{tx('检查时间', 'Checked')}</dt>
                <dd>{date(recordedPracticeEvidence.checkedAt)}</dd>
              </div>
              <div>
                <dt>{tx('检查方式', 'Check method')}</dt>
                <dd>{recordedPracticeEvidence.method}</dd>
              </div>
              <div>
                <dt>{tx('范围', 'Scope')}</dt>
                <dd>{tx(cantorExample.name, cantorExample.nameEn)}</dd>
              </div>
            </dl>
            <ul class="practice-receipts">
              {recordedPracticeEvidence.targets.map(target => (
                <li key={target.receiptId}>
                  <div>
                    <Icon name="shield-check" />
                    <strong>{target.theorem}</strong>
                    <span>{tx('检查通过', 'Check passed')}</span>
                  </div>
                  <p>
                    <code>{target.receiptId}</code>
                  </p>
                  <p>
                    <code>{target.declaration}</code>
                  </p>
                  <p>
                    {tx('未完成证明占位符', 'Unfinished proof placeholders')}: {target.sorryCount}
                  </p>
                </li>
              ))}
            </ul>
            <div class="practice-actions">
              <button
                type="button"
                class="button primary"
                data-practice-save-receipt
                disabled={state.savedReceipt?.revision === state.revision}
                onClick={() => {
                  setState(savePracticeReceipt(state, new Date().toISOString()));
                  setMessage(
                    tx('回执引用已加入练习记录。', 'The receipt references were added to the exercise record.'),
                  );
                }}
              >
                {state.savedReceipt?.revision === state.revision
                  ? tx('已加入练习记录', 'Added to the exercise record')
                  : tx('保存回执引用', 'Save receipt references')}
              </button>
              <a
                class="text-button"
                href={`https://theoremos.huggingmath.com/${language === 'en' ? 'en/' : ''}archive.html#view=quickstart`}
                target="_blank"
                rel="noreferrer"
              >
                {tx('打开完整回放', 'Open the full replay')}
                <Icon name="arrow-up-right" />
              </a>
            </div>
            {state.savedReceipt && (
              <p class="practice-saved" data-practice-saved>
                {tx(
                  `关联练习计划 v${state.savedReceipt.revision}`,
                  `Linked to exercise plan v${state.savedReceipt.revision}`,
                )}{' '}
                · {date(state.savedReceipt.at)}
              </p>
            )}
            <div class="practice-real-task">
              <h3>{tx('准备自己的题目', 'Prepare your own problem')}</h3>
              <p>
                {tx(
                  '可将康托尔定理带入工作台，编辑题目后再配置模型和预算。',
                  'Open Cantor’s theorem in the workbench, edit the problem and configure a model and budget before submitting.',
                )}
              </p>
              {onPrepare ? (
                <button type="button" class="button" onClick={() => onPrepare(entry)}>
                  {tx('准备研究草稿', 'Prepare a research draft')}
                </button>
              ) : (
                <a class="button" href={`./${researchEntryQuery(entry)}`}>
                  {tx('准备研究草稿', 'Prepare a research draft')}
                </a>
              )}
            </div>
          </section>
        )}
      </div>
      <section class="practice-history" aria-labelledby="practice-history-title">
        <h2 id="practice-history-title">{tx('我的练习记录', 'My exercise record')}</h2>
        <p>
          {tx(
            '练习仅保存在此浏览器；不会进入真实研究、Library 或账号通知。',
            'The exercise stays in this browser. It does not create a real research run, a Library asset or an account notification.',
          )}
        </p>
        <dl>
          <div>
            <dt>{tx('当前计划', 'Current plan')}</dt>
            <dd>
              v{state.revision} · {approved ? tx('已批准', 'Approved') : tx('待批准', 'Awaiting approval')}
            </dd>
          </div>
          <div>
            <dt>{tx('指导回执', 'Guidance receipts')}</dt>
            <dd>{state.guidance.length}</dd>
          </div>
          <div>
            <dt>{tx('检查回执引用', 'Check receipt references')}</dt>
            <dd>{state.savedReceipt ? recordedPracticeEvidence.targets.length : 0}</dd>
          </div>
        </dl>
        {!!state.guidance.length && (
          <details>
            <summary>{tx('查看历次指导与计划版本', 'Read guidance across plan versions')}</summary>
            <ul>
              {state.guidance.map(item => (
                <li key={item.id}>
                  v{item.revision} ·{' '}
                  {item.instruction === 'swap-arguments'
                    ? tx('交换参数顺序', 'Swap the arguments')
                    : tx('略去第二个目标', 'Omit the second goal')}{' '}
                  · {item.accepted ? tx('已采纳', 'Accepted') : tx('未采纳', 'Declined')}
                  {item.note && <blockquote>{item.note}</blockquote>}
                </li>
              ))}
            </ul>
          </details>
        )}
        <div class="practice-actions">
          <button type="button" class="button" data-practice-download onClick={download}>
            <Icon name="download" />
            {tx('下载练习记录', 'Download exercise record')}
          </button>
          <button type="button" class="text-button" data-practice-reset onClick={reset}>
            <Icon name="rotate-ccw" />
            {tx('重新练习', 'Start again')}
          </button>
        </div>
        {storageError && (
          <p role="alert">
            {tx(
              '浏览器未允许保存，当前练习仍可继续。离开前可下载记录。',
              'Browser storage is unavailable. You can continue and download the record before leaving.',
            )}
          </p>
        )}
      </section>
      <p class="practice-announcement" role="status" aria-live="polite">
        {message}
      </p>
    </article>
  );
}

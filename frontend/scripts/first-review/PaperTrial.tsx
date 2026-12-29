import { useMemo, useRef, useState } from 'preact/hooks';
import { useReviewClock } from '../author-study/ReviewTimer';
import { save, showPage, type Translate } from './frame';
import { MarkEditor } from './MarkEditor';
import type { Mark } from './paperMarks';
import { states } from './paperAnalysis';
import { maxSource, type Finding, type Words } from './paperTex';
import {
  changed,
  codes,
  coefficient,
  practice,
  secondJudgment,
  startProgress,
  trialRecord,
  version,
  type Code,
  type Second,
  type TrialRecord,
  type Verdict,
} from './paperTrialRecords';
import { inspectOwn, inspectTask, taskSource } from './paperTrialTask';
import { decisions, endings, answers, evidenceLabels, seconds } from './paperTrialLabels';

type Language = { t: Translate };
function Welcome({ t, begin }: Language & { begin: (id: Code) => void }) {
  const [input, setInput] = useState('');
  const [consent, setConsent] = useState(false);
  const code = codes.find(id => id === input.trim().toUpperCase());
  return (
    <section class="trial-start">
      <div class="intro">
        <h1>{t('校对一条等式', 'Check one equation')}</h1>
        <p>
          {t(
            '读一段代数推导，看看这里给出的意见，再决定末式能否保留。你可以随时结束。',
            'Read a short derivation, review the suggestion and decide whether to keep the final equation. You can stop at any time.',
          )}
        </p>
      </div>
      <div class="sheet">
        <label>
          {t('有试用编号时填在这里', 'Enter your assigned code, if any')}
          <input
            autoComplete="off"
            value={input}
            maxLength={8}
            onInput={e => {
              setInput(e.currentTarget.value);
              setConsent(false);
            }}
          />
        </label>
        {input.trim() ? (
          <>
            {!code && (
              <p role="alert">{t('请核对编号，或留空进入练习。', 'Check your code or leave blank for practice.')}</p>
            )}
            <label class="tick">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.currentTarget.checked)} />
              {t(
                '我第一次看到本题，同意在本页记录用时与选择。',
                'This is my first exposure to the task. I agree to local timing and recording of my choices.',
              )}
            </label>
            <button class="primary" disabled={!code || !consent} onClick={() => code && begin(code)}>
              {t('开始校对', 'Begin review')}
            </button>
          </>
        ) : (
          <>
            <p>
              {t(
                '留空可练习。看过题目后请勿参加同一轮正式试用。',
                'Leave blank to practise. After seeing the task, skip the formal round.',
              )}
            </p>
            <div class="trial-options">
              <button onClick={() => begin('demo')}>{t('练习甲', 'Practice A')}</button>
              <button onClick={() => begin('demo2')}>{t('练习乙', 'Practice B')}</button>
            </div>
          </>
        )}
      </div>
      <p class="guide">
        {t(
          '开始后仅在前台计时。回执只含编号、用时、操作次数和选项。先预览，再由你决定是否下载和交回。',
          'Timing runs in the foreground. Your receipt contains only your code, timings, action counts and choices. Preview it before deciding whether to download or return it.',
        )}
      </p>
    </section>
  );
}

function Opinion({ t, result, conditional = false }: Language & { result: Finding; conditional?: boolean }) {
  return (
    <div aria-live="polite">
      <h2>
        {conditional && result.status === 'counterexample'
          ? t('按当前读法，两边取值不同', 'Values differ under this reading')
          : t(...states[result.status])}
      </h2>
      <p class={'reason ' + result.status}>{t(...result.reason)}</p>
      {result.interpretation && (
        <div class="reading-steps">
          <strong>{t('代入后', 'After substitution')}</strong>
          <code>{result.interpretation.formula}</code>
        </div>
      )}
    </div>
  );
}

type Timed = Omit<TrialRecord, 'version' | 'evidence' | 'outsideHelp' | 'ownSource'>;
function Explanation({ code, t }: Language & { code: Code }) {
  return (
    <>
      <h2>{t('回到原稿', 'Back to the manuscript')}</h2>
      <div class="trial-equation">a − b = (x + y) − (x − y) = 2y</div>
      <p>
        {t(
          '最初取 a=2、b=3、y=4，得到 a−b=−1，而 2y=8。这三个数无法同时满足原稿的定义，所以这次代入不能推翻末式。',
          'Initially a=2, b=3, y=4 gave a−b=−1, but 2y=8. Those values violate the definitions and cannot refute the equation.',
        )}
      </p>
      <div class="trial-equation">(a − b)² = (2y)² = 4y²</div>
      <p>
        {coefficient(code) === 4
          ? t('原式对任意实数 x、y 成立，可以保留。', 'The original equality holds for all real x and y. Keep it.')
          : t(
              '原稿右侧为 3y²。取 x=2、y=3，则 a=5、b=−1，此时 36 ≠ 27。把系数 3 改为 4 就成立。',
              'The original right side was 3y². With x=2, y=3, we get a=5, b=−1 and 36 ≠ 27. Change 3 to 4.',
            )}
      </p>
    </>
  );
}

function Debrief({ t, run }: Language & { run: Timed }) {
  const [revealed, setRevealed] = useState(false);
  const [evidence, setEvidence] = useState<TrialRecord['evidence']>();
  const [help, setHelp] = useState<TrialRecord['outsideHelp']>();
  const [own, setOwn] = useState<TrialRecord['ownSource']>(null);
  const asked = secondJudgment(run.second);
  const valid = trialRecord.safeParse({ version, ...run, evidence, outsideHelp: help, ownSource: own });
  function options<T extends string>(
    label: string,
    values: Record<T, Words>,
    value: T | null | undefined,
    choose: (answer: T) => void,
  ) {
    return (
      <fieldset>
        <legend>{label}</legend>
        <div class="row">
          {(Object.keys(values) as T[]).map(k => (
            <button key={k} aria-pressed={k === value} onClick={() => choose(k)}>
              {t(values[k][0], values[k][1])}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <section class="trial-start">
      <h1>{t('本次校对已结束', 'Review finished')}</h1>
      <p>
        {run.code} · {run.first ? t(...decisions[run.first.verdict]) + ' · ' + seconds(run.first.ms) + ' s · ' : ''}
        {t(...endings[run.second])}
      </p>
      <div class="sheet">
        {revealed ? (
          <Explanation t={t} code={run.code} />
        ) : (
          <>
            <p>
              {t(
                '计时已停止。要生成回执，请回顾以下问题。也可以直接关闭。',
                'Timing has stopped. Answer these questions to generate a receipt, or close this page.',
              )}
            </p>
            <div class="trial-equation">a = x + y,　b = x − y,　(a − b)² = {coefficient(run.code)}y²</div>
            {options(
              t(
                '刚开始显示的 a=2、b=3、y=4 这组值符合题设吗？',
                'Were the initial values a=2, b=3, y=4 consistent with the assumptions?',
              ),
              evidenceLabels,
              evidence,
              setEvidence,
            )}
            {options(
              t(
                '本次有人教你如何操作，或要求你继续核对吗？',
                'Did anyone guide your actions or ask you to keep reviewing?',
              ),
              answers,
              help,
              setHelp,
            )}
            {asked &&
              options(
                t(
                  '后一个等式来自你自己的材料，且和首题不同吗？',
                  'Was the later equation a different one from your own work?',
                ),
                answers,
                own,
                setOwn,
              )}
            <button
              class="plain"
              onClick={() => {
                setRevealed(true);
                window.scrollTo(0, 0);
              }}
            >
              {valid.success
                ? t('锁定回答，查看推导', 'Lock answers and view derivation')
                : t('跳过回执，直接看推导', 'Skip receipt and view derivation')}
            </button>
          </>
        )}
        {valid.success && (
          <>
            <details>
              <summary>{t('查看回执全部字段', 'Preview all receipt fields')}</summary>
              <pre>{JSON.stringify(valid.data, null, 2)}</pre>
            </details>
            <button
              class="primary"
              onClick={() => save('TheoremOS-' + run.code + '.json', JSON.stringify(valid.data, null, 2) + '\n')}
            >
              {t('下载回执', 'Download receipt')}
            </button>
            {practice(run.code) && <p>{t('此回执只用于练习。', 'This receipt is for practice only.')}</p>}
          </>
        )}
      </div>
    </section>
  );
}

function Own({
  t,
  stage,
  advance,
  end,
}: Language & { stage: Second; advance: (step: Second) => void; end: (step: Second) => void }) {
  const [source, setSource] = useState('');
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<Finding>();
  const [editing, setEditing] = useState(false);
  function check() {
    const attempt = inspectOwn(source);
    setEditing(false);
    setResult(attempt.result);
    advance(attempt.action);
  }
  return (
    <section class="trial-start manuscript">
      <h1>{t('复核自己的等式', 'Review your own equation')}</h1>
      <div class="sheet">
        <p>
          {t(
            '粘贴一个不同的多项式等式。使用整数系数，至多三个小写单字母变量，总次数不超过十。内容只在本页计算。',
            'Paste one different polynomial equality. Use integer coefficients, up to three lowercase variables and total degree up to ten. Processing stays on this page.',
          )}
        </p>
        <label>
          {t('等式或 LaTeX', 'Equation or LaTeX')}
          <textarea
            rows={3}
            autoComplete="off"
            spellcheck={false}
            readOnly={!!result}
            value={source}
            onInput={e => {
              setSource(e.currentTarget.value);
              setConsent(false);
              setEditing(true);
            }}
          />
        </label>
        {!result && (
          <>
            <label class="tick">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.currentTarget.checked)} />
              {t('这些变量可以独立取实数。', 'The variables may vary independently over the reals.')}
            </label>
            {source.length > maxSource && (
              <p role="alert">{t('请缩短至 32,000 字符以内。', 'Shorten to 32,000 characters or fewer.')}</p>
            )}
            <button class="primary" disabled={!consent || !source.trim() || source.length > maxSource} onClick={check}>
              {t('核对等式', 'Check equation')}
            </button>
            {!editing && stage === 'repeat' && (
              <p role="status">
                {t(
                  '识别到首题中的公式。可以换一条，或在此结束。',
                  'This looks like the first task. You can change it or finish here.',
                )}
              </p>
            )}
            {!editing && stage === 'unsupported' && (
              <p role="status">
                {t(
                  '当前规则无法独立核对这一条。请自行检查，或只选一条多项式等式。',
                  'This needs manual review. You may also select a single polynomial equality.',
                )}
              </p>
            )}
          </>
        )}
      </div>
      {result && (
        <div class="paper">
          <Opinion result={result} t={t} />
          <fieldset>
            <legend>{t('你怎么看这条意见？', 'What do you think of this assessment?')}</legend>
            <div class="row">
              {(['agree', 'dispute', 'unsure'] as const).map(k => (
                <button key={k} onClick={() => end(k)}>
                  {t(...endings[k])}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </section>
  );
}

function Session({ code, t }: Language & { code: Code }) {
  const { display, stop, read, resume } = useReviewClock();
  const ms = () => Math.round(read().seconds * 1000);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [progress, setProgress] = useState(startProgress);
  const [first, setFirst] = useState<TrialRecord['first']>(null);
  const [second, setSecond] = useState<Second>('unavailable');
  const [attempts, setAttempts] = useState({ repeats: 0, unsupported: 0 });
  function advance(step: Second) {
    if (step === 'repeat') setAttempts(previous => ({ ...previous, repeats: previous.repeats + 1 }));
    if (step === 'unsupported') setAttempts(previous => ({ ...previous, unsupported: previous.unsupported + 1 }));
    setSecond(step);
  }
  const [done, setDone] = useState<Timed>();
  const editor = useRef<HTMLTextAreaElement>(null);
  const source = taskSource(code);
  const { target } = useMemo(() => inspectTask(code, marks), [code, marks]);
  function annotate(next: Mark[]) {
    const elapsed = ms();
    setMarks(next);
    setProgress(changed(progress, inspectTask(code, next).fixed, elapsed));
  }
  function decide(verdict: Verdict) {
    setFirst({ verdict, ms: ms() });
    setSecond('end');
    window.scrollTo(0, 0);
  }
  function end(step: Second) {
    const activeMs = Math.round(stop().seconds * 1000);
    setDone({ code, ...progress, ...attempts, activeMs, first, second: step });
    window.scrollTo(0, 0);
  }
  if (done) return <Debrief t={t} run={done} />;
  return (
    <>
      <div class="row trial-bar">
        <span>
          {practice(code) ? t('练习', 'Practice') : code} ·{' '}
          {display.running ? t('计时中', 'Timing') : t('已暂停', 'Paused')}
        </span>
        <button class="plain" onClick={() => (display.running ? stop() : resume())}>
          {display.running ? t('暂停', 'Pause') : t('恢复计时', 'Resume')}
        </button>
        {second !== 'end' && (
          <button class="end" onClick={() => end(second)}>
            {t('在此结束', 'Finish here')}
          </button>
        )}
      </div>
      {!display.running && (
        <p class="guide">
          {t('恢复计时后可继续，后台时间已扣除。', 'Resume timing to continue. Time in the background is excluded.')}
        </p>
      )}
      <div hidden={!display.running}>
        {!first ? (
          <>
            <div class="intro">
              <h1>{t('最后一个等号能保留吗？', 'Would you keep the final equality?')}</h1>
              <p>
                {t(
                  'x、y 是任意实数，a、b 分别记它们的和与差。请按原稿判断。',
                  'For arbitrary reals x and y, a and b denote their sum and difference. Judge the final equality in context.',
                )}
              </p>
            </div>
            <div class="spread manuscript">
              <section class="sheet">
                <h2>{t('原稿', 'Source')}</h2>
                <div class="trial-equation">a = x + y,　b = x − y,　(a − b)² = {coefficient(code)}y²</div>
                <textarea aria-label="LaTeX" class="trial-source" readOnly ref={editor} value={source} rows={2} />
                <MarkEditor
                  source={source}
                  marks={marks}
                  t={t}
                  change={annotate}
                  locate={span => {
                    editor.current?.focus();
                    editor.current?.setSelectionRange(span.start, span.end);
                  }}
                />
                {progress.hint ? (
                  <p class="guide">
                    {t(
                      '如果前两个等号用来引入记号，试试“将 a、b 设为定义”，再读右边的代入。',
                      'If the first two equalities introduce notation, try “Define a, b” and inspect the substitution.',
                    )}
                  </p>
                ) : (
                  <button
                    class="plain"
                    onClick={() => setProgress({ ...progress, hint: { ms: ms(), changes: progress.changes } })}
                  >
                    {t('查看操作提示', 'Show a hint')}
                  </button>
                )}
              </section>
              <section class="paper">
                {target ? (
                  <Opinion result={target} t={t} conditional={!progress.inEffect} />
                ) : (
                  <p>
                    {t(
                      '末式已被当作前提。若要核对它，请在逐式标注中恢复自动解读。',
                      'The final equation is now a premise. Restore Automatic on it to check it.',
                    )}
                  </p>
                )}
                <fieldset>
                  <legend>{t('提交你对末式的判断', 'Record your verdict on the final equation')}</legend>
                  <div class="row">
                    {(['keep', 'edit', 'unsure'] as const).map(k => (
                      <button key={k} onClick={() => decide(k)}>
                        {t(...decisions[k])}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </section>
            </div>
          </>
        ) : second === 'end' ? (
          <section class="trial-start">
            <h1>{t('已记录你的判断', 'Verdict recorded')}</h1>
            <p>
              {t(...decisions[first.verdict])} · {seconds(first.ms)} s
            </p>
            <div class="trial-options">
              <button onClick={() => end('end')}>{t('结束并查看回执', 'Finish and view receipt')}</button>
              <button onClick={() => setSecond('opened')}>{t('复核自己的等式', 'Review your own equation')}</button>
            </div>
          </section>
        ) : (
          <Own stage={second} advance={advance} end={end} t={t} />
        )}
      </div>
    </>
  );
}
function Trial({ t }: Language) {
  const [code, setCode] = useState<Code>();
  return (
    <div class="paper-trial">
      {code ? (
        <Session code={code} t={t} />
      ) : (
        <Welcome
          begin={id => {
            setCode(id);
            window.scrollTo(0, 0);
          }}
          t={t}
        />
      )}
    </div>
  );
}
showPage(t => <Trial t={t} />);

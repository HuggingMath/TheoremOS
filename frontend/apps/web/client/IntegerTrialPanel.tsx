import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import type { Experiment, StepAnchor } from './derivationNotebook';
import {
  caseCount,
  integerTrial,
  maxCases,
  runTrial,
  usesParameter,
  validRange,
  type Trial,
  type TrialResult,
} from './integerTrial';
import { Icon } from './ui/Icon';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
function domain(name: string, [low, high]: Trial['x']) {
  return low === high ? name + ' = ' + low : low + ' ≤ ' + name + ' ≤ ' + high;
}
export function trialScope(trial: Trial) {
  return [domain('x', trial.x), trial.a && domain('a', trial.a)].filter(Boolean).join(' · ');
}
export function hasTrial(history: Experiment[], anchor: StepAnchor, trial: Trial) {
  return history.some(
    item =>
      item.start === anchor.start &&
      item.quote === anchor.quote &&
      item.trial.assumption === trial.assumption &&
      item.trial.conclusion === trial.conclusion &&
      trialScope(item.trial) === trialScope(trial),
  );
}
export function trialFinding(result: TrialResult) {
  const { witness, tested, failed } = result;
  if (!tested) return tx('没有满足条件的样例。', 'No cases met the conditions.');
  if (!witness)
    return tx('符合条件的 ' + tested + ' 组样例均满足结论。', 'The claim held in all ' + tested + ' eligible cases.');
  const values = (witness.a !== undefined ? 'a = ' + witness.a + ', ' : '') + 'x = ' + witness.x;
  return (
    tx(
      '反例 ' + values + '。结论左侧为 ' + witness.lhs + '，右侧为 ' + witness.rhs + '。',
      'Counterexample at ' + values + '. Left side ' + witness.lhs + ', right side ' + witness.rhs + '.',
    ) +
    (tested > 1
      ? tx(
          '共 ' + tested + ' 组符合条件，其中 ' + failed + ' 组不满足结论。',
          ' The claim failed in ' + failed + ' of ' + tested + ' eligible cases.',
        )
      : '')
  );
}
function interval(low: string, high: string): Trial['x'] {
  const parse = (s: string) => (/^[+-]?\d+$/u.test(s.trim()) ? Number(s) : NaN);
  return [parse(low), parse(high)];
}
export function IntegerTrialPanel({
  initial,
  anchor,
  history,
  record,
  disabled,
  replay,
}: {
  initial: Trial;
  anchor: StepAnchor;
  history: Experiment[];
  record: (entry: Experiment) => void;
  disabled: boolean;
  replay: boolean;
}) {
  const [assumption, setAssumption] = useState(initial.assumption);
  const [conclusion, setConclusion] = useState(initial.conclusion);
  const [single, setSingle] = useState(initial.x[0] === initial.x[1] && (!initial.a || initial.a[0] === initial.a[1]));
  const [low, setLow] = useState(String(initial.x[0]));
  const [high, setHigh] = useState(String(initial.x[1]));
  const [aLow, setALow] = useState(String(initial.a?.[0] ?? 1));
  const [aHigh, setAHigh] = useState(String(initial.a?.[1] ?? 3));
  const [example, setExample] = useState(() =>
    String(
      initial.x[0] === initial.x[1]
        ? initial.x[0]
        : (integerTrial(initial.assumption, initial.conclusion)?.witness?.x ?? 0),
    ),
  );
  const [parameter, setParameter] = useState(String(initial.a?.[0] ?? 1));
  const [outcome, setOutcome] = useState(() => (replay ? runTrial(initial) : undefined));
  const [error, setError] = useState('');
  const resultArea = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    resultArea.current?.scrollIntoView({ block: 'nearest' });
  }, [outcome, error]);
  const useA = usesParameter(assumption, conclusion);
  const trial: Trial = {
    assumption: assumption.trim(),
    conclusion: conclusion.trim(),
    x: single ? interval(example, example) : interval(low, high),
    ...(useA ? { a: single ? interval(parameter, parameter) : interval(aLow, aHigh) } : {}),
  };
  const recorded = hasTrial(history, anchor, trial);
  function clear() {
    setOutcome(undefined);
    setError('');
  }
  function run() {
    clear();
    if (!validRange(trial.x) || (trial.a && !validRange(trial.a))) {
      setError(
        tx(
          '请输入 ±100 万以内的整数，下限应小于或等于上限。',
          'Use integers between −1,000,000 and 1,000,000 with minimum ≤ maximum.',
        ),
      );
      return;
    }
    if (caseCount(trial) > maxCases) {
      setError(tx('请缩小范围，每次最多计算 5,000 组。', 'Reduce the range to at most 5,000 cases.'));
      return;
    }
    const result = runTrial(trial);
    if (!result) {
      setError(
        tx(
          '请用 x 和参数 a 写整系数关系式，如 x^2 = a^2、x ≥ 0。支持绝对值和 1 至 12 次幂。',
          'Use integer polynomials in x and a, e.g. x^2 = a^2 or x ≥ 0. Absolute values and powers 1–12 are supported.',
        ),
      );
      return;
    }
    setOutcome(result);
  }
  function numberInput(label: string, value: string, set: (next: string) => void) {
    return (
      <input
        type="number"
        step={1}
        aria-label={label}
        value={value}
        onInput={event => set(event.currentTarget.value)}
      />
    );
  }
  const range = (name: string, min: string, max: string, setMin: (v: string) => void, setMax: (v: string) => void) => (
    <div class="nb-interval">
      {numberInput(name + tx(' 下限', ' minimum'), min, setMin)}
      <span>≤ {name} ≤</span>
      {numberInput(name + tx(' 上限', ' maximum'), max, setMax)}
    </div>
  );
  return (
    <fieldset class="nb-trial" disabled={disabled} onInput={clear}>
      <div class="nb-options nb-trial-mode">
        <button
          aria-pressed={!single}
          onClick={() => {
            if (!single) return;
            clear();
            setSingle(false);
          }}
        >
          {tx('搜索反例', 'Search for cases')}
        </button>
        <button
          aria-pressed={single}
          onClick={() => {
            if (single) return;
            const sample = outcome?.summary.witness ?? outcome?.samples[0];
            if (sample) setExample(String(sample.x));
            if (sample?.a !== undefined) setParameter(String(sample.a));
            clear();
            setSingle(true);
          }}
        >
          {tx('代入样例', 'Substitute')}
        </button>
      </div>
      <div class="nb-trial-pair">
        <label>
          {tx('条件（可留空）', 'Conditions (optional)')}
          <input
            value={assumption}
            placeholder="x^2 = 4"
            maxLength={180}
            onInput={e => setAssumption(e.currentTarget.value)}
          />
        </label>
        <label>
          {tx('结论', 'Claim')}
          <input
            value={conclusion}
            placeholder="x = 2"
            maxLength={180}
            onInput={e => setConclusion(e.currentTarget.value)}
          />
        </label>
      </div>
      <small>
        {tx(
          '只检验上面的关系式。多个条件用逗号分隔，输入 a 可设置参数。',
          'Only these relations are tested. Separate conditions with commas. Use a for a parameter.',
        )}
      </small>
      {single ? (
        <div class="nb-trial-pair">
          <label>x{numberInput('x', example, setExample)}</label>
          {useA && <label>a{numberInput('a', parameter, setParameter)}</label>}
        </div>
      ) : (
        <>
          {range('x', low, high, setLow, setHigh)}
          {useA && range('a', aLow, aHigh, setALow, setAHigh)}
        </>
      )}
      <div class="nb-options">
        <button class="nb-main" onClick={run} disabled={!trial.conclusion}>
          <Icon name="play" />
          {tx('运行实验', 'Run experiment')}
        </button>
        <small>
          {tx('本机整数试算 · 有限样例不能证明一般结论', 'Local integers · finite checks do not prove a general claim')}
        </small>
      </div>
      {error && (
        <div ref={resultArea} role="alert">
          {error}
        </div>
      )}
      {outcome && (
        <div ref={resultArea} class="nb-result" data-failed={!!outcome.summary.failed}>
          <p role="status">{trialFinding(outcome.summary)}</p>
          {outcome.samples.length > 0 && (
            <div class="nb-samples">
              <table>
                <thead>
                  <tr>
                    {useA && <th>a</th>}
                    <th>x</th>
                    <th>{tx('结论左侧', 'Left')}</th>
                    <th>{tx('结论右侧', 'Right')}</th>
                    <th>{tx('结果', 'Result')}</th>
                  </tr>
                </thead>
                <tbody>
                  {outcome.samples.map((row, i) => (
                    <tr key={i} data-failed={!row.holds}>
                      {useA && <td>{row.a}</td>}
                      <td>{row.x}</td>
                      <td>{row.lhs}</td>
                      <td>{row.rhs}</td>
                      <td>{row.holds ? tx('满足', 'Holds') : tx('反例', 'Fails')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div class="nb-options">
            <small>
              {tx('已枚举 ', 'Enumerated ')}
              {caseCount(trial)}
              {tx(' 组', ' cases')}
              {outcome.summary.tested > outcome.samples.length && tx(' · 表中仅列部分样例', ' · sample shown')}
            </small>
            <button
              disabled={recorded}
              onClick={() => record({ ...anchor, trial, result: outcome.summary, time: Date.now() })}
            >
              <Icon name={recorded ? 'bookmark-check' : 'bookmark'} />
              {recorded ? tx('已记入时间线', 'In timeline') : tx('记入研究记录', 'Record experiment')}
            </button>
          </div>
        </div>
      )}
    </fieldset>
  );
}

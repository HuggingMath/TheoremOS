import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { locale } from '../i18n';
import { plainMath, type Notebook } from './derivationNotebook';
import { Rich } from './richText';
import { AppealPanel, type RequestAppeal } from './AppealPanel';
import { downloadBlob } from './downloadLean';
import { diagnoseProof, leanOutcome, type StepChecks, type CheckStep, type Diagnosis } from './informalProof';
import { diagnosisLabels, diagnosisReport } from './proofDiagnosisReport';
import type { Trial } from './integerTrial';

const l = diagnosisLabels(locale);
const { tx } = l;
type Step = Diagnosis['steps'][number];

// Keep local checks while selecting lines or requesting a review. A revised manuscript starts empty.
export function useStepChecks(work: Notebook, check?: CheckStep) {
  const [results, setResults] = useState<StepChecks>({});
  const [running, setRunning] = useState<number>();
  const current = useRef<AbortController>();
  const citations = JSON.stringify(work.sources);
  useLayoutEffect(() => {
    setResults({});
    setRunning(undefined);
    return () => current.current?.abort();
  }, [work.id, work.text, work.premiseCount, work.problem, work.problemGiven, citations]);
  async function verify(row: Step) {
    const source = row.arithmetic?.lean;
    if (!source || !check || running) return;
    const next = new AbortController();
    current.current = next;
    setRunning(row.step);
    let status: StepChecks[number] = 'unconfirmed';
    try {
      status = leanOutcome(await check(source, next.signal));
    } catch {
      // Network and service failures leave the mathematical question open.
    }
    if (next.signal.aborted) return;
    setResults(prev => ({ ...prev, [row.step]: status }));
    setRunning(undefined);
  }
  function cancel() {
    current.current?.abort();
    setRunning(undefined);
  }
  return { results, running, verify: check ? verify : undefined, cancel };
}

export function ProofDiagnosis({
  work,
  checks,
  reconsider,
  focus,
  experiment,
  replay,
  disabled,
}: {
  work: Notebook;
  checks: ReturnType<typeof useStepChecks>;
  reconsider: RequestAppeal;
  focus: (index: number) => void;
  experiment: (index: number) => void;
  replay: (start: number, end: number, trial: Trial) => void;
  disabled: boolean;
}) {
  const report = useMemo(
    () => diagnoseProof(work, checks.results),
    [work.text, work.problem, work.problemGiven, work.responses, work.sources, work.premiseCount, checks.results],
  );
  const [limit, setLimit] = useState(6);
  const [failed, setFailed] = useState(false);
  const { steps, order, model } = report;
  const [chosen, choose] = useState<number>();
  useLayoutEffect(
    () => choose(undefined),
    [
      work.id,
      work.text,
      work.problem,
      work.problemGiven,
      work.sources,
      work.premiseCount,
      work.responses,
      checks.results,
    ],
  );
  const current = chosen && order.includes(chosen) ? chosen : order[0];
  const issue = current ? steps[current - 1] : undefined;
  const [reason, action] = issue ? l.finding(issue, work.problem, checks.results[issue.step]) : [];
  const dependent = steps.filter(row => row.impact === 'dependent').map(row => row.step);
  const separate = steps.filter(row => row.impact === 'separate' && !row.issue).map(row => row.step);
  function showAppeal(button: HTMLButtonElement, step: number, edit = false) {
    setLimit(Math.max(limit, step));
    const container = button.closest('.nb-diagnosis');
    requestAnimationFrame(() => {
      const panel = container?.querySelector('.nb-appeal[data-step="' + step + '"]');
      if (edit) panel?.querySelector<HTMLButtonElement>('.nb-challenge')?.click();
      requestAnimationFrame(() => {
        panel?.querySelector<HTMLElement>('select, .nb-challenge')?.focus({ preventScroll: true });
        panel?.scrollIntoView({ block: 'center' });
      });
    });
  }
  async function download(format: 'json' | 'markdown') {
    try {
      setFailed(false);
      const output = await diagnosisReport(report, checks.results, locale);
      const type = format === 'json' ? 'application/json' : 'text/markdown';
      downloadBlob(
        new Blob([output[format]], { type: type + ';charset=utf-8' }),
        'Proof-review.' + (format === 'json' ? 'json' : 'md'),
      );
    } catch {
      setFailed(true);
    }
  }
  const onlySuggestions = issue && order.every(n => steps[n - 1]?.category === 'citation');
  const priority = issue && issue.category && (
    <div class="nb-priority" data-kind={issue.category}>
      {order.length > 1 && (
        <div class="nb-row">
          <label>
            {tx('核查顺序', 'Review order')}
            <select value={issue.step} onChange={event => choose(Number(event.currentTarget.value))}>
              {order.map(n => (
                <option key={n} value={n}>
                  {tx('第 ' + n + ' 步', 'Step ' + n)} · {l.category[steps[n - 1]!.category!]}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => choose(order[(order.indexOf(issue.step) + 1) % order.length])}>
            {tx('下一条', 'Next finding')}
          </button>
        </div>
      )}
      <div class="nb-priority-body" aria-live="polite">
        <strong>
          {l.category[issue.category]} · {l.location(issue)}
        </strong>
        <div class="nb-formula">
          <Rich text={plainMath(issue.quote.trim())} />
        </div>
        {reason && <Rich text={reason} />}
        {action && (
          <div class="nb-priority-action">
            <Rich text={action} />
          </div>
        )}
        {issue.appeals.length > 0 && (
          <strong>
            {tx('复议', 'Reconsideration')} · {l.decision[issue.appeals[0]!.decision]}
          </strong>
        )}
        {issue.impact === 'dependent' && <small>{l.impact.dependent}</small>}
      </div>
      <div class="nb-options">
        <button disabled={disabled} onClick={() => focus(issue.step - 1)}>
          {tx('回到原稿', 'Go to step')}
        </button>
        <button
          onClick={event => {
            const entry = event.currentTarget
              .closest('.nb-diagnosis')
              ?.querySelector<HTMLElement>('[data-review-step="' + issue.step + '"]');
            entry?.focus({ preventScroll: true });
            entry?.scrollIntoView({ block: 'center' });
          }}
        >
          {tx('查看依据', 'See evidence')}
        </button>
        {(issue.originallyFlagged || issue.appeals.length > 0) && (
          <button disabled={disabled} onClick={e => showAppeal(e.currentTarget, issue.step, !issue.appeals.length)}>
            {issue.appeals.length ? tx('查看复议', 'View decision') : tx('复议这一步', 'Challenge this step')}
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div class="nb-diagnosis" key={JSON.stringify([work.id, report.manuscript, model?.time])}>
      <small>{l.scope}</small>
      {model && !model.aligned && (
        <p class="nb-warning">
          {tx('AI 回答未能完整定位，请对照原回答。', 'Incomplete step mapping. Check the original AI reply.')}
        </p>
      )}
      {onlySuggestions ? (
        <details class="nb-suggestions">
          <summary>
            {issue.reason === 'verifiedCitation' &&
              order.length === 1 &&
              l.lean(issue, checks.results[issue.step]) + ' · '}
            {l.category.citation} ({order.length})
          </summary>
          {priority}
        </details>
      ) : (
        priority
      )}
      {(!!dependent.length || !!separate.length) && (
        <small>
          {tx('整稿依赖', 'Draft dependencies')} ·{' '}
          {[
            dependent.length > 0 && tx('还需复查步骤 ', 'Also recheck steps ') + dependent.join(', '),
            separate.length > 0 && tx('可单独检查步骤 ', 'Check separately ') + separate.join(', '),
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      )}
      {steps.some(s => s.appeals.length) && (
        <div class="nb-appeal-summary" aria-live="polite">
          <strong>{tx('最新复议结果', 'Latest decisions')}</strong>
          {steps
            .filter(s => s.appeals.length)
            .map(s => (
              <button key={s.step} onClick={e => showAppeal(e.currentTarget, s.step)}>
                {l.location(s)} · {l.decision[s.appeals[0]!.decision]}
              </button>
            ))}
          {l.released(steps) && <small>{l.released(steps)}</small>}
        </div>
      )}
      <div class="nb-options">
        <button disabled={!!checks.running} onClick={() => void download('markdown')}>
          {tx('导出核查报告', 'Export report')} (.md)
        </button>
        <button disabled={!!checks.running} onClick={() => void download('json')}>
          {tx('导出 JSON', 'Export JSON')}
        </button>
      </div>
      {failed && <p role="alert">{tx('导出失败，请重试。', 'Export failed. Please retry.')}</p>}
      {steps
        .slice(0, limit)
        .concat(steps.slice(limit).filter(s => s.step === current || s.appeals.length))
        .map(s => {
          const a = s.arithmetic;
          const status = checks.results[s.step];
          const running = checks.running === s.step;
          return (
            <article key={s.step} data-review-step={s.step} tabIndex={-1} class="nb-diagnosis-step">
              {s.category && (
                <strong class="nb-category" data-kind={s.category}>
                  {l.category[s.category]}
                </strong>
              )}
              <div class="nb-check-row" data-failed={s.category === 'math'}>
                <button disabled={disabled} onClick={() => focus(s.step - 1)}>
                  {l.location(s)}
                </button>
                <span>{l.local(s, status)}</span>
                {!s.given && (
                  <button
                    disabled={disabled}
                    onClick={() => (a ? replay(a.premises[0]! - 1, s.step - 1, a.trial) : experiment(s.step - 1))}
                  >
                    {a ? tx('复算', 'Replay') : tx('做实验', 'Test')}
                  </button>
                )}
              </div>
              <div class="nb-formula">
                <Rich text={plainMath(s.quote.trim())} />
              </div>
              {s.ai && (
                <details>
                  <summary>
                    {s.appeals.length || s.reason === 'verifiedCitation' ? tx('初审 AI', 'Initial AI review') : 'AI'} ·{' '}
                    {l.verdict[s.ai.verdict]} · {tx('依据与条件', 'Basis and conditions')}
                  </summary>
                  <div class="nb-repair">
                    <strong>{tx('依据', 'Basis')}</strong>
                    <Rich text={s.ai.basis} />
                    <strong>{tx('条件', 'Conditions')}</strong>
                    <Rich text={s.ai.conditions} />
                    <strong>{tx('核查', 'Check')}</strong>
                    <Rich text={s.ai.next} />
                  </div>
                </details>
              )}
              {(s.uses || s.impact) && (
                <small>{[l.uses(s), s.impact && l.impact[s.impact]].filter(Boolean).join(' · ')}</small>
              )}
              {a?.lean && (
                <>
                  <details>
                    <summary>{l.projection(s)}</summary>
                    <pre>{a.lean}</pre>
                  </details>
                  <div class="nb-options">
                    {checks.verify && status !== 'checked' && (
                      <button
                        disabled={disabled || (!running && !!checks.running)}
                        onClick={() => (running ? checks.cancel() : void checks.verify?.(s))}
                      >
                        {running
                          ? tx('取消核验', 'Cancel check')
                          : a.witness
                            ? tx('用 Lean 核对反例', 'Check witness in Lean')
                            : tx('用 Lean 核对推论', 'Check implication in Lean')}
                      </button>
                    )}
                    <button
                      onClick={() =>
                        downloadBlob(
                          new Blob([a.lean!], { type: 'text/plain;charset=utf-8' }),
                          'Step-' + s.step + '.lean',
                        )
                      }
                    >
                      {tx('下载 Lean', 'Download Lean')}
                    </button>
                    <small role="status">{running ? tx('Lean 核验中…', 'Checking in Lean…') : l.lean(s, status)}</small>
                  </div>
                </>
              )}
              {(s.originallyFlagged || s.appeals.length > 0) && (
                <AppealPanel work={work} row={s} disabled={disabled} submit={reconsider} />
              )}
            </article>
          );
        })}
      {limit < steps.length && <button onClick={() => setLimit(limit + 6)}>{tx('查看更多步骤', 'More steps')}</button>}
    </div>
  );
}

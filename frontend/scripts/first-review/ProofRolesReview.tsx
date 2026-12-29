import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { latex } from './paperTex';
import { LemmaReview } from './LemmaReview';
import {
  evidenceTitle,
  exampleRoles,
  openSteps,
  proofRoleNames,
  proofRoleSample,
  reviewProofRoles,
  roleRecord,
  roleReport,
  type ProofRole,
  type RoleAssignments,
  type RoleReview,
} from './proofRoles';
import { sourceLabel } from './selectedConditions';
import { sourceSelection, type Range } from './sourcePick';
import { pairChoices } from './stepPair';
import type { Feedback } from './stepQuestion';
import { locationText, type Origin } from './texProof';

function RoleEvidence({ review, t }: { review: RoleReview; t: Translate }) {
  return (
    <>
      {review.rows.map(row => (
        <div class="role-evidence" key={row.clause.at.start}>
          <strong>{t(...proofRoleNames[row.role]) + ' · ' + sourceLabel(row.clause)}</strong>
          {row.lines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
          {[row.local, row.withExternal].map(
            (result, i) =>
              result && (
                <div class={'pair-direction ' + result.status} key={i}>
                  <strong>{evidenceTitle(result, i === 1, t)}</strong>
                  {result.lines.map((line, n) => (
                    <div key={n}>{line}</div>
                  ))}
                </div>
              ),
          )}
        </div>
      ))}
    </>
  );
}
function RoleAnswer({ review, previous, t }: { review: RoleReview; previous?: RoleReview; t: Translate }) {
  const [feedback, rate] = useState<Feedback>();
  const record = JSON.stringify(roleRecord(review, previous, feedback), null, 2) + '\n';
  const goal = review.rows.at(-1)!;
  const issue = openSteps(review, t);
  return (
    <div class="pair-answer pair-evidence">
      <h3 role="status">{locationText(goal.clause.at) + ' · ' + evidenceTitle(goal.local!, false, t)}</h3>
      {goal.withExternal && <strong>{evidenceTitle(goal.withExternal, true, t)}</strong>}
      {issue && (
        <p>
          <strong>{issue}</strong>
        </p>
      )}
      {previous && (
        <details>
          <summary>{t('对照上次核对', 'Compare with the previous check')}</summary>
          <RoleEvidence review={previous} t={t} />
        </details>
      )}
      <RoleEvidence review={review} t={t} />
      <button onClick={() => save('ProofRoles.md', roleReport(review, previous, t))}>
        {t('下载用途与推导（含原文）', 'Save roles and reasoning with source')}
      </button>
      <details>
        <summary>{t('预览用途反馈', 'Preview role feedback')}</summary>
        <label class="question-select">
          {t('公式用途符合原意吗？（选填）', 'Do the roles match your intent? (optional)')}
          <select
            value={feedback ?? ''}
            onChange={e => rate((e.currentTarget.value || undefined) as Feedback | undefined)}
          >
            <option value="">{t('暂不评价', 'Leave blank')}</option>
            <option value="yes">{t('符合', 'Yes')}</option>
            <option value="partly">{t('部分符合', 'Partly')}</option>
            <option value="no">{t('需要再改', 'No')}</option>
          </select>
        </label>
        <p class="fine">
          {t(
            '只含来源类别、位置、用途、结果类别和评价。更改前请保存。',
            'Only source type, positions, roles, verdicts and rating. Save before making changes.',
          )}
        </p>
        <pre>{record}</pre>
        <button onClick={() => save('ProofRoles.json', record)}>{t('下载用途反馈', 'Save role feedback')}</button>
      </details>
    </div>
  );
}
export function ProofRolesReview({
  lemmaMode,
  source,
  example,
  range,
  t,
  locate,
  seen,
}: {
  lemmaMode?: boolean;
  source: string;
  example: boolean;
  range?: Range;
  t: Translate;
  locate: (at: Origin) => void;
  seen: () => void;
}) {
  const choices = useMemo(() => pairChoices(source), [source]);
  const [picks, change] = useState<RoleAssignments>(() =>
    example && source === proofRoleSample ? exampleRoles(choices) : {},
  );
  const [last, setLast] = useState<RoleAssignments>();
  const [previous, setPrevious] = useState<RoleAssignments>();
  const [error, warn] = useState<string>();
  const review = useMemo(() => last && reviewProofRoles(source, last, example, t), [last, source, example, t]);
  const before = useMemo(
    () => previous && reviewProofRoles(source, previous, example, t),
    [previous, source, example, t],
  );
  const hits = range && sourceSelection(source, choices, range)?.hits;
  const focus = hits?.length === 1 ? hits[0] : undefined;
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = list.current;
    const row = container?.querySelector<HTMLElement>('.focused-role');
    if (container && row)
      container.scrollTop = row.offsetTop - container.offsetTop - (container.clientHeight - row.offsetHeight) / 2;
  }, [focus]);
  function assign(start: number, value: string) {
    const next = { ...picks };
    if (value) next[start] = value as ProofRole;
    else delete next[start];
    change(next);
    warn(undefined);
  }
  function run() {
    const result = reviewProofRoles(source, picks, example, t);
    if (typeof result === 'string') {
      warn(result);
      return;
    }
    seen();
    warn(undefined);
    setPrevious(last);
    setLast(picks);
  }
  if (lemmaMode)
    return (
      <LemmaReview
        source={source}
        choices={choices}
        t={t}
        locate={locate}
        seen={seen}
        picks={picks}
        example={example}
      />
    );
  const issue = choices.length ? undefined : latex(source).issue;
  return (
    <section class="sheet pair-review role-review">
      <h2>{t('按公式用途核对', 'Check by formula role')}</h2>
      {choices.length ? (
        <>
          <p class="fine">
            {t(
              '选一条待证结论，再标明前文各式的用途。只核对选中的公式，同段至多九式，变量取实数。',
              'Choose one claim and assign roles to earlier formulas. Only selected formulas are checked, up to nine in one passage over the reals.',
            )}
          </p>
          <div ref={list} class="role-list">
            {choices.map(c => {
              const pos = locationText(c.at);
              return (
                <div
                  class={'role-row' + (picks[c.at.start] ? ' assigned' : '') + (c === focus ? ' focused-role' : '')}
                  key={c.at.start}
                >
                  <span>{sourceLabel(c)}</span>
                  <button class="plain" onClick={() => locate(c.at)}>
                    {t('定位 ', 'Locate ') + pos}
                  </button>
                  <select
                    aria-label={pos + t(' 用途', ' role')}
                    value={picks[c.at.start] ?? ''}
                    onChange={e => assign(c.at.start, e.currentTarget.value)}
                  >
                    <option value="">{t('暂不采用', 'Leave out')}</option>
                    {(Object.keys(proofRoleNames) as ProofRole[]).map(role => (
                      <option value={role} key={role}>
                        {t(...proofRoleNames[role])}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          <p class="fine">
            {t(
              '定义代入后文，中间推导逐步核对。外部引用单独试算，出处和适用条件由作者确认。',
              'Definitions are substituted and intermediate steps checked in order. External results are tried separately. Confirm the source and its hypotheses.',
            )}
          </p>
          <div class="row pair-run">
            <button class="primary" disabled={last === picks} onClick={run}>
              {last ? t('按新用途重算', 'Recheck roles') : t('核对所选公式', 'Check selected formulas')}
            </button>
            {last && last !== picks && (
              <button
                onClick={() => {
                  change(last);
                  warn(undefined);
                }}
              >
                {t('撤销改选', 'Cancel changes')}
              </button>
            )}
            {last && last === picks && previous && (
              <button
                onClick={() => {
                  change(previous);
                  setLast(previous);
                  setPrevious(last);
                }}
              >
                {t('恢复上次用途', 'Restore previous roles')}
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {last === picks && review && typeof review !== 'string' && (
            <RoleAnswer
              key={JSON.stringify(last)}
              review={review}
              previous={typeof before === 'string' ? undefined : before}
              t={t}
            />
          )}
        </>
      ) : (
        <p>
          {issue
            ? t(...issue)
            : t('请打开一份原稿，或粘贴含公式的段落。', 'Open a draft or paste a passage containing formulas.')}
        </p>
      )}
    </section>
  );
}

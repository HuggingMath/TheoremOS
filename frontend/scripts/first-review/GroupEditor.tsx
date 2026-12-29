import { useMemo, useState } from 'preact/hooks';
import { definitionName, describeMark, roleLabels } from './paperMarks';
import {
  groupRows,
  location,
  planGroup,
  type GroupInput,
  type GroupPlan,
  type Role,
  type Choices,
  type Impact,
} from './paperGroup';
import type { Span } from './paperTex';
import type { Translate } from './frame';

type Props = GroupInput & {
  target: Span;
  initiallyOpen?: boolean;
  t: Translate;
  locate: (at: Span) => void;
  apply: (plan: GroupPlan) => void;
  select: (at: Span) => void;
};
function Result({ row, t }: { row: Impact; t: Translate }) {
  return (
    <span class="role-status">
      {t(...row.before)} → <strong class={row.status}>{t(...row.after)}</strong>
      {row.reset && t(' · 重新确认意见', ' · Confirm again')}
    </span>
  );
}
export function GroupEditor(props: Props) {
  const { source, analysis, independent, responses, target, t, locate, apply } = props;
  const [picks, setPicks] = useState<Choices | undefined>(props.initiallyOpen ? {} : undefined);
  const rows = useMemo(() => groupRows(source, analysis, target), [source, analysis, target]);
  const plan = useMemo(
    () => picks && planGroup({ source, analysis, independent, responses }, target, picks),
    [picks, source, analysis, independent, responses, target],
  );
  if (!rows.length || analysis.marks?.some(m => m.at.start === target.start && m.role === 'check' && m.group))
    return null;
  if (!picks || !plan)
    return (
      <button class="group-open" onClick={() => setPicks({})}>
        {t('一起确认前文用途', 'Review earlier roles')} · {rows.length - 1}
      </button>
    );
  const result = Array.isArray(plan) ? undefined : plan;
  const affected = result?.impact.filter(row => !rows.some(r => r.at.start === row.at.start)) ?? [];
  return (
    <section class="role-editor">
      <h3>{t('预览公式用途', 'Preview formula roles')}</h3>
      <p class="fine">
        {t(
          '请核对建议。定义会代入后文，已知条件限制取值，待查步骤各自核对。',
          'Review the suggestions. Definitions expand later expressions, givens constrain values, and steps are checked separately.',
        )}
      </p>
      {definitionName(target) && !rows.at(-1)?.nextUse && (
        <p>
          {t(
            '选中的等式将作为待查步骤。若它定义了记号，请改选使用该记号的后一步。',
            'The selected equation will be tested. If it defines notation, select a later step that uses it.',
          )}
        </p>
      )}
      {rows.map(row => {
        const { at, fixed, options } = row;
        const pos = location(source, at);
        const choice = Object.hasOwn(picks, at.start) ? picks[at.start] : row.role;
        const impact = result?.impact.find(r => r.at.start === at.start);
        return (
          <div key={at.start} class="role-row">
            <button class="role-locate" onClick={() => locate(at)}>
              {pos} · {at.text}
            </button>
            {row.nextUse ? (
              <div class="role-choice">
                <p>
                  {t(
                    '这行可能在定义 ' + definitionName(at) + '。如果是定义，请检查使用它的后式。',
                    'This line may define ' + definitionName(at) + '. If so, review the next equation that uses it.',
                  )}
                </p>
                <button onClick={() => props.select(row.nextUse!)}>
                  {t('改查后式', 'Go to next use')} · {location(source, row.nextUse)} · {row.nextUse.text}
                </button>
                <button
                  aria-pressed={choice === 'check'}
                  onClick={() => setPicks({ ...picks, [at.start]: choice ? undefined : 'check' })}
                >
                  {t('把本行作为待查步骤', 'Test this line as a claim')}
                </button>
              </div>
            ) : fixed ? (
              <span>{describeMark(fixed, t)}</span>
            ) : options.length === 1 ? (
              <strong>{t('待查步骤', 'Step to check')}</strong>
            ) : (
              <select
                aria-label={t('用途 ', 'Role ') + pos}
                value={choice ?? ''}
                onChange={e => {
                  const role = e.currentTarget.value as Role | '';
                  setPicks({ ...picks, [at.start]: role || undefined });
                }}
              >
                <option value="">{t('请选择用途', 'Choose a role')}</option>
                {options.map(role => (
                  <option value={role}>{t(...roleLabels[role])}</option>
                ))}
              </select>
            )}
            {impact && <Result row={impact} t={t} />}
            {impact?.evidence && impact.status !== 'gap' && <small>{t(...impact.evidence)}</small>}
          </div>
        );
      })}
      <div role="status">
        {Array.isArray(plan) ? (
          <p>{t(...plan)}</p>
        ) : (
          <>
            {affected.length > 0 && <strong>{t('还会影响', 'Other changes')}</strong>}
            {affected.map(row => (
              <div class="role-row" key={row.at.start}>
                <button class="role-locate" onClick={() => locate(row.at)}>
                  {location(source, row.at)} · {row.at.text}
                </button>
                <Result row={row} t={t} />
              </div>
            ))}
            <p class="fine">
              {t('预览', 'Preview')} · {t(...plan.analysis.findings.find(f => f.at.start === target.start)!.reason)}
            </p>
          </>
        )}
      </div>
      <div class="row">
        <button
          class="primary"
          disabled={!result}
          onClick={() => {
            if (result) {
              apply(result);
              setPicks(undefined);
            }
          }}
        >
          {t('确认本组并复算', 'Confirm and recheck')}
        </button>
        <button onClick={() => setPicks(undefined)}>{t('取消', 'Cancel')}</button>
      </div>
      <h3 class="role-current">{t('当前判断（确认后更新）', 'Current assessment before confirmation')}</h3>
    </section>
  );
}

export function GroupChanges({
  impact,
  source,
  select,
  undo,
  t,
}: {
  impact: Impact[];
  source: string;
  select: (at: Span) => void;
  undo?: () => void;
  t: Translate;
}) {
  return (
    <section class="role-changes">
      <div class="role-heading">
        <strong>
          {t('确认前后', 'Before and after')} · {impact.length}
        </strong>
        {undo && (
          <button class="plain" onClick={undo}>
            {t('撤销本组确认', 'Undo group')}
          </button>
        )}
      </div>
      {impact.map(row => (
        <button key={row.at.start} onClick={() => select(row.at)}>
          <span>
            {location(source, row.at)} · {row.at.text}
          </span>
          <Result row={row} t={t} />
        </button>
      ))}
    </section>
  );
}

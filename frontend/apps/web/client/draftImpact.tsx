import { StatementComparison, revisionChoices, revisionText, type RevisionDraft } from './draftRevision';
import { proofDependencyPath, type WebFormalization } from '../formalizationTypes';
import type { ImpactProof, ImpactRow } from '../../../src/math/formalizationImpactProtocol';
import { locale, t } from '../i18n';
import { proofReason } from '../i18n/formalize';

// A broken proof may have lost all its edges during Lean's error recovery. Keep
// the original path available, and never construct a path across two versions.
function pathsFromEdits(rows: ImpactRow[], targets: Set<string>, version: 'before' | 'after') {
  const paths: (number[] | undefined)[] = [];
  for (const [index, row] of rows.entries()) {
    let shortest: number[] | undefined;
    for (const dep of row[version].deps) {
      const path = paths[dep];
      if (path && (!shortest || path.length < shortest.length)) shortest = path;
    }
    paths.push(targets.has(row.name) ? [index] : shortest && [...shortest, index]);
  }
  return paths;
}

const proofLabels: Record<ImpactProof['status'], string> = {
  checked: t('Lean 通过'),
  failed: t('Lean 报错'),
  placeholder: t('含占位证明'),
  blocked: t('依赖未通过'),
  unsupported: t('含额外公理'),
  unknown: t('未能核验'),
};

type DraftImpact = NonNullable<WebFormalization['draftImpact']>;

export type RepairActions = { item: WebFormalization; choose: (revision: RevisionDraft) => void };

function RepairChoices({ item, choose }: RepairActions) {
  const choices = revisionChoices(item);
  if (!choices.length) return null;
  const { rows, repair, changes } = item.draftImpact!;
  const header = repair && item.revisionTargets?.find(target => target.name === repair.name);
  return (
    <section class="repair-choices">
      <h3>{t('选择修复方式')}</h3>
      {choices.map(choice => {
        const proofs = choice.proof ? repair!.proofs : rows.map(row => row.before);
        const recovered = rows.filter((row, i) => row.after.status !== 'checked' && proofs[i]!.status === 'checked');
        const pending = rows.filter((_, i) => proofs[i]!.status !== 'checked');
        const theorems = rows.filter(row => row.kind === 'theorem');
        const count = theorems.length - pending.filter(row => row.kind === 'theorem').length;
        const source = revisionText(item, choice);
        const kind = choice.proof ? 'proof' : 'restore';
        return (
          <article key={kind} data-repair={kind}>
            <div class="formalize-section-head">
              <h4>{choice.proof ? t('保留当前陈述，单独修复证明') : t('恢复上次修订前的陈述')}</h4>
              <strong class={'badge ' + (pending.length ? 'warning' : 'passed')}>
                {t('Lean 通过 {0} / {1} 条证明', count, theorems.length)}
              </strong>
            </div>
            {choice.proof ? (
              <>
                <p>{t('利用已知条件化简 {0} 的目标，再检查整份草稿。', choice.proof.name)}</p>
                {header && (
                  <pre class="repair-target" translate={false}>
                    {item.fixedDraft!.slice(header.start, header.end)}
                  </pre>
                )}
                <StatementComparison
                  proof
                  original={item.fixedDraft!.slice(repair!.start, repair!.end)}
                  revised={repair!.proof}
                />
              </>
            ) : (
              <>
                <p>{t('沿用原证明。检查结果来自修订前的整份草稿。')}</p>
                {changes!.map(change => (
                  <StatementComparison restore key={change.name} original={change.after} revised={change.before} />
                ))}
              </>
            )}
            <p>
              {t('恢复通过')} · <span translate={false}>{recovered.map(row => row.name).join(', ')}</span>
            </p>
            {pending.length > 0 && (
              <p>
                {t('仍待处理')} · <span translate={false}>{pending.map(row => row.name).join(', ')}</span>
              </p>
            )}
            <div class="formalize-actions">
              <button type="button" class="button" onClick={() => choose(choice)}>
                {choice.proof ? t('预览证明修复稿') : t('预览恢复稿')}
              </button>
              <a
                class="text-button"
                download={choice.proof ? 'Repaired.lean' : 'Restored.lean'}
                href={'data:text/plain;charset=utf-8,' + encodeURIComponent(source)}
              >
                {t('下载整份 Lean 稿')}
              </a>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function locatedLine(source: string, column: number, endColumn?: number) {
  if (!endColumn) return source;
  const chars = Array.from(source);
  const from = column - 1;
  const to = endColumn - 1;
  return (
    <>
      {chars.slice(0, from).join('')}
      <mark>{chars.slice(from, to).join('')}</mark>
      {chars.slice(to).join('')}
    </>
  );
}

function proofProblem(proof: ImpactProof, lines: string[], first?: string) {
  const { error, placeholder } = proof;
  const position = error ?? placeholder;
  if (!position) return null;
  const { line, column } = position;
  const source = lines[line - 1] ?? '';
  const end = placeholder ? column + 5 : error?.endColumn;
  return (
    <div class={placeholder ? 'proof-placeholder' : 'impact-error'}>
      <strong>
        {first && first + ' · '}
        {t('第 {0} 行 · 第 {1} 列', line, column)}
      </strong>
      {error && error.kind !== 'other' && ' · ' + proofReason(error, locale)}
      <pre translate={false}>{locatedLine(source, column, end)}</pre>
      {error?.types && (
        <div class="proof-types">
          <span>
            {t('这一步给出')} <code translate={false}>{error.types.actual}</code>
          </span>
          <span>
            {t('此处需要')} <code translate={false}>{error.types.expected}</code>
          </span>
        </div>
      )}
      {error?.goal && (
        <p>
          {t('首个未完成的目标')} <code translate={false}>{error.goal}</code>
        </p>
      )}
      {placeholder && <p>{t('这里留有占位符，还需要补上证明。')}</p>}
    </div>
  );
}

type Diagnosis = NonNullable<WebFormalization['draftDiagnosis']>;

export function DraftDiagnosisPanel({ diagnosis, draft }: { diagnosis: Diagnosis; draft: string }) {
  const { status, rows } = diagnosis;
  if (status !== 'checked')
    return (
      <p class="field-note" data-diagnosis={status}>
        {status === 'timed_out' ? t('原稿证明检查超时，证明状态待确认。') : t('原稿证明检查不可用，证明状态待确认。')}
      </p>
    );
  const lines = draft.split(/\r?\n/u);
  const theorems = rows.filter(row => row.kind === 'theorem');
  const passed = theorems.filter(row => row.proof.status === 'checked');
  const pending = rows.filter(row => row.proof.status !== 'checked');
  const first = pending.find(row => row.proof.error);
  const entry = (row: Diagnosis['rows'][number]) => {
    const { proof, name } = row;
    const tone = proof.status === 'checked' ? 'passed' : proof.status === 'failed' ? 'failed' : 'warning';
    const label = proof.error?.kind === 'goals' ? t('证明未完成') : proofLabels[proof.status];
    return (
      <li key={name} data-proof-target={name}>
        <div class="formalize-section-head">
          <strong translate={false}>{name}</strong>
          <span class={'badge ' + tone}>{label}</span>
        </div>
        {proofProblem(proof, lines, row === first ? t('首处报错') : undefined)}
        {proof.blockedBy !== undefined && (
          <p>
            {t('依赖受阻')} · <span translate={false}>{proofDependencyPath(rows, row).join(' → ')}</span>
          </p>
        )}
        {proof.axiom && (
          <p>
            {t('公理依赖')} · <code translate={false}>{proof.axiom}</code>
          </p>
        )}
      </li>
    );
  };
  return (
    <section class="draft-impact" data-diagnosis="checked">
      <div class="formalize-section-head">
        <h3>{t('原稿证明诊断')}</h3>
        <span>{t('{0} / {1} 条证明通过 Lean 检查', passed.length, theorems.length)}</span>
      </div>
      {pending.length > 0 && <ul>{pending.map(entry)}</ul>}
      {passed.length > 0 && (
        <details>
          <summary>{t('查看通过的 {0} 条证明', passed.length)}</summary>
          <ul>{passed.map(entry)}</ul>
        </details>
      )}
    </section>
  );
}

export function DraftImpactPanel({
  impact,
  draft,
  actions,
}: {
  impact: DraftImpact;
  draft: string;
  actions?: RepairActions;
}) {
  if (impact.status !== 'checked')
    return (
      <p class="field-note" data-impact={impact.status}>
        {impact.status === 'timed_out'
          ? t('已有证明复查超时，修订影响待确认。')
          : t('已有证明复查不可用，修订影响待确认。')}
      </p>
    );
  const { rows } = impact;
  const selected = new Set(impact.targets);
  const before = pathsFromEdits(rows, selected, 'before');
  const after = pathsFromEdits(rows, selected, 'after');
  const lines = draft.split(/\r?\n/u);
  const theorems = rows.filter(row => row.kind === 'theorem');
  const passed = theorems.filter(row => row.before.status === 'checked');
  const retained = passed.filter(row => row.after.status === 'checked');
  const newlyChecked = theorems.filter(row => row.before.status !== 'checked' && row.after.status === 'checked');
  const first = rows.find(row => row.after.error && row.before.status === 'checked');
  const related = rows.filter(
    (row, i) => before[i] || after[i] || row.before.status !== row.after.status || row.after.error,
  );
  const others = rows.filter(row => !related.includes(row) && row.kind === 'theorem');

  function entry(row: ImpactRow) {
    const index = rows.indexOf(row);
    const path = after[index] ?? before[index];
    const change = impact.changes?.find(header => header.name === row.name);
    const { status, blockedBy, axiom } = row.after;
    const state = status === 'checked' ? 'passed' : status === 'failed' ? 'failed' : 'warning';
    const chain = path && path.length > 1 && path.map(i => rows[i]!.name).join(' → ');
    return (
      <li key={row.name} data-impact-target={row.name}>
        <div class="formalize-section-head">
          <strong translate={false}>{row.name}</strong>
          <div class="impact-transition">
            <span>{proofLabels[row.before.status]}</span> →{' '}
            <strong class={'badge ' + state}>{proofLabels[status]}</strong>
          </div>
        </div>
        {change ? (
          <StatementComparison proof={change.proof} original={change.before} revised={change.after} />
        ) : (
          selected.has(row.name) && <span class="field-note">{t('本次修订的陈述')}</span>
        )}
        {chain && (
          <p class="field-note">
            {after[index] ? t('修订后引用链') : t('原稿引用链')} · <span translate={false}>{chain}</span>
          </p>
        )}
        {blockedBy !== undefined && <p>{t('先检查 {0}', rows[blockedBy]!.name)}</p>}
        {axiom && (
          <p>
            {t('公理依赖')} · <code translate={false}>{axiom}</code>
          </p>
        )}
        {proofProblem(row.after, lines, row === first ? t('首处新增错误') : undefined)}
      </li>
    );
  }
  return (
    <section class="draft-impact" data-impact="checked">
      <h3>{t('修订对已有证明的影响')}</h3>
      <p>
        {passed.length
          ? t('原稿有 {0} 条证明通过 Lean 检查，修订后其中 {1} 条仍通过。', passed.length, retained.length)
          : theorems.every(row => row.before.status === 'placeholder')
            ? t('原稿的定理全部使用占位证明。')
            : t('原稿中没有通过 Lean 检查的完整证明。')}
      </p>
      {newlyChecked.length > 0 && (
        <p>
          {t(
            '修订后新增 {0} 条通过，共 {1} / {2} 条证明通过 Lean 检查。',
            newlyChecked.length,
            retained.length + newlyChecked.length,
            theorems.length,
          )}
        </p>
      )}
      <p class="field-note">{t('修订前 → 修订后 · 仅检查本文件内的声明')}</p>
      <ul>{related.map(entry)}</ul>
      {others.length > 0 && (
        <details>
          <summary>{t('查看其余 {0} 条定理', others.length)}</summary>
          <ul>{others.map(entry)}</ul>
        </details>
      )}
      {actions && <RepairChoices {...actions} />}
    </section>
  );
}

import { useState } from 'preact/hooks';
import { locale } from '../i18n';
import { plainMath, type Notebook, type ProofRoute, type Version, type WorkSummary } from './derivationNotebook';
import { Rich } from './richText';
import { projectGroups, routeName } from './notebookProjects';
import { Icon } from './ui/Icon';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
const statuses: Record<ProofRoute['status'], string> = {
  working: tx('探索中', 'Exploring'),
  blocked: tx('遇到卡点', 'Blocked'),
  paused: tx('暂缓', 'Paused'),
  failed: tx('未奏效', 'Unsuccessful'),
  drafted: tx('已成稿', 'Draft written'),
};

export function routeStatus(note: Pick<Version, 'proofRoute'>) {
  return statuses[note.proofRoute?.status ?? 'working'];
}

export function RouteFacts({ note }: { note: WorkSummary }) {
  const rows = [
    [tx('思路', 'Idea'), note.proofRoute?.idea],
    [tx('推导末行', 'Last step'), note.lastStep, true],
    [tx('卡点', 'Obstacle'), note.gap],
    [tx('尝试与失败原因', 'Attempts and failures'), note.tried],
    [tx('下一步', 'Next step'), note.next],
  ] as const;
  return (
    <dl class="nb-route-facts">
      {rows.map(
        ([label, value, math]) =>
          value?.trim() && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value.length > 240 ? (
                  value.slice(0, 240) + '…'
                ) : (
                  <Rich inline text={math ? plainMath(value) : value} />
                )}
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}

export function NotebookProject({
  work,
  library,
  disabled,
  changed,
  change,
  create,
  resume,
}: {
  work: Notebook;
  library: WorkSummary[];
  disabled: boolean;
  changed: boolean;
  change: (patch: Partial<Notebook>) => void;
  create: (name: string) => void;
  resume: (id: string) => void;
}) {
  const [newName, setNewName] = useState('');
  const project = work.projectName?.trim();
  const projects = projectGroups(library);
  const others = project ? (projects.get(project)?.filter(note => note.id !== work.id) ?? []) : [];
  const route = work.proofRoute ?? { name: '', status: 'working', idea: '' };
  function update(fields: Partial<ProofRoute>) {
    change({ proofRoute: { ...route, ...fields } });
  }
  return (
    <div class="nb-project">
      <label class="nb-label">
        {tx('研究项目', 'Research project')}
        <input
          type="search"
          maxLength={80}
          value={work.projectName ?? ''}
          placeholder={tx('选择已有项目或输入新项目名', 'Choose a project or enter a new name')}
          list="nb-project-names"
          disabled={disabled}
          onInput={e => change({ projectName: e.currentTarget.value })}
        />
      </label>
      <datalist id="nb-project-names">
        {[...projects.keys()].filter(Boolean).map(name => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {work.serial > 0 && library.find(note => note.id === work.id)?.projectName && (
        <small>
          {tx(
            '修改项目名只会移动这份手稿，清空可移出项目。',
            'Change the name to move this manuscript. Clear it to leave the project.',
          )}
        </small>
      )}
      {(project || work.proofRoute) && (
        <>
          <div class="nb-route-fields">
            <label class="nb-label">
              {tx('证明路线', 'Proof route')}
              <input
                maxLength={120}
                value={route.name}
                placeholder={work.title}
                disabled={disabled}
                onInput={e => update({ name: e.currentTarget.value })}
              />
            </label>
            <label class="nb-label">
              {tx('路线状态', 'Route status')}
              <select
                disabled={disabled}
                value={route.status}
                onChange={e => update({ status: e.currentTarget.value as ProofRoute['status'] })}
              >
                {Object.entries(statuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label class="nb-label">
            {tx('证明思路', 'Proof idea')}
            <textarea
              rows={2}
              maxLength={4000}
              value={route.idea}
              disabled={disabled}
              onInput={e => update({ idea: e.currentTarget.value })}
            />
          </label>
        </>
      )}
      {project && (
        <details class="nb-add-route">
          <summary>{tx('新建同项目路线', 'New route in this project')}</summary>
          <small>
            {tx('沿用题目和文献，从空白手稿开始。', 'Start a blank manuscript with the same problem and sources.')}
          </small>
          <form
            class="nb-route-fields"
            onSubmit={e => {
              e.preventDefault();
              if (newName.trim() && !disabled) create(newName.trim());
            }}
          >
            <input
              placeholder={tx('新路线名称', 'New route name')}
              aria-label={tx('新路线名称', 'New route name')}
              maxLength={120}
              disabled={disabled}
              value={newName}
              onInput={e => setNewName(e.currentTarget.value)}
            />
            <div class="nb-options">
              <button type="submit" disabled={disabled || !newName.trim()}>
                <Icon name="plus" />
                {changed || !work.serial ? tx('保存并创建', 'Save and create') : tx('创建路线', 'Create route')}
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={e => {
                  setNewName('');
                  const panel = e.currentTarget.closest('details');
                  if (panel) panel.open = false;
                }}
              >
                {tx('取消', 'Cancel')}
              </button>
            </div>
          </form>
        </details>
      )}
      {others.length > 0 && (
        <details class="nb-other-routes">
          <summary>
            {tx('比较与切换路线', 'Compare and switch routes')} · {others.length + 1}
          </summary>
          {others.map(note => (
            <article key={note.id}>
              <div class="nb-row">
                <strong>{routeName(note)}</strong>
                <small>{routeStatus(note)}</small>
                <button type="button" disabled={disabled} onClick={() => resume(note.id)}>
                  {changed ? tx('保存并切换', 'Save and switch') : tx('切换路线', 'Switch route')}
                </button>
              </div>
              <RouteFacts note={note} />
            </article>
          ))}
        </details>
      )}
    </div>
  );
}

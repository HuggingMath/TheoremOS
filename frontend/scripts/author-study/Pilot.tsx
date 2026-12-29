import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { downloadBlob } from '../../apps/web/client/downloadLean';
import {
  slots,
  summary,
  initial,
  combine,
  isEdit,
  deadline,
  repeated,
  recordSchema,
  notebook,
  response,
  type RecordRow,
  type Followup,
} from './records';

import { TrialSummary } from './TrialSummary';

declare const TRIAL_VERSION: string;
const labels = {
  assumption: '已改假设',
  conclusion: '已改结论',
  proof: '已改证明',
  wording: '已澄清表述',
  keep: '保留原稿',
  declined: '拒绝建议',
  pending: '待定',
  planned: '准备改',
  none: '已确认未改',
};
const focus = {
  hypothesis: '假设和边界',
  direction: '推论与量词',
  arguments: '参数角色',
  step: '证明步骤',
  other: '其他',
};
const findings = { new: '新发现', known: '已有疑虑', clear: '可以保留', false: '误报', uncertain: '难以判断' };
const locations = {
  exact: '位置和原因清楚',
  partial: '只有位置',
  bypassed: '绕过原步骤',
  missed: '未指出问题',
  na: '无需定位',
};
const activity = {
  pending: '待核实',
  none: '尚无再次提交',
  same: '同一引理修订或重跑',
  prompted: '受邀再试',
  reported: '自报新引理，待核实',
  new: '已核对主动提交的新引理',
};
const gate = { pending: '观察尚未完成', met: '两组均有复用，达到试点线', below: '复用人数或组别覆盖未达试点线' };
const when = (time: number) =>
  new Date(time).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
const local = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
};
const minutes = (n: number | null) => (n === null ? '—' : Number(n.toFixed(2)) + ' 分钟');
const outcome = ({ first, follow }: RecordRow) =>
  labels[follow.adoption === 'unknown' ? first.decision : follow.adoption] + (follow.compared ? ' · 已对照' : '');
function status(row: RecordRow) {
  if (repeated(row)) return '主动复用';
  if (row.follow.activity === 'new') return '超出 14 天';
  return activity[row.follow.activity];
}
function report(rows: RecordRow[]) {
  const s = summary(rows);
  return (
    [
      '# TheoremOS 单条引理试用',
      new Date().toISOString(),
      gate[s.gate],
      '已收 ' +
        s.size +
        ' / 8 人，已核完 14 天窗口 ' +
        s.complete +
        ' 人。已核实主动复用 ' +
        s.returns +
        ' 人，其中 TeX ' +
        s.tex +
        ' 人，Lean ' +
        s.lean +
        ' 人。',
      '愿再用 ' +
        s.willing +
        ' 人，报告新问题 ' +
        s.newFindings +
        ' 人，报告已改稿 ' +
        s.reported +
        ' 人，其中对照过版本 ' +
        s.compared +
        ' 人。主动转交 ' +
        s.shared +
        ' 人。',
      '能定位并解释 ' +
        s.exact +
        ' 人。系统等待中位数 ' +
        minutes(s.medianWait) +
        '（已填写 ' +
        s.waitCount +
        ' 人），每人核查误报的中位用时 ' +
        minutes(s.medianFalse) +
        '。',
      '复核用时中位数 ' +
        minutes(s.median) +
        '，误报合计 ' +
        minutes(s.falseMinutes) +
        '，原步骤被绕过 ' +
        s.bypassed +
        ' 人。',
      '统计单位为作者。主动复用要求在首次交付后 336 小时内有可核对的另一条引理，排除重跑、追问与受邀提交。观察未完成时仅报告已核实人数。',
      '| 编号 | 目标 | 判断 | 原步骤 | 目前处理 | 核对 / 误报 / 等待 | 后续 | 观察 |\n|---|---|---|---|---|---|---|---|\n' +
        rows
          .map(row => {
            const { first: f, follow } = row;
            return (
              '| ' +
              [
                f.slot,
                focus[f.focus],
                findings[f.finding],
                locations[f.location],
                outcome(row),
                [f.minutes, f.falseMinutes, f.waitMinutes].map(minutes).join(' / '),
                status(row),
                follow.checkedAt ? '已核完' : '待核完',
              ].join(' | ') +
              ' |'
            );
          })
          .join('\n'),
    ].join('\n\n') + '\n'
  );
}
function Follow({
  row,
  onSave,
  onEditing,
}: {
  row: RecordRow;
  onSave: (next: RecordRow) => void;
  onEditing: (editing: boolean) => void;
}) {
  const { first, follow } = row;
  const [edit, setEdit] = useState<Followup>(follow);
  const [time, setTime] = useState(follow.submittedAt ? local(follow.submittedAt) : '');
  const [message, setMessage] = useState('');
  const closed = Date.now() >= deadline(row);
  function change(patch: Partial<Followup>) {
    onEditing(true);
    setEdit({ ...edit, ...patch });
    setMessage('');
  }
  function save() {
    const submitted = Date.parse(time);
    const next = recordSchema.safeParse({
      first,
      follow: {
        ...edit,
        submittedAt: edit.activity === 'new' && Number.isFinite(submitted) ? new Date(submitted).toISOString() : null,
      },
    });
    if (!next.success) {
      setMessage('请核对新引理提交时间，应晚于首次交付且不晚于当前时间。');
      return;
    }
    onSave(next.data);
    setMessage('已更新。请下载记录以便续填。');
  }
  return (
    <section class="sheet follow">
      <h2>
        {first.slot} · {focus[first.focus]}
      </h2>
      <p>
        首次交付 {when(Date.parse(first.deliveredAt))} · {first.assisted ? '有协助' : '独立核对'}
      </p>
      <div class="guide">
        <p>
          {findings[first.finding]} · {locations[first.location]}
        </p>
        <p>
          {labels[first.decision]} · {first.shared ? '已转交' : '未转交'} ·{' '}
          {{ yes: '愿意再用', maybe: '再用待定', no: '不愿再用' }[first.willing]}
        </p>
        <p>
          系统等待 {minutes(first.waitMinutes)}，本人核对 {minutes(first.minutes)}，其中误报{' '}
          {minutes(first.falseMinutes)}
        </p>
      </div>
      <form
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <label>
          后续改稿情况
          <select
            value={edit.adoption}
            onChange={e => change({ adoption: e.currentTarget.value as Followup['adoption'], compared: false })}
          >
            <option value="unknown">沿用首次回执</option>
            {Object.entries(labels)
              .filter(([v]) => isEdit(v) || v === 'none')
              .map(([v, l]) => (
                <option value={v}>{l}</option>
              ))}
          </select>
        </label>
        {isEdit(edit.adoption) && (
          <label class="tick">
            <input
              type="checkbox"
              checked={edit.compared}
              onChange={e => change({ compared: e.currentTarget.checked })}
            />
            作者确认已采用，我看过修改前后两版
          </label>
        )}
        {!first.shared && (
          <label class="tick">
            <input type="checkbox" checked={edit.shared} onChange={e => change({ shared: e.currentTarget.checked })} />
            后来已主动转给合作者
          </label>
        )}
        <label>
          再次使用的证据
          <select
            value={edit.activity}
            onChange={e => change({ activity: e.currentTarget.value as Followup['activity'], checkedAt: null })}
          >
            {Object.entries(activity).map(([v, l]) => (
              <option value={v}>{l}</option>
            ))}
          </select>
        </label>
        {edit.activity === 'new' && (
          <>
            <label>
              首次主动提交另一条引理的当地时间
              <input
                type="datetime-local"
                step="1"
                required
                value={time}
                onInput={e => {
                  onEditing(true);
                  setTime(e.currentTarget.value);
                  setMessage('');
                }}
              />
            </label>
            <p>
              {time && Date.parse(time) > deadline(row)
                ? '超过 14 天，保留记录，排除在复用人数外。'
                : '请对照提交时间和两道题。排除同题改写、受邀重试和只转发验证包。'}
            </p>
          </>
        )}
        {closed && edit.activity !== 'pending' && edit.activity !== 'reported' ? (
          <label class="tick">
            <input
              type="checkbox"
              checked={!!edit.checkedAt}
              onChange={e => change({ checkedAt: e.currentTarget.checked ? new Date().toISOString() : null })}
            />
            已核完整个 14 天窗口
          </label>
        ) : (
          <p>
            {closed
              ? '请先核实作者是否主动提交了另一条引理。'
              : '窗口截止于 ' + when(deadline(row)) + '。到期后核对完整记录。'}
          </p>
        )}
        <button type="submit" class="primary">
          更新这位作者的记录
        </button>
        <button
          type="button"
          class="plain"
          onClick={() => {
            setEdit(follow);
            setTime(follow.submittedAt ? local(follow.submittedAt) : '');
            setMessage('');
            onEditing(false);
          }}
        >
          撤销未保存的修改
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
function Pilot() {
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [code, setCode] = useState('');
  const [info, setInfo] = useState('');
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const selected = rows.find(r => r.first.slot === code);
  const s = summary(rows);
  useEffect(() => {
    if (!dirty && !editing) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, editing]);
  async function load(files: File[]) {
    setLoading(true);
    try {
      let practice = 0;
      const batch: RecordRow[] = [];
      for (const file of files) {
        if (file.size > 100000) throw Error('format');
        const obj = JSON.parse(await file.text());
        if (obj?.schema === 'theorem-os.author-study.v1') batch.push(...notebook.parse(obj).entries);
        else {
          const first = response.parse(obj);
          if (first.slot === 'demo') practice++;
          else batch.push(initial(first));
        }
      }
      const next = combine(rows, batch).sort(
        (a, b) => slots.findIndex(id => id === a.first.slot) - slots.findIndex(id => id === b.first.slot),
      );
      if (next.some((row, i) => row !== rows[i])) {
        setRows(next);
        setDirty(true);
        if (!code) setCode(next[0]!.first.slot);
      }
      setInfo('新增 ' + (next.length - rows.length) + ' 位作者，排除 ' + practice + ' 份练习回执。相同记录只计一次。');
    } catch (error) {
      const conflict = error instanceof Error && slots.find(slot => slot === error.message);
      setInfo(
        conflict
          ? '编号 ' + conflict + ' 有不同记录。本批次未导入，请核对编号和版本。'
          : '本批次未导入。请选择有效的作者回执或汇总备份，核对时间与字段。',
      );
    } finally {
      setLoading(false);
    }
  }
  function download() {
    const data = notebook.parse({ schema: 'theorem-os.author-study.v1', entries: rows });
    downloadBlob(
      new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }),
      'TheoremOS-pilot.json',
    );
    setDirty(false);
  }
  const metrics = [
    ['已收回执', s.size + ' / 8'],
    ['发现新问题', s.newFindings],
    ['自报已改稿', s.reported],
    ['已对照两版', s.compared],
    ['主动复用', s.returns],
  ];
  return (
    <>
      <header>
        <strong>
          Theorem<b>OS</b>
        </strong>
        <span>作者试用</span>
        <button class="end" disabled={(!rows.length && !dirty) || loading || editing} onClick={download}>
          下载记录
        </button>
      </header>
      <div class="container">
        <div class="intro">
          <h1>作者是否带来了下一条引理？</h1>
          <p>记录每位作者首次收到结果后的 14 天。T1–T4 使用 TeX，L1–L4 使用 Lean。</p>
        </div>
        {TRIAL_VERSION && (
          <a class="trial-link" href="#comparison">
            查看短稿对照与导入回执 ↓
          </a>
        )}
        <div class="metrics">
          {metrics.map(([name, value]) => (
            <div>
              <span>{name}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <div class="spread desk">
          <section class="sheet">
            <div class="row">
              <h2>试用记录</h2>
              <label class="upload">
                导入回执或记录
                <input
                  type="file"
                  accept=".json,application/json"
                  multiple
                  disabled={loading || editing}
                  onChange={e => {
                    const files = Array.from(e.currentTarget.files ?? []);
                    e.currentTarget.value = '';
                    if (files.length) void load(files);
                  }}
                />
              </label>
            </div>
            <p>仅在当前页面处理。下载的 JSON 可用于下次续填。</p>
            <p role="status">{editing ? '有未保存的修改。更新记录或撤销后，可切换作者和下载。' : info}</p>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>编号</th>
                    <th>稿件</th>
                    <th>核对时间</th>
                    <th>再次使用</th>
                    <th>窗口截止</th>
                  </tr>
                </thead>
                <tbody>
                  {slots.map(id => {
                    const r = rows.find(x => x.first.slot === id);
                    return r ? (
                      <tr class={id === code ? 'selected' : ''}>
                        <td>
                          <button type="button" class="plain" disabled={editing || loading} onClick={() => setCode(id)}>
                            {id}
                          </button>
                        </td>
                        <td>{outcome(r)}</td>
                        <td>{minutes(r.first.minutes)}</td>
                        <td>{status(r)}</td>
                        <td>{r.follow.checkedAt ? '已核完' : when(deadline(r))}</td>
                      </tr>
                    ) : (
                      <tr>
                        <td>{id}</td>
                        <td>等待回执</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div class="guide">
              <h3>{gate[s.gate]}</h3>
              <p>
                窗口已核完 {s.complete} / 8。愿再用 {s.willing} 人，已转交 {s.shared} 人。主动复用中 TeX {s.tex}{' '}
                人，Lean {s.lean} 人。
              </p>
              <p>
                原步骤定位并解释 {s.exact} 人，被绕过 {s.bypassed} 人。本人核查中位用时 {minutes(s.median)}
                ，其中误报用时中位数 {minutes(s.medianFalse)}。
              </p>
              <p>
                系统等待中位数 {minutes(s.medianWait)}，已填 {s.waitCount} 人。误报合计{' '}
                {minutes(s.size ? s.falseMinutes : null)}。
              </p>
            </div>
            <button
              class="plain"
              disabled={!rows.length || loading || editing}
              onClick={() =>
                downloadBlob(new Blob([report(rows)], { type: 'text/markdown;charset=utf-8' }), 'TheoremOS-summary.md')
              }
            >
              下载汇总报告
            </button>
          </section>
          {selected ? (
            <div>
              <fieldset disabled={loading}>
                <Follow
                  key={code + JSON.stringify(selected.follow)}
                  row={selected}
                  onEditing={setEditing}
                  onSave={next => {
                    setEditing(false);
                    setRows(rows.map(row => (row.first.slot === code ? next : row)));
                    setDirty(true);
                    setInfo('请下载最新记录。');
                  }}
                />
              </fieldset>
              <button
                class="remove plain"
                disabled={loading || editing}
                onClick={() => {
                  if (!confirm('从当前记录移除 ' + code + ' 的回执及后续观察？')) return;
                  setRows(rows.filter(r => r.first.slot !== code));
                  setCode('');
                  setDirty(true);
                  setInfo('已移除 ' + code + '。');
                }}
              >
                移除此编号
              </button>
            </div>
          ) : (
            <aside class="paper">
              <h2>如何开始</h2>
              <p>每人分配一个编号，交给作者 Author.html。对方自愿交回 JSON 后，从左侧导入。</p>
              <h3>核对一次真实改稿</h3>
              <p>请作者指出改动位置。看到前后两个版本后，再标为已对照。</p>
              <h3>观察第二次使用</h3>
              <p>查验另一条引理的提交记录和时间。同题修订、受邀重试及口头意愿分别记下。</p>
              <p class="notice">内部试点线为 8 人中至少 3 人主动复用，两个组都有人返回。</p>
            </aside>
          )}
        </div>
        {TRIAL_VERSION && <TrialSummary version={TRIAL_VERSION} />}
      </div>
    </>
  );
}
render(<Pilot />, document.querySelector('main')!);

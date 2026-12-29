import { render } from 'preact';
import { useState } from 'preact/hooks';
import { choices, collect, statistics } from './records';
import { First, Second, Paper, labels, type Draft, type Result, type Appeal } from './Material';

type Case = {
  id: string;
  pair: string;
  name: string;
  truth: 'valid' | 'invalid' | 'unclear';
  rationale: string;
  code?: string;
  draft: Draft;
  first: Result;
  givenFlags: number[];
  elapsedMs: number;
  raw: string;
  fixed?: Timed;
  natural?: Timed;
};
type Timed = Appeal & { elapsedMs: number; raw: string };
type Comparison = {
  draft: Draft;
  group: string;
  valid: boolean;
  before: Result;
  after: Result;
  raw: string;
  elapsedMs: number;
};
declare const PACK: { version: string; rows: Case[]; comparisons: Comparison[] };
const { version, rows, comparisons } = PACK;
const title = { valid: '成立', invalid: '不成立', unclear: '材料缺失' };
const duration = (n: number) => (n / 1000).toFixed(3) + ' 秒';
const minutes = (s: number | null) => (s === null ? '待测' : (s / 60).toFixed(3));
function Detail({ row }: { row: Case }) {
  const { first, natural, fixed, draft } = row;
  return (
    <div class="spread evidence">
      <div>
        <Paper draft={draft} />
        <h3>核对依据 · {title[row.truth]}</h3>
        <p>{row.rationale}</p>
        <p>
          {row.code ? '计时编号 ' + row.code + ' · ' : ''}记录 {row.id}
        </p>
      </div>
      <section class="sheet">
        <First draft={draft} first={first} />
        {row.givenFlags.length > 0 && <p>另有题设争议，第 {row.givenFlags.join('、')} 步被标记。</p>}
        <details>
          <summary>初审原答 · {duration(row.elapsedMs)}</summary>
          <pre>{row.raw}</pre>
        </details>
        {natural && (
          <>
            <Second draft={draft} appeal={natural} />
            <details>
              <summary>复议原答 · {duration(natural.elapsedMs)}</summary>
              <pre>{natural.raw}</pre>
            </details>
          </>
        )}
        {fixed && (
          <details>
            <summary>统一质疑对照 · {duration(fixed.elapsedMs)}</summary>
            <p>
              设定初审统一为「条件可能不足」，模型建议{labels[fixed.modelDecision]}，工作台{labels[fixed.decision]}。
            </p>
            <p>{draft.reason}</p>
            <pre>{fixed.raw}</pre>
          </details>
        )}
      </section>
    </div>
  );
}
function Compare() {
  const [index, setIndex] = useState(0);
  const row = comparisons[index]!;
  return (
    <>
      <div class="intro">
        <h2>把题目栏的算式标为额外题设</h2>
        <p>A、B 复用首轮的 4 份初审，I、J 新增 4 份变体。每份只改变勾选状态，共追加 12 次请求。选择一行查看原稿。</p>
      </div>
      <section class="sheet">
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th>稿件</th>
                <th>题目栏</th>
                <th>推论</th>
                <th>本机候选 · 前 → 后</th>
                <th>模型末步 · 前 → 后</th>
                <th>工作台提示 · 前 → 后</th>
              </tr>
            </thead>
            <tbody>
              {comparisons.map((r, i) => (
                <tr key={i} class={index === i ? 'selected' : ''}>
                  <td>
                    <button class="plain" onClick={() => setIndex(i)}>
                      {r.group} · {r.valid ? '充分' : '不足'}
                    </button>
                  </td>
                  <td>{r.draft.problem}</td>
                  <td>{r.valid ? '成立' : '不成立'}</td>
                  <td>
                    {r.before.local ?? '无'} → {r.after.local ?? '无'}
                  </td>
                  <td>
                    {labels[r.before.verdict]} → {labels[r.after.verdict]}
                  </td>
                  <td>
                    {r.before.flag ? '有' : '无'} → {r.after.flag ? '有' : '无'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div class="spread evidence">
          <Paper draft={row.draft} />
          <div>
            <h2>勾选后 · {labels[row.after.verdict]}</h2>
            <p>{row.after.basis}</p>
            <details>
              <summary>模型原答 · {duration(row.elapsedMs)}</summary>
              <pre>{row.raw}</pre>
            </details>
          </div>
        </div>
      </section>
    </>
  );
}
function Timing() {
  const [files, setFiles] = useState<unknown[]>([]);
  const [busy, setBusy] = useState(false);
  const { rows: receipts, duplicates, conflicts, skipped, invalid } = collect(files, version);
  async function loadFiles(input: HTMLInputElement) {
    const batch = Array.from(input.files ?? []);
    input.value = '';
    setBusy(true);
    const results = await Promise.allSettled(batch.map(async file => JSON.parse(await file.text())));
    setFiles(old => old.concat(results.map(r => (r.status === 'fulfilled' ? r.value : null))));
    setBusy(false);
  }
  return (
    <section class="sheet">
      <div class="row">
        <h2>已收正式回执 {receipts.length} / 10</h2>
        <div class="row">
          <label class="upload">
            导入回执
            <input
              type="file"
              multiple
              accept=".json"
              disabled={busy}
              onChange={e => void loadFiles(e.currentTarget)}
            />
          </label>
          {files.length > 0 && (
            <button disabled={busy} onClick={() => setFiles([])}>
              清空本页
            </button>
          )}
        </div>
      </div>
      <p>
        每人一稿，发给参与者 Author.html
        和一个独立编号。按末步是否实际成立分组，报告完整两轮的主动核查时间中位数，单位为分钟。关闭页面后需重新导入。
      </p>
      <p role="status">
        排除练习 {skipped} 份 · 无效 {invalid} 份 · 重复 {duplicates} 份
      </p>
      {conflicts.length > 0 && (
        <p role="alert">同一编号的内容冲突，已排除 {conflicts.join('、')}。确认正确文件后清空重导。</p>
      )}
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>初审提示</th>
              <th>完成</th>
              <th>初审</th>
              <th>复议</th>
              <th>合计</th>
              <th>复议后未决</th>
              <th>放弃</th>
            </tr>
          </thead>
          <tbody>
            {['valid', 'invalid'].map(truth => {
              const group = rows.filter(r => r.code && r.truth === truth);
              const stats = statistics(receipts.filter(r => group.some(g => r.code === g.code)));
              return (
                <tr key={truth}>
                  <th>{truth === 'valid' ? '正确稿被标记' : '错误稿被标记'}</th>
                  <td>
                    {stats.complete} / {group.length}
                  </td>
                  <td>{minutes(stats.before)}</td>
                  <td>{minutes(stats.after)}</td>
                  <td>{minutes(stats.total)}</td>
                  <td>{stats.undecided}</td>
                  <td>{stats.quit}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2>编号分配与两轮判断</h2>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>编号</th>
              <th>材料</th>
              <th>初审</th>
              <th>复议</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter(r => r.code)
              .sort((a, b) => a.code!.localeCompare(b.code!))
              .map(r => {
                const result = receipts.find(v => v.code === r.code);
                return (
                  <tr key={r.code}>
                    <td>{r.code}</td>
                    <td>
                      {r.pair} · {r.name} · {title[r.truth]}
                    </td>
                    <td>{result ? choices[result.before.choice] + ' · ' + result.before.seconds + ' 秒' : '待收'}</td>
                    <td>{result?.after ? choices[result.after.choice] + ' · ' + result.after.seconds + ' 秒' : '—'}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
const correct = rows.filter(row => row.truth === 'valid');
const incorrect = rows.filter(row => row.truth === 'invalid');
const incomplete = rows.filter(row => row.truth === 'unclear');
const flagged = correct.filter(row => row.first.flag);
const waiting = flagged.reduce((sum, row) => sum + (row.natural?.elapsedMs ?? 0), 0);
const requests = rows.length + rows.filter(row => row.fixed).length + rows.filter(row => row.natural).length;
function ratio(group: Case[], predicate: (r: Case) => boolean) {
  return group.filter(predicate).length + ' / ' + group.length;
}
function Review() {
  const [tab, setTab] = useState(0);
  const [index, setIndex] = useState(0);
  return (
    <>
      <header>
        <strong>TheoremOS</strong>
        <span>原稿核查实验</span>
        <nav class="row end">
          {['逐稿复核', '修复前后', '作者计时'].map((item, i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => setTab(i)}>
              {item}
            </button>
          ))}
        </nav>
      </header>
      <div class="container">
        <div hidden={tab !== 0}>
          <div class="intro">
            <h1>系统为什么请作者重查这一步？</h1>
            <p>
              {rows.length} 份合成短稿 · {requests} 次模型请求。首轮有 {flagged.length}{' '}
              条本机反例违反了题目栏的限制，复议请求耗时合计 {duration(waiting)}。工作台最后都给出「待核」。
            </p>
          </div>
          <div class="metrics">
            {[
              [ratio(correct, r => r.first.flag), '正确末步被标记'],
              [ratio(incorrect, r => r.first.flag), '错误末步被标记'],
              [ratio(incomplete, r => r.first.verdict === 'gap'), '要求补齐材料'],
              [ratio(flagged, r => r.natural?.decision === 'withdrawn'), '实际误报已撤回'],
              [ratio(incorrect, r => r.natural?.decision === 'upheld'), '复议后保留真错'],
            ].map(([n, label]) => (
              <div key={label}>
                <strong>{n}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div class="row picker">
            <select aria-label="选择稿件" value={index} onChange={e => setIndex(Number(e.currentTarget.value))}>
              {rows.map((r, i) => (
                <option value={i} key={r.id}>
                  {r.pair} · {r.name} · {title[r.truth]}
                </option>
              ))}
            </select>
            <button onClick={() => setIndex((index + 1) % rows.length)}>下一稿 →</button>
          </div>
          <Detail row={rows[index]!} key={index} />
        </div>
        <div hidden={tab !== 1}>
          <Compare />
        </div>
        <div hidden={tab !== 2}>
          <Timing />
        </div>
      </div>
    </>
  );
}
render(<Review />, document.querySelector('main')!);

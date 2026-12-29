import { useState } from 'preact/hooks';
import { downloadBlob } from '../../apps/web/client/downloadLean';
import { codes, collectTrials, trialSummary } from './comparison';

const outcome = {
  inconclusive: '数据未齐，等待完整对照',
  supportive: '现成报告下出现阅读优势',
  adverse: '判断质量下降，请先查原稿',
  null: '未见阅读用时优势',
};
const sec = (n: number | null) => (n === null ? '—' : Number(n.toFixed(3)) + ' 秒');
const rate = (n: number, total: number) => (total ? n + ' / ' + total : '—');
export function TrialSummary({ version }: { version: string }) {
  const [state, setState] = useState(() => collectTrials([], version));
  const [loading, setLoading] = useState(false);
  const s = trialSummary(state);
  async function load(files: File[]) {
    setLoading(true);
    try {
      const incoming = await Promise.all(
        files.map(async file => {
          if (file.size > 100000) return null;
          try {
            return JSON.parse(await file.text());
          } catch {
            return null;
          }
        }),
      );
      setState(collectTrials(incoming, version));
    } finally {
      setLoading(false);
    }
  }
  const entries = [
    ['独立核查', s.independent],
    ['带报告', s.assisted],
  ] as const;
  function download() {
    const report = { schema: 'theoremos.comparison-summary.v1', version, ...state, ...s };
    downloadBlob(
      new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }),
      'Comparison-summary.json',
    );
  }
  return (
    <section class="sheet trial-summary" id="comparison">
      <div class="row">
        <h2>短稿对照</h2>
        <label class="upload">
          读取本批对照回执
          <input
            type="file"
            accept=".json,application/json"
            multiple
            disabled={loading}
            onChange={event => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
              if (files.length) void load(files);
            }}
          />
        </label>
      </div>
      <p>编号 C01–C08。每次同时选择全部原始回执，替换本区上次统计。自带稿与十四天回访另行登记。</p>
      <div class="guide" role="status">
        <h3>{loading ? '正在读取…' : outcome[s.outcome]}</h3>
        <p>
          完整 {s.complete} / {codes.length} 人　中途结束 {s.quit} 人　配对中位秒差 {sec(s.delta)}
        </p>
        <p>
          练习 {state.practice}　无效或版本不同 {state.invalid}　重复 {state.duplicates}　冲突排除{' '}
          {state.conflicts.join('、') || '无'}
        </p>
        {state.rows.length > 0 && (
          <p>已收编号　{state.rows.map(r => r.code + (r.answers.at(-1)?.quit ? '（退出）' : '')).join('、')}</p>
        )}
      </div>
      {s.complete > 0 && (
        <>
          <p>
            每人独立两篇总秒数减带报告两篇总秒数。正值表示阅读已生成的报告时更快。单题用时取中位数，生成和等待另计。
          </p>
          <div class="scroll">
            <table>
              <thead>
                <tr>
                  <th>条件</th>
                  <th>位置答对</th>
                  <th>完整答对</th>
                  <th>误判正确稿</th>
                  <th>未定</th>
                  <th>定位用时</th>
                  <th>单题用时</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(([label, r]) => (
                  <tr>
                    <th>{label}</th>
                    <td>{rate(r.located, r.count)}</td>
                    <td>{rate(r.correct, r.count)}</td>
                    <td>{r.wrongEdit}</td>
                    <td>{r.unsure}</td>
                    <td>{sec(r.locateSeconds)}</td>
                    <td>{sec(r.seconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details>
            <summary>逐稿结果与每位作者用时</summary>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>稿件</th>
                    <th>条件</th>
                    <th>位置答对</th>
                    <th>完整答对</th>
                    <th>单题用时</th>
                  </tr>
                </thead>
                <tbody>
                  {s.byTask.flatMap(t =>
                    [t.independent, t.assisted].map((r, i) => (
                      <tr>
                        <td>{t.paper}</td>
                        <td>{i ? '带报告' : '独立'}</td>
                        <td>{rate(r.located, r.count)}</td>
                        <td>{rate(r.correct, r.count)}</td>
                        <td>{sec(r.seconds)}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>编号</th>
                    <th>独立总用时</th>
                    <th>带报告总用时</th>
                    <th>差值</th>
                  </tr>
                </thead>
                <tbody>
                  {s.times.map(t => (
                    <tr>
                      <td>{t.code}</td>
                      <td>{sec(t.independent)}</td>
                      <td>{sec(t.assisted)}</td>
                      <td>{sec(t.delta)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <button disabled={!state.rows.length || loading} onClick={download}>
        下载对照结果 JSON
      </button>
    </section>
  );
}

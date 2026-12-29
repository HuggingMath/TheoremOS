import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { allocation, codes, tasks, type Paper, type Material, type Packet } from './comparison';
import { readProof, issueOrder, type ProofReport } from './proofReport';
import { diagnosisLabels } from '../../apps/web/client/proofDiagnosisReport';

const reasons: Record<Paper, string[]> = {
  A: [
    '非负数乘以 2 后必为正数。',
    '取 x = 0，非负性成立，严格正性失效。',
    '第 8 步缺失，足以推翻第 2 步写出的不等式。',
  ],
  B: ['两个上界可以直接相互比较，所以 h ≤ 3。', '只要 E = 0，就必须有 h = 0。', '取 h = 4、E = 0，两个上界同时满足。'],
  C: ['方程的另一个根 −2 被额外下界排除了。', '根 −2 也满足原有下界。', '该方程只有一个实根。'],
  D: ['严格递增允许不同自变量有相同函数值。', '严格递增且 u < v，故 g(v) 比 g(u) 大。', '结论还要求两个函数值均为正。'],
  E: [
    '在闭区间上连续就能确定最大值的数值。',
    '常值函数 f = 0 满足连续性，却达不到 1。',
    '连续函数可能在这个闭区间上取不到最大值。',
  ],
};
const labels = diagnosisLabels('zh');
function material(paper: Paper, data: ProofReport): Material {
  const { problem, problemGiven, premiseCount } = data.manuscript;
  const order = issueOrder(data);
  const comments = order.map(n => {
    const row = data.steps[n - 1]!;
    return ['第 ' + n + ' 步 · ' + labels.category[row.category!], ...(row.guidance ?? [])].join('\n');
  });
  if (!order.length) {
    const last = data.steps.at(-1)!;
    if (!last.ai || last.ai.verdict !== 'sound') throw Error('Unexpected empty review');
    comments.push('第 ' + last.step + ' 步 · 初审 AI 认为依据充分\n' + last.ai.basis);
  }
  for (const row of data.steps)
    if (row.impact === 'dependent' || (row.impact === 'separate' && !row.issue))
      comments.push('第 ' + row.step + ' 步 · ' + labels.impact[row.impact]);
  return {
    paper,
    problem: (problemGiven ? '附加已知条件　' : '') + problem,
    given: premiseCount,
    lines: data.steps.map(s => s.quote),
    reasons: [...reasons[paper], '暂时无法判断'],
    comments,
  };
}
export async function buildComparison(output: string, trials: string, styles: string) {
  const all = new Map<Paper, Material>();
  const digests: string[] = [];
  for (const paper of [...tasks, 'E'] as const) {
    const report = await readProof(JSON.parse(fs.readFileSync(path.join(trials, paper + '.json'), 'utf8')));
    if (!report.model?.aligned) throw Error('Expected aligned review');
    all.set(paper, material(paper, report));
    digests.push(report.manuscriptSha256);
  }
  const digest = createHash('sha256').update(JSON.stringify([[...all.values()], codes.map(allocation)]));
  for (const filename of ['Compare.tsx', 'comparison.ts', 'ReviewTimer.tsx', '../review-cost/records.ts'])
    digest.update(fs.readFileSync(path.join(import.meta.dir, filename)));
  const version = 'compare-v1-' + digest.digest('hex').slice(0, 16);
  const build = await Bun.build({
    entrypoints: [path.join(import.meta.dir, 'Compare.tsx')],
    target: 'browser',
    format: 'iife',
    minify: true,
  });
  if (!build.success) throw new AggregateError(build.logs);
  const js = await build.outputs[0]!.text();
  const policy =
    "default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  for (const code of ['demo', ...codes]) {
    const materials = allocation(code).map(({ paper, assisted }) => {
      const { comments, ...draft } = all.get(paper)!;
      return assisted ? { ...draft, comments } : draft;
    });
    const packet: Packet = { version, code, materials };
    const embedded = JSON.stringify(packet).replaceAll('<', '\\u003c');
    const html =
      '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="' +
      policy +
      '"><title>短稿核对 · TheoremOS</title><style>' +
      styles +
      '</style><main></main><script type="application/json" id="materials">' +
      embedded +
      '</script><script>' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script></html>';
    const name = code === 'demo' ? 'Compare.html' : 'Compare-' + code + '.html';
    fs.writeFileSync(path.join(output, name), html);
  }
  console.log('Offline comparison', version, codes.length);
  return { version, digests };
}

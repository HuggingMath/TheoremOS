import { useEffect, useState } from 'preact/hooks';
import { checkAllWeights, checkPacking, type WeightCheck } from './clutterPacking';
import { Rich } from './richText';

const examples = {
  triangle: { edges: '1 2\n2 3\n1 3', weights: '1 1 1' },
  cone: { edges: '1 2 4\n2 3 4\n1 3 4', weights: '1 1 1 1' },
  path: { edges: '1 2\n2 3', weights: '2 2 0' },
};

const vertexSet = (labels: number[]) => (labels.length ? `{${labels.join(', ')}}` : '∅');
const edgeList = (edges: number[][]) => edges.map(vertexSet).join(' · ');

function separatingMonomial(weights: number[], order: number) {
  const product = weights
    .map((weight, index) => {
      if (!weight) return '';
      return `x_{${index + 1}}${weight > 1 ? `^{${weight}}` : ''}`;
    })
    .join('');
  return `$${product}\\in I^{(${order})}\\setminus I^{${order}}$`;
}

function AllWeights({ language, graph }: { language: 'zh' | 'en'; graph: { masks: number[]; size: number } }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<WeightCheck | null>(null);
  useEffect(() => {
    if (!running) return;
    const search = checkAllWeights(graph);
    let timer: number;
    function advance() {
      const deadline = performance.now() + 12;
      do {
        const step = search.next();
        if (step.done) break;
        if (step.value.complete || performance.now() >= deadline) {
          setReport(step.value);
          if (step.value.complete) setRunning(false);
          else timer = window.setTimeout(advance, 0);
          return;
        }
      } while (true);
    }
    timer = window.setTimeout(advance, 0);
    return () => window.clearTimeout(timer);
  }, [running, graph]);

  return (
    <div class="packing-all">
      <h4>{tx('全部非负整数权重', 'All nonnegative integer weights')}</h4>
      {!report?.complete && (
        <button
          type="button"
          onClick={() => {
            setReport(null);
            setRunning(!running);
          }}
        >
          {running ? tx('停止核验', 'Stop verification') : tx('核验全部权重', 'Verify all weights')}
        </button>
      )}
      {report && (
        <>
          <p>
            {tx(
              `最小覆盖权上界 ${report.limit} · 各层已核验的极小权重数`,
              `Cover weight bound ${report.limit} · Minimal vectors checked per level`,
            )}
          </p>
          <ol>
            {report.counts.map((count, index) => (
              <li key={index}>
                k = {index + 1}: {count}
              </li>
            ))}
          </ol>
          {report.complete &&
            (report.gap ? (
              <>
                <p>
                  {tx('发现候选差距，请独立复核权重', 'Candidate gap, independently verify weights')}:{' '}
                  <code>{report.gap.join(' ')}</code>
                </p>
                <Rich text={separatingMonomial(report.gap, report.counts.length)} />
              </>
            ) : (
              <p>
                {tx(
                  '核验通过。依据定理 1，这个超图对所有非负整数权重均有 ν = τ。结论仅适用于当前超图。',
                  'Verified. By Theorem 1, ν = τ for every nonnegative integer weight vector on this clutter. This conclusion is specific to the current clutter.',
                )}
              </p>
            ))}
        </>
      )}
      <details>
        <summary>{tx('有限检验的依据', 'Why a finite test suffices')}</summary>
        <p>
          <a href="https://arxiv.org/abs/2606.16543" target="_blank" rel="noopener noreferrer">
            {tx('Abdi–Schwarcz，定理 1', 'Abdi–Schwarcz, Theorem 1')}
          </a>
        </p>
        <Rich
          text={tx(
            '对 $n$ 个顶点，只需检验覆盖权 $k$ 不超过 $\\max(\\lceil n/2\\rceil,\\lfloor n+1-\\sqrt{4n+1}\\rfloor)$ 且每个顶点都在某个最小权覆盖中的权重。',
            'For $n$ vertices test cover weights $k$ up to $\\max(\\lceil n/2\\rceil,\\lfloor n+1-\\sqrt{4n+1}\\rfloor)$ where every vertex lies in some minimum-weight cover.',
          )}
        />
        <p>
          {tx(
            '逐层列出使所有覆盖权至少为 k 的逐坐标极小向量。每个正权顶点都在某个权重恰为 k 的覆盖中，零权顶点可以免费加入。每个向量只需找到一条可选边，使扣除它后所有覆盖权至少为 k−1；由前一层的结论可再选 k−1 条边。',
            'At each level enumerate coordinatewise minimal vectors giving every cover weight at least k. Each positive coordinate lies in a tight cover, and zero-weight vertices can be added for free. Subtract one feasible edge leaving every cover weight at least k−1. The preceding level then supplies k−1 more edges.',
          )}
        </p>
      </details>
    </div>
  );
}

export function ClutterPackingCheck({ language }: { language: 'zh' | 'en' }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [edges, setEdges] = useState(examples.triangle.edges);
  const [weights, setWeights] = useState(examples.triangle.weights);
  const [result, setResult] = useState<ReturnType<typeof checkPacking> | null>(() => checkPacking(edges, weights));
  function loadExample(next: { edges: string; weights: string }) {
    setEdges(next.edges);
    setWeights(next.weights);
    setResult(checkPacking(next.edges, next.weights));
  }
  const witness = result && typeof result !== 'string' ? result.minors.witness : null;
  const messages = {
    weights: tx(
      '请输入 1 至 12 个非负整数权重，总和不超过 18。',
      'Enter 1–12 nonnegative integer weights totaling at most 18.',
    ),
    edges: tx(
      '请输入 1 至 30 条非空边。顶点从 1 编到权重个数，每条边内不能重复。',
      'Enter 1–30 nonempty edges. Number vertices from 1 through the number of weights, without repeats within an edge.',
    ),
    clutter: tx('边不能重复，也不能有一条边包含另一条边。', 'Edges must be distinct and no edge may contain another.'),
  };
  return (
    <section class="packing-check">
      <h3>{tx('核验单项式与复制猜想的前提', 'Check a monomial and the replication hypothesis')}</h3>
      <p>
        {tx(
          '每行一条边，顶点编号从 1 开始，用空格分隔。权重依次给出各变量的指数。最多 12 个顶点、30 条边，指数和不超过 18（由子式生成的权重除外）。',
          'Enter one edge per line using space-separated vertex numbers starting at 1. Weights are the variable exponents in order. Up to 12 vertices and 30 edges. The total degree limit of 18 does not apply to weights derived from the minor.',
        )}
      </p>
      <div class="packing-examples">
        {tx('载入示例', 'Load example')}
        <button type="button" onClick={() => loadExample(examples.triangle)}>
          {tx('三角形', 'Triangle')}
        </button>
        <button type="button" onClick={() => loadExample(examples.cone)}>
          {tx('三角锥超图', 'Cone over a triangle')}
        </button>
        <button type="button" onClick={() => loadExample(examples.path)}>
          {tx('加权路径', 'Weighted path')}
        </button>
      </div>
      <form
        onSubmit={event => {
          event.preventDefault();
          setResult(checkPacking(edges, weights));
        }}
      >
        <label>
          {tx('边列表', 'Edges')}
          <textarea
            rows={3}
            maxLength={1024}
            value={edges}
            onInput={event => {
              setEdges(event.currentTarget.value);
              setResult(null);
            }}
          />
        </label>
        <label>
          {tx('顶点权重', 'Vertex weights')}
          <input
            maxLength={80}
            value={weights}
            onInput={event => {
              setWeights(event.currentTarget.value);
              setResult(null);
            }}
          />
        </label>
        <button type="submit">{tx('计算打包与覆盖', 'Compute packing and cover')}</button>
      </form>
      <div role="status" aria-live="polite">
        {typeof result === 'string'
          ? messages[result]
          : result && (
              <>
                <h4>{tx('当前权重', 'Current weights')}</h4>
                <p>
                  <strong>ν = {result.packing.length}</strong> ·{' '}
                  {tx('选取的边（行号）', 'Selected edges (line numbers)')}: {result.packing.join(', ') || '∅'}
                </p>
                <p>
                  <strong>τ = {result.cost}</strong> · {tx('最小权覆盖（顶点）', 'Minimum-weight cover (vertices)')}:{' '}
                  {result.cover.join(', ')}
                </p>
                <Rich
                  text={
                    result.cost === result.packing.length
                      ? tx(
                          '对当前 $x^w$，两种幂在所有正整数阶上的归属相同。',
                          'For this $x^w$, membership agrees at every positive exponent.',
                        )
                      : tx(
                          `当 $${result.packing.length}<k\\le ${result.cost}$ 时，$x^w\\in I^{(k)}\\setminus I^k$。`,
                          `For $${result.packing.length}<k\\le ${result.cost}$, $x^w\\in I^{(k)}\\setminus I^k$.`,
                        )
                  }
                />
                <div class="packing-minors">
                  <h4>
                    {witness
                      ? tx('不满足打包性质', 'Packing property fails')
                      : tx('满足打包性质', 'Packing property holds')}
                  </h4>
                  <p>
                    {tx('原超图（无权）', 'Original clutter (unweighted)')} · ν = {result.minors.originalMatching} · τ ={' '}
                    {result.minors.originalCover}
                  </p>
                  <p>
                    {tx(
                      `已检查 ${result.minors.checked} 组删缩操作（含原图），跳过 ${result.minors.skipped} 组产生空边的操作。`,
                      `Checked ${result.minors.checked} deletion–contraction pairs including the original clutter. Skipped ${result.minors.skipped} pairs producing an empty edge.`,
                    )}
                  </p>
                  {witness ? (
                    <>
                      <p>{tx('极小非打包子式（沿用原编号）', 'Minimally non-packing minor (original labels)')}</p>
                      <p>
                        {tx('删除', 'Delete')} {vertexSet(witness.deleted)} · {tx('收缩', 'Contract')}{' '}
                        {vertexSet(witness.contracted)}
                      </p>
                      <p>
                        {tx('保留的边', 'Remaining edges')}: {edgeList(witness.edges)}
                      </p>
                      <p>
                        {tx('最大不交边集', 'Maximum matching')} (ν = {witness.packing.length}):{' '}
                        {edgeList(witness.packing)}
                      </p>
                      <p>
                        {tx('最小覆盖', 'Minimum cover')} (τ = {witness.cover.length}): {vertexSet(witness.cover)}
                      </p>
                      <p>
                        {tx(
                          '这个子式的打包数小于覆盖数，原超图不满足复制猜想的前提。',
                          'This minor has a matching gap, so the original clutter does not meet the replication hypothesis.',
                        )}
                      </p>
                      <div class="packing-lift">
                        <h4>{tx('原超图上的单项式', 'Monomial on the original clutter')}</h4>
                        <p>
                          {tx('还原权重', 'Lifted weights')} · <code>{witness.weights.join(' ')}</code>
                        </p>
                        <Rich text={separatingMonomial(witness.weights, witness.cover.length)} />
                        <details>
                          <summary>{tx('为什么打包数和覆盖权保持不变？', 'Why are both optima preserved?')}</summary>
                          <p>
                            {tx(
                              `删除点赋权 0，保留点赋权 1，收缩点赋权 ${witness.cover.length}（子式的最小覆盖数）。原图打包不能使用经过删除点的边。投影后，每条选中的边都包含一条子式边，且这些子式边两两不交。反过来，子式的最大匹配可以逐边还原，收缩点的容量足够。`,
                              `Give deleted vertices weight 0, retained vertices 1 and contracted vertices ${witness.cover.length}, the minor’s cover number. A packing avoids deleted vertices. Each projected edge contains a minor edge, and these minor edges are disjoint. Conversely, a maximum matching lifts edge by edge because contracted vertices have enough capacity.`,
                            )}
                          </p>
                          <p>
                            {tx(
                              '把全部删除点加到子式的最小覆盖中，就得到同权的原图覆盖。任何更便宜的覆盖都不能选收缩点，因此保留点必须覆盖整个子式，这与最小性矛盾。',
                              'Add all deleted vertices to a minimum minor cover to cover the original clutter at the same cost. A cheaper cover would avoid all contracted vertices, so its retained vertices would give a cheaper minor cover.',
                            )}
                          </p>
                        </details>
                        {result.matchesLift ? (
                          <p>
                            {result.packing.length === witness.packing.length && result.cost === witness.cover.length
                              ? tx(
                                  `原图复算一致：ν = ${result.packing.length}，τ = ${result.cost}。`,
                                  `Verified on the original clutter: ν = ${result.packing.length}, τ = ${result.cost}.`,
                                )
                              : tx(
                                  '原图复算与子式不一致，请检查输入。',
                                  'The original optima differ from the minor. Check the input.',
                                )}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => loadExample({ edges, weights: witness.weights.join(' ') })}
                          >
                            {tx('填入权重并复算原图', 'Apply weights and recheck')}
                          </button>
                        )}
                      </div>
                    </>
                  ) : result.packing.length === result.cost ? (
                    <AllWeights key={`${edges}:${weights}`} language={language} graph={result} />
                  ) : (
                    <p>
                      {tx(
                        '当前权重出现差距，构成候选反例。请独立复核删缩结果与最优值。',
                        'The current weights give a candidate counterexample. Independently verify the minors and optima.',
                      )}
                    </p>
                  )}
                </div>
              </>
            )}
      </div>
    </section>
  );
}

import { useState } from 'preact/hooks';
import { locale } from '../i18nLocale';

const tr = (zh: string, english: string) => (locale === 'en' ? english : zh);

function saveFile(name: string, blob: Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export function NoteDownload() {
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  async function download() {
    setState('loading');
    try {
      const name = 'P057-v1-' + locale;
      const response = await fetch(name + '.txt', { credentials: 'omit', signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error('Note unavailable');
      const data = atob(await response.text());
      if (!data.startsWith('%PDF-') || !data.trimEnd().endsWith('%%EOF')) throw new Error('Incomplete PDF');
      const bytes = Uint8Array.from(data, char => char.charCodeAt(0));
      saveFile(name + '.pdf', new Blob([bytes], { type: 'application/pdf' }));
      setState('idle');
    } catch {
      setState('error');
    }
  }
  return (
    <button type="button" disabled={state === 'loading'} onClick={download} aria-live="polite">
      {state === 'loading'
        ? tr('正在下载 PDF…', 'Downloading PDF…')
        : state === 'error'
          ? tr('下载失败，重试 PDF', 'Retry PDF download')
          : tr('下载两页笔记 PDF ↓', 'Download two-page PDF ↓')}
    </button>
  );
}

// Vertex ids are the indices of the coordinates, shared with the two PDF editions.
const vertices: [number, number][] = [
  [0, 0],
  [0.0, -87.0],
  [75.34, -43.5],
  [75.34, 43.5],
  [0.0, 87.0],
  [-75.34, 43.5],
  [-75.34, -43.5],
  [32.02, -55.46],
  [43.32, -75.04],
  [75.34, -14.5],
  [75.34, 14.5],
  [32.02, 55.46],
  [43.32, 75.04],
  [-25.11, 72.5],
  [-50.23, 58.0],
  [-64.04, -0.0],
  [-86.65, -0.0],
  [-50.23, -58.0],
  [-25.11, -72.5],
  [0.0, -21.75],
  [0.0, -43.5],
  [0.0, -65.25],
  [18.84, -10.88],
  [37.67, -21.75],
  [56.51, -32.62],
  [18.84, 10.88],
  [37.67, 21.75],
  [56.51, 32.62],
  [0.0, 21.75],
  [0.0, 43.5],
  [0.0, 65.25],
  [-18.84, 10.88],
  [-37.67, 21.75],
  [-56.51, 32.62],
  [-18.84, -10.88],
  [-37.67, -21.75],
  [-56.51, -32.62],
  [103, -14.5],
];
const edges: [number, number][] = [
  [1, 7],
  [7, 2],
  [1, 8],
  [8, 2],
  [2, 9],
  [9, 10],
  [10, 3],
  [3, 11],
  [11, 4],
  [3, 12],
  [12, 4],
  [4, 13],
  [13, 14],
  [14, 5],
  [5, 15],
  [15, 6],
  [5, 16],
  [16, 6],
  [6, 17],
  [17, 18],
  [18, 1],
  [0, 19],
  [19, 20],
  [20, 21],
  [21, 1],
  [0, 22],
  [22, 23],
  [23, 24],
  [24, 2],
  [0, 25],
  [25, 26],
  [26, 27],
  [27, 3],
  [0, 28],
  [28, 29],
  [29, 30],
  [30, 4],
  [0, 31],
  [31, 32],
  [32, 33],
  [33, 5],
  [0, 34],
  [34, 35],
  [35, 36],
  [36, 6],
  [9, 37],
  [9, 37],
];
const chips = new Map([
  [0, 2],
  [5, 1],
  [6, 1],
  [9, 2],
]);

const references = `@misc{LiuP057v1,
  author = {Liu, Zhenhao},
  title = {{Baker}'s gonality conjecture for finite graphs: {LPBench P057}},
  year = {2026},
  howpublished = {HuggingMath},
  note = {Open research note, version 1. Shared by Zhenhao Liu.},
  url = {https://app.huggingmath.com/theorems.html?lang=en&id=theorem-0743ae0151f2c44dcbe178b03a8b08ff&view=read&version=version-1b88836530f42ea0c330d1ac451dc9c9}
}

@article{Baker2008,
  author = {Baker, Matthew},
  title = {Specialization of linear systems from curves to graphs},
  journal = {Algebra and Number Theory},
  year = {2008},
  volume = {2},
  doi = {10.2140/ant.2008.2.613},
  note = {Conjecture 3.10}
}

@misc{LPBenchP057,
  author = {Bajpai, V. and others},
  title = {{LPBench}},
  year = {2026},
  doi = {10.5281/zenodo.24195212},
  note = {P057, Divisorial Gonality of Finite Graphs}
}
`;

export function BibTeXDownload() {
  return (
    <button
      type="button"
      onClick={() => saveFile('references.bib', new Blob([references], { type: 'application/x-bibtex;charset=utf-8' }))}
    >
      {tr('下载 BibTeX ↓', 'Download BibTeX ↓')}
    </button>
  );
}

function downloadCSV(name: string, header: string, rows: number[][]) {
  const csv = [header, ...rows.map(row => row.join(',')), ''].join('\r\n');
  saveFile(name, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
}

type Plan = 'initial' | 'nine' | 'others';

function neighborsOf(vertex: number) {
  return edges.flatMap(([a, b]) => (a === vertex ? [b] : b === vertex ? [a] : []));
}

// Sum transfers edge by edge. In particular, the two edges from 9 to 37 both count.
export function balances(firings: number[]) {
  const counts = vertices.map((_, id) => chips.get(id) ?? 0);
  for (const [a, b] of edges) {
    const transfer = firings[a]! - firings[b]!;
    counts[a] = counts[a]! - transfer;
    counts[b] = counts[b]! + transfer;
  }
  return counts;
}

function planFirings(plan: Plan) {
  return vertices.map((_, id) => Number((plan === 'nine' && id === 9) || (plan === 'others' && id !== 37)));
}

const emptyCounts = () => vertices.map(() => '0');

function trialSummary(vertex: number, firings: number[], counts: number[]) {
  const moves = firings.flatMap((count, id) => (count ? ['f(' + id + ') = ' + count] : []));
  const plan = moves.length
    ? moves.join(tr('，', ', ')) + tr('，其余点发放 0 次。', '. All other firing counts are zero.')
    : tr('所有点发放 0 次。', 'No vertex fires.');
  const debts = counts.flatMap((count, id) => (count < 0 ? ['E(' + id + ') = ' + count] : []));
  const check = debts.length
    ? tr('仍有欠款，', 'Negative balances at ') + debts.join(tr('，', ', ')) + tr('。', '.')
    : tr('全图余额都非负。', 'All balances are nonnegative.');
  return (
    tr('目标点 ', 'Target ') +
    vertex +
    tr('。从初始摆法出发，', '. Starting from D. ') +
    plan +
    '\nE(' +
    vertex +
    ') = ' +
    counts[vertex] +
    tr('。', '. ') +
    check
  );
}

export function VertexStart({ vertex, discuss }: { vertex: number; discuss: (text: string) => void }) {
  const [inputs, setInputs] = useState(emptyCounts);
  const neighbors = neighborsOf(vertex);
  const local = [...new Set([...neighbors, vertex])];
  const rest = vertices.map((_, id) => id).filter(id => !local.includes(id));
  const initial = chips.get(vertex) ?? 0;
  const incoming = neighbors.map(v => 'f(' + v + ')').join(' + ');
  const firings = inputs.map(Number);
  // Bound intermediate sums by the largest degree, even if every neighbor fires.
  const valid = (id: number) => /^\d+$/u.test(inputs[id]!) && Number.isSafeInteger(6 * firings[id]! + 2);
  const invalid = inputs.findIndex((_, id) => !valid(id));
  const counts = invalid < 0 ? balances(firings) : undefined;
  const debts = counts?.flatMap((n, id) => (n < 0 ? [id] : [])) ?? [];
  const active = rest.filter(id => !valid(id) || firings[id] !== 0);
  const first = neighbors[0]!;
  const firstDebt = debts[0];
  const received = (id: number) => neighborsOf(id).reduce((sum, n) => sum + firings[n]!, 0);
  function input(id: number) {
    return (
      <label key={id}>
        f({id})
        <input
          type="text"
          inputMode="numeric"
          value={inputs[id]}
          aria-invalid={!valid(id)}
          onFocus={event => event.currentTarget.select()}
          onInput={event => {
            const next = inputs.slice();
            next[id] = event.currentTarget.value;
            setInputs(next);
          }}
        />
      </label>
    );
  }
  return (
    <>
      <div class="vertex-start">
        <strong>
          {tr('试算 ', 'Try vertex ')}
          {vertex}
          {tr(' 号点', '')}
        </strong>
        <p>
          {tr(
            '每发放一次，就沿每条边各送出一枚。f(v) 是 v 的发放次数，E(v) 是它最后的余额。',
            'Each firing sends one chip along every incident edge. Write f(v) for the number of firings at v and E(v) for its final balance.',
          )}
        </p>
        <p class="chip-formula">
          E({vertex}) = {initial} + {incoming} − {neighbors.length} × f({vertex})
        </p>
        <div class="firing-fields">{local.map(input)}</div>
        <details>
          <summary>
            {active.length
              ? tr('其他点中调整了 ', 'Other vertices edited: ') + active.join(', ')
              : tr('其余点都发放 0 次，展开调整', 'All other counts are zero. Edit other vertices')}
          </summary>
          <div class="firing-fields">{rest.map(input)}</div>
        </details>
        <div class="firing-actions">
          <button
            type="button"
            onClick={() => {
              const next = emptyCounts();
              next[first] = '1';
              setInputs(next);
            }}
          >
            {tr('只让 ', 'Fire only ')}
            {first}
            {tr(' 号发放一次', ' once')}
          </button>
          <button type="button" onClick={() => setInputs(emptyCounts())}>
            {tr('全部归零', 'Reset all')}
          </button>
        </div>
        {counts ? (
          <>
            <div class="firing-check" role="status" aria-atomic="true">
              <strong>
                E({vertex}) = {initial} + {received(vertex)} − {neighbors.length * firings[vertex]!} = {counts[vertex]}{' '}
                ·{' '}
                {counts[vertex]! >= 1
                  ? tr('目标点已有筹码', 'Target has chips')
                  : tr('目标还差 ', 'Target needs ') + (1 - counts[vertex]!) + tr(' 枚', ' more')}
              </strong>
              {firstDebt !== undefined ? (
                <>
                  <p>
                    {tr('这组次数还不满足全图条件。', 'Negative balances remain. ')}
                    {debts.map(id => 'E(' + id + ') = ' + counts[id]).join(tr('，', ', '))}
                  </p>
                  <p>
                    {tr('看 ', 'Vertex ')}
                    {firstDebt}
                    {tr(' 号点，开局有 ', ' starts with ')}
                    {chips.get(firstDebt) ?? 0}
                    {tr(' 枚，收到 ', ', receives ')}
                    {received(firstDebt)}
                    {tr(' 枚，送出 ', ' and sends ')}
                    {neighborsOf(firstDebt).length * firings[firstDebt]!}
                    {tr(' 枚。可以试着调整邻点 ', '. Try adjusting neighbors ')}
                    {[...new Set(neighborsOf(firstDebt))].join(tr('、', ', '))}
                    {tr(' 的发放次数。', '.')}
                  </p>
                </>
              ) : (
                <p>
                  {counts[vertex]! >= 1
                    ? tr(
                        '38 个点都没有欠款。这组次数满足这个目标点的要求。',
                        'All 38 balances are nonnegative. This plan works for this target.',
                      )
                    : tr(
                        '全图没有欠款。试着让邻点发放，再检查谁的余额变成了负数。',
                        'All balances are nonnegative. Fire a neighbor and check whose balance goes negative.',
                      )}
                </p>
              )}
            </div>
            <button type="button" class="discuss-step" onClick={() => discuss(trialSummary(vertex, firings, counts))}>
              {tr('把试算写入留言', 'Add calculation to comment')} ↓
            </button>
          </>
        ) : (
          <p role="alert">
            {tr('请把 ', 'Enter a nonnegative whole number for ')}f({invalid})
            {tr(' 填成可精确计算的非负整数。', ' within the exact calculation range.')}
          </p>
        )}
      </div>
      {counts && <ExampleGraph selected={vertex} trial={counts} />}
    </>
  );
}

export function ExampleGraph({
  selected,
  walkthrough = false,
  trial,
}: {
  selected?: number;
  walkthrough?: boolean;
  trial?: number[];
}) {
  const [plan, setPlan] = useState<Plan>('initial');
  const counts = trial ?? balances(planFirings(plan));
  const label = tr(
    '实心点有筹码，虚线圈表示欠款。点选顶点可从初始摆法重新试算。',
    'Filled vertices have chips. Dashed circles mark debt. Select a vertex to start a new trial from D.',
  );
  const choices: [Plan, string][] = [
    ['initial', tr('初始摆法', 'Initial placement')],
    ['nine', tr('只让 9 号发放', 'Fire 9 alone')],
    ['others', tr('除 37 号外各发放一次', 'Fire all except 37')],
  ];
  return (
    <figure class="reader-graph">
      {walkthrough && (
        <div class="graph-trial">
          <div role="group" class="chip-controls" aria-label={tr('比较走法', 'Compare plans')}>
            {choices.map(([id, title]) => (
              <button key={id} type="button" aria-pressed={plan === id} onClick={() => setPlan(id)}>
                {title}
              </button>
            ))}
          </div>
          <div role="status" aria-atomic="true">
            <strong>
              {tr('9 号余额', 'Balance at 9')} {counts[9]}　{tr('37 号余额', 'Balance at 37')} {counts[37]}
            </strong>
            <p>
              {plan === 'initial'
                ? tr(
                    '目标 37 号还差一枚。9 号有两枚，却连着四条边。',
                    'The target needs one chip. Vertex 9 has two chips and four incident edges.',
                  )
                : plan === 'nine'
                  ? tr(
                      '37 号收到了两枚，2 号和 10 号各收到一枚。9 号送出四枚，欠了两枚。再试试让邻点把筹码送回来。',
                      'Vertex 37 receives two chips, and 2 and 10 each receive one. Sending out four leaves 9 two chips in debt. Try having its neighbors send chips back.',
                    )
                  : tr(
                      '两端都发放的边上，送出和收到的筹码正好抵消。只有通往 37 号的两条边各净送出一枚。9 号剩零枚，37 号有两枚，其余 36 个点的余额和开局一样。',
                      'On each edge whose ends both fire, the transfers cancel. Only the two edges to 37 transfer one chip each. Vertex 9 ends at zero, 37 has two, and the other 36 balances equal their starting values.',
                    )}
            </p>
          </div>
        </div>
      )}
      <svg viewBox="-96 -97 209 194" role="group" aria-label={label}>
        <g fill="none" stroke="currentColor" stroke-width="0.8">
          {edges.map(([a, b], i) => {
            const [x1, y1] = vertices[a]!;
            const [x2, y2] = vertices[b]!;
            if (b === 37) {
              const bend = i % 2 ? -10 : 10;
              return <path key={i} d={'M' + x1 + ' ' + y1 + ' q14 ' + bend + ' ' + (x2 - x1) + ' 0'} />;
            }
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
          })}
        </g>
        {vertices.map(([x, y], id) => (
          <g key={id} transform={'translate(' + x + ' ' + y + ')'}>
            <a
              href={'#work-q' + id}
              aria-label={tr('复核顶点 ', 'Check vertex ') + id + tr('，余额 ', ', balance ') + counts[id]}
              aria-current={selected === id ? 'true' : undefined}
              class={counts[id]! > 0 ? 'has-chips' : counts[id]! < 0 ? 'chip-debt' : undefined}
            >
              <circle r={counts[id] ? 6.5 : 5.9} />
              <text text-anchor="middle" y="2.2">
                {id}
              </text>
            </a>
          </g>
        ))}
      </svg>
      <figcaption>
        <strong>
          {!trial && plan === 'initial' ? 'D' : 'E'} ={' '}
          {counts
            .flatMap((count, id) => (count ? [(count === 1 ? '' : count) + '[' + id + ']'] : []))
            .join(' + ')
            .replaceAll(' + -', ' − ')}
        </strong>
        <p>{label}</p>
        <div class="reader-links">
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                'edges.csv',
                'edge,a,b',
                edges.map(([a, b], i) => [i + 1, a, b]),
              )
            }
          >
            {tr('边表 CSV ↓', 'Edges CSV ↓')}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                'chips.csv',
                'vertex,chips',
                vertices.map((_, id) => [id, chips.get(id) ?? 0]),
              )
            }
          >
            {tr('初始筹码 CSV ↓', 'Initial chips CSV ↓')}
          </button>
        </div>
      </figcaption>
    </figure>
  );
}

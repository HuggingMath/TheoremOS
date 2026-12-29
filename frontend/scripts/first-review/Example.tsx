import { useState, useMemo, useEffect, useRef } from 'preact/hooks';
import {
  compareDiagonals,
  enumerate,
  expansionData,
  makeStrip,
  maxTurns,
  maxCount,
  readPolygon,
  reverseView,
  type Polygon,
} from './polygon';
import { save, showPage, type Translate } from './frame';

declare const REVIEW_SOURCE: string;
const original = '2, 3, 3, 1, 3, 0';
const label = (p: Polygon) => '(' + p.digits.join(', ') + ')';
const fmt = (n: bigint | number) => n.toLocaleString('en-US');
const paper = 'https://arxiv.org/html/2602.21902v1';

function Strip({ p, t }: { p: Polygon; t: Translate }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!;
    const { triangles, end, stationary } = makeStrip(p.digits);
    const points = new Map<number, [number, number]>([
      [0, [24, 96]],
      [end, [646, 96]],
    ]);
    for (const i of [0, 1]) {
      const side = [...new Set(triangles.slice(1).map(row => row[i]!))];
      side.forEach((v, k) => {
        const x = side.length === 1 ? 335 : 86 + (498 * k) / (side.length - 1);
        const y = 16 * Math.sin(((x - 86) / 498) * Math.PI);
        points.set(v, [x, i ? 53 - y : 139 + y]);
      });
    }
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 670, 192);
    for (const [a, b, c] of triangles) {
      ctx.beginPath();
      ctx.moveTo(...points.get(a)!);
      ctx.lineTo(...points.get(b)!);
      ctx.lineTo(...points.get(c)!);
      ctx.closePath();
      ctx.strokeStyle = '#548979';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.setLineDash([5, 5]);
    ctx.moveTo(24, 96);
    ctx.lineTo(646, 96);
    ctx.strokeStyle = '#b15020';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '16px Geist, sans-serif';
    ctx.textAlign = 'center';
    for (const [v, [x, y]] of points) {
      const marked = v === 0 || v === end || v === stationary;
      ctx.fillStyle = marked ? '#a34422' : '#164439';
      ctx.beginPath();
      ctx.arc(x, y, marked ? 5 : 3.5, 0, 2 * Math.PI);
      ctx.fill();
      if (marked || p.size < 19)
        ctx.fillText(v === 0 ? 'A' : v === end ? 'B' : v === stationary ? 'V' : String(v), x, y + (y > 96 ? 23 : -13));
    }
  }, [p]);
  return (
    <figure>
      <canvas
        ref={ref}
        width="1340"
        height="384"
        role="img"
        aria-label={t(
          '沿 AB 的三角剖分，V 为最后保留的端点',
          'Triangulation along AB. V denotes the retained endpoint.',
        )}
      />
      <figcaption>
        {t(
          '虚线 AB 穿过 ' + p.size + ' 条内边。数字按顶点进入剖分的次序排列。',
          'AB crosses ' + p.size + ' internal edges. Vertices are numbered in entry order.',
        )}
      </figcaption>
    </figure>
  );
}
function Relabel({ p, opposite, t }: { p: Polygon; opposite: Polygon; t: Translate }) {
  const [status, setStatus] = useState<
    'ready' | 'working' | 'failed' | 'mismatch' | NonNullable<ReturnType<typeof compareDiagonals>>
  >('ready');
  useEffect(() => {
    if (status !== 'working') return;
    const timer = setTimeout(() => {
      try {
        setStatus(compareDiagonals(p, opposite) ?? 'mismatch');
      } catch {
        setStatus('failed');
      }
    }, 20);
    return () => clearTimeout(timer);
  }, [status, p, opposite]);
  if (p.size > maxTurns || p.value > BigInt(maxCount)) return null;
  return (
    <div class="relabel" aria-live="polite">
      {typeof status === 'string' ? (
        <>
          <button onClick={() => setStatus('working')} disabled={status === 'working'}>
            {status === 'working'
              ? t('正在重标并逐项比较…', 'Comparing coefficients…')
              : t('重标顶点，核对三个对角坐标', 'Compare diagonals after relabeling')}
          </button>
          {status === 'mismatch' && (
            <p role="alert">
              {t(
                '重标后未能匹配全部三角形和对角项，请核对参数。',
                'The relabeled triangles or diagonal coefficients disagree. Check the parameters.',
              )}
            </p>
          )}
          {status === 'failed' && (
            <p role="alert">{t('本次计算中断，请重新尝试。', 'The calculation stopped. Try again.')}</p>
          )}
        </>
      ) : (
        <>
          <strong>
            {t('原序列与从 B 端读取的三个对角坐标共 ', 'Original vs. From B · ')}
            {fmt(status.terms)}
            {t(' 项逐项吻合。', ' terms match across the three diagonal coordinates.')}
          </strong>
          <p>
            {t(
              '对照 D ↔ D，并交换 E(B,A) 和 E(A,B)。内点 I 随所选末端三角形变化。',
              'Compare D with D and swap E(B,A) with E(A,B). I depends on the chosen terminal triangle.',
            )}
          </p>
          <details>
            <summary>{t('检查顶点对应', 'Inspect vertex mapping')}</summary>
            <p>
              {t('从 B 端依次编号 0 至 ', 'Numbering vertices from B, entries 0 through ')}
              {status.labels.length - 1}
              {t('，对应原编号依次为', ' correspond to the following original labels.')}
            </p>
            <pre>{status.labels.join(', ')}</pre>
            <button onClick={() => save('Relabeling.json', JSON.stringify(status, null, 2) + '\n')}>
              {t('下载对应关系', 'Download vertex mapping')}
            </button>
          </details>
        </>
      )}
    </div>
  );
}

function Audit({ p, t }: { p: Polygon; t: Translate }) {
  const { literal, opposite } = useMemo(() => reverseView(p), [p]);
  const [focus, select] = useState(0);
  const [downloadError, failed] = useState(false);
  const options = [t('原序列', 'Original'), t('直接倒序', 'Literal reversal'), t('从 B 端读取', 'From B')];
  const variants = [p, 'error' in literal ? undefined : literal, opposite];
  const current = variants[focus]!;
  const expanded = useMemo(() => enumerate(current), [current]);
  const isExample = p.digits.join(',') === '2,3,3,1,3';
  const differs = !('error' in literal) && literal.value !== p.value;
  const second = current.value ** 2n;
  function download() {
    if (!expanded) return;
    try {
      save('Expansion.json', JSON.stringify(expansionData(current, expanded)) + String.fromCharCode(10));
      failed(false);
    } catch {
      failed(true);
    }
  }
  return (
    <>
      <div class="spread detail">
        <section class="sheet">
          <h2>{t('三种读法的项数', 'Term counts for three readings')}</h2>
          <div class="scroll">
            <table>
              <thead>
                <tr>
                  <th>{t('读法', 'Reading')}</th>
                  <th>{t('计数参数', 'Digits')}</th>
                  <th>K</th>
                  <th>K²</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v, i) => (
                  <tr key={i} class={i === focus ? 'selected' : i === 1 && differs ? 'attention' : ''}>
                    <td>{options[i]}</td>
                    <td>{v ? label(v) : '—'}</td>
                    <td>{v ? fmt(v.value) : '—'}</td>
                    <td>{v ? fmt(v.value ** 2n) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {differs && (
            <div class="notice">
              <strong>
                {t('直接倒序后，每个对角坐标相差 ', 'Terms per diagonal coordinate differ by ')}
                {fmt(secondDifference(p.value, literal.value))}
                {t(' 项。', '.')}
              </strong>
              <p>
                {t(
                  '仅重命名变量会保留按重数计的总项数。请确认反射时的端点编号。',
                  'Renaming variables preserves the term count with multiplicity. Check the endpoint convention for the reflection.',
                )}
              </p>
            </div>
          )}
          {'error' in literal && (
            <p>
              {t(
                '倒序后末项是 1，超出本页采用的标准参数约定。',
                'The reversed list ends in 1, outside the input convention used here.',
              )}
            </p>
          )}
          {!('error' in literal) && !differs && (
            <p>
              {t(
                '两种读法的项数一致。仍需逐项核对变量对应。',
                'The counts agree. The variable correspondence still needs a term-by-term check.',
              )}
            </p>
          )}
          <p>
            {t(
              '先将末项减 1，得到沿两侧轮流添加顶点的连续次数。倒转这串次数，再将新末项加 1，得到从 B 端读取的候选参数。',
              'Subtract one from the last digit to get the run lengths. Reverse those runs, then add one to the new last digit to read from B.',
            )}
          </p>
          {p.padded && (
            <p>
              {t(
                '末尾 0 是配对记号，按 §4.3 省略。若送入递推，分子会回到 ',
                'The paired notation ends in a padding zero. Section 4.3 omits it. Including it would reset the numerator to ',
              )}
              {fmt(p.previous)}
              {t('。', '.')}
            </p>
          )}
          <Relabel p={p} opposite={opposite} t={t} />
          {isExample && (
            <div class="guide">
              <strong>{t('给作者的问题', 'Question for the author')}</strong>
              <p>
                {t(
                  '例 4.20 中的 (3,1,3,3,2) 是否已采用额外的端点约定？若只把同一条三角带从另一端读起，我得到 (2,1,3,3,3)。',
                  'Does (3,1,3,3,2) in Example 4.20 use an additional endpoint convention? Traversing the same strip from the other end gives (2,1,3,3,3) here.',
                )}
              </p>
            </div>
          )}
        </section>
        <section class="sheet" aria-live="polite">
          <h2>{t('逐项展开', 'Laurent expansion')}</h2>
          <div class="tabs">
            {options.map((option, i) => (
              <button
                key={i}
                disabled={!variants[i]}
                aria-pressed={focus === i}
                onClick={() => {
                  select(i);
                  failed(false);
                }}
              >
                {option}
              </button>
            ))}
          </div>
          <Strip p={current} t={t} />
          {expanded ? (
            <>
              <div class="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{t('坐标', 'Coordinate')}</th>
                      <th>{t('含重数', 'With mult.')}</th>
                      <th>{t('不同单项式', 'Distinct')}</th>
                      <th>{t('最大系数', 'Max coeff.')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expanded.results.map((r, i) => (
                      <tr key={r.label}>
                        <td>{['n=1 · D', 'n=2 · E(B,A)', 'n=2 · E(A,B)', 'n=2 · I'][i]}</td>
                        <td>{fmt(r.total)}</td>
                        <td>{fmt(r.distinct)}</td>
                        <td>{r.max}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                {expanded.results.every(r => r.agrees)
                  ? t(
                      '展开计数与递推一致。E 的首个字母表示权重 2 的端点。I 随所选末端三角形变化。',
                      'Expansion totals agree with the recurrence. The first argument of E carries weight 2. I depends on the selected terminal triangle.',
                    )
                  : t('展开与递推有差异，请核对参数。', 'Expansion and recurrence disagree. Check the parameters.')}
              </p>
              <button onClick={download}>{t('下载完整指数向量', 'Download all exponent vectors')}</button>
              {downloadError && (
                <p role="alert">{t('文件生成失败，请缩短序列。', 'Export failed. Try a smaller input.')}</p>
              )}
            </>
          ) : (
            <div class="notice">
              {t(
                '本次只计算递推。逐项展开支持参数之和 ≤ ' + maxTurns + ' 且 K ≤ ' + maxCount + '。',
                'Recurrence only. Expansion requires digit sum ≤ ' + maxTurns + ' and K ≤ ' + maxCount + '.',
              )}
            </div>
          )}
          <details>
            <summary>{t('查看连分数递推', 'Inspect the continued fraction')}</summary>
            <p>
              {t(
                '初值为 1/0 与 1/1。分子、分母各自采用递推式 uₖ = pₖuₖ₋₁ + uₖ₋₂。',
                'Start with 1/0 and 1/1. For numerators and denominators separately, multiply the previous entry by p and add the entry before it.',
              )}
            </p>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th>p</th>
                    <th>{t('分子', 'Numerator')}</th>
                    <th>{t('分母', 'Denominator')}</th>
                  </tr>
                </thead>
                <tbody>
                  {current.rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.digit}</td>
                      <td>{fmt(r.value)}</td>
                      <td>{fmt(r.denominator)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              K² = {fmt(second)}　·　I = {fmt(current.value)} × {fmt(current.previous)} ={' '}
              {fmt(current.value * current.previous)}
            </p>
          </details>
        </section>
      </div>
      <details class="sheet sources">
        <summary>{t('核验范围、Lean 源码与原文', 'Scope, Lean source and paper')}</summary>
        <p>
          {t(
            '本页对 n = 1、2 计算具体展开。Lean 核验了连分数的互素性、端点变换的分子恒等式、局部翻转代数和例 4.20 的算术。三角剖分的解释与展开代码需要另行审查。此处只核对所选参数的系数，猜想 4.22 的一般情形另议。',
            'This page expands concrete n = 1 and 2 instances. Lean checks coprimality, the numerator identity, local flip algebra and the arithmetic of Example 4.20. Geometric conventions and expansion software require separate review. General multiplicity freeness is beyond this computation.',
          )}
        </p>
        <p>
          {t(
            'JSON 的每行是一个系数，随后是按 variables 顺序排列的指数。S 表示 n = 1 的边，E 是有向边，T 是三角形。',
            'Each JSON entry starts with its coefficient followed by exponents in variables order. S denotes a rank-one edge, E a directed edge, and T a triangle.',
          )}
        </p>
        <p class="links">
          <a href={paper + '#S4.ThmThm11'} target="_blank" rel="noreferrer">
            Def. 4.11
          </a>
          <a href={paper + '#S4.ThmThm18'} target="_blank" rel="noreferrer">
            Cor. 4.18
          </a>
          <a href={paper + '#S4.ThmThm20'} target="_blank" rel="noreferrer">
            Ex. 4.20
          </a>
        </p>
        <button onClick={() => save('Review.lean', REVIEW_SOURCE)}>
          {t('下载例 4.20 的 Lean 源码', 'Download Lean for Example 4.20')}
        </button>
      </details>
    </>
  );
}
function secondDifference(a: bigint, b: bigint) {
  return a >= b ? a * a - b * b : b * b - a * a;
}
function Page({ t }: { t: Translate }) {
  const [input, edit] = useState(original);
  const [submitted, submit] = useState(original);
  const parsed = useMemo(() => readPolygon(submitted), [submitted]);
  const messages = {
    format: t('请输入用逗号分隔的非负整数。', 'Enter nonnegative integers separated by commas.'),
    padding: t(
      '末尾 0 只可补在奇数个正参数之后，组成完整配对。',
      'A padding zero must complete an odd-length list of positive digits.',
    ),
    positive: t('首项和中间各项须为正。', 'The first and all interior digits must be positive.'),
    last: t(
      '按 §4.3 的约定，多个参数时末项至少为 2。',
      'Under §4.3, a list of several positive digits must end at 2 or higher.',
    ),
    size: t('本页支持参数总和至多 64。', 'Use a digit sum of at most 64.'),
  };
  return (
    <>
      <div class="intro">
        <h1>{t('反向读取后，项数相同吗？', 'Does reversing the strip preserve the count?')}</h1>
        <p>
          {t(
            'Dinh 与 Ip · 例 4.20　对照连分数分子 K 和逐项展开，核对反射时的端点约定。',
            'Dinh & Ip · Example 4.20　Check the endpoint convention using the numerator K and the Laurent expansion.',
          )}
        </p>
      </div>
      <form
        class="inputbar"
        onSubmit={e => {
          e.preventDefault();
          submit(input);
        }}
      >
        <label>
          {t('多边形参数 P', 'Polygon P')}
          <input value={input} onInput={e => edit(e.currentTarget.value)} spellcheck={false} />
        </label>
        <button type="submit" class="primary">
          {t('复算', 'Recompute')}
        </button>
        <button
          type="button"
          class="plain"
          onClick={() => {
            edit(original);
            submit(original);
          }}
        >
          {t('恢复例 4.20', 'Reset example')}
        </button>
      </form>
      {input !== submitted ? (
        <p class="notice">{t('参数已更改，请复算。', 'Inputs changed. Recompute to see the new result.')}</p>
      ) : 'error' in parsed ? (
        <p class="notice" role="alert">
          {messages[parsed.error!]}
        </p>
      ) : (
        <Audit key={submitted} p={parsed} t={t} />
      )}
    </>
  );
}
showPage(t => <Page t={t} />);

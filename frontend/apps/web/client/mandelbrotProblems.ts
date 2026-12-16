import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const renormalization: Milestone = {
  arxiv: 'math/9508212',
  posted: '1995-08',
  authors: 'Y. Jiang',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: 'Jiang 构造了一个在边界上稠密的无穷可重整化参数集合，并在其中每一点建立连通邻域基。稠密性并不保证其余边界点也有这样的邻域基。',
    en: 'Jiang constructs a set of infinitely renormalizable parameters dense in the boundary and obtains a connected neighborhood basis at each of them. Density alone gives no such basis at the remaining points.',
  },
};

const fibers = {
  arxiv: 'math/9902155',
  posted: '1999-02',
  authors: 'D. Schleicher',
  status: 'archive',
} as const;

const rationalRays: Milestone = {
  arxiv: 'math/9711213',
  posted: '1997-11',
  authors: 'D. Schleicher',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: 'Schleicher 重新证明了所有有理外角的参数射线都着陆。这里的角度属于参数平面。即便有理角稠密，也不能据此把径向极限传给任意无理角。',
    en: 'Schleicher gives a new proof that parameter rays at all rational external angles land. These are angles in the parameter plane. Density of rational angles alone does not transfer radial limits to arbitrary irrational angles.',
  },
};

const fiberSource = {
  title: 'D. Schleicher · On Fibers and Local Connectivity of Mandelbrot and Multibrot Sets',
  url: paperLink(fibers),
};
const raySource = {
  title: 'D. Schleicher · Rational Parameter Rays of the Mandelbrot Set',
  url: paperLink(rationalRays),
};
const jiangSource = {
  title: 'Y. Jiang · Local connectivity of the Mandelbrot set at certain infinitely renormalizable points',
  url: paperLink(renormalization),
};

const exterior = {
  zh: '令 $M$ 为二次族 $z\\mapsto z^2+c$ 的 Mandelbrot 集，$\\Psi$ 为从单位圆外部到 $\\mathbb C\\setminus M$ 的共形同构，归一化为 $\\Psi(w)/w\\to 1$（$w\\to\\infty$）。',
  en: 'Let $M$ be the Mandelbrot set of the family $z\\mapsto z^2+c$. Let $\\Psi$ map the exterior of the unit disk conformally onto $\\mathbb C\\setminus M$, normalized by $\\Psi(w)/w\\to 1$ as $w\\to\\infty$. ',
};

export const mandelbrotProblems: OpenProblem[] = [
  {
    id: 'mandelbrot-mlc',
    field: 'dynamics',
    checked: '2026-12-15',
    title: { zh: 'Mandelbrot 集的局部连通性猜想（MLC）', en: 'Local connectivity of the Mandelbrot set (MLC)' },
    statement: {
      zh: '令 $f_c(z)=z^2+c$，定义\n$$M=\\{c\\in\\mathbb C:\\sup_{n\\ge0}|f_c^n(0)|<\\infty\\}.$$\n对每个 $c\\in M$ 和每个包含 $c$ 的相对开集 $U\\subseteq M$，是否存在连通的相对开集 $V$，使 $c\\in V\\subseteq U$？这里变化的是参数 $c$，不是固定参数下的初值。',
      en: 'For $f_c(z)=z^2+c$, define\n$$M=\\{c\\in\\mathbb C:\\sup_{n\\ge0}|f_c^n(0)|<\\infty\\}.$$\nFor every $c\\in M$ and every relatively open neighborhood $U$ of $c$ in $M$, is there a connected relatively open $V$ with $c\\in V\\subseteq U$? The variable is the parameter, not an initial point for a fixed map.',
    },
    known: {
      zh: '内点有圆盘邻域。边界上已知的情形包括临界点严格预周期的 Misiurewicz 参数，以及双曲分支边界上的所有参数。',
      en: 'Interior points have disk neighborhoods. Known boundary cases include Misiurewicz parameters, where the critical point is strictly preperiodic, and all points on boundaries of hyperbolic components.',
    },
    gap: {
      zh: '在无穷可重整化情形中，如何控制深层参数邻域的直径，尤其当各层几何形状退化时？',
      en: 'For infinitely renormalizable parameters, how can one control the diameters of deep parameter neighborhoods when their geometry degenerates?',
    },
    direction: {
      zh: '跟踪嵌套参数拼图之间的环域模数。若部分层的模数趋于零，考察能否合并若干层得到足以迫使直径收缩的累计下界。',
      en: 'Track annulus moduli between nested parapuzzle pieces. When individual moduli decay, try grouping levels to obtain enough cumulative modulus to force shrinking.',
    },
    source: fiberSource,
    references: [jiangSource, raySource],
    timeline: [
      renormalization,
      {
        ...fibers,
        kind: 'special',
        summary: {
          zh: 'Schleicher 用单点纤维证明 Misiurewicz 点及双曲分支边界上各点的局部连通性。这些结果没有覆盖所有边界参数。',
          en: 'Schleicher uses trivial fibers to prove local connectivity at Misiurewicz points and on the boundary of every hyperbolic component. This does not cover every boundary parameter.',
        },
      },
    ],
  },
  {
    id: 'mandelbrot-ray-landing',
    field: 'dynamics',
    checked: '2026-12-15',
    title: { zh: '每条外部参数射线都着陆', en: 'Every external parameter ray lands' },
    parent: {
      id: 'mandelbrot-mlc',
      kind: 'weaker',
      explanation: {
        zh: '若 $M$ 局部连通，Carathéodory 边界延拓定理给出外部参数化在单位圆上的连续延拓。固定角度沿半径趋向圆周，就得到唯一的着陆点。',
        en: 'Under MLC, the Carathéodory extension theorem gives a continuous extension of the exterior parametrization to the unit circle. Radial approach at any fixed angle then yields a unique landing point.',
      },
    },
    statement: {
      zh: `${exterior.zh}对每个 $\\theta\\in\\mathbb R/\\mathbb Z$，下列极限是否存在？\n$$\\lim_{r\\downarrow1}\\Psi(r e^{2\\pi i\\theta})$$\n此处只要求逐角度着陆，不要求极限随角度连续变化。`,
      en: `${exterior.en}For every $\\theta\\in\\mathbb R/\\mathbb Z$, does the following limit exist?\n$$\\lim_{r\\downarrow1}\\Psi(r e^{2\\pi i\\theta})$$\nThis asks for pointwise landing, without requiring continuity in the angle.`,
    },
    known: {
      zh: '有理角的参数射线都着陆。周期角落在抛物参数上，严格预周期角落在 Misiurewicz 参数上；周期性是针对角度倍增映射而言。',
      en: 'Rational parameter rays land. Periodic angles under doubling land at parabolic parameters, and strictly preperiodic angles land at Misiurewicz parameters.',
    },
    gap: {
      zh: '给定一个无理角，怎样排除同一条射线在趋近边界时有两个不同的聚点？',
      en: 'For a given irrational angle, how can one exclude two distinct accumulation points on the same ray as it approaches the boundary?',
    },
    direction: {
      zh: '用两侧有理射线围住给定角度，估计射线尾段在相应区域内的直径。角区间缩小本身不控制参数平面中的欧氏直径。',
      en: 'Bracket an angle by rational rays and estimate the diameter of the ray tail in the resulting regions. Shrinking angular intervals alone do not control Euclidean diameter in the parameter plane.',
    },
    source: raySource,
    references: [fiberSource],
    timeline: [rationalRays],
  },
  {
    id: 'mandelbrot-accessibility',
    field: 'dynamics',
    checked: '2026-12-15',
    title: { zh: '每个边界参数都是某条参数射线的着陆点', en: 'Every boundary parameter is the landing point of a ray' },
    parent: {
      id: 'mandelbrot-mlc',
      kind: 'weaker',
      explanation: {
        zh: '局部连通性给出外部参数化的连续延拓。用外部点列逼近任一边界点，取原像的收敛子列，极限必在单位圆上。该极限的角度给出所求射线。',
        en: 'MLC gives a continuous extension. Approach any boundary point from outside and take a convergent subsequence of its preimages. The limit lies on the unit circle and its angle supplies the ray.',
      },
    },
    statement: {
      zh: `${exterior.zh}对每个 $c\\in\\partial M$，是否至少存在一个角度 $\\theta\\in\\mathbb R/\\mathbb Z$，使\n$$\\lim_{r\\downarrow1}\\Psi(r e^{2\\pi i\\theta})=c\\,?$$\n允许多条射线在同一点着陆。`,
      en: `${exterior.en}For every $c\\in\\partial M$, does there exist at least one $\\theta\\in\\mathbb R/\\mathbb Z$ such that\n$$\\lim_{r\\downarrow1}\\Psi(r e^{2\\pi i\\theta})=c\\,?$$\nSeveral rays may land at the same point.`,
    },
    known: {
      zh: '抛物参数和 Misiurewicz 参数都有有理外角的射线着陆。一般边界点可由外部点逼近，但这些外部点的角度可以随点改变。',
      en: 'Parabolic and Misiurewicz parameters are reached by rational rays. Any boundary point is a limit of exterior points, but their angles may vary along the sequence.',
    },
    gap: {
      zh: '如何把趋向指定参数的一列外部点换成一条固定角度、整段尾部都趋向该参数的射线？',
      en: 'How can a sequence approaching a prescribed parameter be replaced by a single fixed-angle ray whose entire tail converges there?',
    },
    direction: {
      zh: '从指定参数所在的嵌套区域提取候选角度，再检验射线尾段是否留在每个足够小的邻域中。仅找到一个趋向该点的子列还不够。',
      en: 'Extract a candidate angle from nested regions containing the chosen parameter, then test whether the ray eventually stays in every neighborhood. A convergent subsequence is insufficient.',
    },
    source: raySource,
    references: [fiberSource],
  },
  {
    id: 'quadratic-hyperbolicity',
    field: 'dynamics',
    checked: '2026-12-15',
    title: { zh: '复二次多项式族的双曲参数稠密性', en: 'Density of hyperbolicity in the complex quadratic family' },
    parent: {
      id: 'mandelbrot-mlc',
      kind: 'weaker',
      explanation: {
        zh: 'Schleicher 给出从 Mandelbrot 集局部连通性推出二次族双曲性稠密的证明。这个推论依赖二次族的动力学结构，不能只从一般紧集的局部连通性得出。',
        en: 'Schleicher proves that MLC implies density of hyperbolicity in the quadratic family. The implication uses quadratic dynamics, not just the topology of a locally connected compact set.',
      },
    },
    statement: {
      zh: '在复参数族 $f_c(z)=z^2+c$ 中，若临界点 $0$ 的轨道趋于无穷远，或趋于某个有限吸引周期轨道，就称 $c$ 为双曲参数。对任意 $c\\in\\mathbb C$ 和 $\\varepsilon>0$，是否都有双曲参数 $c\u2032$ 满足 $|c\u2032-c|<\\varepsilon$？',
      en: 'For $f_c(z)=z^2+c$, call $c$ hyperbolic if the orbit of $0$ escapes to infinity or converges to a finite attracting cycle. For every $c\\in\\mathbb C$ and $\\varepsilon>0$, does a hyperbolic parameter $c\u2032$ exist with $|c\u2032-c|<\\varepsilon$?',
    },
    known: {
      zh: 'Mandelbrot 集外的临界轨道逃逸，因此边界点可由双曲参数逼近。真正需要处理的是集的内部。已有吸引周期轨道的参数在小扰动下仍有吸引周期轨道。',
      en: 'Outside the Mandelbrot set the critical orbit escapes, so every boundary point is approximated by hyperbolic parameters. The remaining issue is the interior. Attracting cycles persist under small perturbations.',
    },
    gap: {
      zh: '怎样排除一个完全位于 Mandelbrot 集内部、却不含任何吸引周期参数的开圆盘？',
      en: 'How can one exclude an open disk in the interior of the Mandelbrot set containing no parameter with an attracting cycle?',
    },
    direction: {
      zh: '假设存在这样的圆盘，考察周期点在圆盘内的全纯延拓及乘子变化，追踪哪些刚性结论需要额外的几何控制。',
      en: 'Assuming such a disk exists, study holomorphic continuation of periodic points and variation of their multipliers, tracking which rigidity arguments require further geometric control.',
    },
    source: fiberSource,
    references: [raySource],
    timeline: [
      {
        ...fibers,
        kind: 'conditional',
        summary: {
          zh: '在整个 Mandelbrot 集局部连通的假设下，Schleicher 推出复二次族的双曲参数稠密性。只在一组稠密参数上验证局部连通性，不能直接应用这一推论。',
          en: 'Assuming local connectivity of the entire Mandelbrot set, Schleicher deduces density of hyperbolicity in the complex quadratic family. Local connectivity merely at a dense set of parameters does not supply this hypothesis.',
        },
      },
    ],
  },
];

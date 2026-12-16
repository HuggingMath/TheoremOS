import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const quasi: Milestone = {
  arxiv: '0804.1213',
  posted: '2008-04',
  authors: 'M. Dumnicki',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: 'Dumnicki 处理准等重系统：除一个点外，其余点的共同重数为 $7,8,9,10$ 之一，例外点的重数任意。这不允许所有重数独立变化。',
    en: 'Dumnicki treats quasi-homogeneous systems with common multiplicity $7,8,9$ or $10$ and one arbitrary exceptional multiplicity. The multiplicities cannot all vary independently in this result.',
  },
};
const upperRange: Milestone = {
  arxiv: '0812.0032',
  posted: '2008-12',
  authors: 'C. Ciliberto & R. Miranda',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '十个一般点等重时，Ciliberto 与 Miranda 在 $d/m\\ge174/55$ 的整个范围证明实际维数等于预期维数，包括端点。',
    en: 'For ten general points of equal multiplicity, Ciliberto and Miranda prove the expected dimension throughout $d/m\\ge174/55$, including the endpoint.',
  },
};
const lowerRange: Milestone = {
  arxiv: '0910.1171',
  posted: '2009-10',
  authors: 'C. Ciliberto, O. Dumitrescu, R. Miranda & J. Roé',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '论文用平面退化给出 $d/m<117/37$ 时十点等重线性系为空的另一证明。这一历史界不包括等号。',
    en: 'A degeneration gives another proof of emptiness for ten equal multiplicities when $d/m<117/37$. This historical bound does not include equality.',
  },
};
const nagata: Milestone = {
  arxiv: '2610.41931',
  posted: '2026-10',
  authors: 'J. Bruce',
  status: 'preprint',
  kind: 'weaker',
  summary: {
    zh: 'Bruce 的预印本推论 C 在平面上给出 $r\\ge9$ 时的多点 Seshadri 常数 $1/\\sqrt r$。故等重时 $d<m\\sqrt r$ 不存在非零截面。这个斜率界本身不给出界以上的截面维数。',
    en: 'Corollary C of Bruce’s preprint gives the plane multipoint Seshadri constant $1/\\sqrt r$ for $r\\ge9$. Thus equal multiplicities admit no nonzero section for $d<m\\sqrt r$. The slope bound alone does not compute dimensions above it.',
  },
};

const plane = {
  title: 'Ciliberto & Miranda · Linear systems of plane curves with base points of equal multiplicity',
  url: 'https://arxiv.org/abs/math/9804018',
};
const blowups = {
  title:
    'Coskun & Huizenga · Interpolation and moduli spaces of vector bundles on very general blowups of the projective plane',
  url: 'https://arxiv.org/abs/2306.06175',
};
const ten = { title: 'Ciliberto & Miranda · Homogeneous interpolation on ten points', url: paperLink(upperRange) };
const unequal = {
  title: 'Dumnicki · Quasi-homogeneous linear systems on P² with base points of multiplicity 7, 8, 9, 10',
  url: paperLink(quasi),
};
export const nagataSource = {
  title: 'J. Bruce · A tropical viewpoint on the Nagata–Biran–Szemberg conjecture',
  url: paperLink(nagata),
};

const setup = {
  zh: '在 $\\mathbb P^2_{\\mathbb C}$ 取 $r$ 个非常一般点。记 $V$ 为在第 $i$ 点消失至少 $m_i$ 阶的 $d$ 次齐次多项式向量空间。重数为正整数，按 $m_1\\ge\\cdots\\ge m_r$ 排列。',
  en: 'At $r$ very general points of $\\mathbb P^2_{\\mathbb C}$, let $V$ be the vector space of degree-$d$ forms vanishing to order at least $m_i$ at point $i$. Order the positive multiplicities as $m_1\\ge\\cdots\\ge m_r$. ',
};
const dimension = '$$\\dim V=\\max\\left(0,\\binom{d+2}{2}-\\sum_{i=1}^r\\binom{m_i+1}{2}\\right)?$$';
const homogeneous = {
  zh: '在复射影平面取 $r$ 个非常一般点。设 $m\\ge1$、$d\\ge3m$ 为整数，将 $d$ 次齐次多项式限制到各点模极大理想 $m$ 次幂的局部环，得到喷射映射 $J$。',
  en: 'Take $r$ very general points in the complex projective plane and integers $m\\ge1$, $d\\ge3m$. Let $J$ evaluate degree-$d$ forms modulo the $m$th power of each local maximal ideal, using local trivializations. ',
};
const rank = '$$\\operatorname{rank}J=\\min\\left(\\binom{d+2}{2},r\\binom{m+1}{2}\\right)?$$';

export const interpolationProblems: OpenProblem[] = [
  {
    id: 'shgh',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: 'SHGH 猜想：标准形平面线性系的维数', en: 'SHGH: dimension of plane linear systems in standard form' },
    statement: {
      zh: setup.zh + '若 $r\\ge10$ 且 $d\\ge m_1+m_2+m_3$，是否恒有\n' + dimension,
      en: setup.en + 'For $r\\ge10$ and $d\\ge m_1+m_2+m_3$, do we always have\n' + dimension,
    },
    known: {
      zh: '一个 $m_i$ 重点要求局部展开中总次数小于 $m_i$ 的系数为零，共 $\\binom{m_i+1}{2}$ 个线性条件，因此右侧总是下界。',
      en: 'A point of multiplicity $m_i$ kills all local coefficients of total degree below $m_i$. These give $\\binom{m_i+1}{2}$ linear conditions, so the predicted dimension is always a lower bound.',
    },
    gap: {
      zh: '标准形条件限制最大的三个重数。要证明的是所有点的条件合在一起达到最大秩，包括条件数多于多项式系数的情形。',
      en: 'Standard form constrains the three largest multiplicities. The joint conditions must still be shown to have maximal rank, including when they outnumber the coefficients.',
    },
    direction: {
      zh: '将部分点专门化到一条直线，用限制与剩余线性系比较秩。跟踪剩余重数重新排序后能否继续满足标准形。',
      en: 'Specialize some points to a line and compare the restriction and residual systems. Track whether the reordered residual multiplicities stay in standard form.',
    },
    source: blowups,
    references: [plane, unequal],
    timeline: [quasi],
  },
  {
    id: 'shgh-uniform',
    field: 'algebraic',
    checked: '2026-12-15',
    title: {
      zh: '等重插值：任意点数的最大秩猜想',
      en: 'Maximal rank for equal multiplicities at any number of points',
    },
    statement: {
      zh: homogeneous.zh + '对所有 $r\\ge10$，是否都有\n' + rank,
      en: homogeneous.en + 'For all $r\\ge10$, is\n' + rank,
    },
    known: {
      zh: '核正是同时满足所有消失条件的多项式空间。固定 $r,m$ 后，单射性可向低次传递，满射性可向高次传递：乘一个在各点都不为零的线性式即可。',
      en: 'The kernel consists of forms satisfying every vanishing condition. At fixed $r,m$, injectivity propagates to lower degrees and surjectivity to higher ones by multiplication by a linear form nonzero at every point.',
    },
    gap: {
      zh: '源与目标维数交叉的次数取决于 $m(m+1)$，只知道斜率阈值 $\\sqrt r$ 无法判定交叉处两侧的秩。',
      en: 'The crossover of the two dimensions depends on $m(m+1)$. Knowing the threshold slope $\\sqrt r$ does not determine ranks on both sides of the crossover.',
    },
    direction: {
      zh: '令 $d_0$ 为源维数首次不小于目标维数的次数。分别研究 $d_0-1$ 的单射性和 $d_0$ 的满射性；若两维相等，只需检验一次。',
      en: 'Let $d_0$ be the first degree where the source is at least as large as the target. Study injectivity at $d_0-1$ and surjectivity at $d_0$. If the dimensions coincide, one test suffices.',
    },
    source: plane,
    references: [nagataSource, ten],
    timeline: [nagata],
    parent: {
      id: 'shgh',
      kind: 'special',
      explanation: {
        zh: '取所有 $m_i=m$，标准形变成 $d\\ge3m$。由 $V=\\ker J$ 和秩零化度公式得到最大秩。',
        en: 'Set all $m_i=m$, so standard form becomes $d\\ge3m$. Apply rank-nullity to $V=\\ker J$.',
      },
    },
  },
  {
    id: 'shgh-ten',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '十点标准形插值：允许重数不同', en: 'Standard form at ten points with arbitrary multiplicities' },
    statement: {
      zh: setup.zh + '固定 $r=10$，在 $d\\ge m_1+m_2+m_3$ 时是否都有\n' + dimension,
      en: setup.en + 'Fix $r=10$. Whenever $d\\ge m_1+m_2+m_3$, is\n' + dimension,
    },
    known: {
      zh: '在十点吹起上，记直线的拉回为 $H$、例外曲线为 $E_i$。除子 $D=dH-\\sum_i m_iE_i$ 满足 $D^2=d^2-\\sum_i m_i^2$。固定总重数时，等重使这一自交数最大。',
      en: 'On the blowup, let $H$ be the pullback of a line and $E_i$ the exceptional curves. The divisor $D=dH-\\sum_i m_iE_i$ has $D^2=d^2-\\sum_i m_i^2$. Equal multiplicities maximize this square at fixed total multiplicity.',
    },
    gap: {
      zh: '总重数相同的两组数据可以要求不同数量的线性条件。仅凭总重数的上界无法判断消失条件之间的依赖关系。',
      en: 'Two lists with the same sum can impose different numbers of conditions. A total multiplicity bound alone cannot detect dependencies among them.',
    },
    direction: {
      zh: '从重数向量 $(m+a,m,\\ldots,m,m-a)$ 开始，其中 $0<a<m$。总条件数比等重时多 $a^2$，可逐步比较改变两个点的喷射阶数对核的影响。',
      en: 'Start with $(m+a,m,\\ldots,m,m-a)$ for $0<a<m$. The condition count increases by $a^2$ over the equal case. Compare kernels as the two jet orders change one step at a time.',
    },
    source: blowups,
    references: [unequal, ten],
    parent: {
      id: 'shgh',
      kind: 'special',
      explanation: {
        zh: '固定 $r=10$，保留重数排序与标准形不等式。',
        en: 'Fix $r=10$ while retaining the ordering and the standard form inequality.',
      },
    },
  },
  {
    id: 'shgh-ten-uniform',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '十点等重插值：临界斜率附近的维数', en: 'Ten equal multiplicities near the critical slope' },
    statement: {
      zh: homogeneous.zh + '固定 $r=10$，是否恒有\n' + rank,
      en: homogeneous.en + 'For $r=10$, do we always have\n' + rank,
    },
    known: {
      zh: '由 Bruce 预印本的平面结论，$d/m<\\sqrt{10}$ 时核为零。Ciliberto 与 Miranda 的定理覆盖 $d/m\\ge174/55$。这两条结果将问题缩小到很窄的斜率区间。',
      en: 'The plane case in Bruce’s preprint gives zero kernel for $d/m<\\sqrt{10}$. Ciliberto and Miranda cover $d/m\\ge174/55$. Together these results reduce the problem to a narrow interval of slopes.',
    },
    gap: {
      zh: '在 $\\sqrt{10}<d/m<174/55$ 内，两项结果均不能单独判定所有整数对的秩。即使某个非零截面存在，也要计算整个核的维数。',
      en: 'Neither result settles all integer pairs with $\\sqrt{10}<d/m<174/55$. Even when a nonzero section exists, the dimension of the full kernel matters.',
    },
    direction: {
      zh: '按 $(d+1)(d+2)-10m(m+1)$ 的符号将临界数据分别归入单射、满射和方阵三类，优先寻找能在整族重数上保持秩的退化。',
      en: 'Use the sign of $(d+1)(d+2)-10m(m+1)$ to separate injective, surjective and square cases. Seek degenerations controlling ranks throughout a family of multiplicities.',
    },
    source: ten,
    references: [
      plane,
      {
        title:
          'Ciliberto, Dumitrescu, Miranda & Roé · Emptiness of homogeneous linear systems with ten general base points',
        url: paperLink(lowerRange),
      },
      nagataSource,
    ],
    timeline: [upperRange, lowerRange, nagata],
    parent: {
      id: 'shgh-uniform',
      kind: 'special',
      explanation: {
        zh: '在等重最大秩命题中取 $r=10$。',
        en: 'Take $r=10$ in the equal-multiplicity maximal rank statement.',
      },
    },
  },
  {
    id: 'shgh-ten-square',
    field: 'algebraic',
    checked: '2026-12-15',
    title: {
      zh: '十点等重方阵：Pell 方程与插值行列式',
      en: 'Square systems at ten points: a Pell equation and jet determinants',
    },
    statement: {
      zh:
        homogeneous.zh +
        '取 $r=10$，只考虑满足 $(d+1)(d+2)=10m(m+1)$ 的整数对。此时 $J$ 是方阵。它对每一对参数都可逆吗？',
      en:
        homogeneous.en +
        'Set $r=10$ and restrict to $(d+1)(d+2)=10m(m+1)$. The matrix of $J$ is square. Is it invertible for every such pair?',
    },
    known: {
      zh: '令 $x=2d+3$、$y=2m+1$，条件化为 $x^2-10y^2=-9$。例如 $(d,m)=(38,12)$，两边维数均为 $780$，且 $38/12>174/55$，已由已知定理覆盖。',
      en: 'Set $x=2d+3$ and $y=2m+1$. The condition becomes $x^2-10y^2=-9$. For example, $(d,m)=(38,12)$ gives dimension $780$ on both sides. Since $38/12>174/55$, the known theorem applies.',
    },
    gap: {
      zh: '数值相等只保证矩阵是方阵。还要证明行列式作为十点坐标的多项式不恒为零，而且须覆盖无穷多个次数。',
      en: 'Dimension counting only makes the matrix square. Its determinant must be nonzero as a polynomial in the point coordinates for infinitely many degrees, with no exceptions.',
    },
    direction: {
      zh: '用 $19+6\\sqrt{10}$ 乘 $x+y\\sqrt{10}$ 保持范数和奇偶性，从 $(38,12)$ 得到 $(1499,474)$。研究能否把这一步转化为保留行列式非零性的几何退化，并分别处理其他轨道。',
      en: 'Multiplication of $x+y\\sqrt{10}$ by $19+6\\sqrt{10}$ preserves norm and parity, taking $(38,12)$ to $(1499,474)$. Seek a geometric degeneration preserving nonvanishing under this step, treating the other orbits separately.',
    },
    source: ten,
    references: [plane, nagataSource],
    parent: {
      id: 'shgh-ten-uniform',
      kind: 'special',
      explanation: {
        zh: '限制到源与目标等维的参数。方阵达到最大秩等价于行列式非零。',
        en: 'Restrict to equal source and target dimensions. Maximal rank of a square matrix means its determinant is nonzero.',
      },
    },
  },
];

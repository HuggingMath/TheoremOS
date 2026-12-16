import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const brown: Milestone = {
  arxiv: '1412.6508',
  posted: '2014-12',
  authors: 'F. Brown',
  status: 'archive',
  kind: 'formulation',
  summary: {
    zh: '第 1.1 节陈述了包含 $\\pi$ 的代数独立性猜想。文中用零亏格带标记点曲线的模空间构造多重 ζ 值的线性形式，并未证明这些数值的代数独立性。',
    en: 'Section 1.1 states the algebraic independence conjecture including $\\pi$. The paper constructs linear forms in multiple zeta values using moduli spaces of marked genus-zero curves. It does not prove algebraic independence of the numerical values.',
  },
};

const dimension: Milestone = {
  arxiv: '1803.08905',
  posted: '2018-03',
  authors: 'S. Fischler, J. Sprang & W. Zudilin',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: '文中定理 1 回顾 Ball–Rivoal 定理：对任意 $0<\\varepsilon<1$ 和充分大的奇数 $s$，维数至少为 $(1-\\varepsilon)\\log s/(1+\\log 2)$。定理 2 提高的是无理值个数的下界，不是维数下界。',
    en: 'Theorem 1 recalls Ball–Rivoal: for each $0<\\varepsilon<1$ and sufficiently large odd $s$, the dimension is at least $(1-\\varepsilon)\\log s/(1+\\log 2)$. Theorem 2 improves the count of irrational values, not the dimension bound.',
  },
};

const count: Milestone = {
  arxiv: '2611.16156',
  posted: '2026-11',
  authors: 'S. Fischler, L. Lai, J. Sprang & W. Zudilin',
  status: 'preprint',
  kind: 'bound',
  summary: {
    zh: '定理 1.1 对充分大的奇数 $s$ 给出 $N_s\\ge 2.78\\sqrt{s\\log\\log s/\\log s}$。作者结合消元法、超几何构造与 Hankel 行列式。这个下界除以 $s$ 仍趋于零。',
    en: 'For sufficiently large odd $s$, Theorem 1.1 gives $N_s\\ge 2.78\\sqrt{s\\log\\log s/\\log s}$. The authors combine elimination, hypergeometric constructions and Hankel determinants. Dividing this lower bound by $s$ still gives a quantity tending to zero.',
  },
};

const fifth: Milestone = {
  arxiv: '2612.06858',
  posted: '2026-12',
  authors: 'M. Davidson',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: 'Davidson 的预印本给出 $\\zeta(5)$ 无理性的另一种证明，使用按阶乘归一化的多项式的正 Gram 行列式。单个指标的结果不提供对所有奇数指标都有效的估计。',
    en: 'Davidson’s preprint gives another proof of irrationality of $\\zeta(5)$ using positive Gram determinants of factorially normalized polynomials. A result at a single index does not give estimates valid for every odd index.',
  },
};

const brownSource = {
  title: 'F. Brown · Irrationality proofs for zeta values, moduli spaces and dinner parties',
  url: paperLink(brown),
};
const dimensionSource = {
  title: 'S. Fischler, J. Sprang & W. Zudilin · Many odd zeta values are irrational',
  url: paperLink(dimension),
};
const countSource = {
  title: 'S. Fischler, L. Lai, J. Sprang & W. Zudilin · Many more odd zeta values are irrational',
  url: paperLink(count),
};
const fifthSource = {
  title: 'M. Davidson · The irrationality of ζ(5) and finite windows of odd zeta values',
  url: paperLink(fifth),
};

export const oddZetaProblems: OpenProblem[] = [
  {
    id: 'odd-zeta-algebraic',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'π 与奇数点 ζ 值的代数独立性', en: 'Algebraic independence of π and odd zeta values' },
    statement: {
      zh: '令 $\\zeta(s)=\\sum_{n\\ge1}n^{-s}$（实数 $s>1$）。对每个整数 $m\\ge1$ 和每个非零多项式 $P\\in\\mathbb Q[X_0,\\ldots,X_m]$，是否都有\n$$P(\\pi,\\zeta(3),\\ldots,\\zeta(2m+1))\\ne0\\,?$$\n这里只取从 3 开始的奇数点。',
      en: 'Write $\\zeta(s)=\\sum_{n\\ge1}n^{-s}$ for real $s>1$. For every integer $m\\ge1$ and nonzero polynomial $P\\in\\mathbb Q[X_0,\\ldots,X_m]$, must we have\n$$P(\\pi,\\zeta(3),\\ldots,\\zeta(2m+1))\\ne0\\,?$$\nOnly odd arguments starting at 3 occur after $\\pi$.',
    },
    known: {
      zh: 'Euler 公式表明每个正偶数点的值 $\\zeta(2k)$ 都是 $\\pi^{2k}$ 的非零有理数倍，故不能把这些值加入猜想。奇数点的值在有理数域上张成无限维空间。',
      en: 'Euler’s formula makes each $\\zeta(2k)$ for $k\\ge1$ a nonzero rational multiple of $\\pi^{2k}$, excluding these values from the conjecture. The odd values span an infinite-dimensional rational vector space.',
    },
    gap: {
      zh: '无限维允许某个固定的有限子集满足线性关系。即使证明每个有限子集线性无关，也还需控制不同幂次与乘积之间的抵消。',
      en: 'Infinite dimension allows linear relations within a given finite subset. Even linear independence of every finite subset would leave cancellations between powers and products to control.',
    },
    direction: {
      zh: '先固定 $m=1$ 和总次数上界 $d$。把问题写为所有 $a+b\\le d$ 的单项式 $\\pi^a\\zeta(3)^b$ 的有理线性无关性，比较同权关系与混合权关系，其中权取 $a+3b$。',
      en: 'Fix $m=1$ and a total degree bound $d$. Seek rational linear independence of the monomials $\\pi^a\\zeta(3)^b$ for $a+b\\le d$, separating relations of a single weight $a+3b$ from those mixing weights.',
    },
    source: brownSource,
    references: [dimensionSource],
    timeline: [brown],
  },
  {
    id: 'apery-transcendence',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'Apéry 常数 ζ(3) 的超越性', en: 'Transcendence of Apéry’s constant ζ(3)' },
    parent: {
      id: 'odd-zeta-algebraic',
      kind: 'special',
      explanation: {
        zh: '取 $m=1$，只考虑不含 $X_0$ 的多项式。若 $\\zeta(3)$ 是代数数，它的最小多项式就给出被禁止的关系。',
        en: 'Take $m=1$ and polynomials independent of $X_0$. If $\\zeta(3)$ were algebraic, its minimal polynomial would give a forbidden relation.',
      },
    },
    statement: {
      zh: '数 $\\zeta(3)=\\sum_{n\\ge1}1/n^3$ 是否超越？等价地，对每个整数 $d\\ge1$，数 $1,\\zeta(3),\\ldots,\\zeta(3)^d$ 是否在 $\\mathbb Q$ 上线性无关？',
      en: 'Is $\\zeta(3)=\\sum_{n\\ge1}1/n^3$ transcendental? Equivalently, for every integer $d\\ge1$, are $1,\\zeta(3),\\ldots,\\zeta(3)^d$ linearly independent over $\\mathbb Q$?',
    },
    known: {
      zh: 'Apéry 证明了 $\\zeta(3)$ 无理，解决了 $d=1$。其有理逼近给出趋于零的非零整系数一次形式。',
      en: 'Apéry proved irrationality of $\\zeta(3)$, settling $d=1$. His rational approximations yield nonzero integral linear forms tending to zero.',
    },
    gap: {
      zh: '无理性仍允许次数大于一的代数数。对有理逼近误差的上界或下界，需要额外论证才能用于排除高次多项式关系。',
      en: 'Irrationality still permits algebraic numbers of degree greater than one. Bounds on errors of rational approximation need further arguments to exclude higher-degree relations.',
    },
    direction: {
      zh: '考察 $d=2$ 时的三项整系数线性形式。若从 Apéry 型逼近构造乘积，需同时估计系数高度、形式的衰减率和相邻系数向量的秩。',
      en: 'Study three-term integral linear forms for $d=2$. For products of Apéry-type approximants, track coefficient heights, decay of the forms and the rank of consecutive coefficient vectors together.',
    },
    source: brownSource,
    references: [dimensionSource],
  },
  {
    id: 'odd-zeta-linear',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '1 与奇数点 ζ 值的有理线性无关性', en: 'Rational linear independence of 1 and odd zeta values' },
    parent: {
      id: 'odd-zeta-algebraic',
      kind: 'weaker',
      explanation: {
        zh: '任意非平凡有理线性关系给出一个不含 $\\pi$ 的非零多项式，常数项就是 1 的系数。',
        en: 'A nontrivial rational linear relation yields a nonzero polynomial not involving $\\pi$, with the coefficient of 1 as its constant term.',
      },
    },
    statement: {
      zh: '对奇数 $s\\ge3$，令 $D_s$ 为 $1,\\zeta(3),\\zeta(5),\\ldots,\\zeta(s)$ 在 $\\mathbb Q$ 上张成的空间的维数。是否对每个这样的 $s$ 都有 $D_s=(s+1)/2$？',
      en: 'For odd $s\\ge3$, let $D_s$ be the dimension over $\\mathbb Q$ of the span of $1,\\zeta(3),\\zeta(5),\\ldots,\\zeta(s)$. Is $D_s=(s+1)/2$ for every such $s$?',
    },
    known: {
      zh: 'Ball–Rivoal 定理给出随 $s$ 至少按对数增长的维数下界。无理值的个数可以比维数大得多，例如同一无理数的不同正整数倍只张成一维空间。',
      en: 'The Ball–Rivoal theorem gives at least logarithmic growth of the dimension. The count of irrational values can far exceed the dimension: distinct positive integer multiples of one irrational number span just one dimension.',
    },
    gap: {
      zh: '满维要求每次把上限从 $s$ 增至 $s+2$ 都增加一维。仅有 $D_s$ 趋于无穷并不能排除某一步维数不变。',
      en: 'Full dimension requires a gain of one at every step from $s$ to $s+2$. Divergence of $D_s$ cannot rule out a step with no gain.',
    },
    direction: {
      zh: '对固定的奇数 $s$，研究同时逼近这些值的有理线性形式。消去部分坐标时，记录剩余系数矩阵的秩，避免把许多非零形式当作许多独立形式。',
      en: 'For fixed odd $s$, study simultaneous rational linear forms in these values. Track the rank of the remaining coefficient matrix during elimination: many nonzero forms need not be independent.',
    },
    source: dimensionSource,
    references: [countSource],
    timeline: [dimension],
  },
  {
    id: 'odd-zeta-irrational',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '每个大于 1 的正奇数点的 ζ 值都无理', en: 'Irrationality at every odd integer greater than one' },
    parent: {
      id: 'odd-zeta-linear',
      kind: 'weaker',
      explanation: {
        zh: '若 $\\zeta(s)=a/b$，其中 $a,b$ 是整数且 $b\\ne0$，则 $b\\zeta(s)-a=0$ 给出含 1 的非平凡线性关系。',
        en: 'If $\\zeta(s)=a/b$ for integers $a,b$ with $b\\ne0$, then $b\\zeta(s)-a=0$ is a nontrivial linear relation involving 1.',
      },
    },
    statement: {
      zh: '对每个整数 $k\\ge1$，是否都有 $\\zeta(2k+1)\\notin\\mathbb Q$？这里的指标须预先指定，不能由证明过程选取。',
      en: 'Is $\\zeta(2k+1)\\notin\\mathbb Q$ for every integer $k\\ge1$? The index must be fixed in advance, not selected by the proof.',
    },
    known: {
      zh: 'Apéry 证明了 $\\zeta(3)$ 无理。2026 年的文献报道了 $\\zeta(5)$ 的无理性证明。另有计数定理保证无穷多个奇数点的值无理。',
      en: 'Apéry proved that $\\zeta(3)$ is irrational. Papers in 2026 report proofs of irrationality for $\\zeta(5)$. Separate counting theorems give infinitely many irrational odd zeta values.',
    },
    gap: {
      zh: '即使无理值所占的比例趋于一，也允许遗漏预先指定的某个指标。逐项证明需要排除这种例外。',
      en: 'Even a proportion tending to one allows a particular prescribed index to be missed. A pointwise proof must rule out such exceptions.',
    },
    direction: {
      zh: '固定 $k$，研究如何在一族同时含多个奇数点值的线性形式中消去其余各项。清除分母后，目标是使剩下的整系数形式非零且趋于零。',
      en: 'Fix $k$ and seek to eliminate the other odd values from a family of linear forms. After clearing denominators the remaining integral forms must be nonzero and tend to zero.',
    },
    source: countSource,
    references: [fifthSource, dimensionSource],
    timeline: [fifth],
  },
  {
    id: 'odd-zeta-density',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '奇数点无理 ζ 值的正下密度', en: 'Positive lower density of irrational odd zeta values' },
    parent: {
      id: 'odd-zeta-irrational',
      kind: 'weaker',
      explanation: {
        zh: '若每个指标都给出无理数，则 $N_s=(s-1)/2$，所求比例恒等于一。',
        en: 'If every index gives an irrational value, then $N_s=(s-1)/2$ and the proportion is identically one.',
      },
    },
    statement: {
      zh: '对奇数 $s\\ge3$，令 $N_s$ 为 $3,5,\\ldots,s$ 中使 $\\zeta(j)$ 无理的指标 $j$ 的个数。是否存在与 $s$ 无关的常数 $c>0$，使每个充分大的奇数 $s$ 都满足\n$$N_s\\ge c\\,(s-1)/2\\,?$$',
      en: 'For odd $s\\ge3$, let $N_s$ count indices $j$ in $3,5,\\ldots,s$ with $\\zeta(j)$ irrational. Does a constant $c>0$ independent of $s$ exist such that every sufficiently large odd $s$ satisfies\n$$N_s\\ge c\\,(s-1)/2\\,?$$',
    },
    known: {
      zh: 'Fischler、Lai、Sprang 与 Zudilin 的预印本给出了量级为 $\\sqrt{s\\log\\log s/\\log s}$ 的下界。这是对无理值个数的估计，不是对它们张成空间的维数估计。',
      en: 'A preprint by Fischler, Lai, Sprang and Zudilin gives a lower bound of order $\\sqrt{s\\log\\log s/\\log s}$. It counts irrational values rather than estimating the dimension of their span.',
    },
    gap: {
      zh: '这个下界是次线性的。即使沿某个稀疏子列得到线性下界，也未必能控制所有充分大的奇数截点。',
      en: 'The bound is sublinear. Even a linear lower bound on a sparse subsequence need not control all sufficiently large odd cutoffs.',
    },
    direction: {
      zh: '尝试在每个区间 $[2^r,2^{r+1})$ 内证明无理值个数至少为 $c_0 2^r$，其中 $c_0>0$ 固定。任意充分大的截点都包含前一个完整区间，故这样的局部估计足够。',
      en: 'Seek at least $c_0 2^r$ irrational values on each interval $[2^r,2^{r+1})$ for all large $r$, with fixed $c_0>0$. Every sufficiently large cutoff includes the preceding complete interval, so such a local bound suffices.',
    },
    source: countSource,
    references: [dimensionSource],
    timeline: [
      {
        ...dimension,
        summary: {
          zh: '定理 2 用消元法给出 $N_s\\ge 2^{(1-\\varepsilon)\\log s/\\log\\log s}$，其中 $0<\\varepsilon<1$ 固定，奇数 $s$ 充分大。它不指定哪些指标给出无理值。',
          en: 'Theorem 2 uses elimination to give $N_s\\ge 2^{(1-\\varepsilon)\\log s/\\log\\log s}$ for fixed $0<\\varepsilon<1$ and sufficiently large odd $s$. It does not identify the irrational entries.',
        },
      },
      count,
    ],
  },
];

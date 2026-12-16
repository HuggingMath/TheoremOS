import { betaProblems } from './betaProblems';
import { bsdProblems, bsdSource, rankDensity } from './bsdProblems';
import { chowlaProblems } from './chowlaProblems';
import { clutterProblems } from './clutterProblems';
import { continuedFractionProblems } from './continuedFractionProblems';
import { cycleProblems } from './cycleProblems';
import { diophantineProblems } from './diophantineProblems';
import { firstPassageProblems } from './firstPassageProblems';
import { geometricGroupProblems } from './geometricGroupProblems';
import { goldbachBranches, type LiteratureBranch } from './goldbachSources';
import { hirzebruchProblems } from './hirzebruchProblems';
import { illuminationProblems } from './illuminationProblems';
import { interpolationProblems } from './interpolationProblems';
import { langlandsProblems } from './langlandsProblems';
import { leastPrimeProblems } from './leastPrimeProblems';
import { lehmerProblems } from './lehmerProblems';
import { literatureProblems } from './literatureProblems';
import { littlewoodProblems } from './littlewoodProblems';
import { mandelbrotProblems } from './mandelbrotProblems';
import { mmpProblems } from './mmpProblems';
import { modernProblems } from './modernProblems';
import { multipleZetaProblems } from './multipleZetaProblems';
import { negativityProblems } from './negativityProblems';
import { normalityProblems } from './normalityProblems';
import { oddZetaProblems } from './oddZetaProblems';
import { primeTupleProblems } from './primeTupleProblems';
import { rationalNegativityProblems } from './rationalNegativityProblems';
import { paperLink, type Milestone } from './researchTimeline';
import { selfAvoidingProblems } from './selfAvoidingProblems';
import { symbolicPowerProblems } from './symbolicPowerProblems';
import { topologyProblems } from './topologyProblems';
import { transcendenceProblems } from './transcendenceProblems';
import { weightedNegativityProblems } from './weightedNegativityProblems';
import { zetaProblems } from './zetaProblems';

type Translation = { zh: string; en: string };
type Source = { title: string; url: string };

export const fields = {
  harmonic: { zh: '调和分析', en: 'Harmonic analysis' },
  pde: { zh: '偏微分方程', en: 'Partial differential equations' },
  dynamics: { zh: '动力系统', en: 'Dynamical systems' },
  additive: { zh: '加性组合', en: 'Additive combinatorics' },
  graph: { zh: '极值图论', en: 'Extremal graph theory' },
  ramsey: { zh: 'Ramsey 理论', en: 'Ramsey theory' },
  infinite: { zh: '无限组合', en: 'Infinite combinatorics' },
  sets: { zh: '集合系统', en: 'Set systems' },
  primes: { zh: '素数分布', en: 'Distribution of primes' },
  approximation: { zh: '丢番图逼近', en: 'Diophantine approximation' },
  irrationality: { zh: '无理性与超越性', en: 'Irrationality and transcendence' },
  geometry: { zh: '离散几何', en: 'Discrete geometry' },
  convex: { zh: '凸几何', en: 'Convex geometry' },
  number: { zh: '数论', en: 'Number theory' },
  arithmetic: { zh: '算术几何', en: 'Arithmetic geometry' },
  algebraic: { zh: '代数几何', en: 'Algebraic geometry' },
  commutative: { zh: '交换代数', en: 'Commutative algebra' },
  representation: { zh: '表示论', en: 'Representation theory' },
  geometricAnalysis: { zh: '几何分析', en: 'Geometric analysis' },
  topology: { zh: '低维拓扑', en: 'Low-dimensional topology' },
  geometricGroup: { zh: '几何群论', en: 'Geometric group theory' },
  probability: { zh: '概率论', en: 'Probability theory' },
};

export const relationKinds = {
  special: { zh: '特例', en: 'Special case' },
  stronger: { zh: '加强版', en: 'Stronger statement' },
  weaker: { zh: '较弱目标', en: 'Weaker target' },
};

export type OpenProblem = {
  id: string;
  field: keyof typeof fields;
  checked: string;
  title: Translation;
  statement: Translation;
  mapGoal?: { formula: string; caption: Translation; branches: LiteratureBranch[] };
  known: Translation;
  gap: Translation;
  direction: Translation;
  startingPoints?: {
    title: Translation;
    question: Translation;
    focus?: { id: string; label: Translation; summary: Translation };
  }[];
  source: Source;
  references: Source[];
  timeline?: Milestone[];
  parent?: { id: string; kind: keyof typeof relationKinds; explanation: Translation };
};

function erdos(number: number) {
  return {
    id: `erdos-${number}`,
    source: { title: `Erdős Problems #${number}`, url: `https://www.erdosproblems.com/${number}` },
    references: [
      {
        title: `Formal Conjectures · erdos_${number} (Lean)`,
        url: `https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/${number}.lean`,
      },
    ],
  };
}

export const openProblems: OpenProblem[] = [
  {
    id: 'goldbach',
    field: 'primes',
    checked: '2026-12-15',
    title: { zh: '强哥德巴赫猜想', en: 'The strong Goldbach conjecture' },
    mapGoal: {
      branches: goldbachBranches,
      formula: '$p+q=N$',
      caption: { zh: '$p,q$ 为素数', en: '$p,q$ prime' },
    },
    statement: {
      zh: '每个偶数 $N\\ge 4$ 都能写成两个素数之和吗？两个素数可以相同。',
      en: 'Is every even integer $N\\ge 4$ a sum of two primes, possibly equal?',
    },
    known: {
      zh: '计算验证已覆盖到 $4\\times 10^{18}$。陈景润证明了每个充分大的偶数都可写成 $p+m$，其中 $p$ 是素数，$m$ 是素数或两个素数的乘积。',
      en: 'Computations verify the conjecture through $4\\times 10^{18}$. Chen proved that every sufficiently large even $N$ is $p+m$, where $p$ is prime and $m$ is prime or a product of two primes.',
    },
    gap: {
      zh: '记 $R(N)$ 为满足 $p+q=N$ 的有序素数对 $(p,q)$ 的个数。如何证明每个偶数 $N\\ge 4$ 都有 $R(N)>0$？例外集即使密度为零，也可能是无穷集。',
      en: 'Let $R(N)$ count ordered prime pairs with $p+q=N$. How can we prove $R(N)>0$ for every even $N\\ge 4$, ruling out even a density-zero exceptional set?',
    },
    direction: {
      zh: '设 $S_N(\\alpha)=\\sum_{p\\le N} e^{2\\pi i p\\alpha}$。由正交性，$R(N)$ 是 $S_N^2$ 的第 $N$ 个傅里叶系数。如何逐点控制次弧贡献，使其小于主弧给出的正主项？',
      en: 'Write $S_N(\\alpha)=\\sum_{p\\le N} e^{2\\pi i p\\alpha}$. By orthogonality, $R(N)$ is the $N$th Fourier coefficient of $S_N^2$. Can we bound the minor arcs pointwise below the positive major-arc main term?',
    },
    startingPoints: [
      {
        title: { zh: '圆法：从平均估计到逐点下界', en: 'Circle method: from averages to individual bounds' },
        focus: {
          id: 'L103',
          label: { zh: '加强目标', en: 'Stronger target' },
          summary: {
            zh: '对每个偶数 $N\\ge4096$，能否证明 $N\\le(\\lfloor\\log_2 N\\rfloor+1)^2 R(N)$？这要求控制表示数的大小，仅有正性还不够。',
            en: 'Can we prove $N\\le(\\lfloor\\log_2 N\\rfloor+1)^2 R(N)$ for each even $N\\ge4096$? This asks for a quantitative lower bound beyond positivity.',
          },
        },
        question: {
          zh: '令 $S_N(\\alpha)=\\sum_{p\\le N} e^{2\\pi i p\\alpha}$，则 $R(N)$ 是 $S_N^2$ 的第 $N$ 个傅里叶系数。固定偶数 $N$ 后，次弧积分有多大的相消？扣除这项误差后，主弧贡献还够给出所需的下界吗？',
          en: 'Let $S_N(\\alpha)=\\sum_{p\\le N} e^{2\\pi i p\\alpha}$. Its square has $N$th Fourier coefficient $R(N)$. For a fixed even $N$, how much cancellation can we prove on the minor arcs? Does the major-arc contribution still give the required lower bound after accounting for this error?',
        },
      },
      {
        title: { zh: '筛法：区分素数和两个素数的乘积', en: 'Sieve methods: primes versus semiprimes' },
        focus: {
          id: 'L106',
          label: { zh: '等价改写', en: 'Reformulation' },
          summary: {
            zh: '在 $N-p$ 中，素数与半素数的总数减去半素数的个数，恰好是 $R(N)$。对充分大的偶数，陈氏定理保证总数为正。差也为正吗？',
            en: 'Among values $N-p$, subtracting the semiprimes from the combined count leaves exactly $R(N)$. Chen gives a positive total for large even $N$. What forces a positive difference?',
          },
        },
        question: {
          zh: '令 $A(N)$ 计数使 $N-p$ 为素数或半素数的素数 $p\\le N$，$B(N)$ 只计其中的半素数情形。哪种额外信息能让 $B(N)$ 的上界严格小于 $A(N)$ 的下界？这些估计对哪些偶数同时成立？',
          en: 'Let $A(N)$ count primes $p\\le N$ for which $N-p$ is prime or semiprime, and let $B(N)$ count just the semiprime cases. What extra information could put an upper bound for $B(N)$ strictly below a lower bound for $A(N)$? For which even integers would both bounds hold?',
        },
      },
    ],
    source: {
      title: 'Wolfram MathWorld · Goldbach Conjecture',
      url: 'https://mathworld.wolfram.com/GoldbachConjecture.html',
    },
    references: goldbachBranches.flatMap(branch =>
      branch.papers.map(({ title, year, url }) => ({ title: `${title} (${year})`, url })),
    ),
  },
  ...literatureProblems,
  ...clutterProblems,
  ...symbolicPowerProblems,
  ...rationalNegativityProblems,
  ...weightedNegativityProblems,
  ...hirzebruchProblems,
  ...negativityProblems,
  ...interpolationProblems,
  ...lehmerProblems,
  ...illuminationProblems,
  ...chowlaProblems,
  ...normalityProblems,
  ...continuedFractionProblems,
  ...littlewoodProblems,
  ...multipleZetaProblems,
  ...betaProblems,
  ...oddZetaProblems,
  ...transcendenceProblems,
  ...mandelbrotProblems,
  ...firstPassageProblems,
  ...selfAvoidingProblems,
  ...leastPrimeProblems,
  ...geometricGroupProblems,
  ...topologyProblems,
  ...diophantineProblems,
  ...mmpProblems,
  ...cycleProblems,
  ...langlandsProblems,
  ...zetaProblems,
  ...modernProblems,
  ...primeTupleProblems,
  {
    ...erdos(20),
    field: 'sets',
    checked: '2026-12-14',
    title: { zh: 'Erdős–Rado 向日葵猜想', en: 'The Erdős–Rado sunflower conjecture' },
    statement: {
      zh: '固定整数 $k\\ge3$。是否存在仅依赖于 $k$ 的常数 $C_k$，使任意超过 $C_k^n$ 个不同的 $n$ 元集组成的族中，都能找到 $k$ 个集合，其两两交集是同一个集合？公共核心允许为空。',
      en: 'Fix $k\\ge3$. Does some constant $C_k$ guarantee that every family of more than $C_k^n$ distinct sets of size $n$ contains $k$ sets whose pairwise intersections are identical? The common core may be empty.',
    },
    known: {
      zh: 'Erdős 与 Rado 给出了 $(k-1)^n n!$ 量级的上界。Alweiss、Lovett、Wu 与 Zhang 的工作将阶乘损失降到了多对数因子的 $n$ 次幂。',
      en: 'Erdős and Rado obtained a bound of order $(k-1)^n n!$. Alweiss, Lovett, Wu and Zhang reduced the factorial loss to a polylogarithmic factor raised to the power $n$.',
    },
    gap: {
      zh: '即使只要求三瓣，能否使指数底数与集合大小 $n$ 无关？',
      en: 'Even for three petals, can the exponential base be independent of the set size?',
    },
    direction: {
      zh: '在限制小子集共度的族中，比较随机分色后每一色包含整条边的概率，定位需要对数损失的步骤。',
      en: 'For families with bounded small-set codegrees, track the probability that each random color class contains an edge and isolate the logarithmic loss.',
    },
  },
  {
    ...erdos(86),
    field: 'graph',
    checked: '2026-12-14',
    title: { zh: '超立方体中无四圈子图的极限密度', en: 'Square-free edge density in the hypercube' },
    statement: {
      zh: '在二元串空间 $\\{0,1\\}^n$ 上连接恰差一位的顶点，得到 $Q_n$。记无四圈子图的最大边数为 $e_n$。是否有 $e_n/(n2^{n-1})\\to1/2$？',
      en: 'Join binary strings in $\\{0,1\\}^n$ differing in one coordinate to form $Q_n$. If $e_n$ is the largest number of edges in a subgraph with no four-cycle, does $e_n/(n2^{n-1})\\to1/2$?',
    },
    known: {
      zh: '按汉明重量分层，仅保留从偶数层到上一层的边。每个二维面都缺边，且 $n\\ge2$ 时恰保留一半边。',
      en: 'Keep edges from each even Hamming weight to the next higher weight. Every two-face loses edges, and exactly half the edges remain for $n\\ge2$.',
    },
    gap: {
      zh: '密度只要比一半高出固定正量，是否必然出现完整的二维面？',
      en: 'Does any fixed excess over half the edges force a complete two-face in large dimension?',
    },
    direction: {
      zh: '统计三维子立方体中保留的边型，检查相邻子立方体在公共面上的相容性。',
      en: 'Classify retained edge patterns in three-cubes and impose compatibility on their shared faces.',
    },
  },
  {
    ...erdos(77),
    field: 'ramsey',
    checked: '2026-12-14',
    title: { zh: '对角 Ramsey 数的指数增长率', en: 'The exponential growth rate of diagonal Ramsey numbers' },
    statement: {
      zh: '令 $R(k)$ 为使完全图 $K_N$ 的任意红蓝边着色都出现单色 $K_k$ 的最小 $N$。极限 $\\lim_{k\\to\\infty}R(k)^{1/k}$ 是否存在？若存在，其值是多少？',
      en: 'Let $R(k)$ be the least $N$ for which every red-blue edge coloring of $K_N$ contains a monochromatic $K_k$. Does $\\lim_{k\\to\\infty}R(k)^{1/k}$ exist, and if so, what is its value?',
    },
    known: {
      zh: '随机着色与经典递推分别给出下极限至少为 $\\sqrt 2$ 和上极限至多为 $4$。这些是基准界，并非最新纪录。',
      en: 'Random coloring and the classical recursion give baseline bounds of $\\sqrt 2$ on the lower limit and $4$ on the upper limit, respectively.',
    },
    gap: {
      zh: '独立于常数的精确取值，先要判断上下极限是否一致。',
      en: 'Equality of the lower and upper limits is itself unresolved, independently of their precise values.',
    },
    direction: {
      zh: '研究不同尺度的避单色团着色能否组合，量化组合后两色最大团尺寸的损失。',
      en: 'Study how to compose colorings at different scales and quantify the resulting loss in clique size in each color.',
    },
  },
  {
    ...erdos(52),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: 'Erdős–Szemerédi 和积猜想', en: 'The Erdős–Szemerédi sum-product conjecture' },
    statement: {
      zh: '对任意 $\\varepsilon>0$，是否存在 $c_\\varepsilon>0$，使每个非空有限整数集 $A$ 都满足\n$$\\max(|A+A|,|AA|)\\ge c_\\varepsilon |A|^{2-\\varepsilon}\\,?$$\n这里对所有有序对分别取和集与积集，不计重数。',
      en: 'For each $\\varepsilon>0$, does some $c_\\varepsilon>0$ work for every nonempty finite set of integers $A$ in\n$$\\max(|A+A|,|AA|)\\ge c_\\varepsilon |A|^{2-\\varepsilon}\\,?$$\nBoth sets range over all pairs and ignore multiplicities.',
    },
    known: {
      zh: 'Erdős 与 Szemerédi 证明了某个绝对常数 $c>0$ 对应的 $|A|^{1+c}$ 量级下界。',
      en: 'Erdős and Szemerédi proved a lower bound of order $|A|^{1+c}$ for an absolute $c>0$.',
    },
    gap: {
      zh: '和集与积集是否至少有一个达到近二次规模？',
      en: 'Must either the sumset or the product set have nearly quadratic size?',
    },
    direction: {
      zh: '在乘法倍增较小的范围按素因子支撑分层，估计不同层之间的加法能量。',
      en: 'For sets with small multiplicative doubling, stratify by prime support and bound additive energy between strata.',
    },
  },
  {
    ...erdos(241),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '三重和互异集的渐近常数', en: 'The leading constant for B₃ sets' },
    statement: {
      zh: '设 $A\\subseteq\\{1,\\ldots,N\\}$。若 $a,b,c\\in A$ 且 $a\\le b\\le c$，要求所有这样的三元组给出互不相同的和 $a+b+c$，允许元素重复。记 $f_3(N)$ 为满足此条件的集合的最大基数。Bose 的问题是：是否有\n$$\\lim_{N\\to\\infty}\\frac{f_3(N)}{N^{1/3}}=1\\,?$$',
      en: 'Let $f_3(N)$ be the largest size of a set $A\\subseteq\\{1,\\ldots,N\\}$ for which all triples $a\\le b\\le c$ in $A$ give distinct sums $a+b+c$. Repetitions within a triple are allowed. Bose asked whether\n$$\\lim_{N\\to\\infty}\\frac{f_3(N)}{N^{1/3}}=1\\,.$$',
    },
    known: {
      zh: 'Bose 与 Chowla 的构造给出下极限至少为 $1$。Green 证明上极限至多为 $(7/2)^{1/3}\\approx1.5183$。',
      en: 'The Bose–Chowla construction gives a lower limit of at least $1$. Green bounded the upper limit by $(7/2)^{1/3}\\approx1.5183$.',
    },
    gap: {
      zh: '增长阶已确定。能否把上界的首项常数从 $(7/2)^{1/3}$ 降到 $1$？',
      en: 'The exponent is known. Can the upper bound constant drop from $(7/2)^{1/3}$ to $1$?',
    },
    direction: {
      zh: '按区间统计 $a+b-c$ 的表示数，区分 $c\\in\\{a,b\\}$ 与无消去的情形。近极值集能否同时在不同尺度上达到各区间容量上界？',
      en: 'Count representations of $a+b-c$ in intervals, separating cancellations where $c\\in\\{a,b\\}$. Can near-extremal sets saturate interval bounds at several scales simultaneously?',
    },
  },
  {
    ...erdos(89),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '平面不同距离问题的尖锐下界', en: 'A sharp bound for distinct distances in the plane' },
    statement: {
      zh: '对含 $n$ 个不同点的集合 $P\\subset\\mathbb R^2$，记 $D(P)$ 为不同正欧氏距离的个数，不计重数。是否存在绝对常数 $c>0$，使所有 $n\\ge2$ 及所有这样的 $P$ 均满足\n$$D(P)\\ge c\\,\\frac{n}{\\sqrt{\\log n}}\\,?$$',
      en: 'For a set $P\\subset\\mathbb R^2$ of $n$ distinct points, let $D(P)$ count distinct positive Euclidean distances, without multiplicities. Is there an absolute $c>0$ such that for all $n\\ge2$ and every such $P$,\n$$D(P)\\ge c\\,\\frac{n}{\\sqrt{\\log n}}\\,?$$',
    },
    known: {
      zh: 'Guth 与 Katz 证明 $D(P)\\gg n/\\log n$。正方形整数格点阵给出 $D(P)\\ll n/\\sqrt{\\log n}$ 的例子。',
      en: 'Guth and Katz proved $D(P)\\gg n/\\log n$. Square integer grids give examples with $D(P)\\ll n/\\sqrt{\\log n}$.',
    },
    gap: {
      zh: '一般下界与方格构造相差 $\\sqrt{\\log n}$ 倍。能否对任意点集消除这一差距？',
      en: 'A factor of $\\sqrt{\\log n}$ separates the general lower bound from the grid construction.',
    },
    direction: {
      zh: '按距离出现的重数分层，考察高重数层占据的点对比例。方格上少数高重数距离会怎样影响二阶矩估计？',
      en: 'Stratify distances by multiplicity and estimate the fraction of pairs in the high-multiplicity tail. How do rare distances with large multiplicities affect the second moment on a grid?',
    },
    references: [
      {
        title: 'Guth & Katz · On the Erdős distinct distance problem in the plane',
        url: 'https://arxiv.org/abs/1011.4105',
      },
      ...erdos(89).references,
    ],
  },
  {
    id: 'bsd-rank',
    field: 'arithmetic',
    checked: '2026-12-15',
    timeline: [rankDensity],
    title: { zh: 'Birch–Swinnerton-Dyer 猜想：秩等式', en: 'Birch and Swinnerton-Dyer: the rank equality' },
    statement: {
      zh: '设 $E$ 是定义在 $\\mathbb Q$ 上的椭圆曲线，$L(E,s)$ 是其 Hasse–Weil 函数，中心点取 $s=1$。对每条这样的曲线，是否都有\n$$\\operatorname{rank} E(\\mathbb Q)=\\operatorname{ord}_{s=1} L(E,s)\\,?$$',
      en: 'Let $E$ be an elliptic curve over $\\mathbb Q$ and $L(E,s)$ its Hasse–Weil function in the normalization with center $s=1$. Does every such curve satisfy\n$$\\operatorname{rank} E(\\mathbb Q)=\\operatorname{ord}_{s=1} L(E,s)\\,?$$',
    },
    known: {
      zh: '由模性定理以及 Gross–Zagier 与 Kolyvagin 的工作，解析秩为 $0$ 或 $1$ 时秩等式成立。这里不讨论首项系数公式。',
      en: 'Modularity and the work of Gross–Zagier and Kolyvagin give the equality for analytic rank $0$ or $1$. The leading coefficient formula is outside this question.',
    },
    gap: {
      zh: '解析秩至少为 $2$ 时，如何把中心点的消失阶与独立有理点的数目联系起来？',
      en: 'For analytic rank at least $2$, how does the order of vanishing control independent rational points?',
    },
    direction: {
      zh: '选取一族解析秩可严格确定为 $2$ 的二次扭曲，比较下降法给出的秩上界和显式有理点的高度配对矩阵。哪些局部条件使上下界相合？',
      en: 'For quadratic twists of certified analytic rank $2$, compare descent bounds with the height pairing of explicit rational points. Which local conditions force the two rank bounds to agree?',
    },
    source: {
      title: 'Clay Mathematics Institute · Birch and Swinnerton-Dyer',
      url: 'https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/',
    },
    references: [
      bsdSource,
      {
        title:
          'Bhargava, Skinner & Zhang · A majority of elliptic curves over Q satisfy the Birch and Swinnerton-Dyer conjecture',
        url: paperLink(rankDensity),
      },
    ],
  },
  ...bsdProblems,
  {
    ...erdos(17),
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '簇素数是否有无穷多个？', en: 'Are there infinitely many cluster primes?' },
    statement: {
      zh: '称素数 $p$ 为簇素数，若对每个满足 $2\\le d\\le p-3$ 的偶数 $d$，都存在素数 $q_2<q_1\\le p$ 使得 $d=q_1-q_2$。满足这一条件的素数集合是否无限？',
      en: 'A prime $p$ is a cluster prime if for every even integer $2\\le d\\le p-3$ there are primes $q_2<q_1\\le p$ with $d=q_1-q_2$. Is the set of cluster primes infinite?',
    },
    known: {
      zh: '记 $C(x)$ 为不超过 $x$ 的簇素数个数。Blecksmith、Erdős 与 Selfridge 证明，对每个固定的 $A>0$，有 $C(x)\\ll_A x/(\\log x)^A$。',
      en: 'Write $C(x)$ for the number of cluster primes up to $x$. Blecksmith, Erdős and Selfridge proved $C(x)\\ll_A x/(\\log x)^A$ for every fixed $A>0$.',
    },
    gap: {
      zh: '已知计数上界很小，但仍无法断定 $C(x)$ 是否趋于无穷。',
      en: 'Strong sparsity bounds do not decide whether $C(x)$ tends to infinity.',
    },
    direction: {
      zh: '先看靠近上端的差 $d=p-k$。此时较小的素数 $q_2\\le k$，可选表示很少。能否控制一段随 $p$ 增长的奇数 $k$ 所对应的缺失差？',
      en: 'For differences $d=p-k$ near the upper endpoint, the smaller prime must satisfy $q_2\\le k$. Can missing differences be controlled simultaneously for a growing range of odd $k$?',
    },
  },
  {
    id: 'hodge',
    field: 'algebraic',
    checked: '2026-12-14',
    title: { zh: '有理 Hodge 类的代数性', en: 'Algebraicity of rational Hodge classes' },
    statement: {
      zh: '设 $X$ 为光滑复射影簇，$0\\le p\\le\\dim X$ 为整数。在复系数上同调中考虑\n$$H^{2p}(X,\\mathbb Q)\\cap H^{p,p}(X).$$\n其中每个类能否写成余维 $p$ 的代数子簇的上同调类的有理线性组合？',
      en: 'Let $X$ be a smooth complex projective variety and $0\\le p\\le\\dim X$ an integer. Inside complex cohomology consider\n$$H^{2p}(X,\\mathbb Q)\\cap H^{p,p}(X).$$\nIs every such class a rational linear combination of cohomology classes of algebraic subvarieties of codimension $p$?',
    },
    known: {
      zh: 'Lefschetz 的 $(1,1)$ 定理解决了除子情形。结合强 Lefschetz 定理，维数不超过 $3$ 时猜想成立。整系数版本存在反例。',
      en: 'The Lefschetz $(1,1)$ theorem settles divisors. Together with hard Lefschetz this covers dimension at most $3$. The integral analogue has counterexamples.',
    },
    gap: {
      zh: '第一个一般性缺口出现在光滑射影四维簇的余维 $2$，需要用代数曲面表示有理 Hodge 类。',
      en: 'The first general gap occurs in codimension $2$ on fourfolds, where algebraic surfaces are needed.',
    },
    direction: {
      zh: '在一个四维簇族中固定极化，分离由除子乘积生成的部分。沿 Hodge 轨迹出现的新本原类，能否由随参数变化的曲面族实现？',
      en: 'Fix a polarization in a family of fourfolds and separate out products of divisors. Can new primitive classes along a Hodge locus be realized by families of surfaces?',
    },
    source: {
      title: 'Clay Mathematics Institute · Hodge Conjecture',
      url: 'https://www.claymath.org/millennium/hodge-conjecture/',
    },
    references: [
      {
        title: 'P. Deligne · The Hodge Conjecture (PDF)',
        url: 'https://www.claymath.org/wp-content/uploads/2022/06/hodge.pdf',
      },
    ],
  },
  {
    ...erdos(50),
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '欧拉函数比值分布的正导数', en: 'Positive derivatives of the totient ratio distribution' },
    statement: {
      zh: '令 $\\varphi$ 为欧拉函数。对 $0\\le t\\le1$，定义\n$$F(t)=\\lim_{N\\to\\infty}\\frac{1}{N}\\#\\{1\\le n\\le N:\\varphi(n)<tn\\}.$$\n是否不存在使 $F$ 具有有限正导数的点？端点按区间内的单侧导数理解。',
      en: 'For Euler’s totient function $\\varphi$ and $0\\le t\\le1$, define\n$$F(t)=\\lim_{N\\to\\infty}\\frac{1}{N}\\#\\{1\\le n\\le N:\\varphi(n)<tn\\}.$$\nIs it true that $F$ has no finite strictly positive derivative anywhere, using one-sided derivatives at the endpoints?',
    },
    known: {
      zh: 'Schoenberg 证明这些自然密度存在。Erdős 证明该分布是纯奇异的，因此 $F$ 几乎处处导数为零。',
      en: 'Schoenberg proved that these natural densities exist. Erdős showed that the distribution is purely singular, so the derivative vanishes almost everywhere.',
    },
    gap: {
      zh: '几乎处处为零仍允许零测集上的例外。是否连一个有限正导数点也没有？',
      en: 'Almost-everywhere vanishing leaves a null exceptional set. Could even one point have a finite positive derivative?',
    },
    direction: {
      zh: '利用 $\\varphi(n)/n=\\prod_{p\\mid n}(1-1/p)$ 截断大素因子，在不同截断尺度比较同一点两侧的局部质量与区间长度之比。',
      en: 'Truncate the product $\\varphi(n)/n=\\prod_{p\\mid n}(1-1/p)$ at different prime thresholds. Compare mass-to-length ratios on either side of a fixed point across scales.',
    },
  },
  {
    ...erdos(101),
    parent: {
      id: 'erdos-102',
      kind: 'special',
      explanation: {
        zh: '在 Erdős–Purdy 问题中固定 $M=5$ 并取逆否命题：若无五点共线，含至少四点的直线只能恰含四点，条数须为 $o(n^2)$。',
        en: 'Set $M=5$ in Erdős–Purdy and take the contrapositive. With no five collinear, every line carrying at least four points carries exactly four, and their count must be $o(n^2)$.',
      },
    },
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '无五点共线时的四点直线数', en: 'Four-point lines with no five collinear' },
    statement: {
      zh: '对所有无五点共线的 $n$ 点集 $P\\subset\\mathbb R^2$，记恰含四个点的不同直线条数的最大值为 $L_4(n)$。是否有\n$$L_4(n)=o(n^2)\\,?$$',
      en: 'Among all $n$-point sets $P\\subset\\mathbb R^2$ with no five collinear, let $L_4(n)$ be the maximum number of distinct lines containing exactly four points. Is\n$$L_4(n)=o(n^2)\\,?$$',
    },
    known: {
      zh: '每条四点直线消耗六对点，故 $L_4(n)\\le\\binom n2/6$。Solymosi 与 Stojaković 构造了含至少 $n^{2-O(1/\\sqrt{\\log n})}$ 条四点直线的例子。',
      en: 'Each four-point line uses six pairs, so $L_4(n)\\le\\binom n2/6$. Solymosi and Stojaković constructed examples with at least $n^{2-O(1/\\sqrt{\\log n})}$ such lines.',
    },
    gap: {
      zh: '已知构造排除了固定的幂次改进，但四点直线数占 $n^2$ 的比例是否必然趋零？',
      en: 'Constructions rule out any fixed power saving. Must the proportion relative to $n^2$ still vanish?',
    },
    direction: {
      zh: '把每条四点直线看作四元超边。若超边数达到二次量级，哪些局部关联模式会迫使实平面中的实现出现第五个共线点？',
      en: 'View each four-point line as a hyperedge of size four. At quadratic density, which local incidence patterns could force a fifth collinear point in a real realization?',
    },
  },
  {
    ...erdos(102),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: 'Erdős–Purdy 问题：富直线与最大共线数', en: 'Erdős–Purdy: rich lines and maximum collinearity' },
    statement: {
      zh: '给定常数 $c>0$ 和正整数 $M$。是否存在 $N(c,M)$，使任意 $n\\ge N(c,M)$ 个不同的实平面点，只要确定了至少 $cn^2$ 条各含至少四个点的不同直线，就必有一条直线含至少 $M$ 个点？',
      en: 'Fix $c>0$ and a positive integer $M$. Is there an $N(c,M)$ such that whenever $n\\ge N(c,M)$ distinct points in the real plane determine at least $cn^2$ different lines containing at least four points each, some line contains at least $M$ points?',
    },
    known: {
      zh: 'Hunter 指出，对每个固定维数 $d\\ge2$，投影高维格点可使富直线数达到 $c_d n^2$，而最大共线数只有 $O_d(n^{1/d})$。这里 $c_d>0$ 依赖于维数。',
      en: 'As Hunter observed, for each fixed $d\\ge2$ a projected grid can yield at least $c_d n^2$ rich lines while at most $O_d(n^{1/d})$ points are collinear. The positive constant $c_d$ depends on $d$.',
    },
    gap: {
      zh: '固定富直线密度后，最大共线数是否必须无界增长？$M=5$ 正是 Erdős #101。',
      en: 'At fixed positive density, must the maximum collinearity tend to infinity? The case $M=5$ is Erdős #101.',
    },
    direction: {
      zh: '固定共线点数上限 $M-1$，分别统计恰好含 $4$ 至 $M-1$ 个点的直线。能否同时控制这些层，而不在抽样降到四点情形时损失正密度？',
      en: 'Cap collinearity at $M-1$ and stratify lines by occupancies from $4$ to $M-1$. Can these layers be controlled simultaneously without losing positive density when sampling down to four points?',
    },
  },
  {
    ...erdos(60),
    field: 'graph',
    checked: '2026-12-14',
    title: { zh: '超过四圈极值边数后的最少四圈数', en: 'Supersaturation just above the four-cycle threshold' },
    statement: {
      zh: '令 $\\mathrm{ex}(n,C_4)$ 为 $n$ 阶无四圈简单图的最大边数。能否找到绝对常数 $c>0$，使边数超过该值的每个充分大的 $n$ 阶图都含至少 $c\\sqrt n$ 个四圈？不要求诱导。',
      en: 'Let $\\mathrm{ex}(n,C_4)$ be the maximum size of a simple four-cycle-free graph of order $n$. Must every graph above that edge count contain at least $c\\sqrt n$ copies of $C_4$ for an absolute $c>0$ and all large $n$? Copies need not be induced.',
    },
    known: {
      zh: '记两点的公共邻点数为 $d(u,v)$。将四圈按对角线计数，四圈数恰为 $\\tfrac12\\sum_{u<v}\\binom{d(u,v)}2$。',
      en: 'With $d(u,v)$ denoting codegree, double counting opposite pairs gives exactly $\\tfrac12\\sum_{u<v}\\binom{d(u,v)}2$ four-cycles.',
    },
    gap: {
      zh: '只多出一条边，能否就迫使四圈数达到平方根量级？',
      en: 'Does a single edge above the extremal count already force a square-root number of cycles?',
    },
    direction: {
      zh: '在公共邻点数几乎处处不超过一的候选图中，用度数方差限制异常点对的分布。',
      en: 'Use degree variance to constrain exceptional pairs in graphs where almost all codegrees are at most one.',
    },
  },
  {
    ...erdos(61),
    field: 'graph',
    checked: '2026-12-14',
    title: { zh: '禁诱导子图的 Erdős–Hajnal 猜想', en: 'The Erdős–Hajnal conjecture for induced subgraphs' },
    statement: {
      zh: '固定有限简单图 $H$，是否存在 $c(H)>0$，使每个不含诱导 $H$ 的 $n$ 阶图都含至少 $n^{c(H)}$ 个点的团或独立集？',
      en: 'For each finite simple graph $H$, is there a $c(H)>0$ such that every $n$-vertex graph with no induced copy of $H$ has a clique or independent set of size at least $n^{c(H)}$?',
    },
    known: {
      zh: 'Erdős 与 Hajnal 证明了 $\\exp(c_H\\sqrt{\\log n})$ 型下界。至多四个顶点的禁图都满足多项式结论。',
      en: 'Erdős and Hajnal proved a bound of the form $\\exp(c_H\\sqrt{\\log n})$. The polynomial conclusion holds for all forbidden graphs on at most four vertices.',
    },
    gap: {
      zh: '一般禁图能否把齐性点集的保证规模提高到固定正幂？',
      en: 'Can the guaranteed homogeneous set reach a fixed positive power for every forbidden graph?',
    },
    direction: {
      zh: '将禁图按模分解分类，先考察无法由较小图替换顶点得到的素图。',
      en: 'Separate forbidden graphs by modular decomposition and focus on prime graphs not obtainable by substitution.',
    },
  },
  {
    ...erdos(82),
    field: 'graph',
    checked: '2026-12-14',
    title: { zh: '诱导正则子图能否突破对数规模？', en: 'Induced regular subgraphs beyond logarithmic order' },
    statement: {
      zh: '在所有 $n$ 阶简单图中，取最大诱导正则子图阶数的最小值 $F(n)$。允许度数为零。是否 $F(n)/\\log n\\to\\infty$？',
      en: 'Minimize the order of a largest induced regular subgraph over all simple graphs on $n$ vertices, calling the result $F(n)$. Degree zero is allowed. Does $F(n)/\\log n\\to\\infty$?',
    },
    known: {
      zh: 'Ramsey 定理保证对数规模的团或独立集，二者都是正则图。Bollobás 给出了 $n^{1/2+o(1)}$ 的上界。',
      en: 'Ramsey theory guarantees a logarithmic clique or independent set, both regular. Bollobás gave an upper bound of $n^{1/2+o(1)}$.',
    },
    gap: {
      zh: '允许中间度数能否使保证值超过任意常数倍的对数？',
      en: 'Does allowing intermediate degrees improve the guarantee by an unbounded factor?',
    },
    direction: {
      zh: '在度数集中于短区间的诱导子图中，估计同时消除所有度数偏差需要删除多少顶点。',
      en: 'In induced subgraphs with degrees in a short interval, estimate how many vertex deletions are needed to equalize all degrees.',
    },
  },
  {
    ...erdos(85),
    field: 'graph',
    checked: '2026-12-14',
    title: { zh: '迫使四圈出现的最小度阈值', en: 'Monotonicity of the minimum-degree threshold for a four-cycle' },
    statement: {
      zh: '对 $n\\ge4$，令 $f(n)$ 是使每个最小度至少为 $f(n)$ 的 $n$ 阶简单图都含四圈的最小整数。是否对充分大的 $n$ 总有 $f(n+1)\\ge f(n)$？',
      en: 'For $n\\ge4$, let $f(n)$ be the least integer minimum degree forcing a four-cycle in every simple graph of order $n$. Is $f(n+1)\\ge f(n)$ for all sufficiently large $n$?',
    },
    known: {
      zh: '在无四圈图中从一点出发的不同两步非回退路径终点互异，故最小度 $d$ 满足 $d(d-1)\\le n-1$。',
      en: 'In a four-cycle-free graph, nonbacktracking two-step paths from a vertex have distinct endpoints. Thus minimum degree $d$ satisfies $d(d-1)\\le n-1$.',
    },
    gap: {
      zh: '渐近规模不能排除相邻阶数之间反复出现的阈值下降。',
      en: 'Asymptotic order does not exclude repeated downward jumps between adjacent orders.',
    },
    direction: {
      zh: '考察极值图中两两没有公共邻点的点集，判断能否将其用作一个新顶点的邻域。',
      en: 'Look for sets of vertices with pairwise disjoint neighborhoods that can serve as the neighborhood of a new vertex.',
    },
  },
  {
    ...erdos(87),
    field: 'ramsey',
    checked: '2026-12-14',
    title: { zh: '按色数控制图的对角 Ramsey 数', en: 'Diagonal Ramsey numbers at fixed chromatic number' },
    statement: {
      zh: '记 $R(G)$ 为二色边着色中迫使单色 $G$ 的最小完全图阶数。给定 $0<\\varepsilon<1$，对充分大的 $k$ 及所有色数为 $k$ 的有限图 $G$，是否有 $R(G)>(1-\\varepsilon)^kR(K_k)$？',
      en: 'Write $R(G)$ for the least order forcing a monochromatic copy of $G$ in every two-edge-coloring of a complete graph. For each $0<\\varepsilon<1$, must $R(G)>(1-\\varepsilon)^kR(K_k)$ for all large $k$ and every finite graph of chromatic number $k$?',
    },
    known: {
      zh: '精确比较在 $k=4$ 就失败：五边形加一个全邻接中心得到的轮图的 Ramsey 数为 $17$，而 $R(K_4)=18$。',
      en: 'Exact comparison fails at $k=4$: the wheel on a pentagon and a hub has Ramsey number $17$, while $R(K_4)=18$.',
    },
    gap: {
      zh: '完全图与同色数图的最小 Ramsey 数之间能否出现固定指数级差距？',
      en: 'Can the minimum Ramsey number at a given chromatic number fall exponentially below the clique case?',
    },
    direction: {
      zh: '利用子图单调性归约到色临界图，再按顶点数相对色数的大小分区间研究。',
      en: 'Reduce to color-critical graphs by monotonicity, then separate regimes by order relative to chromatic number.',
    },
  },
  {
    ...erdos(159),
    field: 'ramsey',
    checked: '2026-12-14',
    title: { zh: '四圈与完全图的非对角 Ramsey 数', en: 'Off-diagonal Ramsey numbers for a four-cycle versus a clique' },
    statement: {
      zh: '令 $R(C_4,K_n)$ 为迫使红四圈或蓝 $n$ 阶团的最小完全图阶数。是否存在固定常数 $c>0$ 使 $R(C_4,K_n)=O(n^{2-c})$？',
      en: 'Let $R(C_4,K_n)$ be the least complete graph order forcing a red four-cycle or a blue clique of order $n$. Is $R(C_4,K_n)=O(n^{2-c})$ for some fixed $c>0$?',
    },
    known: {
      zh: '已有 $O(n^2/(\\log n)^2)$ 上界，下界至少为 $(n/\\log n)^{3/2}$ 的常数倍。',
      en: 'An upper bound is $O(n^2/(\\log n)^2)$, while the lower bound is at least a constant times $(n/\\log n)^{3/2}$.',
    },
    gap: {
      zh: '二次上界中的对数节省能否升级为幂次节省？',
      en: 'Can the logarithmic saving over the quadratic bound be replaced by a power saving?',
    },
    direction: {
      zh: '对无四圈图寻找超过平方根规模一个固定幂次的独立集，先处理度数近似均匀的情形。',
      en: 'Seek an independent set beating the square-root scale by a fixed power, first in nearly regular four-cycle-free graphs.',
    },
  },
  {
    ...erdos(174),
    field: 'ramsey',
    checked: '2026-12-14',
    title: { zh: '欧氏空间中的 Ramsey 点集分类', en: 'Characterizing Euclidean Ramsey sets' },
    statement: {
      zh: '有限点集 $A\\subset\\mathbb R^n$ 称为 Ramsey 集，若对每个正整数 $k$ 都有某一维数 $d$，使 $\\mathbb R^d$ 的任意 $k$ 着色都含单色的 $A$ 的全等副本。哪些有限集满足这一条件？',
      en: 'A finite $A\\subset\\mathbb R^n$ is Ramsey if for every positive integer $k$ there is a dimension $d$ such that every $k$-coloring of $\\mathbb R^d$ contains a monochromatic congruent copy of $A$. Which finite sets are Ramsey?',
    },
    known: {
      zh: 'Erdős、Graham 等证明了必要条件：所有点必须落在同一球面上。',
      en: 'Erdős, Graham and collaborators established a necessary condition: all the points must lie on a common sphere.',
    },
    gap: {
      zh: '共球性这一必要条件是否足够？目标副本不允许缩放。',
      en: 'Is lying on a sphere sufficient? Copies must preserve scale.',
    },
    direction: {
      zh: '研究低维共球构型的距离矩阵能否嵌入已知 Ramsey 构型的直积。',
      en: 'Test whether distance matrices of low-dimensional spherical configurations embed into products of known Ramsey configurations.',
    },
  },
  {
    ...erdos(62),
    field: 'infinite',
    checked: '2026-12-14',
    title: { zh: '不可数色数图的公共高色数子图', en: 'Common subgraphs of graphs of uncountable chromatic number' },
    statement: {
      zh: '设两个图 $G_1,G_2$ 的色数都恰为 $\\aleph_1$。是否存在一个色数为 $4$ 的图，能分别作为非必诱导子图嵌入二者？',
      en: 'Let $G_1,G_2$ each have chromatic number $\\aleph_1$. Must some graph of chromatic number four embed as a not necessarily induced subgraph of both?',
    },
    known: {
      zh: '由 de Bruijn–Erdős 紧致性定理，每个图单独都含有限的四染色临界子图。',
      en: 'By de Bruijn–Erdős compactness, each graph separately contains a finite four-chromatic critical subgraph.',
    },
    gap: {
      zh: '两组有限子图类型中是否一定有同一个四染色见证？',
      en: 'Must the two collections of finite subgraphs share a four-chromatic witness?',
    },
    direction: {
      zh: '把两个图分别包含的有限临界图按奇围长分层，寻找不能同时避开的有限子图族。',
      en: 'Stratify the finite critical subgraphs by odd girth and seek finite families that cannot simultaneously be avoided.',
    },
  },
  {
    ...erdos(70),
    field: 'infinite',
    checked: '2026-12-14',
    title: { zh: '连续统上的三元组划分关系', en: 'A triple partition relation on the continuum' },
    statement: {
      zh: '将连续统基数 $\\mathfrak c$ 视为初始序数。对任意可数序数 $\\beta$ 与有限整数 $n\\ge2$，其三元子集的每个红蓝着色是否必含序型为 $\\beta$ 的全红集或大小为 $n$ 的全蓝集？',
      en: 'View the continuum cardinal $\\mathfrak c$ as its initial ordinal. For every countable ordinal $\\beta$ and integer $n\\ge2$, does every coloring of its triples in red and blue admit a red homogeneous set of order type $\\beta$ or a blue one of size $n$?',
    },
    known: {
      zh: 'Erdős–Rado 已证 $\\mathfrak c\\to(\\omega+m,4)^3_2$，其中 $m\\ge2$ 有限。',
      en: 'Erdős and Rado proved $\\mathfrak c\\to(\\omega+m,4)^3_2$ for finite $m\\ge2$.',
    },
    gap: {
      zh: '如何将有限尾部的序型推广到任意可数序型，并允许任意有限蓝色目标？',
      en: 'Can arbitrary countable order types and arbitrary finite blue targets be handled simultaneously?',
    },
    direction: {
      zh: '固定蓝色目标为四点，考察将有限尾部替换为第二个 $\\omega$ 块时对跨块三元组的约束。',
      en: 'Fix four blue vertices as the target and analyze cross-block triples when a second $\\omega$ block replaces a finite tail.',
    },
  },
  {
    ...erdos(41),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '无限三重和互异集的下密度尺度', en: 'Lower growth of infinite B₃ sequences' },
    statement: {
      zh: '设无限正整数集 $A$ 中所有 $a\\le b\\le c$ 的和 $a+b+c$ 互异，允许重复元素。令 $A(N)=|A\\cap[1,N]|$。是否必有 $\\liminf A(N)/N^{1/3}=0$？',
      en: 'Suppose an infinite set of positive integers $A$ has distinct sums $a+b+c$ over all $a\\le b\\le c$ in $A$, allowing repetitions. For $A(N)=|A\\cap[1,N]|$, must $\\liminf A(N)/N^{1/3}=0$?',
    },
    known: {
      zh: '在单个区间，三重和计数给出 $A(N)=O(N^{1/3})$，有限构造可达到这个量级。',
      en: 'Counting triples yields $A(N)=O(N^{1/3})$ on a single interval, and finite constructions attain this order.',
    },
    gap: {
      zh: '有限区间的最优量级能否由同一个无限集在所有大尺度维持？',
      en: 'Can a single infinite set maintain the finite extremal order on every large scale?',
    },
    direction: {
      zh: '跟踪跨相邻倍增区间的混合三重和，量化早期元素对后续区间的容量限制。',
      en: 'Track mixed sums across adjacent dyadic blocks to quantify how early elements constrain later capacity.',
    },
  },
  {
    ...erdos(44),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '指定前缀的近极值 Sidon 集', en: 'Near-extremal Sidon sets with prescribed initial segment' },
    statement: {
      zh: '设 $A\\subseteq[1,N]$ 为整数 Sidon 集，即无序二项和允许重复取元且互异。给定 $\\varepsilon>0$，能否选 $M\\ge N$ 及整数集 $B\\subseteq(N,M]$，使 $A\\cup B$ 仍为 Sidon 集且大小至少为 $(1-\\varepsilon)\\sqrt M$？',
      en: 'Let $A\\subseteq[1,N]$ be an integer Sidon set: all unordered pair sums, allowing repeats, are distinct. Given $\\varepsilon>0$, can one choose $M\\ge N$ and integers $B\\subseteq(N,M]$ so that $A\\cup B$ is Sidon of size at least $(1-\\varepsilon)\\sqrt M$?',
    },
    known: {
      zh: '不限制初段时，Singer 型构造可以达到渐近首项常数 $1$。',
      en: 'Without a prescribed prefix, Singer-type constructions achieve leading constant one asymptotically.',
    },
    gap: {
      zh: '任意固定的初段会不会造成不可消除的常数损失？',
      en: 'Can an arbitrary fixed prefix cause an unavoidable loss in the leading constant?',
    },
    direction: {
      zh: '平移有限差集构造，分别计数旧差值重复和新旧混合差值冲突，估计最少删点数。',
      en: 'Translate a finite difference-set construction and estimate deletions needed for old differences and mixed-difference collisions separately.',
    },
  },
  {
    ...erdos(66),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '表示函数逐点渐近于对数的加法基', en: 'An additive basis with pointwise logarithmic representations' },
    statement: {
      zh: '是否存在正整数集 $A$ 和常数 $0<c<\\infty$，使有序表示数 $r(n)=|\\{(a,b)\\in A^2:a+b=n\\}|$ 满足 $r(n)/\\log n\\to c$？',
      en: 'Is there a set of positive integers $A$ and a constant $0<c<\\infty$ such that the ordered representation count $r(n)=|\\{(a,b)\\in A^2:a+b=n\\}|$ satisfies $r(n)/\\log n\\to c$?',
    },
    known: {
      zh: '合适的随机模型可以在删去一个密度为零的例外集后实现该渐近式。',
      en: 'A suitable random model gives the asymptotic after removing an exceptional set of density zero.',
    },
    gap: {
      zh: '能否消除所有例外，使每个充分大的整数都满足同一渐近式？',
      en: 'Can all exceptions be removed while retaining the same pointwise asymptotic?',
    },
    direction: {
      zh: '在倍增区间中局部修改随机基，估计修补表示数不足的整数会对其他表示数产生多大扰动。',
      en: 'Modify a random basis in dyadic blocks and bound the disturbance elsewhere when repairing underrepresented integers.',
    },
  },
  {
    ...erdos(142),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '无等差数列集的渐近公式', en: 'An asymptotic formula for progression-free sets' },
    statement: {
      zh: '固定整数 $k\\ge3$，令 $r_k(N)$ 为 $[1,N]$ 中不含公差为正的 $k$ 项等差数列的整数集最大大小。求显式函数 $g_k(N)$ 使 $r_k(N)/g_k(N)\\to1$。',
      en: 'Fix $k\\ge3$. Let $r_k(N)$ be the largest size of an integer subset of $[1,N]$ containing no arithmetic progression of length $k$ with positive difference. Find an explicit $g_k(N)$ with $r_k(N)/g_k(N)\\to1$.',
    },
    known: {
      zh: 'Szemerédi 定理给出 $r_k(N)=o(N)$。Behrend 的无三项数列构造同时给出所有 $k\\ge3$ 的下界。',
      en: 'Szemerédi’s theorem gives $r_k(N)=o(N)$. Behrend’s construction excluding triples supplies lower bounds for every $k\\ge3$.',
    },
    gap: {
      zh: '密度趋零已知，但即使三项情形也需要匹配的上下界。',
      en: 'Vanishing density is known; matching estimates are needed even for triples.',
    },
    direction: {
      zh: '先比较三项情形下 $\\log(N/r_3(N))$ 的上下界，区分指数尺度和首项常数的问题。',
      en: 'Compare upper and lower bounds for $\\log(N/r_3(N))$ first, separating the scale from the leading constant.',
    },
  },
  {
    ...erdos(155),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: 'Sidon 极值函数相邻跳点的间距', en: 'Spacing of jumps in the Sidon extremal function' },
    statement: {
      zh: '令 $F(N)$ 为 $[1,N]$ 中无序二项和互异（允许重复取元）的最大整数集大小。对每个固定正整数 $k$，是否最终总有 $F(N+k)\\le F(N)+1$？',
      en: 'Let $F(N)$ be the maximum size of an integer subset of $[1,N]$ with distinct unordered pair sums, allowing repeated elements. For every fixed integer $k\\ge1$, is $F(N+k)\\le F(N)+1$ eventually?',
    },
    known: {
      zh: '删去末端一个元素即知单步增量至多一，且 $F(N)\\sim\\sqrt N$。',
      en: 'Deleting the endpoint bounds a one-step increase by one, and $F(N)\\sim\\sqrt N$.',
    },
    gap: {
      zh: '跳点的平均间隔增大，能否排除无穷多对间距有界的跳点？',
      en: 'Can bounded gaps recur infinitely often despite growing average spacing?',
    },
    direction: {
      zh: '转向容纳 $m$ 个 Sidon 元素所需的最短区间，比较相邻最短构造的端点差集。',
      en: 'Study the shortest intervals supporting $m$ Sidon elements and compare endpoint differences for consecutive optimal sizes.',
    },
  },
  {
    ...erdos(158),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '每个和最多两种表示的无限整数集', en: 'Infinite sets with at most two representations per sum' },
    statement: {
      zh: '无限正整数集 $A$ 满足对每个 $n$，方程 $a+b=n$ 至多有两组 $a,b\\in A$、$a\\le b$ 的解。是否有 $\\liminf_{N\\to\\infty}|A\\cap[1,N]|/\\sqrt N=0$？',
      en: 'Let $A$ be an infinite set of positive integers. If each $n$ has at most two representations $n=a+b$ with $a,b\\in A$ and $a\\le b$, must $\\liminf_{N\\to\\infty}|A\\cap[1,N]|/\\sqrt N=0$?',
    },
    known: {
      zh: '若每个和至多有一种表示，则是无限 Sidon 集，Erdős 已证明结论成立。',
      en: 'With at most one representation this is an infinite Sidon set, and Erdős proved the conclusion.',
    },
    gap: {
      zh: '允许第二种表示后，是否仍然存在任意稀疏的平方根尺度？',
      en: 'Does a second representation permit uniform square-root growth?',
    },
    direction: {
      zh: '按和所在区间统计恰有两种表示的碰撞，考察重复差值能否集中于少数尺度。',
      en: 'Count double representations by sum interval and examine whether repeated differences can concentrate at a few scales.',
    },
  },
  {
    ...erdos(168),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '避开整数倍三元组的极值密度', en: 'Extremal density avoiding multiplicative triples' },
    statement: {
      zh: '令 $F(N)$ 为 $[1,N]$ 的整数子集中不包含任何 $\\{m,2m,3m\\}$（$m\\ge1$）的最大大小。求 $\\lim F(N)/N$，该极限是否无理？',
      en: 'Let $F(N)$ be the maximum size of a subset of the integers in $[1,N]$ containing no $\\{m,2m,3m\\}$ for positive $m$. Determine $\\lim F(N)/N$. Is it irrational?',
    },
    known: {
      zh: 'Graham、Spencer 与 Witsenhausen 证明极限存在，并用仅含素因子 $2,3$ 的整数的倒数级数表示它。',
      en: 'Graham, Spencer and Witsenhausen proved existence and gave a series in reciprocals of integers supported on the primes two and three.',
    },
    gap: {
      zh: '已有收敛级数表示，仍需确定极限的算术性质。',
      en: 'The convergent series does not settle the arithmetic nature of the limit.',
    },
    direction: {
      zh: '按与 $6$ 互素的部分分组，在指数格点上跟踪加入一个新的光滑数何时改变最优值。',
      en: 'Group by the factor coprime to six and track when adding one smooth number changes the optimum on the exponent lattice.',
    },
  },
  {
    ...erdos(169),
    field: 'additive',
    checked: '2026-12-14',
    title: { zh: '无等差数列集的调和质量与 van der Waerden 数', en: 'Harmonic mass versus van der Waerden numbers' },
    statement: {
      zh: '令 $f(k)$ 为无非平凡 $k$ 项等差数列的正整数集 $A$ 上 $\\sum_{a\\in A}1/a$ 的上确界。令 $W(k)$ 为迫使单色 $k$ 项等差数列的二色 van der Waerden 数。是否 $f(k)/\\log W(k)\\to\\infty$？',
      en: 'Let $f(k)$ be the supremum of $\\sum_{a\\in A}1/a$ over positive integer sets avoiding nontrivial progressions of length $k$. For the two-color van der Waerden number $W(k)$, does $f(k)/\\log W(k)\\to\\infty$?',
    },
    known: {
      zh: '在长度 $W(k)-1$ 的避单色数列着色中，至少一色取得一半调和质量。Gerver 另给出 $(1-o(1))k\\log k$ 下界。',
      en: 'One color in an avoiding coloring of length $W(k)-1$ has at least half the harmonic mass. Gerver also obtained a lower bound of $(1-o(1))k\\log k$.',
    },
    gap: {
      zh: '相对二色构造给出的基准，调和质量能否增大无界倍数？',
      en: 'Can the harmonic mass beat the two-color benchmark by an unbounded factor?',
    },
    direction: {
      zh: '在多个尺度拼接无数列块，估计为消除跨块等差数列而损失的倒数和。',
      en: 'Join progression-free blocks at several scales and bound the harmonic cost of removing cross-block progressions.',
    },
  },
  {
    ...erdos(212),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: 'Ulam 的稠密有理距离集问题', en: 'Ulam’s dense rational distance problem' },
    statement: {
      zh: '是否存在在欧氏拓扑下稠密的 $A\\subseteq\\mathbb R^2$，使任意 $x,y\\in A$ 的欧氏距离均为有理数？',
      en: 'Does a dense subset $A\\subseteq\\mathbb R^2$ exist in the Euclidean topology such that the distance between every two points of $A$ is rational?',
    },
    known: {
      zh: '在一条直线上取有理坐标点即可得到稠密的有理距离集。若平面中存在所求集合，从可数拓扑基的每个非空开集中选取该集合的一点即可得到可数例子。',
      en: 'Rational coordinates give a dense rational distance set on a line. A planar example would have a countable dense subset by selecting a point in each nonempty basic open set.',
    },
    gap: {
      zh: '要求在整个平面稠密，而非仅在某条曲线上稠密。',
      en: 'Density must hold in the whole plane, not just along a curve.',
    },
    direction: {
      zh: '固定三个不共线的有理距离锚点，用到它们的有理距离参数化候选点，分析再增加锚点带来的代数约束。',
      en: 'Fix three noncollinear anchors at rational distances. Parameterize candidates by distances to them and study the algebraic constraints of further anchors.',
    },
  },
  {
    ...erdos(213),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '一般位置的整数距离构型', en: 'Integral distance configurations in general position' },
    statement: {
      zh: '对每个 $n\\ge4$，平面中能否找到 $n$ 个不同点，无三点共线、无四点共圆，且两两欧氏距离均为整数？',
      en: 'For every $n\\ge4$, can one find $n$ distinct points in the plane, no three collinear and no four concyclic, with all pairwise Euclidean distances integral?',
    },
    known: {
      zh: 'Kreisel 与 Kurz 构造了七点例子。Anning–Erdős 定理说明每个无限整数距离集必共线。',
      en: 'Kreisel and Kurz constructed a seven-point example. The Anning–Erdős theorem forces every infinite integral distance set to be collinear.',
    },
    gap: {
      zh: '无限集已被排除，有限构型的大小是否仍可能无界？',
      en: 'Although an infinite configuration is impossible, can finite configurations be arbitrarily large?',
    },
    direction: {
      zh: '固定一个基准三角形，用平方距离矩阵的秩条件和三角形面积的平方类共同筛选扩张。',
      en: 'For a fixed base triangle, combine rank constraints on squared distance matrices with square classes of triangle areas to filter extensions.',
    },
  },
  {
    ...erdos(98),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '一般位置下不同距离数的超线性增长', en: 'Superlinear distinct distances in general position' },
    statement: {
      zh: '令 $h(n)$ 为无三点共线、无四点共圆的 $n$ 个实平面点确定的不同正距离数的最小值。是否 $h(n)/n\\to\\infty$？',
      en: 'Let $h(n)$ be the minimum number of distinct positive distances among $n$ planar points with no three collinear and no four concyclic. Does $h(n)/n\\to\\infty$?',
    },
    known: {
      zh: '固定一点后每个半径最多对应三个其他点，故 $h(n)\\ge(n-1)/3$。Erdős、Füredi 与 Pach 给出 $n\\exp(C\\sqrt{\\log n})$ 型上界。',
      en: 'Each radius around a fixed point accounts for at most three others, giving $h(n)\\ge(n-1)/3$. Erdős, Füredi and Pach obtained an upper bound of order $n\\exp(C\\sqrt{\\log n})$.',
    },
    gap: {
      zh: '能否排除只产生线性多个距离的任意大一般位置点集？',
      en: 'Can arbitrarily large general-position sets with only linearly many distances be ruled out?',
    },
    direction: {
      zh: '追踪多个圆心共享高频半径的模式，同时利用共圆限制和垂直平分线上的共线限制。',
      en: 'Track high-frequency radii shared by multiple centers, using both concyclicity and collinearity on perpendicular bisectors.',
    },
  },
  {
    ...erdos(104),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '经过至少三点的单位圆计数', en: 'Unit circles incident to at least three points' },
    statement: {
      zh: '任取实平面上的 $n$ 个不同点，经过其中至少三个点的不同半径为 $1$ 的圆的最大数量是否为 $o(n^2)$？',
      en: 'Over all sets of $n$ distinct planar points, is the maximum number of distinct circles of radius $1$ incident to at least three points $o(n^2)$?',
    },
    known: {
      zh: '每对点最多属于两个单位圆，每个被计圆贡献至少三对，故圆数至多为 $2\\binom n2/3$。',
      en: 'Each pair belongs to at most two unit circles and each counted circle contributes at least three pairs, giving an upper bound of $2\\binom n2/3$.',
    },
    gap: {
      zh: '点对计数只给出二次上界，固定半径能否迫使正密度消失？',
      en: 'Can the fixed radius force a vanishing proportion beyond the quadratic pair-counting bound?',
    },
    direction: {
      zh: '把问题对偶为以给定点为圆心的单位圆族，分析三重交点中可重复的局部构型。',
      en: 'Dualize to unit circles centered at the given points and analyze recurring local patterns of triple intersections.',
    },
  },
  {
    ...erdos(91),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '最少不同距离构型的非唯一性', en: 'Nonuniqueness of distinct-distance minimizers' },
    statement: {
      zh: '在所有 $n$ 点平面构型中最小化不同正距离的数量。是否对每个充分大的 $n$，至少有两个达到最小值而不相似的构型？',
      en: 'Minimize the number of distinct positive distances over all planar sets of $n$ points. For every sufficiently large $n$, are there at least two minimizers not related by a similarity?',
    },
    known: {
      zh: '三点时等边三角形是唯一的相似类型。四点时正方形以及两个沿公共边拼合的等边三角形都只给出两种距离。',
      en: 'The equilateral triangle is unique up to similarity for three points. For four, both a square and two equilateral triangles joined along an edge give two distances.',
    },
    gap: {
      zh: '需要对所有充分大的规模排除极值构型的唯一性。',
      en: 'Uniqueness must be excluded for every sufficiently large size, not just along a subsequence.',
    },
    direction: {
      zh: '当相邻规模的最少距离数相同时，研究从较大构型删去不同顶点能否得到非相似的极值子集。',
      en: 'At plateaus of the minimum-distance-count function, compare subsets obtained by deleting different vertices of a larger minimizer.',
    },
  },
  {
    ...erdos(99),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '最小直径点集中的单位等边三角形', en: 'Unit equilateral triangles in minimum-diameter packings' },
    statement: {
      zh: '将 $n$ 个平面点的最小点间距归一化为 $1$，并在此条件下最小化直径。对充分大的 $n$，每个最优构型都包含边长为 $1$ 的等边三角形吗？',
      en: 'Normalize the minimum distance among $n$ planar points to one and minimize the diameter. For every sufficiently large $n$, does every minimizer contain an equilateral triangle of side one?',
    },
    known: {
      zh: '平面圆堆积密度定理与三角格的圆盘截取构造确定了最小直径的渐近首项。',
      en: 'The planar packing density theorem and disk truncations of the triangular lattice determine the leading asymptotic diameter.',
    },
    gap: {
      zh: '接近三角格的密度并不直接保证三条边同时精确取到最小距离。',
      en: 'Near-optimal density alone does not ensure that three mutual distances equal one exactly.',
    },
    direction: {
      zh: '假设单位接触图无三角形，研究其平面面数约束是否允许局部移动降低直径。',
      en: 'Assume the contact graph is triangle-free and ask whether its face counts permit a diameter-reducing motion.',
    },
  },
  {
    ...erdos(100),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '距离谱分离与直径的线性下界', en: 'Separated distance spectra and a linear diameter bound' },
    statement: {
      zh: '平面上 $n$ 个点两两距离至少为 $1$，且任意两个不同距离值之差的绝对值也至少为 $1$。是否存在绝对常数 $c>0$ 使直径至少为 $cn$（$n\\ge2$）？',
      en: 'Among $n\\ge2$ planar points all pairwise distances are at least one, and distinct distance values differ by at least one. Must the diameter be at least $cn$ for some absolute $c>0$?',
    },
    known: {
      zh: 'Kanold 给出 $n^{3/4}$ 量级下界。直线上连续整数点给出直径 $n-1$ 的构造。',
      en: 'Kanold obtained a lower bound of order $n^{3/4}$. Consecutive integer points on a line have diameter $n-1$.',
    },
    gap: {
      zh: '距离值间的分离条件能否迫使直径与点数同阶或更大？',
      en: 'Does separation of the distance values force at least linear diameter?',
    },
    direction: {
      zh: '选取一对较近的锚点，按到两锚点的距离差划分双曲线层，控制每层可容纳的点数。',
      en: 'Choose two nearby anchors, group points by differences of distances to them, and control occupancy on the resulting hyperbolas.',
    },
  },
  {
    ...erdos(103),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '最小直径平面堆积的全等类型数', en: 'Counting congruence classes of minimum-diameter packings' },
    statement: {
      zh: '对距离两两至少为 $1$ 的 $n$ 点平面集最小化直径。令 $h(n)$ 为所有最优构型的全等类个数，是否 $h(n)\\to\\infty$？',
      en: 'Minimize diameter among planar sets of $n$ points at mutual distances at least one. If $h(n)$ counts congruence classes of minimizers, does $h(n)\\to\\infty$?',
    },
    known: {
      zh: '固定一个点并限制直径后，可行集紧致，故最小值可达。若某个最优构型存在可自由小幅移动的内点，就有无穷多个全等类。',
      en: 'Fixing one point and bounding the diameter gives compactness and attainment. A freely movable interior point in an optimum yields infinitely many congruence classes.',
    },
    gap: {
      zh: '即使只要求充分大时总有两个非全等最优构型，也需要一般论证。',
      en: 'Even eventual existence of two noncongruent optimal configurations needs a general argument.',
    },
    direction: {
      zh: '同时画出单位接触边与直径边，检查所有最优解都刚性时必须满足的平衡条件。',
      en: 'Combine contact and diameter edges and derive equilibrium conditions required if every optimizer is rigid.',
    },
  },
  {
    ...erdos(217),
    field: 'geometry',
    checked: '2026-12-14',
    title: { zh: '一般位置点集的连续距离重数谱', en: 'Consecutive distance multiplicities in general position' },
    statement: {
      zh: '哪些 $n$ 允许平面上 $n$ 点无三点共线、无四点共圆，且恰有 $n-1$ 种正距离，各距离对应的无序点对数恰为 $1,2,\\ldots,n-1$ 的一个排列？',
      en: 'For which $n$ do $n$ planar points with no three collinear and no four concyclic determine exactly $n-1$ positive distances whose unordered-pair multiplicities are a permutation of $1,2,\\ldots,n-1$?',
    },
    known: {
      zh: '取顶角为 $80^\\circ$ 的等腰三角形及其外心，可得到重数 $1,2,3$。Pomerance 也构造了五点例子。',
      en: 'An isosceles triangle with apex angle $80^\\circ$ together with its circumcenter realizes multiplicities $1,2,3$. Pomerance also constructed a five-point example.',
    },
    gap: {
      zh: '重数和自动等于点对数，仍需刻画哪些规模能在平面上同时实现全部重数。',
      en: 'The multiplicities sum to the correct pair count; the remaining obstruction is simultaneous planar realizability.',
    },
    direction: {
      zh: '将每个距离视为一种边色，先施加每色最大度至多三的限制，再用距离矩阵排除不能嵌入平面的着色。',
      en: 'Treat distances as edge colors of maximum degree three each, then use distance matrices to eliminate nonplanar realizations.',
    },
  },
  {
    ...erdos(5),
    field: 'primes',
    checked: '2026-12-14',
    title: { zh: '归一化相邻素数间距的极限点', en: 'Limit points of normalized consecutive prime gaps' },
    statement: {
      zh: '记 $p_n$ 为第 $n$ 个素数。对每个有限实数 $C\\ge0$，是否存在严格递增的整数序列 $n_i\\ge2$ 满足\n$$\\frac{p_{n_i+1}-p_{n_i}}{\\log n_i}\\longrightarrow C\\,?$$',
      en: 'Let $p_n$ be the $n$th prime. For every finite real $C\\ge0$, is there a strictly increasing sequence of integers $n_i\\ge2$ such that\n$$\\frac{p_{n_i+1}-p_{n_i}}{\\log n_i}\\longrightarrow C\\,?$$',
    },
    known: {
      zh: '有界素数间距定理给出极限点 $0$，大素数间距定理给出无界的归一化间距。',
      en: 'Bounded prime gaps give zero as a limit point, while large-gap theorems imply unbounded normalized gaps.',
    },
    gap: {
      zh: '极小和极大间距都出现，并不能推出每个中间常数都可逼近。',
      en: 'Extreme gaps do not imply that every intermediate constant is approximable.',
    },
    direction: {
      zh: '固定目标区间，比较筛法保留下来的候选素数位置，同时排除两端之间的额外素数。',
      en: 'Fix a target interval, compare surviving sieve positions, and control additional primes between chosen endpoints.',
    },
  },
  {
    ...erdos(141),
    field: 'primes',
    checked: '2026-12-14',
    title: { zh: '连续素数构成的任意长等差数列', en: 'Arbitrarily long progressions of consecutive primes' },
    statement: {
      zh: '对每个整数 $k\\ge3$，是否存在 $m$ 和 $d>0$，使第 $m$ 个素数起的连续 $k$ 个素数满足 $p_{m+j}=p_m+jd$（$0\\le j<k$）？',
      en: 'For each integer $k\\ge3$, are there $m$ and $d>0$ such that the consecutive primes starting at index $m$ satisfy $p_{m+j}=p_m+jd$ for $0\\le j<k$?',
    },
    known: {
      zh: 'Green–Tao 定理保证素数中有任意长等差数列，但允许相邻两项之间存在其他素数。',
      en: 'Green–Tao gives arbitrarily long arithmetic progressions of primes but permits intervening primes.',
    },
    gap: {
      zh: '要同时得到等差结构并排除每个间隔内的其他素数。',
      en: 'One must force equal gaps and exclude every intervening prime at once.',
    },
    direction: {
      zh: '通过同余条件使非目标位置合数化，分析留下的线性形式族的局部可容许性和模数增长。',
      en: 'Cover unwanted positions by congruences and track admissibility of the surviving forms and growth of the modulus.',
    },
  },
  {
    ...erdos(200),
    field: 'primes',
    checked: '2026-12-14',
    title: { zh: '素数等差数列的最长长度', en: 'Longest arithmetic progression of primes below a cutoff' },
    statement: {
      zh: '令 $L(N)$ 为不超过 $N$ 的素数中公差为正的最长等差数列的项数。是否 $L(N)=o(\\log N)$？这里不要求是连续素数。',
      en: 'Let $L(N)$ be the maximum length of a positive-step arithmetic progression of primes at most $N$. Is $L(N)=o(\\log N)$? The primes need not be consecutive.',
    },
    known: {
      zh: '由小素数对公差的整除约束和素数定理，$L(N)\\le(1+o(1))\\log N$。Green–Tao 定理保证 $L(N)$ 无界。',
      en: 'Divisibility constraints on the step and the prime number theorem yield $L(N)\\le(1+o(1))\\log N$. Green–Tao implies unbounded growth.',
    },
    gap: {
      zh: '能否排除沿某个子序列达到正比例对数长度的素数数列？',
      en: 'Can progressions of a positive fraction of logarithmic length be excluded along every subsequence?',
    },
    direction: {
      zh: '对已被迫含有许多小素因子的公差，估计首项避开更大素数禁余类的可能性。',
      en: 'For steps already divisible by many small primes, estimate how initial terms can avoid forbidden residues at larger primes.',
    },
  },
  {
    ...erdos(15),
    field: 'primes',
    checked: '2026-12-14',
    title: { zh: '素数倒数加权交错级数的收敛性', en: 'Convergence of an alternating series over indexed primes' },
    statement: {
      zh: '设 $p_n$ 为按升序排列的第 $n$ 个素数。按原顺序取部分和时，级数 $\\sum_{n\\ge1}(-1)^n n/p_n$ 是否收敛？',
      en: 'With $p_n$ the $n$th prime in increasing order, does $\\sum_{n\\ge1}(-1)^n n/p_n$ converge in its natural order?',
    },
    known: {
      zh: '素数定理给出 $n/p_n\\sim1/\\log n$，故通项趋零但不绝对收敛。渐近等价本身不保证单调性。',
      en: 'The prime number theorem gives $n/p_n\\sim1/\\log n$, so terms vanish but absolute convergence fails. Asymptotic equivalence does not give monotonicity.',
    },
    gap: {
      zh: '需要无条件控制奇偶编号素数间距产生的累积偏差。',
      en: 'Unconditional control of the cumulative bias between odd and even prime indices is needed.',
    },
    direction: {
      zh: '将相邻奇偶项配对并展开为素数间距的加权和，明确足以推出柯西条件的误差估计。',
      en: 'Pair adjacent terms and expand in weighted prime gaps to isolate an error estimate sufficient for the Cauchy criterion.',
    },
  },
  {
    ...erdos(11),
    field: 'number',
    checked: '2026-12-14',
    title: {
      zh: '无平方因子整数与二的幂的加法覆盖',
      en: 'Covering odd integers by squarefree numbers plus powers of two',
    },
    statement: {
      zh: '每个充分大的奇数 $n$ 能否写成 $n=s+2^k$，其中 $s$ 是正的无平方因子整数，$k$ 是非负整数？',
      en: 'Can every sufficiently large odd integer $n$ be written $n=s+2^k$ with $s$ a positive squarefree integer and $k$ a nonnegative integer?',
    },
    known: {
      zh: '据问题页记录，Hercher 已对不超过 $2^{50}$ 的奇数进行了计算检验。',
      en: 'The problem page reports a computational check by Hercher for odd integers up to $2^{50}$.',
    },
    gap: {
      zh: '有限范围的检验不能排除任意大的例外奇数。',
      en: 'Finite verification cannot rule out arbitrarily large exceptional odd integers.',
    },
    direction: {
      zh: '按 $2$ 在奇素数平方模下的乘法阶分类，估计被各平方因子覆盖的候选指数集合。',
      en: 'Group odd prime squares by the multiplicative order of two and estimate the exponent sets they exclude.',
    },
  },
  {
    ...erdos(25),
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '逐步启用同余类后的对数密度', en: 'Logarithmic density with delayed congruence exclusions' },
    statement: {
      zh: '给定严格递增的正整数 $m_i$ 和任意整数 $a_i$。从正整数中删去对某个 $i$ 满足 $n\\ge m_i$ 且 $n\\equiv a_i\\pmod{m_i}$ 的 $n$，余集为 $A$。极限 $\\lim_{x\\to\\infty}\\sum_{n\\in A,n\\le x}n^{-1}/\\log x$ 是否总存在？',
      en: 'Given strictly increasing positive moduli $m_i$ and residues $a_i$, remove each positive $n$ satisfying $n\\ge m_i$ and $n\\equiv a_i\\pmod{m_i}$ for some $i$. For the remainder $A$, must $\\lim_{x\\to\\infty}\\sum_{n\\in A,n\\le x}n^{-1}/\\log x$ exist?',
    },
    known: {
      zh: '只用有限个模数时，余集最终周期。若 $\\sum_i1/m_i$ 收敛，尾部的覆盖比例可由倒数尾和的常数倍控制。',
      en: 'Finite truncations are eventually periodic. For summable reciprocal moduli the tail coverage is bounded by a constant times the reciprocal tail.',
    },
    gap: {
      zh: '模数倒数和发散时，逐项周期性不足以保证全局对数密度存在。',
      en: 'With divergent reciprocal sum, periodicity of truncations alone does not give a logarithmic density.',
    },
    direction: {
      zh: '按模数所在的倍增区间估计新删去的调和质量，分离同余类高度重叠与近乎不交的情形。',
      en: 'Estimate newly removed harmonic mass in dyadic modulus ranges, separating strong overlap from near disjointness.',
    },
  },
  {
    ...erdos(51),
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '欧拉函数最小原像的相对大小', en: 'Relative size of the least inverse totient' },
    statement: {
      zh: '对欧拉函数 $\\varphi$ 的每个正整数值 $a$，令 $m(a)=\\min\\{n:\\varphi(n)=a\\}$。是否存在趋于无穷的值序列 $a_j$ 使 $m(a_j)/a_j\\to\\infty$？',
      en: 'For each positive value $a$ attained by Euler’s totient, write $m(a)=\\min\\{n:\\varphi(n)=a\\}$. Are there values $a_j\\to\\infty$ with $m(a_j)/a_j\\to\\infty$?',
    },
    known: {
      zh: '公式 $n/\\varphi(n)=\\prod_{p\\mid n}p/(p-1)$ 说明取连续小素数的乘积可使一般原像的比值无界。',
      en: 'The identity $n/\\varphi(n)=\\prod_{p\\mid n}p/(p-1)$ gives unbounded ratios for arbitrary preimages by taking primorials.',
    },
    gap: {
      zh: '同一个函数值可能有远小得多的原像，必须同时排除它们。',
      en: 'A single totient may have much smaller preimages, all of which must be excluded.',
    },
    direction: {
      zh: '利用原像素因子满足 $p-1\\mid a$，分析哪些函数值能强迫每个原像包含一组指定小素数。',
      en: 'Use the condition $p-1\\mid a$ on prime factors of preimages to force prescribed small primes in every preimage.',
    },
  },
  {
    ...erdos(203),
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '双指数 Sierpiński 型覆盖问题', en: 'A two-exponent Sierpiński-type covering problem' },
    statement: {
      zh: '是否存在与 $6$ 互素的正整数 $m$，使 $m2^k3^\\ell+1$ 对所有整数 $k,\\ell\\ge0$ 均为合数？',
      en: 'Is there a positive integer $m$ coprime to six such that $m2^k3^\\ell+1$ is composite for all integers $k,\\ell\\ge0$?',
    },
    known: {
      zh: '只要求 $\\ell=0$ 时，经典 Sierpiński 数可用有限覆盖同余构造。',
      en: 'For the single row $\\ell=0$, classical Sierpiński numbers can be obtained using finite congruence coverings.',
    },
    gap: {
      zh: '同一个系数能否在整个非负指数格点上排除素数？',
      en: 'Can one coefficient exclude primes throughout the nonnegative exponent lattice?',
    },
    direction: {
      zh: '按 $2,3$ 模辅助素数生成的子群，把整除条件写为指数格点中的陪集覆盖。',
      en: 'Use subgroups generated by two and three modulo auxiliary primes to express divisibility as coset coverings of the exponent lattice.',
    },
  },
  {
    ...erdos(208),
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '相邻无平方因子数的最大间距', en: 'Gaps between consecutive squarefree numbers' },
    statement: {
      zh: '将无平方因子正整数依次记为 $s_1<s_2<\\cdots$。对每个固定 $\\varepsilon>0$，是否总有 $s_{n+1}-s_n=O_\\varepsilon(s_n^\\varepsilon)$？',
      en: 'List the positive squarefree integers as $s_1<s_2<\\cdots$. For every fixed $\\varepsilon>0$, is $s_{n+1}-s_n=O_\\varepsilon(s_n^\\varepsilon)$?',
    },
    known: {
      zh: '给区间中每个偏移指定不同的素数平方，再用中国剩余定理，可产生任意长的无平方因子数空档。',
      en: 'Assigning a different prime square to each offset and applying the Chinese remainder theorem gives arbitrarily long gaps.',
    },
    gap: {
      zh: '空档虽无界，但能否保证其长度小于起点的任意固定正幂？',
      en: 'Although gaps are unbounded, must they stay below every fixed positive power of their starting point eventually?',
    },
    direction: {
      zh: '先筛去小素数平方，再估计同一短区间内具有大平方因子的剩余整数数量。',
      en: 'Sieve by small prime squares, then control the remaining integers divisible by large squares in a single short interval.',
    },
  },
  {
    ...erdos(68),
    field: 'irrationality',
    checked: '2026-12-14',
    title: { zh: '阶乘减一级数的无理性', en: 'Irrationality of the factorial-minus-one series' },
    statement: {
      zh: '常数 $\\sum_{n=2}^{\\infty}1/(n!-1)$ 是否为无理数？',
      en: 'Is the constant $\\sum_{n=2}^{\\infty}1/(n!-1)$ irrational?',
    },
    known: {
      zh: '几何展开给出 $\\sum_{k\\ge1}\\sum_{n\\ge2}(n!)^{-k}$。其中 $k=1$ 的一层等于 $e-2$。',
      en: 'Geometric expansion gives $\\sum_{k\\ge1}\\sum_{n\\ge2}(n!)^{-k}$. Its first layer is $e-2$.',
    },
    gap: {
      zh: '单层的无理性不排除所有高次层相加后的抵消。',
      en: 'Irrationality of one layer does not rule out cancellation by the combined higher layers.',
    },
    direction: {
      zh: '选择随截断位置增长的展开层数，比较清除前段分母后的余项与最近整数的距离。',
      en: 'Vary the number of layers with the cutoff and estimate the distance to integers after clearing initial denominators.',
    },
  },
  {
    ...erdos(243),
    field: 'irrationality',
    checked: '2026-12-14',
    title: {
      zh: '近平方增长的有理单位分数和的刚性',
      en: 'Rigidity of rational unit-fraction sums with near-square growth',
    },
    statement: {
      zh: '设正整数序列严格递增，$a_{n+1}/a_n^2\\to1$ 且 $\\sum_{n\\ge1}1/a_n\\in\\mathbb Q$。是否从某项起恒有 $a_{n+1}=a_n^2-a_n+1$？',
      en: 'Suppose positive integers increase strictly, $a_{n+1}/a_n^2\\to1$, and $\\sum_{n\\ge1}1/a_n\\in\\mathbb Q$. Must $a_{n+1}=a_n^2-a_n+1$ hold eventually?',
    },
    known: {
      zh: '若递推最终成立，则 $1/a_n=1/(a_n-1)-1/(a_{n+1}-1)$，尾和望远镜消去，确为有理数。',
      en: 'The proposed recurrence implies $1/a_n=1/(a_n-1)-1/(a_{n+1}-1)$ eventually, so the tail telescopes to a rational number.',
    },
    gap: {
      zh: '充分性直接成立，难点是有理性是否强迫尾部严格满足递推。',
      en: 'The challenge is necessity: does rationality force the exact recurrence in the tail?',
    },
    direction: {
      zh: '将递推偏差写进望远镜余项，比较其符号变化与部分和最小公分母的增长。',
      en: 'Express recurrence defects as errors in telescoping and compare their sign changes with growth of common denominators.',
    },
  },
  {
    ...erdos(247),
    field: 'irrationality',
    checked: '2026-12-15',
    parent: {
      id: 'binary-balance',
      kind: 'weaker',
      explanation: {
        zh: '该展开有无穷多个 1，且 $a_n/n$ 无界，故不可能最终周期，所给数无理。若它是代数数，频率猜想将给出 $n/a_n\\to1/2$，因为前 $a_n$ 位恰有 $n$ 个 1。这与 $\\limsup a_n/n=\\infty$ 矛盾。',
        en: 'Infinitely many ones and unbounded $a_n/n$ rule out eventual periodicity, hence the number is irrational. If algebraic, it would satisfy $n/a_n\\to1/2$ since exactly $n$ ones occur in the first $a_n$ bits. This contradicts $\\limsup a_n/n=\\infty$.',
      },
    },
    title: { zh: '二进制展开中稀疏非零位与超越性', en: 'Sparse nonzero binary digits and transcendence' },
    statement: {
      zh: '令 $a_1<a_2<\\cdots$ 为正整数且 $\\limsup a_n/n=\\infty$。数 $\\sum_{n\\ge1}2^{-a_n}$ 是否必为超越数？',
      en: 'Let $a_1<a_2<\\cdots$ be positive integers with $\\limsup a_n/n=\\infty$. Must $\\sum_{n\\ge1}2^{-a_n}$ be transcendental?',
    },
    known: {
      zh: '假设排除了最终周期的二进制展开，故该数无理。若每个 $t\\ge1$ 都有 $\\limsup a_n/n^t=\\infty$，Erdős 已证超越性。',
      en: 'The hypothesis rules out eventual periodicity, giving irrationality. Erdős proved transcendence under the stronger condition $\\limsup a_n/n^t=\\infty$ for every $t\\ge1$.',
    },
    gap: {
      zh: '仅在部分尺度上非零位比例趋零，能否排除所有代数无理数？',
      en: 'Does vanishing digit density along a subsequence already exclude algebraic irrationals?',
    },
    direction: {
      zh: '区分少数极长空档与大量中等空档，分别考察有理逼近质量及多项式关系中的二进制进位。',
      en: 'Separate rare long gaps from many moderate ones, comparing rational approximation quality and binary carries in polynomial relations.',
    },
  },
];

export function parentProblem(problem: OpenProblem) {
  return problem.parent && openProblems.find(item => item.id === problem.parent?.id);
}

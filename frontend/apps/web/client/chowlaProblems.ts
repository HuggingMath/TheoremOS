import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const twoPoint: Milestone = {
  arxiv: '2610.16394',
  posted: '2026-10',
  authors: 'B. Wang & S. Yi',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: '预印本定理 1.2 研究两个非比例一次式上的素因子总数。取测试函数 $(-1)^{u+v}$，再用素数定理，就得到 Liouville 函数的二点普通平均抵消。平移求和变量可避开零常数项。',
    en: 'Theorem 1.2 of the preprint concerns prime factor counts on two nonproportional linear forms. Testing with $(-1)^{u+v}$ and using the prime number theorem gives two-point cancellation for ordinary Liouville averages. Shifting the summation variable avoids zero constant terms.',
  },
};

const oddOrders: Milestone = {
  arxiv: '1710.02112',
  posted: '2017-10',
  authors: 'T. Tao & J. Teräväinen',
  status: 'published',
  kind: 'weaker',
  summary: {
    zh: '作者给出奇数阶对数平均 Chowla 猜想的另一证明。对位移 $0,1,2$，这给出以 $1/n$ 加权的三点抵消，尚不能去掉权重。',
    en: 'The authors give another proof of logarithmically averaged Chowla in odd orders. For shifts $0,1,2$ this gives three-point cancellation with weights $1/n$ and leaves removal of those weights open.',
  },
};

const rigidity: Milestone = {
  arxiv: '2608.26976',
  posted: '2026-08',
  authors: 'Y. Chang, J. Wang & J. Zhou',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: '预印本在相对旋转向量的 $(C,\\delta)$ 偏差条件下，对二维环面上一类 Hölder 连续、超 Liouville 型的无理伪旋转建立定量刚性，并由此推出 Möbius 正交性。',
    en: 'Under a $(C,\\delta)$ deviation condition relative to the rotation vector, the preprint establishes quantitative rigidity for Hölder continuous super-Liouvillean irrational pseudo-rotations of the two-torus and deduces Möbius disjointness for this class.',
  },
};

const equivalence: Milestone = {
  arxiv: '1605.04628',
  posted: '2016-05',
  authors: 'T. Tao',
  status: 'published',
  kind: 'formulation',
  summary: {
    zh: 'Tao 证明了全阶 Chowla 与 Sarnak 猜想在对数平均下的等价性。这里要求对所有 $2\\le W\\le X$ 且 $W\\to\\infty$ 的区间都成立。等价定理没有证明任一猜想成立。',
    en: 'Tao proves equivalence of the all-orders Chowla and Sarnak conjectures for logarithmic averages over all windows with $2\\le W\\le X$ and $W\\to\\infty$. The equivalence does not establish either conjecture.',
  },
};

const tao = {
  title: 'T. Tao · Equivalence of the Logarithmically Averaged Chowla and Sarnak Conjectures',
  url: paperLink(equivalence),
};
const wangYi = {
  title: 'Wang & Yi · Dynamical generalizations of the two-point Chowla conjecture',
  url: paperLink(twoPoint),
};
const oddSource = {
  title: 'Tao & Teräväinen · Odd order cases of the logarithmically averaged Chowla conjecture',
  url: paperLink(oddOrders),
};

export const binaryMobiusSource = {
  title: 'J. D. Lichtman · Improved bounds for the binary Chowla conjecture',
  url: 'https://arxiv.org/abs/2611.28392',
};

const liouville = {
  zh: '记 $\\lambda(n)=(-1)^{\\Omega(n)}$，其中 $\\Omega(n)$ 按重数计素因子，$\\Omega(1)=0$。',
  en: 'Let $\\lambda(n)=(-1)^{\\Omega(n)}$, where $\\Omega(n)$ counts prime factors with multiplicity and $\\Omega(1)=0$. ',
};
const forms = {
  zh: '固定 $k\\ge1$ 个一次式 $L_i(n)=a_i n+b_i$，整数系数满足 $a_i>0$、$b_i\\ge0$，且 $i\\ne j$ 时 $a_i b_j\\ne a_j b_i$。',
  en: 'Fix $k\\ge1$ forms $L_i(n)=a_i n+b_i$ with integer coefficients $a_i>0$, $b_i\\ge0$ and $a_i b_j\\ne a_j b_i$ for $i\\ne j$. ',
};
const windows = {
  zh: '取 $2\\le W\\le X$，让 $W\\to\\infty$，允许 $W$ 随 $X$ 变化。',
  en: 'Take $2\\le W\\le X$ with $W\\to\\infty$, allowing $W$ to vary with $X$. ',
};

export const chowlaProblems: OpenProblem[] = [
  {
    id: 'chowla',
    field: 'number',
    checked: '2026-12-15',
    title: {
      zh: 'Chowla 猜想：一次式上的 Liouville 相关',
      en: 'Chowla’s conjecture for Liouville correlations on linear forms',
    },
    statement: {
      zh:
        liouville.zh +
        forms.zh +
        '是否对每组这样的固定参数都有\n$$\\sum_{n\\le X}\\prod_{i=1}^k\\lambda(L_i(n))=o(X)?$$',
      en:
        liouville.en +
        forms.en +
        'For every such fixed choice, is\n$$\\sum_{n\\le X}\\prod_{i=1}^k\\lambda(L_i(n))=o(X)?$$',
    },
    known: {
      zh: '对 $L_1(n)=n$，结论等价于素数定理。二点情形已有普通平均结果。若去掉非比例条件，取 $L_1=L_2$ 就使乘积恒为 1。',
      en: 'For $L_1(n)=n$ the assertion is equivalent to the prime number theorem. Two-point results are available for ordinary averages. Without nonproportionality, taking $L_1=L_2$ would make the product identically one.',
    },
    gap: {
      zh: '两两相关抵消不决定高阶乘积。即使只看 $n,n+1,n+2$，也要控制三个位移同时出现时的符号偏差。',
      en: 'Pairwise cancellation does not determine higher moments. Even for $n,n+1,n+2$ one needs to control the joint sign bias of three shifts.',
    },
    direction: {
      zh: '固定一次式组，把指定符号模式的示性函数展开为 $\\prod_i(1+\\varepsilon_i\\lambda(L_i(n)))/2^k$。逐项分离已知的低阶相关和仍需估计的高阶相关。',
      en: 'For a fixed family, expand the indicator of a prescribed sign pattern as $\\prod_i(1+\\varepsilon_i\\lambda(L_i(n)))/2^k$. Separate the known low-order terms from the higher correlations that still require estimates.',
    },
    source: tao,
    references: [wangYi, oddSource],
    timeline: [twoPoint],
  },
  {
    id: 'chowla-three',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: '连续三点的 Liouville 普通平均抵消', en: 'Cancellation in ordinary three-point Liouville averages' },
    parent: {
      id: 'chowla',
      kind: 'special',
      explanation: {
        zh: '取 $k=3$，所有斜率取 1，常数项取 $0,1,2$。任意两个常数项不同，故满足非比例条件。',
        en: 'Take $k=3$, slopes one and intercepts $0,1,2$. Distinct intercepts ensure nonproportionality.',
      },
    },
    statement: {
      zh:
        liouville.zh +
        '令 $c_3(n)=\\lambda(n)\\lambda(n+1)\\lambda(n+2)$。是否有\n$$\\lim_{X\\to\\infty}\\frac1X\\sum_{n\\le X}c_3(n)=0?$$',
      en:
        liouville.en +
        'Put $c_3(n)=\\lambda(n)\\lambda(n+1)\\lambda(n+2)$. Is\n$$\\lim_{X\\to\\infty}\\frac1X\\sum_{n\\le X}c_3(n)=0?$$',
    },
    known: {
      zh: '奇数阶对数平均定理给出 $\\sum_{n\\le X}c_3(n)/n=o(\\log X)$。在普通平均下，三个单项和三个二点项都已有抵消结果。',
      en: 'The odd-order logarithmic theorem gives $\\sum_{n\\le X}c_3(n)/n=o(\\log X)$. For ordinary averages the three singleton and three pair terms already exhibit cancellation.',
    },
    gap: {
      zh: '末段 $(X/2,X]$ 占普通平均约一半的权重，在归一化对数平均中却只占 $O(1/\\log X)$。后一种估计允许个别末段仍有显著偏差。',
      en: 'The interval $(X/2,X]$ carries about half the ordinary weight but only $O(1/\\log X)$ of the normalized logarithmic weight. The latter estimate permits substantial bias on individual terminal intervals.',
    },
    direction: {
      zh: '研究三个符号全为正的自然密度。展开示性函数并代入低阶抵消，得到该模式频率为 $1/8$ 与所求三点抵消等价。',
      en: 'Study the natural density of the all-positive triple. Expanding its indicator and using lower-order cancellation makes frequency $1/8$ equivalent to the desired three-point cancellation.',
    },
    source: oddSource,
    references: [tao, wangYi],
    timeline: [oddOrders],
  },
  {
    id: 'chowla-four',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: '连续四点的 Liouville 普通平均抵消', en: 'Cancellation in ordinary four-point Liouville averages' },
    parent: {
      id: 'chowla',
      kind: 'special',
      explanation: {
        zh: '取 $L_i(n)=n+i-1$，$1\\le i\\le4$。四个常数项互异，满足全阶猜想的条件。',
        en: 'Take $L_i(n)=n+i-1$ for $1\\le i\\le4$. The four distinct intercepts satisfy the all-orders hypothesis.',
      },
    },
    statement: {
      zh: liouville.zh + '固定四个连续位置，是否有\n$$\\sum_{n\\le X}\\prod_{j=0}^3\\lambda(n+j)=o(X)?$$',
      en: liouville.en + 'For four consecutive positions, is\n$$\\sum_{n\\le X}\\prod_{j=0}^3\\lambda(n+j)=o(X)?$$',
    },
    known: {
      zh: '置 $u(n)=\\lambda(n)\\lambda(n+1)$，二点结果给出 $u$ 的平均为零。题中的四点乘积则恰为 $u(n)u(n+2)$。',
      en: 'Put $u(n)=\\lambda(n)\\lambda(n+1)$. Two-point cancellation gives mean zero for $u$. The four-point product is exactly $u(n)u(n+2)$.',
    },
    gap: {
      zh: '零均值无法控制间隔 2 的自相关，且 $u$ 不再是乘性函数，不能直接对它套用乘性函数的二点定理。',
      en: 'Mean zero does not control autocorrelation at lag two. The sequence $u$ is not multiplicative, so a two-point theorem for multiplicative functions cannot simply be reapplied to it.',
    },
    direction: {
      zh: '比较相邻两对的乘积同号与异号的计数。若能对每个充分大的 $Y$ 在 $(Y,2Y]$ 上把差控制为 $o(Y)$，分段求和即给出目标。',
      en: 'Compare counts where the two pair products agree and disagree. An $o(Y)$ bound for their difference on $(Y,2Y]$ for all large $Y$ would suffice by dyadic summation.',
    },
    source: tao,
    references: [wangYi, oddSource],
  },
  {
    id: 'sarnak',
    field: 'dynamics',
    checked: '2026-12-15',
    title: {
      zh: 'Sarnak 猜想：Möbius 函数与零熵系统正交',
      en: 'Sarnak’s conjecture on Möbius disjointness for zero-entropy systems',
    },
    parent: {
      id: 'chowla',
      kind: 'weaker',
      explanation: {
        zh: '全阶 Chowla 由经典的 Chowla 推 Sarnak 定理给出 Liouville 正交性。再用 $\\mu(n)=\\sum_{d^2\\mid n}\\mu(d)\\lambda(n/d^2)$，固定 $d$ 时 $T^{d^2}$ 仍为零熵，尾项由 $\\sum_{d>D}d^{-2}$ 控制。',
        en: 'The classical Chowla-to-Sarnak implication gives Liouville orthogonality. Use $\\mu(n)=\\sum_{d^2\\mid n}\\mu(d)\\lambda(n/d^2)$: for fixed $d$, $T^{d^2}$ still has zero entropy, and the tail is controlled by $\\sum_{d>D}d^{-2}$.',
      },
    },
    statement: {
      zh: '设 $T$ 是紧度量空间 $Y$ 上拓扑熵为零的连续自映射。Möbius 函数 $\\mu(n)$ 在有平方素因子时为零，否则等于 $(-1)^{\\Omega(n)}$，$\\Omega$ 按重数计素因子。对每个 $y\\in Y$ 及连续复值函数 $f$，是否有\n$$\\sum_{n\\le X}\\mu(n)f(T^n y)=o(X)?$$',
      en: 'Let $T$ be a continuous self-map of a compact metric space $Y$ with zero topological entropy. The Möbius function $\\mu(n)$ is zero if a prime square divides $n$ and otherwise equals $(-1)^{\\Omega(n)}$, counting prime factors with multiplicity. For every $y\\in Y$ and continuous complex-valued $f$, is\n$$\\sum_{n\\le X}\\mu(n)f(T^n y)=o(X)?$$',
    },
    known: {
      zh: '常值观测归结为素数定理。若轨道周期，则按剩余类拆分即可。定量刚性方法还处理了二维环面上的某些非周期系统。',
      en: 'Constant observables reduce to the prime number theorem. Periodic orbits reduce to residue classes. Quantitative rigidity also handles certain aperiodic systems on the two-torus.',
    },
    gap: {
      zh: '零拓扑熵只保证固定精度下轨道段的覆盖数次指数增长。它没有给出统一的近周期长度，而猜想要求对每个起点成立。',
      en: 'Zero entropy gives subexponential growth of orbit covering numbers at fixed precision. It gives no common approximate period, and the claim concerns every starting point.',
    },
    direction: {
      zh: '对具体系统寻找使 $f(T^{n+q}y)$ 与 $f(T^n y)$ 接近的回归时间 $q$。需同时估计替换误差和相应算术级数上 Möbius 和的误差。',
      en: 'For a specific system seek return times $q$ making $f(T^{n+q}y)$ close to $f(T^n y)$. Control both the replacement error and the Möbius sums on the resulting arithmetic progressions.',
    },
    source: tao,
    references: [
      {
        title:
          'Chang, Wang & Zhou · Quantitative rigidity of pseudo-rotations on the two-torus and Sarnak’s conjecture',
        url: paperLink(rigidity),
      },
    ],
    timeline: [rigidity],
  },
  {
    id: 'chowla-log',
    field: 'dynamics',
    checked: '2026-12-15',
    title: {
      zh: '对数平均下等价的 Chowla 与 Sarnak 猜想',
      en: 'The equivalent logarithmic Chowla and Sarnak conjectures',
    },
    parent: {
      id: 'sarnak',
      kind: 'weaker',
      explanation: {
        zh: '用 $\\lambda(n)=\\sum_{d^2\\mid n}\\mu(n/d^2)$ 和零熵映射 $T^{d^2}$ 先得 Liouville 普通平均正交性。分部求和给出对数平均正交性，再应用 Tao 的等价定理。',
        en: 'Use $\\lambda(n)=\\sum_{d^2\\mid n}\\mu(n/d^2)$ and the zero-entropy maps $T^{d^2}$ to obtain ordinary Liouville orthogonality. Partial summation gives logarithmic orthogonality, then Tao’s equivalence applies.',
      },
    },
    statement: {
      zh:
        liouville.zh +
        forms.zh +
        windows.zh +
        '是否总有\n$$\\sum_{X/W<n\\le X}\\frac1n\\prod_{i=1}^k\\lambda(L_i(n))=o(\\log W)?$$\n等价地，将乘积替换为 $\\lambda(n)f(T^ny)$，要求结论对每个紧度量零拓扑熵系统、连续观测和起点成立。',
      en:
        liouville.en +
        forms.en +
        windows.en +
        'Is it always true that\n$$\\sum_{X/W<n\\le X}\\frac1n\\prod_{i=1}^k\\lambda(L_i(n))=o(\\log W)?$$\nEquivalently, replace the product by $\\lambda(n)f(T^ny)$ and require the estimate for every compact metric system of zero topological entropy, continuous observable and starting point.',
    },
    known: {
      zh: 'Tao 在这一组量词下证明了两个版本互推。二点与奇数阶有抵消结果，偶数阶从四点开始仍需处理。',
      en: 'Tao proved both implications with these quantifiers. The two-point and odd-order cases admit cancellation, leaving even orders starting with four.',
    },
    gap: {
      zh: '仅控制 $W=X$ 时的全程平均，没有控制 $W$ 增长很慢时的误差。只证明固定阶的相关也不足以使用全阶等价定理。',
      en: 'An estimate for the full average $W=X$ alone does not control errors for slowly growing $W$. A single fixed order is also insufficient for the all-orders equivalence.',
    },
    direction: {
      zh: '若存在违反估计的区间列，在每段上以 $1/n$ 为权构造经验测度。研究极限测度中哪些非零相关能被零熵系统的观测检测到。',
      en: 'Along a hypothetical sequence of violating windows, construct empirical measures with weights $1/n$. Ask which nonzero correlations in a limit measure can be detected by zero-entropy observables.',
    },
    source: tao,
    references: [
      oddSource,
      {
        title: 'T. Tao · The logarithmically averaged Chowla and Elliott conjectures for two-point correlations',
        url: 'https://arxiv.org/abs/1509.05422',
      },
    ],
    timeline: [equivalence],
  },
  {
    id: 'chowla-four-log',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: '连续四点的 Liouville 对数平均抵消', en: 'Cancellation in logarithmic four-point Liouville averages' },
    parent: {
      id: 'chowla-log',
      kind: 'special',
      explanation: {
        zh: '在全阶对数平均命题中取 $k=4$、$L_i(n)=n+i-1$，保留 $W$ 的全部取值范围。',
        en: 'Take $k=4$ and $L_i(n)=n+i-1$ in the all-orders logarithmic statement, retaining the full range of $W$.',
      },
    },
    statement: {
      zh:
        liouville.zh +
        windows.zh +
        '令 $c_4(n)=\\prod_{j=0}^3\\lambda(n+j)$。是否有\n$$\\lim_{W\\to\\infty}\\frac1{\\log W}\\sum_{X/W<n\\le X}\\frac{c_4(n)}n=0$$\n且对 $X\\ge W$ 一致成立？',
      en:
        liouville.en +
        windows.en +
        'Put $c_4(n)=\\prod_{j=0}^3\\lambda(n+j)$. Is\n$$\\lim_{W\\to\\infty}\\frac1{\\log W}\\sum_{X/W<n\\le X}\\frac{c_4(n)}n=0$$\nuniformly for $X\\ge W$?',
    },
    known: {
      zh: '四个位移的任意非空真子集只产生一、二、三点相关，对数平均下这些项都有抵消。',
      en: 'Each nonempty proper subset of the four shifts gives a one-, two- or three-point correlation. All these lower-order terms cancel in logarithmic averages.',
    },
    gap: {
      zh: '低阶项消失仍允许一个自由参数：四个符号乘积的平均。奇数阶定理不能决定这个偶数阶参数。',
      en: 'Vanishing lower-order terms still leave one free parameter: the mean product of all four signs. The odd-order theorem does not determine this even-order parameter.',
    },
    direction: {
      zh: '展开连续四个正号的示性函数 $2^{-4}\\prod_{j=0}^3(1+\\lambda(n+j))$。由低阶结果，在相同区间上一致证明该模式的对数频率趋于 $1/16$ 就足够。',
      en: 'Expand the indicator $2^{-4}\\prod_{j=0}^3(1+\\lambda(n+j))$ of four consecutive positive signs. By lower-order results it suffices to prove logarithmic frequency $1/16$ uniformly on the same windows.',
    },
    source: tao,
    references: [oddSource, wangYi],
  },
];

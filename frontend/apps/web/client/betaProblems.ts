import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const recurrence: Milestone = {
  arxiv: 'math/0210423',
  posted: '2002-10',
  authors: 'W. Zudilin',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: 'Zudilin 研究了 Catalan 常数的 Apéry 型二阶递推及其解的整性。清除分母的代价使文中的估计不足以证明无理性，更不能排除高次代数关系。',
    en: 'Zudilin studies an Apéry-type second-order recurrence for Catalan’s constant and integrality properties of its solutions. The cost of clearing denominators prevents these estimates from proving even irrationality, let alone excluding higher-degree relations.',
  },
};

const approximation: Milestone = {
  arxiv: '2609.26354',
  posted: '2026-09',
  authors: 'P. Eskandari',
  status: 'preprint',
  kind: 'bound',
  summary: {
    zh: '定理 1.1 构造显式有理逼近，对充分大的 $n$ 有 $|G-p_n/q_n|\\le q_n^{-0.62}$。这是对特定序列的误差上界，不是对所有有理逼近的下界。',
    en: 'Theorem 1.1 constructs explicit rational approximants satisfying $|G-p_n/q_n|\\le q_n^{-0.62}$ for sufficiently large $n$. This bounds the error of a particular sequence from above, not the errors of all rational approximations from below.',
  },
};

const ratios: Milestone = {
  arxiv: '2511.02843',
  posted: '2025-11',
  authors: 'L. R. Talla Waffo',
  status: 'archive',
  kind: 'formulation',
  summary: {
    zh: '作者提出线性无关性猜想，若成立将推出 $\\beta(2n)/\\pi^{2n}$ 的无理性。文中也讨论奇数点 ζ 值的归一化比值，并未证明两族命题彼此推出。',
    en: 'The author proposes linear independence conjectures that would imply irrationality of $\\beta(2n)/\\pi^{2n}$. Normalized odd zeta values are also discussed, without establishing an implication between the two families.',
  },
};

const catalanSource = {
  title: 'W. Zudilin · A few remarks on linear forms involving Catalan’s constant',
  url: paperLink(recurrence),
};
const motiveSource = {
  title: 'P. Eskandari, V. K. Murty & Y. Nemoto · Mixed motives and linear forms in the Catalan constant',
  url: 'https://arxiv.org/abs/2510.20648',
};
const ratioSource = {
  title: 'L. R. Talla Waffo · Perspectives on the arithmetic nature of the ratios ζ(2n+1)/π²ⁿ⁺¹ and β(2n)/π²ⁿ',
  url: paperLink(ratios),
};
const familySource = {
  title: 'T. Rivoal & W. Zudilin · Diophantine properties of numbers related to Catalan’s constant',
  url: 'https://doi.org/10.1007/s00208-003-0420-2',
};
const sixSource = {
  title: 'W. Zudilin · Arithmetic of Catalan’s constant and its relatives',
  url: 'https://doi.org/10.1007/s12188-019-00203-w',
};
const beta = {
  zh: '对实数 $s>1$，令 $\\beta(s)=\\sum_{j\\ge0}(-1)^j/(2j+1)^s$。',
  en: 'For real $s>1$, write $\\beta(s)=\\sum_{j\\ge0}(-1)^j/(2j+1)^s$. ',
};

export const betaProblems: OpenProblem[] = [
  {
    id: 'catalan-pi',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'π 与 Catalan 常数的代数独立性', en: 'Algebraic independence of π and Catalan’s constant' },
    statement: {
      zh: `${beta.zh}记 Catalan 常数为 $G=\\beta(2)$。是否对一切非零多项式 $P\\in\\mathbb Q[X,Y]$ 都有 $P(\\pi,G)\\ne0$？`,
      en: `${beta.en}Let $G=\\beta(2)$ be Catalan’s constant. Does $P(\\pi,G)\\ne0$ hold for every nonzero polynomial $P\\in\\mathbb Q[X,Y]$?`,
    },
    known: {
      zh: '$\\pi$ 超越。Eskandari、Murty 与 Nemoto 构造了以 $G$ 为周期的二维混合动机，由此得到关于 $1,G$ 的线性形式。',
      en: '$\\pi$ is transcendental. Eskandari, Murty and Nemoto construct a two-dimensional mixed motive with $G$ as a period, yielding linear forms in $1,G$.',
    },
    gap: {
      zh: '只排除关于 $G$ 的有理系数多项式还不够。这里的目标等价于证明 $G$ 在 $\\mathbb Q(\\pi)$ 上超越。',
      en: 'Excluding rational polynomials in $G$ alone would not suffice. The target is equivalent to transcendence of $G$ over $\\mathbb Q(\\pi)$.',
    },
    direction: {
      zh: '先给 $\\pi$ 赋权 1、$G$ 赋权 2。同权单项式的关系除以相应的 $\\pi$ 幂后，化为 $G/\\pi^2$ 的多项式关系。不同权之间的抵消需要另行处理。',
      en: 'Assign weights 1 to $\\pi$ and 2 to $G$. Dividing a relation of a single weight by the corresponding power of $\\pi$ gives a polynomial relation in $G/\\pi^2$. Cancellations across weights require a separate argument.',
    },
    source: motiveSource,
    references: [ratioSource, catalanSource],
  },
  {
    id: 'catalan-transcendence',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'Catalan 常数的超越性', en: 'Transcendence of Catalan’s constant' },
    parent: {
      id: 'catalan-pi',
      kind: 'weaker',
      explanation: {
        zh: '若 $G$ 是代数数，取它的最小多项式 $m$，则非零二元多项式 $P(X,Y)=m(Y)$ 在 $(\\pi,G)$ 处消失。',
        en: 'If $G$ were algebraic with minimal polynomial $m$, then the nonzero bivariate polynomial $P(X,Y)=m(Y)$ would vanish at $(\\pi,G)$.',
      },
    },
    statement: {
      zh: '令 $G=\\sum_{j\\ge0}(-1)^j/(2j+1)^2$。对每个整数 $d\\ge1$，数 $1,G,\\ldots,G^d$ 是否在 $\\mathbb Q$ 上线性无关？',
      en: 'Let $G=\\sum_{j\\ge0}(-1)^j/(2j+1)^2$. For every integer $d\\ge1$, are $1,G,\\ldots,G^d$ linearly independent over $\\mathbb Q$?',
    },
    known: {
      zh: '已有利用超几何级数、递推关系和周期积分构造的有理逼近。无理性对应 $d=1$，即使解决这一情形，也没有排除二次及更高次的代数数。',
      en: 'Rational approximants have been constructed using hypergeometric series, recurrences and period integrals. Irrationality corresponds to $d=1$; even resolving that case would not exclude algebraic numbers of degree two or higher.',
    },
    gap: {
      zh: '将一次形式相乘会同时放大系数和公分母。原有误差界不足以保证清除分母后的高次形式仍然足够小且非零。',
      en: 'Multiplying linear forms increases both coefficient sizes and common denominators. Existing error estimates alone do not ensure sufficiently small nonzero higher-degree forms after clearing denominators.',
    },
    direction: {
      zh: '先固定 $d=2$，比较三个乘积形式在基底候选 $1,G,G^2$ 下的系数行列式与公分母增长，分别检验非退化性和衰减率。',
      en: 'Fix $d=2$ and compare the coefficient determinant of three product forms in the candidate basis $1,G,G^2$ with denominator growth. Test nondegeneracy and decay separately.',
    },
    source: catalanSource,
    references: [
      motiveSource,
      { title: 'P. Eskandari · Improved rational approximations to Catalan’s constant', url: paperLink(approximation) },
    ],
    timeline: [recurrence, approximation],
  },
  {
    id: 'even-beta-ratios',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '所有正偶数点归一化 β 值的无理性', en: 'Irrationality of every normalized even beta value' },
    statement: {
      zh: `${beta.zh}对每个整数 $n\\ge1$，是否都有 $\\beta(2n)/\\pi^{2n}\\notin\\mathbb Q$？`,
      en: `${beta.en}Is $\\beta(2n)/\\pi^{2n}\\notin\\mathbb Q$ for every integer $n\\ge1$?`,
    },
    known: {
      zh: '正奇数点的情形恰好相反：$\\beta(2n+1)$ 是 $\\pi^{2n+1}$ 的有理数倍，例如 $\\beta(3)=\\pi^3/32$。',
      en: 'Odd arguments behave differently: $\\beta(2n+1)$ is a rational multiple of $\\pi^{2n+1}$, for example $\\beta(3)=\\pi^3/32$.',
    },
    gap: {
      zh: '即使某个 $\\beta(2n)$ 是超越数，也可能等于非零有理数乘以 $\\pi^{2n}$。需要控制两个数之间的关系。',
      en: 'Even a transcendental $\\beta(2n)$ could equal a nonzero rational multiple of $\\pi^{2n}$. A relation between two numbers must be ruled out.',
    },
    direction: {
      zh: '把级数按模 4 的两个奇剩余类拆开。两类和的和是 $(1-2^{-2n})\\zeta(2n)$，差是 $\\beta(2n)$。可转而研究这两个正级数的比值。',
      en: 'Split the series into the two odd residue classes modulo 4. The sum of the two positive series is $(1-2^{-2n})\\zeta(2n)$ and their difference is $\\beta(2n)$. Study the ratio of those two series instead.',
    },
    source: ratioSource,
    references: [familySource],
    timeline: [ratios],
  },
  {
    id: 'catalan-ratio',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '归一化 Catalan 常数 G/π² 的无理性', en: 'Irrationality of the normalized Catalan constant G/π²' },
    parent: {
      id: 'even-beta-ratios',
      kind: 'special',
      explanation: {
        zh: '在全体正偶数点的归一化命题中取 $n=1$，利用 $\\beta(2)=G$ 即得。',
        en: 'Set $n=1$ in the normalized statement for all positive even arguments and use $\\beta(2)=G$.',
      },
    },
    statement: {
      zh: '对 $G=\\sum_{j\\ge0}(-1)^j/(2j+1)^2$，能否排除整数 $a,b$ 满足 $b\\ne0$ 且 $bG=a\\pi^2$？',
      en: 'For $G=\\sum_{j\\ge0}(-1)^j/(2j+1)^2$, can integers $a,b$ with $b\\ne0$ and $bG=a\\pi^2$ be ruled out?',
    },
    known: {
      zh: '记 $A=\\sum_{k\\ge0}(4k+1)^{-2}$、$B=\\sum_{k\\ge0}(4k+3)^{-2}$。则 $A-B=G$，而 $A+B=\\pi^2/8$。因此所求等价于 $A/B$ 无理。',
      en: 'Put $A=\\sum_{k\\ge0}(4k+1)^{-2}$ and $B=\\sum_{k\\ge0}(4k+3)^{-2}$. Then $A-B=G$ and $A+B=\\pi^2/8$. The question is therefore equivalent to irrationality of $A/B$.',
    },
    gap: {
      zh: '有理数逼近 $G$ 的误差估计不控制 $G$ 与 $\\pi^2$ 的同步逼近。两者分别无理也不保证比值无理。',
      en: 'Error bounds for rational approximations to $G$ do not control simultaneous approximation to $G$ and $\\pi^2$. Two irrational numbers can have a rational ratio.',
    },
    direction: {
      zh: '寻找整系数形式 $u_k A+v_k B$，使其非零且趋于零。若 $A/B=p/q$ 为有理数，每个非零形式的绝对值至少为 $B/|q|$。',
      en: 'Seek nonzero forms $u_k A+v_k B$ with integer coefficients tending in value to zero. If $A/B=p/q$ were rational, every nonzero form would have absolute value at least $B/|q|$.',
    },
    source: ratioSource,
    references: [catalanSource],
  },
  {
    id: 'even-beta-linear',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '1 与正偶数点 β 值的有理线性无关性', en: 'Rational linear independence of 1 and even beta values' },
    statement: {
      zh: `${beta.zh}对每个整数 $m\\ge1$，数 $1,\\beta(2),\\beta(4),\\ldots,\\beta(2m)$ 是否在 $\\mathbb Q$ 上线性无关？`,
      en: `${beta.en}Are $1,\\beta(2),\\beta(4),\\ldots,\\beta(2m)$ linearly independent over $\\mathbb Q$ for every integer $m\\ge1$?`,
    },
    known: {
      zh: 'Rivoal 与 Zudilin 证明这些值张成的有理向量空间的维数随 $m$ 无界增长。满维则要求每个截点都达到 $m+1$。',
      en: 'Rivoal and Zudilin showed that the rational span has unbounded dimension as $m$ increases. Full dimension would require $m+1$ at every cutoff.',
    },
    gap: {
      zh: '即便所有单项都无理，也可能有涉及两个以上数值和常数项的有理线性关系。',
      en: 'Even if each entry separately is irrational, there could still be rational linear relations involving several values and the constant term.',
    },
    direction: {
      zh: '先考察 $1,\\beta(2),\\beta(4)$。在消去更高权数值时跟踪系数矩阵的秩，并比较所得形式的衰减与整化代价。',
      en: 'Begin with $1,\\beta(2),\\beta(4)$. Track coefficient rank during elimination of higher weights and compare decay of the resulting forms with the cost of clearing denominators.',
    },
    source: familySource,
    references: [sixSource, catalanSource],
  },
  {
    id: 'even-beta-irrational',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '每个正偶数点的 β 值都无理', en: 'Irrationality of every even beta value' },
    parent: {
      id: 'even-beta-linear',
      kind: 'weaker',
      explanation: {
        zh: '若 $\\beta(2n)=a/b$，则 $b\\beta(2n)-a=0$ 给出了包含 1 的非平凡有理线性关系。',
        en: 'If $\\beta(2n)=a/b$, then $b\\beta(2n)-a=0$ gives a nontrivial rational linear relation involving 1.',
      },
    },
    statement: {
      zh: `${beta.zh}是否对每个整数 $n\\ge1$ 都有 $\\beta(2n)\\notin\\mathbb Q$？这里不除以 $\\pi^{2n}$。`,
      en: `${beta.en}Is $\\beta(2n)\\notin\\mathbb Q$ for every integer $n\\ge1$? No division by $\\pi^{2n}$ is made here.`,
    },
    known: {
      zh: 'Zudilin 证明 $\\beta(2),\\beta(4),\\ldots,\\beta(12)$ 六个数中至少有一个无理。这一定理没有指定下标。',
      en: 'Zudilin proved that at least one of the six numbers $\\beta(2),\\beta(4),\\ldots,\\beta(12)$ is irrational. That theorem does not specify an index.',
    },
    gap: {
      zh: '问题要求对任意预先给定的指标得出结论。一个有限集合内的存在性结论或无穷多个指标的无理性都达不到这一要求。',
      en: 'The conclusion must hold for any prescribed index. Neither existence in a finite set nor irrationality at infinitely many indices gives this.',
    },
    direction: {
      zh: '固定一个指标，研究能否在超几何构造中保留它的系数而消去其余各项。还需排除所得形式在所有充分大的参数处消失。',
      en: 'Fix an index and try to preserve its coefficient in a hypergeometric construction while eliminating all other values. One must also exclude eventual vanishing of the resulting forms.',
    },
    source: sixSource,
    references: [familySource],
  },
];

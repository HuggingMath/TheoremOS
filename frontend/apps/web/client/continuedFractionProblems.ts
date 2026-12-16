import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const statistics = {
  arxiv: '2208.14359',
  posted: '2022-08',
  authors: 'P. Sibbertsen, T. Lampert, K. Müller & M. Taktikos',
  status: 'archive',
  kind: 'formulation',
} as const;

const frequencies: Milestone = {
  ...statistics,
  summary: {
    zh: '作者研究高次实代数数的部分商是否服从 Gauss–Kuzmin 分布，用相对熵比较有限样本与理论分布。有限前缀中的偏差无法判定极限。',
    en: 'The authors ask whether partial quotients of higher-degree real algebraic numbers follow the Gauss–Kuzmin distribution. They compare finite samples with the predicted law via relative entropy. Deviations on finite prefixes do not decide convergence.',
  },
};

const geometricMean: Milestone = {
  ...statistics,
  summary: {
    zh: '文章把部分商几何平均是否趋于 Khinchin 常数列为独立的极限问题。作者认为现有数值证据不足以判断这一极限。',
    en: 'The paper treats convergence of the geometric mean of the digits to Khinchin’s constant as a separate limit question. The authors find the numerical evidence inconclusive.',
  },
};

const automata: Milestone = {
  arxiv: '1012.1709',
  posted: '2010-12',
  authors: 'Y. Bugeaud',
  status: 'published',
  kind: 'weaker',
  summary: {
    zh: '定理 1.2 排除了由有限自动机读取下标并输出部分商的情形。有限字母表上的序列仍可能不是自动序列，因此还没有排除所有有界序列。',
    en: 'Theorem 1.2 rules out a finite automaton reading an index and outputting the corresponding partial quotient. A sequence over a finite alphabet need not be automatic, so this does not rule out all bounded sequences.',
  },
};

const cubicEstimate: Milestone = {
  arxiv: '2603.00571',
  posted: '2026-03',
  authors: 'K. Müller',
  status: 'preprint',
  kind: 'bound',
  summary: {
    zh: '预印本第 2 版对三次根式给出误差界：当收敛分母 $q_n\\ge2$ 时，下一完全商与 $3p_n^2/(d_n q_n)$ 的差的绝对值小于 1。此处 $d_n=|p_n^3-2q_n^3|$ 对应于 2 的立方根。',
    en: 'Version 2 bounds the error for cubic radicals: when the convergent denominator $q_n\\ge2$, the next complete quotient differs from $3p_n^2/(d_n q_n)$ by less than one. Here $d_n=|p_n^3-2q_n^3|$ for the cube root of two.',
  },
};

const statisticalSource = {
  title: 'Sibbertsen, Lampert, Müller & Taktikos · Do algebraic numbers follow Khinchin’s Law?',
  url: paperLink(frequencies),
};
const automataSource = {
  title: 'Y. Bugeaud · Automatic continued fractions are transcendental or quadratic',
  url: paperLink(automata),
};
const complexitySource = {
  title: 'Adamczewski & Bugeaud · On the complexity of algebraic numbers, II. Continued fractions',
  url: 'https://arxiv.org/abs/math/0511677',
};

const expansion = {
  zh: '设 $x=[a_0;a_1,a_2,\\ldots]$ 为次数至少为 3 的实代数数的正规连分数展开。',
  en: 'Let $x=[a_0;a_1,a_2,\\ldots]$ be the regular continued fraction of a real algebraic number of degree at least three. ',
};

export const continuedFractionProblems: OpenProblem[] = [
  {
    id: 'cf-normality',
    field: 'approximation',
    checked: '2026-12-15',
    title: {
      zh: '高次实代数数的连分数正规性',
      en: 'Continued fraction normality of higher-degree real algebraic numbers',
    },
    statement: {
      zh:
        expansion.zh +
        '对每个有限正整数词 $w$，令 $I_w$ 为 $(0,1)$ 中连分数以 $[0;w,\\ldots]$ 开始的无理数集。以 $1\\le j\\le N$ 为起点出现 $w$ 的次数除以 $N$，是否总趋于\n$$\\mu(I_w)=\\frac{1}{\\log 2}\\int_{I_w}\\frac{dt}{1+t}?$$\n允许各次出现重叠。',
      en:
        expansion.en +
        'For a finite word $w$ of positive integers let $I_w$ consist of irrationals in $(0,1)$ starting with $[0;w,\\ldots]$. Does the number of occurrences of $w$ starting at positions $1\\le j\\le N$, divided by $N$, always tend to\n$$\\mu(I_w)=\\frac{1}{\\log 2}\\int_{I_w}\\frac{dt}{1+t}?$$\nOverlaps count.',
    },
    known: {
      zh: 'Gauss 映射 $T(t)=1/t-\\lfloor1/t\\rfloor$ 对 $\\mu$ 遍历。对可数多个柱集同时应用遍历定理，可得 Lebesgue 几乎处处的结论。',
      en: 'The Gauss map $T(t)=1/t-\\lfloor1/t\\rfloor$ is ergodic for $\\mu$. Applying the ergodic theorem simultaneously to the countably many cylinders gives the result for Lebesgue almost every real number.',
    },
    gap: {
      zh: '实代数数集可数，几乎处处的结论允许它全部落入例外集。单个部分商的边际分布也没有给出相邻部分商的联合分布。',
      en: 'The real algebraic numbers form a countable set and could all lie in the exceptional set of a metric theorem. Single-digit marginals also leave the joint distribution of consecutive digits undetermined.',
    },
    direction: {
      zh: '先比较词 $(1,1)$ 的实测频率与 $\\mu(I_{(1,1)})$。这个柱集的端点为 $1/2$ 和 $2/3$，预测值是 $\\log_2(10/9)$，不能把两个单项概率直接相乘。',
      en: 'Start with the block $(1,1)$. Its cylinder has endpoints $1/2$ and $2/3$, giving the prediction $\\log_2(10/9)$ rather than the product of two single-digit probabilities.',
    },
    source: statisticalSource,
    references: [complexitySource],
  },
  {
    id: 'cf-gauss-kuzmin',
    field: 'approximation',
    checked: '2026-12-15',
    title: {
      zh: '高次实代数数的 Gauss–Kuzmin 单项频率',
      en: 'Gauss–Kuzmin digit frequencies for higher-degree real algebraic numbers',
    },
    parent: {
      id: 'cf-normality',
      kind: 'weaker',
      explanation: {
        zh: '取长度为 1 的词 $(k)$。在 $1/(k+1)$ 到 $1/k$ 之间积分 Gauss 密度，正好得到第 $k$ 项的预测频率。',
        en: 'Take the one-letter word $(k)$. Integrating the Gauss density from $1/(k+1)$ to $1/k$ gives exactly the predicted frequency of digit $k$.',
      },
    },
    statement: {
      zh:
        expansion.zh +
        '令 $F_N(k)=\\#\\{1\\le n\\le N:a_n=k\\}/N$。是否对每个固定整数 $k\\ge1$ 都有\n$$\\lim_{N\\to\\infty} F_N(k)=\\log_2\\frac{(k+1)^2}{k(k+2)}?$$',
      en:
        expansion.en +
        'Set $F_N(k)=\\#\\{1\\le n\\le N:a_n=k\\}/N$. For every fixed integer $k\\ge1$, is\n$$\\lim_{N\\to\\infty} F_N(k)=\\log_2\\frac{(k+1)^2}{k(k+2)}?$$',
    },
    known: {
      zh: '在 Gauss 不变测度下，每个部分商取值 $k$ 的概率就是右端。遍历性给出几乎处处的频率定理。',
      en: 'Under the invariant Gauss measure the probability of digit $k$ is the expression on the right. Ergodicity gives the corresponding almost-everywhere frequency theorem.',
    },
    gap: {
      zh: '即使能证明每个正整数都出现无穷多次，也没有确定其渐近频率。有限样本的拟合程度无法排除缓慢收敛。',
      en: 'Even infinitely many occurrences of each positive integer would not determine its limiting frequency. A finite goodness-of-fit test cannot rule out slow convergence.',
    },
    direction: {
      zh: '固定 $K$，考察 $a_n\\ge K$ 的频率是否趋于 $\\log_2(1+1/K)$。这是对前 $K-1$ 项取补得到的尾概率，相邻两项尾概率之差又恢复单项公式。',
      en: 'For fixed $K$, test whether the frequency of $a_n\\ge K$ tends to $\\log_2(1+1/K)$. This tail probability complements the first $K-1$ terms. Differencing successive tails recovers the digit formula.',
    },
    source: statisticalSource,
    references: [automataSource],
    timeline: [frequencies],
  },
  {
    id: 'cf-unbounded',
    field: 'approximation',
    checked: '2026-12-15',
    title: {
      zh: '高次实代数数的部分商无界猜想',
      en: 'Unbounded partial quotients for higher-degree real algebraic numbers',
    },
    parent: {
      id: 'cf-gauss-kuzmin',
      kind: 'weaker',
      explanation: {
        zh: '每个固定正整数 $k$ 的预测频率严格为正。若频率公式成立，则任意大的整数都作为部分商出现。',
        en: 'The predicted frequency is strictly positive for every fixed positive integer $k$. The frequency law would therefore force arbitrarily large digits to occur.',
      },
    },
    statement: {
      zh:
        expansion.zh +
        '是否对每个这样的 $x$ 都有 $\\sup_{n\\ge1}a_n=\\infty$？等价地，记 $\\|t\\|$ 为到最近整数的距离，是否有\n$$\\inf_{q\\in\\mathbb Z_{>0}} q\\|qx\\|=0?$$',
      en:
        expansion.en +
        'Must $\\sup_{n\\ge1}a_n=\\infty$ for every such $x$? Equivalently, writing $\\|t\\|$ for distance to the nearest integer, is\n$$\\inf_{q\\in\\mathbb Z_{>0}} q\\|qx\\|=0?$$',
    },
    known: {
      zh: 'Lagrange 定理排除了最终周期的展开。Bugeaud 进一步排除了自动序列，包括某些非周期且部分商有界的展开。',
      en: 'Lagrange’s theorem excludes ultimately periodic expansions. Bugeaud also excludes automatic sequences, including some nonperiodic expansions with bounded digits.',
    },
    gap: {
      zh: 'Roth 定理限制了过好的有理逼近。这里却需要构造分母任意大的逼近，使 $q^2|x-p/q|$ 任意小，不要求它按 $q$ 的某个负幂衰减。',
      en: 'Roth’s theorem limits exceptionally good rational approximations. Here one needs arbitrarily large denominators for which $q^2|x-p/q|$ is arbitrarily small, without asking for decay by any fixed negative power of $q$.',
    },
    direction: {
      zh: '假设部分商全在 $\\{1,\\ldots,M\\}$ 中，研究代数方程对允许出现的长词施加的限制。仅排除低复杂度词还不足以推出矛盾。',
      en: 'Assume all digits lie in $\\{1,\\ldots,M\\}$ and study which long words the algebraic equation permits. Excluding only low-complexity words is insufficient.',
    },
    source: automataSource,
    references: [
      complexitySource,
      {
        title: 'H. Yoshida · On the regular continued fractions of real algebraic irrational numbers',
        url: 'https://doi.org/10.15330/cmp.18.1.258-263',
      },
    ],
    timeline: [automata],
  },
  {
    id: 'cf-cube-root-two',
    field: 'approximation',
    checked: '2026-12-15',
    title: { zh: '2 的立方根的部分商无界性', en: 'Unbounded partial quotients of the cube root of two' },
    parent: {
      id: 'cf-unbounded',
      kind: 'special',
      explanation: {
        zh: '多项式 $X^3-2$ 在素数 2 处满足 Eisenstein 判别法，因此其实根是三次代数数。',
        en: 'The polynomial $X^3-2$ is Eisenstein at 2, so its real root is algebraic of degree three.',
      },
    },
    statement: {
      zh: '令 $x=\\sqrt[3]{2}=[1;a_1,a_2,\\ldots]$，$p_n/q_n$ 为其第 $n$ 个收敛分数。是否有 $\\sup_{n\\ge1}a_n=\\infty$？等价地，是否有\n$$\\liminf_{n\\to\\infty}\\frac{|p_n^3-2q_n^3|}{q_n}=0?$$',
      en: 'Let $x=\\sqrt[3]{2}=[1;a_1,a_2,\\ldots]$ with convergents $p_n/q_n$. Is $\\sup_{n\\ge1}a_n=\\infty$? Equivalently, is\n$$\\liminf_{n\\to\\infty}\\frac{|p_n^3-2q_n^3|}{q_n}=0?$$',
    },
    known: {
      zh: '置 $u_n=p_n/q_n$。立方差分解把左侧比值写成 $q_n^2|u_n-x|(u_n^2+xu_n+x^2)$，末因子趋于 $3x^2$。收敛分数的误差估计把第一部分夹在 $1/(a_{n+1}+2)$ 与 $1/a_{n+1}$ 之间。',
      en: 'Put $u_n=p_n/q_n$. Factoring the difference of cubes gives the ratio as $q_n^2|u_n-x|(u_n^2+xu_n+x^2)$, with the last factor tending to $3x^2$. Convergent estimates place the first factor between $1/(a_{n+1}+2)$ and $1/a_{n+1}$.',
    },
    gap: {
      zh: '即使发现一个极大的部分商，也只排除了某个有限上界。需要沿无穷子列使三次型的绝对值相对分母趋于零。',
      en: 'Even a record digit rules out only a finite range of possible bounds. One needs an infinite subsequence on which the absolute cubic form is negligible relative to the denominator.',
    },
    direction: {
      zh: '对任意固定的 $\\varepsilon>0$，寻找无穷多互素正整数对使 $|p^3-2q^3|<\\varepsilon q$。当 $\\varepsilon$ 足够小时，立方差分解和 Legendre 判据会自动给出收敛分数。',
      en: 'For each fixed $\\varepsilon>0$, seek infinitely many coprime positive pairs with $|p^3-2q^3|<\\varepsilon q$. For small enough $\\varepsilon$, factoring the difference of cubes and applying Legendre’s criterion automatically gives convergents.',
    },
    source: {
      title:
        'K. Müller · The Bombieri–van der Poorten Formula for Partial Quotients of Higher Degree Algebraic Irrationals',
      url: paperLink(cubicEstimate),
    },
    references: [automataSource, statisticalSource],
    timeline: [cubicEstimate],
  },
  {
    id: 'cf-khinchin',
    field: 'approximation',
    checked: '2026-12-15',
    title: {
      zh: '高次实代数数的部分商几何平均与 Khinchin 常数',
      en: 'Geometric means of algebraic continued fraction digits and Khinchin’s constant',
    },
    statement: {
      zh:
        expansion.zh +
        '置 $P(k)=\\log_2((k+1)^2/(k(k+2)))$，$K=\\exp(\\sum_{k\\ge1}P(k)\\log k)$。对每个这样的 $x$，是否有\n$$\\lim_{N\\to\\infty}(a_1\\cdots a_N)^{1/N}=K?$$',
      en:
        expansion.en +
        'Put $P(k)=\\log_2((k+1)^2/(k(k+2)))$ and $K=\\exp(\\sum_{k\\ge1}P(k)\\log k)$. For every such $x$, is\n$$\\lim_{N\\to\\infty}(a_1\\cdots a_N)^{1/N}=K?$$',
    },
    known: {
      zh: '由于 $P(k)=O(k^{-2})$，对数矩有限。把遍历定理用于首位部分商的对数，得到几乎所有实数的几何平均极限。',
      en: 'Since $P(k)=O(k^{-2})$, the logarithmic moment is finite. The ergodic theorem for the logarithm of the first digit gives this limit for almost every real number.',
    },
    gap: {
      zh: '即使每个固定 $k$ 的频率都正确，也只能直接计算截断后的平均。极少出现的巨大部分商可能改变对数平均。',
      en: 'Even correct frequencies for every fixed $k$ immediately control only truncated averages. Rare, very large digits may change the logarithmic mean.',
    },
    direction: {
      zh: '在单项频率公式成立的前提下，只需再证对数尾部满足\n$$\\lim_{B\\to\\infty}\\limsup_{N\\to\\infty}\\frac1N\\sum_{\\substack{1\\le n\\le N\\\\a_n>B}}\\log a_n=0.$$\n先固定截断值 $B$ 再让样本长度增长，最后解除截断。',
      en: 'Assuming the digit frequency law, it suffices to show\n$$\\lim_{B\\to\\infty}\\limsup_{N\\to\\infty}\\frac1N\\sum_{\\substack{1\\le n\\le N\\\\a_n>B}}\\log a_n=0.$$\nFirst let the sample grow at fixed cutoff $B$, then remove the cutoff.',
    },
    source: statisticalSource,
    references: [complexitySource],
    timeline: [geometricMean],
  },
];

import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const complexity: Milestone = {
  arxiv: 'math/0511674',
  posted: '2005-11',
  authors: 'B. Adamczewski & Y. Bugeaud',
  status: 'published',
  kind: 'bound',
  summary: {
    zh: '定理 1 证明：固定整数底 $b\\ge2$，代数无理数展开中不同的长 $m$ 数字块个数 $p(m)$ 满足 $p(m)/m\\to\\infty$。正规性要求全部 $b^m$ 个块出现，还要给出各自的频率。',
    en: 'Theorem 1 shows that in any fixed integer base $b\\ge2$, the number $p(m)$ of distinct length-$m$ blocks in the expansion of an algebraic irrational satisfies $p(m)/m\\to\\infty$. Normality requires all $b^m$ blocks and prescribes their frequencies.',
  },
};

const rootQuestion: Milestone = {
  arxiv: '0709.1560',
  posted: '2007-09',
  authors: 'Y. Bugeaud & J.-H. Evertse',
  status: 'published',
  kind: 'formulation',
  summary: {
    zh: '第 2 节把 $\\sqrt 2$ 列为难以证明在某个底下正规的具体常数。这里固定底为 2。文中研究的块复杂度与数字变化次数都不直接给出各块的极限频率。',
    en: 'Section 2 names $\\sqrt 2$ as a constant for which even establishing normality in some base is difficult. Here we fix base two. Neither block complexity nor the count of digit changes studied in the paper directly gives limiting block frequencies.',
  },
};

const integerBases = {
  title: 'Adamczewski & Bugeaud · On the complexity of algebraic numbers I. Expansions in integer bases',
  url: paperLink(complexity),
};
const digitChanges = {
  title: 'Bugeaud & Evertse · On two notions of complexity of algebraic numbers',
  url: paperLink(rootQuestion),
};
const onesBound = {
  title: 'Bailey, Borwein, Crandall & Pomerance · On the binary expansions of algebraic numbers',
  url: 'https://doi.org/10.5802/jtnb.457',
};

export const normalityProblems: OpenProblem[] = [
  {
    id: 'borel-normality',
    field: 'irrationality',
    checked: '2026-12-15',
    title: {
      zh: 'Borel 猜想：代数无理数在每个整数底下正规',
      en: 'Borel’s conjecture: algebraic irrationals are normal in every integer base',
    },
    statement: {
      zh: '取实代数无理数 $x$ 和整数 $b\\ge2$，把小数部分写为 $(0.d_1d_2\\ldots)_b$。对每个长度 $m\\ge1$ 的 $b$ 进制词 $w$，记 $A_N(w)$ 为从第 1 到第 $N$ 位起始的出现次数，允许重叠。是否总有\n$$\\lim_{N\\to\\infty}\\frac{A_N(w)}N=b^{-m}?$$',
      en: 'For a real algebraic irrational $x$ and integer $b\\ge2$, write the fractional part as $(0.d_1d_2\\ldots)_b$. For a base-$b$ word $w$ of length $m\\ge1$, count its occurrences starting at positions 1 through $N$ as $A_N(w)$, allowing overlaps. Is it always true that\n$$\\lim_{N\\to\\infty}\\frac{A_N(w)}N=b^{-m}?$$',
    },
    known: {
      zh: 'Borel 的正规数定理给出 Lebesgue 几乎处处的结论。对代数无理数，已知不同数字块的数目随块长超线性增长。',
      en: 'Borel’s normal number theorem gives the conclusion for Lebesgue almost every real. For algebraic irrationals the number of distinct blocks grows superlinearly with block length.',
    },
    gap: {
      zh: '代数数集可数，测度为零的例外集可以包含它的全部。即使每个有限词都出现过，也不能由此推出它们等频。',
      en: 'The algebraic numbers are countable and could all lie in a null exceptional set. Even occurrence of every finite word would not imply equal frequencies.',
    },
    direction: {
      zh: '固定 $b$，把问题改写为 $b^n x$ 的小数部分在单位区间上均匀分布。由 Weyl 判据，只需对每个固定非零整数 $h$ 证明\n$$\\sum_{n=0}^{N-1}e^{2\\pi i h b^n x}=o(N).$$',
      en: 'Fix $b$ and ask for equidistribution of the fractional parts of $b^n x$ on the unit interval. By Weyl’s criterion it suffices to prove, for every fixed nonzero integer $h$,\n$$\\sum_{n=0}^{N-1}e^{2\\pi i h b^n x}=o(N).$$',
    },
    source: integerBases,
    references: [digitChanges],
    timeline: [complexity],
  },
  {
    id: 'binary-normality',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '代数无理数的二进制正规性', en: 'Base-two normality of algebraic irrationals' },
    parent: {
      id: 'borel-normality',
      kind: 'special',
      explanation: {
        zh: '在所有整数底的命题中取 $b=2$，保留对每个实代数无理数和任意有限词的量词。',
        en: 'Set $b=2$ in the all-bases statement, keeping the quantifiers over every real algebraic irrational and every finite word.',
      },
    },
    statement: {
      zh: '设 $d_j$ 是实代数无理数 $x$ 小数部分的第 $j$ 个二进制数字。对每个 $m\\ge1$ 和每个 $w\\in\\{0,1\\}^m$，是否有\n$$\\lim_{N\\to\\infty}\\frac1N\\sum_{j=1}^N\\mathbf 1_{d_j\\cdots d_{j+m-1}=w}=2^{-m}?$$',
      en: 'Let $d_j$ be the $j$th binary digit after the point of a real algebraic irrational $x$. For every $m\\ge1$ and every $w\\in\\{0,1\\}^m$, is\n$$\\lim_{N\\to\\infty}\\frac1N\\sum_{j=1}^N\\mathbf 1_{d_j\\cdots d_{j+m-1}=w}=2^{-m}?$$',
    },
    known: {
      zh: 'Adamczewski 与 Bugeaud 的定理 2 排除了用有限自动机读取下标并输出这些二进制数字的可能。该定理限制了序列的生成方式。',
      en: 'Theorem 2 of Adamczewski and Bugeaud rules out generating the digits with a finite automaton reading the index. This restricts how the sequence can be generated.',
    },
    gap: {
      zh: '即使 0 和 1 各占一半，连续两位也可能相关。例如周期串 $0101\\ldots$ 没有 $00$。这个例子只说明单项频率的信息有限。',
      en: 'Even if zeros and ones have equal frequency, adjacent digits can be correlated. The periodic string $0101\\ldots$ contains no $00$. This illustrates only the limits of marginal information.',
    },
    direction: {
      zh: '对 $s_j=(-1)^{d_j}$，研究任意非空有限偏移集 $H\\subset\\mathbb Z_{\\ge0}$ 上乘积 $\\prod_{h\\in H}s_{j+h}$ 的平均。所有这些平均趋零，展开各块的示性函数即可恢复正规性。',
      en: 'Put $s_j=(-1)^{d_j}$. Study averages of $\\prod_{h\\in H}s_{j+h}$ for each nonempty finite set $H\\subset\\mathbb Z_{\\ge0}$. If all these averages vanish in the limit, expanding block indicators recovers normality.',
    },
    source: integerBases,
    references: [digitChanges],
  },
  {
    id: 'binary-balance',
    field: 'irrationality',
    checked: '2026-12-15',
    title: {
      zh: '代数无理数二进制展开中 1 的频率为一半',
      en: 'Frequency one half for ones in binary algebraic irrationals',
    },
    parent: {
      id: 'binary-normality',
      kind: 'weaker',
      explanation: {
        zh: '只取长度为 1 的词 $w=1$，预测频率是 $2^{-1}$。数字 0 的频率由取补得到。',
        en: 'Take only the one-digit word $w=1$, with predicted frequency $2^{-1}$. The frequency of zero follows by complementation.',
      },
    },
    statement: {
      zh: '令 $S_N(x)$ 表示 $x$ 的二进制小数点后前 $N$ 位中 1 的个数。每个实代数无理数 $x$ 是否都满足二进制简单正规性，即\n$$S_N(x)=N/2+o(N)?$$',
      en: 'Let $S_N(x)$ count ones among the first $N$ binary digits after the point. Is every real algebraic irrational $x$ simply normal to base two, that is,\n$$S_N(x)=N/2+o(N)?$$',
    },
    known: {
      zh: 'Bailey 等人证明，对次数为 $D\\ge2$ 的代数无理数，充分大的 $N$ 满足 $S_N(x)\\ge c(x)N^{1/D}$，其中 $c(x)>0$。对小数部分的补数应用同一结论也能控制 0 的个数。',
      en: 'Bailey and coauthors give $S_N(x)\\ge c(x)N^{1/D}$ for algebraic irrationals of degree $D\\ge2$, with $c(x)>0$ and sufficiently large $N$. Applying the bound to one minus the fractional part counts zeros as well.',
    },
    gap: {
      zh: '幂次下界除以 $N$ 后趋于零。即使只想推出 Erdős 第 247 题，也要排除某个子列上 1 的比例趋于零。',
      en: 'The power lower bound tends to zero after division by $N$. Even to deduce Erdős problem 247 one must rule out a subsequence on which the proportion of ones tends to zero.',
    },
    direction: {
      zh: '先争取依赖于 $x$ 的正下密度。若第 $n$ 个 1 在第 $a_n$ 位，这一较弱目标等价于 $a_n=O_x(n)$，而频率为一半要求 $a_n/n\\to2$。',
      en: 'First seek positive lower density depending on $x$. If the $n$th one is in position $a_n$, this weaker goal is equivalent to $a_n=O_x(n)$, whereas frequency one half requires $a_n/n\\to2$.',
    },
    source: onesBound,
    references: [integerBases, { title: 'Erdős Problems #247', url: 'https://www.erdosproblems.com/247' }],
  },
  {
    id: 'sqrt-two-normality',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '√2 的二进制正规性', en: 'Base-two normality of √2' },
    parent: {
      id: 'binary-normality',
      kind: 'special',
      explanation: {
        zh: '$\\sqrt 2$ 是不可约多项式 $X^2-2$ 的实根。将二进制正规性限制到这个二次无理数，仍要求所有长度的块等频。',
        en: 'The number $\\sqrt 2$ is a real root of the irreducible polynomial $X^2-2$. Restricting base-two normality to it still requires equal frequencies for blocks of every length.',
      },
    },
    statement: {
      zh: '令 $u_n=2^n\\sqrt2-\\lfloor2^n\\sqrt2\\rfloor$。是否对任意 $m\\ge1$ 和 $0\\le k<2^m$ 的整数 $k$，都有\n$$\\lim_{N\\to\\infty}\\frac{\\#\\{0\\le n<N:u_n\\in I_{m,k}\\}}N=2^{-m},$$\n其中 $I_{m,k}=[k/2^m,(k+1)/2^m)$？这等价于每个长 $m$ 的二进制词按预期频率出现。',
      en: 'Put $u_n=2^n\\sqrt2-\\lfloor2^n\\sqrt2\\rfloor$. For every $m\\ge1$ and integer $0\\le k<2^m$, is\n$$\\lim_{N\\to\\infty}\\frac{\\#\\{0\\le n<N:u_n\\in I_{m,k}\\}}N=2^{-m},$$\nwhere $I_{m,k}=[k/2^m,(k+1)/2^m)$? This says each length-$m$ binary word occurs with the predicted frequency.',
    },
    known: {
      zh: '由于 $\\sqrt 2$ 无理，倍增轨道不重复，二进制展开也不会最终周期化。块复杂度定理还给出了超线性下界。',
      en: 'Irrationality prevents repetitions in the doubling orbit and eventual periodicity of the bits. The block complexity theorem gives a superlinear lower bound as well.',
    },
    gap: {
      zh: '无重复只说明轨道无限。即使证明轨道稠密，也无法确定每个二进区间内的访问比例。',
      en: 'Absence of repetitions only makes the orbit infinite. Even density of the orbit would not determine visit frequencies in dyadic intervals.',
    },
    direction: {
      zh: '研究轨道经验测度的弱极限。每个极限都在倍增映射下不变；若能证明每个极限的测度熵都是 $\\log 2$，最大熵测度的唯一性就给出均匀分布。',
      en: 'Study weak limits of the empirical orbit measures. Each is invariant under doubling. Showing that every limit has entropy $\\log 2$ would give equidistribution by uniqueness of the measure of maximal entropy.',
    },
    source: digitChanges,
    references: [integerBases],
    timeline: [rootQuestion],
  },
  {
    id: 'sqrt-two-balance',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '√2 的二进制展开中 1 的频率为一半', en: 'Frequency one half for ones in the binary expansion of √2' },
    parent: {
      id: 'sqrt-two-normality',
      kind: 'weaker',
      explanation: {
        zh: '取 $m=1,k=1$。轨道点落在 $[1/2,1)$ 当且仅当下一位是 1。',
        en: 'Take $m=1,k=1$. An orbit point lies in $[1/2,1)$ exactly when the next digit is one.',
      },
    },
    statement: {
      zh: '写 $\\sqrt2=1+\\sum_{j\\ge1}d_j2^{-j}$，其中 $d_j\\in\\{0,1\\}$。是否有\n$$\\lim_{N\\to\\infty}\\frac1N\\sum_{j=1}^N d_j=\\frac12?$$',
      en: 'Write $\\sqrt2=1+\\sum_{j\\ge1}d_j2^{-j}$, with $d_j\\in\\{0,1\\}$. Is\n$$\\lim_{N\\to\\infty}\\frac1N\\sum_{j=1}^N d_j=\\frac12?$$',
    },
    known: {
      zh: '对 $\\sqrt2-1$ 与 $2-\\sqrt2$ 分别使用二次代数数的计数下界。两者的二进制小数位逐位互补，所以前 $N$ 位中 0 和 1 的个数均至少为 $c\\sqrt N$，其中 $c>0$，$N$ 充分大。',
      en: 'Apply the quadratic digit bound to $\\sqrt2-1$ and $2-\\sqrt2$. Their fractional bits are complementary, so both zeros and ones occur at least $c\\sqrt N$ times in the first $N$ positions for some $c>0$ and all sufficiently large $N$.',
    },
    gap: {
      zh: '平方根量级的保证仍容许某个数字的下密度为零。即使两个数字都有正下密度，也还需要证明它们的比例收敛且相等。',
      en: 'The square-root bound still allows zero lower density for one digit. Even positive lower densities for both would leave convergence and equality to prove.',
    },
    direction: {
      zh: '令 $P_n=\\lfloor2^n\\sqrt2\\rfloor$，则 $d_n=P_n-2P_{n-1}$。可用整数平方根精确计算前缀，并尝试用 $2^{2n+1}-P_n^2$ 的递推控制 $P_n$ 的奇偶偏差。',
      en: 'Set $P_n=\\lfloor2^n\\sqrt2\\rfloor$, so $d_n=P_n-2P_{n-1}$. Integer square roots give exact prefixes. Try to bound the parity bias of $P_n$ via a recurrence for $2^{2n+1}-P_n^2$.',
    },
    source: onesBound,
    references: [digitChanges],
  },
];

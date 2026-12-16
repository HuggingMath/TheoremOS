type Translation = { zh: string; en: string };

export type LiteratureBranch = {
  name: Translation;
  lemma: string;
  papers: {
    id: string;
    title: string;
    url: string;
    year: number;
    label: Translation;
    result: Translation;
    gap: Translation;
  }[];
};

export type LiteraturePaper = LiteratureBranch['papers'][number];

export const goldbachBranches: LiteratureBranch[] = [
  {
    name: { zh: '有限验证', en: 'Computation' },
    lemma: 'L102',
    papers: [
      {
        id: 'finite-range',
        title:
          'Oliveira e Silva, Herzog & Pardi · Empirical verification of the even Goldbach conjecture and computation of prime gaps up to 4⋅10¹⁸',
        url: 'https://doi.org/10.1090/S0025-5718-2013-02787-1',
        year: 2014,
        label: { zh: '验证至 4 × 10¹⁸', en: 'Verified to 4 × 10¹⁸' },
        result: {
          zh: '计算验证了 $4\\le N\\le 4\\times10^{18}$ 内每个偶数都能写成两个素数之和。',
          en: 'The computation verifies a prime pair for every even $N$ with $4\\le N\\le 4\\times10^{18}$.',
        },
        gap: {
          zh: '有限验证无法覆盖任意大的偶数。L102 只要求在 Lean 中给出 $4\\le N<4096$ 的见证，论文的计算记录不能直接充当这份证明。',
          en: 'The range is finite. L102 asks for Lean witnesses only for $4\\le N<4096$; the published computation does not supply that formal proof.',
        },
      },
    ],
  },
  {
    name: { zh: '例外集', en: 'Exceptions' },
    lemma: 'L103',
    papers: [
      {
        id: 'power-saving',
        title: "Montgomery & Vaughan · The exceptional set of Goldbach's problem",
        url: 'https://doi.org/10.4064/aa-27-1-353-370',
        year: 1975,
        label: { zh: '例外集的幂次界', en: 'Power saving' },
        result: {
          zh: '记 $E(X)$ 为不超过 $X$、大于 $2$ 且没有二素数表示的偶数个数。存在常数 $\\delta>0$，使 $E(X)\\ll X^{1-\\delta}$。',
          en: 'Let $E(X)$ count even integers in $(2,X]$ without a prime pair. For some constant $\\delta>0$, $E(X)\\ll X^{1-\\delta}$.',
        },
        gap: {
          zh: '这个上界仍允许无穷多个例外。即使能把例外全部排除，L103 还要求逐个控制表示数的大小。',
          en: 'The bound still allows infinitely many exceptions. Even excluding every exception would not give the quantitative lower bound in L103.',
        },
      },
      {
        id: 'exceptions',
        title: 'Bhowmik & Grimmelt · The exceptional set of the Goldbach problem',
        url: 'https://arxiv.org/abs/2607.27282',
        year: 2026,
        label: { zh: '例外集与主弧', en: 'Major arcs' },
        result: {
          zh: '文章梳理了用圆法控制例外集的进展，并给出主弧贡献的显式公式。',
          en: 'The paper surveys exceptional-set bounds from the circle method and gives an explicit formula for the major arcs.',
        },
        gap: {
          zh: '主弧只是积分的一部分。固定 $N$ 后，怎样限制其余部分的负贡献，使最终的下界仍然成立？',
          en: 'The major arcs account for only part of the integral. For fixed $N$, how much can the remaining arcs subtract from the main term?',
        },
      },
    ],
  },
  {
    name: { zh: '圆法', en: 'Circle method' },
    lemma: 'L103',
    papers: [
      {
        id: 'minor-arcs',
        title: "Helfgott · Minor arcs for Goldbach's problem",
        url: 'https://arxiv.org/abs/1205.5252',
        year: 2012,
        label: { zh: '次弧估计', en: 'Minor arcs' },
        result: {
          zh: 'Helfgott 改进了素数指数和在次弧和主弧尾部的界。这是三素数问题中控制误差的一步。',
          en: 'Helfgott improves estimates for exponential sums over primes on minor arcs and major-arc tails in the ternary problem.',
        },
        gap: {
          zh: '三元积分里可取出一个因子用上确界估计，余下两个用均方估计。二元积分少了一个因子，怎样保留相消？',
          en: 'With three factors one can bound one by its supremum and use a mean square for the other two. How can cancellation survive with only two factors?',
        },
      },
      {
        id: 'major-arcs',
        title: "Helfgott · Major arcs for Goldbach's problem",
        url: 'https://arxiv.org/abs/1305.2897',
        year: 2013,
        label: { zh: '主弧估计', en: 'Major arcs' },
        result: {
          zh: '文章估计了小分母有理数附近的平滑素数指数和。所用的零点验证只涉及有限范围，估计本身是无条件的。',
          en: 'The paper estimates smoothed prime sums near rationals of small denominator. It uses finite zero checks, so the estimates are unconditional.',
        },
        gap: {
          zh: '怎样把平滑加权的估计转为二元无权计数的下界，并使误差对每个偶数都足够小？',
          en: 'How can a smoothed estimate yield an unweighted binary lower bound with an error small enough for each even integer?',
        },
      },
      {
        id: 'ternary',
        title: 'Helfgott · The ternary Goldbach conjecture is true',
        url: 'https://arxiv.org/abs/1312.7748',
        year: 2013,
        label: { zh: '三素数定理', en: 'Three primes' },
        result: {
          zh: '每个大于 $5$ 的奇数均为三个素数之和。',
          en: 'Every odd integer greater than $5$ is a sum of three primes.',
        },
        gap: {
          zh: '对偶数 $N$ 考察 $N+3$，定理并不保证三项中有一项恰好是 $3$，所以不能直接减去 $3$ 得到二素数表示。',
          en: 'For even $N$, a decomposition of $N+3$ need not include $3$. Subtracting $3$ therefore need not leave a prime pair.',
        },
      },
    ],
  },
  {
    name: { zh: '筛法', en: 'Sieve' },
    lemma: 'L106',
    papers: [
      {
        id: 'chen',
        title: "Bordignon, Johnston & Starichkova · An explicit version of Chen's theorem and the linear sieve",
        url: 'https://arxiv.org/abs/2207.09452',
        year: 2022,
        label: { zh: '显式陈氏定理', en: 'Explicit Chen bound' },
        result: {
          zh: '对偶数 $N>\\exp(\\exp(32.7))$，存在素数 $p$，使 $N-p$ 至多含两个素因子，按重数计。',
          en: 'For even $N>\\exp(\\exp(32.7))$, some prime $p$ leaves $N-p$ with at most two prime factors counted with multiplicity.',
        },
        gap: {
          zh: '筛出的候选可能全部是两个素数的乘积。L106 需要排除这种情形，证明候选总数严格超过半素数个数。',
          en: 'All surviving candidates could be semiprimes. L106 requires the total count to strictly exceed the semiprime count.',
        },
      },
      {
        id: 'chen-grh',
        title:
          "Bordignon & Starichkova · An explicit version of Chen's theorem assuming the Generalized Riemann Hypothesis",
        url: 'https://arxiv.org/abs/2211.08844',
        year: 2022,
        label: { zh: '假设 GRH', en: 'Assuming GRH' },
        result: {
          zh: '在广义黎曼猜想（GRH）成立的条件下，文中把陈氏定理的充分条件降至偶数 $N>\\exp(\\exp(15.85))$。',
          en: 'Assuming the generalized Riemann hypothesis (GRH), the paper obtains Chen’s conclusion for even $N>\\exp(\\exp(15.85))$.',
        },
        gap: {
          zh: '降低的是适用门槛。即使假设 GRH，这一结论仍允许半素数，不能推出 L106 要求的严格差。',
          en: 'The threshold improves, but the conclusion still allows semiprimes. Even under GRH this result does not imply the strict gap in L106.',
        },
      },
    ],
  },
];

import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const fiori: Milestone = {
  arxiv: '2404.02329',
  posted: '2024-04',
  authors: 'A. Fiori',
  status: 'archive',
  kind: 'verification',
  summary: {
    zh: 'Fiori 提出常数为 $3$ 的上界，并报告已对模数 $3<q\\le 10^8$ 验证该界。这里 $10^8$ 限制的是模数，不是搜索到的素数大小；计算不覆盖更大的全部模数。',
    en: 'Fiori proposes the bound with constant $3$ and reports verifying it for moduli $3<q\\le 10^8$. The cutoff applies to the modulus, not to the primes found. The computation does not cover all larger moduli.',
  },
};

const linnik: Milestone = {
  arxiv: '0906.2749',
  posted: '2009-06',
  authors: 'T. Xylouris',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: 'Xylouris 给出可取的 Linnik 指数 $5.2$，即对所有既约剩余类有 $p(a,q)\\ll q^{5.2}$。这是一个无条件的历史上界，不是最优指数的断言。',
    en: 'Xylouris gives the admissible Linnik exponent $5.2$, so $p(a,q)\\ll q^{5.2}$ uniformly over reduced residue classes. This is a historical unconditional bound, not a claim of optimality.',
  },
};

const lindelof: Milestone = {
  arxiv: '2603.25612',
  posted: '2026-03',
  authors: 'M. Bruna',
  status: 'archive',
  kind: 'conditional',
  summary: {
    zh: '在 Dirichlet $L$ 函数的广义 Lindelöf 假设下，Bruna 得到 $p(a,q)\\ll_{\\varepsilon}q^{2+\\varepsilon}$。该文的条件性结论仍未达到指数 $1+\\varepsilon$。',
    en: 'Assuming the generalized Lindelöf hypothesis for Dirichlet $L$-functions, Bruna obtains $p(a,q)\\ll_{\\varepsilon}q^{2+\\varepsilon}$. This conditional estimate still falls short of exponent $1+\\varepsilon$.',
  },
};

const fioriSource = { title: 'A. Fiori · The Least Prime in Arithmetic an Progression', url: paperLink(fiori) };
const wagstaffSource = {
  title: 'S. S. Wagstaff, Jr. · Greatest of the Least Primes in Arithmetic Progressions Having a Given Modulus',
  url: 'https://doi.org/10.1090/S0025-5718-1979-0528061-7',
};

export const leastPrimeProblems: OpenProblem[] = [
  {
    id: 'least-prime-fiori',
    field: 'primes',
    checked: '2026-12-15',
    title: { zh: 'Fiori 猜想：最小素数的显式上界', en: 'Fiori’s explicit bound for the least prime' },
    parent: {
      id: 'least-prime-uniform',
      kind: 'stronger',
      explanation: {
        zh: '对每个 $q>3$ 都能取 $3$，就可以在同一范围取绝对常数 $C=3$。反过来，常数未知的估计无法排除个别模数超过 $3$ 倍尺度。',
        en: 'A bound with $3$ for every $q>3$ supplies the absolute constant $C=3$. An unspecified constant does not rule out individual moduli exceeding three times the scale.',
      },
    },
    statement: {
      zh: '给定整数 $q>3$ 和 $\\gcd(a,q)=1$ 的剩余类，记 $p(a,q)$ 为满足 $p\\equiv a\\pmod q$ 的最小素数。是否总有\n$$p(a,q)\\le 3\\varphi(q)\\log q\\log\\varphi(q)\\,?$$\n这里 $\\varphi$ 是 Euler 函数，对数为自然对数。',
      en: 'For an integer $q>3$ and a class with $\\gcd(a,q)=1$, let $p(a,q)$ be the least prime with $p\\equiv a\\pmod q$. Must we always have\n$$p(a,q)\\le 3\\varphi(q)\\log q\\log\\varphi(q)\\,?$$\nHere $\\varphi$ is Euler’s totient and logarithms are natural.',
    },
    known: {
      zh: 'Wagstaff 用概率模型估计最晚出现素数的既约剩余类。Fiori 进一步提出对所有模数都适用的常数，并给出有限范围的计算证据。',
      en: 'Wagstaff modeled the last reduced class to receive a prime. Fiori proposed an explicit constant for every modulus in the stated range and supplied finite computational evidence.',
    },
    gap: {
      zh: '怎样把大模数估计中的常数压到 $3$，并让估计的起点与可独立验证的有限区间接上？',
      en: 'Can the constant be brought down to $3$ for large moduli with an effective threshold that meets an independently verifiable finite range?',
    },
    direction: {
      zh: '对接近阈值的模数，记录最后一个被素数命中的类及它此前各候选数的合数证据。区分单个剩余类的下界证书与覆盖全部既约类的上界证书。',
      en: 'For moduli near the threshold, record the last class hit and compositeness witnesses for its earlier candidates. Separate a lower certificate for one class from an upper certificate covering every reduced class.',
    },
    source: fioriSource,
    references: [wagstaffSource],
    timeline: [fiori],
  },
  {
    id: 'least-prime-uniform',
    field: 'primes',
    checked: '2026-12-15',
    title: { zh: 'Wagstaff 尺度上的统一上界', en: 'A uniform upper bound at Wagstaff’s scale' },
    statement: {
      zh: '令 $P(q)$ 为模 $q$ 的所有既约剩余类中最小素数的最大值。是否存在绝对常数 $C$，使每个整数 $q>3$ 都满足\n$$P(q)\\le C\\varphi(q)\\log q\\log\\varphi(q)\\,?$$\n$\\varphi(q)$ 是既约剩余类的个数。允许调整 $C$，但它不能随 $q$ 改变。',
      en: 'Let $P(q)$ be the maximum, over all reduced classes modulo $q$, of the least prime in the class. Is there an absolute constant $C$ such that for every integer $q>3$,\n$$P(q)\\le C\\varphi(q)\\log q\\log\\varphi(q)\\,?$$\nHere $\\varphi(q)$ counts the reduced classes. The choice of $C$ must be independent of $q$.',
    },
    known: {
      zh: 'Wagstaff 的启发式分析预测典型模数下的尺度。每个既约类至少需要一个不同的素数，所以若 $p_n$ 为第 $n$ 个素数，必有 $P(q)\\ge p_{\\varphi(q)}$。这条计数下界不控制最后一个类的等待时间。',
      en: 'Wagstaff’s heuristic predicts a typical scale. Distinct classes require distinct primes, so $P(q)\\ge p_{\\varphi(q)}$, where $p_n$ is the $n$th prime. This counting lower bound gives no upper control on the last arrival.',
    },
    gap: {
      zh: '即使几乎所有模数都遵循预测，也可能在稀疏的例外序列上出现无界比值。如何控制这些例外？',
      en: 'Even a prediction valid for almost all moduli could leave a sparse sequence with unbounded ratios. How can those exceptions be controlled?',
    },
    direction: {
      zh: '固定模数，考察截至 $x$ 仍未命中素数的既约类个数。研究哪些高阶相关估计足以将这个非负整数压到 $1$ 以下，而不只证明其占比趋于零。',
      en: 'For fixed modulus, count reduced classes not yet hit by a prime up to $x$. Which higher correlation estimates would force this nonnegative integer below $1$, rather than merely make its proportion vanish?',
    },
    source: wagstaffSource,
    references: [fioriSource],
  },
  {
    id: 'least-prime-exponent',
    field: 'primes',
    checked: '2026-12-15',
    title: { zh: '最小素数的 Linnik 指数能否任意接近一？', en: 'Admissible Linnik exponents arbitrarily close to one' },
    parent: {
      id: 'least-prime-uniform',
      kind: 'weaker',
      explanation: {
        zh: '由 $\\varphi(q)\\le q$，统一界至多是 $Cq(\\log q)^2$。对每个固定的 $\\varepsilon>0$，有 $(\\log q)^2\\ll_{\\varepsilon}q^{\\varepsilon}$，故得所需的幂次界。',
        en: 'Since $\\varphi(q)\\le q$, the uniform bound is at most $Cq(\\log q)^2$. For each fixed $\\varepsilon>0$, use $(\\log q)^2\\ll_{\\varepsilon}q^{\\varepsilon}$ to obtain the power bound.',
      },
    },
    statement: {
      zh: '对每个 $\\varepsilon>0$，是否存在仅依赖于 $\\varepsilon$ 的常数 $C_{\\varepsilon}$，使所有整数 $q>3$ 及所有与 $q$ 互素的 $a$ 都满足\n$$p(a,q)\\le C_{\\varepsilon}q^{1+\\varepsilon}\\,?$$\n这里 $p(a,q)$ 是模 $q$ 同余于 $a$ 的最小素数。',
      en: 'For every $\\varepsilon>0$, is there a constant $C_{\\varepsilon}$ depending only on $\\varepsilon$ such that for all integers $q>3$ and all $a$ coprime to $q$,\n$$p(a,q)\\le C_{\\varepsilon}q^{1+\\varepsilon}\\,?$$\nHere $p(a,q)$ is the least prime congruent to $a$ modulo $q$.',
    },
    known: {
      zh: 'Linnik 定理给出某个绝对幂次。不能直接取指数恰好为一：对素数模数 $q$，覆盖 $q-1$ 个既约类至少需要 $q-1$ 个不同素数，而第 $q-1$ 个素数渐近于 $q\\log q$。',
      en: 'Linnik’s theorem gives some absolute exponent. Exponent one itself is impossible: for prime $q$, covering all $q-1$ reduced classes requires at least $q-1$ distinct primes, and the $(q-1)$st prime is asymptotic to $q\\log q$.',
    },
    gap: {
      zh: '固定任意小的正数 $\\varepsilon$ 后，能否在 $q^{1+\\varepsilon}$ 的尺度上同时排除每一个空的既约类？',
      en: 'After fixing an arbitrarily small positive $\\varepsilon$, can empty reduced classes be excluded simultaneously at scale $q^{1+\\varepsilon}$?',
    },
    direction: {
      zh: '比较逐个 Dirichlet 特征估计后取绝对值的损失与保留剩余类相位后可得的抵消。若使用加权素数幂计数，还要单独扣除高次素数幂。',
      en: 'Compare the loss from bounding Dirichlet characters separately with cancellation retained by keeping the class-dependent phases. A weighted prime-power count must also exclude contributions from higher powers.',
    },
    source: { title: 'T. Xylouris · On Linnik’s constant', url: paperLink(linnik) },
    references: [
      {
        title: 'M. Bruna · A conditional bound for the least prime in an arithmetic progression',
        url: paperLink(lindelof),
      },
      wagstaffSource,
    ],
    timeline: [linnik, lindelof],
  },
];

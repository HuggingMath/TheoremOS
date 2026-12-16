import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const zeros: Milestone = {
  arxiv: '2004.09765',
  posted: '2020-04',
  authors: 'D. Platt & T. Trudgian',
  status: 'published',
  kind: 'verification',
  summary: {
    zh: '作者用区间算术严格验证了虚部在 $0<\\gamma\\le 3\\cdot 10^{12}$ 内的每个零点都在临界线上。有限高度的验证不约束更高处的零点。',
    en: 'Interval arithmetic certifies that every zero with $0<\\gamma\\le 3\\cdot 10^{12}$ lies on the critical line. The computation gives no conclusion above that height.',
  },
};
const soundararajan: Milestone = {
  arxiv: 'math/0612106',
  posted: '2006-12',
  authors: 'K. Soundararajan',
  status: 'published',
  kind: 'conditional',
  summary: {
    zh: '在黎曼假设下，对固定的 $k>0$ 和任意 $\\varepsilon>0$，矩上界中的对数指数可取 $k^2+\\varepsilon$。隐常数依赖于 $\\varepsilon$，不能直接令它为零。',
    en: 'Under RH the logarithmic exponent in the moment bound can be taken to be $k^2+\\varepsilon$ for fixed $k>0$ and every $\\varepsilon>0$. The implied constant depends on $\\varepsilon$, so one cannot simply set it to zero.',
  },
};
const harper: Milestone = {
  arxiv: '1305.4618',
  posted: '2013-05',
  authors: 'A. J. Harper',
  status: 'archive',
  kind: 'conditional',
  summary: {
    zh: '在黎曼假设下，分段控制多个 Dirichlet 多项式的联合大值，得到指数恰为 $k^2$ 的上界。这里 $k$ 可为任意固定非负实数，但结论没有给出渐近首项常数。',
    en: 'Under RH, controlling large values of several Dirichlet polynomials jointly gives the exponent $k^2$ for every fixed real $k\\ge0$. The bound does not determine the leading constant.',
  },
};
const cfkrs: Milestone = {
  arxiv: 'math/0206018',
  posted: '2002-06',
  authors: 'Conrey, Farmer, Keating, Rubinstein & Snaith',
  status: 'published',
  kind: 'prediction',
  summary: {
    zh: '作者提出整数矩展开的启发式方法，预测首项及更低次的对数项。与随机矩阵模型的吻合不是对误差项的证明。',
    en: 'The authors give a heuristic for the leading and lower logarithmic terms in integral moments. Agreement with random matrix predictions does not establish a remainder estimate.',
  },
};
const bourgain: Milestone = {
  arxiv: '1408.5794',
  posted: '2014-08',
  authors: 'J. Bourgain',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: '这篇论文用解耦和指数和估计得到 $|\\zeta(1/2+it)|\\ll_\\varepsilon t^{53/342+\\varepsilon}$。这是一条历史上界；Lindelöf 猜想要求去掉固定的正指数。',
    en: 'This paper uses decoupling and exponential sums to obtain $|\\zeta(1/2+it)|\\ll_\\varepsilon t^{53/342+\\varepsilon}$. This is a historical bound; Lindelöf requires removing the fixed positive exponent.',
  },
};

const paper = (item: Milestone, title: string) => ({ title: `${item.authors} · ${title}`, url: paperLink(item) });
const sharpBound = paper(harper, 'Sharp conditional bounds for moments of the Riemann zeta function');
const momentConjecture = paper(cfkrs, 'Integral moments of L-functions');

export const zetaProblems: OpenProblem[] = [
  {
    id: 'riemann-hypothesis',
    field: 'number',
    checked: '2026-12-14',
    title: { zh: '黎曼假设：非平凡零点的实部', en: 'The Riemann hypothesis: real parts of nontrivial zeros' },
    statement: {
      zh: '令 $\\zeta(s)$ 为 $\\sum_{n\\ge1}n^{-s}$ 从 $\\Re s>1$ 到复平面的亚纯延拓。是否对每个满足 $\\zeta(\\rho)=0$ 且 $0<\\Re\\rho<1$ 的 $\\rho$ 都有 $\\Re\\rho=1/2$？不要求零点为单零点。',
      en: 'Let $\\zeta(s)$ be the meromorphic continuation of $\\sum_{n\\ge1}n^{-s}$ from $\\Re s>1$ to the complex plane. Must every zero $\\rho$ with $0<\\Re\\rho<1$ satisfy $\\Re\\rho=1/2$? Simplicity is not required.',
    },
    known: {
      zh: '函数方程和共轭对称性使非平凡零点关于临界线对称。因此只需排除临界线右侧临界带内的零点；对称性本身允许离线零点成对出现。',
      en: 'The functional equation and conjugation give symmetry about the critical line. It suffices to exclude zeros to its right in the strip, but symmetry itself allows off-line pairs.',
    },
    gap: {
      zh: '即便离线零点在所有零点中所占比例趋于零，仍须排除任意高度处的单个例外。',
      en: 'Even a vanishing proportion of off-line zeros would leave open the possibility of isolated exceptions at arbitrary heights.',
    },
    direction: {
      zh: '考察 $N(\\sigma,T)=\\#\\{\\rho:\\Re\\rho\\ge\\sigma,\\ 0<\\Im\\rho\\le T\\}$。区分固定 $\\sigma>1/2$ 的密度估计与当 $\\sigma$ 逼近 $1/2$ 时排除例外所需的一致控制。',
      en: 'Consider $N(\\sigma,T)=\\#\\{\\rho:\\Re\\rho\\ge\\sigma,\\ 0<\\Im\\rho\\le T\\}$. Compare density estimates at fixed $\\sigma>1/2$ with the uniform control needed to rule out exceptions as $\\sigma$ approaches $1/2$.',
    },
    source: {
      title: 'Clay Mathematics Institute · Riemann Hypothesis',
      url: 'https://www.claymath.org/millennium/riemann-hypothesis/',
    },
    references: [
      {
        title: 'E. Bombieri · The Riemann Hypothesis',
        url: 'https://www.claymath.org/wp-content/uploads/2022/05/riemann.pdf',
      },
      paper(zeros, 'The Riemann hypothesis is true up to 3 × 10¹²'),
    ],
    timeline: [zeros],
  },
  {
    id: 'zeta-moment-upper',
    field: 'number',
    checked: '2026-12-14',
    title: {
      zh: '临界线上所有偶数矩的最优量级上界',
      en: 'Sharp upper bounds for all even moments on the critical line',
    },
    parent: {
      id: 'riemann-hypothesis',
      kind: 'weaker',
      explanation: {
        zh: 'Harper 在黎曼假设下对每个固定实数 $k\\ge0$ 证明了所需上界。取正整数 $k$ 即得此处的结论。这里问的是能否无条件证明它。',
        en: 'Harper proves the bound for every fixed real $k\\ge0$ assuming RH. Specializing to positive integers gives the assertion here. The question asks for an unconditional proof.',
      },
    },
    statement: {
      zh: '对黎曼 $\\zeta$ 函数及每个固定正整数 $k$，不假设黎曼假设，是否有常数 $C_k$ 使所有 $T\\ge2$ 满足\n$$M_k(T):=\\int_T^{2T}|\\zeta(1/2+it)|^{2k}\\,dt\\le C_k T(\\log T)^{k^2}\\,?$$',
      en: 'For the Riemann zeta function and each fixed positive integer $k$, is there, without assuming RH, a constant $C_k$ such that for all $T\\ge2$\n$$M_k(T):=\\int_T^{2T}|\\zeta(1/2+it)|^{2k}\\,dt\\le C_k T(\\log T)^{k^2}\\,?$$',
    },
    known: {
      zh: '二次矩与四次矩已有渐近公式。一般固定正整数阶的下界具有上述量级，故目标上界中的对数幂不能再降低。',
      en: 'Asymptotics are known for the second and fourth moments. Lower bounds of the indicated order for fixed positive integer $k$ preclude reducing the logarithmic exponent.',
    },
    gap: {
      zh: '如何在没有零点位置假设时控制高矩中稀少但权重极大的峰值，并保留精确的对数指数 $k^2$？',
      en: 'Can one control rare peaks carrying disproportionate weight in high moments without assuming a zero location, while retaining the exact logarithmic exponent $k^2$?',
    },
    direction: {
      zh: '按 $\\log|\\zeta|$ 的大小分层，追踪以短素数和逼近它时由邻近零点产生的余项。估计坏集时保留 $|\\zeta|^{2k}$ 的权重。',
      en: 'Stratify by $\\log|\\zeta|$ and track errors from nearby zeros in short prime-sum approximations. Retain the weight $|\\zeta|^{2k}$ when estimating the exceptional set.',
    },
    source: sharpBound,
    references: [
      paper(soundararajan, 'Moments of the Riemann zeta-function'),
      momentConjecture,
      {
        title: 'Heap & Soundararajan · Lower bounds for moments of zeta and L-functions revisited',
        url: 'https://arxiv.org/abs/2007.13154',
      },
    ],
    timeline: [soundararajan, harper],
  },
  {
    id: 'zeta-moment-asymptotic',
    field: 'number',
    checked: '2026-12-14',
    title: {
      zh: '黎曼 ζ 函数整数矩猜想的首项常数',
      en: 'Leading constants in the integral moment conjecture for zeta',
    },
    parent: {
      id: 'zeta-moment-upper',
      kind: 'stronger',
      explanation: {
        zh: '固定 $k$ 时，局部因子为 $1+O_k(p^{-2})$ 且为正，所以首项常数有限且为正。渐近公式推出上界，单有上界无法确定这个常数。',
        en: 'Each local factor is positive and $1+O_k(p^{-2})$ for fixed $k$, giving a finite positive leading constant. The asymptotic implies the bound; an upper bound alone does not determine the constant.',
      },
    },
    statement: {
      zh: '对每个固定正整数 $k$，记 $M_k(T)=\\int_T^{2T}|\\zeta(1/2+it)|^{2k}\\,dt$。当 $T\\to\\infty$ 时是否有 $M_k(T)\\sim a_k g_k T(\\log T)^{k^2}$？这里 $g_k=\\prod_{j=0}^{k-1}j!/(k+j)!$，算术因子为下列遍历素数的乘积：\n$$a_k=\\prod_p\\left[(1-p^{-1})^{k^2}\\sum_{r\\ge0}\\binom{k+r-1}{r}^2p^{-r}\\right].$$',
      en: 'For each fixed positive integer $k$, put $M_k(T)=\\int_T^{2T}|\\zeta(1/2+it)|^{2k}\\,dt$. Is $M_k(T)\\sim a_k g_k T(\\log T)^{k^2}$ as $T\\to\\infty$? Here $g_k=\\prod_{j=0}^{k-1}j!/(k+j)!$ and the arithmetic factor is the following product over primes:\n$$a_k=\\prod_p\\left[(1-p^{-1})^{k^2}\\sum_{r\\ge0}\\binom{k+r-1}{r}^2p^{-r}\\right].$$',
    },
    known: {
      zh: '此归一化下 $a_1g_1=1$，$a_2g_2=1/(2\\pi^2)$，与经典二次矩、四次矩公式一致。这里不要求任何低阶项。',
      en: 'In this normalization $a_1g_1=1$ and $a_2g_2=1/(2\\pi^2)$, agreeing with the classical second and fourth moments. No lower-order terms are required here.',
    },
    gap: {
      zh: '高阶矩中的非对角项可能贡献首项。怎样在对所有位移求和之后，仍能确定系数 $a_k g_k$？',
      en: 'Off-diagonal terms can contribute at leading order in higher moments. How can one recover $a_k g_k$ after summing over shifts?',
    },
    direction: {
      zh: '以 $d_k(n)$ 表示 $n$ 的有序 $k$ 因子分解数。从移位和 $\\sum_{n\\le X}d_k(n)d_k(n+h)$ 出发，区分固定 $h$ 的估计与随 $X$ 增长的位移区间上的平均误差。',
      en: 'Let $d_k(n)$ count ordered factorizations into $k$ positive factors. For $\\sum_{n\\le X}d_k(n)d_k(n+h)$, distinguish estimates at fixed $h$ from averaged errors over ranges of shifts growing with $X$.',
    },
    source: momentConjecture,
    references: [
      {
        title: 'Conrey & Keating · Moments of zeta and correlations of divisor-sums: I',
        url: 'https://arxiv.org/abs/1506.06842',
      },
      sharpBound,
    ],
    timeline: [cfkrs],
  },
  {
    id: 'lindelof',
    field: 'number',
    checked: '2026-12-14',
    title: {
      zh: 'Lindelöf 猜想：临界线上的逐点增长',
      en: 'The Lindelöf hypothesis: pointwise growth on the critical line',
    },
    parent: {
      id: 'zeta-moment-upper',
      kind: 'weaker',
      explanation: {
        zh: "由 Euler 求和与 Cauchy 估计，临界线上 $|\\zeta'|\\ll T$（高度在 $[T,2T]$）。若在 $T$ 处有 $|\\zeta|\\ge T^\\varepsilon$，则在其右侧长 $1/T$ 的区间上仍有 $|\\zeta|\\ge T^\\varepsilon/2$。于是 $M_k(T)\\gg_k T^{2k\\varepsilon-1}$。先固定整数 $k>1/\\varepsilon$，再令 $T$ 增大，即与矩上界矛盾。",
        en: "Euler summation and Cauchy estimates give $|\\zeta'|\\ll T$ on the critical line at heights in $[T,2T]$. A value $|\\zeta|\\ge T^\\varepsilon$ at $T$ stays at least $T^\\varepsilon/2$ over the next $1/T$ for large $T$. Hence $M_k(T)\\gg_k T^{2k\\varepsilon-1}$. Fix an integer $k>1/\\varepsilon$ before taking $T$ large to contradict the moment bound.",
      },
    },
    statement: {
      zh: '对每个 $\\varepsilon>0$，是否存在只依赖于 $\\varepsilon$ 的常数 $C_\\varepsilon$，使黎曼 $\\zeta$ 函数对所有实数 $t\\ge2$ 满足 $|\\zeta(1/2+it)|\\le C_\\varepsilon t^\\varepsilon$？',
      en: 'For every $\\varepsilon>0$, does a constant $C_\\varepsilon$ exist such that the Riemann zeta function satisfies $|\\zeta(1/2+it)|\\le C_\\varepsilon t^\\varepsilon$ for every real $t\\ge2$?',
    },
    known: {
      zh: '经典凸性界给出指数 $1/4+\\varepsilon$，指数和方法能将固定指数降至 $1/4$ 以下。黎曼假设也能推出这里的逐点界。',
      en: 'Convexity gives exponent $1/4+\\varepsilon$, and exponential sum methods lower the fixed exponent below $1/4$. RH also implies this pointwise bound.',
    },
    gap: {
      zh: '对任意小的正指数都要控制每个高度，不能删除总测度很小的例外集。',
      en: 'Every height must be controlled for arbitrarily small positive exponents, with no exceptional set even of small measure.',
    },
    direction: {
      zh: '把近似函数方程中的 Dirichlet 多项式按长度分段，对比逐段抵消与高矩法对最窄峰值的控制。',
      en: 'Split the Dirichlet polynomials in the approximate functional equation by length. Compare cancellation in each range with high-moment control of the narrowest peaks.',
    },
    source: paper(bourgain, 'Decoupling, exponential sums and the Riemann zeta function'),
    references: [sharpBound, momentConjecture],
    timeline: [bourgain],
  },
];

import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const survey = {
  title: 'Y. Bugeaud · Around the Littlewood conjecture in Diophantine approximation',
  url: 'https://doi.org/10.5802/pmb.1',
};

const realExceptions: Milestone = {
  arxiv: 'math/0612721',
  posted: '2006-12',
  authors: 'M. Einsiedler, A. Katok & E. Lindenstrauss',
  status: 'published',
  kind: 'bound',
  summary: {
    zh: '实数平面中违反经典猜想的点对构成 Hausdorff 维数为零的集合。这个维数上界仍容许存在例外点。',
    en: 'The set of pairs in the real plane violating the classical conjecture has Hausdorff dimension zero. This bound still allows individual exceptions.',
  },
};

const padicExceptions: Milestone = {
  arxiv: 'math/0506514',
  posted: '2005-06',
  authors: 'M. Einsiedler & D. Kleinbock',
  status: 'published',
  kind: 'bound',
  summary: {
    zh: '对每个固定素数 $p$，使 $p$ 进猜想失效的实数组成的集合 $E_p$ 的 Hausdorff 维数为零。',
    en: 'For each fixed prime $p$, the exceptional set $E_p$ of real numbers violating the $p$-adic conjecture has Hausdorff dimension zero.',
  },
};

const logarithmicMeasure: Milestone = {
  arxiv: '2608.22078',
  posted: '2026-08',
  authors: 'D. Badziahin, V. Pavlenkov & E. Zorin',
  status: 'preprint',
  kind: 'conditional',
  summary: {
    zh: '若例外集 $E_p$ 非空，则它在规范函数 $h(r)=1/\\log(1/r)$ 下的 Hausdorff 测度为正，且具有连续统势。该结论以反例存在为前提。',
    en: 'If the exceptional set $E_p$ is nonempty, its Hausdorff measure for the gauge $h(r)=1/\\log(1/r)$ is positive and it has the cardinality of the continuum. This assumes an exception exists.',
  },
};

const partialQuotients: Milestone = {
  arxiv: '2506.04110',
  posted: '2025-06',
  authors: 'D. Vitorino & I. Vukusic',
  status: 'published',
  kind: 'bound',
  summary: {
    zh: '若某个无理数 $x$ 的所有 $2^k x$（$k\\ge0$）的正下标部分商都不超过同一常数 $C$，则 $C\\ge15$。这里取全部部分商的上确界，换成上极限会改变问题。',
    en: 'If a common constant $C$ bounds all positive-index partial quotients of $2^k x$ for an irrational $x$ and every $k\\ge0$, then $C\\ge15$. Replacing the supremum over all these digits by a limit superior changes the problem.',
  },
};

export const littlewoodProblems: OpenProblem[] = [
  {
    id: 'littlewood',
    field: 'approximation',
    checked: '2026-12-15',
    title: { zh: '经典 Littlewood 猜想', en: 'The classical Littlewood conjecture' },
    statement: {
      zh: '记 $\\|t\\|$ 为 $t$ 到最近整数的距离。对任意实数 $\\alpha,\\beta$，沿正整数 $q$ 是否总有\n$$\\liminf_{q\\to\\infty} q\\|q\\alpha\\|\\,\\|q\\beta\\|=0?$$',
      en: 'Write $\\|t\\|$ for the distance from $t$ to the nearest integer. For all real $\\alpha,\\beta$, do positive integers $q$ satisfy\n$$\\liminf_{q\\to\\infty} q\\|q\\alpha\\|\\,\\|q\\beta\\|=0?$$',
    },
    known: {
      zh: '若 $\\inf_{q\\ge1}q\\|q\\alpha\\|=0$，利用 $\\|q\\beta\\|\\le1/2$ 即可得到结论。交换坐标也成立。Cassels 与 Swinnerton-Dyer 还证明了两数同属一个三次数域的情形。',
      en: 'If $\\inf_{q\\ge1}q\\|q\\alpha\\|=0$, the bound $\\|q\\beta\\|\\le1/2$ suffices, and similarly with the coordinates reversed. Cassels and Swinnerton-Dyer also proved the case of two elements of the same cubic field.',
    },
    gap: {
      zh: '反例的两个坐标都必须是坏逼近数，即各自满足 $\\inf_{q\\ge1}q\\|qx\\|>0$。分别控制两个连分数，仍无法保证同一分母使乘积足够小。',
      en: 'Both coordinates of an exception must be badly approximable, meaning $\\inf_{q\\ge1}q\\|qx\\|>0$ for each coordinate. Separate continued fraction bounds do not produce a common denominator making the product small.',
    },
    direction: {
      zh: '设 $q_n$ 是 $\\alpha$ 的连分数第 $n$ 个收敛分数的分母。由 $q_n\\|q_n\\alpha\\|<1$，若能证明 $q_n\\beta$ 模一以零为聚点，就得到该点对的结论。这个充分条件只检查一列分母。',
      en: 'Let $q_n$ be the denominators of the convergents to $\\alpha$. Since $q_n\\|q_n\\alpha\\|<1$, it suffices that zero be an accumulation point of $q_n\\beta$ modulo one. This sufficient test examines only one sequence of denominators.',
    },
    source: {
      title:
        'Einsiedler, Katok & Lindenstrauss · Invariant measures and the set of exceptions to Littlewood’s conjecture',
      url: paperLink(realExceptions),
    },
    references: [survey],
    timeline: [realExceptions],
  },
  {
    id: 'littlewood-mixed',
    field: 'approximation',
    checked: '2026-12-15',
    title: { zh: '混合 Littlewood 猜想：任意整除链', en: 'Mixed Littlewood conjecture for divisibility chains' },
    statement: {
      zh: '取严格递增的正整数列 $1=D_0<D_1<\\cdots$，满足 $D_k\\mid D_{k+1}$。令 $|q|_D=1/\\max\\{D_k:D_k\\mid q\\}$。对每条这样的链和每个实数 $x$，是否有\n$$\\liminf_{q\\to\\infty}q|q|_D\\,\\|qx\\|=0,$$\n其中 $q$ 取正整数，$\\|t\\|$ 是到最近整数的距离？',
      en: 'Take positive integers $1=D_0<D_1<\\cdots$ with $D_k\\mid D_{k+1}$. Set $|q|_D=1/\\max\\{D_k:D_k\\mid q\\}$. For every such chain and every real $x$, is\n$$\\liminf_{q\\to\\infty}q|q|_D\\,\\|qx\\|=0,$$\nwhere $q$ runs over positive integers and $\\|t\\|$ denotes distance to the nearest integer?',
    },
    known: {
      zh: 'Bugeaud 综述的定理 17 适用于连分数删去有限项后每个有限前缀都反复出现的情形。这包括所有实二次无理数，且无需假设相邻两项的比值有界。',
      en: 'Theorem 17 in Bugeaud’s survey applies when, after deleting finitely many continued fraction digits, every finite prefix of the tail recurs infinitely often. This covers all real quadratic irrationals, even for unbounded ratios of successive chain elements.',
    },
    gap: {
      zh: '部分商有界并不保证存在这样的回归尾部。若每个尾部都有不再出现的前缀，上述定理无法判定这条链上的下极限。',
      en: 'Bounded partial quotients do not guarantee such a recurrent tail. If every tail has a prefix that never returns, this theorem leaves the limit inferior undecided.',
    },
    direction: {
      zh: '对无理数 $x$ 研究 $c(D_kx)$，其中 $c(y)=\\inf_{m\\ge1}m\\|my\\|$。取 $q=mD_k$ 给出 $q|q|_D\\le m$；反过来，对每个 $q$ 取整除它的最大 $D_k$ 即取等号。因此目标等价于 $\\inf_k c(D_kx)=0$。',
      en: 'For irrational $x$, study $c(D_kx)$, where $c(y)=\\inf_{m\\ge1}m\\|my\\|$. Taking $q=mD_k$ gives $q|q|_D\\le m$; conversely, choosing the largest $D_k$ dividing each $q$ gives equality. Thus the target is equivalent to $\\inf_k c(D_kx)=0$.',
    },
    source: survey,
    references: [
      {
        title: 'Bugeaud, Drmota & de Mathan · On a mixed Littlewood conjecture in Diophantine approximation',
        url: 'https://doi.org/10.4064/aa128-2-2',
      },
    ],
  },
  {
    id: 'littlewood-p-adic',
    field: 'approximation',
    checked: '2026-12-15',
    title: { zh: '任意素数的 p 进 Littlewood 猜想', en: 'The p-adic Littlewood conjecture for all primes' },
    parent: {
      id: 'littlewood-mixed',
      kind: 'special',
      explanation: {
        zh: '对任意素数 $p$ 取 $D_k=p^k$。整除 $q$ 的最大链元素是 $p^{v_p(q)}$，故 $|q|_D=|q|_p$。',
        en: 'For any prime $p$, take $D_k=p^k$. The largest chain element dividing $q$ is $p^{v_p(q)}$, so $|q|_D=|q|_p$.',
      },
    },
    statement: {
      zh: '对正整数 $q$ 记 $v_p(q)$ 为 $p$ 在 $q$ 中的指数，$|q|_p=p^{-v_p(q)}$，$\\|t\\|$ 为到最近整数的距离。对每个素数 $p$ 和每个实数 $x$，是否有\n$$\\liminf_{q\\to\\infty}q|q|_p\\,\\|qx\\|=0?$$',
      en: 'For positive integers $q$, let $v_p(q)$ be the exponent of $p$ in $q$, put $|q|_p=p^{-v_p(q)}$, and write $\\|t\\|$ for distance to the nearest integer. For every prime $p$ and real $x$, is\n$$\\liminf_{q\\to\\infty}q|q|_p\\,\\|qx\\|=0?$$',
    },
    known: {
      zh: '固定 $p$ 后例外集 $E_p$ 的 Hausdorff 维数为零。若存在一个例外点，预印本给出的对数尺度下界意味着存在连续统多个例外点。',
      en: 'For fixed $p$ the exceptional set $E_p$ has Hausdorff dimension zero. Given even one exception, a logarithmic lower bound in a preprint would imply continuum many exceptions.',
    },
    gap: {
      zh: '当 $r$ 趋于零时，$1/\\log(1/r)$ 比任意正幂 $r^s$ 衰减得慢。对数测度为正与维数为零相容，故这两个估计无法判定 $E_p$ 是否为空。',
      en: 'As $r$ tends to zero, $1/\\log(1/r)$ decays more slowly than any positive power $r^s$. Positive logarithmic measure is compatible with dimension zero, so the two estimates do not decide emptiness of $E_p$.',
    },
    direction: {
      zh: '对固定的 $p$，若能构造 $E_p$ 的覆盖，使各覆盖集直径的对数规范之和任意小，便可利用条件性下界排除反例。仅在幂次尺度上改进覆盖还不够。',
      en: 'For a fixed $p$, seek covers of $E_p$ with arbitrarily small total logarithmic gauge of their diameters. The conditional lower bound would then rule out exceptions. Improving a power-scale estimate alone does not suffice.',
    },
    source: {
      title: 'Einsiedler & Kleinbock · Measure rigidity and p-adic Littlewood-type problems',
      url: paperLink(padicExceptions),
    },
    references: [
      {
        title:
          'Badziahin, Pavlenkov & Zorin · Positive Logarithmic Hausdorff Measures of Exceptional Sets for the p-adic and t-adic Littlewood Conjectures',
        url: paperLink(logarithmicMeasure),
      },
      survey,
    ],
    timeline: [padicExceptions, logarithmicMeasure],
  },
  {
    id: 'littlewood-2-adic',
    field: 'approximation',
    checked: '2026-12-15',
    title: {
      zh: '2 进 Littlewood 猜想与倍增轨道的部分商',
      en: 'The 2-adic Littlewood conjecture and partial quotients along doubling orbits',
    },
    parent: {
      id: 'littlewood-p-adic',
      kind: 'special',
      explanation: {
        zh: '取 $p=2$。写 $q=2^km$，其中 $m$ 为奇数，则 $q|q|_2=m$。因此只需考察倍增轨道上的奇数分母。',
        en: 'Set $p=2$. Writing $q=2^km$ with $m$ odd gives $q|q|_2=m$, so one need only consider odd denominators along the doubling orbit.',
      },
    },
    statement: {
      zh: '写无理数 $y=[a_0(y);a_1(y),\\ldots]$，令 $M(y)=\\sup_{n\\ge1}a_n(y)$，不计整数部分。对每个无理数 $x$，是否有\n$$\\sup_{k\\ge0}M(2^kx)=\\infty?$$',
      en: 'For irrational $y=[a_0(y);a_1(y),\\ldots]$, put $M(y)=\\sup_{n\\ge1}a_n(y)$, omitting the integer part. For every irrational $x$, is\n$$\\sup_{k\\ge0}M(2^kx)=\\infty?$$',
    },
    known: {
      zh: '部分商一致有界等价于存在 $c>0$ 使所有 $k\\ge0,m\\ge1$ 都满足 $m\\|m2^kx\\|\\ge c$，其中双竖线表示到最近整数的距离。若 $m$ 为偶数，可把其中的 2 因子移入 $2^k$，左边只会减小。这正是 2 进版反例的条件。',
      en: 'Uniform boundedness of the digits is equivalent to a common $c>0$ with $m\\|m2^kx\\|\\ge c$ for all $k\\ge0,m\\ge1$, where the norm is distance to the nearest integer. Moving factors of two from $m$ into $2^k$ only decreases the left side. This is exactly the condition for a 2-adic counterexample.',
    },
    gap: {
      zh: '对每个固定 $k$ 都有 $M(2^kx)<\\infty$，与对所有 $k$ 存在共同上界是两个不同的断言。即便所有轨道点都是二次无理数，各自的上界也可能随 $k$ 增长。',
      en: 'Finiteness of $M(2^kx)$ for each fixed $k$ differs from a common bound for all $k$. Even when every orbit point is a quadratic irrational, individual bounds can grow with $k$.',
    },
    direction: {
      zh: '固定候选上界 $C$，研究连分数乘二时哪些有限前缀必然迫使后续某个部分商超过 $C$。要排除所有反例，需要对任意有限 $C$ 证明不存在始终避开这些前缀的轨道。',
      en: 'Fix a candidate bound $C$ and study which finite continued fraction prefixes force a digit above $C$ under repeated doubling. To exclude all exceptions one needs to rule out orbits avoiding these prefixes for every finite $C$.',
    },
    source: {
      title: 'Vitorino & Vukusic · Some bounds related to the 2-adic Littlewood conjecture',
      url: paperLink(partialQuotients),
    },
    references: [survey],
    timeline: [partialQuotients],
  },
];

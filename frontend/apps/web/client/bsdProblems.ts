import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

export const bsdSource = {
  title: 'A. Wiles · The Birch and Swinnerton-Dyer Conjecture, p. 2, conjecture and Remark 1',
  url: 'https://www.claymath.org/wp-content/uploads/2022/05/birchswin.pdf#page=2',
};

export const rankDensity: Milestone = {
  arxiv: '1407.1826',
  posted: '2014-07',
  authors: 'M. Bhargava, C. Skinner & W. Zhang',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '按论文所用的高度排序，作者证明超过 $66\\%$ 的有理数域上椭圆曲线满足 BSD 秩等式。这是全体曲线中的比例，不是解析秩为 $2$ 的曲线中的比例。',
    en: 'Ordered by the height used in the paper, more than $66\\%$ of elliptic curves over the rationals satisfy the BSD rank equality. The denominator counts all curves, not only those of analytic rank $2$.',
  },
};

const rankOne: Milestone = {
  arxiv: '1512.06894',
  posted: '2015-12',
  authors: 'D. Jetchev, C. Skinner & X. Wan',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '对解析秩为 $1$ 的半稳定椭圆曲线 $E/\\mathbb Q$，若素数 $p\\ge5$ 处有好约化，且 $E[p]$ 作为 Galois 表示不可约，则作者证明首项公式的 $p$ 部分。这里只比较该素数处的赋值。',
    en: 'For a semistable elliptic curve $E/\\mathbb Q$ of analytic rank $1$, the authors prove the $p$-part of the formula for primes $p\\ge5$ of good reduction with irreducible Galois representation $E[p]$. This compares valuations at that prime only.',
  },
};

const model: Milestone = {
  arxiv: '1304.3971',
  posted: '2013-04',
  authors: 'Bhargava, Kane, Lenstra, Poonen & Rains',
  status: 'archive',
  kind: 'prediction',
  summary: {
    zh: '作者构造了 $p$ 进短正合列的概率分布，并猜测它描述椭圆曲线族中的 Kummer 正合列。模型的构造是定理；它与曲线统计分布的对应是猜想，不能据此断言每条曲线的 $\\operatorname{Sha}$ 有限。',
    en: 'The authors construct a probability distribution on short exact sequences of $p$-primary groups. Its proposed agreement with the distribution of Kummer sequences in families of elliptic curves is conjectural. The model does not prove finiteness of $\\operatorname{Sha}$ for each curve.',
  },
};

const twists: Milestone = {
  arxiv: '2207.05143',
  posted: '2022-07',
  authors: 'A. Smith',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: 'Smith 给出可计算 $\\ell^\\infty$-Selmer 群在特定 $\\ell$ 次扭曲族中分布的条件，并证明给定阿贝尔簇的二次扭曲族平均秩有界。平均秩有界并不逐条确定 Selmer 余秩。',
    en: 'Smith gives conditions for computing the distribution of $\\ell^\\infty$-Selmer groups in degree-$\\ell$ twist families and bounds average rank in quadratic twist families of a fixed abelian variety. An average rank bound does not determine each Selmer corank.',
  },
};

const selmerSource = {
  title:
    'Bhargava, Kane, Lenstra, Poonen & Rains · Modeling the distribution of ranks, Selmer groups, and Shafarevich-Tate groups of elliptic curves',
  url: paperLink(model),
};

export const bsdProblems: OpenProblem[] = [
  {
    id: 'bsd-refined',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: { zh: '精细 BSD 猜想：中心首项与算术不变量', en: 'Refined BSD: the leading term and arithmetic invariants' },
    parent: {
      id: 'bsd-rank',
      kind: 'stronger',
      explanation: {
        zh: '精细公式右端有限且严格为正。以代数秩 $r$ 为指数除去 $(s-1)^r$ 后极限非零且有限，恰好说明消失阶为 $r$。秩等式本身不确定首项系数。',
        en: 'The arithmetic side is finite and strictly positive. A finite nonzero limit after dividing by $(s-1)^r$ for algebraic rank $r$ forces vanishing order exactly $r$. The rank equality alone does not specify the coefficient.',
      },
    },
    statement: {
      zh: '对任意椭圆曲线 $E/\\mathbb Q$，令 $r=\\operatorname{rank}E(\\mathbb Q)$，$L(E,s)$ 包含坏约化处的 Euler 因子，中心为 $1$。Tate–Shafarevich 群 $\\operatorname{Sha}(E/\\mathbb Q)$ 是否有限，且是否有\n$$\\lim_{s\\to1}\\frac{L(E,s)}{(s-1)^r}=\\frac{\\Omega_E R_E\\,\\#\\operatorname{Sha}(E/\\mathbb Q)\\prod_p c_p}{(\\#E(\\mathbb Q)_{\\rm tors})^2}\\,?$$\n这里 $\\Omega_E$ 是极小 Néron 微分绝对值在全部实点上的积分，$R_E$ 为 Néron–Tate 调节子（秩零时取 $1$），$c_p$ 为有限素数处的 Tamagawa 数，分母是有理挠点群阶的平方。',
      en: 'For every elliptic curve $E/\\mathbb Q$, let $r=\\operatorname{rank}E(\\mathbb Q)$ and include the local factors at bad primes in the Hasse–Weil function with center $1$. Is the Tate–Shafarevich group $\\operatorname{Sha}(E/\\mathbb Q)$ finite, with\n$$\\lim_{s\\to1}\\frac{L(E,s)}{(s-1)^r}=\\frac{\\Omega_E R_E\\,\\#\\operatorname{Sha}(E/\\mathbb Q)\\prod_p c_p}{(\\#E(\\mathbb Q)_{\\rm tors})^2}\\,?$$\nHere $\\Omega_E$ integrates the absolute minimal Néron differential over all real points, $R_E$ is the Néron–Tate regulator ($1$ in rank zero), and $c_p$ are the finite Tamagawa numbers. The denominator is the square of the rational torsion order.',
    },
    known: {
      zh: '解析秩为 $0$ 或 $1$ 时，秩等式及 Tate–Shafarevich 群有限性已知。首项公式还需要精确确定这个有限群的阶，不能只证明其有限。',
      en: 'For analytic rank $0$ or $1$, the rank equality and finiteness of the Tate–Shafarevich group are known. The leading coefficient requires its exact order, not just finiteness.',
    },
    gap: {
      zh: '对一般曲线，怎样从中心首项同时恢复高度配对的行列式和局部处处可解却没有有理点的主齐性空间所贡献的因子？',
      en: 'For a general curve, how does the leading term recover both the height determinant and the contribution of locally soluble torsors without rational points?',
    },
    direction: {
      zh: '先在同源类内比较极小微分、自由部分的格指数和各处 Tamagawa 数的变化，再隔离固定素数处仍需证明的赋值等式。',
      en: 'Compare minimal differentials, lattice indices on the free part and Tamagawa numbers within an isogeny class. Isolate the remaining valuation identity at a fixed prime.',
    },
    source: bsdSource,
    references: [
      {
        title:
          'Jetchev, Skinner & Wan · The Birch and Swinnerton-Dyer Formula for Elliptic Curves of Analytic Rank One',
        url: paperLink(rankOne),
      },
    ],
    timeline: [rankOne],
  },
  {
    id: 'bsd-rank-two',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: '解析秩为二的椭圆曲线的代数秩是否为二？',
      en: 'Algebraic rank two for elliptic curves of analytic rank two',
    },
    parent: {
      id: 'bsd-rank',
      kind: 'special',
      explanation: {
        zh: '在秩等式中固定 $\\operatorname{ord}_{s=1}L(E,s)=2$。这里不预设代数秩、Selmer 余秩或 Tate–Shafarevich 群的有限性。',
        en: 'Specialize the rank equality to $\\operatorname{ord}_{s=1}L(E,s)=2$. No algebraic rank, Selmer corank or finiteness of the Tate–Shafarevich group is assumed.',
      },
    },
    statement: {
      zh: "对每条椭圆曲线 $E/\\mathbb Q$，若 $L(E,1)=L'(E,1)=0$ 且 $L''(E,1)\\ne0$，是否必有 $\\dim_{\\mathbb Q}(E(\\mathbb Q)\\otimes_{\\mathbb Z}\\mathbb Q)=2$？",
      en: "For every elliptic curve $E/\\mathbb Q$ with $L(E,1)=L'(E,1)=0$ and $L''(E,1)\\ne0$, must $\\dim_{\\mathbb Q}(E(\\mathbb Q)\\otimes_{\\mathbb Z}\\mathbb Q)=2$?",
    },
    known: {
      zh: '两个有理点的 Néron–Tate 高度配对行列式非零即可证明秩至少为 $2$。对任意素数 $p$，下降法给出上界 $\\dim_{\\mathbb F_p}\\operatorname{Sel}_p(E/\\mathbb Q)-\\dim_{\\mathbb F_p}E(\\mathbb Q)[p]$。这两个界未必相合。',
      en: 'A nonzero Néron–Tate height determinant for two rational points proves rank at least $2$. For any prime $p$, descent gives the upper bound $\\dim_{\\mathbb F_p}\\operatorname{Sel}_p(E/\\mathbb Q)-\\dim_{\\mathbb F_p}E(\\mathbb Q)[p]$. The bounds need not coincide.',
    },
    gap: {
      zh: "如何利用 $L''(E,1)\\ne0$ 产生两个独立有理点，同时排除第三个独立方向？仅在单条曲线上找到两个点只能给出下界。",
      en: "How can $L''(E,1)\\ne0$ produce two independent rational points and also rule out a third independent direction? Exhibiting two points alone gives only a lower bound.",
    },
    direction: {
      zh: '在解析秩已严格确定的二次扭曲族中，对比二次下降与四次下降。追踪哪些 $2$-Selmer 类不能提升为 $4$-Selmer 类，并将其与来自有理点的类分开。',
      en: 'In quadratic twists with rigorously certified analytic rank, compare 2- and 4-descent. Track which 2-Selmer classes do not lift to 4-Selmer classes and distinguish them from classes of rational points.',
    },
    source: bsdSource,
    references: [
      selmerSource,
      {
        title:
          'Bhargava & Shankar · The average size of the 5-Selmer group of elliptic curves is 6, and the average rank is less than 1',
        url: 'https://arxiv.org/abs/1312.7859',
      },
    ],
  },
  {
    id: 'sha-finite',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: { zh: 'Tate–Shafarevich 群的有限性', en: 'Finiteness of the Tate–Shafarevich group' },
    parent: {
      id: 'bsd-refined',
      kind: 'weaker',
      explanation: {
        zh: '这里采用的精细 BSD 猜想显式要求 $\\operatorname{Sha}$ 有限。只证明有限性既没有计算它的阶，也没有确定中心消失阶。',
        en: 'The refined BSD statement here explicitly requires finite $\\operatorname{Sha}$. Finiteness alone neither computes its order nor determines the central order of vanishing.',
      },
    },
    statement: {
      zh: '设 $E/\\mathbb Q$ 为椭圆曲线，$v$ 遍历有理数域的所有地方（包括实地方）。局部化映射的核\n$$\\operatorname{Sha}(E/\\mathbb Q)=\\ker\\!\\left(H^1(\\mathbb Q,E)\\longrightarrow\\prod_v H^1(\\mathbb Q_v,E)\\right)$$\n是否总是有限群？它分类在每个完备化上都有点的 $E$-主齐性空间，按同构取类。',
      en: 'For an elliptic curve $E/\\mathbb Q$, let $v$ run over all places, including the real one. Is the localization kernel\n$$\\operatorname{Sha}(E/\\mathbb Q)=\\ker\\!\\left(H^1(\\mathbb Q,E)\\longrightarrow\\prod_v H^1(\\mathbb Q_v,E)\\right)$$\nalways finite? Its classes represent isomorphism classes of $E$-torsors having points over every completion.',
    },
    known: {
      zh: '对固定的 $n\\ge2$，有限的 $n$-Selmer 群满射到 $\\operatorname{Sha}[n]$。这不能给出整个群的阶的上界。解析秩至多为 $1$ 时，Kolyvagin 等人的工作给出整个群有限。',
      en: 'For fixed $n\\ge2$, the finite $n$-Selmer group surjects onto $\\operatorname{Sha}[n]$. This gives no bound for the whole group. In analytic rank at most $1$, work of Kolyvagin and others gives finiteness of the entire group.',
    },
    gap: {
      zh: '即使对每个素数 $p$ 都证明了 $p$ 幂挠子群有限，还须证明对同一条曲线，只有有限多个素数给出非零部分。',
      en: 'Even finiteness of each $p$-primary component leaves a second issue: for one fixed curve, only finitely many primes may contribute nontrivially.',
    },
    direction: {
      zh: '把问题分成两步：对固定素数控制各层 $p^m$-下降中的可除类，再对充分大的素数证明 $p$-Selmer 类全来自有理点。',
      en: 'Separate control of divisible classes through successive $p^m$-descents at a fixed prime from showing that all $p$-Selmer classes come from rational points for sufficiently large primes.',
    },
    source: bsdSource,
    references: [selmerSource],
    timeline: [model],
  },
  {
    id: 'selmer-two-corank',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: '2 幂 Selmer 群的余秩与有理点的秩',
      en: 'The 2-primary Selmer corank and the rank of rational points',
    },
    parent: {
      id: 'sha-finite',
      kind: 'weaker',
      explanation: {
        zh: '整个群有限则 $\\operatorname{Sha}[2^\\infty]$ 有限。由 Kummer 正合列，后者等价于 $2^\\infty$-Selmer 余秩等于有理点的秩。这一等式不控制奇素数部分。',
        en: 'Finiteness of the whole group implies finite $\\operatorname{Sha}[2^\\infty]$. By the Kummer sequence the latter is equivalent to the 2-primary Selmer corank equalling the rational rank. It gives no control at odd primes.',
      },
    },
    statement: {
      zh: '对每条椭圆曲线 $E/\\mathbb Q$，令 $S=\\varinjlim_m\\operatorname{Sel}_{2^m}(E/\\mathbb Q)$，记 $S^\\vee$ 为 Pontryagin 对偶。是否总有\n$$\\operatorname{rank}_{\\mathbb Z_2}S^\\vee=\\operatorname{rank}E(\\mathbb Q)\\,?$$\n左侧是余秩，不是单层 $2$-Selmer 群的 $\\mathbb F_2$ 维数。',
      en: 'For every elliptic curve $E/\\mathbb Q$, put $S=\\varinjlim_m\\operatorname{Sel}_{2^m}(E/\\mathbb Q)$ and let $S^\\vee$ denote its Pontryagin dual. Must\n$$\\operatorname{rank}_{\\mathbb Z_2}S^\\vee=\\operatorname{rank}E(\\mathbb Q)\\,?$$\nThe left side is a corank, not the dimension of the finite-level 2-Selmer group over $\\mathbb F_2$.',
    },
    known: {
      zh: '令 $D=\\mathbb Q_2/\\mathbb Z_2$。取 Kummer 正合列的直极限得到\n$$0\\to E(\\mathbb Q)\\otimes D\\to S\\to\\operatorname{Sha}(E/\\mathbb Q)[2^\\infty]\\to0.$$\n末项的对偶是有限生成 $\\mathbb Z_2$-模，因此末项余秩为零等价于它有限。',
      en: 'Set $D=\\mathbb Q_2/\\mathbb Z_2$. Taking direct limits of Kummer sequences gives\n$$0\\to E(\\mathbb Q)\\otimes D\\to S\\to\\operatorname{Sha}(E/\\mathbb Q)[2^\\infty]\\to0.$$\nThe last term has finitely generated dual over $\\mathbb Z_2$, so its corank vanishes exactly when it is finite.',
    },
    gap: {
      zh: '怎样排除 $\\operatorname{Sha}[2^\\infty]$ 中的 $\\mathbb Q_2/\\mathbb Z_2$ 副本？有限多个下降层的计算不能排除在更高层仍能相容提升的类。',
      en: 'Can one rule out copies of $\\mathbb Q_2/\\mathbb Z_2$ inside $\\operatorname{Sha}[2^\\infty]$? Finitely many descents alone cannot exclude compatible lifts through all higher levels.',
    },
    direction: {
      zh: '在固定曲线上考察 $\\operatorname{Sel}_{2^m}\\to\\operatorname{Sel}_2$ 的像随 $m$ 的变化，比较稳定像与 $E(\\mathbb Q)/2E(\\mathbb Q)$ 的 Kummer 像。',
      en: 'For a fixed curve, study how the images of $\\operatorname{Sel}_{2^m}\\to\\operatorname{Sel}_2$ change with $m$. Compare the stable image with the Kummer image of $E(\\mathbb Q)/2E(\\mathbb Q)$.',
    },
    source: selmerSource,
    references: [
      bsdSource,
      {
        title: 'A. Smith · The distribution of ℓ∞-Selmer groups in degree ℓ twist families II',
        url: paperLink(twists),
      },
    ],
    timeline: [twists],
  },
];

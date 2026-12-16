import type { OpenProblem } from './openProblems';
import {
  chernGapTimeline,
  dkTimeline,
  foulkesIdealTimeline,
  orlovTimeline,
  quadraticTimeline,
} from './researchTimeline';

const quadratic = {
  title: 'R. Zhang · Dynamical uniform boundedness for unicritical polynomials (preprint, 2026)',
  url: 'https://arxiv.org/abs/2609.13431',
};
const poonen =
  'B. Poonen · The complete classification of rational preperiodic points of quadratic polynomials over Q: a refined conjecture';
const plethysm = {
  title: 'H. Zhu · Plethysm and orbit harmonics, §3, Conjecture 3.2 (preprint, 2026)',
  url: 'https://arxiv.org/pdf/2602.12623#page=7',
};
const chern = {
  title:
    'Ge, Tan, Yan & Zhang · The second gap and rigidity in Chern’s conjecture with constant cubic trace, introduction (preprint, 2026)',
  url: 'https://arxiv.org/pdf/2609.27661#page=1',
};
const pinching = {
  title:
    'Li, Xu, Xu & Zhao · On Chern conjecture for complete minimal hypersurfaces with constant scalar curvature in spheres, pp. 1–2 (preprint, 2026)',
  url: 'https://arxiv.org/pdf/2611.40480#page=1',
};

export const modernProblems: OpenProblem[] = [
  {
    id: 'dk-equivalence',
    timeline: dkTimeline,
    field: 'algebraic',
    checked: '2026-12-14',
    title: {
      zh: 'Kawamata 的 DK 猜想：K 等价能否推出导出等价？',
      en: 'Kawamata’s DK conjecture: does K-equivalence imply derived equivalence?',
    },
    statement: {
      zh: '设 $X,Y$ 为光滑复射影簇，存在光滑射影簇 $Z$ 及双有理态射 $f:Z\\to X$、$g:Z\\to Y$，使典范除子的拉回满足 $f^*K_X\\sim g^*K_Y$（线性等价）。是否一定有有界凝聚层导出范畴的正合等价 $D^b(\\mathrm{Coh}\\,X)\\simeq D^b(\\mathrm{Coh}\\,Y)$？',
      en: 'Let $X,Y$ be smooth complex projective varieties. Suppose a smooth projective $Z$ admits birational morphisms $f:Z\\to X$ and $g:Z\\to Y$ with linearly equivalent pullbacks $f^*K_X\\sim g^*K_Y$. Must there be an exact equivalence $D^b(\\mathrm{Coh}\\,X)\\simeq D^b(\\mathrm{Coh}\\,Y)$ between their bounded derived categories of coherent sheaves?',
    },
    known: {
      zh: '对 $D_5$ 型简单 flop，已有通过例外对象的突变构造导出等价的结果。另有预印本给出严格 K 不等式方向的反例；其假设不是这里的 K 等价。',
      en: 'For simple flops of type $D_5$, mutations of exceptional objects have produced derived equivalences. A separate preprint reports counterexamples for the strict K-inequality direction, not for K-equivalence.',
    },
    gap: {
      zh: '不预设例外除子有特定齐性空间结构时，如何从典范除子拉回的等价构造范畴等价？',
      en: 'Can one construct an equivalence without prescribing a homogeneous geometry for the exceptional divisor?',
    },
    direction: {
      zh: '在有两种收缩的共同解消上比较两组半正交分解，逐项追踪例外部分经突变后能否匹配。',
      en: 'Compare the two semiorthogonal decompositions on a common resolution with two contractions. Track which exceptional pieces can be matched by mutations.',
    },
    source: {
      title:
        'Y. Kawamata · Birational geometry and derived categories, Definition 1.1 and Conjecture 1.2, first assertion',
      url: 'https://arxiv.org/pdf/1710.07370#page=2',
    },
    references: [
      { title: 'Derived equivalence for the simple flop of type D₅', url: 'https://arxiv.org/abs/2410.20446' },
      {
        title:
          'Counterexamples to the inequality part of the DK conjecture in every dimension at least three (preprint, 2026)',
        url: 'https://arxiv.org/abs/2612.01502',
      },
    ],
  },
  {
    id: 'orlov-chow',
    timeline: orlovTimeline,
    field: 'algebraic',
    checked: '2026-12-14',
    title: {
      zh: 'Orlov 猜想：导出等价与有理 Chow 动机',
      en: 'Orlov’s conjecture on derived equivalence and rational Chow motives',
    },
    statement: {
      zh: '给定光滑复射影簇 $X,Y$ 及其有界凝聚层导出范畴的 $\\mathbb C$ 线性正合等价，是否必有 $h(X)_{\\mathbb Q}\\cong h(Y)_{\\mathbb Q}$，其中对应按有理等价取商，系数取有理数，不允许额外的 Tate 扭曲？',
      en: 'Given a $\\mathbb C$-linear exact equivalence of the bounded derived categories of coherent sheaves of smooth complex projective varieties $X,Y$, must $h(X)_{\\mathbb Q}\\cong h(Y)_{\\mathbb Q}$ as Chow motives with rational coefficients, modulo rational equivalence and without extra Tate twists?',
    },
    known: {
      zh: 'Orlov 的定理 1 处理了 Fourier–Mukai 核的支撑维数等于簇维数的等价。对 $K3^{[n]}$ 型超 Kähler 簇，Maulik、Shen 与 Yin 的预印本给出同调动机的同构；同调等价比有理等价弱。',
      en: 'Orlov’s Theorem 1 treats equivalences whose Fourier–Mukai kernel has support of dimension equal to that of the varieties. For hyper-Kähler varieties of $K3^{[n]}$ type, a preprint by Maulik, Shen and Yin gives an isomorphism of homological motives. Homological equivalence is weaker than rational equivalence.',
    },
    gap: {
      zh: '核的支撑维数较大时，能否在有理等价下找到互逆的纯余维对应？',
      en: 'For kernels with larger support, can one obtain inverse correspondences of the required pure codimension modulo rational equivalence?',
    },
    direction: {
      zh: '把核与逆核的 Mukai 向量按余维分解，计算复合中来自不同余维的交叉项，检验它们能否在 Chow 群中消去。',
      en: 'Decompose the Mukai vectors of the kernel and its inverse by codimension. Track the mixed terms in their composition and test whether they cancel in the Chow group.',
    },
    source: {
      title: 'D. Orlov · Derived categories of coherent sheaves and motives, Conjecture 1, p. 2; Theorem 1, p. 3',
      url: 'https://arxiv.org/pdf/math/0512620#page=2',
    },
    references: [
      {
        title:
          'Maulik, Shen & Yin · On the Orlov conjecture for hyper-Kähler varieties via hyperholomorphic bundles (preprint, 2026)',
        url: 'https://arxiv.org/abs/2601.20289',
      },
    ],
  },
  {
    id: 'quadratic-uniformity',
    timeline: quadraticTimeline,
    field: 'arithmetic',
    checked: '2026-12-14',
    title: {
      zh: '有理二次多项式预周期点的一致有界性',
      en: 'Uniform boundedness of rational preperiodic points for quadratic polynomials',
    },
    statement: {
      zh: '对 $c\\in\\mathbb Q$，令 $f_c(z)=z^2+c$。若 $x\\in\\mathbb Q$ 的前向轨道 $\\{f_c^j(x):j\\ge0\\}$ 有限，则称它为预周期点。是否存在与 $c$ 无关的常数 $B$，使每个 $f_c$ 的有理预周期点数都不超过 $B$？这里只计仿射点。',
      en: 'For $c\\in\\mathbb Q$ put $f_c(z)=z^2+c$. A point $x\\in\\mathbb Q$ is preperiodic if its forward orbit $\\{f_c^j(x):j\\ge0\\}$ is finite. Is there a constant $B$ independent of $c$ bounding the number of rational preperiodic points of every $f_c$? Count only affine points.',
    },
    known: {
      zh: '固定 $c$ 时，Northcott 定理给出有限性。Zhang 的 2026 年预印本在二次情形给出了依赖于一族动力分圆曲线的 Jacobian 的 Mordell–Weil 秩界的条件性结果。',
      en: 'Northcott’s theorem gives finiteness for each fixed $c$. In degree two, a 2026 preprint by Zhang gives a conditional result assuming rank bounds for the Jacobians of a family of dynatomic curves.',
    },
    gap: {
      zh: '能否在参数 $c$ 的高度无界时，同时控制周期与进入周期之前的尾长？',
      en: 'Can both cycle lengths and preperiodic tail lengths be controlled as the height of $c$ becomes unbounded?',
    },
    direction: {
      zh: '分别研究标记周期点和标记前像链的参数曲线。若周期与尾长均有统一上界，有限多个迭代方程的次数就给出总点数上界。',
      en: 'Study parameter curves marking cycles and chains of preimages separately. Uniform bounds on both lengths would bound the total via the degrees of finitely many iterate equations.',
    },
    source: {
      title: `${poonen}, Conjecture 1, p. 1 (quadratic polynomial case)`,
      url: 'https://arxiv.org/pdf/math/9512217#page=1',
    },
    references: [quadratic],
  },
  {
    id: 'quadratic-periods',
    field: 'arithmetic',
    checked: '2026-12-14',
    title: {
      zh: '有理二次多项式能否出现长度至少为四的有理周期？',
      en: 'Can a rational quadratic polynomial have a rational cycle of length at least four?',
    },
    statement: {
      zh: '对任意 $c,x\\in\\mathbb Q$，若 $f_c(z)=z^2+c$ 满足 $f_c^N(x)=x$，且 $N$ 是满足等式的最小正整数，是否必有 $N\\le3$？每个有理二次多项式都可经有理仿射共轭化成此形式。',
      en: 'For $c,x\\in\\mathbb Q$ let $f_c(z)=z^2+c$. If $N$ is the least positive integer with $f_c^N(x)=x$, must $N\\le3$? Every quadratic polynomial over the rationals is affinely conjugate over the rationals to one of this form.',
    },
    known: {
      zh: 'Poonen 在猜想 2 后列出了精确周期 $4$ 和 $5$ 已被排除的结果。仅满足 $f_c^N(x)=x$ 的点，周期也可能是 $N$ 的真因子。',
      en: 'Poonen records the exclusion of exact periods $4$ and $5$ after Conjecture 2. The equation $f_c^N(x)=x$ alone also admits periods properly dividing $N$.',
    },
    gap: {
      zh: '能否用对 $N$ 一致的论证排除所有更长的有理周期，而不逐条求解每条参数曲线？',
      en: 'Can all longer rational cycles be excluded by an argument uniform in $N$, rather than computing rational points one curve at a time?',
    },
    direction: {
      zh: '对标记周期点的曲线取循环移位的商，比较商曲线有理点与可提升为有理周期的点，并剔除周期退化的参数。',
      en: 'Quotient the marked cycle curve by cyclic shift. Determine which rational points lift to rational cycles and remove parameters where the period drops.',
    },
    source: { title: `${poonen}, Conjecture 2, p. 2`, url: 'https://arxiv.org/pdf/math/9512217#page=2' },
    references: [
      {
        title: 'Simultaneous Rational Periodic Points of Degree-2 Rational Maps',
        url: 'https://arxiv.org/abs/2206.03526',
      },
      quadratic,
    ],
  },
  {
    id: 'foulkes',
    field: 'representation',
    checked: '2026-12-14',
    title: { zh: 'Foulkes 猜想：交换对称幂的次序', en: 'Foulkes’ conjecture on interchanging symmetric powers' },
    statement: {
      zh: '设整数 $a\\ge b\\ge 1$，$V$ 为有限维复向量空间。是否总存在 $\\mathrm{GL}(V)$ 等变的线性单射\n$$\\mathrm{Sym}^b(\\mathrm{Sym}^a V)\\hookrightarrow \\mathrm{Sym}^a(\\mathrm{Sym}^b V)\\,?$$\n等价地，完全齐次对称函数的复合之差 $h_a[h_b]-h_b[h_a]$ 的 Schur 展开系数是否全非负？',
      en: 'For integers $a\\ge b\\ge 1$ and a finite-dimensional complex vector space $V$, does there always exist a $\\mathrm{GL}(V)$-equivariant injection\n$$\\mathrm{Sym}^b(\\mathrm{Sym}^a V)\\hookrightarrow \\mathrm{Sym}^a(\\mathrm{Sym}^b V)\\,?$$\nEquivalently, is the difference of plethysms $h_a[h_b]-h_b[h_a]$ of complete homogeneous symmetric functions Schur-positive?',
    },
    known: {
      zh: '当 $b=2$ 时不等式成立。Zhu 的预印本用分次模满射给出了这一情形的另一种证明。复数域上的完全可约性把单射存在性转化为逐个不可约表示的重数比较。',
      en: 'The inequality holds for $b=2$. Zhu’s preprint gives another proof using a graded surjection. Over the complex numbers, complete reducibility turns existence of an injection into a comparison of irreducible multiplicities.',
    },
    gap: {
      zh: '如何对所有分拆同时控制两侧的重数差？猜想不要求某个预选的自然映射一定单射。',
      en: 'How can one control the multiplicity differences for all partitions? The conjecture does not require a particular natural map to be injective.',
    },
    direction: {
      zh: '把两侧写成等块集合划分上的置换表示的 Frobenius 特征，研究交换块数和块大小对同一 Specht 模重数的影响。',
      en: 'Realize both sides as Frobenius characteristics of permutation modules on uniform set partitions. Track the multiplicity of a fixed Specht module as block size and block count are exchanged.',
    },
    source: {
      title: 'H. Zhu · Plethysm and orbit harmonics, introduction (preprint, 2026)',
      url: 'https://arxiv.org/pdf/2602.12623#page=1',
    },
    references: [
      {
        title: 'A new order on integer partitions · Foulkes’ conjecture for one-part partitions',
        url: 'https://arxiv.org/abs/2010.15333',
      },
      plethysm,
    ],
  },
  {
    id: 'foulkes-ideals',
    timeline: foulkesIdealTimeline,
    field: 'representation',
    checked: '2026-12-14',
    parent: {
      id: 'foulkes',
      kind: 'stronger',
      explanation: {
        zh: '理想包含给出两个分次商环间的 $S_{ab}$ 等变满射。忘掉分次，源与目标的 Frobenius 特征分别为 $h_a[h_b]$ 与 $h_b[h_a]$，核的特征给出所需的 Schur 非负差。',
        en: 'Inclusion induces a graded $S_{ab}$-equivariant surjection of quotient rings. After forgetting degrees the source and target have Frobenius characteristics $h_a[h_b]$ and $h_b[h_a]$. Their difference is the characteristic of the kernel.',
      },
    },
    title: { zh: 'Zhu 猜想：等块集合划分的初始理想包含', en: 'Zhu’s ideal containment for uniform set partitions' },
    statement: {
      zh: '在 $[ab]=\\{1,\\ldots,ab\\}$ 上取由 $a$ 个大小为 $b$ 的无序块组成的划分。以 $x_{ij}$（$i<j$）记录两点是否同块，得到复仿射空间中的点集 $P_{a,b}$。记 $J_{a,b}$ 为其消没理想中所有非零多项式的最高次齐次部分生成的理想。对正整数 $a\\ge b$，是否总有 $J_{a,b}\\subseteq J_{b,a}$？',
      en: 'Partition $[ab]=\\{1,\\ldots,ab\\}$ into $a$ unordered blocks of size $b$. Encode each partition by indicators $x_{ij}$ of membership in the same block for $i<j$, giving a point set $P_{a,b}$ in complex affine space. Let $J_{a,b}$ be generated by the top homogeneous parts of all nonzero polynomials vanishing on this set. For positive integers $a\\ge b$, is $J_{a,b}\\subseteq J_{b,a}$?',
    },
    known: {
      zh: 'Zhu 的预印本定理 3.4 处理了 $b=2$。这里按总次数取最高齐次部分，并非取某个单项式序下的首项。',
      en: 'Theorem 3.4 of Zhu’s preprint treats $b=2$. The operation takes the highest homogeneous part by total degree, not a leading monomial in a chosen term order.',
    },
    gap: {
      zh: '在 $a>b\\ge3$ 时，能否把消没关系从一种块形状转移到另一种，同时保留最高齐次部分？',
      en: 'For $a>b\\ge3$, can vanishing relations be transported between the two block shapes while retaining the top homogeneous part?',
    },
    direction: {
      zh: '从原文问题 4.1 的生成元问题出发，按涉及的顶点数整理低次数关系，再检验交换块形状后能否用低次项修正。',
      en: 'Start with the generators sought in Problem 4.1. Group low-degree relations by the number of vertices involved and test whether lower-degree corrections suffice after exchanging block shapes.',
    },
    source: plethysm,
    references: [
      {
        title: 'H. Zhu · Theorem 3.4, p. 9; Problem 4.1, p. 20 (preprint, 2026)',
        url: 'https://arxiv.org/pdf/2602.12623#page=9',
      },
      { title: 'A new order on integer partitions', url: 'https://arxiv.org/abs/2010.15333' },
    ],
  },
  {
    id: 'chern-isoparametric',
    field: 'geometricAnalysis',
    checked: '2026-12-14',
    title: {
      zh: '强陈省身猜想：常标量曲率与等参性',
      en: 'The strong Chern conjecture: constant scalar curvature and isoparametricity',
    },
    statement: {
      zh: '设 $M^n$ 是浸入单位球面 $\\mathbb S^{n+1}$ 的闭连通极小超曲面，$n\\ge4$。记形算子为 $A$，假设 $S=|A|^2$ 为常数。由 Gauss 方程这等价于标量曲率 $n(n-1)-S$ 为常数。是否所有主曲率均为常数，即该超曲面等参？',
      en: 'Let $M^n$ be a closed connected minimal hypersurface immersed in the unit sphere $\\mathbb S^{n+1}$, with $n\\ge4$. Suppose the squared norm $S=|A|^2$ of the shape operator is constant. By the Gauss equation this means the scalar curvature $n(n-1)-S$ is constant. Must the hypersurface be isoparametric, with all principal curvatures constant?',
    },
    known: {
      zh: 'Simons 恒等式给出 $|\\nabla A|^2=S(S-n)$，故 $S\\le n$ 时形算子平行。高余维中已有预印本报告离散性猜想的反例，这些例子不属于这里的余维一情形。',
      en: 'Simons’ identity gives $|\\nabla A|^2=S(S-n)$, so the shape operator is parallel when $S\\le n$. A preprint reports counterexamples to discreteness in higher codimension. Those examples are not hypersurfaces.',
    },
    gap: {
      zh: '在 $S>n$ 时，如何由前两个幂和恒定推出整个主曲率谱不随位置改变？',
      en: 'For $S>n$, can constancy of the first two power sums force the entire principal curvature spectrum to be constant?',
    },
    direction: {
      zh: '在可定向双覆叠上研究高次迹 $\\operatorname{tr}(A^j)$ 的 Laplace 方程，先检验三次迹的振荡能否由 Codazzi 方程控制。',
      en: 'Study the Laplace equations for higher traces $\\operatorname{tr}(A^j)$ on the orientation double cover. First test whether the Codazzi equations control oscillation of the cubic trace.',
    },
    source: chern,
    references: [
      pinching,
      {
        title:
          'Firester & Tsiamis · On Chern’s conjecture for minimal submanifolds of the sphere (higher codimension, preprint, 2026)',
        url: 'https://arxiv.org/abs/2608.18074',
      },
    ],
  },
  {
    id: 'chern-second-gap',
    timeline: chernGapTimeline,
    field: 'geometricAnalysis',
    checked: '2026-12-14',
    parent: {
      id: 'chern-isoparametric',
      kind: 'weaker',
      explanation: {
        zh: '有 $g$ 个不同主曲率的极小等参超曲面满足 $S=(g-1)n$，故等参性排除了开区间 $(n,2n)$。仅排除此区间并不能给出所有允许值上的分类。',
        en: 'A minimal isoparametric hypersurface with $g$ distinct principal curvatures satisfies $S=(g-1)n$. This excludes the interval $(n,2n)$, whereas excluding that interval alone gives no classification at all other values.',
      },
    },
    title: { zh: '球面极小超曲面的第二曲率间隙', en: 'The second curvature gap for minimal hypersurfaces in spheres' },
    statement: {
      zh: '设 $M^n$ 是浸入单位球面 $\\mathbb S^{n+1}$ 的闭连通极小超曲面，$n\\ge4$。若第二基本形式的模平方 $S=|A|^2$ 恒定且 $S>n$，是否必有 $S\\ge2n$？不假设 $\\operatorname{tr}(A^3)$ 恒定。',
      en: 'Let $M^n$ be a closed connected minimal hypersurface immersed in the unit sphere $\\mathbb S^{n+1}$, with $n\\ge4$. If $S=|A|^2$ is constant and $S>n$, must $S\\ge2n$? No constancy of $\\operatorname{tr}(A^3)$ is assumed.',
    },
    known: {
      zh: 'Li、Xu、Xu 与 Zhao 的预印本定理 1.1 给出 $S>8n/5$。Ge 等人的预印本在额外假设三次迹恒定时得到 $S\\ge2n$。两者的假设不同。',
      en: 'Theorem 1.1 in a preprint by Li, Xu, Xu and Zhao gives $S>8n/5$. A preprint by Ge and collaborators obtains $S\\ge2n$ under the additional hypothesis of constant cubic trace.',
    },
    gap: {
      zh: '若不附加三次迹恒定条件，能否排除剩余区间 $8n/5<S<2n$？',
      en: 'Can the remaining interval $8n/5<S<2n$ be excluded without assuming constant cubic trace?',
    },
    direction: {
      zh: '逐项比较两篇论文中关于三次迹与四次迹的估计，定位三次迹梯度消失所起的作用，考察能否用整体积分估计替代。',
      en: 'Compare the estimates involving the third and fourth traces in the two papers. Isolate uses of the vanishing cubic-trace gradient and seek an integral substitute.',
    },
    source: pinching,
    references: [chern],
  },
];

import type { OpenProblem } from './openProblems';

const distance = {
  title: 'Guth, Iosevich, Ou & Wang · On Falconer’s distance set problem in the plane, pp. 1–2, Thms. 1.1, 1.3',
  url: 'https://arxiv.org/pdf/1808.09346#page=1',
};
const dimensions = {
  title:
    'Iosevich & Yavicoli · Improved dimension bounds for Falconer’s distance problem in the plane, abstract (preprint, 2026)',
  url: 'https://arxiv.org/abs/2610.05500',
};
const navier = {
  title: 'C. Fefferman · Existence and Smoothness of the Navier–Stokes Equation, p. 2, (A)',
  url: 'https://www.claymath.org/wp-content/uploads/2022/06/navierstokes.pdf#page=2',
};
const entropy = {
  title: 'Burton & Juschenko · Entropic rates from eigenfunction structure for ×2 ×3 (preprint, 2026)',
  url: 'https://arxiv.org/abs/2610.04745',
};
const rigidity = {
  title: 'Burton & Juschenko · Rudolph-Johnson without dynamics: endomorphic rigidity on the circle (preprint, 2026)',
  url: 'https://arxiv.org/abs/2610.07317',
};

export const literatureProblems: OpenProblem[] = [
  {
    id: 'falconer-plane',
    field: 'harmonic',
    checked: '2026-12-14',
    title: { zh: 'Falconer 平面距离集猜想', en: 'The planar Falconer distance conjecture' },
    statement: {
      zh: '设紧集 $E\\subset\\mathbb R^2$ 的 Hausdorff 维数大于 $1$。令 $\\Delta(E)=\\{|x-y|:x,y\\in E\\}$，其中距离取欧氏距离。是否必有一维 Lebesgue 测度 $\\mathcal L^1(\\Delta(E))>0$？',
      en: 'Let $E\\subset\\mathbb R^2$ be compact with Hausdorff dimension greater than $1$. For the Euclidean distance set $\\Delta(E)=\\{|x-y|:x,y\\in E\\}$, must its one-dimensional Lebesgue measure $\\mathcal L^1(\\Delta(E))$ be positive?',
    },
    known: {
      zh: 'Guth、Iosevich、Ou 与 Wang 的定理 1.1 在 $\\dim_H E>5/4$ 时给出了正测度。这个充分条件不是猜想的阈值。',
      en: 'Theorem 1.1 of Guth, Iosevich, Ou and Wang gives positive measure for $\\dim_H E>5/4$. This sufficient condition is not the conjectured threshold.',
    },
    gap: {
      zh: '当 $\\dim_H E$ 从上方任意接近 $1$ 时，如何保证距离集仍有正长度？',
      en: 'Can one guarantee positive length as $\\dim_H E$ approaches $1$ from above?',
    },
    direction: {
      zh: '取支撑在 $E$ 上的 Frostman 概率测度 $\\mu$，令 $\\nu$ 为 $\\mu\\times\\mu$ 在距离映射下的推前。剔除坏波包后，能否在各尺度保留正质量，并一致控制好部分的 $L^2$ 范数？',
      en: 'Let $\\mu$ be a Frostman probability measure on $E$ and $\\nu$ the image of $\\mu\\times\\mu$ under the distance map. After discarding bad wave packets, can we retain positive mass and bound the $L^2$ norm of the good part uniformly across scales?',
    },
    source: distance,
    references: [dimensions],
  },
  {
    id: 'navier-stokes-r3',
    field: 'pde',
    checked: '2026-12-14',
    title: {
      zh: '三维全空间无外力 Navier–Stokes 整体光滑性',
      en: 'Global smoothness for unforced Navier–Stokes on Euclidean three-space',
    },
    statement: {
      zh: '固定黏性系数 $\\nu>0$，给定 $\\mathbb R^3$ 上任意无散 Schwartz 初值 $u_0$。是否存在对所有 $t\\ge0$ 光滑的速度和压力，满足\n$$\\partial_t u+(u\\cdot\\nabla)u=\\nu\\Delta u-\\nabla p,\\quad \\nabla\\cdot u=0,$$\n且 $u(0)=u_0$、$\\sup_{t\\ge0}\\|u(t)\\|_2^2<\\infty$？',
      en: 'Fix viscosity $\\nu>0$ and arbitrary divergence-free Schwartz data $u_0$ on $\\mathbb R^3$. Are there smooth velocity and pressure for all $t\\ge0$ satisfying\n$$\\partial_t u+(u\\cdot\\nabla)u=\\nu\\Delta u-\\nabla p,\\quad \\nabla\\cdot u=0,$$\nwith $u(0)=u_0$ and $\\sup_{t\\ge0}\\|u(t)\\|_2^2<\\infty$?',
    },
    known: {
      zh: '光滑初值存在局部光滑解。Leray–Hopf 理论给出整体有限能量弱解，但弱解的存在不保证整体光滑。',
      en: 'Smooth data admit a local smooth solution. Leray–Hopf theory supplies global finite-energy weak solutions, which need not be known to remain smooth.',
    },
    gap: {
      zh: '无外力且初值不要求小时，能否排除有限时间内的正则性丧失？',
      en: 'Can finite-time loss of regularity be ruled out without a smallness assumption on the initial data?',
    },
    direction: {
      zh: '在假想的首次奇异时间附近，比较局部能量与缩放不变的速度范数，检查哪些浓缩模式无法由能量不等式排除。',
      en: 'Near a putative first singular time, compare local energy with scale-invariant velocity norms to isolate concentrations not excluded by the energy inequality.',
    },
    source: navier,
    references: [
      {
        title: 'Clay Mathematics Institute · Navier-Stokes Equation',
        url: 'https://www.claymath.org/millennium/navier-stokes-equation/',
      },
    ],
  },
  {
    id: 'furstenberg-measures',
    field: 'dynamics',
    checked: '2026-12-14',
    title: { zh: 'Furstenberg 圆周共同不变测度猜想', en: 'Furstenberg’s invariant measure conjecture on the circle' },
    statement: {
      zh: '令 $T_m(x)=mx\\bmod 1$ 作用于 $\\mathbb R/\\mathbb Z$。设整数 $p,q\\ge2$ 乘法独立，即任意正整数 $a,b$ 都有 $p^a\\ne q^b$。同时在 $T_p,T_q$ 下不变的无原子 Borel 概率测度是否必为归一化 Lebesgue 测度？',
      en: 'Put $T_m(x)=mx\\bmod 1$ on $\\mathbb R/\\mathbb Z$. Let integers $p,q\\ge2$ be multiplicatively independent: $p^a\\ne q^b$ for all positive integers $a,b$. Is every atomless Borel probability measure invariant under both $T_p$ and $T_q$ normalized Lebesgue measure?',
    },
    known: {
      zh: 'Rudolph–Johnson 定理在联合遍历且至少一个生成元具有正度量熵时给出 Lebesgue 测度。只假设一个生成元不变，不足以应用这个结论。',
      en: 'Rudolph–Johnson gives Lebesgue measure under joint ergodicity and positive metric entropy for at least one generator. Invariance under a single generator does not suffice.',
    },
    gap: {
      zh: '能否排除两个生成元的熵均为零的无原子联合遍历测度？',
      en: 'Can an atomless jointly ergodic measure have zero entropy for both generators?',
    },
    direction: {
      zh: '利用 $\\widehat\\mu(k)=\\widehat\\mu(p^a q^b k)$，研究若某个非零频率的系数不消失，正定性会如何限制不同轨道之间的相关。',
      en: 'Use $\\widehat\\mu(k)=\\widehat\\mu(p^a q^b k)$ to study how positive definiteness constrains correlations between distinct frequency orbits when a nonzero mode survives.',
    },
    source: {
      title: 'Around Furstenberg’s times p, times q conjecture · Introduction, arXiv:2303.01089',
      url: 'https://arxiv.org/abs/2303.01089',
    },
    references: [rigidity, entropy],
  },
  {
    id: 'hodge-fourfold',
    field: 'algebraic',
    checked: '2026-12-14',
    parent: {
      id: 'hodge',
      kind: 'special',
      explanation: {
        zh: '在有理 Hodge 猜想中取 $\\dim X=4$、$p=2$。这里只讨论中间维上同调，不能由这个特例直接推出高维结论。',
        en: 'Set $\\dim X=4$ and $p=2$ in the rational Hodge conjecture. This only concerns middle cohomology and does not directly settle higher dimensions.',
      },
    },
    title: {
      zh: '光滑射影四维簇上的有理 Hodge 类与代数曲面',
      en: 'Rational Hodge classes and algebraic surfaces on smooth projective fourfolds',
    },
    statement: {
      zh: '设 $X$ 为任意光滑复射影四维簇。每个 $\\alpha\\in H^4(X,\\mathbb Q)\\cap H^{2,2}(X)$ 是否都是 $X$ 中代数曲面基本类的 Poincaré 对偶的有理线性组合？',
      en: 'For any smooth complex projective fourfold $X$, is every $\\alpha\\in H^4(X,\\mathbb Q)\\cap H^{2,2}(X)$ a rational linear combination of Poincaré duals of fundamental classes of algebraic surfaces in $X$?',
    },
    known: {
      zh: '取超平面类 $h$。由 Lefschetz 分解和 $(1,1)$ 定理，非本原部分中的有理 Hodge 类来自 $h$ 与有理除子类的乘积。',
      en: 'Fix a hyperplane class $h$. Lefschetz decomposition and the $(1,1)$ theorem account for nonprimitive rational Hodge classes by products of $h$ with rational divisor classes.',
    },
    gap: {
      zh: '对满足 $h\\smile\\alpha=0$ 的本原有理类，如何构造代表它的代数曲面组合？',
      en: 'How can one represent primitive rational Hodge classes satisfying $h\\smile\\alpha=0$ by algebraic surfaces?',
    },
    direction: {
      zh: '在指定四维簇族中计算候选曲面的交矩阵，剔除超平面与除子的乘积，再与独立求出的有理 Hodge 子空间比较秩。',
      en: 'Compute the intersection matrix of candidate surfaces in a fixed family, remove products with the hyperplane class, and compare the rank with an independent computation of the rational Hodge subspace.',
    },
    source: {
      title: 'P. Deligne · The Hodge Conjecture, p. 2, §§1–2',
      url: 'https://www.claymath.org/wp-content/uploads/2022/06/hodge.pdf#page=2',
    },
    references: [
      {
        title: 'Clay Mathematics Institute · Hodge Conjecture',
        url: 'https://www.claymath.org/millennium/hodge-conjecture/',
      },
    ],
  },
  {
    id: 'falconer-pinned',
    field: 'harmonic',
    checked: '2026-12-14',
    parent: {
      id: 'falconer-plane',
      kind: 'stronger',
      explanation: {
        zh: '对 $x\\in E$ 有 $\\Delta_x(E)\\subseteq\\Delta(E)$。一个固定中心的结论就足够，但不可数并集有正测度不能保证某个成员有正测度。',
        en: 'For $x\\in E$ we have $\\Delta_x(E)\\subseteq\\Delta(E)$. One pin suffices, whereas a positive-measure uncountable union need not contain a positive-measure member.',
      },
    },
    title: { zh: '固定中心的平面距离集正测度问题', en: 'Positive measure for a pinned planar distance set' },
    statement: {
      zh: '给定紧集 $E\\subset\\mathbb R^2$，$\\dim_H E>1$。是否存在一个属于 $E$ 的点 $x$，使 $\\Delta_x(E)=\\{|x-y|:y\\in E\\}$ 的一维 Lebesgue 测度为正？',
      en: 'If $E\\subset\\mathbb R^2$ is compact and $\\dim_H E>1$, must there exist a point $x$ in $E$ for which $\\Delta_x(E)=\\{|x-y|:y\\in E\\}$ has positive one-dimensional Lebesgue measure?',
    },
    known: {
      zh: 'Guth 等人的固定中心结果在 $\\dim_H E>5/4$ 时保证存在这样的点。中心必须取自原集，不是平面上的任意外部点。',
      en: 'The pinned result of Guth and collaborators supplies such a point when $\\dim_H E>5/4$. The pin belongs to the original set, not just the ambient plane.',
    },
    gap: {
      zh: '在维数仅略大于 $1$ 时，能否用同一个中心控制所有尺度的距离分布？',
      en: 'Just above dimension $1$, can a single pin control the distance distribution across scales?',
    },
    direction: {
      zh: '比较不同尺度上坏中心的集合，考察能否对一个支撑于 $E$ 的测度得到可求和的例外集上界。',
      en: 'Compare bad pins across scales and seek summable exceptional-set bounds for a measure supported on $E$.',
    },
    source: { ...distance, url: 'https://arxiv.org/pdf/1808.09346#page=2' },
    references: [dimensions],
  },
  {
    id: 'falconer-dimension',
    field: 'harmonic',
    checked: '2026-12-14',
    parent: {
      id: 'falconer-plane',
      kind: 'weaker',
      explanation: {
        zh: '实线上正 Lebesgue 测度蕴含 Hausdorff 维数为 $1$；满维本身不蕴含正测度。',
        en: 'Positive Lebesgue measure on the line implies Hausdorff dimension $1$. Full dimension alone does not imply positive measure.',
      },
    },
    title: { zh: '平面距离集的 Hausdorff 满维问题', en: 'Full Hausdorff dimension of planar distance sets' },
    statement: {
      zh: '对任意紧集 $E\\subset\\mathbb R^2$，若 $\\dim_H E>1$，是否必有 $\\dim_H\\{|x-y|:x,y\\in E\\}=1$？',
      en: 'Does every compact $E\\subset\\mathbb R^2$ with $\\dim_H E>1$ satisfy $\\dim_H\\{|x-y|:x,y\\in E\\}=1$?',
    },
    known: {
      zh: 'Iosevich 与 Yavicoli 的 2026 年预印本给出一致下界 $4/5+\\eta_0$，其中 $\\eta_0>0$。这里估计的是 Hausdorff 维数。',
      en: 'A 2026 preprint by Iosevich and Yavicoli gives a uniform bound of $4/5+\\eta_0$ for some absolute $\\eta_0>0$. The bound is for Hausdorff dimension.',
    },
    gap: {
      zh: '对所有维数大于 $1$ 的紧集，能否把距离集的维数下界推至 $1$？',
      en: 'Can the dimension lower bound reach $1$ for all compact sets above the threshold?',
    },
    direction: {
      zh: '研究各尺度距离测度的能量，目标是对每个 $s<1$、$s>0$ 构造支撑于距离集上的有限 $s$ 能量概率测度。',
      en: 'Study multiscale energies and seek, for each $0<s<1$, a probability measure supported on the distance set with finite $s$-energy.',
    },
    source: dimensions,
    references: [distance],
  },
  {
    id: 'navier-swirl',
    field: 'pde',
    checked: '2026-12-14',
    parent: {
      id: 'navier-stokes-r3',
      kind: 'special',
      explanation: {
        zh: '保留问题 A 的空间、衰减和无外力条件，只限制初值具有轴对称性。对这个子类证明正则性并不解决任意初值的情形。',
        en: 'Keep the domain, decay and zero forcing of problem A, restricting only the initial data to axial symmetry. Regularity here would not settle general initial data.',
      },
    },
    title: { zh: '带旋流的轴对称 Navier–Stokes 正则性', en: 'Regularity for axisymmetric Navier–Stokes with swirl' },
    statement: {
      zh: '考虑 $\\mathbb R^3$ 中黏性系数 $\\nu>0$ 的无外力不可压 Navier–Stokes 方程。初值无散、属 Schwartz 类且轴对称，允许柱坐标速度分量 $u^\\theta_0\\not\\equiv0$，不假设其小。是否总有整体光滑有限能量解？',
      en: 'Consider unforced incompressible Navier–Stokes on $\\mathbb R^3$ with viscosity $\\nu>0$ and divergence-free axisymmetric Schwartz data. Allow a nonzero azimuthal velocity $u^\\theta_0$ of arbitrary size. Does a global smooth finite-energy solution always exist?',
    },
    known: {
      zh: '无旋流情形有整体正则性。带旋流时，Shahmurov 的 2026 年预印本定理 1.1 在指定的强 Sobolev 解类内给出延拓判据，并未证明所有初值都满足判据。',
      en: 'Global regularity holds without swirl. Theorem 1.1 of Shahmurov’s 2026 preprint gives a continuation criterion in a specified strong Sobolev class, not a proof that all data satisfy it.',
    },
    gap: {
      zh: '能否不附加临界范数或小量假设，排除旋流在对称轴附近引起的奇性？',
      en: 'Can singular behavior near the axis be excluded without an extra critical-norm bound or smallness condition?',
    },
    direction: {
      zh: '对环量 $\\Gamma=r u^\\theta$ 作近轴局部化，比较最大值原理给出的控制与涡量方程中含 $1/r$ 权重的源项。',
      en: 'Localize the circulation $\\Gamma=r u^\\theta$ near the axis and compare its maximum principle with the singular radial weights in the vorticity source.',
    },
    source: {
      title:
        'R. Shahmurov · Axisymmetric Navier–Stokes with Swirl: Regularity and Blow-Up Constraints, Thm. 1.1 (preprint, 2026)',
      url: 'https://arxiv.org/pdf/2610.24142#page=2',
    },
    references: [navier],
  },
  {
    id: 'furstenberg-23',
    field: 'dynamics',
    checked: '2026-12-14',
    parent: {
      id: 'furstenberg-measures',
      kind: 'special',
      explanation: {
        zh: '固定 $p=2,q=3$ 并取联合遍历情形。若主猜想成立，则测度是 Lebesgue 测度，其倍二映射熵为 $\\log 2>0$。因此分支问题的预期回答是“不存在”。',
        en: 'Fix $p=2,q=3$ and impose joint ergodicity. The conjecture would force Lebesgue measure, for which the doubling map has entropy $\\log 2>0$. Thus the predicted answer to the existence question is no.',
      },
    },
    title: { zh: '倍二、倍三共同不变测度的零熵障碍', en: 'The zero-entropy obstruction for times two and times three' },
    statement: {
      zh: '在 $\\mathbb R/\\mathbb Z$ 上令 $T_m x=mx\\bmod 1$。是否存在无原子 Borel 概率测度 $\\mu$，在 $T_2,T_3$ 下共同不变、对生成半群遍历，并且 $h_\\mu(T_2)=h_\\mu(T_3)=0$？',
      en: 'On $\\mathbb R/\\mathbb Z$ put $T_m x=mx\\bmod 1$. Is there an atomless Borel probability measure $\\mu$ invariant under both $T_2,T_3$, ergodic for the generated semigroup, with $h_\\mu(T_2)=h_\\mu(T_3)=0$?',
    },
    known: {
      zh: 'Burton 与 Juschenko 的预印本研究了坐标函数 $e^{2\\pi ix}$ 在半群作用下近似回归时，对有限分辨率熵的定量限制。',
      en: 'Burton and Juschenko study quantitative restrictions on finite-resolution entropy when the coordinate function $e^{2\\pi ix}$ nearly returns under the semigroup action.',
    },
    gap: {
      zh: '猜想预期这样的测度不存在。要排除的是无原子测度，有限轨道上的均匀测度不是反例。',
      en: 'The predicted answer is no. Uniform measures on finite orbits are atomic and do not give counterexamples.',
    },
    direction: {
      zh: '把坐标函数近似回归的速度与二进划分熵增长进行比较，区分熵增长次线性和划分熵有界。',
      en: 'Compare rates of near returns with growth of dyadic partition entropy, distinguishing sublinear growth from bounded entropy.',
    },
    source: entropy,
    references: [rigidity],
  },
];

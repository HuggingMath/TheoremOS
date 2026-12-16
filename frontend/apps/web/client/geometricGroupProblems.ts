import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const closedManifolds: Milestone = {
  arxiv: '0910.5501',
  posted: '2009-10',
  authors: 'J. Kahn & V. Marković',
  status: 'published',
  kind: 'special',
  summary: {
    zh: '对闭双曲三维流形，作者构造了几乎全测地的闭曲面浸入，且在基本群上诱导单射。构造使用了双曲三维几何，一般单端双曲群并没有给定的三维流形模型。',
    en: 'For closed hyperbolic three-manifolds the authors construct almost geodesic immersed closed surfaces inducing injections on fundamental groups. The construction uses hyperbolic three-geometry, which is not given for an arbitrary one-ended hyperbolic group.',
  },
};

const prescribedQuotients: Milestone = {
  arxiv: '2611.13458',
  posted: '2026-11',
  authors: 'J.-F. Lafont, Z. Rao & H. Sun',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '对有限余体积 Kleinian 群 $G$ 及给定的有限商 $G\\twoheadrightarrow F$，文中给出一个曲面子群，其在 $F$ 中的像是整个 $F$。子群可随商映射改变；这不是说一个固定子群能同时满射到所有有限商。',
    en: 'For a finite-covolume Kleinian group $G$ and a given finite quotient $G\\twoheadrightarrow F$, the paper finds a surface subgroup mapping onto $F$. The subgroup may depend on the quotient map. A single subgroup surjecting onto all finite quotients is not asserted.',
  },
};

const randomGroups: Milestone = {
  arxiv: '1304.2188',
  posted: '2013-04',
  authors: 'D. Calegari & A. Walker',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '在 Gromov 密度模型中，固定 $0<d<1/2$，当关系词长度趋于无穷时，随机群含有拟凸曲面子群的概率趋于一。这不对每个有限表示作保证。',
    en: 'In the Gromov density model at fixed $0<d<1/2$, the probability of a quasiconvex surface subgroup tends to one as relator length tends to infinity. This is not a guarantee for each individual presentation.',
  },
};

const homology: Milestone = {
  arxiv: '0803.4137',
  posted: '2008-03',
  authors: 'D. Calegari',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '若双曲群 $G$ 是一个群图的基本群，顶点群为自由群、边群为循环群，且 $H_2(G;\\mathbb Q)\\ne 0$，则 $G$ 含有闭双曲曲面群。仅有非零同调并不能直接套用这个定理。',
    en: 'If a hyperbolic group $G$ is the fundamental group of a graph of free groups with cyclic edge groups and $H_2(G;\\mathbb Q)\\ne 0$, then $G$ contains a closed hyperbolic surface group. Nonzero homology alone does not meet the hypotheses.',
  },
};

const randomSource = {
  title: 'Calegari & Walker · Random groups contain surface subgroups',
  url: paperLink(randomGroups),
};
const homologySource = { title: 'D. Calegari · Surface subgroups from homology', url: paperLink(homology) };

export const geometricGroupProblems: OpenProblem[] = [
  {
    id: 'surface-subgroup',
    field: 'geometricGroup',
    checked: '2026-12-15',
    title: { zh: 'Gromov 曲面子群问题', en: 'Gromov’s surface subgroup question' },
    statement: {
      zh: '设 $G$ 为单端的字双曲群，即其有限生成集对应的 Cayley 图是双曲的，删去任意有限顶点集后恰有一个无穷连通分支。是否总有某个亏格 $g\\ge 2$ 的闭连通定向曲面 $S_g$ 以及单射\n$$\\pi_1(S_g)\\hookrightarrow G\\,?$$\n这里不要求像子群拟凸。',
      en: 'Let $G$ be a one-ended word-hyperbolic group: its Cayley graph for a finite generating set is hyperbolic and has exactly one infinite component after removal of any finite vertex set. Must there exist a closed connected orientable surface $S_g$ of some genus $g\\ge 2$ and an injection\n$$\\pi_1(S_g)\\hookrightarrow G\\,?$$\nThe image need not be quasiconvex.',
    },
    known: {
      zh: '闭双曲三维流形的基本群含有这样的子群。单端条件排除了非阿贝尔自由群：它们有无穷多个端，且其子群仍是自由群。',
      en: 'Fundamental groups of closed hyperbolic three-manifolds contain such subgroups. One-endedness excludes nonabelian free groups, which have infinitely many ends and only free subgroups.',
    },
    gap: {
      zh: '在没有流形模型时，如何排除曲面群中每个非平凡元素落入核的可能？只验证曲面的定义关系还不够。',
      en: 'Without a manifold model, how can one rule out every nontrivial kernel element? Verifying the surface relator gives only a homomorphism.',
    },
    direction: {
      zh: '把曲面分成带边界的子曲面，先控制各片的基本群，再研究沿边界粘合时跨越多片的约化词能否在 $G$ 中消去。',
      en: 'Cut the surface into subsurfaces with boundary. Control each piece first, then study whether reduced words crossing several pieces can cancel in $G$ after gluing.',
    },
    source: randomSource,
    references: [
      {
        title: 'Kahn & Marković · Immersing almost geodesic surfaces in a closed hyperbolic three manifold',
        url: paperLink(closedManifolds),
      },
      {
        title: 'Lafont, Rao & Sun · Surface subgroups with prescribed finite quotients',
        url: paperLink(prescribedQuotients),
      },
    ],
    timeline: [closedManifolds, prescribedQuotients],
  },
  {
    id: 'quasiconvex-surface',
    field: 'geometricGroup',
    checked: '2026-12-15',
    title: { zh: '单端双曲群中的拟凸曲面子群', en: 'Quasiconvex surface subgroups in one-ended hyperbolic groups' },
    parent: {
      id: 'surface-subgroup',
      kind: 'stronger',
      explanation: {
        zh: '保留同一个曲面群单射，去掉对像子群的拟凸性要求，就得到一般的曲面子群。',
        en: 'Keep the injection of the surface group and drop the quasiconvexity requirement on its image.',
      },
    },
    statement: {
      zh: '每个单端字双曲群 $G$ 中是否都有子群 $H\\cong\\pi_1(S_g)$，其中 $S_g$ 是亏格 $g\\ge 2$ 的闭连通定向曲面，且存在常数 $R$，使 Cayley 图中任意两端点属于 $H$ 的测地线段都包含在 $H$ 的 $R$ 邻域内？',
      en: 'Does every one-ended word-hyperbolic group $G$ have a subgroup $H\\cong\\pi_1(S_g)$ for a closed connected orientable surface of genus $g\\ge 2$, with a constant $R$ such that every Cayley graph geodesic segment with endpoints in $H$ lies in the $R$-neighborhood of $H$?',
    },
    known: {
      zh: '拟凸性等价于包含映射关于词度量是拟等距嵌入。此时 $H$ 的边界给出 $\\partial G$ 中一个由 $H$ 保持的圆周。对忠实作用在二球面边界上的双曲群，Marković 的判据要求每对不同边界点都能被某个拟凸曲面子群的极限集分离，不能仅凭一个子群的存在就套用。',
      en: 'Quasiconvexity is equivalent to the inclusion being a quasi-isometric embedding for word metrics. The boundary of $H$ gives an $H$-invariant circle in $\\partial G$. For a hyperbolic group acting faithfully on its two-sphere boundary, Marković’s criterion requires a quasiconvex surface limit set separating each pair of distinct boundary points. Mere existence of one subgroup does not suffice.',
    },
    gap: {
      zh: '能否对同一个曲面中所有元素给出统一的词长下界，排除子群在环境群中的畸变？',
      en: 'Can a uniform lower bound on ambient word length for all elements of one surface group rule out distortion?',
    },
    direction: {
      zh: '对候选曲面检验长路径的局部拟测地性，再用双曲空间的局部到整体原理。所需的局部尺度必须与双曲常数和拟测地常数相匹配。',
      en: 'Test local quasigeodesicity of long paths on a candidate surface, then use the local-to-global principle. The local scale must be compatible with the hyperbolicity and quasigeodesic constants.',
    },
    source: randomSource,
    references: [{ title: 'V. Marković · Criterion for Cannon’s Conjecture', url: 'https://arxiv.org/abs/1205.5747' }],
    timeline: [randomGroups],
  },
  {
    id: 'surface-nonzero-homology',
    field: 'geometricGroup',
    checked: '2026-12-15',
    title: {
      zh: '二阶有理同调非零时的曲面子群',
      en: 'Surface subgroups with nonzero ambient rational second homology',
    },
    parent: {
      id: 'surface-subgroup',
      kind: 'special',
      explanation: {
        zh: '只把环境群限制到 $H_2(G;\\mathbb Q)\\ne 0$ 的单端双曲群。结论仍只要求存在单射，并不指定曲面的基本类在群同调中的像。',
        en: 'Restrict to one-ended hyperbolic groups with $H_2(G;\\mathbb Q)\\ne 0$. The conclusion still asks only for an injection, not a prescribed image of the fundamental class in group homology.',
      },
    },
    statement: {
      zh: '设 $G$ 为单端字双曲群，且 $H_2(G;\\mathbb Q)\\ne 0$。是否存在从某个亏格至少为二的闭连通定向曲面到分类空间 $K(G,1)$ 的连续映射，在基本群上诱导单射？不要求实现预先选定的同调类。',
      en: 'Let $G$ be one-ended and word-hyperbolic with $H_2(G;\\mathbb Q)\\ne 0$. Is there a map of a closed connected orientable surface of genus at least two into $K(G,1)$ inducing an injection on fundamental groups? No homology class is prescribed.',
    },
    known: {
      zh: '清除分母后，二维有理同调类可用闭定向曲面的映射表示。Calegari 在自由顶点群和循环边群的群图情形证明了子群存在性。',
      en: 'After clearing denominators, a rational two-class can be represented by a map from a closed oriented surface. Calegari established subgroup existence for graphs of free groups with cyclic edge groups under the homology hypothesis.',
    },
    gap: {
      zh: '压缩落入核的本质简单闭曲线可以降低亏格，但若核非平凡，它是否一定能通过某种曲面选择被检测出来？',
      en: 'Compressing an essential simple loop in the kernel lowers genus. If a kernel remains, can some choice of surface make it detectable?',
    },
    direction: {
      zh: '比较同一非零类的不同倍数所需的最小亏格。先区分只有渐近上界的曲面序列与真正达到稳定范数的曲面，再检验有限覆盖中的压缩。',
      en: 'Compare minimum genera for multiples of a nonzero class. Distinguish a sequence approaching the stable norm from a surface attaining it, then test compressions in finite covers.',
    },
    source: homologySource,
    references: [randomSource],
    timeline: [homology],
  },
];

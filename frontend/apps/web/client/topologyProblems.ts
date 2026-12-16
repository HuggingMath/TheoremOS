import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const pretzels: Milestone = {
  arxiv: '0706.3398',
  posted: '2007-06',
  authors: 'J. Greene & S. Jabuka',
  status: 'published',
  kind: 'special',
  summary: {
    zh: '定理 1.1：若 $p,q,r$ 均为奇数且绝对值至少为 $3$，则三股 pretzel 结 $P(p,q,r)$ 光滑切片当且仅当其中两个参数之和为零，此时它是带状结。推论 1.2 对全奇参数证明了 Slice–Ribbon，但不能去掉上述大小限制后仍照用和为零的判据。',
    en: 'Theorem 1.1: for odd $p,q,r$ of absolute value at least $3$, the pretzel knot $P(p,q,r)$ is smoothly slice exactly when two parameters sum to zero, in which case it is ribbon. Corollary 1.2 proves Slice–Ribbon for all odd parameters, but the sum criterion needs the size restriction.',
  },
};

const knotCensus: Milestone = {
  arxiv: '2512.21825',
  posted: '2025-12',
  authors: 'N. M. Dunfield & S. Gong',
  status: 'archive',
  kind: 'verification',
  summary: {
    zh: '作者研究交叉数至多 $19$ 的素结，为约 $160$ 万个结找到了带状证据。论文仍留有约 $11\\,400$ 个结的光滑切片性未判定，因而并未验证这个范围内的全部情形。',
    en: 'Among prime knots with at most $19$ crossings the authors find ribbon witnesses for about $1.6$ million knots. Smooth sliceness remains undecided for about $11{,}400$ knots in their study, so the census is not a proof even throughout that range.',
  },
};

const discClassification: Milestone = {
  arxiv: '1902.05321',
  posted: '2019-02',
  authors: 'A. Conway & M. Powell',
  status: 'archive',
  kind: 'conditional',
  summary: {
    zh: '若一个结已是一张同伦带状圆盘的边界，且圆盘外部的基本群为 $\\mathbb Z$，作者证明这类圆盘在固定边界的拓扑环境同痕下只有一类。这是附加群条件下的分类，不给出一般光滑切片结所需的圆盘。',
    en: 'For a knot admitting a homotopy ribbon disc with exterior group $\\mathbb Z$, there is a unique such disc up to topological ambient isotopy relative to the boundary. This classification under a group hypothesis does not produce a disc for every smoothly slice knot.',
  },
};

const spinBound: Milestone = {
  arxiv: '1812.04052',
  posted: '2018-12',
  authors: 'Hopkins, Lin, Shi & Xu',
  status: 'published',
  kind: 'bound',
  summary: {
    zh: '作者求解 Furuta 提出的 $\\mathrm{Pin}(2)$ 等变稳定映射问题，得到带例外情形的 $10/8+4$ 型界。加性改进没有把一般下界中 $|\\sigma|$ 的系数提高到 $11/8$。',
    en: 'Solving Furuta’s problem on $\\mathrm{Pin}(2)$-equivariant stable maps gives a $10/8+4$ type bound with exceptions. An additive improvement does not raise the general coefficient of $|\\sigma|$ to $11/8$.',
  },
};

const ribbonSource = {
  title: 'Greene & Jabuka · The slice-ribbon conjecture for 3-stranded pretzel knots, §1',
  url: paperLink(pretzels),
};
const fiberedSource = {
  title: 'Abe & Tagami · Fibered knots with the same 0-surgery and the slice-ribbon conjecture',
  url: 'https://arxiv.org/abs/1502.01102',
};

export const topologyProblems: OpenProblem[] = [
  {
    id: 'smooth-schoenflies',
    field: 'topology',
    checked: '2026-12-15',
    title: { zh: '光滑四维 Schoenflies 猜想', en: 'Smooth four-dimensional Schoenflies conjecture' },
    statement: {
      zh: '给定光滑嵌入 $e:S^3\\hookrightarrow S^4$，其中两个球面都取标准光滑结构。记 $W_+$ 和 $W_-$ 为补集两个连通分支的闭包。是否必有\n$$W_+\\cong_{\\mathrm{diff}}B^4,\\qquad W_-\\cong_{\\mathrm{diff}}B^4\\,?$$\n这里比较带边界的光滑流形，不指定边界参数化。',
      en: 'For a smooth embedding $e:S^3\\hookrightarrow S^4$ of standard spheres, let $W_+$ and $W_-$ be the closures of the two complementary components. Must\n$$W_+\\cong_{\\mathrm{diff}}B^4,\\qquad W_-\\cong_{\\mathrm{diff}}B^4\\,?$$\nCompare smooth manifolds with boundary, without a prescribed boundary parametrization.',
    },
    known: {
      zh: '光滑嵌入局部平坦，拓扑 Schoenflies 定理说明两侧都同胚于闭四维球。因此基本群和同调都与标准球相同。',
      en: 'A smooth embedding is locally flat. Topological Schoenflies gives a homeomorphism of each side with the closed four-ball, so ordinary homology and the fundamental group agree with those of the standard ball.',
    },
    gap: {
      zh: '标准 $S^4$ 中嵌入的两侧已是拓扑球。嵌入本身能否排除任一侧带有非标准光滑结构？',
      en: 'Both sides are topological balls. Does being embedded in the standard $S^4$ rule out a nonstandard smoothing on either side?',
    },
    direction: {
      zh: '对嵌入限制一个一般位置的高度函数，同时记录两侧的柄分解。研究改变临界值次序时，哪一侧的代数消去能够提升为几何消去。',
      en: 'Restrict a generic height function to the embedding and track handle decompositions on both sides. Test which algebraic cancellations become geometric after reordering critical levels.',
    },
    source: {
      title: 'D. Gabai · 3-Spheres in the 4-Sphere and Pseudo-Isotopies of S¹ × S³',
      url: 'https://arxiv.org/abs/2212.02004',
    },
    references: [
      {
        title: 'The four-dimensional Schoenflies conjecture is true for genus two imbeddings',
        url: 'https://doi.org/10.1016/0040-9383(84)90040-5',
      },
    ],
  },
  {
    id: 'spin-eleven-eighths',
    field: 'topology',
    checked: '2026-12-15',
    title: { zh: '自旋四维流形的 11/8 猜想', en: 'The 11/8 conjecture for spin four-manifolds' },
    statement: {
      zh: '对每个光滑、闭、连通、定向且具有自旋结构的四维流形 $X$，其第二 Betti 数与交叉型的符号差是否满足\n$$b_2(X)\\ge\\tfrac{11}{8}|\\sigma(X)|\\,?$$\n这里 $b_2=b_2^++b_2^-$，$\\sigma=b_2^+-b_2^-$，其中 $b_2^\\pm$ 是实交叉型的正、负惯性指数。',
      en: 'For every smooth closed connected oriented spin four-manifold $X$, must the second Betti number and signature satisfy\n$$b_2(X)\\ge\\tfrac{11}{8}|\\sigma(X)|\\,?$$\nHere $b_2=b_2^++b_2^-$ and $\\sigma=b_2^+-b_2^-$, with $b_2^\\pm$ the positive and negative indices of the real intersection form.',
    },
    known: {
      zh: '交叉型不定时，Furuta 的定理给出 $b_2\\ge(10/8)|\\sigma|+2$。K3 曲面有 $b_2=22$、$|\\sigma|=16$，取同向连通和仍达到猜想等号。',
      en: 'For indefinite forms Furuta gives $b_2\\ge(10/8)|\\sigma|+2$. A K3 surface has $b_2=22$ and $|\\sigma|=16$. Connected sums of equally oriented copies still attain the proposed equality.',
    },
    gap: {
      zh: '当 $|\\sigma|=16k$ 时，目标是 $b_2\\ge22k$。怎样排除在 $k$ 增大时仍通过现有下界、却低于这条直线的交叉型？',
      en: 'For $|\\sigma|=16k$ the target is $b_2\\ge22k$. As $k$ grows, how can one exclude forms that pass existing bounds but fall below this line?',
    },
    direction: {
      zh: '固定符号差，比较等变稳定映射的存在条件与来自实际 Seiberg–Witten 方程的映射所满足的附加约束。',
      en: 'At fixed signature, compare existence conditions for equivariant stable maps with additional restrictions on maps arising from actual Seiberg–Witten equations.',
    },
    source: {
      title:
        'Hopkins, Lin, Shi & Xu · Intersection Forms of Spin 4-Manifolds and the Pin(2)-Equivariant Mahowald Invariant',
      url: paperLink(spinBound),
    },
    references: [
      {
        title: 'M. Furuta · Monopole equation and the 11/8-conjecture',
        url: 'https://doi.org/10.4310/MRL.2001.v8.n3.a5',
      },
    ],
    timeline: [spinBound],
  },
  {
    id: 'slice-ribbon',
    field: 'topology',
    checked: '2026-12-15',
    title: { zh: 'Slice–Ribbon 猜想：光滑切片结的带状表示', en: 'Slice–Ribbon: every smoothly slice knot is ribbon' },
    statement: {
      zh: '设结 $K\\subset S^3=\\partial B^4$ 是标准四维球中某张光滑、正常嵌入圆盘的边界。是否总存在这样一张圆盘 $D$，使径向平方函数 $x\\mapsto\\|x\\|^2$ 在 $D$ 内部的限制为 Morse 函数且没有局部极大值？满足此条件的圆盘称为带状圆盘。',
      en: 'Suppose $K\\subset S^3=\\partial B^4$ bounds a smooth properly embedded disc in the standard four-ball. Must it bound a disc $D$ on which the squared radius $x\\mapsto\\|x\\|^2$ is Morse in the interior with no local maxima? Such a disc is called ribbon.',
    },
    known: {
      zh: '带状结必为光滑切片结。逆向对二桥结和三个参数全为奇数的三股 pretzel 结已知。仅有局部平坦的拓扑切片圆盘不能满足本题前提。',
      en: 'Ribbon knots are smoothly slice. The converse holds for two-bridge knots and three-stranded pretzel knots with all parameters odd. A locally flat topological slice disc alone does not meet the hypothesis.',
    },
    gap: {
      zh: '边界结固定时，能否找到没有内部极大值的圆盘？不要求将原来的切片圆盘同痕变形成带状圆盘。',
      en: 'With the boundary knot fixed, does some disc have no interior maxima? The given slice disc need not be isotopic to a ribbon disc.',
    },
    direction: {
      zh: '从切片性已知的结族出发，比较带手术化为平凡链环的构造与分支双覆盖给出的限制。排除某个带数并不能排除所有带状表示。',
      en: 'For a known slice family, compare band surgeries to an unlink with constraints from double branched covers. Ruling out one band count does not rule out every ribbon presentation.',
    },
    source: ribbonSource,
    references: [
      {
        title: 'Dunfield & Gong · Ribbon concordances and slice obstructions: experiments and examples',
        url: paperLink(knotCensus),
      },
      fiberedSource,
    ],
    timeline: [pretzels, knotCensus],
  },
  {
    id: 'fibered-slice-ribbon',
    field: 'topology',
    checked: '2026-12-15',
    title: { zh: '纤维结的 Slice–Ribbon 猜想', en: 'Slice–Ribbon for fibered knots' },
    parent: {
      id: 'slice-ribbon',
      kind: 'special',
      explanation: {
        zh: '将全体光滑切片结限制为外部纤维化在圆周上的结。带状圆盘的存在性要求不变，不要求圆盘与纤维化相容。',
        en: 'Restrict to smoothly slice knots whose exteriors fiber over the circle. The conclusion still asks for a ribbon disc, with no compatibility requirement with the fibration.',
      },
    },
    statement: {
      zh: '设 $K\\subset S^3$ 是纤维结，即结外部 $S^3\\setminus\\operatorname{int}\\nu K$ 是以 Seifert 曲面为纤维的 $S^1$ 上的纤维丛，其中 $\\nu K$ 是管状邻域。若 $K$ 在标准 $B^4$ 中光滑切片，它是否必为一张光滑带状圆盘的边界，即可选择圆盘使径向平方函数在其内部没有局部极大值？',
      en: 'Let $K\\subset S^3$ be fibered: its exterior $S^3\\setminus\\operatorname{int}\\nu K$ is a bundle over $S^1$ with Seifert surface fiber, where $\\nu K$ is a tubular neighborhood. If $K$ is smoothly slice in standard $B^4$, must it bound a smooth ribbon disc with no interior radial maxima?',
    },
    known: {
      zh: 'Abe 与 Tagami 利用具有相同零手术的纤维结提出了候选反例。相同的零手术三维流形本身不提供所需的光滑切片圆盘。',
      en: 'Abe and Tagami used fibered knots with the same zero surgery to propose a potential counterexample. An identification of zero-surgery three-manifolds alone does not supply the necessary smooth slice disc.',
    },
    gap: {
      zh: '纤维曲面的回归映射能否把四维切片条件转化为三维带手术构造，或给出阻碍所有这类构造的不变量？',
      en: 'Can monodromy turn the four-dimensional slice condition into a band construction, or supply an obstruction to all such constructions?',
    },
    direction: {
      zh: '固定纤维亏格，比较单值变换在同调和曲线复形上的作用，区分仅给出代数消去的条件与能产生互不相交带的几何条件。',
      en: 'At fixed fiber genus, compare monodromy on homology and on the curve complex. Separate algebraic cancellation from geometric conditions yielding disjoint bands.',
    },
    source: fiberedSource,
    references: [ribbonSource],
  },
  {
    id: 'homotopy-ribbon',
    field: 'topology',
    checked: '2026-12-15',
    title: { zh: '光滑切片结的同伦带状圆盘', en: 'Homotopy ribbon discs for smoothly slice knots' },
    parent: {
      id: 'slice-ribbon',
      kind: 'weaker',
      explanation: {
        zh: '从结外部向内看，带状圆盘的外部相对结外部只需附加二柄和三柄。它们不产生新的基本群生成元，故包含映射在基本群上满射。',
        en: 'Viewed inward from the knot exterior, a ribbon disc exterior requires only relative two- and three-handles. These add no generators to the fundamental group, so inclusion induces a surjection.',
      },
    },
    statement: {
      zh: '对每个光滑切片结 $K\\subset S^3$，是否存在标准 $B^4$ 中一张光滑、正常嵌入的切片圆盘 $D$，使包含诱导的映射\n$$\\pi_1(S^3\\setminus K)\\longrightarrow\\pi_1(B^4\\setminus D)$$\n为满射？这里要求存在某张满足条件的圆盘，不是对所有切片圆盘作断言。',
      en: 'For every smoothly slice knot $K\\subset S^3$, does some smooth properly embedded slice disc $D$ in standard $B^4$ make the inclusion-induced map\n$$\\pi_1(S^3\\setminus K)\\longrightarrow\\pi_1(B^4\\setminus D)$$\nsurjective? The assertion concerns the existence of a suitable disc, not every slice disc.',
    },
    known: {
      zh: '带状圆盘满足该满射条件。对任意切片圆盘，包含在一阶整系数同调上已是同构，两端都由子午线生成。阿贝尔化会丢失这里所需的信息。',
      en: 'Ribbon discs satisfy this condition. For every slice disc, inclusion is already an isomorphism on first integral homology, generated on each side by a meridian. Abelianization loses the information at issue.',
    },
    gap: {
      zh: '怎样控制圆盘外部的非交换基本群，使每个元素都来自边界结群，而不只是由子午线正规生成？',
      en: 'How can one ensure that every element of the nonabelian disc group comes from the boundary knot group, rather than merely being normally generated by a meridian?',
    },
    direction: {
      zh: '先固定候选商群及其子午线像，再比较外部的覆盖空间同调。若只排除了一个商群，还需解释其他可能的圆盘群为何也不成立。',
      en: 'Fix a candidate quotient and meridian image, then compare homology of covers of the exterior. Excluding one quotient leaves other possible disc groups to consider.',
    },
    source: {
      title: 'Conway & Powell · Characterisation of homotopy ribbon discs',
      url: paperLink(discClassification),
    },
    references: [ribbonSource],
    timeline: [discClassification],
  },
];

import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const vojta = {
  arxiv: 'math/9806171',
  posted: '1998-06',
  authors: 'P. Vojta',
  status: 'published',
  kind: 'formulation',
} as const;
const truncatedSource = {
  title: 'P. Vojta · A more general abc conjecture, Conjecture 2.3',
  url: paperLink(vojta),
};
const abcSource = {
  title: 'Scholze & Stix · Why abc is still a conjecture, §1.1',
  url: 'https://www.math.uni-bonn.de/people/scholze/WhyABCisStillaConjecture.pdf',
};
const uniformitySource = {
  title: 'Caporaso, Harris & Mazur · Uniformity of rational points',
  url: 'https://doi.org/10.1090/S0894-0347-97-00195-1',
};
const corrections = {
  title: 'Uniformity of rational points: an up-date and corrections',
  url: 'https://doi.org/10.2140/tunis.2022.4.183',
};
const rankBound: Milestone = {
  arxiv: '2001.10276',
  posted: '2020-01',
  authors: 'V. Dimitrov, Z. Gao & P. Habegger',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: '定理 1.1 给出 $\\#C(k)\\le c(g,d)^{1+r}$，其中 $d=[k:\\mathbb Q]$，$r$ 是 Jacobian 在 $k$ 上的 Mordell–Weil 秩。固定数域和亏格只固定了底数，指数仍随曲线变化。',
    en: 'Theorem 1.1 gives $\\#C(k)\\le c(g,d)^{1+r}$, where $d=[k:\\mathbb Q]$ and $r$ is the Mordell–Weil rank of the Jacobian over $k$. Fixing the field and genus fixes the base, but the exponent still varies with the curve.',
  },
};
const rankSource = {
  title: 'Dimitrov, Gao & Habegger · Uniformity in Mordell–Lang for curves, Theorem 1.1',
  url: paperLink(rankBound),
};

export const diophantineProblems: OpenProblem[] = [
  {
    id: 'vojta-truncated',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: 'Vojta 猜想：有理点的截断计数不等式',
      en: 'Vojta’s conjecture with truncated counting for rational points',
    },
    statement: {
      zh: '设 $k$ 为数域，$X/k$ 为光滑射影几何整簇，$D$ 为约化简单正规交叉除子（允许为零），$A$ 为丰沛除子。取含无穷处及模型坏约化处的有限地方集 $S$。对每个 $\\varepsilon>0$，是否存在真闭子集 $Z\\supseteq\\operatorname{Supp}D$，使所有 $P\\in X(k)\\setminus Z$ 满足\n$$h_{K_X+D}(P)\\le N^{(1)}_{D,S}(P)+\\varepsilon h_A(P)+O(1)\\,?$$\n高度取绝对对数高度。对 $S$ 外每个使 $P$ 约化落在 $D$ 上的地方 $v$，计数项只加一次 $\\log\\#\\kappa(v)/[k:\\mathbb Q]$，不计交数重数。常数与 $P$ 无关。',
      en: 'Let $X/k$ be smooth, projective and geometrically integral over a number field, $D$ a reduced simple normal crossings divisor (possibly zero), and $A$ ample. Fix a finite set $S$ containing the archimedean places and places of bad reduction of the model. For each $\\varepsilon>0$, is there a proper closed $Z\\supseteq\\operatorname{Supp}D$ such that every $P\\in X(k)\\setminus Z$ satisfies\n$$h_{K_X+D}(P)\\le N^{(1)}_{D,S}(P)+\\varepsilon h_A(P)+O(1)\\,?$$\nUse absolute logarithmic heights. For each $v$ outside $S$ where $P$ reduces into $D$, count $\\log\\#\\kappa(v)/[k:\\mathbb Q]$ once regardless of intersection multiplicity. The constant is independent of $P$.',
    },
    known: {
      zh: '若 $D=0$ 且 $X$ 是亏格至少二的曲线，Faltings 定理给出有理点有限性。非零边界引入的截断计数可能远小于计入重数的普通计数。',
      en: 'For $D=0$ on a curve of genus at least two, Faltings gives finiteness of rational points. With nonzero boundary the truncated count can be much smaller than counting with multiplicities.',
    },
    gap: {
      zh: '只记录与边界相交的地方，舍去相交重数后，能否在一个真闭集之外控制对数典范高度？',
      en: 'Can the places of intersection alone, without multiplicities, control the log canonical height off a proper closed set?',
    },
    direction: {
      zh: '在边界上取分歧覆盖，分别估计提升点的判别式与被截掉的重数。提升点未必仍是 $k$ 有理点，需要另行控制其次数。',
      en: 'Study covers ramified over the boundary. Compare the discriminant of a lift with the discarded multiplicities, keeping track of its degree since it need not be $k$-rational.',
    },
    source: truncatedSource,
    references: [abcSource, uniformitySource],
    timeline: [
      {
        ...vojta,
        summary: {
          zh: '猜想 2.3 对次数有界的代数点含有判别式项。这里仅取次数 $1$，相对判别式项消失。原文从未截断版本推导截断版本时使用了次数有界的代数点，不能直接把该论证限制为有理点。',
          en: 'Conjecture 2.3 includes a discriminant term for algebraic points of bounded degree. Here the degree is $1$, so the relative discriminant term disappears. The argument deriving truncation from the untruncated conjecture uses bounded-degree algebraic points, not just rational points.',
        },
      },
    ],
  },
  {
    id: 'abc',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: 'Masser–Oesterlé 的 abc 猜想', en: 'The Masser–Oesterlé abc conjecture' },
    parent: {
      id: 'vojta-truncated',
      kind: 'special',
      explanation: {
        zh: '取 $X=\\mathbb P^1_{\\mathbb Q}$、$D=[0]+[1]+[\\infty]$、$A=[\\infty]$、$P=a/c$。此时 $K_X+D$ 次数为 $1$，高度为 $\\log c+O(1)$，截断计数为 $\\log\\operatorname{rad}(abc)+O(1)$。令 Vojta 的误差系数为 $\\varepsilon/(1+\\varepsilon)$，移项取指数即得所需幂次。有限个例外点可吸收到常数中。',
        en: 'Take $X=\\mathbb P^1_{\\mathbb Q}$, $D=[0]+[1]+[\\infty]$, $A=[\\infty]$ and $P=a/c$. Then $K_X+D$ has degree $1$, giving height $\\log c+O(1)$ and truncated count $\\log\\operatorname{rad}(abc)+O(1)$. Use error coefficient $\\varepsilon/(1+\\varepsilon)$ in Vojta, rearrange and exponentiate. The finitely many exceptions change only the constant.',
      },
    },
    statement: {
      zh: '记 $\\operatorname{rad}(n)=\\prod_{p\\mid n}p$，乘积只取不同素数。对每个 $\\varepsilon>0$，是否存在仅依赖于它的常数 $C_\\varepsilon>0$，使所有满足 $a+b=c$ 且 $\\gcd(a,b)=1$ 的正整数三元组都有\n$$c\\le C_\\varepsilon\\operatorname{rad}(abc)^{1+\\varepsilon}\\,?$$',
      en: 'Write $\\operatorname{rad}(n)=\\prod_{p\\mid n}p$ over distinct primes. For every $\\varepsilon>0$, does there exist $C_\\varepsilon>0$ depending only on $\\varepsilon$ such that every positive integer triple with $a+b=c$ and $\\gcd(a,b)=1$ satisfies\n$$c\\le C_\\varepsilon\\operatorname{rad}(abc)^{1+\\varepsilon}\\,?$$',
    },
    known: {
      zh: '固定允许出现的有限素数集合后，$S$-单位方程给出有限性。关于望月新一所提证明，Scholze 与 Stix 公开提出异议，双方对关键步骤仍有分歧。这里将该命题按尚无公认证明处理。',
      en: 'For a fixed finite set of allowed primes, the $S$-unit equation gives finiteness. Scholze and Stix disputed a key step in Mochizuki’s proposed proof. The claim is listed here as lacking a generally accepted proof.',
    },
    gap: {
      zh: '当素因子集合也随三元组变化时，如何将上界指数压到任意 $1+\\varepsilon$，且常数不依赖于这个集合？',
      en: 'As the prime support varies, can the exponent reach every $1+\\varepsilon$ with a constant independent of that support?',
    },
    direction: {
      zh: '按三项中高次素数幂的分布分层，估计 $\\log c-(1+\\varepsilon)\\log\\operatorname{rad}(abc)$ 的上确界。单个高质量三元组不能否定带常数的命题。',
      en: 'Stratify by the distribution of high prime powers and study the supremum of $\\log c-(1+\\varepsilon)\\log\\operatorname{rad}(abc)$. A single high-quality triple cannot refute the assertion with a free constant.',
    },
    source: {
      title: 'P. Vojta · A more general abc conjecture, Conjecture 2.4',
      url: 'https://arxiv.org/pdf/math/9806171',
    },
    references: [abcSource],
    timeline: [
      {
        ...vojta,
        summary: {
          zh: '猜想 2.4 使用本原整数三元组 $a+b+c=0$ 和三项绝对值的最大值。对非零三元组调整符号与次序，即得到此处的正整数版本。该文给出特化关系，并未证明 abc。',
          en: 'Conjecture 2.4 uses primitive triples with $a+b+c=0$ and the maximum absolute value. Changing signs and permuting nonzero entries yields the positive formulation. The paper gives a specialization, not a proof of abc.',
        },
      },
    ],
  },
  {
    id: 'bombieri-lang',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: '弱 Bombieri–Lang 猜想：一般型簇的有理点非稠密性',
      en: 'Weak Bombieri–Lang: nondensity on varieties of general type',
    },
    parent: {
      id: 'vojta-truncated',
      kind: 'weaker',
      explanation: {
        zh: '取 $D=0$，计数项消失。因 $K_X$ 大，可取正整数 $m$ 使 $mK_X\\sim A+E$，其中 $A$ 丰沛、$E$ 有效。避开 $E$ 及例外集并取 $\\varepsilon<1/m$，得到 $h_A$ 有界。Northcott 定理使剩余有理点有限，加入真闭集后仍非稠密。',
        en: 'Set $D=0$ so the count vanishes. Bigness gives $mK_X\\sim A+E$ for some positive $m$, ample $A$ and effective $E$. Off $E$ and the exceptional set, take $\\varepsilon<1/m$ to bound $h_A$. Northcott leaves finitely many rational points, which can be added to the proper closed set.',
      },
    },
    statement: {
      zh: '对每个数域 $k$ 和每个正维光滑射影几何整簇 $X/k$，若 $K_X$ 大，即 $X$ 为一般型，是否总有\n$$\\overline{X(k)}^{\\mathrm{Zar}}\\subsetneq X\\,?$$\n允许真闭子集依赖于 $X$ 和 $k$，不要求它对所有有限扩域同时有效。',
      en: 'For each number field $k$ and each positive-dimensional smooth projective geometrically integral $X/k$ with $K_X$ big, hence of general type, must\n$$\\overline{X(k)}^{\\mathrm{Zar}}\\subsetneq X\\,?$$\nThe proper closed subset may depend on $X$ and $k$. It need not work simultaneously for all finite extensions.',
    },
    known: {
      zh: '曲线情形是 Faltings 定理。一般型簇仍可含有有理曲线，因而高维结论只排除 Zariski 稠密，不排除有无穷多个有理点。',
      en: 'For curves this is Faltings’ theorem. A variety of general type may contain rational curves, so the higher-dimensional prediction excludes Zariski density, not infinitely many rational points.',
    },
    gap: {
      zh: '如何证明全部有理点落在同一个真闭子集内，而非逐个找出含有无穷多个有理点的子簇？',
      en: 'How can one contain all rational points in a single proper closed subset rather than identify subvarieties with infinitely many points one by one?',
    },
    direction: {
      zh: '对纤维化的一般型曲面分离特殊纤维和水平曲线，检验逐纤维的有限性估计能否在基底上统一。',
      en: 'On a fibered surface of general type separate special fibers from horizontal curves. Investigate whether fiberwise finiteness estimates can be made uniform over the base.',
    },
    source: uniformitySource,
    references: [corrections, truncatedSource],
  },
  {
    id: 'curve-uniformity',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: '固定数域与亏格的曲线有理点统一界',
      en: 'Uniform bounds for rational points at fixed field and genus',
    },
    parent: {
      id: 'bombieri-lang',
      kind: 'weaker',
      explanation: {
        zh: 'Caporaso、Harris 与 Mazur 的条件性定理利用曲线族的高次纤维幂与一般型簇的关联，把弱 Lang 猜想转化为固定数域和亏格的统一界。仅对每条曲线使用 Faltings 定理不足以得到这一结论。',
        en: 'The conditional theorem of Caporaso, Harris and Mazur uses the relation between high fiber powers of families of curves and varieties of general type to deduce uniformity from weak Lang. Applying Faltings separately to each curve does not suffice.',
      },
    },
    statement: {
      zh: '固定数域 $k$ 和整数 $g\\ge2$。是否存在常数 $B(k,g)$，使每条定义在 $k$ 上、亏格为 $g$ 的光滑射影几何整曲线 $C$ 都满足\n$$\\#C(k)\\le B(k,g)\\,?$$\n常数不允许依赖曲线高度、坏约化素数或 Jacobian 的秩。',
      en: 'Fix a number field $k$ and an integer $g\\ge2$. Does there exist $B(k,g)$ such that every smooth projective geometrically integral genus-$g$ curve $C/k$ satisfies\n$$\\#C(k)\\le B(k,g)\\,?$$\nNo dependence on the height, primes of bad reduction or Jacobian rank of the curve is allowed.',
    },
    known: {
      zh: 'Faltings 给出每条曲线上的有限性。另固定 Jacobian 的 Mordell–Weil 秩上界后，Dimitrov、Gao 和 Habegger 的定理给出统一控制。',
      en: 'Faltings gives finiteness for each individual curve. With an additional bound on the Mordell–Weil rank of the Jacobian, Dimitrov, Gao and Habegger give uniform control.',
    },
    gap: {
      zh: '能否除去上界对 Jacobian 秩的依赖，同时允许曲线在整个亏格 $g$ 模空间中变化？',
      en: 'Can the Jacobian rank be removed from the bound as the curve varies over the full genus-$g$ moduli space?',
    },
    direction: {
      zh: '考察带多个互异有理标记点的曲线族，分离纤维幂中的部分对角线，追踪非稠密性在忘却一个标记点时如何传递。',
      en: 'Consider families with several distinct rational marked points. Separate partial diagonals in fiber powers and track nondensity when forgetting one marking.',
    },
    source: uniformitySource,
    references: [corrections, rankSource],
    timeline: [rankBound],
  },
  {
    id: 'genus-two-uniformity',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: { zh: '有理数域上亏格二曲线的有理点统一界', en: 'Uniformity for genus-two curves over the rationals' },
    parent: {
      id: 'curve-uniformity',
      kind: 'special',
      explanation: {
        zh: '在统一界中取 $k=\\mathbb Q$、$g=2$。常数 $B(\\mathbb Q,2)$ 必须覆盖所有这些曲线，不附加有理 Weierstrass 点或低秩假设。',
        en: 'Set $k=\\mathbb Q$ and $g=2$. The constant $B(\\mathbb Q,2)$ must work without assuming a rational Weierstrass point or a low rank.',
      },
    },
    statement: {
      zh: '是否有绝对常数 $B$，使任意光滑射影几何整的亏格二曲线 $C/\\mathbb Q$ 都满足\n$$\\#C(\\mathbb Q)\\le B\\,?$$\n用超椭圆方程表示时，计数对象是光滑射影模型上的全部有理点，包括无穷远点。',
      en: 'Is there an absolute constant $B$ such that every smooth projective geometrically integral genus-two curve $C/\\mathbb Q$ satisfies\n$$\\#C(\\mathbb Q)\\le B\\,?$$\nFor a hyperelliptic equation count all rational points on the smooth projective model, including points at infinity.',
    },
    known: {
      zh: '若 $r=\\operatorname{rank}\\operatorname{Jac}(C)(\\mathbb Q)$ 有统一上界，则秩相关估计已足够。经典 Chabauty 方法所需的不等式 $r<g$ 在此只允许 $r=0,1$。',
      en: 'A uniform upper bound on $r=\\operatorname{rank}\\operatorname{Jac}(C)(\\mathbb Q)$ would suffice by the rank-dependent estimate. The classical Chabauty condition $r<g$ here permits only $r=0,1$.',
    },
    gap: {
      zh: '能否在不预设秩上界的情况下，同时覆盖有和没有有理 Weierstrass 点的亏格二曲线？',
      en: 'Can one cover genus-two curves both with and without rational Weierstrass points without assuming an upper bound on rank?',
    },
    direction: {
      zh: '按二重覆盖的分歧点 Galois 作用分层，比较五次与六次无重根模型，检验依赖有理分歧点的论证在哪一步失效。',
      en: 'Stratify by the Galois action on branch points of the double cover. Compare squarefree quintic and sextic models to isolate steps that require a rational branch point.',
    },
    source: uniformitySource,
    references: [corrections, rankSource],
  },
];

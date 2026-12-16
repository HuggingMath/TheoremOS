import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const endomorphisms: Milestone = {
  arxiv: '1109.1881',
  posted: '2011-09',
  authors: 'T. Bauer et al.',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '命题 2.1：若光滑复射影曲面有一个满射且非同构的自态射，则该曲面满足有界负性。任意曲面未必有这样的自态射。',
    en: 'Proposition 2.1 proves bounded negativity for a smooth complex projective surface admitting a surjective endomorphism that is not an isomorphism. An arbitrary surface need not admit such a map.',
  },
};
const doublePoint: Milestone = {
  arxiv: 'math/0512631',
  posted: '2005-12',
  authors: 'T. de Fernex',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '若负曲线的平面像是曲线，并且在某个吹起中心的重数恰为 2，de Fernex 证明这条负曲线是光滑有理的 $(-1)$ 曲线。',
    en: 'When the plane image of the negative curve is a curve of multiplicity exactly two at one of the centers, de Fernex proves that the negative curve is a smooth rational $(-1)$-curve.',
  },
};
const tangentDirections: Milestone = {
  arxiv: '1012.4989',
  posted: '2010-12',
  authors: 'C. Fontanari',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '定理 1：若整平面曲线经过的某个吹起中心处至多有两个不同切向，则其严格变换满足 $C^2\\ge-1$。切向的个数可以小于点的重数。',
    en: 'Theorem 1 gives $C^2\\ge-1$ for the strict transform of an integral plane curve with at most two distinct tangent directions at one of the centers it passes through. The number of directions can be smaller than the multiplicity.',
  },
};

const bauer = { title: 'Bauer et al. · Negative curves on algebraic surfaces', url: paperLink(endomorphisms) };
export const deFernex = {
  title: 'T. de Fernex · Negative curves on very general blow-ups of P²',
  url: paperLink(doublePoint),
};
const fontanari = {
  title: 'C. Fontanari · Towards bounded negativity of self-intersection on general blown-up projective planes',
  url: paperLink(tangentDirections),
};
const planeCurves = {
  title: 'Dimca, Harbourne & Sticlaru · On the Bounded Negativity Conjecture and singular plane curves',
  url: 'https://arxiv.org/abs/2101.07187',
};
const general = {
  zh: '对任意 $r\\ge10$，设 $X$ 为复射影平面在 $r$ 个非常一般点的吹起。',
  en: 'For any $r\\ge10$, let $X$ be the blowup of the complex projective plane at $r$ very general points. ',
};

export const negativityProblems: OpenProblem[] = [
  {
    id: 'negativity',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '光滑复射影曲面的有界负性猜想', en: 'Bounded negativity for smooth complex projective surfaces' },
    statement: {
      zh: '对每个光滑复射影曲面 $X$，是否存在常数 $b(X)\\ge0$，使所有既约且不可约的曲线 $C\\subset X$ 均满足 $C^2\\ge-b(X)$？这里 $C^2$ 表示自交数。',
      en: 'For every smooth complex projective surface $X$, does a constant $b(X)\\ge0$ exist such that every reduced irreducible curve $C\\subset X$ has self-intersection $C^2\\ge-b(X)$?',
    },
    known: {
      zh: '伴随公式给出 $C^2=2p_a(C)-2-K_X\\cdot C$，其中 $p_a$ 是算术亏格。若典范类数值平凡，例如在 K3 曲面上，就有 $C^2\\ge-2$。',
      en: 'Adjunction gives $C^2=2p_a(C)-2-K_X\\cdot C$, where $p_a$ is arithmetic genus. A numerically trivial canonical class, as on a K3 surface, gives $C^2\\ge-2$.',
    },
    gap: {
      zh: '曲面必须固定。存在无穷多条负曲线仍可能有下界；反例需要在同一个 $X$ 上找到自交数趋于负无穷的整曲线列。',
      en: 'The surface is fixed. Infinitely many negative curves are compatible with a bound. A counterexample needs integral curves on one $X$ with self-intersections tending to negative infinity.',
    },
    direction: {
      zh: '对 Kodaira 维数非负的曲面，比较依赖几何亏格的下界和伴随公式。分离归一化的亏格增长与曲线奇点对算术亏格的贡献。',
      en: 'On surfaces of nonnegative Kodaira dimension compare genus-dependent bounds with adjunction. Separate growth of the normalization genus from the contribution of singularities to arithmetic genus.',
    },
    source: bauer,
    references: [planeCurves],
    timeline: [endomorphisms],
  },
  {
    id: 'negativity-plane',
    field: 'algebraic',
    checked: '2026-12-15',
    title: {
      zh: '任意固定平面点集吹起后的有界负性',
      en: 'Bounded negativity after blowing up any fixed plane configuration',
    },
    statement: {
      zh: '固定复射影平面中任意有限个互异点 $P=\\{p_1,\\ldots,p_r\\}$。对次数 $d$、在各点重数为 $m_i$ 的所有整平面曲线，是否存在只依赖于 $P$ 的 $b(P)$，使\n$$d^2-\\sum_{i=1}^r m_i^2\\ge-b(P)?$$',
      en: 'Fix any finite set of distinct points $P=\\{p_1,\\ldots,p_r\\}$ in the complex projective plane. Is there a constant $b(P)$ such that every integral plane curve of degree $d$ with multiplicities $m_i$ at the points satisfies\n$$d^2-\\sum_{i=1}^r m_i^2\\ge-b(P)?$$',
    },
    known: {
      zh: '左侧是严格变换的自交数。若所有点共线，该直线的严格变换自交为 $1-r$；其他整曲线由 Bézout 定理满足 $\\sum_i m_i\\le d$，故严格变换自交非负。',
      en: 'The left side is the square of the strict transform. For collinear points the line has square $1-r$ after blowup. Every other integral curve has $\\sum_i m_i\\le d$ by Bézout and hence nonnegative square after blowup.',
    },
    gap: {
      zh: '让共线点个数增大改变了曲面。对固定点集，仍须控制次数无界且在同一批点上重数同时增长的曲线。',
      en: 'Increasing the number of collinear points changes the surface. One must control unbounded degree and growing multiplicities at the same fixed centers.',
    },
    direction: {
      zh: '研究经过这些点的低次辅助曲线。把它们对其他曲线给出的 Bézout 不等式组合起来，再单独检查作为公共分支出现的曲线。',
      en: 'Find auxiliary curves of low degree through the configuration. Combine the Bézout inequalities they impose and handle their common components separately.',
    },
    source: planeCurves,
    references: [bauer, fontanari],
    parent: {
      id: 'negativity',
      kind: 'special',
      explanation: {
        zh: '在固定点集上吹起得到光滑复射影曲面。把有界负性用于整平面曲线的严格变换即可。',
        en: 'Blowing up the fixed configuration gives a smooth complex projective surface. Apply bounded negativity to strict transforms of integral plane curves.',
      },
    },
  },
  {
    id: 'negativity-general',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '非常一般点吹起上的自交数下界', en: 'A lower bound on very general plane blowups' },
    statement: {
      zh: general.zh + '固定这样的 $X$ 后，是否有常数 $b(X)$ 使每条整曲线 $C\\subset X$ 都满足 $C^2\\ge-b(X)$？',
      en:
        general.en +
        'Once $X$ is fixed, does some constant $b(X)$ satisfy $C^2\\ge-b(X)$ for every integral curve $C\\subset X$?',
    },
    known: {
      zh: '例外曲线自交为 $-1$。其余曲线来自平面曲线的严格变换。固定次数 $d$ 时，每个重数至多为 $d$，因此自交数至少为 $(1-r)d^2$。',
      en: 'Exceptional curves have square $-1$. All other curves are strict transforms of plane curves. At fixed degree $d$ each multiplicity is at most $d$, giving the lower bound $(1-r)d^2$.',
    },
    gap: {
      zh: '所需下界必须与次数无关。总重数的上界只控制 $\\sum_i m_i$，而自交数涉及 $\\sum_i m_i^2$，重数不均会增大平方和。',
      en: 'The bound must be independent of degree. A total multiplicity bound controls $\\sum_i m_i$, while self-intersection uses $\\sum_i m_i^2$, which grows with imbalance at fixed sum.',
    },
    direction: {
      zh: '将平方和写成 $r\\bar m^2+\\sum_i(m_i-\\bar m)^2$，其中 $\\bar m$ 为平均重数。研究点独立移动时，变形约束能否限制第二项相对 $d^2-r\\bar m^2$ 的超额。',
      en: 'Write the sum of squares as $r\\bar m^2+\\sum_i(m_i-\\bar m)^2$ with mean multiplicity $\\bar m$. Vary the points independently to try to bound the excess of the second term over $d^2-r\\bar m^2$.',
    },
    source: fontanari,
    references: [deFernex, bauer],
    parent: {
      id: 'negativity-plane',
      kind: 'special',
      explanation: {
        zh: '将任意点集限制为非常一般点。严格变换之外只需计入自交为 $-1$ 的例外曲线，取 $b(X)=\\max(1,b(P))$。',
        en: 'Restrict to very general configurations. The only other curves are exceptional curves of square $-1$, so take $b(X)=\\max(1,b(P))$.',
      },
    },
  },
  {
    id: 'negativity-unit',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '非常一般点吹起：自交数至少为 −1', en: 'Self-intersection at least −1 on very general plane blowups' },
    statement: {
      zh: general.zh + '是否每条整曲线 $C\\subset X$ 都满足 $C^2\\ge-1$？',
      en: general.en + 'Must every integral curve $C\\subset X$ satisfy $C^2\\ge-1$?',
    },
    known: {
      zh: '每条例外曲线都达到等号。若 $C$ 来自平面曲线，所求不等式就是 $\\sum_i m_i^2\\le d^2+1$，其中 $d$ 是次数，$m_i$ 是各中心处的实际重数。',
      en: 'Every exceptional curve attains equality. For a strict transform the desired inequality is $\\sum_i m_i^2\\le d^2+1$, where $d$ is the plane degree and $m_i$ are the actual multiplicities at the centers.',
    },
    gap: {
      zh: '任何反例都必须在经过的每个中心处具有至少三个不同切向。即使排除了 $C^2\\le-2$，仍需另外确定自交为 $-1$ 的曲线是否光滑有理。',
      en: 'A counterexample must have at least three distinct tangent directions at every center it meets in the plane. Excluding $C^2\\le-2$ still leaves the geometry of curves of square $-1$ undetermined.',
    },
    direction: {
      zh: '固定其余中心，移动一个有普通多重点的中心。比较一阶变形产生的线性系与切锥的各分支能强制给出的局部交数。',
      en: 'Move one ordinary multiple point while fixing the other centers. Compare the system of first-order variations with the local intersection numbers forced by the branches of its tangent cone.',
    },
    source: fontanari,
    references: [deFernex],
    timeline: [tangentDirections],
    parent: {
      id: 'negativity-general',
      kind: 'stronger',
      explanation: {
        zh: '统一的 $-1$ 下界给出每个固定曲面的界 $b(X)=1$。',
        en: 'The uniform lower bound $-1$ gives $b(X)=1$ on each fixed surface.',
      },
    },
  },
  {
    id: 'negativity-exceptional',
    field: 'algebraic',
    checked: '2026-12-15',
    title: {
      zh: '负曲线分类：只有光滑有理的 (−1) 曲线',
      en: 'Classifying negative curves on very general plane blowups',
    },
    statement: {
      zh:
        general.zh +
        '若整曲线 $C\\subset X$ 满足 $C^2<0$，它是否必为 $(-1)$ 曲线，即 $C^2=-1$ 且 $C\\cong\\mathbb P^1$？',
      en:
        general.en +
        'If an integral curve $C\\subset X$ satisfies $C^2<0$, must it be a $(-1)$-curve, meaning $C^2=-1$ and $C\\cong\\mathbb P^1$?',
    },
    known: {
      zh: 'de Fernex 的命题 2.3 覆盖九个非常一般点。对自交为 $-1$ 的整曲线，伴随公式给出 $2p_a(C)=1+K_X\\cdot C$，所以还须得到 $K_X\\cdot C=-1$。',
      en: 'Proposition 2.3 of de Fernex covers nine very general points. For an integral curve of square $-1$, adjunction gives $2p_a(C)=1+K_X\\cdot C$, so one still needs $K_X\\cdot C=-1$.',
    },
    gap: {
      zh: '负自交使曲线在自身线性系中孤立，却不直接迫使算术亏格为零。还须排除正亏格曲线和奇异有理曲线。',
      en: 'Negative square isolates a curve in its linear system but does not by itself imply arithmetic genus zero. Positive genus and singular rational curves both need to be excluded.',
    },
    direction: {
      zh: '只考虑负自交的整曲线类，尝试直接证明其平面线性系的虚维数非负。由伴随公式，该虚维数为 $1+C^2-p_a(C)$，所以这个限制已足够。',
      en: 'Restrict to integral curves of negative square and try to prove nonnegative virtual dimension of the corresponding plane system. Adjunction writes that dimension as $1+C^2-p_a(C)$, so this restriction would suffice.',
    },
    source: deFernex,
    references: [fontanari, bauer],
    timeline: [doublePoint],
    parent: {
      id: 'negativity-unit',
      kind: 'stronger',
      explanation: {
        zh: '若负曲线全是 $(-1)$ 曲线，负自交数就只有 $-1$ 一种。',
        en: 'If every negative curve is a $(-1)$-curve, the only negative square is $-1$.',
      },
    },
  },
];

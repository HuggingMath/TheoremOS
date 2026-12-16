import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const fixedDivisor: Milestone = {
  arxiv: '2501.14519',
  posted: '2025-01',
  authors: 'C. Galindo, F. Monserrat & E. Pérez-Callejo',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: '定理 A 对每个固定的大且 nef 的除子给出线性界。定理 B 还在避开负曲线极限射线的一组给定开邻域时给出统一界。剩下的问题是控制靠近这些射线的除子。',
    en: 'Theorem A gives a linear bound for each fixed big and nef divisor. Theorem B gives a uniform bound outside prescribed open neighborhoods of the accumulation rays of negative curves. The problem is to control divisors approaching those rays.',
  },
};
const quadratic: Milestone = {
  arxiv: '1101.4363',
  posted: '2011-01',
  authors: 'T. Bauer et al.',
  status: 'archive',
  kind: 'formulation',
  summary: {
    zh: '猜想 3.7.1 要求常数只依赖曲面。它同时约束所有整曲线和所有与该曲线正相交的大且 nef 的线丛。',
    en: 'Conjecture 3.7.1 asks for a constant depending only on the surface. It applies simultaneously to every integral curve and every big and nef line bundle of positive degree on that curve.',
  },
};
const linearSource = {
  title: 'Galindo, Monserrat & Pérez-Callejo · Linear weighted bounded negativity',
  url: paperLink(fixedDivisor),
};
export const seriesSource = {
  title: 'Bauer et al. · Recent developments and open problems in linear series',
  url: paperLink(quadratic),
};
const weightedSetup = {
  zh: '设 $X$ 为光滑复射影曲面，$C$ 为整曲线，$D$ 为大且 nef 的 Cartier 除子，要求 $n=D\\cdot C>0$。',
  en: 'On a smooth complex projective surface $X$, let $C$ be an integral curve and $D$ a big and nef Cartier divisor with $n=D\\cdot C>0$. ',
};
const seshadriSetup = {
  zh: '设 $X$ 为光滑复射影曲面。对丰沛线丛 $L$ 和点 $x$，定义 $\\varepsilon(L,x)=\\inf_{C\\ni x}(L\\cdot C)/\\operatorname{mult}_x C$，其中 $C$ 遍历过 $x$ 的整曲线。',
  en: 'For an ample line bundle $L$ and a point $x$ on a smooth complex projective surface $X$, set $\\varepsilon(L,x)=\\inf_{C\\ni x}(L\\cdot C)/\\operatorname{mult}_x C$ over integral curves through $x$. ',
};

export const weightedNegativityProblems: OpenProblem[] = [
  {
    id: 'weighted-linear',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '线性加权有界负性猜想', en: 'Linear weighted bounded negativity' },
    statement: {
      zh: weightedSetup.zh + '是否存在只依赖 $X$ 的常数 $A(X)\\ge0$，对所有这样的 $(D,C)$ 都有 $C^2\\ge-A(X)n$？',
      en:
        weightedSetup.en +
        'Does a constant $A(X)\\ge0$ depending only on $X$ give $C^2\\ge-A(X)n$ for every such pair $(D,C)$?',
    },
    known: {
      zh: '若固定 $D$，则 $C^2/(D\\cdot C)$ 有下界。有限多个除子的界可以取最差值合并，因此任何反例都需要无穷多个不同的除子数值类。',
      en: 'For fixed $D$ the quotient $C^2/(D\\cdot C)$ is bounded below. Combining finitely many bounds shows that a counterexample would need infinitely many numerical divisor classes.',
    },
    gap: {
      zh: '随 $D$ 改变，已有下界可能退化。把 $D$ 换成正整数倍只会增大分母，真正需要控制的是不同的射线。',
      en: 'Existing bounds can deteriorate as $D$ varies. Positive integral multiples only increase the denominator, so controlling different rays is essential.',
    },
    direction: {
      zh: '固定丰沛类 $H$，用 $D/(H\\cdot D)$ 记录射线的极限位置，同时保留原始整数交数 $D\\cdot C$。考察负曲线的极限射线附近两者的关系。',
      en: 'Fix an ample class $H$ and use $D/(H\\cdot D)$ to track limiting directions while retaining the original integer $D\\cdot C$. Compare them near accumulation rays of negative curves.',
    },
    source: linearSource,
    references: [seriesSource],
    timeline: [fixedDivisor],
    parent: {
      id: 'negativity',
      kind: 'weaker',
      explanation: {
        zh: '交数 $n$ 是正整数，所以 $C^2\\ge-b(X)$ 推出 $C^2\\ge-b(X)n$。',
        en: 'The intersection $n$ is a positive integer, so $C^2\\ge-b(X)$ implies $C^2\\ge-b(X)n$.',
      },
    },
  },
  {
    id: 'weighted-quadratic',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '二次加权有界负性猜想', en: 'Quadratic weighted bounded negativity' },
    statement: {
      zh: weightedSetup.zh + '是否存在只依赖曲面的 $B(X)\\ge0$，使每一对 $(D,C)$ 都满足 $C^2\\ge-B(X)n^2$？',
      en:
        weightedSetup.en +
        'Does there exist $B(X)\\ge0$ depending only on the surface such that every pair $(D,C)$ satisfies $C^2\\ge-B(X)n^2$?',
    },
    known: {
      zh: '在平面互异 $r$ 点的吹起上，若 $D$ 是直线的拉回，正交数 $n$ 就是平面像的次数。各点重数至多为 $n$，故 $C^2=n^2-\\sum_i m_i^2\\ge(1-r)n^2$。',
      en: 'On the blowup of the plane at $r$ distinct points, take $D$ to be the pullback of a line. The positive intersection $n$ is the plane degree. Each multiplicity is at most $n$, giving $C^2=n^2-\\sum_i m_i^2\\ge(1-r)n^2$.',
    },
    gap: {
      zh: '即使对同一个吹起曲面，任意大且 nef 的 $D$ 也未必来自原平面。仅控制平面次数还不能排除 $D\\cdot C$ 很小而 $-C^2$ 很大的情形。',
      en: 'Even on that blowup a big and nef $D$ need not come from the plane. Plane degree alone does not rule out small $D\\cdot C$ and large $-C^2$.',
    },
    direction: {
      zh: '先研究 $D\\cdot C=1$ 的曲线与除子对。此时线性和二次权重相同，能直接检验小交数下的负性是否有界。',
      en: 'Start with pairs satisfying $D\\cdot C=1$. The linear and quadratic weights coincide here, isolating the issue of bounded negativity at small intersection.',
    },
    source: seriesSource,
    references: [
      linearSource,
      {
        title:
          'Laface & Pokora · Towards the weighted bounded negativity conjecture for blow-ups of algebraic surfaces',
        url: 'https://arxiv.org/abs/1709.04651',
      },
    ],
    timeline: [quadratic],
    parent: {
      id: 'weighted-linear',
      kind: 'weaker',
      explanation: {
        zh: '由 $n\\ge1$ 得 $n^2\\ge n$，因此同一个线性界常数也适用于二次权重。',
        en: 'Since $n\\ge1$, we have $n^2\\ge n$. The same constant therefore works for the quadratic weight.',
      },
    },
  },
  {
    id: 'seshadri-point',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '固定点上 Seshadri 常数的统一正下界', en: 'A uniform positive Seshadri bound at a fixed point' },
    statement: {
      zh:
        seshadriSetup.zh +
        '对每个固定的 $(X,x)$，是否存在 $c(X,x)>0$，使所有丰沛线丛 $L$ 都满足 $\\varepsilon(L,x)\\ge c(X,x)$？',
      en:
        seshadriSetup.en +
        'For each fixed pair $(X,x)$, is there a constant $c(X,x)>0$ with $\\varepsilon(L,x)\\ge c(X,x)$ for every ample line bundle $L$?',
    },
    known: {
      zh: '若 $L^{\\otimes k}$ 很丰沛，过 $x$ 且不包含 $C$ 的超平面截面给出 $kL\\cdot C\\ge\\operatorname{mult}_x C$，从而 $\\varepsilon(L,x)\\ge1/k$。',
      en: 'When $L^{\\otimes k}$ is very ample, a hyperplane section through $x$ not containing $C$ gives $kL\\cdot C\\ge\\operatorname{mult}_x C$, hence $\\varepsilon(L,x)\\ge1/k$.',
    },
    gap: {
      zh: '上述 $k$ 可以依赖于 $L$。要否定猜想，必须固定同一个点，让曲线的重数相对于变化的丰沛线丛次数无界增长。',
      en: 'The exponent $k$ may depend on $L$. A counterexample requires the multiplicity at the very same point to grow without bound relative to the degree for varying ample bundles.',
    },
    direction: {
      zh: '在 $Y=\\operatorname{Bl}_x X$ 上只研究从 $X$ 拉回的丰沛线丛。对严格变换估计二次加权负性时，这个除子族已经足够。',
      en: 'On $Y=\\operatorname{Bl}_x X$ restrict attention to pullbacks of ample bundles from $X$. A quadratic weighted bound for strict transforms against this family suffices.',
    },
    source: seriesSource,
    references: [linearSource],
    timeline: [
      {
        ...quadratic,
        kind: 'conditional',
        summary: {
          zh: '命题 3.7.2：若吹起曲面 $Y=\\operatorname{Bl}_x X$ 有二次加权常数 $B(Y)$，则所有丰沛线丛在 $x$ 的 Seshadri 常数至少为 $1/\\sqrt{1+B(Y)}$。',
          en: 'Proposition 3.7.2: a quadratic weighted bound $B(Y)$ on $Y=\\operatorname{Bl}_x X$ gives a lower bound $1/\\sqrt{1+B(Y)}$ at $x$ for every ample line bundle.',
        },
      },
    ],
    parent: {
      id: 'weighted-quadratic',
      kind: 'weaker',
      explanation: {
        zh: '在 $Y=\\operatorname{Bl}_x X$ 上用 $L$ 的拉回与 $C$ 的严格变换。令 $n=L\\cdot C$、$m=\\operatorname{mult}_x C$。加权界给出 $C^2-m^2\\ge-B(Y)n^2$。由 Hodge 指数定理及 $L^2\\ge1$ 得 $C^2\\le n^2$，故 $n/m\\ge1/\\sqrt{1+B(Y)}$。',
        en: 'On $Y=\\operatorname{Bl}_x X$ use the pullback of $L$ and strict transform of $C$. Put $n=L\\cdot C$ and $m=\\operatorname{mult}_x C$. The bound gives $C^2-m^2\\ge-B(Y)n^2$. Hodge index and $L^2\\ge1$ give $C^2\\le n^2$, so $n/m\\ge1/\\sqrt{1+B(Y)}$.',
      },
    },
  },
  {
    id: 'seshadri-global',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '整张曲面上 Seshadri 常数的统一正下界', en: 'A uniform positive Seshadri bound across a surface' },
    statement: {
      zh:
        seshadriSetup.zh +
        '对每个固定的 $X$，是否存在 $c(X)>0$，使所有点 $x$ 和所有丰沛线丛 $L$ 同时满足 $\\varepsilon(L,x)\\ge c(X)$？',
      en:
        seshadriSetup.en +
        'For every fixed $X$, does a constant $c(X)>0$ satisfy $\\varepsilon(L,x)\\ge c(X)$ simultaneously for all points $x$ and all ample line bundles $L$?',
    },
    known: {
      zh: '对固定的 $L$，选择很丰沛的幂 $L^{\\otimes k}$ 就给出对全体点有效的下界 $1/k$。有限多个线丛也可同时处理。',
      en: 'For fixed $L$, a very ample power $L^{\\otimes k}$ gives a lower bound $1/k$ valid at every point. A finite list of bundles can be handled simultaneously as well.',
    },
    gap: {
      zh: '即使每次固定 $x$ 都能找到正下界，这些下界也可能随 $x$ 变化而趋于零。在各个吹起曲面上分别得到常数还不够。',
      en: 'Even if every fixed point admits a positive bound, these bounds might tend to zero as the point varies. Separate constants on individual blowups would not suffice.',
    },
    direction: {
      zh: '在 $X\\times X$ 中吹起对角线，以第一投影把各点的吹起组织成一个族。尝试对来自第二因子的丰沛线丛给出与纤维无关的加权估计。',
      en: 'Blow up the diagonal in $X\\times X$ and use the first projection to organize the point blowups into a family. Seek a fiber-independent weighted estimate for ample bundles pulled back from the second factor.',
    },
    source: linearSource,
    references: [seriesSource],
    parent: {
      id: 'seshadri-point',
      kind: 'stronger',
      explanation: {
        zh: '固定任意 $x$，直接取 $c(X,x)=c(X)$ 即可。',
        en: 'Fix any $x$ and take $c(X,x)=c(X)$.',
      },
    },
  },
];

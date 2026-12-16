import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const rays: Milestone = {
  arxiv: '2501.14519',
  posted: '2025-01',
  authors: 'C. Galindo, F. Monserrat & E. Pérez-Callejo',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: '定理 B 给出避开负曲线极限射线的指定开邻域后的统一线性界。常数可以依赖这些邻域，不能直接令邻域缩小到极限射线。',
    en: 'Theorem B gives a uniform linear bound outside prescribed neighborhoods of the accumulation rays of negative curves. The constant may depend on these neighborhoods, so shrinking them need not preserve the bound.',
  },
};
const boundary: Milestone = {
  arxiv: '2408.05466',
  posted: '2024-08',
  authors: 'C. Galindo, F. Monserrat & C. J. Moreno-Ávila',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '对从平面或 Hirzebruch 曲面逐次吹起的曲面，作者给出底曲面 nef 除子拉回时的统一二次界。若加权商趋于负无穷，除子方向必须逼近 nef 锥边界。',
    en: 'For successive blowups of the plane or a Hirzebruch surface, the authors obtain a common quadratic bound for pullbacks of nef divisors on the base. Divergence to negative infinity requires approaching the boundary of the nef cone.',
  },
};
const line: Milestone = {
  arxiv: '2305.15416',
  posted: '2023-05',
  authors: 'C. Ciliberto & C. Fontanari',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '设 $L$ 为直线的拉回。除有限多条整曲线外，作者证明 $C^2\\ge\\min\\{-r(C\\cdot L+27)/12,-2\\}$。式中固定了 $L$，未同时控制所有权重。',
    en: 'For the pullback $L$ of a line the authors prove $C^2\\ge\\min\\{-r(C\\cdot L+27)/12,-2\\}$ for all but finitely many integral curves. This fixes $L$ rather than controlling every weight simultaneously.',
  },
};

const linear = {
  title: 'Galindo, Monserrat & Pérez-Callejo · Linear weighted bounded negativity',
  url: paperLink(rays),
};
const rational = {
  title: 'Galindo, Monserrat & Moreno-Ávila · On weighted bounded negativity for rational surfaces',
  url: paperLink(boundary),
};
const plane = {
  title: 'Ciliberto & Fontanari · A remark on weighted bounded negativity for blow-ups of the projective plane',
  url: paperLink(line),
};
const weights = {
  zh: '令 $C$ 遍历 $X$ 上的整曲线，$D$ 遍历大且 nef 的 Cartier 除子，只考虑 $n=D\\cdot C>0$ 的配对。',
  en: 'Let $C$ range over integral curves on $X$ and $D$ over big and nef Cartier divisors, considering only pairs with $n=D\\cdot C>0$. ',
};
const surfaces = {
  zh: '固定光滑复射影有理曲面 $X$。' + weights.zh,
  en: 'Fix a smooth complex projective rational surface $X$. ' + weights.en,
};
const blowups = {
  zh: '令 $X$ 为复射影平面在任意固定的 $r$ 个互异点的吹起。' + weights.zh,
  en: 'Let $X$ be the blowup of the complex projective plane at any fixed set of $r$ distinct points. ' + weights.en,
};
const restrictToPlane = {
  zh: '平面在互异点的吹起是光滑射影有理曲面，直接限制曲面的取值范围即可。',
  en: 'A blowup of the plane at distinct points is a smooth projective rational surface. Restrict the assertion to this class.',
};

export const rationalNegativityProblems: OpenProblem[] = [
  {
    id: 'rational-linear',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '有理曲面上的线性加权负性', en: 'Linear weighted negativity on rational surfaces' },
    statement: {
      zh: surfaces.zh + '是否存在 $A(X)\\ge0$，使全部配对满足 $C^2\\ge-A(X)n$？',
      en: surfaces.en + 'Does one constant $A(X)\\ge0$ give $C^2\\ge-A(X)n$ for every pair?',
    },
    known: {
      zh: '固定一个大且 nef 的 $D$ 后有线性界。若负曲线只有有限条，取这些曲线的 $-C^2$ 与零的最大值就对所有 $D$ 有效，因为 $n$ 是正整数。',
      en: 'There is a linear bound for each fixed big and nef $D$. If there are finitely many negative curves, the maximum of zero and their values of $-C^2$ works for every $D$, since $n$ is a positive integer.',
    },
    gap: {
      zh: '反例需要在同一曲面上让曲线与除子的数值类同时变化。即使负曲线无穷多，若它们的自交数都有下界，线性界仍然成立。',
      en: 'A counterexample requires both numerical classes to vary on one surface. Even infinitely many negative curves still give a linear bound if their squares are bounded below.',
    },
    direction: {
      zh: '给定一条负曲线 $C$，让 $D$ 遍历大且 nef 的 Cartier 除子，求交数 $D\\cdot C$ 的最小正值。沿负曲线序列比较这些最小正值与 $-C^2$ 的增长速度。',
      en: 'For each negative curve minimize its positive intersection with a big and nef integral divisor. Compare these minima with the growth of $-C^2$ along sequences of negative curves.',
    },
    source: linear,
    references: [rational],
    timeline: [rays],
    parent: {
      id: 'weighted-linear',
      kind: 'special',
      explanation: {
        zh: '把线性加权界限制到有理曲面，仍允许除子和曲线同时变化。',
        en: 'Restrict the linear bound to rational surfaces, still varying both the divisor and the curve.',
      },
    },
  },
  {
    id: 'rational-quadratic',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '有理曲面上的二次加权负性', en: 'Quadratic weighted negativity on rational surfaces' },
    statement: {
      zh: surfaces.zh + '能否对每个 $X$ 找到 $B(X)\\ge0$，对所有配对都有 $C^2\\ge-B(X)n^2$？',
      en: surfaces.en + 'Does each $X$ admit a constant $B(X)\\ge0$ with $C^2\\ge-B(X)n^2$ for every pair?',
    },
    known: {
      zh: '若 $X$ 由平面或 Hirzebruch 曲面逐次吹起得到，底曲面上的 nef 除子拉回后已有统一估计。每次吹起还会增加一个例外方向。',
      en: 'On successive blowups of the plane or a Hirzebruch surface a common estimate holds for nef divisors pulled back from the base. Each blowup also introduces an exceptional direction.',
    },
    gap: {
      zh: '拉回类与被收缩曲线交数为零。一般权重可以与这些曲线正相交，因此即使固定吹起映射，也还有新的除子方向要控制。',
      en: 'Pullbacks have zero intersection with contracted curves. Other weights may intersect them positively, leaving additional directions even for a fixed blowup map.',
    },
    direction: {
      zh: '固定丰沛除子 $H$，在 $H\\cdot u=1$ 的截面上记录 $u=D/(H\\cdot D)$。分别研究靠近零自交射线和靠近正自交边界射线的序列，并保留原始的整数交数。',
      en: 'Fix an ample $H$ and track $u=D/(H\\cdot D)$ on the slice $H\\cdot u=1$. Separate approaches to isotropic rays and to boundary rays of positive square, retaining the original integral intersection numbers.',
    },
    source: rational,
    references: [linear],
    timeline: [boundary],
    parent: {
      id: 'weighted-quadratic',
      kind: 'special',
      explanation: {
        zh: '一般二次加权界对每个光滑复射影曲面成立时，自然适用于有理曲面。',
        en: 'The quadratic bound for all smooth complex projective surfaces applies in particular to rational surfaces.',
      },
    },
  },
  {
    id: 'plane-linear',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '固定平面点集吹起上的线性加权界', en: 'Linear weights on blowups of fixed plane configurations' },
    statement: {
      zh: blowups.zh + '是否存在不依赖于 $D,C$ 的 $A(X)\\ge0$，使 $C^2\\ge-A(X)n$？',
      en: blowups.en + 'Is there an $A(X)\\ge0$ independent of $D,C$ such that $C^2\\ge-A(X)n$?',
    },
    known: {
      zh: '直线拉回 $L$ 与非例外曲线的交数是平面次数 $d$。Ciliberto 与 Fontanari 的估计中，有限多个例外可通过增大常数吸收，得到这个固定权重的线性界。',
      en: 'The pullback $L$ of a line meets each nonexceptional curve in its plane degree $d$. Enlarging the constant absorbs the finitely many exceptions in the estimate of Ciliberto and Fontanari, giving a linear bound for this fixed weight.',
    },
    gap: {
      zh: '写 $D=aL-\\sum_i b_i E_i$，其中 $E_i$ 是例外曲线。对重数为 $m_i$ 的严格变换，$n=ad-\\sum_i b_i m_i$。当两项接近时，次数界不能直接给出关于 $n$ 的界。',
      en: 'Write $D=aL-\\sum_i b_i E_i$ with exceptional curves $E_i$. For a strict transform with multiplicities $m_i$, one has $n=ad-\\sum_i b_i m_i$. Near cancellation prevents a direct conversion of a degree bound to a bound in $n$.',
    },
    direction: {
      zh: '先限制到 $n=1$。将整数方程 $ad-\\sum_i b_i m_i=1$ 与 nef 性给出的直线、圆锥曲线交数约束结合，考察 $\\sum_i m_i^2-d^2$ 能否无界增长。',
      en: 'Start with $n=1$. Combine $ad-\\sum_i b_i m_i=1$ with the inequalities imposed by nefness against lines and conics, and test whether $\\sum_i m_i^2-d^2$ can grow without bound.',
    },
    source: plane,
    references: [linear],
    timeline: [line],
    parent: { id: 'rational-linear', kind: 'special', explanation: restrictToPlane },
  },
  {
    id: 'plane-quadratic',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '固定平面点集吹起上的二次加权界', en: 'Quadratic weights on blowups of fixed plane configurations' },
    statement: {
      zh: blowups.zh + '能否找到 $B(X)\\ge0$，使每一对都满足 $C^2\\ge-B(X)n^2$？',
      en: blowups.en + 'Is there a $B(X)\\ge0$ giving $C^2\\ge-B(X)n^2$ for every pair?',
    },
    known: {
      zh: '若 $C$ 是次数 $d$ 的平面曲线的严格变换，则 $C^2\\ge(1-r)d^2$。故在 $n\\ge\\delta d$ 的区域，固定 $\\delta>0$ 后取 $B=\\max(1,(r-1)/\\delta^2)$ 即可，也覆盖例外曲线。',
      en: 'For a strict transform of plane degree $d$, one has $C^2\\ge(1-r)d^2$. On the region $n\\ge\\delta d$ for fixed $\\delta>0$, the choice $B=\\max(1,(r-1)/\\delta^2)$ works and also covers exceptional curves.',
    },
    gap: {
      zh: '若商 $C^2/n^2$ 趋于负无穷，就必须有 $n/d\\to0$。仅靠这个必要条件不能断定这些数值类能由整曲线和大且 nef 的除子实现。',
      en: 'Divergence of $C^2/n^2$ to negative infinity requires $n/d\\to0$. This necessary condition does not guarantee that the numerical classes are realized by integral curves and big nef divisors.',
    },
    direction: {
      zh: '直线拉回的线性估计给出 $C^2\\ge-K(X)d$。若 $n\\ge\\delta\\sqrt d$，则 $C^2/n^2\\ge-K(X)/\\delta^2$。因此只需研究 $n/\\sqrt d\\to0$ 的候选反例序列。',
      en: 'The linear estimate for the pullback of a line gives $C^2\\ge-K(X)d$. If $n\\ge\\delta\\sqrt d$, then $C^2/n^2\\ge-K(X)/\\delta^2$. Thus candidate counterexample sequences must have $n/\\sqrt d\\to0$.',
    },
    source: rational,
    references: [plane],
    parent: { id: 'rational-quadratic', kind: 'special', explanation: restrictToPlane },
  },
];

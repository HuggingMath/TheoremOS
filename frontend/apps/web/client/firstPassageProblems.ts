import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const varianceBound: Milestone = {
  arxiv: '1306.1197',
  posted: '2013-06',
  authors: 'M. Damron, J. Hanson & P. Sosoe',
  status: 'published',
  kind: 'bound',
  summary: {
    zh: 'Damron、Hanson 与 Sosoe 的一般分布方差上界适用于这里的有界连续边权，给出 $\\operatorname{Var}(T_n)=O(n/\\log n)$。分母中的对数无法替代任何固定的正幂。',
    en: 'The general variance bound of Damron, Hanson and Sosoe applies to these bounded continuous edge weights and gives $\\operatorname{Var}(T_n)=O(n/\\log n)$. This logarithmic saving does not imply a fixed power saving.',
  },
};

const exponentRelation: Milestone = {
  arxiv: '1105.4566',
  posted: '2011-05',
  authors: 'S. Chatterjee',
  status: 'published',
  kind: 'conditional',
  summary: {
    zh: 'Chatterjee 在论文规定的指数存在性等条件下证明 $\\chi=2\\xi-1$，其中 $\\chi$ 是时间波动指数，$\\xi$ 是横向偏移指数。仅有一个固定方向上的依概率收敛，不足以验证该定理的假设。',
    en: 'Chatterjee proves $\\chi=2\\xi-1$ under hypotheses including existence of the fluctuation and wandering exponents in the sense specified in the paper. Convergence in probability in one fixed direction alone does not establish these hypotheses.',
  },
};

const survey = {
  title: 'Auffinger, Damron & Hanson · 50 Years of First-Passage Percolation',
  url: 'https://arxiv.org/abs/1511.03262',
};
const varianceSource = {
  title: 'Damron, Hanson & Sosoe · Sublinear variance in first-passage percolation for general distributions',
  url: paperLink(varianceBound),
};
const scalingSource = {
  title: 'S. Chatterjee · The universal relation between scaling exponents in first-passage percolation',
  url: paperLink(exponentRelation),
};

const model = {
  zh: '在 $\\mathbb Z^2$ 的无向最近邻边上独立取 $[1,2]$ 上的均匀权重。',
  en: 'Assign independent uniform weights on $[1,2]$ to the undirected nearest-neighbor edges of $\\mathbb Z^2$. ',
};
const time = {
  zh: `${model.zh}令 $T_n$ 为从原点到 $(n,0)$ 的路径中最小的边权和。`,
  en: `${model.en}Let $T_n$ be the minimum total edge weight of a path from the origin to $(n,0)$. `,
};
const wandering = {
  zh: `${model.zh}在原点到 $(n,0)$ 的最小权重路径上，记所有顶点纵坐标绝对值的最大值为 $D_n$。`,
  en: `${model.en}On the minimum-weight path from the origin to $(n,0)$, let $D_n$ be the largest absolute vertical coordinate of its vertices. `,
};

export const firstPassageProblems: OpenProblem[] = [
  {
    id: 'fpp-variance',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '二维首次通过时间的方差指数 2/3', en: 'The 2/3 variance exponent for planar passage times' },
    statement: {
      zh: `${time.zh}是否有\n$$\\lim_{n\\to\\infty}\\frac{\\log\\operatorname{Var}(T_n)}{\\log n}=\\frac23\\,?$$\n这里的方差对随机边权取，不对端点取平均。`,
      en: `${time.en}Is\n$$\\lim_{n\\to\\infty}\\frac{\\log\\operatorname{Var}(T_n)}{\\log n}=\\frac23\\,?$$\nVariance is over the edge weights, without averaging over endpoints.`,
    },
    known: {
      zh: '轴上的直线路径给出 $n\\le T_n\\le 2n$。次可加遍历定理给出确定的时间常数，但一阶极限并不决定方差。KPZ 预测标准差指数为 $1/3$，对应方差指数 $2/3$。',
      en: 'The straight route and the edge bounds give $n\\le T_n\\le 2n$. The subadditive ergodic theorem gives a deterministic time constant, not a variance exponent. The KPZ prediction of $1/3$ for the standard deviation corresponds to $2/3$ for the variance.',
    },
    gap: {
      zh: '如何在相同的固定端点模型中，让方差上下界的幂次同时逼近 $2/3$？',
      en: 'Can the upper and lower variance powers both be brought to $2/3$ in the same fixed-endpoint model?',
    },
    direction: {
      zh: '沿纵向划分若干条带，比较重采样单条带前后的最短路。分别估计原路径的权重变化与改走其他路径所抵消的部分。',
      en: 'Resample one vertical strip at a time. Separate the change in cost along the old minimizing path from the part offset by rerouting.',
    },
    source: survey,
    references: [varianceSource, scalingSource],
  },
  {
    id: 'fpp-variance-upper',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '通行时间方差的次线性幂次上界', en: 'A power saving over linear passage-time variance' },
    parent: {
      id: 'fpp-variance',
      kind: 'weaker',
      explanation: {
        zh: '若方差为 $n^{2/3+o(1)}$，则任取 $0<\\delta<1/3$，充分大时方差都不超过 $n^{1-\\delta}$。',
        en: 'Variance of order $n^{2/3+o(1)}$ is eventually at most $n^{1-\\delta}$ for every fixed $0<\\delta<1/3$.',
      },
    },
    statement: {
      zh: `${time.zh}是否存在固定的 $\\delta>0$ 和有限常数 $C$，使所有 $n\\ge 2$ 满足\n$$\\operatorname{Var}(T_n)\\le Cn^{1-\\delta}\\,?$$`,
      en: `${time.en}Do fixed constants $\\delta>0$ and $C<\\infty$ exist such that for all $n\\ge 2$,\n$$\\operatorname{Var}(T_n)\\le Cn^{1-\\delta}\\,?$$`,
    },
    known: {
      zh: '已知的 $O(n/\\log n)$ 上界保证方差与距离之比趋于零。正方格只有离散旋转对称性，不能直接应用要求任意旋转不变的连续模型定理。',
      en: 'The $O(n/\\log n)$ bound makes the ratio of variance to distance vanish. The square lattice has only discrete rotational symmetry, so continuum results requiring invariance under arbitrary rotations do not apply directly.',
    },
    gap: {
      zh: '如何在缺少连续旋转对称性的格点模型上，把对数改进提升为固定正幂的改进？',
      en: 'Can the logarithmic saving be upgraded to a fixed power without continuous rotational symmetry?',
    },
    direction: {
      zh: '比较平移端点后各条边对通行时间的影响。需要同时控制平移平均中的方差收益和恢复原端点时的误差。',
      en: 'Compare edge influences after translating the endpoints. Control both the variance gain from averaging and the cost of returning to the original endpoints.',
    },
    source: varianceSource,
    references: [survey],
    timeline: [varianceBound],
  },
  {
    id: 'fpp-variance-lower',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '通行时间方差的正幂下界', en: 'A positive-power lower bound for passage-time variance' },
    parent: {
      id: 'fpp-variance',
      kind: 'weaker',
      explanation: {
        zh: '若方差的对数指数为 $2/3$，则对每个 $0<\\alpha<2/3$，方差最终至少为 $n^\\alpha$。',
        en: 'A logarithmic variance exponent of $2/3$ gives an eventual lower bound of $n^\\alpha$ for every $0<\\alpha<2/3$.',
      },
    },
    statement: {
      zh: `${time.zh}是否存在固定的 $c,\\alpha>0$，使充分大时\n$$\\operatorname{Var}(T_n)\\ge c n^\\alpha\\,?$$`,
      en: `${time.en}Are there constants $c,\\alpha>0$ such that for all sufficiently large $n$,\n$$\\operatorname{Var}(T_n)\\ge c n^\\alpha\\,?$$`,
    },
    known: {
      zh: 'Newman 与 Piza 在二维的对数方差下界适用于这里的分布。若将两个端点改成正方形左右边界上的自由点，最小化的随机变量就变了。',
      en: 'The planar logarithmic variance lower bound of Newman and Piza applies to this law. Allowing the endpoints to vary along opposite sides of a square changes the random variable being minimized.',
    },
    gap: {
      zh: '能否找到多项式数量的局部扰动，使最优路径即使绕行也无法消去它们对通行时间的全部影响？',
      en: 'Can polynomially many local perturbations have a cumulative effect on passage time that rerouting cannot erase?',
    },
    direction: {
      zh: '比较不同尺度环带中的必经代价。对每个环带保留入口和出口的依赖，避免把随机选出的穿越代价误当成独立增量。',
      en: 'Compare unavoidable costs across annuli at several scales. Retain entrance and exit dependence rather than treating adaptively selected crossings as independent increments.',
    },
    source: survey,
    references: [
      {
        title:
          'Dembin & Elboim · Noise sensitivity and variance lower bound for minimal left-right crossing of a square in first-passage percolation',
        url: 'https://arxiv.org/abs/2505.03211',
      },
    ],
  },
  {
    id: 'fpp-wandering',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '最短路最大横向偏移的概率指数 2/3', en: 'The 2/3 wandering exponent in probability' },
    statement: {
      zh: `${wandering.zh}以下依概率收敛是否成立？\n$$\\frac{\\log(1+D_n)}{\\log n}\\xrightarrow{\\mathbb P}\\frac23\\,.$$\n加一使路径完全沿横轴时对数仍有定义。`,
      en: `${wandering.en}Does the following convergence in probability hold?\n$$\\frac{\\log(1+D_n)}{\\log n}\\xrightarrow{\\mathbb P}\\frac23\\,.$$\nThe added one handles paths lying entirely on the axis.`,
    },
    known: {
      zh: '边权至少为一，轴上直线路径的权重至多为 $2n$，所以只需考虑至多 $2n$ 步的简单路径。独立连续边权保证最短路几乎处处唯一。',
      en: 'Each edge costs at least one and the straight route costs at most $2n$, so only simple paths with at most $2n$ edges need be considered. Independent continuous weights give almost sure uniqueness.',
    },
    gap: {
      zh: '对每个固定的 $\\varepsilon>0$，如何证明最大偏移以趋于一的概率落在 $n^{2/3-\\varepsilon}$ 与 $n^{2/3+\\varepsilon}$ 之间？',
      en: 'For every fixed $\\varepsilon>0$, can the maximum deviation be confined between $n^{2/3-\\varepsilon}$ and $n^{2/3+\\varepsilon}$ with probability tending to one?',
    },
    direction: {
      zh: '比较强制经过偏离横轴的顶点与不加限制时的最小代价。分开估计确定性的绕行代价和随机波动，不预设极限形状在轴向有严格正曲率。',
      en: 'Compare the optimum through a prescribed off-axis vertex with the unrestricted optimum. Separate deterministic detour cost from random fluctuations without assuming positive axial curvature of the limit shape.',
    },
    source: scalingSource,
    references: [survey],
    timeline: [exponentRelation],
  },
  {
    id: 'fpp-strip',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '最短路的次线性幂次带宽', en: 'Confinement to a strip of sublinear power width' },
    parent: {
      id: 'fpp-wandering',
      kind: 'weaker',
      explanation: {
        zh: '取 $0<\\delta<1/3$，则 $1-\\delta>2/3$。偏移指数依概率收敛到 $2/3$，就使超过这个较大阈值的概率趋于零。',
        en: 'Fix $0<\\delta<1/3$. Since $1-\\delta>2/3$, convergence in probability to $2/3$ forces the probability of exceeding this larger exponent to vanish.',
      },
    },
    statement: {
      zh: `${wandering.zh}是否存在固定的 $0<\\delta<1$，使\n$$\\mathbb P(D_n>n^{1-\\delta})\\to 0\\,?$$`,
      en: `${wandering.en}Does there exist a fixed $0<\\delta<1$ such that\n$$\\mathbb P(D_n>n^{1-\\delta})\\to 0\\,?$$`,
    },
    known: {
      zh: '横向绕行后还需返回横轴，故路径至少走 $n+2D_n$ 步。与 $2n$ 的代价上界比较得到 $D_n\\le n/2$，这仍是线性尺度。',
      en: 'A vertical detour must also return to the axis, requiring at least $n+2D_n$ steps. Comparing with the cost bound $2n$ gives $D_n\\le n/2$, still a linear scale.',
    },
    gap: {
      zh: '能否用固定小于一的幂次约束整条最短路，而不只是控制其在中线附近的一次穿越？',
      en: 'Can a fixed sublinear power control the entire geodesic, not just one crossing near the midpoint?',
    },
    direction: {
      zh: '按首次离开水平带的位置分组，估计各组存在低代价绕行路径的概率。求和时要计入靠近两个端点的离带事件。',
      en: 'Group paths by their first exit from a horizontal strip and estimate the probability of a cheap detour in each group. Include exits close to either endpoint when summing.',
    },
    source: survey,
    references: [scalingSource],
  },
];

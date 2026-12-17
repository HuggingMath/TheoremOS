export const resultKinds = {
  verification: { zh: '有限范围验证', en: 'Finite verification' },
  prediction: { zh: '启发式预测', en: 'Heuristic prediction' },
  formulation: { zh: '猜想陈述', en: 'Formulation' },
  bound: { zh: '无条件界', en: 'Unconditional bound' },
  special: { zh: '特例', en: 'Special case' },
  conditional: { zh: '条件性结果', en: 'Conditional result' },
  weaker: { zh: '较弱结论', en: 'Weaker conclusion' },
  relatedCounterexample: { zh: '相关命题的反例', en: 'Counterexample to a related claim' },
};

export const paperStatus = {
  published: { zh: '已发表', en: 'Published' },
  preprint: { zh: '预印本', en: 'Preprint' },
  archive: { zh: 'arXiv 版本', en: 'arXiv version' },
};

export type Milestone = {
  arxiv: string;
  posted: string;
  authors: string;
  status: keyof typeof paperStatus;
  kind: keyof typeof resultKinds;
  summary: { zh: string; en: string };
};

export const paperLink = (item: Pick<Milestone, 'arxiv'>) => `https://arxiv.org/abs/${item.arxiv}`;

const maynard = { arxiv: '1311.4600', posted: '2013-11', authors: 'J. Maynard', status: 'published' } as const;
const polymath = { arxiv: '1407.4897', posted: '2014-07', authors: 'D. H. J. Polymath', status: 'published' } as const;

export const twinPrimeTimeline: Milestone[] = [
  {
    ...maynard,
    kind: 'bound',
    summary: {
      zh: '多维筛权给出 $\\liminf_n(p_{n+1}-p_n)\\le 600$。这保证无穷多对相邻素数落在长度为 $600$ 的区间内，不指定间距。',
      en: 'Multidimensional sieve weights give $\\liminf_n(p_{n+1}-p_n)\\le 600$. Infinitely many consecutive prime pairs fit in intervals of length $600$, without prescribing their gap.',
    },
  },
  {
    ...polymath,
    kind: 'bound',
    summary: {
      zh: '定理 1.4 把无条件上界降到 $246$。即使假设广义 Elliott–Halberstam 猜想，文中的上界 $6$ 仍允许反复出现的最小间距是 $4$ 或 $6$。',
      en: 'Theorem 1.4 lowers the unconditional upper bound to $246$. Even the bound $6$ under the generalized Elliott–Halberstam conjecture allows the smallest recurring gap to be $4$ or $6$.',
    },
  },
];

export const primeTupleTimeline: Milestone[] = [
  {
    ...maynard,
    kind: 'weaker',
    summary: {
      zh: '对每个固定的 $k$，正比例的可容许 $k$ 元组有无穷多个全素数平移。这个比例结论无法判定预先给定的元组。',
      en: 'For each fixed $k$, a positive proportion of admissible $k$-tuples have infinitely many all-prime translates. A density statement cannot decide a specified tuple.',
    },
  },
  {
    ...polymath,
    kind: 'weaker',
    summary: {
      zh: '每个可容许的 $50$ 元组都有无穷多个平移，其中至少两项是素数。这里量词覆盖所有这样的元组，但结论不要求全部 $50$ 项同时为素数。',
      en: 'Every admissible $50$-tuple has infinitely many translates with at least two prime entries. The quantifier covers every such tuple, but primality is not required at all $50$ positions.',
    },
  },
];

export const dkTimeline: Milestone[] = [
  {
    arxiv: '1710.07370',
    posted: '2017-10',
    authors: 'Y. Kawamata',
    status: 'archive',
    kind: 'formulation',
    summary: {
      zh: '猜想 1.2 区分两种预期：K 等价对应导出等价；严格 K 不等式对应单向的全忠实嵌入。此处只问第一种。',
      en: 'Conjecture 1.2 distinguishes derived equivalence under K-equivalence from a fully faithful embedding under strict K-inequality. Only the first assertion is at issue here.',
    },
  },
  {
    arxiv: '2410.20446',
    posted: '2024-10',
    authors: 'M. Rampazzo & Y. Xie',
    status: 'archive',
    kind: 'special',
    summary: {
      zh: '对 $D_5$ 型简单 flop，作者用例外对象的突变构造导出等价。这里共同解消的例外除子是纤维为 $\\mathrm{OG}(4,10)$ 的丛。',
      en: 'Mutations of exceptional objects give derived equivalence for simple flops of type $D_5$. The exceptional divisor on the common resolution is a bundle with fiber $\\mathrm{OG}(4,10)$.',
    },
  },
  {
    arxiv: '2612.01502',
    posted: '2026-12',
    authors: 'N. Zhang & S. Zhang',
    status: 'preprint',
    kind: 'relatedCounterexample',
    summary: {
      zh: '对每个 $n\\ge3$，作者构造满足严格 K 不等式、却不存在预期全忠实函子的光滑复射影 $n$ 维簇对。它们不是 K 等价方向的反例。',
      en: 'For each $n\\ge3$ the authors exhibit smooth complex projective $n$-folds satisfying strict K-inequality without the predicted fully faithful functor. These are not counterexamples to the K-equivalence assertion.',
    },
  },
];

export const orlovTimeline: Milestone[] = [
  {
    arxiv: 'math/0512620',
    posted: '2005-12',
    authors: 'D. Orlov',
    status: 'published',
    kind: 'special',
    summary: {
      zh: '定理 1 在 Fourier–Mukai 核的支撑维数等于簇维数时给出动机同构。若支撑维数更高，不能直接沿用这一余维论证。',
      en: 'Theorem 1 gives an isomorphism of motives when the support of the Fourier–Mukai kernel has the dimension of the varieties. Larger supports lie outside this codimension argument.',
    },
  },
  {
    arxiv: '2601.20289',
    posted: '2026-01',
    authors: 'D. Maulik, J. Shen & Q. Yin',
    status: 'preprint',
    kind: 'weaker',
    summary: {
      zh: '对 $K3^{[n]}$ 型超 Kähler 簇，预印本得到同调动机的同构。要得到 Chow 动机的同构，还须把对应的互逆关系提升到有理等价。',
      en: 'For hyper-Kähler varieties of $K3^{[n]}$ type the preprint gives isomorphic homological motives. For Chow motives the inverse identities for correspondences must hold modulo rational equivalence.',
    },
  },
];

export const quadraticTimeline: Milestone[] = [
  {
    arxiv: 'math/9512217',
    posted: '1995-12',
    authors: 'B. Poonen',
    status: 'published',
    kind: 'conditional',
    summary: {
      zh: '若所有有理二次多项式均无精确周期 $N\\ge4$ 的有理点，则预周期图的分类给出有理仿射预周期点数至多为 $9$。排除长周期本身仍是猜想。',
      en: 'Assuming no rational quadratic polynomial has a rational point of exact period $N\\ge4$, the graph classification bounds the number of rational affine preperiodic points by $9$. Excluding long cycles is itself conjectural.',
    },
  },
  {
    arxiv: '2609.13431',
    posted: '2026-09',
    authors: 'R. Zhang',
    status: 'preprint',
    kind: 'conditional',
    summary: {
      zh: '对 $z^2+c$，作者把一致有界性归结到一族动力分圆曲线的 Jacobian 的 Mordell–Weil 秩界。论文对次数至少为 $4$ 的无条件结果不覆盖二次情形。',
      en: 'For $z^2+c$ the argument requires Mordell–Weil rank bounds for Jacobians of a family of dynatomic curves. The unconditional result for degrees at least $4$ does not cover quadratics.',
    },
  },
];

export const foulkesIdealTimeline: Milestone[] = [
  {
    arxiv: '2602.12623',
    posted: '2026-02',
    authors: 'H. Zhu',
    status: 'preprint',
    kind: 'special',
    summary: {
      zh: '定理 3.4 证明了猜想 3.2 在 $b=2$ 时的理想包含，从而给出相应的分次模满射。仅比较未分次表示的重数，无法反推一般的理想包含。',
      en: 'Theorem 3.4 proves the ideal inclusion of Conjecture 3.2 for $b=2$, giving a graded surjection. Comparing ungraded multiplicities alone would not imply the general ideal inclusion.',
    },
  },
];

export const chernGapTimeline: Milestone[] = [
  {
    arxiv: '2609.27661',
    posted: '2026-09',
    authors: 'Ge, Tan, Yan & Zhang',
    status: 'preprint',
    kind: 'special',
    summary: {
      zh: '若另假设 $\\operatorname{tr}(A^3)$ 恒定，则 $S>n$ 蕴含 $S\\ge2n$，等号对应有三个主曲率的极小 Cartan 等参超曲面。',
      en: 'With the extra hypothesis that $\\operatorname{tr}(A^3)$ is constant, $S>n$ forces $S\\ge2n$. Equality corresponds to minimal Cartan isoparametric hypersurfaces with three principal curvatures.',
    },
  },
  {
    arxiv: '2611.40480',
    posted: '2026-11',
    authors: 'Li, Xu, Xu & Zhao',
    status: 'preprint',
    kind: 'bound',
    summary: {
      zh: '定理 1.1 不要求三次迹恒定。在本问题的假设下得到 $S>8n/5$，仍须排除 $8n/5<S<2n$。',
      en: 'Theorem 1.1 does not require constant cubic trace. Under the hypotheses here it yields $S>8n/5$, leaving $8n/5<S<2n$ to exclude.',
    },
  },
];

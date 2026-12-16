import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const scaling = {
  arxiv: 'math/0204277',
  posted: '2002-04',
  authors: 'G. F. Lawler, O. Schramm & W. Werner',
  status: 'archive',
  kind: 'prediction',
} as const;

const polygonInsertion: Milestone = {
  arxiv: '1809.00760',
  posted: '2018-09',
  authors: 'Duminil-Copin, Ganguly, Hammond & Manolescu',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: '作者用多边形插入法得到 $c_n/\\mu^n\\le\\exp(Cn^{1/2-\\varepsilon})$，其中 $\\varepsilon>0$。在正方格上，论文给出的是上自然密度为一的步数集合；六角格上的全步数结论不能直接移到正方格。',
    en: 'Polygon insertion yields $c_n/\\mu^n\\le\\exp(Cn^{1/2-\\varepsilon})$ for some $\\varepsilon>0$. On the square lattice the paper obtains this for a set of lengths of upper natural density one. Its all-length result for the hexagonal lattice does not transfer directly.',
  },
};

const bridgeCount: Milestone = {
  arxiv: '2612.12470',
  posted: '2026-12',
  authors: 'Z. Lu',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: 'Lu 的预印本报告，正方格上沿全部正整数有 $\\log(c_n/\\mu^n)=o(n^{1/3})$。多项式上界需要把同一个对数控制在 $O(\\log n)$，后者不能由前者推出。',
    en: 'Lu’s preprint reports $\\log(c_n/\\mu^n)=o(n^{1/3})$ along all positive integers on the square lattice. A polynomial bound would require $O(\\log n)$ for the same logarithm, which does not follow from this estimate.',
  },
};

const subBallistic: Milestone = {
  arxiv: '1205.0401',
  posted: '2012-05',
  authors: 'H. Duminil-Copin & A. Hammond',
  status: 'published',
  kind: 'weaker',
  summary: {
    zh: '对每个固定的 $v>0$，走到距原点至少 $vn$ 的概率随 $n$ 指数衰减。结合确定性上界 $|\\omega_n|\\le n$ 可得均方位移为 $o(n^2)$，但固定速度的估计没有给出固定的幂次改进。',
    en: 'For each fixed $v>0$ the probability of reaching distance at least $vn$ decays exponentially in $n$. Together with $|\\omega_n|\\le n$ this gives a mean square of $o(n^2)$, without a fixed power saving.',
  },
};

const quantitative: Milestone = {
  arxiv: '2610.40520',
  posted: '2026-10',
  authors: 'Arikök, Panagiotis, Pischke & Powell',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: '预印本给出显式依赖速度的衰减率，并报告位移以很高概率不超过 $n/\\exp(c\\log^* n)$，其中 $\\log^*$ 是迭代对数次数。这个尺度仍大于任意固定的 $n^{1-\\eta}$（$\\eta>0$），且估计二阶矩时还须控制尾部贡献。',
    en: 'The preprint gives a velocity-dependent decay rate and reports displacement at most $n/\\exp(c\\log^* n)$ with very high probability, where $\\log^*$ counts logarithm iterations. This scale still exceeds every fixed $n^{1-\\eta}$ for $\\eta>0$, and a second moment also requires tail control.',
  },
};

const scalingSource = {
  title: 'Lawler, Schramm & Werner · On the scaling limit of planar self-avoiding walk',
  url: paperLink(scaling),
};
const lectures = {
  title: 'Bauerschmidt, Duminil-Copin, Goodman & Slade · Lectures on Self-Avoiding Walks',
  url: 'https://arxiv.org/abs/1206.2092',
};
const displacementSource = {
  title: 'Duminil-Copin & Hammond · Self-Avoiding Walk is Sub-Ballistic',
  url: paperLink(subBallistic),
};

export const selfAvoidingProblems: OpenProblem[] = [
  {
    id: 'saw-count-exponent',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '正方格自避游走的计数指数 11/32', en: 'The 11/32 counting exponent for square-lattice walks' },
    statement: {
      zh: '记 $c_n$ 为从 $\\mathbb Z^2$ 原点出发、每步走到最近邻且不重复顶点的 $n$ 步路径数，令 $\\mu=\\lim c_n^{1/n}$。是否有\n$$\\lim_{n\\to\\infty}\\frac{\\log(c_n/\\mu^n)}{\\log n}=\\frac{11}{32}\\,?$$\n这里只问指数，不要求归一化后的振幅收敛。',
      en: 'Let $c_n$ count nearest-neighbor walks of $n$ steps from the origin in $\\mathbb Z^2$ with no repeated vertex, and let $\\mu=\\lim c_n^{1/n}$. Is\n$$\\lim_{n\\to\\infty}\\frac{\\log(c_n/\\mu^n)}{\\log n}=\\frac{11}{32}\\,?$$\nOnly the exponent is requested, not convergence of a normalized amplitude.',
    },
    known: {
      zh: '在第 $m$ 步切开路径并平移后段，得到 $c_{m+n}\\le c_m c_n$。次可加性给出 $\\mu=\\inf_{n\\ge1} c_n^{1/n}$，从而 $c_n\\ge\\mu^n$。',
      en: 'Cut at step $m$ and translate the suffix to obtain $c_{m+n}\\le c_m c_n$. Subadditivity of the logarithm gives $\\mu=\\inf_{n\\ge1} c_n^{1/n}$ and hence $c_n\\ge\\mu^n$.',
    },
    gap: {
      zh: '去掉指数增长率后，如何同时得到幂次相符的上、下界？',
      en: 'After removing exponential growth, how can one obtain matching upper and lower powers?',
    },
    direction: {
      zh: '独立均匀抽取两条从原点出发的 $n$ 步路径。它们仅在原点相交的概率恰为 $c_{2n}/c_n^2$：反转第一条、拼接并平移起点即可。研究这个概率的对数指数如何沿倍增尺度累积。',
      en: 'Two independent uniform $n$-step walks from the origin intersect only there with probability $c_{2n}/c_n^2$: reverse the first, concatenate and translate the start. Study how the logarithmic exponent of this probability accumulates over dyadic scales.',
    },
    source: scalingSource,
    references: [lectures],
    timeline: [
      {
        ...scaling,
        summary: {
          zh: '平面标度极限的启发式推导预测临界指数 $\\gamma=43/32$。路径数中乘在 $\\mu^n$ 上的幂次是 $\\gamma-1=11/32$，不是 $\\gamma$ 本身。',
          en: 'Scaling-limit heuristics predict the critical exponent $\\gamma=43/32$. The power multiplying $\\mu^n$ in the count is $\\gamma-1=11/32$, not $\\gamma$ itself.',
        },
      },
    ],
  },
  {
    id: 'saw-polynomial',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '正方格路径数的多项式修正上界', en: 'A polynomial upper correction to the square-lattice count' },
    parent: {
      id: 'saw-count-exponent',
      kind: 'weaker',
      explanation: {
        zh: '若对数比值趋于 $11/32$，任取 $K>11/32$，充分大时即有 $c_n/\\mu^n\\le n^K$。增大常数即可覆盖余下有限多个步数。',
        en: 'If the log ratio tends to $11/32$, every $K>11/32$ gives $c_n/\\mu^n\\le n^K$ eventually. A constant absorbs the finitely many remaining lengths.',
      },
    },
    statement: {
      zh: '对从 $\\mathbb Z^2$ 原点出发的最近邻自避游走，记 $c_n$ 为 $n$ 步路径数，$\\mu=\\lim c_n^{1/n}$。是否存在与步数无关的有限正数 $C,K$，使所有 $n\\ge1$ 都满足\n$$c_n\\le C n^K\\mu^n\\,?$$',
      en: 'Let $c_n$ count nearest-neighbor self-avoiding walks of length $n$ from the origin in $\\mathbb Z^2$, with $\\mu=\\lim c_n^{1/n}$. Are there fixed finite positive $C,K$ such that for every $n\\ge1$,\n$$c_n\\le C n^K\\mu^n\\,?$$',
    },
    known: {
      zh: '经典 Hammersley–Welsh 界给出 $\\log(c_n/\\mu^n)=O(\\sqrt n)$。改进指数内部的幂次与把整个修正因子降至多项式是不同的目标。',
      en: 'The classical Hammersley–Welsh bound gives $\\log(c_n/\\mu^n)=O(\\sqrt n)$. Reducing the power inside the exponential is distinct from obtaining a polynomial correction.',
    },
    gap: {
      zh: '能否将桥分解中展开路径造成的计数损失压缩到对数尺度，并控制所有步数？',
      en: 'Can the logarithmic cost of unfolding walks into bridges be kept to order $\\log n$ at every length?',
    },
    direction: {
      zh: '固定相邻两座桥的高度，估计展开后仍可无自交拼回的比例。比较保留平面次序约束与把桥独立计数的差额。',
      en: 'Fix the heights of adjacent bridges and estimate the fraction that can be folded back without intersections. Compare counting with planar ordering constraints against counting independent bridges.',
    },
    source: {
      title:
        'Duminil-Copin et al. · Bounding the number of self-avoiding walks: Hammersley–Welsh with polygon insertion',
      url: paperLink(polygonInsertion),
    },
    references: [
      {
        title: 'Z. Lu · A power improvement of the Hammersley–Welsh bound for square-lattice self-avoiding walks',
        url: paperLink(bridgeCount),
      },
      scalingSource,
    ],
    timeline: [polygonInsertion, bridgeCount],
  },
  {
    id: 'saw-displacement',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '正方格自避游走的均方位移指数 3/2', en: 'The 3/2 mean-square displacement exponent' },
    statement: {
      zh: '从 $\\mathbb Z^2$ 原点出发的所有 $n$ 步最近邻自避路径中均匀选一条。令 $M_n=\\mathbb E|\\omega_n|^2$，其中 $\\omega_n$ 为终点，取欧氏范数。是否有\n$$\\lim_{n\\to\\infty}\\frac{\\log M_n}{\\log n}=\\frac32\\,?$$',
      en: 'Choose uniformly among all $n$-step nearest-neighbor self-avoiding walks from the origin in $\\mathbb Z^2$. Write $M_n=\\mathbb E|\\omega_n|^2$ for the mean squared Euclidean norm of the endpoint. Is\n$$\\lim_{n\\to\\infty}\\frac{\\log M_n}{\\log n}=\\frac32\\,?$$',
    },
    known: {
      zh: '次弹道性给出 $M_n=o(n^2)$。固定步数下的均匀分布对整条路径等权，不是在每一步对尚未访问的邻点等概率选择。',
      en: 'Sub-ballisticity gives $M_n=o(n^2)$. The uniform measure weights entire paths equally, not the available unvisited neighbors at each step.',
    },
    gap: {
      zh: '如何同时控制典型终点距离和少量远距离路径对二阶矩的贡献？',
      en: 'How can one control both typical endpoint distances and the second-moment contribution of rare distant endpoints?',
    },
    direction: {
      zh: '按二进尺度分解终点距离，分别估计每个环带的概率与半径平方的乘积。对下界只需要部分环带有足够质量；上界要对全部环带求和。',
      en: 'Split endpoint distances into dyadic annuli and weight their probabilities by squared radius. A lower bound can use selected annuli; an upper bound must sum over all of them.',
    },
    source: scalingSource,
    references: [displacementSource, lectures],
    timeline: [
      {
        ...scaling,
        summary: {
          zh: '标度理论预测距离指数 $\\nu=3/4$，对应的均方位移指数是 $2\\nu=3/2$。仅有重标度终点的弱收敛并不保证二阶矩收敛。',
          en: 'Scaling theory predicts the distance exponent $\\nu=3/4$ and the mean-square exponent $2\\nu=3/2$. Weak convergence of rescaled endpoints alone would not imply convergence of second moments.',
        },
      },
    ],
  },
  {
    id: 'saw-superdiffusion',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '均方位移的超扩散下界', en: 'Superdiffusive growth of mean-square displacement' },
    parent: {
      id: 'saw-displacement',
      kind: 'weaker',
      explanation: {
        zh: '若 $M_n=n^{3/2+o(1)}$，则 $M_n/n=n^{1/2+o(1)}$ 趋于无穷，无需知道前导常数。',
        en: 'If $M_n=n^{3/2+o(1)}$, then $M_n/n=n^{1/2+o(1)}$ diverges without needing a leading constant.',
      },
    },
    statement: {
      zh: '在从 $\\mathbb Z^2$ 原点出发的均匀 $n$ 步最近邻自避游走下，终点 $\\omega_n$ 是否满足\n$$\\frac{\\mathbb E|\\omega_n|^2}{n}\\longrightarrow\\infty\\,?$$\n要求沿所有步数发散，不只是上极限无穷。',
      en: 'For the endpoint $\\omega_n$ of a uniform $n$-step nearest-neighbor self-avoiding walk from the origin in $\\mathbb Z^2$, is\n$$\\frac{\\mathbb E|\\omega_n|^2}{n}\\longrightarrow\\infty\\,?$$\nDivergence is required along all lengths, not just an infinite limsup.',
    },
    known: {
      zh: '简单对称随机游走的均方位移恰为 $n$。自避路径访问 $n+1$ 个不同格点，故最大半径至少为常数倍的 $\\sqrt n$，但终点可能返回原点附近。',
      en: 'Simple symmetric random walk has mean-square displacement exactly $n$. Visiting $n+1$ distinct lattice sites forces a maximum radius of order at least $\\sqrt n$, but the endpoint may return close to the origin.',
    },
    gap: {
      zh: '如何把路径占据空间的限制转化为终点的下界，并超出扩散尺度？',
      en: 'How can packing constraints on the whole path force the endpoint beyond the diffusive scale in mean square?',
    },
    direction: {
      zh: '寻找趋于无穷的 $a_n$，使终点距离至少为 $a_n\\sqrt n$ 的概率有一致正下界。这是充分条件，不要求先确定 $a_n$ 的幂次。',
      en: 'Seek $a_n$ tending to infinity with a uniform positive probability of ending at distance at least $a_n\\sqrt n$. This sufficient condition requires no prescribed power for $a_n$.',
    },
    source: lectures,
    references: [scalingSource],
  },
  {
    id: 'saw-power-saving',
    field: 'probability',
    checked: '2026-12-15',
    title: { zh: '均方位移的次弹道幂次上界', en: 'A power saving below ballistic mean-square growth' },
    parent: {
      id: 'saw-displacement',
      kind: 'weaker',
      explanation: {
        zh: '若均方位移指数为 $3/2$，则对任意固定的 $0<\\delta<1/2$，充分大时均方位移至多为 $n^{2-\\delta}$。',
        en: 'A mean-square exponent of $3/2$ yields an eventual upper bound of $n^{2-\\delta}$ for every fixed $0<\\delta<1/2$.',
      },
    },
    statement: {
      zh: '均匀选取从 $\\mathbb Z^2$ 原点出发的 $n$ 步最近邻自避路径，记终点为 $\\omega_n$。是否存在固定的 $\\delta>0$ 和 $C<\\infty$，使所有 $n\\ge1$ 都满足\n$$\\mathbb E|\\omega_n|^2\\le C n^{2-\\delta}\\,?$$',
      en: 'For the endpoint $\\omega_n$ of a uniformly chosen $n$-step nearest-neighbor self-avoiding walk from the origin in $\\mathbb Z^2$, are there fixed $\\delta>0$ and $C<\\infty$ such that for every $n\\ge1$,\n$$\\mathbb E|\\omega_n|^2\\le C n^{2-\\delta}\\,?$$',
    },
    known: {
      zh: '次弹道性说明均方位移与 $n^2$ 的比值趋于零。比值趋零的速度可能慢于任何负幂，故仍需定量控制。',
      en: 'Sub-ballisticity makes the ratio to $n^2$ tend to zero. A vanishing ratio can still decay more slowly than every negative power.',
    },
    gap: {
      zh: '当速度阈值随步数按幂次下降时，如何一致控制远端路径的概率？',
      en: 'Can distant endpoints be controlled uniformly when the speed threshold itself decreases as a power of length?',
    },
    direction: {
      zh: '在 $n^{1-\\eta}$ 处分割期望。若越过该距离的概率为 $O(n^{-b})$，由路径长度可取 $\\delta=\\min(2\\eta,b)$，其中 $0<\\eta<1$ 且 $b>0$。',
      en: 'Split the expectation at distance $n^{1-\\eta}$. If the upper tail is $O(n^{-b})$, the path length bound gives $\\delta=\\min(2\\eta,b)$ for $0<\\eta<1$ and $b>0$.',
    },
    source: displacementSource,
    references: [
      {
        title: 'Arikök et al. · Quantitative sub-ballisticity of self-avoiding walk on ℤᵈ',
        url: paperLink(quantitative),
      },
    ],
    timeline: [subBallistic, quantitative],
  },
];

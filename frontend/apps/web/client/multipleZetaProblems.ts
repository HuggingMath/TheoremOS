import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const dimension: Milestone = {
  arxiv: '1102.1310',
  posted: '2011-02',
  authors: 'F. Brown',
  status: 'archive',
  kind: 'bound',
  summary: {
    zh: 'Brown 在式 (5.11) 附近回顾了 Hoffman 基定理：指标只含 2 和 3 的动机多重 ζ 值构成基。取周期后得到实数空间的生成集，因而得到维数上界。',
    en: 'Around (5.11), Brown recalls the Hoffman basis theorem: motivic multiple zeta values with indices in 2 and 3 form a basis. Taking periods gives a spanning set and hence an upper bound for the numerical dimension.',
  },
};

const grading: Milestone = {
  ...dimension,
  kind: 'formulation',
  summary: {
    zh: '猜想 1 的分次陈述要求实数多重 ζ 值的各权子空间之和为直和。动机代数上的分次不能直接传递到周期映射的像。',
    en: 'The grading assertion in Conjecture 1 asks that the numerical weight spaces form a direct sum. The grading of the motivic algebra does not automatically descend to the image of the period map.',
  },
};

const generators: Milestone = {
  arxiv: '1309.5309',
  posted: '2013-09',
  authors: 'F. Brown',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: '定理 7.2 给出动机多重 ζ 值代数的 Hoffman–Lyndon 生成元。相应的实数周期也生成数值代数，但生成性不排除取周期后出现额外的多项式关系。',
    en: 'Theorem 7.2 gives Hoffman–Lyndon generators for the motivic multiple zeta algebra. Their periods generate the numerical algebra, but generation does not exclude additional polynomial relations after taking periods.',
  },
};

export const decompositionSource = {
  title: 'F. Brown · On the decomposition of motivic multiple zeta values',
  url: paperLink(dimension),
};
const generatorSource = {
  title: 'F. Brown · Single-valued periods and multiple zeta values',
  url: paperLink(generators),
};
const oddSource = {
  title: 'F. Brown · Irrationality proofs for zeta values, moduli spaces and dinner parties',
  url: 'https://arxiv.org/abs/1412.6508',
};

const spaces = {
  zh: '令 $Z_w$ 为权 $w$ 的收敛多重 ζ 值在 $\\mathbb Q$ 上的线性张成，权指各指标之和。取 $Z_0=\\mathbb Q$、$Z_1=0$。',
  en: 'Let $Z_w$ be the rational span of convergent multiple zeta values of weight $w$, the sum of the indices. Set $Z_0=\\mathbb Q$ and $Z_1=0$. ',
};

export const multipleZetaProblems: OpenProblem[] = [
  {
    id: 'mzv-periods',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '多重 ζ 值的周期映射单射性', en: 'Injectivity of the period map for multiple zeta values' },
    statement: {
      zh: '对正整数指标且 $k_r\\ge2$，约定\n$$\\zeta(k_1,\\ldots,k_r)=\\sum_{0<n_1<\\cdots<n_r}\\prod_{j=1}^r n_j^{-k_j}.$$\n令 $\\mathcal H$ 为 Brown 的动机多重 ζ 值代数，保留动机 $\\zeta(2)$。把每个动机值送到相应实数的周期映射 $\\mathrm{per}:\\mathcal H\\to\\mathbb R$ 是否为单射？',
      en: 'For positive indices with $k_r\\ge2$, use\n$$\\zeta(k_1,\\ldots,k_r)=\\sum_{0<n_1<\\cdots<n_r}\\prod_{j=1}^r n_j^{-k_j}.$$\nLet $\\mathcal H$ be Brown’s algebra of motivic multiple zeta values, retaining motivic $\\zeta(2)$. Is the period map $\\mathrm{per}:\\mathcal H\\to\\mathbb R$ sending each motivic value to its numerical counterpart injective?',
    },
    known: {
      zh: '动机代数按权分次，每一权都有已知的有限基。取周期保留加法与乘法，所以动机关系给出实数关系。',
      en: 'The motivic algebra is graded by weight with a known finite basis in each weight. Taking periods preserves addition and multiplication, so motivic relations give numerical ones.',
    },
    gap: {
      zh: '核可能含有单一权的非零元，也可能有不同权的非零分量，其周期之和为零。逐权计算维数只处理第一种可能。',
      en: 'The kernel could contain a nonzero homogeneous element, or periods of components of different weights could cancel. Computing dimensions weight by weight addresses only the first possibility.',
    },
    direction: {
      zh: '把候选核元分解为有限个齐次分量。分别研究每一权 Hoffman 生成集的线性无关性和各权像空间之和的直和性。两者同时成立就足够。',
      en: 'Write a candidate kernel element as a finite sum of homogeneous components. Study independence of the Hoffman spanning set within each weight and directness of the sum of weight images. Together these suffice.',
    },
    source: decompositionSource,
    references: [generatorSource],
    timeline: [generators],
  },
  {
    id: 'mzv-dimension',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'Zagier 多重 ζ 值维数猜想', en: 'Zagier’s dimension conjecture for multiple zeta values' },
    parent: {
      id: 'mzv-periods',
      kind: 'weaker',
      explanation: {
        zh: '周期映射在权 $w$ 上满射到 $Z_w$。若它单射，动机 Hoffman 基的像仍是基。按末位为 2 或 3 分类计数，就得到递推式。',
        en: 'Periods in weight $w$ surject onto $Z_w$. Injectivity would preserve the motivic Hoffman basis. Counting its words by whether the last entry is 2 or 3 gives the recurrence.',
      },
    },
    statement: {
      zh: `${spaces.zh}令 $d_0=1,d_1=0,d_2=1$，对 $w\\ge3$ 递推 $d_w=d_{w-2}+d_{w-3}$。是否每个权都满足 $\\dim_{\\mathbb Q}Z_w=d_w$？`,
      en: `${spaces.en}Define $d_0=1,d_1=0,d_2=1$ and $d_w=d_{w-2}+d_{w-3}$ for $w\\ge3$. Is $\\dim_{\\mathbb Q}Z_w=d_w$ in every weight?`,
    },
    known: {
      zh: 'Hoffman 生成集给出 $\\dim_{\\mathbb Q}Z_w\\le d_w$。权 2、3、4 的预测维数都是 1，由 $\\zeta(w)>0$ 即得等号。权 5 和 6 的预测维数都是 2。',
      en: 'The Hoffman spanning set gives $\\dim_{\\mathbb Q}Z_w\\le d_w$. For weights 2, 3 and 4 the prediction is 1 and positivity of $\\zeta(w)$ yields equality. Weights 5 and 6 both have predicted dimension 2.',
    },
    gap: {
      zh: '下界要求排除生成元之间全部非平凡有理线性关系。有限精度的整数关系搜索只能检验有限范围的系数。',
      en: 'The lower bound requires excluding all nontrivial rational linear relations among the generators. Finite-precision integer-relation searches test only bounded coefficient ranges.',
    },
    direction: {
      zh: '在权 5 与 6 分别选取由单重 ζ 值及其乘积构成的动机基。此时证明数值维数为二就化为证明一个具体比值无理。',
      en: 'In weights 5 and 6 choose motivic bases consisting of single zeta values and their products. In each case numerical dimension two reduces to irrationality of a specific ratio.',
    },
    source: decompositionSource,
    references: [generatorSource],
    timeline: [dimension],
  },
  {
    id: 'mzv-grading',
    field: 'irrationality',
    checked: '2026-12-15',
    title: {
      zh: '实数多重 ζ 值按权构成直和',
      en: 'Directness of the weight decomposition of numerical multiple zeta values',
    },
    parent: {
      id: 'mzv-periods',
      kind: 'weaker',
      explanation: {
        zh: '把每个数值分量提升到对应权的动机空间。若周期之和为零，单射性使提升之和为零；动机分次迫使每个提升分别为零。',
        en: 'Lift each numerical component to the corresponding motivic weight. If the periods sum to zero, injectivity forces the sum of the lifts to vanish. The motivic grading then kills each lift separately.',
      },
    },
    statement: {
      zh: `${spaces.zh}对任意有限和 $\\sum_{w=0}^N x_w=0$，若 $x_w\\in Z_w$，是否必有每个 $x_w=0$？`,
      en: `${spaces.en}If $\\sum_{w=0}^N x_w=0$ with $x_w\\in Z_w$, must every $x_w$ vanish?`,
    },
    known: {
      zh: '级数乘法给出 $Z_a Z_b\\subseteq Z_{a+b}$。仅考虑 $\\zeta(2)$ 的不同次幂时，由 $\\pi$ 超越可知它们有理线性无关。',
      en: 'Series multiplication gives $Z_a Z_b\\subseteq Z_{a+b}$. For powers of $\\zeta(2)$ alone, transcendence of $\\pi$ proves rational linear independence.',
    },
    gap: {
      zh: '两两交集为零不足以保证直和。需要排除一个权中的非零数值落入其他若干权的和。',
      en: 'Pairwise trivial intersections do not suffice for a direct sum. A nonzero value of one weight must be excluded from the sum of any collection of other weights.',
    },
    direction: {
      zh: '先限制到权 $0,3,6,\\ldots$，在权 $3j$ 只保留 $\\zeta(3)^j$ 张成的直线。这个子问题恰好要求 Apéry 常数超越。',
      en: 'Restrict to weights $0,3,6,\\ldots$, keeping only the line spanned by $\\zeta(3)^j$ in weight $3j$. This subproblem is precisely transcendence of Apéry’s constant.',
    },
    source: decompositionSource,
    references: [generatorSource, oddSource],
    timeline: [grading],
  },
  {
    id: 'mzv-weight-five',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '权 5：ζ(5) 与 ζ(2)ζ(3) 的线性无关性', en: 'Weight 5: linear independence of ζ(5) and ζ(2)ζ(3)' },
    parent: {
      id: 'mzv-dimension',
      kind: 'special',
      explanation: {
        zh: '权 5 的动机空间中，这两个元素在 Brown 的字母表示下分别对应 $f_5$ 与 $f_2 f_3$，构成基。若数值维数也为 2，它们的像必线性无关。',
        en: 'In Brown’s alphabet the two motivic elements correspond to $f_5$ and $f_2 f_3$, a basis in weight 5. Numerical dimension two would force their images to remain independent.',
      },
    },
    statement: {
      zh: '实数 $\\zeta(5)/(\\zeta(2)\\zeta(3))$ 是否无理？等价地，是否不存在非零整数对 $(a,b)$ 满足 $a\\zeta(5)+b\\zeta(2)\\zeta(3)=0$？',
      en: 'Is $\\zeta(5)/(\\zeta(2)\\zeta(3))$ irrational? Equivalently, is there no nonzero integer pair $(a,b)$ satisfying $a\\zeta(5)+b\\zeta(2)\\zeta(3)=0$?',
    },
    known: {
      zh: '按两重求和指标的大小关系拆分，有 $\\zeta(2)\\zeta(3)=\\zeta(2,3)+\\zeta(3,2)+\\zeta(5)$。两个目标数都在权 5 空间中。',
      en: 'Splitting the product by the order of summation indices gives $\\zeta(2)\\zeta(3)=\\zeta(2,3)+\\zeta(3,2)+\\zeta(5)$. Both target values lie in weight 5.',
    },
    gap: {
      zh: '即使知道 $\\zeta(3)$ 和 $\\zeta(5)$ 各自无理，也不能排除后者与前者之比是 $\\pi^2$ 的有理数倍。',
      en: 'Even knowing that $\\zeta(3)$ and $\\zeta(5)$ are individually irrational would not exclude $\\zeta(5)/\\zeta(3)$ being a rational multiple of $\\pi^2$.',
    },
    direction: {
      zh: '尝试构造仅含这两项的整系数线性形式。若比值为 $p/q$，任何非零形式的绝对值至少为 $\\zeta(2)\\zeta(3)/|q|$，故关键是同时保证非零与衰减。',
      en: 'Seek integral linear forms in just these two terms. If the ratio were $p/q$, every nonzero form would have magnitude at least $\\zeta(2)\\zeta(3)/|q|$. Both nonvanishing and decay are essential.',
    },
    source: decompositionSource,
    references: [oddSource],
  },
  {
    id: 'mzv-weight-six',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '权 6：ζ(3)² 与 ζ(6) 的线性无关性', en: 'Weight 6: linear independence of ζ(3)² and ζ(6)' },
    parent: {
      id: 'mzv-dimension',
      kind: 'special',
      explanation: {
        zh: '动机的 $\\zeta(3)^2$ 对应两个 $f_3$ 的洗牌积 $2f_3 f_3$，而动机的 $\\zeta(6)$ 对应 $f_2^3$ 的非零有理数倍。两者构成权 6 的基，取周期后满维就保留线性无关性。',
        en: 'Motivically the square of $\\zeta(3)$ corresponds to the shuffle product $2f_3 f_3$, whereas $\\zeta(6)$ corresponds to a nonzero rational multiple of $f_2^3$. They form a weight-6 basis, so full numerical dimension preserves independence.',
      },
    },
    statement: {
      zh: '是否有 $\\zeta(3)^2/\\zeta(6)\\notin\\mathbb Q$？由 $\\zeta(6)=\\pi^6/945$，等价地问 $(\\zeta(3)/\\pi^3)^2$ 是否无理。',
      en: 'Is $\\zeta(3)^2/\\zeta(6)\\notin\\mathbb Q$? Since $\\zeta(6)=\\pi^6/945$, this asks whether $(\\zeta(3)/\\pi^3)^2$ is irrational.',
    },
    known: {
      zh: '按两重求和指标是否相等拆分，有 $\\zeta(3)^2=2\\zeta(3,3)+\\zeta(6)$。因此也可以研究 $\\zeta(3,3)/\\zeta(6)$ 的无理性。',
      en: 'Separating equal and unequal summation indices gives $\\zeta(3)^2=2\\zeta(3,3)+\\zeta(6)$. Equivalently one may study irrationality of $\\zeta(3,3)/\\zeta(6)$.',
    },
    gap: {
      zh: '只排除 $\\zeta(3)/\\pi^3$ 为有理数还不够。它若是正有理数的无理平方根，平方后仍为有理数。',
      en: 'Excluding rationality of $\\zeta(3)/\\pi^3$ alone would not suffice. An irrational square root of a positive rational still has a rational square.',
    },
    direction: {
      zh: '按正有理数的平方类分解潜在反例。对固定正无平方因子整数 $d$，研究 $\\zeta(3)$ 与 $\\sqrt d\\,\\pi^3$ 的有理线性无关性，最终需要覆盖所有 $d$。',
      en: 'Separate potential counterexamples by rational square class. For a fixed positive squarefree integer $d$, study rational linear independence of $\\zeta(3)$ and $\\sqrt d\\,\\pi^3$. Eventually all $d$ must be covered.',
    },
    source: decompositionSource,
    references: [oddSource],
  },
];

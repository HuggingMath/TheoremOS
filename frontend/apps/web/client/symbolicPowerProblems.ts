import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const special: Milestone = {
  arxiv: '2009.05022',
  posted: '2020-09',
  authors: 'S. Bisui, E. Grifo, H. T. Hà & T. T. Nguyên',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '问题 3.1 提出一般包含关系。定理 3.6 和注 3.9 给出星形构型与一般矩阵的子式理想的更强包含；在原文中取 $c=h$ 即得到所需指数。',
    en: 'Question 3.1 asks for the general containment. Theorem 3.6 and Remark 3.9 give stronger containments for star configurations and ideals of minors of a generic matrix. Set $c=h$ there to recover the desired exponent.',
  },
};
const uniform: Milestone = {
  arxiv: '2612.03012',
  posted: '2026-12',
  authors: 'S. Bisui, T. H. Hà & D. Mahato',
  status: 'preprint',
  kind: 'weaker',
  summary: {
    zh: '定理 1.5 在特征零给出因子 $\\mathfrak m^r$，对所有 $s,r$ 同时成立。它解决了 $h=2$ 的情形；当 $h\\ge3$ 时，目标指数仍比已得指数多 $r(h-2)$。',
    en: 'Theorem 1.5 supplies the factor $\\mathfrak m^r$ in characteristic zero for every $s,r$. This settles $h=2$. For $h\\ge3$ the desired exponent exceeds the proved exponent by $r(h-2)$.',
  },
};
const monomial: Milestone = {
  arxiv: '1309.5082',
  posted: '2013-09',
  authors: 'S. M. Cooper, R. J. D. Embree, H. T. Hà & A. Hoefel',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '对无平方单项式理想，作者的包含式还允许右侧使用符号幂的普通幂。取第一阶符号幂就得到这里的结论。',
    en: 'For squarefree monomial ideals the containment even allows ordinary powers of a symbolic power on the right. Taking the first symbolic power gives this case.',
  },
};
const degrees: Milestone = {
  arxiv: '2608.16040',
  posted: '2026-08',
  authors: 'T. H. Hà & A. Sivakumar',
  status: 'preprint',
  kind: 'weaker',
  summary: {
    zh: '定理 1.2 对特征零代数闭域上的任意有限互异点集证明 Demailly 下界。它控制每个符号幂的初始次数，尚不能判定各次齐次分量中的理想包含。',
    en: 'Theorem 1.2 proves the Demailly bound for any finite set of distinct points over an algebraically closed field of characteristic zero. It controls initial degrees, leaving ideal membership in each graded piece to be checked.',
  },
};
const general: Milestone = {
  arxiv: '2610.08335',
  posted: '2026-10',
  authors: 'G. Malara',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: '定理 1.1 对每个维数和点数给出同一个 Zariski 稠密开集，使其中每个点集都对所有 $r$ 满足包含式。开集不随 $r$ 变化。',
    en: 'For each dimension and cardinality, Theorem 1.1 gives a single dense Zariski open set of configurations satisfying the containment for every $r$. The open set does not depend on $r$.',
  },
};

const question = {
  title: 'Bisui, Grifo, Hà & Nguyên · Demailly’s Conjecture and the Containment Problem',
  url: paperLink(special),
};
export const resurgenceSource = {
  title: 'Bisui, Hà & Mahato · Stable Harbourne conjecture and expected resurgence',
  url: paperLink(uniform),
};
const original = {
  title: 'Harbourne & Huneke · Are symbolic powers highly evolved?',
  url: 'https://arxiv.org/abs/1103.5809',
};
const interpolation = {
  title: 'Hà & Sivakumar · Polynomial interpolation and the Waldschmidt constant of points in projective space',
  url: paperLink(degrees),
};
const radicals = {
  zh: '在 $S=\\mathbb C[x_0,\\ldots,x_N]$ 中，设 $I$ 为非零真齐次根理想，$h\\ge3$ 为其极小素理想的最大高度，$\\mathfrak m=(x_0,\\ldots,x_N)$。记 $I^{(a)}$ 为第 $a$ 个符号幂。',
  en: 'Let $I$ be a nonzero proper homogeneous radical ideal in $S=\\mathbb C[x_0,\\ldots,x_N]$. Let $h\\ge3$ be the maximum height of its minimal primes and $\\mathfrak m=(x_0,\\ldots,x_N)$. Write $I^{(a)}$ for the $a$th symbolic power. ',
};
const points = {
  zh: '固定 $N\\ge3$，令 $X$ 为 $\\mathbb P^N_{\\mathbb C}$ 中任意非空有限互异点集，$I=I(X)$，$\\mathfrak m$ 为齐次极大理想。$I^{(a)}=\\bigcap_{P\\in X} I(P)^a$ 表示在每点至少消失 $a$ 阶的形式组成的理想。',
  en: 'Let $X$ be any nonempty finite set of distinct points in $\\mathbb P^N_{\\mathbb C}$ for $N\\ge3$, with ideal $I=I(X)$ and homogeneous maximal ideal $\\mathfrak m$. The ideal $I^{(a)}=\\bigcap_{P\\in X} I(P)^a$ imposes vanishing to order at least $a$ at every point. ',
};
const firstOrder = {
  zh: '取 $s=1$，利用 $I^{(1)}=I$。外层指数 $r$ 仍为任意正整数。',
  en: 'Set $s=1$ and use $I^{(1)}=I$, keeping the outer exponent $r$ arbitrary.',
};
export const pointRestriction = {
  zh: '有限互异点集的理想是齐次根理想，每个极小素理想都是高度 $N$ 的点理想。因此 $h=N$，无需假设点集处于一般位置。',
  en: 'The ideal of distinct points is homogeneous and radical. Each minimal prime is a point ideal of height $N$, so $h=N$ without a general position assumption.',
};

export const symbolicPowerProblems: OpenProblem[] = [
  {
    id: 'symbolic-radical',
    field: 'commutative',
    checked: '2026-12-15',
    title: {
      zh: '齐次根理想的广义 Harbourne–Huneke 包含',
      en: 'Generalized Harbourne–Huneke containment for homogeneous radical ideals',
    },
    statement: {
      zh: radicals.zh + '对所有正整数 $s,r$，是否都有 $I^{((h+s-1)r)}\\subseteq\\mathfrak m^{r(h-1)}(I^{(s)})^r$？',
      en:
        radicals.en +
        'Does $I^{((h+s-1)r)}\\subseteq\\mathfrak m^{r(h-1)}(I^{(s)})^r$ hold for all positive integers $s,r$?',
    },
    known: {
      zh: '符号幂可由 $I^{(a)}=\\bigcap_{P\\in\\operatorname{Min}(I)}(I^aS_P\\cap S)$ 计算。令 $J=(I^{(s)})^r$，已有 $I^{((h+s-1)r)}\\subseteq\\mathfrak m^r J$。',
      en: 'Compute symbolic powers as $I^{(a)}=\\bigcap_{P\\in\\operatorname{Min}(I)}(I^aS_P\\cap S)$. For $J=(I^{(s)})^r$ the known bound is $I^{((h+s-1)r)}\\subseteq\\mathfrak m^r J$.',
    },
    gap: {
      zh: '需证明左侧在商模 $\\mathfrak m^r J/\\mathfrak m^{r(h-1)}J$ 中的像为零。仅知道元素属于 $J$，无法控制表达它所需的系数次数。',
      en: 'The image of the left side in $\\mathfrak m^r J/\\mathfrak m^{r(h-1)}J$ must vanish. Membership in $J$ alone does not control the degrees of coefficients in a representation.',
    },
    direction: {
      zh: '先取 $h=3$、$s=r=2$，比较 $I^{(8)}$ 和 $\\mathfrak m^4(I^{(2)})^2$。逐次计算前者在 $\\mathfrak m^2J/\\mathfrak m^4J$ 各齐次分量中的像。',
      en: 'Start at $h=3$ and $s=r=2$. Compare $I^{(8)}$ with $\\mathfrak m^4(I^{(2)})^2$ by computing its image degree by degree in $\\mathfrak m^2J/\\mathfrak m^4J$.',
    },
    source: question,
    references: [resurgenceSource],
    timeline: [special, uniform],
  },
  {
    id: 'symbolic-ordinary',
    field: 'commutative',
    checked: '2026-12-15',
    title: { zh: '齐次根理想的普通幂与系数次数', en: 'Ordinary powers of radical ideals and coefficient degrees' },
    statement: {
      zh: radicals.zh + '是否对每个 $r\\ge1$ 都有 $I^{(hr)}\\subseteq\\mathfrak m^{r(h-1)}I^r$？',
      en: radicals.en + 'Does $I^{(hr)}\\subseteq\\mathfrak m^{r(h-1)}I^r$ hold for every $r\\ge1$?',
    },
    known: {
      zh: '若 $I$ 由无平方单项式生成，则已知结论成立。此时可把各极小素理想给出的消失阶条件写成指数向量的线性不等式。',
      en: 'The containment holds for squarefree monomial ideals. The vanishing conditions at their minimal primes become linear inequalities in exponent vectors.',
    },
    gap: {
      zh: '稳定 Harbourne 结论给出充分大的 $r$ 时 $I^{(hr-h+1)}\\subseteq I^r$。它没有要求表达式的系数落在 $\\mathfrak m^{r(h-1)}$ 中，也未覆盖全部小指数。',
      en: 'Stable Harbourne containment gives $I^{(hr-h+1)}\\subseteq I^r$ for large $r$. It neither requires coefficients in $\\mathfrak m^{r(h-1)}$ nor treats every small exponent.',
    },
    direction: {
      zh: '设 $b$ 为 $I$ 的最小齐次生成集中的最高次数。$I^r$ 的生成元次数至多为 $rb$，故只需检查次数低于 $rb+r(h-1)$ 的齐次分量。优先考察生成元次数相差很大的理想。',
      en: 'Let $b$ be the largest degree of a minimal homogeneous generator of $I$. Since $I^r$ is generated in degrees at most $rb$, only degrees below $rb+r(h-1)$ need checking. Focus on ideals with widely separated generator degrees.',
    },
    source: resurgenceSource,
    references: [
      { title: 'Cooper, Embree, Hà & Hoefel · Symbolic Powers of Monomial Ideals', url: paperLink(monomial) },
    ],
    timeline: [monomial],
    parent: { id: 'symbolic-radical', kind: 'special', explanation: firstOrder },
  },
  {
    id: 'symbolic-points',
    field: 'algebraic',
    checked: '2026-12-15',
    title: {
      zh: '有限点集的高阶消失与符号幂乘积',
      en: 'Higher vanishing orders and products of symbolic powers of point ideals',
    },
    statement: {
      zh: points.zh + '是否对所有 $s,r\\ge1$ 都有 $I^{((N+s-1)r)}\\subseteq\\mathfrak m^{r(N-1)}(I^{(s)})^r$？',
      en: points.en + 'Is $I^{((N+s-1)r)}\\subseteq\\mathfrak m^{r(N-1)}(I^{(s)})^r$ for all $s,r\\ge1$?',
    },
    known: {
      zh: '记 $\\alpha(J)$ 为非零齐次元的最低次数，$\\widehat\\alpha(I)=\\inf_{a\\ge1}\\alpha(I^{(a)})/a$。Demailly 下界为 $\\widehat\\alpha(I)\\ge(\\alpha(I^{(s)})+N-1)/(s+N-1)$。',
      en: 'Write $\\alpha(J)$ for the least degree of a nonzero form and $\\widehat\\alpha(I)=\\inf_{a\\ge1}\\alpha(I^{(a)})/a$. Demailly’s bound gives $\\widehat\\alpha(I)\\ge(\\alpha(I^{(s)})+N-1)/(s+N-1)$.',
    },
    gap: {
      zh: '下界保证左侧的初始次数至少是右侧的初始次数。即使两者相等，最低次分量也可能需要多个线性无关的形式，仍要验证乘积能否张成所需子空间。',
      en: 'The bound compares the two initial degrees. Even at equality one must check whether the products span the required subspace of forms in that degree.',
    },
    direction: {
      zh: '若 $I^{(s)}$ 的最小生成元都在同一次数，已知的无系数限制包含与次数下界即足够。对有两种生成次数的情形，计算低次生成元乘积在临界次数的张成空间。',
      en: 'If $I^{(s)}$ is generated in one degree, ordinary containment and the degree bound suffice. For two generator degrees, compute the span of products of the lower-degree generators at the threshold.',
    },
    source: original,
    references: [interpolation, question],
    timeline: [degrees],
    parent: { id: 'symbolic-radical', kind: 'special', explanation: pointRestriction },
  },
  {
    id: 'symbolic-point-ordinary',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '任意点集的 Harbourne–Huneke 包含', en: 'Harbourne–Huneke containment for arbitrary point sets' },
    statement: {
      zh: points.zh + '对每个 $r\\ge1$，是否都有 $I^{(Nr)}\\subseteq\\mathfrak m^{r(N-1)}I^r$？',
      en: points.en + 'Does $I^{(Nr)}\\subseteq\\mathfrak m^{r(N-1)}I^r$ hold for every $r\\ge1$?',
    },
    known: {
      zh: '给定维数与点数，一般点集已经满足全部指数的包含式。对任意点集，维数二时也已有结论。',
      en: 'For fixed dimension and cardinality, general configurations satisfy all exponents simultaneously. Arbitrary point sets in dimension two are also covered.',
    },
    gap: {
      zh: '把点移到一条曲线或一个低次曲面上时，消失条件可能变得相关，初始次数和生成元都可能跳变。稠密开集上的结论不会自动延伸到这些特殊构型。',
      en: 'When points specialize to a curve or a low-degree surface, vanishing conditions may become dependent and generator degrees can jump. A dense open result does not extend automatically to these configurations.',
    },
    direction: {
      zh: '在 $\\mathbb P^3$ 中固定 $r=2$，沿光滑二次曲面上的两族直线选点。比较 $I^{(6)}$ 与 $\\mathfrak m^4 I^2$，记录每条直线上的点数如何影响低次乘法映射的秩。',
      en: 'Set $r=2$ in $\\mathbb P^3$ and choose points on lines from both rulings of a smooth quadric. Compare $I^{(6)}$ with $\\mathfrak m^4 I^2$ as the point counts on each line vary, tracking ranks of low-degree multiplication maps.',
    },
    source: original,
    references: [
      {
        title: 'Malara · From Demailly’s Inequality to Harbourne–Huneke Containments for General Points',
        url: paperLink(general),
      },
      resurgenceSource,
    ],
    timeline: [general],
    parent: { id: 'symbolic-points', kind: 'special', explanation: firstOrder },
  },
  {
    id: 'symbolic-positive',
    field: 'commutative',
    checked: '2026-12-15',
    title: { zh: '正特征下的统一符号幂包含', en: 'Uniform symbolic containment in positive characteristic' },
    statement: {
      zh: '设 $k$ 为特征 $p>0$ 的域，$I$ 为 $k[x_0,\\ldots,x_N]$ 中非零真齐次根理想，极小素理想的最大高度为 $h\\ge2$，$\\mathfrak m=(x_0,\\ldots,x_N)$。记 $I^{(a)}$ 为符号幂。对所有 $r,s\\ge1$，是否有 $I^{((h+s-1)r)}\\subseteq\\mathfrak m^r(I^{(s)})^r$？',
      en: 'Over a field $k$ of characteristic $p>0$, let $I$ be a nonzero proper homogeneous radical ideal of $k[x_0,\\ldots,x_N]$ whose minimal primes have maximum height $h\\ge2$. Write $\\mathfrak m=(x_0,\\ldots,x_N)$ and $I^{(a)}$ for symbolic powers. Is $I^{((h+s-1)r)}\\subseteq\\mathfrak m^r(I^{(s)})^r$ for all $r,s\\ge1$?',
    },
    known: {
      zh: '这一指数在特征零已由定理 1.5 得到。在任意特征下，星形构型和一般矩阵的子式理想甚至满足指数 $r(h-1)$ 的更强包含。',
      en: 'Theorem 1.5 gives this exponent in characteristic zero. In every characteristic, star configurations and generic determinantal ideals even admit the stronger exponent $r(h-1)$.',
    },
    gap: {
      zh: '特征零证明用到乘子理想与 Nadel 消失。对每个固定输入排除有限多个素数，即使可行，也不足以处理所有正特征输入。',
      en: 'The characteristic-zero proof uses multiplier ideals and Nadel vanishing. Even excluding finitely many primes for each fixed input would not handle every positive-characteristic input.',
    },
    direction: {
      zh: '先在有限域上取 $h=2$、$s=1$，分开检查 $r$ 是 $p$ 的幂以及与 $p$ 互素的情况。比较 Frobenius 幂与普通幂的差别对系数次数的影响。',
      en: 'Begin over finite fields with $h=2$ and $s=1$. Separate powers of $p$ from exponents coprime to $p$ and compare how Frobenius powers and ordinary powers constrain coefficient degrees.',
    },
    source: resurgenceSource,
    references: [question],
    timeline: [special],
  },
];

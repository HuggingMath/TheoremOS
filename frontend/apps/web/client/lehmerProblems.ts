import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const house: Milestone = {
  arxiv: '1912.12545',
  posted: '2019-12',
  authors: 'V. Dimitrov',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: '将 Schinzel–Zassenhaus 定理用于极小多项式的倒数多项式，得到最大共轭模至少为 $2^{1/(4d)}$。这也给出 Mahler 测度下界，但它随次数 $d$ 增大趋于 1。',
    en: 'Applying the Schinzel–Zassenhaus theorem to the reversed minimal polynomial gives a largest conjugate modulus of at least $2^{1/(4d)}$. This also bounds the Mahler measure from below, but the bound tends to one as the degree $d$ grows.',
  },
};

const nonreciprocal: Milestone = {
  arxiv: 'math/0701397',
  posted: '2007-01',
  authors: 'C. Smyth',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '综述第 5.1 节回顾 Smyth 的定理：非零非互反代数整数的测度至少为 $x^3-x-1$ 的实根 $1.324717\\ldots$。这个锐界严格超过 Lehmer 数。',
    en: 'Section 5.1 surveys Smyth’s theorem: nonzero nonreciprocal algebraic integers have measure at least the real root $1.324717\\ldots$ of $x^3-x-1$. This sharp bound strictly exceeds Lehmer’s number.',
  },
};

const salemSurvey = { arxiv: '1408.0195', posted: '2014-08', authors: 'C. Smyth', status: 'published' } as const;
const measures = {
  title: 'C. Smyth · The Mahler measure of algebraic numbers: a survey',
  url: paperLink(nonreciprocal),
};
export const salemSource = {
  title: 'C. Smyth · Seventy years of Salem numbers',
  url: `https://arxiv.org/abs/${salemSurvey.arxiv}`,
};
const dimitrov = {
  title: 'V. Dimitrov · A proof of the Schinzel-Zassenhaus conjecture on polynomials',
  url: paperLink(house),
};

const measure = {
  zh: '设 $\\alpha$ 是非零且不是单位根的代数整数，$\\alpha_1,\\ldots,\\alpha_d$ 为其全部共轭（含自身）。记 $M(\\alpha)=\\prod_{j=1}^d\\max(1,|\\alpha_j|)$。',
  en: 'Let $\\alpha$ be a nonzero algebraic integer that is not a root of unity. For all its conjugates $\\alpha_1,\\ldots,\\alpha_d$, including itself, put $M(\\alpha)=\\prod_{j=1}^d\\max(1,|\\alpha_j|)$. ',
};
const salem = {
  zh: '记 $T$ 为所有 Salem 数的集合：实代数整数 $\\tau>1$ 的其余共轭为 $\\tau^{-1}$ 和至少一对模为 1 的共轭复数。',
  en: 'Write $T$ for the Salem numbers: real algebraic integers $\\tau>1$ whose other conjugates are $\\tau^{-1}$ and one or more complex conjugate pairs on the unit circle. ',
};
const polynomial = '$$L(x)=x^{10}+x^9-x^7-x^6-x^5-x^4-x^3+x+1.$$';

export const lehmerProblems: OpenProblem[] = [
  {
    id: 'lehmer',
    field: 'number',
    checked: '2026-12-15',
    title: {
      zh: 'Lehmer 猜想：Mahler 测度与 1 的统一间隔',
      en: 'Lehmer’s conjecture: a uniform gap above one for Mahler measure',
    },
    statement: {
      zh: measure.zh + '是否存在绝对常数 $c>1$ 使所有这样的 $\\alpha$ 都满足 $M(\\alpha)\\ge c$？',
      en: measure.en + 'Is there an absolute constant $c>1$ such that $M(\\alpha)\\ge c$ for all such $\\alpha$?',
    },
    known: {
      zh: 'Kronecker 定理给出逐个数的严格不等式 $M(\\alpha)>1$。Dobrowolski 的界对充分大的 $d$ 给出 $\\log M(\\alpha)\\gg(\\log\\log d/\\log d)^3$。',
      en: 'Kronecker’s theorem gives $M(\\alpha)>1$ individually. For large $d$, Dobrowolski’s bound gives $\\log M(\\alpha)\\gg(\\log\\log d/\\log d)^3$.',
    },
    gap: {
      zh: '固定次数时，有界测度只允许有限多个极小多项式。困难在于排除次数趋于无穷而 $\\log M$ 趋于零的序列。',
      en: 'At fixed degree, bounded measure allows only finitely many minimal polynomials. The obstruction is a sequence with unbounded degree and logarithmic measure tending to zero.',
    },
    direction: {
      zh: '把 $\\log M$ 写成单位圆外各根的对数模之和。按圆外根数分层，比较只控制最大模与同时控制多个根所得到的界。',
      en: 'Write $\\log M$ as a sum of logarithmic moduli outside the unit circle. Stratify by the number of exterior roots and compare estimates on the largest modulus with bounds controlling many roots at once.',
    },
    source: measures,
    references: [dimitrov, salemSource],
    timeline: [house],
  },
  {
    id: 'lehmer-sharp',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: '强 Lehmer 猜想：十次多项式给出最优下界', en: 'Strong Lehmer conjecture: the degree-ten minimum' },
    statement: {
      zh:
        measure.zh +
        '设 $\\tau_{10}=1.176280818\\ldots$ 为下列多项式的最大实根。是否总有 $M(\\alpha)\\ge\\tau_{10}$？\n' +
        polynomial,
      en:
        measure.en +
        'Let $\\tau_{10}=1.176280818\\ldots$ be the largest real root of the polynomial below. Must $M(\\alpha)\\ge\\tau_{10}$?\n' +
        polynomial,
    },
    known: {
      zh: '$L$ 是 Salem 数 $\\tau_{10}$ 的极小多项式，只有这一根在单位圆外。因此 $M(\\tau_{10})=\\tau_{10}$，所问常数可以达到。',
      en: '$L$ is the minimal polynomial of the Salem number $\\tau_{10}$ and only this root lies outside the unit circle. Thus $M(\\tau_{10})=\\tau_{10}$, so the proposed bound is attained.',
    },
    gap: {
      zh: '由非互反情形的锐界，反例只能来自互反多项式。互反性允许多对根离开单位圆，故只检查 Salem 数还不够。',
      en: 'The sharp nonreciprocal bound forces any counterexample to be reciprocal. Several reciprocal pairs can lie off the circle, so checking Salem numbers alone does not suffice.',
    },
    direction: {
      zh: '针对次数 $2m$ 的互反极小多项式写出 $P(x)=x^m Q(x+x^{-1})$。区分 $Q$ 在 $[-2,2]$ 之外只有一个实根以及有多个实根或非实根的情形。',
      en: 'Write a degree-$2m$ reciprocal minimal polynomial as $P(x)=x^m Q(x+x^{-1})$. Separate a single real root of $Q$ outside $[-2,2]$ from several exterior real roots or nonreal roots.',
    },
    source: measures,
    references: [salemSource],
    timeline: [nonreciprocal],
    parent: {
      id: 'lehmer',
      kind: 'stronger',
      explanation: {
        zh: '取 $c=\\tau_{10}>1$ 即得与次数无关的间隔。',
        en: 'Taking $c=\\tau_{10}>1$ gives a degree-independent gap.',
      },
    },
  },
  {
    id: 'salem-gap',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: 'Salem 数与 1 之间存在正间隔', en: 'Salem numbers are bounded away from one' },
    statement: {
      zh: salem.zh + '是否有 $\\inf T>1$？等价地，能否排除 Salem 数趋于 1 的序列？',
      en: salem.en + 'Is $\\inf T>1$? Equivalently, can a sequence of Salem numbers tending to one be ruled out?',
    },
    known: {
      zh: '对 $\\tau\\in T$，测度与最大共轭模都等于 $\\tau$。若次数为 $d$，Schinzel–Zassenhaus 定理给出 $\\tau\\ge 2^{1/(4d)}$。',
      en: 'For $\\tau\\in T$, both the measure and the largest conjugate modulus equal $\\tau$. In degree $d$, Schinzel–Zassenhaus gives $\\tau\\ge 2^{1/(4d)}$.',
    },
    gap: {
      zh: '需要排除下确界等于 1；即便得到正间隔，也仍需证明下确界属于 $T$ 才有最小值。',
      en: 'One must exclude infimum one. Even a positive gap would still leave the question of whether the infimum belongs to $T$.',
    },
    direction: {
      zh: '令 $y=\\tau+\\tau^{-1}$，则 $y-2=(\\tau-1)^2/\\tau$。研究其余共轭全在 $(-2,2)$ 的全实代数整数 $y>2$ 能否逼近端点。',
      en: 'Put $y=\\tau+\\tau^{-1}$, so $y-2=(\\tau-1)^2/\\tau$. Study how closely a totally real algebraic integer $y>2$ with every other conjugate in $(-2,2)$ can approach the endpoint.',
    },
    source: salemSource,
    references: [dimitrov, measures],
    parent: {
      id: 'lehmer',
      kind: 'special',
      explanation: {
        zh: 'Salem 数只有自身在单位圆外，所以 $M(\\tau)=\\tau$。把统一测度下界用于这些数即可。',
        en: 'Only the Salem number itself lies outside the unit circle, so $M(\\tau)=\\tau$. Apply the uniform measure bound to this class.',
      },
    },
  },
  {
    id: 'salem-minimum',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: '存在最小的 Salem 数', en: 'A smallest Salem number exists' },
    statement: {
      zh: salem.zh + '是否存在 $\\tau_*\\in T$，使得对每个 $\\tau\\in T$ 都有 $\\tau_*\\le\\tau$？',
      en: salem.en + 'Does there exist $\\tau_*\\in T$ with $\\tau_*\\le\\tau$ for every $\\tau\\in T$?',
    },
    known: {
      zh: 'Lehmer 数属于 $T$，因而 $1\\le\\inf T\\le 1.176281$。若下确界未达到，就有严格递减的 Salem 数列趋于它。',
      en: 'Lehmer’s number belongs to $T$, so $1\\le\\inf T\\le 1.176281$. An unattained infimum would be the limit of a strictly decreasing sequence of Salem numbers.',
    },
    gap: {
      zh: '即使排除了聚点 1，仍须处理大于 1 且不属于 $T$ 的候选下确界。固定次数的有限性无法排除跨次数的聚集。',
      en: 'Excluding one as a limit point still leaves a potential infimum above one outside $T$. Finiteness in bounded degree does not preclude accumulation across degrees.',
    },
    direction: {
      zh: '仅考察不超过 Lehmer 数的区间。若能证明该闭区间内没有 $T$ 的聚点，紧性便给出非空有限集，从而得到最小值。',
      en: 'Restrict to the closed interval from one to Lehmer’s number. If there is no accumulation point of $T$ there, compactness gives a nonempty finite set and hence a minimum.',
    },
    source: salemSource,
    references: [measures],
    parent: {
      id: 'salem-gap',
      kind: 'stronger',
      explanation: {
        zh: '若最小值属于 $T$，它本身就严格大于 1，可作为统一下界。',
        en: 'A minimum belongs to $T$ and is therefore itself a uniform lower bound strictly greater than one.',
      },
    },
  },
  {
    id: 'salem-lehmer',
    field: 'number',
    checked: '2026-12-15',
    title: { zh: 'Lehmer 数是最小的 Salem 数', en: 'Lehmer’s number is the smallest Salem number' },
    statement: {
      zh: salem.zh + '下列多项式的最大实根 $\\tau_{10}=1.176280818\\ldots$ 是否等于 $\\min T$？\n' + polynomial,
      en:
        salem.en +
        'Is the largest real root $\\tau_{10}=1.176280818\\ldots$ of the following polynomial equal to $\\min T$?\n' +
        polynomial,
    },
    known: {
      zh: '次数为 $2m$ 的 Salem 数对应一个 $m$ 次不可约首一整系数迹多项式。它有一个根大于 2，另外 $m-1$ 个根全部位于 $(-2,2)$。',
      en: 'A Salem number of degree $2m$ gives a monic irreducible integral trace polynomial of degree $m$ with one root above two and the other $m-1$ roots in $(-2,2)$.',
    },
    gap: {
      zh: '需要在任意次数排除唯一外根落在 $(2,\\tau_{10}+\\tau_{10}^{-1})$ 的情形。只排除趋于 2 的序列还允许孤立的较小候选。',
      en: 'In every degree one must exclude an exceptional root in $(2,\\tau_{10}+\\tau_{10}^{-1})$. Ruling out sequences tending to two still allows isolated smaller candidates.',
    },
    direction: {
      zh: '对迹多项式 $Q$，结合 $Q(2)$、$Q(-2)$ 的非零整数约束和判别式下界，估计其余根靠近两个端点的代价。',
      en: 'Combine the nonzero integer constraints on $Q(2)$ and $Q(-2)$ for the trace polynomial with a discriminant lower bound to constrain how its remaining roots approach the endpoints.',
    },
    source: salemSource,
    references: [measures],
    timeline: [
      {
        ...salemSurvey,
        kind: 'verification',
        summary: {
          zh: 'Smyth 的综述记录 Mossinghoff、Rhin 与 Wu 将小 Salem 数表的完备性验证推进到 44 次。因此次数不超过 44 的 Salem 数中没有比 Lehmer 数更小的数。',
          en: 'Smyth’s survey records that Mossinghoff, Rhin and Wu extended the completeness check for the small Salem number tables through degree 44. No Salem number of degree at most 44 is smaller than Lehmer’s number.',
        },
      },
    ],
    parent: {
      id: 'salem-minimum',
      kind: 'stronger',
      explanation: {
        zh: '已知 $\\tau_{10}$ 是 Salem 数，因此验证这一具体下界也就证明了最小值存在。',
        en: 'Since $\\tau_{10}$ is a Salem number, this specific lower bound would be attained.',
      },
    },
  },
  {
    id: 'salem-boyd',
    field: 'number',
    checked: '2026-12-15',
    title: {
      zh: 'Boyd 猜想：Salem 数的聚点恰为 Pisot 数',
      en: 'Boyd’s conjecture: the limit points of Salem numbers are exactly the Pisot numbers',
    },
    statement: {
      zh:
        salem.zh +
        '记 $S$ 为大于 1 且其余共轭的模都严格小于 1 的实代数整数（Pisot 数）组成的集合。若 $T^\\prime$ 表示互异 Salem 数列的所有实极限，是否有 $T^\\prime=S$？',
      en:
        salem.en +
        'Let $S$ be the Pisot numbers: real algebraic integers above one with all other conjugates strictly inside the unit circle. Is $T^\\prime=S$, where $T^\\prime$ denotes all real limits of sequences of distinct Salem numbers?',
    },
    known: {
      zh: 'Salem 的构造给出 $S\\subseteq T^\\prime$。由于 $S$ 闭，这里所问的等式等价于 Boyd 关于 $S\\cup T$ 的导集恰为 $S$ 的猜想。',
      en: 'Salem’s construction gives $S\\subseteq T^\\prime$. As $S$ is closed, this equality question is equivalent to Boyd’s conjecture that the derived set of $S\\cup T$ is $S$.',
    },
    gap: {
      zh: '还需证明每个有限聚点都是 Pisot 数。仅证明 $S\\cup T$ 闭，仍可能允许一个 Salem 数是其他 Salem 数的极限。',
      en: 'Every finite accumulation point must still be shown to be Pisot. Closedness of $S\\cup T$ alone would allow a Salem number to be a limit of other Salem numbers.',
    },
    direction: {
      zh: '从有界的互异 Salem 数列出发，比较极小多项式与 Salem 构造中的互反多项式族。研究哪些系数稳定性条件足以恢复极限的 Pisot 多项式。',
      en: 'Compare the minimal polynomials of a bounded sequence of distinct Salem numbers with reciprocal families in Salem’s construction. Seek coefficient stability conditions that recover a Pisot polynomial for the limit.',
    },
    source: salemSource,
    references: [measures],
    timeline: [
      {
        ...salemSurvey,
        kind: 'formulation',
        summary: {
          zh: '综述第 3.1 节区分 Boyd 的闭集猜想与导集猜想，并说明每个 Pisot 数都能从下方由 Salem 数逼近。',
          en: 'Section 3.1 distinguishes Boyd’s closedness and derived-set conjectures and explains how every Pisot number is approached from below by Salem numbers.',
        },
      },
    ],
    parent: {
      id: 'salem-minimum',
      kind: 'stronger',
      explanation: {
        zh: '若下确界未达到，它就是 Salem 数的聚点，按猜想属于 $S$。但每个 Pisot 数都能从下方由 Salem 数逼近，与下确界的定义矛盾。',
        en: 'An unattained infimum would be a limit point and hence Pisot by the conjecture. Every Pisot number is approached from below by Salem numbers, contradicting the lower bound.',
      },
    },
  },
];

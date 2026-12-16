import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const survey = {
  arxiv: 'math/0312440',
  posted: '2003-12',
  authors: 'M. Waldschmidt',
  status: 'archive',
  kind: 'formulation',
} as const;

const schanuel: Milestone = {
  ...survey,
  summary: {
    zh: '猜想 3.1 给出超越次数下界。若输入中一部分是代数数，另一部分是代数数的对数，文中还列出了相应的混合代数独立性推论。',
    en: 'Conjecture 3.1 gives a lower bound for transcendence degree. The survey also derives a mixed algebraic independence prediction for inputs consisting of algebraic numbers and logarithms of algebraic numbers.',
  },
};

const shapiro: Milestone = {
  arxiv: '2611.11404',
  posted: '2026-11',
  authors: 'P. D’Aquino & S. Eterović',
  status: 'preprint',
  kind: 'conditional',
  summary: {
    zh: '定理 1.4 假设 Schanuel 猜想成立。两个非零的多项式系数指数多项式若有无穷多个公共零点，就有一个同类公因子，除有限个例外外，它在所有公共零点处消失。',
    en: 'Theorem 1.4 assumes Schanuel’s conjecture. Two nonzero exponential polynomials with polynomial coefficients and infinitely many common zeros then have a common factor of the same type vanishing at all but finitely many common zeros.',
  },
};

const constants: Milestone = {
  arxiv: '1801.08765',
  posted: '2018-01',
  authors: 'J. Kirby',
  status: 'archive',
  kind: 'formulation',
  summary: {
    zh: '第 2 节对比两组输入：$(\\pi,i\\pi)$ 对应 Nesterenko 已证的 $\\pi$ 与 $e^\\pi$ 代数独立；$(1,i\\pi)$ 对应这里的 $e$ 与 $\\pi$ 问题。',
    en: 'Section 2 contrasts two inputs: $(\\pi,i\\pi)$ gives Nesterenko’s theorem on algebraic independence of $\\pi$ and $e^\\pi$, whereas $(1,i\\pi)$ gives the question about $e$ and $\\pi$.',
  },
};

const surveySource = {
  title: 'M. Waldschmidt · Open Diophantine Problems',
  url: paperLink(schanuel),
};
const kirbySource = {
  title: 'J. Kirby · Variants of Schanuel’s conjecture',
  url: paperLink(constants),
};
const fourSource = {
  title: 'M. Waldschmidt · The Four Exponentials Problem and Schanuel’s Conjecture',
  url: 'https://doi.org/10.1007/978-3-031-12244-6_39',
};

export const transcendenceProblems: OpenProblem[] = [
  {
    id: 'schanuel',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'Schanuel 猜想', en: 'Schanuel’s conjecture' },
    statement: {
      zh: '设 $n\\ge 1$，复数 $z_1,\\ldots,z_n$ 在 $\\mathbb Q$ 上线性无关。令 $K$ 为这些数及其指数值 $e^{z_1},\\ldots,e^{z_n}$ 在 $\\mathbb Q$ 上生成的域。是否总有\n$$\\operatorname{trdeg}_{\\mathbb Q} K\\ge n\\,?$$',
      en: 'Let $n\\ge 1$ and let $z_1,\\ldots,z_n$ be complex numbers linearly independent over $\\mathbb Q$. Let $K$ be the field generated over $\\mathbb Q$ by these numbers and their exponentials $e^{z_1},\\ldots,e^{z_n}$. Must we have\n$$\\operatorname{trdeg}_{\\mathbb Q} K\\ge n\\,?$$',
    },
    known: {
      zh: '若所有输入都是代数数，Lindemann–Weierstrass 定理给出指数值的代数独立性：展开多项式后，不同单项式对应不同代数数的指数。$n=1$ 时，输入本身超越也足以满足下界。',
      en: 'For algebraic inputs, Lindemann–Weierstrass gives algebraic independence of the exponentials: distinct monomials expand to exponentials of distinct algebraic numbers. For $n=1$ a transcendental input already supplies the bound.',
    },
    gap: {
      zh: '若输入和指数值各自都有代数关系，如何控制合并两组数之后的超越次数？即使只有一个非零代数输入和一个非零的代数数对数，问题也没有一般解。',
      en: 'When both the inputs and their exponentials satisfy algebraic relations, what controls the transcendence degree of the combined tuple? Even one nonzero algebraic input paired with one nonzero logarithm of an algebraic number is open in general.',
    },
    direction: {
      zh: '固定非零代数数 $a$ 和满足 $e^b$ 为代数数的非零复数 $b$。此时只需研究 $b$ 与 $e^a$ 的多项式关系。先区分哪些关系能化成代数数对数的线性形式。',
      en: 'Fix a nonzero algebraic $a$ and a nonzero complex $b$ with $e^b$ algebraic. The remaining question concerns polynomial relations between $b$ and $e^a$. Identify which relations reduce to linear forms in logarithms of algebraic numbers.',
    },
    source: surveySource,
    references: [
      kirbySource,
      {
        title: 'P. D’Aquino & S. Eterović · Revisiting the conjectures of Shapiro and Schanuel',
        url: paperLink(shapiro),
      },
    ],
    timeline: [schanuel, shapiro],
  },
  {
    id: 'logarithm-independence',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '代数数的对数的代数独立性', en: 'Algebraic independence of logarithms of algebraic numbers' },
    parent: {
      id: 'schanuel',
      kind: 'special',
      explanation: {
        zh: '以这些对数为输入。加入代数的指数值不改变超越次数，因而下界 $n$ 只能由这 $n$ 个对数本身达到。',
        en: 'Use the logarithms as inputs. Adjoining their algebraic exponentials leaves transcendence degree unchanged, so the $n$ logarithms alone must attain the lower bound $n$.',
      },
    },
    statement: {
      zh: '设 $\\lambda_1,\\ldots,\\lambda_n\\in\\mathbb C$ 在 $\\mathbb Q$ 上线性无关，且每个 $e^{\\lambda_j}$ 都是代数数。对任意非零多项式 $P\\in\\mathbb Q[X_1,\\ldots,X_n]$，是否都有 $P(\\lambda_1,\\ldots,\\lambda_n)\\ne 0$？这里允许任意对数值，不限于主值。',
      en: 'Suppose $\\lambda_1,\\ldots,\\lambda_n\\in\\mathbb C$ are linearly independent over $\\mathbb Q$ and each $e^{\\lambda_j}$ is algebraic. Must $P(\\lambda_1,\\ldots,\\lambda_n)\\ne 0$ for every nonzero $P\\in\\mathbb Q[X_1,\\ldots,X_n]$? All logarithm values are allowed, not just principal values.',
    },
    known: {
      zh: 'Baker 定理给出这些对数在代数数域上的线性无关性。对两个对数，这也排除了齐次多项式关系，因为二元齐次多项式在代数闭包上分解为一次因子。',
      en: 'Baker’s theorem gives linear independence over the algebraic numbers. For two logarithms this also excludes homogeneous polynomial relations, since binary forms split into linear factors over the algebraic closure.',
    },
    gap: {
      zh: '即便取实对数 $\\log 2$ 和 $\\log 3$，排除齐次关系也不能排除不同次数的项相互抵消。',
      en: 'Even for the real logarithms $\\log 2$ and $\\log 3$, ruling out homogeneous relations leaves open cancellation between terms of different degrees.',
    },
    direction: {
      zh: '考察以这些对数的有理线性组合为元素的矩阵。将形式变量代入得到的秩与代入实际对数后的秩比较，先研究二阶行列式。',
      en: 'Consider matrices of rational linear combinations of the logarithms. Compare the rank in formal variables with the rank after evaluation at actual logarithms, starting with two-by-two determinants.',
    },
    source: surveySource,
    references: [fourSource],
    timeline: [
      {
        ...survey,
        summary: {
          zh: '猜想 3.3 针对指数值均为代数数的输入。Waldschmidt 还介绍了 Roy 的等价表述，用代数簇包含的线性子空间描述簇上的对数点。',
          en: 'Conjecture 3.3 treats inputs with algebraic exponentials. Waldschmidt also gives Roy’s equivalent description of logarithm points on a variety in terms of linear subspaces contained in it.',
        },
      },
    ],
  },
  {
    id: 'four-exponentials',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: '四指数猜想', en: 'Four exponentials conjecture' },
    parent: {
      id: 'logarithm-independence',
      kind: 'weaker',
      explanation: {
        zh: '若四个指数值均为代数数，从四个乘积中选出其有理线性张成空间的一组基，把乘积写成基上的线性型 $L_{ij}$。基的代数独立性迫使 $L_{11}L_{22}=L_{12}L_{21}$ 成为多项式恒等式。唯一分解迫使 $L_{11}$ 与 $L_{12}$ 或 $L_{21}$ 成有理比例，与两组线性无关性矛盾。',
        en: 'If all four exponentials are algebraic, choose a basis of the rational span from the four products and write the products as linear forms $L_{ij}$ in that basis. Algebraic independence makes $L_{11}L_{22}=L_{12}L_{21}$ a polynomial identity. Unique factorization forces $L_{11}$ to be rationally proportional to $L_{12}$ or $L_{21}$, contradicting one of the independence assumptions.',
      },
    },
    statement: {
      zh: '设复数 $x_1,x_2$ 在 $\\mathbb Q$ 上线性无关，$y_1,y_2$ 也在 $\\mathbb Q$ 上线性无关。四个数 $\\exp(x_i y_j)$（$1\\le i,j\\le 2$）中是否至少有一个超越数？不要求四个乘积线性无关。',
      en: 'Suppose $x_1,x_2$ are complex numbers linearly independent over $\\mathbb Q$, and so are $y_1,y_2$. Must at least one of the four numbers $\\exp(x_i y_j)$ for $1\\le i,j\\le 2$ be transcendental? The four products need not be linearly independent.',
    },
    known: {
      zh: '六指数定理处理 $2\\times 3$ 的情形：若 $y_1,y_2,y_3$ 在 $\\mathbb Q$ 上线性无关，六个指数值中至少一个超越。这个值可能只出现在第三列。',
      en: 'The six exponentials theorem handles a $2\\times 3$ array: if $y_1,y_2,y_3$ are linearly independent over $\\mathbb Q$, at least one of the six values is transcendental. It could lie in the third column alone.',
    },
    gap: {
      zh: '反例将给出一个复秩为一的二阶矩阵，元素均为代数数的对数，两行在有理数域上线性无关，两列也如此。怎样排除这样的秩下降？',
      en: 'A counterexample would be a complex rank-one matrix of logarithms of algebraic numbers with rows independent over the rationals and columns likewise independent. What rules out this rank drop?',
    },
    direction: {
      zh: '取 $x_1=1$、$x_2=t$，列参数为 $\\log 2,\\log 3$。研究实数 $t$ 使 $2^t$ 和 $3^t$ 同时为代数数时能否必为有理数。Gelfond–Schneider 定理已排除代数无理数 $t$。',
      en: 'Take $x_1=1$, $x_2=t$ and column parameters $\\log 2,\\log 3$. If $t$ is real and both $2^t$ and $3^t$ are algebraic, must $t$ be rational? Gelfond–Schneider already excludes algebraic irrational $t$.',
    },
    source: surveySource,
    references: [
      fourSource,
      {
        title: 'L. A. Butler · A Diophantine approach to the three and four exponentials conjectures',
        url: 'https://doi.org/10.1007/s11139-015-9728-2',
      },
    ],
    timeline: [
      {
        ...survey,
        summary: {
          zh: '猜想 3.7 等价于对数矩阵的满秩命题。这里要求行与列分别在有理数域上线性无关，而结论中的秩取在复数域上。',
          en: 'Conjecture 3.7 is equivalent to a full-rank statement for a matrix of logarithms. The hypotheses concern independence of rows and of columns over the rationals, but rank in the conclusion is over the complex numbers.',
        },
      },
    ],
  },
  {
    id: 'e-pi-independence',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'e 与 π 的代数独立性', en: 'Algebraic independence of e and π' },
    parent: {
      id: 'schanuel',
      kind: 'special',
      explanation: {
        zh: '取在有理数域上线性无关的 $1,i\\pi$，指数值为 $e,-1$。添入代数数 $i$ 不改变超越次数，所以 $\\mathbb Q(e,\\pi)$ 的超越次数至少为二。',
        en: 'Use the rationally independent inputs $1,i\\pi$, with exponentials $e,-1$. Adjoining the algebraic number $i$ preserves transcendence degree, so $\\mathbb Q(e,\\pi)$ has transcendence degree at least two.',
      },
    },
    statement: {
      zh: '对每个非零的二元有理系数多项式 $P\\in\\mathbb Q[X,Y]$，是否总有 $P(e,\\pi)\\ne 0$？等价地，$e$ 是否在 $\\mathbb Q(\\pi)$ 上超越？',
      en: 'Does $P(e,\\pi)\\ne 0$ hold for every nonzero $P\\in\\mathbb Q[X,Y]$? Equivalently, is $e$ transcendental over $\\mathbb Q(\\pi)$?',
    },
    known: {
      zh: '$e$ 与 $\\pi$ 各自超越。Nesterenko 证明了 $\\pi$ 与 $e^\\pi$ 代数独立。将指数值 $e^\\pi$ 换成底数 $e$ 并非代数代换。',
      en: 'Both $e$ and $\\pi$ are transcendental. Nesterenko proved algebraic independence of $\\pi$ and $e^\\pi$. Replacing the exponential value $e^\\pi$ by its base $e$ is not an algebraic substitution.',
    },
    gap: {
      zh: '各自超越只排除了单变量关系。即使只问 $e+\\pi$ 是否超越，也需要排除一族同时含有两个变量的关系。',
      en: 'Individual transcendence excludes only univariate relations. Even transcendence of $e+\\pi$ requires excluding a family of relations in both variables.',
    },
    direction: {
      zh: '先将关系限制为 $A(\\pi)e+B(\\pi)=0$，其中 $A,B$ 为有理系数多项式且 $A\\ne 0$。这对应于排除 $e\\in\\mathbb Q(\\pi)$，与排除任意次数的代数关系尚有差距。',
      en: 'First restrict to $A(\\pi)e+B(\\pi)=0$ with rational polynomials $A,B$ and $A\\ne 0$. This asks only to rule out $e\\in\\mathbb Q(\\pi)$, short of excluding algebraic relations of arbitrary degree.',
    },
    source: kirbySource,
    references: [surveySource],
    timeline: [constants],
  },
  {
    id: 'e-pi-sum',
    field: 'irrationality',
    checked: '2026-12-15',
    title: { zh: 'e + π 的超越性', en: 'Transcendence of e + π' },
    parent: {
      id: 'e-pi-independence',
      kind: 'weaker',
      explanation: {
        zh: '若和为代数数，取它的最小多项式 $m$。则 $m(X+Y)$ 在 $(e,\\pi)$ 处为零，且令 $Y=0$ 可知它不是零多项式。',
        en: 'If the sum were algebraic with minimal polynomial $m$, then $m(X+Y)$ would vanish at $(e,\\pi)$. Setting $Y=0$ shows that this polynomial is nonzero.',
      },
    },
    statement: {
      zh: '实数 $e+\\pi$ 是否超越？也就是说，能否排除任意代数数 $\\alpha$ 满足 $e=\\alpha-\\pi$？',
      en: 'Is the real number $e+\\pi$ transcendental? In other words, can one rule out $e=\\alpha-\\pi$ for every algebraic number $\\alpha$?',
    },
    known: {
      zh: '和 $s=e+\\pi$ 与积 $p=e\\pi$ 中至少一个超越。否则 $e$ 与 $\\pi$ 都是代数系数方程 $T^2-sT+p=0$ 的根，矛盾。',
      en: 'At least one of the sum $s=e+\\pi$ and the product $p=e\\pi$ is transcendental. Otherwise $e$ and $\\pi$ would be roots of $T^2-sT+p=0$ with algebraic coefficients, a contradiction.',
    },
    gap: {
      zh: '这一论证允许和为代数数而积为超越数。乘积 $e\\pi$ 和指数值 $e^\\pi$ 是不同的数，后者的超越性不能排除这种可能。',
      en: 'The argument allows an algebraic sum and a transcendental product. The product $e\\pi$ differs from the power $e^\\pi$, whose transcendence cannot exclude this possibility.',
    },
    direction: {
      zh: '先固定次数上界 $d$，尝试对次数不超过 $d$ 的代数数 $\\alpha$，按高度给出 $|e+\\pi-\\alpha|$ 的正下界。$d=1$ 只涉及无理性。',
      en: 'Fix a degree bound $d$ and seek a positive lower bound for $|e+\\pi-\\alpha|$ in terms of height for algebraic $\\alpha$ of degree at most $d$. The case $d=1$ addresses only irrationality.',
    },
    source: surveySource,
    references: [kirbySource],
  },
];

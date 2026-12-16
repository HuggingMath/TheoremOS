import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const taylor = {
  arxiv: 'math/0212403',
  posted: '2002-12',
  authors: 'R. Taylor',
  status: 'archive',
  kind: 'formulation',
} as const;
const geometry = {
  title: 'R. Taylor · Galois representations, Conjecture 1.1 (Fontaine–Mazur)',
  url: 'https://arxiv.org/pdf/math/0212403',
};
const automorphy = {
  title: 'R. Taylor · Galois representations, Conjecture 3.4',
  url: paperLink(taylor),
};
const potential: Milestone = {
  arxiv: '1010.2561',
  posted: '2010-10',
  authors: 'Barnet-Lamb, Gee, Geraghty & Taylor',
  status: 'archive',
  kind: 'weaker',
  summary: {
    zh: '定理 C 取全实域 $F$ 和几乎处处不分歧的连续 $n$ 维表示，要求 $\\ell\\ge 2(n+1)$，辛相似乘子全奇或正交相似乘子全偶，在 $\\ell$ 上方各处潜在可对角化、各嵌入的 Hodge–Tate 权互异，且剩余表示限制到 $G_{F(\\zeta_\\ell)}$ 后仍不可约。结论是在某个有限全实 Galois 扩张上自守，未给出原域上的下降。',
    en: 'Theorem C takes a continuous, almost everywhere unramified $n$-dimensional representation over a totally real field $F$. It requires $\\ell\\ge 2(n+1)$, a totally odd symplectic or totally even orthogonal multiplier, potential diagonalizability above $\\ell$, distinct Hodge–Tate weights at each embedding and residual irreducibility on $G_{F(\\zeta_\\ell)}$. Automorphy holds over some finite totally real Galois extension, without descent to the original field.',
  },
};
const potentialSource = {
  title: 'Barnet-Lamb, Gee, Geraghty & Taylor · Potential automorphy and change of weight, Theorems A and C',
  url: paperLink(potential),
};
const newtonThorne = { authors: 'J. Newton & J. A. Thorne', status: 'archive', kind: 'special' } as const;
const restrictedLevel: Milestone = {
  ...newtonThorne,
  arxiv: '1912.11261',
  posted: '2019-12',
  summary: {
    zh: '对一级全纯尖点 Hecke 本征形式，作者证明所有正整数次对称幂提升的自守性。一级约束有限处的分歧，全纯性则限制无穷处的表示。',
    en: 'All positive symmetric powers of a level-one holomorphic cuspidal Hecke eigenform are automorphic. Level one constrains the finite places; holomorphy restricts the representation at infinity.',
  },
};
const unrestrictedLevel: Milestone = {
  ...newtonThorne,
  arxiv: '2009.07180',
  posted: '2020-09',
  summary: {
    zh: '定理 A 对 $\\mathbb Q$ 上非 CM、正则代数的尖点表示证明所有正整数次对称幂提升都是正则代数尖点表示，允许有限处出现超尖点分量。这个推广没有去掉无穷处的正则代数条件。',
    en: 'For non-CM regular algebraic cuspidal representations over $\\mathbb Q$, Theorem A gives regular algebraic cuspidal lifts for all positive symmetric powers, allowing supercuspidal finite components. The regular algebraic hypothesis at infinity remains.',
  },
};
const powers = {
  title: 'Newton & Thorne · Symmetric power functoriality for holomorphic modular forms, II, §1 and Theorem A',
  url: paperLink(unrestrictedLevel),
};
const earlierPowers = {
  title: 'Newton & Thorne · Symmetric power functoriality for holomorphic modular forms, Introduction and Theorem A',
  url: paperLink(restrictedLevel),
};

export const langlandsProblems: OpenProblem[] = [
  {
    id: 'fontaine-mazur',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: 'Fontaine–Mazur 猜想：Galois 表示的几何来源',
      en: 'Fontaine–Mazur: geometric origin of Galois representations',
    },
    statement: {
      zh: '设 $\\ell$ 为素数，$G_{\\mathbb Q}=\\operatorname{Gal}(\\overline{\\mathbb Q}/\\mathbb Q)$。设 $V$ 是 $G_{\\mathbb Q}$ 的连续、不可约、有限维 $\\overline{\\mathbb Q}_\\ell$ 表示，在有限多个素数之外不分歧，在 $\\ell$ 处为 de Rham。是否存在光滑射影簇 $X/\\mathbb Q$ 和整数 $i\\ge 0, j\\in\\mathbb Z$，使 $V$ 同构于下列 étale 上同调的一个 $G_{\\mathbb Q}$ 子商？\n$$H^i_{\\mathrm{\\acute et}}(X_{\\overline{\\mathbb Q}},\\overline{\\mathbb Q}_\\ell)(j)$$\n这里 $(j)$ 表示 Tate 扭转。',
      en: 'Fix a prime $\\ell$ and put $G_{\\mathbb Q}=\\operatorname{Gal}(\\overline{\\mathbb Q}/\\mathbb Q)$. Let $V$ be a continuous irreducible finite-dimensional $\\overline{\\mathbb Q}_\\ell$-representation of $G_{\\mathbb Q}$, unramified outside finitely many primes and de Rham at $\\ell$. Do there exist a smooth projective variety $X/\\mathbb Q$ and integers $i\\ge 0, j\\in\\mathbb Z$ such that $V$ is a $G_{\\mathbb Q}$-subquotient of the Tate twist\n$$H^i_{\\mathrm{\\acute et}}(X_{\\overline{\\mathbb Q}},\\overline{\\mathbb Q}_\\ell)(j)\\,?$$',
    },
    known: {
      zh: '一维情形可由类域论处理。若像有限，取核对应的有限 Galois 扩张 $K/\\mathbb Q$，则 $\\operatorname{Spec}K$ 的几何零次上同调给出相应有限群的正则表示，包含每个不可约表示。',
      en: 'Class field theory handles dimension one. For finite image, take the finite Galois extension $K/\\mathbb Q$ cut out by the kernel. Geometric degree-zero cohomology of $\\operatorname{Spec}K$ affords the regular representation of the finite group and contains every irreducible constituent.',
    },
    gap: {
      zh: '对无限像表示，如何从有限分歧和局部 de Rham 条件构造定义在 $\\mathbb Q$ 上的几何实现？',
      en: 'For infinite image, how can finite ramification and a local de Rham condition produce a geometric realization over $\\mathbb Q$?',
    },
    direction: {
      zh: '固定 Hodge–Tate 权多重集，先用好素数处 Frobenius 特征值的纯性约束候选的 $i-2j$，再寻找能切出该子商的代数对应。',
      en: 'Fix the Hodge–Tate multiset. Use the purity required of Frobenius eigenvalues at good primes to constrain $i-2j$, then look for algebraic correspondences isolating the desired subquotient.',
    },
    source: geometry,
    references: [potentialSource],
    timeline: [
      {
        ...taylor,
        summary: {
          zh: '猜想 1.1 只要求在允许 Tate 扭转后成为子商，不要求整个上同调群不可约，也不预设存在跨素数的相容系统。',
          en: 'Conjecture 1.1 asks for a subquotient up to Tate twist. It neither requires the full cohomology group to be irreducible nor assumes a compatible system across primes.',
        },
      },
    ],
  },
  {
    id: 'galois-automorphy',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: 'Galois 表示在有理数域上的弱自守性',
      en: 'Weak automorphy of Galois representations over the rationals',
    },
    statement: {
      zh: '设 $\\rho:G_{\\mathbb Q}\\to\\mathrm{GL}_n(\\overline{\\mathbb Q}_\\ell)$ 是绝对 Galois 群的连续不可约表示，在有限多个素数之外不分歧，在 $\\ell$ 处为 de Rham。给定域同构 $\\iota:\\overline{\\mathbb Q}_\\ell\\simeq\\mathbb C$，是否存在 $\\mathrm{GL}_n(\\mathbb A_{\\mathbb Q})$ 的尖点自守表示 $\\pi$（允许模特征的幂扭转），使几乎所有素数 $p\\ne\\ell$ 处双方不分歧且\n$$\\det(1-T A_p(\\pi))=\\iota\\det(1-T\\rho(\\mathrm{Frob}_p))\\,?$$\n取几何 Frobenius，Satake 参数按标准局部因子 $L_p(s,\\pi)=\\det(1-p^{-s}A_p(\\pi))^{-1}$ 归一化。',
      en: 'Let $\\rho:G_{\\mathbb Q}\\to\\mathrm{GL}_n(\\overline{\\mathbb Q}_\\ell)$ be a continuous irreducible representation of the absolute Galois group, unramified outside finitely many primes and de Rham at $\\ell$. For each field isomorphism $\\iota:\\overline{\\mathbb Q}_\\ell\\simeq\\mathbb C$, is there a cuspidal automorphic $\\pi$ on $\\mathrm{GL}_n(\\mathbb A_{\\mathbb Q})$, allowing norm twists, such that at almost all primes $p\\ne\\ell$ both sides are unramified and\n$$\\det(1-T A_p(\\pi))=\\iota\\det(1-T\\rho(\\mathrm{Frob}_p))\\,?$$\nUse geometric Frobenius and normalize the Satake parameter by $L_p(s,\\pi)=\\det(1-p^{-s}A_p(\\pi))^{-1}$.',
    },
    known: {
      zh: '一维情形由类域论给出。某些正则、极化的相容系统在扩域后已知自守。单个表示不附带这样的系统，且在扩域上匹配并不完成下降。',
      en: 'Class field theory gives dimension one. Certain regular polarized compatible systems become automorphic after extension. A single representation comes with no such system, and matching after extension leaves a descent problem.',
    },
    gap: {
      zh: '能否直接在 $\\mathbb Q$ 上实现几乎处处匹配，而不附加 Hodge–Tate 权互异或本质自对偶的假设？',
      en: 'Can one match almost everywhere over $\\mathbb Q$ itself without imposing distinct Hodge–Tate weights or essential self-duality?',
    },
    direction: {
      zh: '若已在有限 Galois 扩张上构造提升，先比较各共轭表示的好素数参数，再区分共轭不变性与存在原域上的下降。',
      en: 'Given a lift over a finite Galois extension, compare the good local parameters of its conjugates. Separate invariance under conjugation from the existence of descent to the original field.',
    },
    source: automorphy,
    references: [potentialSource],
    timeline: [
      {
        ...taylor,
        summary: {
          zh: '猜想 3.4 对指定的局部数据提出整体尖点自守性。这里仅取其几乎处处不分歧匹配的推论，不要求指定坏素数或无穷处的局部分量。',
          en: 'Conjecture 3.4 predicts cuspidal automorphy for prescribed local data. This question retains only the consequence at almost all unramified places, without prescribing bad or archimedean components.',
        },
      },
      potential,
    ],
  },
  {
    id: 'artin-automorphy',
    field: 'arithmetic',
    checked: '2026-12-15',
    title: {
      zh: 'Artin 表示的自守性：几乎处处匹配',
      en: 'Automorphy of Artin representations: matching almost everywhere',
    },
    parent: {
      id: 'galois-automorphy',
      kind: 'special',
      explanation: {
        zh: '有限像表示经有限扩张变平凡，因而在 $\\ell$ 处为 de Rham，Hodge–Tate 权全为零。有限数域扩张只有有限多个分歧素数。将复表示沿 $\\iota^{-1}$ 搬到 $\\ell$ 进系数即可应用主命题。',
        en: 'Finite image becomes trivial over a finite extension, hence is de Rham at $\\ell$ with all Hodge–Tate weights zero. Only finitely many primes ramify. Transport the complex representation via $\\iota^{-1}$ to apply the parent assertion.',
      },
    },
    statement: {
      zh: '对任意有限 Galois 扩张 $K/\\mathbb Q$ 和不可约表示 $r:\\operatorname{Gal}(K/\\mathbb Q)\\to\\mathrm{GL}_n(\\mathbb C)$，是否存在 $\\mathrm{GL}_n(\\mathbb A_{\\mathbb Q})$ 的尖点自守表示 $\\pi$，使几乎所有不分歧素数 $p$ 处\n$$L_p(s,\\pi)=\\det(1-p^{-s}r(\\mathrm{Frob}_p))^{-1}\\,?$$\n取几何 Frobenius。这里不要求逐一确定分歧处的局部因子。',
      en: 'Given any finite Galois extension $K/\\mathbb Q$ and irreducible representation $r:\\operatorname{Gal}(K/\\mathbb Q)\\to\\mathrm{GL}_n(\\mathbb C)$, is there a cuspidal automorphic representation $\\pi$ of $\\mathrm{GL}_n(\\mathbb A_{\\mathbb Q})$ with\n$$L_p(s,\\pi)=\\det(1-p^{-s}r(\\mathrm{Frob}_p))^{-1}$$\nat almost all unramified primes $p$? Use geometric Frobenius. No local factors at ramified places are prescribed here.',
    },
    known: {
      zh: '一维表示对应有限阶 Hecke 特征。任意有限像表示都有零次上同调实现，因此找到几何来源本身并未解决高维自守性问题。',
      en: 'One-dimensional representations correspond to finite-order Hecke characters. All finite-image representations have degree-zero cohomological realizations, so finding their geometric origin still leaves higher-dimensional automorphy to prove.',
    },
    gap: {
      zh: '对非可解 Galois 群的一般不可约表示，如何构造一个尖点表示，而不只是把 Artin $L$ 函数写成若干 Hecke $L$ 函数的商？',
      en: 'For general irreducibles of nonsolvable Galois groups, how can one construct a cuspidal representation rather than a quotient of products of Hecke $L$-functions?',
    },
    direction: {
      zh: '选定有限群及其一个本原不可约特征标，逐个共轭类列出所需的局部多项式，考察哪些扭曲的解析性质足以应用逆定理。',
      en: 'Fix a finite group and a primitive irreducible character. Tabulate the required local polynomials by conjugacy class and identify the analytic properties of twists needed for a converse theorem.',
    },
    source: automorphy,
    references: [geometry],
  },
  {
    id: 'symmetric-power-functoriality',
    field: 'representation',
    checked: '2026-12-15',
    title: { zh: '数域上 GL₂ 的对称幂函子性', en: 'Symmetric power functoriality for GL₂ over number fields' },
    statement: {
      zh: '对任意数域 $F$、$\\mathrm{GL}_2(\\mathbb A_F)$ 的尖点自守表示 $\\pi$ 和整数 $m\\ge1$，是否存在 $\\mathrm{GL}_{m+1}(\\mathbb A_F)$ 的自守表示 $\\Pi$，使每个地方 $v$ 的局部 Langlands 参数满足\n$$\\phi_{\\Pi_v}\\simeq\\operatorname{Sym}^m\\circ\\phi_{\\pi_v}\\,?$$\n这里取标准二维表示的第 $m$ 次对称幂，包括分歧处和无穷处，不要求 $\\Pi$ 总是尖点表示。',
      en: 'For each number field $F$, cuspidal automorphic $\\pi$ on $\\mathrm{GL}_2(\\mathbb A_F)$ and integer $m\\ge1$, does an automorphic $\\Pi$ on $\\mathrm{GL}_{m+1}(\\mathbb A_F)$ exist with local Langlands parameters\n$$\\phi_{\\Pi_v}\\simeq\\operatorname{Sym}^m\\circ\\phi_{\\pi_v}$$\nat every place $v$? Take the symmetric power of the standard two-dimensional representation, including ramified and archimedean places. The lift need not always be cuspidal.',
    },
    known: {
      zh: 'Newton–Thorne 证明了 $F=\\mathbb Q$ 且 $\\pi$ 为非 CM 正则代数尖点表示时的全部次数。CM 情形的提升也已知，但可能分解。',
      en: 'Newton and Thorne prove all degrees for non-CM regular algebraic cuspidal $\\pi$ over $\\mathbb Q$. CM lifts are also known but may decompose.',
    },
    gap: {
      zh: '当无穷处不满足正则代数条件时，如何把任意次数的局部对称幂同时实现为一个整体自守表示？',
      en: 'Without regular algebraicity at infinity, how can one simultaneously realize local symmetric powers of arbitrary degree in a global automorphic representation?',
    },
    direction: {
      zh: '对固定次数，先比较候选提升与局部参数给出的扭曲因子，再把几乎处处匹配与分歧处的局部相容性分开检验。',
      en: 'Fix the degree and compare twisted factors of candidate lifts with those from local parameters. Treat matching almost everywhere separately from compatibility at ramified places.',
    },
    source: powers,
    references: [earlierPowers],
    timeline: [restrictedLevel, unrestrictedLevel],
  },
  {
    id: 'maass-symmetric-powers',
    field: 'representation',
    checked: '2026-12-15',
    title: { zh: '一级 Maass 尖点形式的对称幂提升', en: 'Symmetric powers of level-one Maass cusp forms' },
    parent: {
      id: 'symmetric-power-functoriality',
      kind: 'special',
      explanation: {
        zh: '令 $F=\\mathbb Q$，限制到一级、权零、无穷处谱参数为非零实数的 Hecke–Maass 尖点形式。所有有限处都不分歧，对角参数的对称幂恰给出下列单项式。无穷处的匹配要求仍然保留。',
        en: 'Take $F=\\mathbb Q$ and restrict to weight-zero level-one Hecke–Maass cusp forms with nonzero real spectral parameter. Every finite place is unramified, so the symmetric power gives the displayed monomials. Matching at infinity is still required.',
      },
    },
    statement: {
      zh: '令 $f$ 为 $\\mathrm{SL}_2(\\mathbb Z)$ 的权零 Hecke–Maass 尖点形式，Laplace 特征值为 $1/4+t^2$，$t>0$。取酉归一化的自守表示 $\\pi_f$，记其在 $p$ 处的 Satake 参数为 $\\{\\alpha_p,\\beta_p\\}$，$\\alpha_p\\beta_p=1$。对每个整数 $m\\ge5$，是否有 $\\mathrm{GL}_{m+1}(\\mathbb A_{\\mathbb Q})$ 的自守表示，在每个素数 $p$ 处不分歧且参数多重集为\n$$\\{\\alpha_p^{m-j}\\beta_p^j:0\\le j\\le m\\},$$\n在无穷处的参数为 $\\operatorname{Sym}^m\\circ\\phi_{\\pi_{f,\\infty}}$？',
      en: 'Let $f$ be a weight-zero Hecke–Maass cusp form for $\\mathrm{SL}_2(\\mathbb Z)$ with Laplace eigenvalue $1/4+t^2$, $t>0$. Write $\\{\\alpha_p,\\beta_p\\}$ for the Satake parameters of its unitarily normalized representation $\\pi_f$, so $\\alpha_p\\beta_p=1$. For every integer $m\\ge5$, is there an automorphic representation of $\\mathrm{GL}_{m+1}(\\mathbb A_{\\mathbb Q})$ unramified at every prime $p$ with parameter multiset\n$$\\{\\alpha_p^{m-j}\\beta_p^j:0\\le j\\le m\\},$$\nand with parameter $\\operatorname{Sym}^m\\circ\\phi_{\\pi_{f,\\infty}}$ at infinity?',
    },
    known: {
      zh: '二、三、四次对称幂分别有 Gelbart–Jacquet、Kim–Shahidi 和 Kim 的提升结果。这里无穷处是谱参数为 $t$ 的主系列，一级全纯形式的全次数定理不适用。',
      en: 'Lifts in degrees two, three and four are due to Gelbart–Jacquet, Kim–Shahidi and Kim, respectively. The archimedean component here is a principal series with spectral parameter $t$, outside the all-degree theorem for level-one holomorphic forms.',
    },
    gap: {
      zh: '即使有限处都不分歧，如何在保留无穷处主系列参数的同时得到任意高次的整体提升？',
      en: 'Even without finite ramification, how can one produce global lifts of arbitrarily high degree while retaining the prescribed principal-series data at infinity?',
    },
    direction: {
      zh: '以 $m=5$ 为例，利用 $\\operatorname{Sym}^4\\otimes\\operatorname{Sym}^1$ 的局部分解剥离已知三次因子，分析扭曲后商函数可能出现的极点。局部相除本身不给出自守性。',
      en: 'For $m=5$, use the local decomposition of $\\operatorname{Sym}^4\\otimes\\operatorname{Sym}^1$ to remove the known cubic factor and analyze possible poles of the twisted quotients. Local division alone does not give automorphy.',
    },
    source: powers,
    references: [earlierPowers],
  },
];

import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const smallBlowups: Milestone = {
  arxiv: '2601.21958',
  posted: '2026-01',
  authors: 'C. J. Jacob & R. Sebastian',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: '预印本在 $r\\le e+5$ 时验证猜想 1.4(b)：负整曲线要么是负截面的严格变换，要么是光滑有理的 $(-1)$ 曲线。',
    en: 'For $r\\le e+5$ the preprint establishes Conjecture 1.4(b): an integral negative curve is either the strict transform of the negative section or a smooth rational $(-1)$-curve.',
  },
};

export const ruledSource = {
  title: 'Jacob & Sebastian · Linear systems on blow-ups of Hirzebruch surfaces',
  url: paperLink(smallBlowups),
};
const ruledCurves = {
  title: 'Jacob, Khan & Sebastian · Seshadri constants and negative curves on blowups of ruled surfaces',
  url: 'https://arxiv.org/abs/2501.05065',
};
const setup = {
  zh: '取整数 $e\\ge2$ 和 $r\\ge e+6$。将复 Hirzebruch 曲面 $\\mathbb F_e$ 在 $r$ 个非常一般点吹起，记所得曲面为 $X$，负截面的严格变换为 $S$。',
  en: 'For integers $e\\ge2$ and $r\\ge e+6$, let $X$ be the blowup of the complex Hirzebruch surface $\\mathbb F_e$ at $r$ very general points. Write $S$ for the strict transform of the negative section. ',
};

export const hirzebruchProblems: OpenProblem[] = [
  {
    id: 'hirzebruch-curves',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: 'Hirzebruch 曲面吹起上的负曲线分类', en: 'Classifying negative curves on Hirzebruch blowups' },
    statement: {
      zh: setup.zh + '对每条满足 $C^2<0$ 的整曲线 $C\\ne S$，是否必有 $C^2=-1$ 且 $C\\cong\\mathbb P^1$？',
      en:
        setup.en + 'Must every integral curve $C\\ne S$ with $C^2<0$ satisfy both $C^2=-1$ and $C\\cong\\mathbb P^1$?',
    },
    known: {
      zh: '各吹起中心避开负截面且位于不同纤维。例外曲线和经过一个中心的纤维的严格变换都是 $(-1)$ 曲线，而 $S^2=-e$。',
      en: 'The centers avoid the negative section and lie on distinct fibers. Exceptional curves and strict transforms of fibers through a center are $(-1)$-curves, whereas $S^2=-e$.',
    },
    gap: {
      zh: '还要控制支配底曲线的多截面。即使排除了自交数小于 $-1$ 的其他曲线，仍须证明自交为 $-1$ 的整曲线算术亏格为零。',
      en: 'Multisections dominating the base remain to be controlled. Even excluding other curves of square below $-1$ would leave the arithmetic genus of curves of square $-1$ to determine.',
    },
    direction: {
      zh: '设 $F$ 为一般纤维。按覆盖次数 $a=C\\cdot F$ 分层，比较伴随公式和各中心的重数约束。先研究 $a=2$ 时分支点与奇点对亏格的贡献。',
      en: 'Stratify by the degree $a=C\\cdot F$ over the base, with $F$ a general fiber. Compare adjunction with multiplicity constraints, starting with ramification and singularities in degree two.',
    },
    source: ruledSource,
    references: [ruledCurves],
    timeline: [smallBlowups],
    parent: {
      id: 'hirzebruch-sharp',
      kind: 'stronger',
      explanation: {
        zh: '分类若成立，除 $S$ 外的负曲线自交都为 $-1$。因 $e\\ge2$ 且 $S^2=-e$，最小值就是 $-e$。',
        en: 'Under the classification, all negative curves except $S$ have square $-1$. As $e\\ge2$ and $S^2=-e$, the minimum is $-e$.',
      },
    },
  },
  {
    id: 'hirzebruch-sharp',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: '负截面是否实现最小自交数', en: 'The negative section minimizes self-intersection' },
    statement: {
      zh: setup.zh + '是否每条整曲线 $C\\subset X$ 都满足 $C^2\\ge-e$？',
      en: setup.en + 'Is $C^2\\ge-e$ for every integral curve $C\\subset X$?',
    },
    known: {
      zh: '负截面达到 $-e$。记 $F$ 为一般纤维，$E_i$ 为例外曲线。若严格变换的类为 $aS+bF-\\sum_i m_iE_i$，则\n$$C^2=2ab-ea^2-\\sum_i m_i^2.$$',
      en: 'The negative section attains $-e$. With $F$ a general fiber and $E_i$ the exceptional curves, a strict transform of class $aS+bF-\\sum_i m_iE_i$ has\n$$C^2=2ab-ea^2-\\sum_i m_i^2.$$',
    },
    gap: {
      zh: '对不同于负截面和纤维的严格变换，与负截面及穿过各中心的纤维相交给出 $b\\ge ea$ 和 $m_i\\le a$，仍不足以在点数很大时控制平方和。',
      en: 'For strict transforms other than the section and fibers, intersections with the section and the fibers through the centers give $b\\ge ea$ and $m_i\\le a$. These inequalities alone do not control the sum of squares for large $r$.',
    },
    direction: {
      zh: '先令 $b=ea$，此时曲线与负截面不交。研究该线性系中多重点条件对 $\\sum_i m_i^2$ 的限制，再逐步放宽 $b-ea$。',
      en: 'Start with $b=ea$, when the curve is disjoint from the negative section. Study how the multiple-point conditions constrain $\\sum_i m_i^2$, then increase $b-ea$.',
    },
    source: ruledCurves,
    references: [ruledSource],
    parent: {
      id: 'hirzebruch-bounded',
      kind: 'stronger',
      explanation: {
        zh: '若负截面给出锐界，就能对每个这样的 $X$ 取 $b(X)=e$。',
        en: 'If the negative section gives the sharp bound, take $b(X)=e$ on each such surface.',
      },
    },
  },
  {
    id: 'hirzebruch-bounded',
    field: 'algebraic',
    checked: '2026-12-15',
    title: { zh: 'Hirzebruch 曲面吹起上的有界负性', en: 'Bounded negativity on Hirzebruch blowups' },
    statement: {
      zh: setup.zh + '固定 $X$ 后，能否找到常数 $b(X)$ 使全部整曲线都满足 $C^2\\ge-b(X)$？',
      en: setup.en + 'For each fixed $X$, does some constant $b(X)$ give $C^2\\ge-b(X)$ for every integral curve?',
    },
    known: {
      zh: '若曲线支配底曲线且不是 $S$，记它与一般纤维的交数为 $a$。吹起前的自交数至少为 $ea^2$，每个中心的重数至多为 $a$，故 $C^2\\ge(e-r)a^2$。',
      en: 'For a curve dominating the base other than $S$, write $a$ for its intersection with a general fiber. Before blowup its square is at least $ea^2$, and each multiplicity is at most $a$. Thus $C^2\\ge(e-r)a^2$.',
    },
    gap: {
      zh: '这个估计只控制固定覆盖次数的曲线。要构成反例，必须在同一个 $X$ 上同时有覆盖次数趋于无穷、自交数趋于负无穷。',
      en: 'This estimate only controls bounded covering degrees. A counterexample needs covering degrees tending to infinity and squares tending to negative infinity on the same surface.',
    },
    direction: {
      zh: '对每个候选曲线类，记录它与各条经过中心的纤维严格变换的交数 $a-m_i$。研究这些非负整数的分布是否迫使自交数有统一下界。',
      en: 'For each candidate class, record the intersections $a-m_i$ with the transformed fibers through the centers. Investigate whether the distribution of these nonnegative integers forces a uniform lower bound.',
    },
    source: ruledCurves,
    references: [ruledSource],
    parent: {
      id: 'negativity',
      kind: 'special',
      explanation: {
        zh: '在有限个互异点吹起 Hirzebruch 曲面仍得到光滑复射影曲面，可直接应用一般有界负性命题。',
        en: 'Blowing up distinct points on a Hirzebruch surface gives a smooth complex projective surface, so the general bounded negativity assertion applies.',
      },
    },
  },
  {
    id: 'hirzebruch-nef',
    field: 'algebraic',
    checked: '2026-12-15',
    title: {
      zh: 'Hirzebruch 曲面吹起上有效 nef 除子的上同调消失',
      en: 'Vanishing for effective nef divisors on Hirzebruch blowups',
    },
    statement: {
      zh:
        setup.zh +
        '若有效 Cartier 除子 $D$ 是 nef 的，即与每条整曲线的交数都非负，是否总有 $H^1(X,\\mathcal O_X(D))=0$？',
      en:
        setup.en +
        'If an effective Cartier divisor $D$ is nef, meaning it meets every integral curve nonnegatively, must $H^1(X,\\mathcal O_X(D))=0$?',
    },
    known: {
      zh: '一般纤维 $F$ 是 nef 的，且 $(K_X-D)\\cdot F=-2-D\\cdot F<0$。由 Serre 对偶有 $h^2(D)=0$。因此所问等价于 $h^0(D)=1+D\\cdot(D-K_X)/2$。',
      en: 'A general fiber $F$ is nef and $(K_X-D)\\cdot F=-2-D\\cdot F<0$. Serre duality gives $h^2(D)=0$. Thus the question asks whether $h^0(D)=1+D\\cdot(D-K_X)/2$.',
    },
    gap: {
      zh: 'nef 性约束交数，而消失结论要求线性系的实际维数符合 Riemann–Roch 预测。只知道负曲线的分类，还没有给出这一步。',
      en: 'Nefness constrains intersections. Vanishing requires the actual dimension of the system to agree with Riemann–Roch. Classifying negative curves alone supplies no such calculation.',
    },
    direction: {
      zh: '利用限制到一般纤维的正合列，比较 $D$ 与 $D-F$。先区分 $D-F$ 保持 nef 的情形和落在 nef 锥外的情形，再检查限制映射是否满射。',
      en: 'Use the restriction sequence on a general fiber to compare $D$ and $D-F$. Separate the cases where $D-F$ stays nef or leaves the nef cone, and examine surjectivity of the restriction map.',
    },
    source: ruledSource,
    references: [
      {
        title: 'M. Dumnicki · Special homogeneous linear systems on Hirzebruch surfaces',
        url: 'https://arxiv.org/abs/0907.3818',
      },
    ],
    timeline: [
      {
        ...smallBlowups,
        summary: {
          zh: '预印本在 $r\\le e+5$ 时验证猜想 1.4(a)：有效 nef 除子非特殊，即一阶上同调消失。',
          en: 'For $r\\le e+5$ the preprint verifies Conjecture 1.4(a): effective nef divisors are nonspecial, so their first cohomology vanishes.',
        },
      },
    ],
  },
];

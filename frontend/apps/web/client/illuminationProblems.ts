import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const fractional: Milestone = {
  arxiv: '2609.23913',
  posted: '2026-09',
  authors: 'Y. Gorodzha',
  status: 'preprint',
  kind: 'weaker',
  summary: {
    zh: '预印本给出分数照明数的锐界 $2^d$。对通常的照明数，作者用有限网上的贪心覆盖得到 $2^d(d\\log d+d\\log\\log d+O(d))$ 的渐近上界，仍有随维数增长的因子。',
    en: 'The preprint gives the sharp fractional illumination bound $2^d$. For ordinary illumination, a greedy cover of a finite net gives an asymptotic upper bound of $2^d(d\\log d+d\\log\\log d+O(d))$, still with a growing factor.',
  },
};

const threeDimensions: Milestone = {
  arxiv: '2611.32334',
  posted: '2026-11',
  authors: 'D. Aiger, S. Har-Peled & G. Žužić',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: '预印本定理 1.1 给出三维凸体的八份覆盖，八个副本共用一个缩放比 $0<\\lambda<1$。由覆盖与照明的等价性得到三维八方向上界。',
    en: 'Theorem 1.1 of the preprint gives a cover of any three-dimensional convex body by eight translates of a common smaller copy with $0<\\lambda<1$. The covering equivalence gives the eight-direction bound in dimension three.',
  },
};

const antipodal: Milestone = {
  arxiv: '2612.08811',
  posted: '2026-12',
  authors: 'S. Wu',
  status: 'preprint',
  kind: 'special',
  summary: {
    zh: '预印本考虑三维凸体中有五个两两对踵点的情形，即每一对都落在一对相对的平行支撑平面上。除平行六面体外，七个方向足够；立方体任取七个顶点的凸包达到七。',
    en: 'The preprint assumes five pairwise antipodal points in dimension three: each pair lies on opposite parallel supporting planes. Seven directions suffice unless the body is a parallelepiped. The convex hull of seven cube vertices needs seven.',
  },
};

const paired: Milestone = {
  arxiv: '2407.10314',
  posted: '2024-07',
  authors: 'W. R. Sun & B.-H. Vritsiou',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '对在任意坐标置换和独立变号下不变的实凸体，作者在所有维数用至多 $2^{d-1}$ 对相反方向完成照明。一般中心对称体只保证所有坐标同时变号时不变。',
    en: 'For real bodies invariant under coordinate permutations and independent sign changes, the authors obtain illumination by at most $2^{d-1}$ opposite pairs in every dimension. Central symmetry alone only guarantees invariance under simultaneous sign reversal.',
  },
};

const covering = {
  title: 'Aiger, Har-Peled & Žužić · Hadwiger’s Covering Conjecture in Three Dimensions',
  url: paperLink(threeDimensions),
};
const weights = {
  title: 'Gorodzha · Fractional illumination and the optimal exponential rate in Hadwiger’s covering conjecture',
  url: paperLink(fractional),
};
const symmetry = {
  title: 'Sun & Vritsiou · On the illumination of 1-symmetric convex bodies',
  url: paperLink(paired),
};
const definition = {
  zh: '方向 $u\\in S^{d-1}$ 照亮 $x\\in\\partial K$，指存在 $t>0$ 使 $x+tu\\in\\operatorname{int}K$。记照亮整个边界所需的最少方向数为 $I(K)$。',
  en: 'A direction $u\\in S^{d-1}$ illuminates $x\\in\\partial K$ if $x+tu\\in\\operatorname{int}K$ for some $t>0$. Let $I(K)$ be the fewest directions illuminating the entire boundary. ',
};

export const illuminationProblems: OpenProblem[] = [
  {
    id: 'illumination',
    field: 'convex',
    checked: '2026-12-15',
    title: { zh: 'Hadwiger 照明猜想：至多 2ᵈ 个方向', en: 'Hadwiger’s illumination conjecture: at most 2ᵈ directions' },
    statement: {
      zh:
        definition.zh +
        '对每个 $d\\ge 2$ 和每个有非空内部的紧凸集 $K\\subset\\mathbb R^d$，是否都有 $I(K)\\le 2^d$？等价地，能否用至多 $2^d$ 个正位似缩小副本覆盖 $K$？',
      en:
        definition.en +
        'For every $d\\ge 2$ and compact convex $K\\subset\\mathbb R^d$ with nonempty interior, is $I(K)\\le 2^d$? Equivalently, can at most $2^d$ smaller positive homothets of $K$ cover it?',
    },
    known: {
      zh: '在立方体的每个顶点，照明方向的每个坐标都必须指向内部。不同顶点要求不同的符号组合，故 $2^d$ 不可再降。',
      en: 'At each cube vertex every coordinate of an illuminating direction must point inward. Distinct vertices require distinct sign patterns, so the bound cannot be lowered.',
    },
    gap: {
      zh: '分数照明允许在球面分配质量，使每个边界点的可用方向集获得至少一个单位的质量。总质量的上界不能直接控制选取的方向个数。',
      en: 'Fractional illumination distributes mass on the sphere so that the usable directions at each boundary point receive mass at least one. A bound on total mass does not directly bound the number of directions selected.',
    },
    direction: {
      zh: '研究边界点的内向方向集形成的球面覆盖问题。尝试利用这些集合来自同一凸体的法锥这一约束，控制从分数覆盖到整数覆盖的损失。',
      en: 'Study the hitting problem for the sets of inward directions. Use the constraint that their defining normal cones come from a single convex body to control the loss in passing from fractional to integral covers.',
    },
    source: covering,
    references: [weights],
    timeline: [fractional, threeDimensions],
  },
  {
    id: 'illumination-sharp',
    field: 'convex',
    checked: '2026-12-15',
    title: {
      zh: '照明数等号猜想：只有平行多面体达到上界',
      en: 'Sharp illumination: only parallelotopes attain the bound',
    },
    statement: {
      zh:
        definition.zh +
        '对每个 $d\\ge 2$，若凸体 $K\\subset\\mathbb R^d$ 不是立方体的可逆仿射像，是否都有 $I(K)\\le 2^d-1$？',
      en:
        definition.en +
        'For every $d\\ge 2$, must a convex body $K\\subset\\mathbb R^d$ satisfy $I(K)\\le 2^d-1$ unless it is an invertible affine image of the cube?',
    },
    known: {
      zh: '可逆仿射变换保持照明数。立方体每个顶点需要独立的符号组合，沿全部体对角线取双向即可照亮全体边界。',
      en: 'Invertible affine maps preserve illumination numbers. The cube needs a distinct sign pattern at each vertex, and both orientations of all body diagonals illuminate the entire boundary.',
    },
    gap: {
      zh: '即使分数照明数严格小于 $2^d$，取整也可能回到 $2^d$。需要在实际方向集里省出至少一个方向。',
      en: 'Even when the fractional number is strictly below $2^d$, its ceiling may still be $2^d$. One needs to save a whole direction in an actual illuminating set.',
    },
    direction: {
      zh: '两点若位于相对的平行支撑超平面上，就不能共用照明方向。研究缺少大规模两两对踵点集时，能否把多个法锥对应的方向约束合并。',
      en: 'Points on opposite parallel supporting hyperplanes cannot share a direction. In the absence of large pairwise antipodal sets, investigate when constraints from several normal cones can be met simultaneously.',
    },
    source: {
      title: 'S. Wu · Five antipodal points and the illumination of a three-dimensional convex body',
      url: paperLink(antipodal),
    },
    references: [weights, covering],
    timeline: [antipodal],
    parent: {
      id: 'illumination',
      kind: 'stronger',
      explanation: {
        zh: '平行多面体的照明数恰为 $2^d$，其余凸体若至多需要 $2^d-1$ 个方向，合并就得到普遍上界。',
        en: 'Parallelotopes need exactly $2^d$ directions. Combining this with the proposed saving of one for every other body gives the general bound.',
      },
    },
  },
  {
    id: 'illumination-four',
    field: 'convex',
    checked: '2026-12-15',
    title: { zh: '四维凸体的十六方向照明', en: 'Sixteen directions for convex bodies in dimension four' },
    statement: {
      zh: '给定任意四维凸体 $K\\subset\\mathbb R^4$，能否找到 $0<\\lambda<1$ 和十六个平移向量，使得\n$$K\\subseteq\\bigcup_{i=1}^{16}(v_i+\\lambda K)?$$',
      en: 'For every convex body $K\\subset\\mathbb R^4$, can one find $0<\\lambda<1$ and sixteen translation vectors such that\n$$K\\subseteq\\bigcup_{i=1}^{16}(v_i+\\lambda K)?$$',
    },
    known: {
      zh: '由三维预印本的八份覆盖可处理直积 $B\\times[0,1]$：将 $B$ 的八份覆盖与区间的两份覆盖相乘。把两种缩放比增大到共同值即可。',
      en: 'The three-dimensional preprint implies the result for $B\\times[0,1]$: multiply the eight-copy cover of $B$ by a two-copy cover of the interval. Enlarge the ratios to a common value below one.',
    },
    gap: {
      zh: '一般四维凸体沿投影方向的纤维长度和中点都随基点变化。投影的八份覆盖没有给出同时适用于所有纤维的提升。',
      en: 'Both the lengths and midpoints of projection fibers vary in a general four-dimensional body. Eight copies covering the projection do not specify lifts that work on all fibers at once.',
    },
    direction: {
      zh: '固定投影，把纤维写成 $[a(y),b(y)]$。利用 $a$ 的凸性与 $b$ 的凹性，分析同一投影副本的两次竖直平移何时足够。',
      en: 'Fix a projection and write the fibers as $[a(y),b(y)]$. Exploit convexity of $a$ and concavity of $b$ to test when two vertical translates of each lifted copy suffice.',
    },
    source: covering,
    references: [weights],
    parent: {
      id: 'illumination',
      kind: 'special',
      explanation: {
        zh: '取 $d=4$，用照明与正位似覆盖的等价性。将各缩放比增大到它们的最大值，适当平移后覆盖仍成立。',
        en: 'Set $d=4$ and use the equivalence with homothetic covering. Enlarge all ratios to their maximum, translating as necessary to retain the cover.',
      },
    },
  },
  {
    id: 'illumination-symmetric',
    field: 'convex',
    checked: '2026-12-15',
    title: { zh: '中心对称凸体的 2ᵈ 方向上界', en: 'The 2ᵈ bound for centrally symmetric bodies' },
    statement: {
      zh:
        definition.zh +
        '对任意 $d\\ge 2$ 及满足 $K=-K$ 的凸体 $K\\subset\\mathbb R^d$，是否有 $I(K)\\le 2^d$？不要求方向集中心对称。',
      en:
        definition.en +
        'For every $d\\ge 2$ and convex body $K=-K$ in $\\mathbb R^d$, is $I(K)\\le 2^d$? The set of directions need not be symmetric.',
    },
    known: {
      zh: '实 $1$-对称体对独立坐标变号和坐标置换均不变，已有满足上界的构造。一般中心对称体只给出 $x$ 与 $-x$ 处法锥的对应。',
      en: 'Real 1-symmetric bodies admit constructions using independent sign changes and coordinate permutations. For a general centrally symmetric body one only has the pairing of normal cones at $x$ and $-x$.',
    },
    gap: {
      zh: '从 $u$ 照亮 $x$ 可知 $-u$ 照亮 $-x$，但把任意一组方向与其相反方向合并可能使数量加倍。',
      en: 'If $u$ illuminates $x$, then $-u$ illuminates $-x$. Adding all negatives to an arbitrary set can nevertheless double its size.',
    },
    direction: {
      zh: '先在极体 $K^\\circ$ 上考察成对的支撑面。试将每一组需要共同照亮的点转化为相应支撑面能否放进同一个过原点边界的开半空间。',
      en: 'Work with paired supporting faces of the polar $K^\\circ$. Test whether the faces corresponding to points to be illuminated together fit in one open half-space whose boundary contains the origin.',
    },
    source: symmetry,
    references: [covering, weights],
    parent: {
      id: 'illumination',
      kind: 'special',
      explanation: {
        zh: '将一般上界限制到 $K=-K$ 的凸体，方向集仍可任取。',
        en: 'Restrict the general bound to $K=-K$, leaving the direction set unrestricted.',
      },
    },
  },
  {
    id: 'illumination-pairs',
    field: 'convex',
    checked: '2026-12-15',
    title: { zh: 'Lassak 问题：用成对的相反方向照明', en: 'Lassak’s question: illumination by opposite pairs' },
    statement: {
      zh: '对每个 $d\\ge 2$ 和凸体 $K=-K\\subset\\mathbb R^d$，能否选取至多 $2^{d-1}$ 条过原点的直线，使得对每个 $x\\in\\partial K$，至少有一条直线平移到 $x$ 后穿过 $K$ 的内部？',
      en: 'For every $d\\ge 2$ and convex body $K=-K\\subset\\mathbb R^d$, can one choose at most $2^{d-1}$ lines through the origin so that for every $x\\in\\partial K$ at least one chosen line translated to $x$ meets the interior of $K$?',
    },
    known: {
      zh: '一条无向直线对应 $\\{u,-u\\}$。立方体的每对相对顶点可共用一条体对角线的方向，而不同顶点对不能共用，因此所问数量是锐的。',
      en: 'Each unoriented line represents $\\{u,-u\\}$. Opposite vertices of a cube share a diagonal direction, but different opposite pairs cannot share one, making the proposed count sharp.',
    },
    gap: {
      zh: '一般照明集的方向在实射影空间中可能全都不同。方向总数至多 $2^d$ 并不直接给出至多 $2^{d-1}$ 个射影点。',
      en: 'All directions in an ordinary illuminating set may be distinct in real projective space. A bound of $2^d$ directions gives no immediate bound of $2^{d-1}$ projective points.',
    },
    direction: {
      zh: '把每对边界点 $\\{x,-x\\}$ 的内向方向投到实射影空间，寻找同时击中所有这些开集的有限点集。先研究极多面体上成对面的相交模式。',
      en: 'Project inward directions at each pair $\\{x,-x\\}$ to real projective space and seek a finite set meeting all these open sets. Start with incidence patterns of opposite faces on polar polytopes.',
    },
    source: symmetry,
    references: [covering],
    timeline: [paired],
    parent: {
      id: 'illumination-symmetric',
      kind: 'stronger',
      explanation: {
        zh: '把每条直线换成两个相反方向，至多得到 $2\\cdot 2^{d-1}=2^d$ 个方向。',
        en: 'Using both orientations of each line gives at most $2\\cdot 2^{d-1}=2^d$ directions.',
      },
    },
  },
  {
    id: 'illumination-symmetric-four',
    field: 'convex',
    checked: '2026-12-15',
    title: {
      zh: '四维中心对称凸体的十六方向上界',
      en: 'Sixteen directions for centrally symmetric four-dimensional bodies',
    },
    statement: {
      zh: '对每个四维凸体 $K=-K$，是否存在至多十六个单位方向，使每个 $x\\in\\partial K$ 都能沿其中某一方向移动正距离进入 $\\operatorname{int}K$？',
      en: 'For every four-dimensional convex body $K=-K$, do at most sixteen unit directions suffice for every $x\\in\\partial K$ to move a positive distance along one of them into $\\operatorname{int}K$?',
    },
    known: {
      zh: '四维立方体需要十六个方向。对有独立坐标变号及置换对称性的四维凸体，已有至多八对相反方向的构造。',
      en: 'The four-cube requires sixteen directions. Four-dimensional bodies with all coordinate sign changes and permutations admit constructions using at most eight opposite pairs.',
    },
    gap: {
      zh: '不能假设一个线性换元总能带来独立坐标变号对称性。还要允许光照方向各自选择，不必成对。',
      en: 'An invertible linear change of coordinates need not give independent sign symmetries. The target allows directions to be chosen individually, without pairing.',
    },
    direction: {
      zh: '对四维中心对称多面体，列出每个顶点的活跃外法向量 $n$。用严格不等式 $\\langle n,u\\rangle<0$ 判定多个顶点能否共用方向，寻找至多十六组的划分。向一般凸体推广时需控制严格余量。',
      en: 'For a symmetric four-polytope, list the active outer normals $n$ at each vertex. Test simultaneous illumination via $\\langle n,u\\rangle<0$ and seek a partition into at most sixteen feasible groups. Extension to general bodies requires control of the strict margin.',
    },
    source: symmetry,
    references: [covering],
    parent: {
      id: 'illumination-four',
      kind: 'special',
      explanation: {
        zh: '对四维覆盖命题加上 $K=-K$，再由覆盖等价性得到十六方向照明。',
        en: 'Apply the four-dimensional covering claim to $K=-K$ and use the covering equivalence to obtain sixteen directions.',
      },
    },
  },
];

import type { OpenProblem } from './openProblems';
import { paperLink, type Milestone } from './researchTimeline';

const obstruction: Milestone = {
  arxiv: '1210.4753',
  posted: '2012-10',
  authors: 'K. Kashiwabara & T. Sakuma',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '保留与每个最小覆盖恰交于一点的边，得到子族 $\\widetilde{\\mathcal C}$。组合仿射平面满足作者的第一步必要条件，却不能作为覆盖数至少为三的理想极小非打包反例的这个子族。',
    en: 'Keep the edges meeting each minimum cover exactly once to form $\\widetilde{\\mathcal C}$. A combinatorial affine plane passes the first necessary conditions but cannot occur as this subfamily of an ideal minimally non-packing clutter of covering number at least three.',
  },
};
const powers: Milestone = {
  arxiv: 'math/0511307',
  posted: '2005-11',
  authors: 'I. Gitler, C. E. Valencia & R. H. Villarreal',
  status: 'archive',
  kind: 'formulation',
  summary: {
    zh: '最大流最小割性质等价于边理想的符号幂和普通幂在每一阶相等。这个等价性把加权打包问题转化成单项式归属问题。',
    en: 'The max-flow min-cut property is equivalent to equality of all symbolic and ordinary powers of the edge ideal. This translates weighted packing into monomial membership.',
  },
};
const uniform: Milestone = {
  arxiv: '2510.15864',
  posted: '2025-10',
  authors: 'A. Roy & K. Saha',
  status: 'archive',
  kind: 'special',
  summary: {
    zh: '定理 2.1 处理 $n$ 个顶点、每条边恰有 $n-2$ 个顶点的情形。在这一类中，打包性质、所有幂相等和某一阶 $k\\ge2$ 的两种幂相等等价。',
    en: 'Theorem 2.1 treats clutters on $n$ vertices with every edge of size $n-2$. In this class the packing property, equality of all powers and equality at some one exponent $k\\ge2$ are equivalent.',
  },
};
const finite: Milestone = {
  arxiv: '2606.16543',
  posted: '2026-06',
  authors: 'A. Abdi & T. Schwarcz',
  status: 'preprint',
  kind: 'verification',
  summary: {
    zh: '作者报告已验证至多 $10$ 个顶点的全部情形。对固定超图，定理 1 只需检验每个顶点都属于某个最小权覆盖、且最小覆盖权不超过指定界的整数权重。',
    en: 'The authors report verification on at most $10$ vertices. For a fixed clutter Theorem 1 restricts testing to integer weights for which every vertex lies in a minimum-weight cover and the cover value satisfies an explicit bound.',
  },
};

const replication = {
  title: 'Abdi & Schwarcz · Testing the max-flow min-cut property and the replication conjecture',
  url: paperLink(finite),
};
export const edgeIdealSource = {
  title: 'Gitler, Valencia & Villarreal · A note on Rees algebras and the MFMC property',
  url: paperLink(powers),
};
const minors = {
  zh: '设 $\\mathcal C$ 为有限非空超图，边非空且互不包含。删除顶点时去掉含它的边；收缩时从各边中去掉它，再只保留包含极小的边。反复操作得到子式。',
  en: 'Let $\\mathcal C$ be a finite nonempty clutter: edges are nonempty and none contains another. Deletion discards edges containing a vertex; contraction removes the vertex from all edges and keeps only inclusion-minimal edges. Iterating gives minors. ',
};

export const clutterProblems: OpenProblem[] = [
  {
    id: 'clutter-replication',
    field: 'commutative',
    checked: '2026-12-15',
    title: {
      zh: 'Conforti–Cornuéjols 复制猜想与边理想的幂',
      en: 'Conforti–Cornuéjols replication and powers of edge ideals',
    },
    statement: {
      zh:
        minors.zh +
        '假设每个不含空边的子式（含自身）的最大不交边数等于最小顶点覆盖数。对任意非负整数权重 $w$，以 $w_v$ 为顶点容量、允许重复选边的最大边数 $\\nu_w$，是否等于碰到每条边的顶点集的最小总权 $\\tau_w$？',
      en:
        minors.en +
        'Suppose every minor without an empty edge, including the clutter itself, has matching number equal to minimum vertex cover size. For every nonnegative integer vector $w$, must the maximum number $\\nu_w$ of edges counted with repetition subject to vertex capacities $w_v$ equal the minimum weight $\\tau_w$ of a vertex set meeting every edge?',
    },
    known: {
      zh: '令 $I=(\\prod_{v\\in E}x_v:E\\in\\mathcal C)$，$x^w=\\prod_v x_v^{w_v}$。普通幂归属 $x^w\\in I^k$ 等价于 $\\nu_w\\ge k$，符号幂归属 $x^w\\in I^{(k)}$ 等价于 $\\tau_w\\ge k$。因此结论等价于每个 $k\\ge1$ 都有 $I^k=I^{(k)}$。',
      en: 'Set $I=(\\prod_{v\\in E}x_v:E\\in\\mathcal C)$ and $x^w=\\prod_v x_v^{w_v}$. Ordinary membership $x^w\\in I^k$ means $\\nu_w\\ge k$, while symbolic membership $x^w\\in I^{(k)}$ means $\\tau_w\\ge k$. Thus the conclusion is precisely $I^k=I^{(k)}$ for every $k\\ge1$.',
    },
    gap: {
      zh: '一个权重下的严格差距就能否定最大流最小割性质。要反驳复制猜想，还须证明原超图的全部子式都满足无权打包条件。',
      en: 'A single strict gap disproves the max-flow min-cut property. To contradict replication one must also prove unweighted packing for every minor of the original clutter.',
    },
    direction: {
      zh: '在 $n=11$ 时，Abdi–Schwarcz 的定理 1 将所需最小覆盖权限制为至多 $6$。可先用自同构约去等价权重，并检查所有最小权覆盖的并是否包含每个顶点。',
      en: 'For $n=11$, Theorem 1 of Abdi–Schwarcz bounds the required minimum cover weight by $6$. Reduce weights modulo automorphisms and test whether the union of minimum-weight covers contains every vertex.',
    },
    source: replication,
    references: [
      edgeIdealSource,
      {
        title:
          'Roy & Saha · Equality of ordinary and symbolic powers and the Conforti–Cornuéjols conjecture for (n−2)-uniform clutters',
        url: paperLink(uniform),
      },
    ],
    timeline: [powers, uniform, finite],
    parent: {
      id: 'clutter-tau-two',
      kind: 'weaker',
      explanation: {
        zh: '有打包性质的超图是理想的。若某个权重失败，按权重复制顶点后可取理想的极小非打包子式。它必须仍有一对复制点，否则原超图已有不打包的子式。覆盖数为二时，收缩这对点得到的两条不交边可以分别用两个副本提升，产生矛盾。',
        en: 'Clutters with the packing property are ideal. A failing weight yields an ideal minimally non-packing minor after replication. A pair of copies must survive, or a minor of the original clutter would fail to pack. At cover number two, contracting the copies gives two disjoint edges that lift using distinct copies, a contradiction.',
      },
    },
  },
  {
    id: 'clutter-tau-two',
    field: 'sets',
    checked: '2026-12-15',
    title: {
      zh: '理想极小非打包超图的覆盖数为二猜想',
      en: 'The cover number two conjecture for ideal minimally non-packing clutters',
    },
    statement: {
      zh:
        minors.zh +
        '记最大不交边数为 $\\nu$，最小顶点覆盖数为 $\\tau$。若覆盖多面体 $\\{x\\ge0:\\sum_{v\\in E}x_v\\ge1,\\ E\\in\\mathcal C\\}$ 的所有顶点均为整数，且 $\\nu<\\tau$，但每个不含空边的真子式都有 $\\nu=\\tau$，是否必有 $\\tau=2$？',
      en:
        minors.en +
        'Let $\\nu$ be the matching number and $\\tau$ the minimum cover size. Suppose every vertex of the covering polyhedron $\\{x\\ge0:\\sum_{v\\in E}x_v\\ge1,\\ E\\in\\mathcal C\\}$ is integral, and $\\nu<\\tau$ but every proper minor without an empty edge has $\\nu=\\tau$. Must $\\tau=2$?',
    },
    known: {
      zh: '删除任一顶点后，覆盖数至多下降一，因为补回该顶点即可覆盖原超图。删除所得子式能打包，故 $\\tau-1\\le\\nu<\\tau$，从而 $\\nu=\\tau-1$。',
      en: 'Deleting a vertex lowers the cover number by at most one: add it back to a cover. Since the deletion packs, $\\tau-1\\le\\nu<\\tau$, hence $\\nu=\\tau-1$.',
    },
    gap: {
      zh: '理想性保证分数打包最优值为 $\\tau$，却不保证最优打包为整数。要排除的是 $\\tau\\ge3$ 时只差一条边、且差距在所有真子式上都消失的情形。',
      en: 'Ideality gives a fractional packing of value $\\tau$, not necessarily an integral one. The unresolved case has $\\tau\\ge3$ with a unit gap disappearing in every proper minor.',
    },
    direction: {
      zh: '把每个最小覆盖与每个最优分数打包配对。由互补松弛，正权边与每个最小覆盖恰交于一点。先研究这些边组成的子族，再问能否补回其余边并保持极小性。',
      en: 'Pair each minimum cover with each optimal fractional packing. Complementary slackness forces each positive-weight edge to meet every minimum cover exactly once. Study that subfamily before asking whether the remaining edges can be restored while preserving minimality.',
    },
    source: { title: 'Kashiwabara & Sakuma · On ideal minimally non-packing clutters', url: paperLink(obstruction) },
    references: [replication],
    timeline: [obstruction],
  },
];

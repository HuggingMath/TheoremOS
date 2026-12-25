// Public statements and references for local checks. Dates use Asia/Shanghai.
// Multiple targets and repeat runs of the same problem are one entry.
export const localResultsFile = 'theoremos-lean-results-2026.txt';
const imo = 'https://github.com/humanfia/imo2026/blob/834c01f2ecac89b648759b1c95bc6180b0ede149/base/IMO2026';
const harness = 'https://github.com/HuggingMath/theorem-os-harness/blob/a8014b741847bcdb0ec5e798bc2d93767b8eb455';
const imoProofs = harness + '/examples/imo2026/results/20261024';
const putnam = 'https://github.com/trishullab/PutnamBench/blob/13d042960189f55d748048317c24064a0e2215ea/lean4/src';
const lp = 'https://github.com/lp-bench/lp-bench/blob/936e0c03280192c57d6ece614363eb6987470efb/ProofBench/PROBLEMS';

type Title = { zh: string; en: string };

function entry(label: string, title: Title, date: string, source: string, proof?: string) {
  return { label, ...title, date, source, proof };
}

function putnamEntry(problem: string, title: Title, date: string) {
  const id = problem.replace(' ', '_').toLowerCase();
  return entry(problem, title, date, putnam + '/putnam_' + id + '.lean');
}

export const localResults = [
  {
    zh: '专题研究',
    en: 'Research',
    records: [
      entry(
        'k ≤ 32',
        {
          zh: '双叉树与同边数路径的随机游走极差比较（整数证书）',
          en: 'Random-walk range on double forks versus paths of the same size (integer certificate)',
        },
        '2026-11-28',
        'https://arxiv.org/abs/1808.04261',
      ),
      entry(
        'Erdős #561',
        {
          zh: '星森林 (a,2,2) 与 (a,2,2,2) 的大小 Ramsey 数为 5a + 8（a ≥ 3）',
          en: 'Size Ramsey number of star forests (a,2,2) and (a,2,2,2) equals 5a + 8 for a ≥ 3',
        },
        '2026-11-29',
        'https://www.erdosproblems.com/561',
      ),
      entry(
        'Erdős #643',
        {
          zh: '极值三元系分类（最大对共度 ≤ 6 或 5 ≤ n ≤ 11）',
          en: 'Extremal triples for pair codegree ≤ 6 or 5 ≤ n ≤ 11',
        },
        '2026-11-29',
        'https://www.erdosproblems.com/643',
      ),
      entry(
        '§7',
        { zh: '增长窄带随机图的连通概率极限', en: 'Connectivity limit for random graphs with growing narrow bands' },
        '2026-11-28',
        'https://arxiv.org/html/2610.42107v1#S7',
      ),
      entry(
        '1/3–2/3',
        {
          zh: '偏序集平衡猜想（每个元素至多有 7 个不可比元素）',
          en: 'Poset balance with at most seven incomparable elements per element',
        },
        '2026-11-30',
        'https://prove2.me/theorems/52aca793-5aeb-48cf-8a58-9226614f4509',
      ),
      entry(
        'Diderot',
        { zh: '6 正则图的极值三角形数与极值图分类', en: 'Extremal triangle counts and maximizers in 6-regular graphs' },
        '2026-11-29',
        'https://projectdiderot.com/papers/7294f9ac-26da-43fe-91c1-8f7ed4934296',
      ),
      entry(
        'Diderot',
        {
          zh: '单圈图中存在使平均子树阶下降的环边删法',
          en: 'A cycle edge whose deletion lowers the mean subtree order in a unicyclic graph',
        },
        '2026-11-29',
        'https://projectdiderot.com/papers/dfadfb68-9a35-4e84-8392-2468dcdcdf5a',
      ),
      entry(
        'Schoenfeld',
        { zh: '广义黎曼假设下 π(x) 的误差界（x ≥ 2657）', en: 'Error bound for π(x) under GRH for x ≥ 2657' },
        '2026-11-29',
        'https://doi.org/10.1090/S0025-5718-1976-0457374-X',
      ),
    ],
  },
  {
    zh: 'IMO',
    en: 'IMO',
    records: [
      entry(
        '2026 Q1',
        { zh: '棋盘操作的终止性与不变量', en: 'Termination and invariants of board operations' },
        '2026-10-23',
        imo + '/Q1/problem.lean',
        imoProofs + '/Q1/Submission.lean',
      ),
      entry(
        '2026 Q2',
        { zh: '平面几何中的外心等距性质', en: 'Equal distances between circumcenters' },
        '2026-10-23',
        imo + '/Q2/problem.lean',
        imoProofs + '/Q2/Submission.lean',
      ),
      entry(
        '2026 Q3',
        { zh: '区间切分博弈的最优保证值', en: 'Optimal guarantee in the interval-splitting game' },
        '2026-10-24',
        imo + '/Q3/problem.lean',
        imoProofs + '/Q3/Submission.lean',
      ),
      entry(
        '2026 Q4',
        { zh: '三角形切割博弈的必胜角度分类', en: 'Winning angles in the triangle-cutting game' },
        '2026-10-23',
        imo + '/Q4/problem.lean',
        imoProofs + '/Q4/Submission.lean',
      ),
      entry(
        '2026 Q5',
        { zh: '正实数函数双边不等式的解分类', en: 'Positive functions satisfying a two-sided inequality' },
        '2026-10-23',
        imo + '/Q5/problem.lean',
        imoProofs + '/Q5/Submission.lean',
      ),
      entry(
        '2026 Q6',
        { zh: '贪心公因数数列的差分周期性', en: 'Periodic differences in a greedy GCD sequence' },
        '2026-10-23',
        imo + '/Q6/problem.lean',
        imoProofs + '/Q6/Submission.lean',
      ),
      entry(
        '1959 P1',
        { zh: '21n + 4 与 14n + 3 互素', en: 'Coprimality of 21n + 4 and 14n + 3' },
        '2026-12-06',
        'https://www.imo-official.org/assets/documents/problems/1959/1959_eng.pdf',
      ),
    ],
  },
  {
    zh: 'LPBench',
    en: 'LPBench',
    records: [
      entry(
        'P011',
        { zh: 'Vizing 定理与简单图的边着色上界', en: 'Vizing’s edge-coloring bound for simple graphs' },
        '2026-12-18',
        lp + '/P011/P011.lean',
      ),
      entry(
        'P066',
        { zh: '顶点集多数规则无法判定图中缠结的反例', en: 'A graph tangle not decided by a vertex-set majority' },
        '2026-12-18',
        lp + '/P066/P066_DISPROVE.lean',
      ),
      entry(
        'P111',
        { zh: '从 1 到 2n 中选 n + 1 个数必有相邻数', en: 'Consecutive integers among n + 1 choices from 1 to 2n' },
        '2026-12-18',
        lp + '/P111/P111.lean',
      ),
    ],
  },
  {
    zh: 'PutnamBench',
    en: 'PutnamBench',
    records: [
      putnamEntry(
        '2025 B2',
        { zh: '平面区域与旋转体的重心比较', en: 'Comparing centroids of a region and its solid of revolution' },
        '2026-10-19',
      ),
      putnamEntry(
        '2025 B1',
        { zh: '外心同色条件下的平面二着色', en: 'A two-coloring of the plane closed under circumcenters' },
        '2026-10-20',
      ),
      putnamEntry(
        '2010 A5',
        { zh: '三维群运算中的向量叉积消失', en: 'Vanishing cross products in a group in three-space' },
        '2026-10-20',
      ),
      putnamEntry(
        '2010 A3',
        { zh: '一阶偏微分方程的有界解恒为零', en: 'Vanishing of bounded solutions of a first-order PDE' },
        '2026-10-20',
      ),
      putnamEntry(
        '2001 A1',
        { zh: '二元运算的左右恒等式', en: 'Left and right identities for a binary operation' },
        '2026-11-26',
      ),
      putnamEntry(
        '2000 B1',
        { zh: '整数三元组线性组合的奇数比例下界', en: 'A lower bound on odd linear combinations of integer triples' },
        '2026-11-26',
      ),
      putnamEntry(
        '1999 A3',
        { zh: '生成函数相邻系数的平方和', en: 'Sums of squares of consecutive generating-function coefficients' },
        '2026-10-20',
      ),
      putnamEntry(
        '1987 A1',
        { zh: '两组平面曲线的交点集相等', en: 'Equal intersection sets for two pairs of plane curves' },
        '2026-10-20',
      ),
      putnamEntry(
        '1971 A1',
        {
          zh: '三维空间九个格点间的线段内点',
          en: 'An interior lattice point among segments joining nine lattice points',
        },
        '2026-11-18',
      ),
      putnamEntry(
        '1964 B1',
        { zh: '倒数级数收敛与计数函数的零密度', en: 'Summable reciprocals and a zero-density counting function' },
        '2026-10-20',
      ),
      putnamEntry(
        '1963 A4',
        { zh: '正数列变换上极限的最优下界', en: 'Sharp limsup bound for a transform of positive sequences' },
        '2026-10-19',
      ),
    ],
  },
];

function libraryModule(path: string, count: number, title: Title) {
  return { ...title, count, source: harness + '/resources/theorem-os-library/authored/TheoremOS/' + path + '.lean' };
}

// Only modules with local run receipts in authoring.json. Counts exclude definitions.
export const leanModules = [
  libraryModule('Algebra/PolynomialRoots', 20, { zh: '多项式的根与插值', en: 'Polynomial roots and interpolation' }),
  libraryModule('Algebra/FiniteSums', 22, { zh: '有限求和与递推', en: 'Finite sums and recurrences' }),
  libraryModule('Analysis/FiniteConvexity', 22, { zh: '有限凸组合', en: 'Finite convex combinations' }),
  libraryModule('Analysis/FiniteInequalities', 25, { zh: '有限和不等式', en: 'Finite sum inequalities' }),
  libraryModule('Combinatorics/FiniteCounting', 23, { zh: '有限计数与双计数', en: 'Finite and double counting' }),
  libraryModule('LinearAlgebra/GramMatrix', 22, { zh: 'Gram 矩阵', en: 'Gram matrices' }),
  libraryModule('NumberTheory/Congruences', 23, { zh: '同余与消去律', en: 'Congruences and cancellation' }),
  libraryModule('NumberTheory/Divisibility', 21, { zh: '整除与互素性', en: 'Divisibility and coprimality' }),
  libraryModule('Probability/FiniteMoments', 29, {
    zh: '有限概率空间的矩与协方差',
    en: 'Finite moments and covariance',
  }),
];

export const verificationReport =
  'https://github.com/HuggingMath/theorem-os-harness/blob/505888fc98ec4b7e109fa1b46036cbfb607c1f48/research/solver-comparison-2026-12-03.md';
export const verificationExamples = [
  { zh: '布尔代数分配律', en: 'Boolean distributivity' },
  { zh: '存在量词下的合取交换律', en: 'Swapping predicates under an existential' },
  { zh: 'Option.bind 结合律', en: 'Associativity of Option.bind' },
  { zh: '整数线性不等式的上界', en: 'Combining linear bounds on integers' },
  { zh: '满二叉树的叶节点与内部节点计数', en: 'Leaves and internal nodes of a full binary tree' },
  { zh: '互补掩码重构 8 位向量', en: 'Reconstructing a byte from complementary masks' },
  { zh: '列表拼接的奇偶校验', en: 'Parity under list concatenation' },
  { zh: '保关系映射下的路径可达性', en: 'Path preservation under a relation homomorphism' },
  { zh: '递推数列的二次闭式', en: 'A quadratic closed form for a recurrence' },
  { zh: '表达式代入与求值的一致性', en: 'Evaluation under substitution' },
  { zh: '函数迭代的加法法则', en: 'Addition law for iterates' },
  { zh: '分段列表与累加器拼接', en: 'Concatenation with a list accumulator' },
];

export function localResultsText() {
  const title = { zh: '本地核验记录', en: 'Locally checked results' };
  const note = {
    zh: '日期按北京时间记录。链接指向题目、参考文献或证明。双叉树结果通过整数计算复核，覆盖阈值 k ≤ 32。',
    en: 'Dates use Asia/Shanghai. Links point to statements, references or proofs. The double-fork certificate was checked by integer arithmetic through k = 32.',
  };
  const lines = ['TheoremOS · ' + title.zh + ' / ' + title.en, note.zh, note.en];
  for (const group of localResults) {
    lines.push('', group.zh === group.en ? group.en : group.zh + ' / ' + group.en);
    for (const record of group.records) {
      lines.push('', record.date + ' · ' + record.label, record.zh, record.en, record.source);
      if (record.proof) lines.push(record.proof);
    }
  }
  lines.push('', 'Lean 4');
  for (const item of leanModules) lines.push('', item.zh + ' / ' + item.en + ' · ' + item.count, item.source);
  lines.push('', verificationReport);
  for (const item of verificationExamples) lines.push(item.zh + ' / ' + item.en);
  return lines.join('\n') + '\n';
}

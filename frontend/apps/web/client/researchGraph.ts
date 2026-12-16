import { salemSource } from './lehmerProblems';
import { decompositionSource } from './multipleZetaProblems';
import { deFernex } from './negativityProblems';
import { openProblems, parentProblem, type OpenProblem } from './openProblems';
import { pointRestriction } from './symbolicPowerProblems';

type Implication = {
  from: OpenProblem;
  to: OpenProblem;
  reason: OpenProblem['statement'];
  source: OpenProblem['source'];
};

const implications: Implication[] = [];
for (const problem of openProblems) {
  const parent = parentProblem(problem);
  if (!parent || !problem.parent) continue;
  const stronger = problem.parent.kind === 'stronger';
  implications.push({
    from: stronger ? problem : parent,
    to: stronger ? parent : problem,
    reason: problem.parent.explanation,
    source: problem.source,
  });
}

function connect(fromId: string, toId: string, reason: Implication['reason'], source?: Implication['source']) {
  const from = openProblems.find(item => item.id === fromId);
  const to = openProblems.find(item => item.id === toId);
  if (from && to) implications.push({ from, to, reason, source: source ?? from.source });
}

connect('symbolic-ordinary', 'symbolic-point-ordinary', pointRestriction);

const relaxWeight = {
  zh: '由于 $D$ 是 Cartier 除子且要求交数 $n=D\\cdot C>0$，所以 $n$ 是正整数。由 $n^2\\ge n$，同一常数给出二次加权界。',
  en: 'For an integral Cartier divisor, a positive intersection $n=D\\cdot C$ is an integer. Since $n^2\\ge n$, the same constant gives the quadratic weighted bound.',
};
connect('rational-linear', 'rational-quadratic', relaxWeight);
connect('plane-linear', 'plane-quadratic', relaxWeight);
connect('negativity-plane', 'plane-linear', {
  zh: '固定点集的未加权界控制所有严格变换。把常数增大到至少 1 即覆盖例外曲线，再用 $D\\cdot C\\ge1$ 得到线性界。',
  en: 'The unweighted bound for the fixed configuration controls strict transforms. Increase the constant to at least one for exceptional curves, then use $D\\cdot C\\ge1$ to get the linear bound.',
});

connect(
  'shgh',
  'negativity-exceptional',
  {
    zh: '在重数最大的三点作二次 Cremona 变换，直到达到标准形；每个非标准步骤都降次，变成例外曲线时结论已得。至多九个正重数的情形已知。否则 SHGH 给出非空线性系的虚维数 $1+C^2-p_a(C)\\ge0$。由 $C^2<0$ 得 $C^2=-1$ 且 $p_a(C)=0$，故曲线光滑有理。',
    en: 'Apply quadratic Cremona transformations at the three largest multiplicities until standard form. Each nonstandard step drops the degree or gives an exceptional curve. At most nine positive multiplicities are known. Otherwise SHGH gives virtual dimension $1+C^2-p_a(C)\\ge0$ for the nonempty system. Negative square forces $C^2=-1$ and $p_a(C)=0$, hence a smooth rational curve.',
  },
  deFernex,
);

connect('shgh-ten', 'shgh-ten-uniform', {
  zh: '十点标准形中取 $m_i=m$，于是 $d\\ge3m$。喷射映射的核是消失空间，故预期核维数等价于最大秩。',
  en: 'Set all ten multiplicities to $m$, giving $d\\ge3m$. The vanishing space is the jet kernel, so its expected dimension is equivalent to maximal rank.',
});

connect(
  'lehmer-sharp',
  'salem-lehmer',
  {
    zh: '每个 Salem 数的 Mahler 测度就是它自身。将强下界用于全体 Salem 数，再用 $\\tau_{10}$ 本身属于该集合，即得最小值。',
    en: 'The Mahler measure of a Salem number is the number itself. Apply the sharp bound to all Salem numbers and use the fact that $\\tau_{10}$ is one of them.',
  },
  salemSource,
);

connect('illumination-symmetric', 'illumination-symmetric-four', {
  zh: '把中心对称情形限制到四维，得到 $2^4=16$ 个方向的上界，无需假设方向成对。',
  en: 'Restrict the centrally symmetric case to dimension four to obtain the bound $2^4=16$ without requiring opposite pairs.',
});

connect('chowla-four', 'chowla-four-log', {
  zh: '令 $A(t)=\\sum_{n\\le t}c_4(n)$、$Y=X/W$。分部求和给出 $A(X)/X-A(Y)/Y+\\int_Y^X A(t)t^{-2}\\,dt$。若 $A(t)=o(t)$，则大于固定阈值的积分至多为 $\\varepsilon\\log W$，其余部分有界，除以 $\\log W$ 即得结论。',
  en: 'Set $A(t)=\\sum_{n\\le t}c_4(n)$ and $Y=X/W$. Partial summation gives $A(X)/X-A(Y)/Y+\\int_Y^X A(t)t^{-2}\\,dt$. If $A(t)=o(t)$, the integral above a fixed threshold is bounded in magnitude by $\\varepsilon\\log W$, and the rest is bounded. Divide by $\\log W$.',
});

connect('binary-balance', 'sqrt-two-balance', {
  zh: '将全体实代数无理数的单项频率命题用于 $\\sqrt2$，即可得到 1 的频率为一半，无需先证明多位数字块等频。',
  en: 'Apply the single-digit claim for all real algebraic irrationals to $\\sqrt2$. This gives frequency one half for ones without first proving equal frequencies for longer blocks.',
});

connect(
  'mzv-periods',
  'odd-zeta-algebraic',
  {
    zh: '在 Brown 的动机字母表示中，偶生成元 $f_2$ 与各奇单字母代数独立：不同单项式的洗牌展开具有不同的字母重数。周期单射就把独立性传给 $\\zeta(2)$ 与奇数点值。由 $\\pi^2=6\\zeta(2)$，换成 $\\pi$ 不改变超越次数。',
    en: 'In Brown’s motivic alphabet, the even generator $f_2$ and the single odd letters are algebraically independent: distinct monomials have different letter multiplicities after shuffling. Injective periods preserve independence for $\\zeta(2)$ and the odd values. Replacing $\\zeta(2)$ by $\\pi$ preserves transcendence degree since $\\pi^2=6\\zeta(2)$.',
  },
  decompositionSource,
);

connect('mzv-grading', 'apery-transcendence', {
  zh: '乘法使权相加，所以每个 $\\zeta(3)^j$ 属于权 $3j$，包括权 0 的常数 1。直和性排除了这些非零数之间的有理线性关系，即排除了 $\\zeta(3)$ 的代数方程。',
  en: 'Weights add under multiplication, so $\\zeta(3)^j$ has weight $3j$, including 1 in weight zero. Directness excludes rational linear relations among these nonzero powers, hence polynomial relations for $\\zeta(3)$.',
});

connect('odd-zeta-algebraic', 'mzv-weight-five', {
  zh: '代入 $\\zeta(2)=\\pi^2/6$，任意非平凡关系都会给出 $\\pi,\\zeta(3),\\zeta(5)$ 的非零有理系数多项式关系。',
  en: 'Substituting $\\zeta(2)=\\pi^2/6$ turns any nontrivial relation into a nonzero rational polynomial relation among $\\pi,\\zeta(3),\\zeta(5)$.',
});

connect('odd-zeta-algebraic', 'mzv-weight-six', {
  zh: '由 $\\zeta(6)=\\pi^6/945$，两项的有理线性关系会变成 $\\zeta(3)^2$ 与 $\\pi^6$ 的关系，违背代数独立性。',
  en: 'Since $\\zeta(6)=\\pi^6/945$, a rational linear relation would relate $\\zeta(3)^2$ to $\\pi^6$, contradicting algebraic independence.',
});

connect('catalan-pi', 'catalan-ratio', {
  zh: '若 $G/\\pi^2=a/b$ 且 $b\\ne0$，则非零有理系数多项式 $bY-aX^2$ 在 $(\\pi,G)$ 处消失。',
  en: 'If $G/\\pi^2=a/b$ with $b\\ne0$, the nonzero rational polynomial $bY-aX^2$ vanishes at $(\\pi,G)$.',
});

connect('log-abundance', 'nef-nonvanishing', {
  zh: '在同一复射影 klt 对上，若某个正 Cartier 倍数的线丛由全局截面生成，在任意一点的纤维上就有非零取值。因此这个倍数至少有一个非零全局截面。',
  en: 'For the same complex projective klt pair, global generation of a positive Cartier multiple gives a section nonzero at any chosen point. In particular that multiple has a nonzero global section.',
});

connect('prime-tuples-asymptotic', 'twin-primes-asymptotic', {
  zh: '取 $H=\\{0,2\\}$。模 $2$ 的局部因子为 $2$，奇素数 $q$ 的因子为 $q(q-2)/(q-1)^2$，故 $\\mathfrak S(H)=2C_2$。计数上限对应较小的素数。',
  en: 'Set $H=\\{0,2\\}$. The local factor is $2$ at $2$ and $q(q-2)/(q-1)^2$ at each odd prime $q$, so $\\mathfrak S(H)=2C_2$. The cutoff applies to the smaller prime.',
});
connect(
  'quadratic-periods',
  'quadratic-uniformity',
  {
    zh: 'Poonen 的条件性分类表明：若每个有理二次多项式都没有精确周期 $N\\ge4$ 的有理点，则每个多项式至多有 $9$ 个有理仿射预周期点。这是借助分类定理得到的推论，单靠周期上界并不直接控制尾长。',
    en: 'Poonen’s conditional classification gives at most $9$ rational affine preperiodic points per polynomial if no rational quadratic polynomial admits a rational point of exact period $N\\ge4$. The classification is essential: bounding periods alone does not directly bound tail lengths.',
  },
  {
    title:
      'B. Poonen · The complete classification of rational preperiodic points of quadratic polynomials over Q: a refined conjecture',
    url: 'https://arxiv.org/abs/math/9512217',
  },
);

export const graphProblems = openProblems.filter(problem =>
  implications.some(edge => edge.from === problem || edge.to === problem),
);

export function proposition(problem: OpenProblem) {
  if (problem.id === 'erdos-247')
    return {
      zh: '二进制展开中有无穷多个 1 且 1 的下密度为零的实数必超越',
      en: 'A real number with infinitely many binary ones of lower density zero is transcendental',
    };
  if (problem.id === 'furstenberg-23')
    return {
      zh: '不存在倍二、倍三共同不变的无原子联合遍历零熵概率测度',
      en: 'No atomless jointly ergodic zero-entropy probability measure invariant under both ×2 and ×3 exists',
    };
  if (problem.id === 'quadratic-periods')
    return {
      zh: '有理二次多项式的有理点精确周期至多为三',
      en: 'Rational points of rational quadratic polynomials have exact period at most three when periodic',
    };
  return problem.title;
}

export function implicationGraph(focus: OpenProblem, contraposition: boolean) {
  const family = new Set([focus]);
  for (const node of family) {
    for (const { from, to } of implications) {
      if (from === node) family.add(to);
      if (to === node) family.add(from);
    }
  }
  const edges = implications.filter(edge => family.has(edge.from));
  const remaining = new Set(family);
  const levels: OpenProblem[][] = [];
  while (remaining.size) {
    const level = graphProblems.filter(
      node => remaining.has(node) && !edges.some(edge => edge.to === node && remaining.has(edge.from)),
    );
    if (!level.length) throw new Error('Cyclic implication: collapse equivalent statements into a single node');
    levels.push(level);
    for (const node of level) remaining.delete(node);
  }
  const affected = new Set([focus]);
  const steps: Implication[] = [];
  for (const node of affected) {
    for (const edge of edges) {
      if ((contraposition ? edge.to : edge.from) !== node) continue;
      affected.add(contraposition ? edge.from : edge.to);
      steps.push(edge);
    }
  }
  return { levels, edges, affected, steps };
}

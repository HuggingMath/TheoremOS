import { binaryMobiusSource } from './chowlaProblems';
import { edgeIdealSource } from './clutterProblems';
import { ruledSource } from './hirzebruchProblems';
import { nagataSource } from './interpolationProblems';
import { salemSource } from './lehmerProblems';
import { deFernex } from './negativityProblems';
import { openProblems, type OpenProblem } from './openProblems';
import { resurgenceSource } from './symbolicPowerProblems';
import { seriesSource } from './weightedNegativityProblems';

type Label = OpenProblem['title'];
type ResearchTopic = {
  id: string;
  title: Label;
  introduction: Label;
  notes?: { text: Label; source: OpenProblem['source'] }[];
  sections: { title: Label; problems: OpenProblem[] }[];
};

function problems(...ids: string[]) {
  return ids.flatMap(id => openProblems.filter(problem => problem.id === id));
}

export const researchTopics: ResearchTopic[] = [
  {
    id: 'clutter-packing',
    title: { zh: '超图打包、顶点复制与边理想', en: 'Clutter packing, vertex replication and edge ideals' },
    introduction: {
      zh: '把顶点 $v$ 复制成 $w_v$ 份，每条经过它的边可任选一份。复制后的最大不交边数是原超图的容量打包数 $\\nu_w$，最小覆盖数是最小覆盖权 $\\tau_w$。在什么条件下，两者总相等？',
      en: 'Replace each vertex $v$ by $w_v$ copies, allowing each incident edge to choose any copy. The new matching number is the capacitated packing number $\\nu_w$ and the cover number is the minimum weight $\\tau_w$. When must these agree for every weight?',
    },
    sections: [
      {
        title: { zh: '从极小障碍到加权打包', en: 'From minimal obstructions to weighted packing' },
        problems: problems('clutter-tau-two', 'clutter-replication'),
      },
    ],
    notes: [
      {
        text: {
          zh: '对边理想 $I$，每条边生成一个无平方单项式。普通幂要求选出的 $k$ 条边的乘积整除 $x^w$；符号幂要求每个顶点覆盖的总权至少为 $k$。因此恰在 $\\nu_w<k\\le\\tau_w$ 时，$x^w$ 属于符号幂而不属于普通幂。',
          en: 'Each edge generates a squarefree monomial of the edge ideal $I$. Ordinary membership requires a product of $k$ edges dividing $x^w$. Symbolic membership requires every cover to have weight at least $k$. Thus $x^w$ separates the two powers exactly for $\\nu_w<k\\le\\tau_w$.',
        },
        source: edgeIdealSource,
      },
    ],
  },
  {
    id: 'symbolic-powers',
    title: {
      zh: '符号幂、点集消失阶与 Harbourne–Huneke 包含',
      en: 'Symbolic powers, vanishing orders and Harbourne–Huneke containment',
    },
    introduction: {
      zh: '一个多项式在每个点至少消失六阶，能否写成两个在点集上消失的形式的乘积之和，并且每项还带有次数至少为四的齐次系数？在复射影三维空间中，这正是 $N=3$、$s=1$、$r=2$ 时的问题。',
      en: 'Suppose a form vanishes to order at least six at each point of a finite set in complex projective three-space. Can it be written as a sum of products of two forms vanishing on the set, each product multiplied by a homogeneous coefficient of degree at least four? This is the case $N=3$, $s=1$, $r=2$.',
    },
    sections: [
      {
        title: {
          zh: '有限点集：从初始次数到理想包含',
          en: 'Finite point sets: from initial degrees to ideal membership',
        },
        problems: problems('symbolic-point-ordinary', 'symbolic-points'),
      },
      {
        title: { zh: '特征零：齐次根理想', en: 'Characteristic zero: homogeneous radical ideals' },
        problems: problems('symbolic-ordinary', 'symbolic-radical'),
      },
      {
        title: { zh: '正特征：统一指数', en: 'Positive characteristic: a uniform exponent' },
        problems: problems('symbolic-positive'),
      },
    ],
    notes: [
      {
        text: {
          zh: '定理 1.5 在特征零得到 $\\mathfrak m^r$。若极小素理想的最大高度 $h=2$，这已是所求的 $\\mathfrak m^{r(h-1)}$。正特征下，连指数 $r$ 的一般情形也需单独研究。',
          en: 'Theorem 1.5 gives $\\mathfrak m^r$ in characteristic zero. When the maximum height $h$ of the minimal primes is two this equals the target $\\mathfrak m^{r(h-1)}$. In positive characteristic even the uniform exponent $r$ is a separate question.',
        },
        source: resurgenceSource,
      },
    ],
  },
  {
    id: 'rational-negativity',
    title: { zh: '有理曲面的加权负性与 nef 锥边界', en: 'Weighted negativity and the nef cone of a rational surface' },
    introduction: {
      zh: '在同一个平面吹起曲面上，固定直线拉回作权重已有线性估计。换成任意大且 nef 的整除子 $D$ 后，交数 $n=D\\cdot C$ 可能远小于平面次数 $d$。对二次界，值得追踪的是 $n/\\sqrt d$ 趋于零的曲线与除子对。',
      en: 'On a fixed blowup of the plane a linear estimate is available for the pullback of a line. With arbitrary big and nef integral divisors $D$, the intersection $n=D\\cdot C$ can be much smaller than the plane degree $d$. For the quadratic bound the critical sequences have $n/\\sqrt d$ tending to zero.',
    },
    sections: [
      {
        title: { zh: '有理曲面与变化的权重', en: 'Rational surfaces and varying weights' },
        problems: problems('rational-linear', 'rational-quadratic'),
      },
      {
        title: { zh: '固定互异点的平面吹起', en: 'Blowing up fixed distinct points' },
        problems: problems('negativity-plane', 'plane-linear', 'plane-quadratic'),
      },
    ],
    notes: [
      {
        text: {
          zh: '在固定光滑复射影曲面上，有界负性等价于所有整伪有效除子的 Zariski 分解存在统一公分母。这个等价性针对未加权的界；例外曲线自交为 $-1$，所以平面吹起时只需另外控制严格变换。',
          en: 'On a fixed smooth complex projective surface, bounded negativity is equivalent to a common denominator for the Zariski decompositions of all integral pseudoeffective divisors. This concerns the unweighted bound. On a plane blowup exceptional curves have square $-1$, leaving only strict transforms to control.',
        },
        source: {
          title:
            'Bauer, Pokora & Schmitz · On the boundedness of the denominators in the Zariski decomposition on surfaces',
          url: 'https://arxiv.org/abs/1411.2431',
        },
      },
    ],
  },
  {
    id: 'weighted-negativity',
    title: { zh: '加权有界负性与 Seshadri 常数', en: 'Weighted bounded negativity and Seshadri constants' },
    introduction: {
      zh: '一条曲线在某点的重数，相对于它在丰沛线丛下的次数，能有多大？吹起该点后，重数的平方恰好是自交数的下降量。这个等式把曲面的负曲线与局部正性联系起来。加权问题中的 $D$ 是整 Cartier 除子，正交数 $D\\cdot C$ 至少为 1。',
      en: 'How large can the multiplicity of a curve at a point be relative to its degree for an ample line bundle? Blowing up the point decreases self-intersection by the square of the multiplicity. This connects negative curves to local positivity. The weights use integral Cartier divisors $D$, so positive intersections $D\\cdot C$ are at least one.',
    },
    sections: [
      {
        title: { zh: '从常数界到线性和二次权重', en: 'From a constant bound to linear and quadratic weights' },
        problems: problems('negativity', 'weighted-linear', 'weighted-quadratic'),
      },
      {
        title: { zh: '固定点与变化的点', en: 'Fixed and varying points' },
        problems: problems('seshadri-point', 'seshadri-global'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Bauer 等人的命题 3.7.2 在 $Y=\\operatorname{Bl}_x X$ 上使用二次加权界。得到的常数依赖于 $Y$，因而可能依赖于吹起中心 $x$。',
          en: 'Proposition 3.7.2 of Bauer et al. uses a quadratic weighted bound on $Y=\\operatorname{Bl}_x X$. The resulting constant depends on $Y$ and may therefore depend on the center $x$.',
        },
        source: seriesSource,
      },
    ],
  },
  {
    id: 'hirzebruch',
    title: { zh: 'Hirzebruch 曲面：负截面与线性系', en: 'Hirzebruch surfaces: negative sections and linear systems' },
    introduction: {
      zh: '曲面 $\\mathbb F_e=\\mathbb P(\\mathcal O\\oplus\\mathcal O(e))$ 由 $\\mathbb P^1$ 上的秩二向量丛射影化得到。取 $e\\ge2$，它自带一条自交为 $-e$ 的负截面。吹起非常一般点后，会出现自交数更小的整曲线吗？另一个问题是有效 nef 除子的截面维数是否符合预期。',
      en: 'The ruled surface $\\mathbb F_e=\\mathbb P(\\mathcal O\\oplus\\mathcal O(e))$ over $\\mathbb P^1$ has a section of square $-e$ for $e\\ge2$. After blowing up very general points, can an integral curve have smaller square? A separate question asks whether effective nef divisors have the expected number of sections.',
    },
    sections: [
      {
        title: { zh: '分类、锐界与有界性', en: 'Classification, sharp bound and boundedness' },
        problems: problems('hirzebruch-curves', 'hirzebruch-sharp', 'hirzebruch-bounded', 'negativity'),
      },
      {
        title: { zh: '有效除子的线性系', en: 'Linear systems of effective divisors' },
        problems: problems('hirzebruch-nef'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Jacob 与 Sebastian 的预印本在 $r\\le e+5$ 时证明分类和消失两个结论。本专题考察 $r\\ge e+6$ 的一般问题。例如 $e=2$ 时从八个点开始；这只是论文所给范围的分界。',
          en: 'Jacob and Sebastian’s preprint proves both classification and vanishing for $r\\le e+5$. We ask about the general range $r\\ge e+6$, starting at eight points for $e=2$. This cutoff describes the scope of that result.',
        },
        source: ruledSource,
      },
    ],
  },
  {
    id: 'negativity',
    title: { zh: '曲面上的有界负性与负曲线分类', en: 'Bounded negativity and the classification of negative curves' },
    introduction: {
      zh: '在一个固定的光滑复射影曲面上，整曲线的自交数能否趋于负无穷？在平面吹起上，问题化为比较次数平方与各点重数的平方和。当点避开参数空间中可数个真闭子集时，称它们为非常一般点。此时猜想进一步预言负曲线都是光滑有理的 $(-1)$ 曲线。',
      en: 'Can integral curves on a fixed smooth complex projective surface have self-intersection tending to negative infinity? On a plane blowup compare the square of the degree with the sum of squared multiplicities. At very general points, outside a countable union of proper closed subsets of the parameter space, every negative curve is conjectured to be a smooth rational $(-1)$-curve.',
    },
    sections: [
      {
        title: { zh: '固定曲面与点集', en: 'Fixed surfaces and configurations' },
        problems: problems('negativity', 'negativity-plane', 'negativity-general'),
      },
      {
        title: { zh: '从插值到负曲线分类', en: 'From interpolation to negative curves' },
        problems: problems('shgh', 'negativity-exceptional', 'negativity-unit'),
      },
    ],
    notes: [
      {
        text: {
          zh: '自交数 $-1$ 是数值条件。要称为 $(-1)$ 曲线，还要光滑且有理。对整曲线，算术亏格为零恰好保证这两个几何条件。',
          en: 'Self-intersection $-1$ is numerical. A $(-1)$-curve must also be smooth and rational. For an integral curve, arithmetic genus zero is equivalent to these two geometric conditions.',
        },
        source: deFernex,
      },
    ],
  },
  {
    id: 'shgh',
    title: { zh: 'SHGH 猜想与平面曲线的十点插值', en: 'SHGH and interpolation for plane curves at ten points' },
    introduction: {
      zh: '在十个点指定消失重数后，还剩多少个独立的平面曲线方程？这里讨论 Segre–Harbourne–Gimigliano–Hirschowitz 猜想的标准形。点在复射影平面上，避开可数个真闭子集。维数指向量空间维数，只有零多项式时记为 $0$。',
      en: 'How many independent plane equations remain after prescribing multiplicities at ten points? We study the standard form of the Segre–Harbourne–Gimigliano–Hirschowitz conjecture. Points are very general over the complex numbers, outside a countable union of proper closed subsets. We use vector space dimension, so the zero space has dimension $0$.',
    },
    sections: [
      {
        title: { zh: '从标准形到等重条件', en: 'From standard form to equal multiplicities' },
        problems: problems('shgh', 'shgh-uniform'),
      },
      {
        title: { zh: '固定十点与临界方阵', en: 'Ten points and the square case' },
        problems: problems('shgh-ten', 'shgh-ten-uniform', 'shgh-ten-square'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Nagata 不等式的近期进展解释了为何十点等重时 $d/m<\\sqrt{10}$ 没有曲线。临界方阵却可以落在这条界的上方，仍需检验消失条件的独立性。',
          en: 'Recent work on Nagata’s inequality explains emptiness for $d/m<\\sqrt{10}$ at ten equal multiplicities. Square systems can lie above this threshold, where independence of the conditions still needs proof.',
        },
        source: nagataSource,
      },
    ],
  },
  {
    id: 'lehmer',
    title: { zh: 'Lehmer 猜想、Mahler 测度与 Salem 数', en: 'Lehmer’s conjecture, Mahler measure and Salem numbers' },
    introduction: {
      zh: 'Lehmer 的十次多项式只有一个根在单位圆外，约为 $1.176280818$。能否找到更小的 Salem 数？把问题扩大到所有非零且不是单位根的代数整数，就要控制单位圆外所有共轭根的模之积。',
      en: 'Lehmer’s degree-ten polynomial has just one root outside the unit circle, approximately $1.176280818$. Is there a smaller Salem number? For arbitrary nonzero algebraic integers other than roots of unity, one must control the product of the moduli of all exterior conjugates.',
    },
    sections: [
      {
        title: { zh: '统一间隔与最优常数', en: 'A uniform gap and the sharp constant' },
        problems: problems('lehmer', 'lehmer-sharp'),
      },
      {
        title: { zh: 'Salem 数的下确界与最小值', en: 'Infimum and minimum for Salem numbers' },
        problems: problems('salem-gap', 'salem-minimum', 'salem-lehmer'),
      },
      {
        title: { zh: '从聚点研究最小值', en: 'Approaching the minimum through limit points' },
        problems: problems('salem-boyd'),
      },
    ],
    notes: [
      {
        text: {
          zh: '每个 Pisot 数都能从下方由 Salem 数逼近。若 Boyd 猜想成立，Salem 数的下确界就一定能达到。这个论证没有确定达到下确界的是哪一个数。',
          en: 'Every Pisot number is approached from below by Salem numbers. Boyd’s conjecture would therefore force the infimum of the Salem numbers to be attained, without identifying the minimizer.',
        },
        source: salemSource,
      },
    ],
  },
  {
    id: 'illumination',
    title: { zh: 'Hadwiger 照明猜想与凸体覆盖', en: 'Hadwiger’s illumination conjecture and covering convex bodies' },
    introduction: {
      zh: '用多少个方向，才能让凸体的每个边界点都沿某个方向进入内部？立方体需要 $2^d$ 个方向。猜想认为这对所有实凸体都足够。四维时可以从十六份缩小副本的覆盖入手；若再要求中心对称，还可以研究能否只选八对相反方向。',
      en: 'How many directions suffice to move every boundary point of a convex body into its interior along one of them? A cube needs $2^d$. The conjecture proposes this bound for all real convex bodies. In dimension four one can seek a cover by sixteen smaller copies. With central symmetry one can also ask whether eight opposite pairs suffice.',
    },
    sections: [
      {
        title: { zh: '普遍上界、等号与四维覆盖', en: 'Universal bound, equality and four-dimensional covers' },
        problems: problems('illumination', 'illumination-sharp', 'illumination-four'),
      },
      {
        title: { zh: '中心对称与成对方向', en: 'Central symmetry and opposite pairs' },
        problems: problems('illumination-symmetric', 'illumination-pairs', 'illumination-symmetric-four'),
      },
    ],
    notes: [
      {
        text: {
          zh: '这里讨论实凸体。Schejter 的预印本给出了复数情形中以多圆盘为极值体的猜想的反例。复维 $4$ 的例子至少需要 $32$ 个方向，超过多圆盘的 $31$，但按实维 $8$ 计算，Hadwiger 猜想允许 $256$ 个方向。',
          en: 'The questions here concern real bodies. Schejter’s preprint gives counterexamples to the proposed extremality of the complex polydisc. In complex dimension $4$ the example needs at least $32$ directions, beating the polydisc’s $31$. The real conjecture allows $256$ directions in real dimension $8$.',
        },
        source: {
          title: 'A. Schejter · Counterexamples to the complex illumination conjectures',
          url: 'https://arxiv.org/abs/2612.09159',
        },
      },
    ],
  },
  {
    id: 'chowla-sarnak',
    title: {
      zh: 'Chowla 与 Sarnak：乘性函数、相关与零熵系统',
      en: 'Chowla and Sarnak: multiplicative functions, correlations and zero entropy',
    },
    introduction: {
      zh: '连续三个整数的素因子总数之和，奇偶是否各占一半？这对应 Liouville 函数的三点普通平均。改用 $1/n$ 加权后，三点已有结果，四点仍是关键问题。全阶对数平均与零熵系统的正交性由 Tao 的定理联系起来。',
      en: 'Is the total number of prime factors of three consecutive integers, counted with multiplicity, even half the time? This is the ordinary three-point Liouville problem. With weights $1/n$, the three-point case is known and four points remain a key test. Tao’s theorem links the all-orders logarithmic problem to orthogonality against zero-entropy systems.',
    },
    sections: [
      {
        title: { zh: '普通平均与固定位移', en: 'Ordinary averages and fixed shifts' },
        problems: problems('chowla', 'chowla-three', 'chowla-four'),
      },
      {
        title: { zh: '零熵系统与对数平均', en: 'Zero entropy and logarithmic averages' },
        problems: problems('sarnak', 'chowla-log', 'chowla-four-log'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Lichtman 的预印本定理 1.1 给出相邻两点的 Möbius 和 $\\sum_{n\\le X}\\mu(n)\\mu(n+1)\\ll_\\varepsilon X/(\\log X)^{1-\\varepsilon}$，其中 $0<\\varepsilon<1$ 固定。$\\mu$ 在有平方素因子时为零，$\\lambda$ 始终取正负 1。这条界只涉及二点。',
          en: 'Theorem 1.1 of Lichtman’s preprint gives $\\sum_{n\\le X}\\mu(n)\\mu(n+1)\\ll_\\varepsilon X/(\\log X)^{1-\\varepsilon}$ for fixed $0<\\varepsilon<1$. The Möbius function vanishes on multiples of prime squares, while Liouville always takes values ±1. This bound concerns two points only.',
        },
        source: binaryMobiusSource,
      },
    ],
  },
  {
    id: 'normal-numbers',
    title: {
      zh: 'Borel 正规数猜想、√2 与稀疏二进制展开',
      en: 'Borel’s normal number conjecture, √2 and sparse binary expansions',
    },
    introduction: {
      zh: '在 $\\sqrt2$ 的二进制小数中，1 是否占一半？连续两位为 11 的比例是否趋于四分之一？正规性同时回答所有有限数字块的频率问题。对于 Erdős 第 247 题，只需排除代数无理数中 1 的下密度为零的情形。',
      en: 'Do ones account for half the fractional bits of $\\sqrt2$? Does the block 11 have frequency one quarter? Normality predicts frequencies for every finite block. For Erdős problem 247 it suffices to rule out lower density zero for the ones of an algebraic irrational.',
    },
    sections: [
      {
        title: { zh: '从任意整数底到二进制', en: 'From all integer bases to base two' },
        problems: problems('borel-normality', 'binary-normality'),
      },
      {
        title: { zh: '单个数字的频率与超越性', en: 'Digit frequencies and transcendence' },
        problems: problems('binary-balance', 'erdos-247'),
      },
      {
        title: { zh: '固定常数 √2', en: 'Fixing the number √2' },
        problems: problems('sqrt-two-normality', 'sqrt-two-balance'),
      },
    ],
  },
  {
    id: 'continued-fractions',
    title: {
      zh: '高次代数数的连分数：频率、无界性与几何平均',
      en: 'Algebraic continued fractions: frequencies, unboundedness and geometric means',
    },
    introduction: {
      zh: '对次数至少为 3 的实代数数，连分数的部分商会有多大？即使只看 $\\sqrt[3]{2}$，也还不知道部分商是否无界。这里把单项频率问题加强为对任意有限词的正规性问题。几何平均另列，因为它还受到罕见的大部分商影响。',
      en: 'How large can continued fraction digits be for a real algebraic number of degree at least three? Even for $\\sqrt[3]{2}$, unboundedness is open. We strengthen the single-digit question to normality for every finite block. The geometric mean is separate because it is sensitive to rare large digits.',
    },
    sections: [
      {
        title: { zh: '有限词与单项的出现频率', en: 'Block and digit frequencies' },
        problems: problems('cf-normality', 'cf-gauss-kuzmin'),
      },
      {
        title: { zh: '无界性与一个三次型', en: 'Unboundedness and a cubic form' },
        problems: problems('cf-unbounded', 'cf-cube-root-two'),
      },
      {
        title: { zh: '对数尾部的贡献', en: 'Contribution of the logarithmic tail' },
        problems: problems('cf-khinchin'),
      },
    ],
  },
  {
    id: 'littlewood',
    title: {
      zh: '丢番图逼近：Littlewood 猜想与混合版本',
      en: 'Diophantine approximation: classical and mixed Littlewood conjectures',
    },
    introduction: {
      zh: '经典问题要求同一分母 $q$ 使 $q\\|q\\alpha\\|\\,\\|q\\beta\\|$ 任意小。混合版把第二个距离换成整除权重 $|q|_D$。取 $D_k=p^k$ 得到 $p$ 进版，再固定 $p=2$，便可用倍增轨道的连分数研究反例。',
      en: 'The classical problem asks for a common denominator $q$ making $q\\|q\\alpha\\|\\,\\|q\\beta\\|$ arbitrarily small. The mixed version replaces the second distance with a divisibility weight $|q|_D$. Taking $D_k=p^k$ gives the $p$-adic problem. For $p=2$, continued fractions along doubling orbits offer a way to study potential exceptions.',
    },
    sections: [
      {
        title: { zh: '两个实数的共同分母', en: 'A common denominator for two reals' },
        problems: problems('littlewood'),
      },
      {
        title: { zh: '从整除链到倍增轨道', en: 'From divisibility chains to doubling orbits' },
        problems: problems('littlewood-mixed', 'littlewood-p-adic', 'littlewood-2-adic'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Moshchevitin 的预印本定理 1 构造了 $1,\\alpha,\\beta$ 在有理数域上线性无关的例子，使带平移的 $|q|\\,\\|q\\alpha-\\eta_1\\|\\,\\|q\\beta-\\eta_2\\|$ 对所有非零整数 $q$ 有统一正下界。反例针对非齐次版本，经典问题固定 $\\eta_1=\\eta_2=0$。',
          en: 'Theorem 1 of Moshchevitin’s preprint constructs rationally independent $1,\\alpha,\\beta$ and shifts for which $|q|\\,\\|q\\alpha-\\eta_1\\|\\,\\|q\\beta-\\eta_2\\|$ has a common positive lower bound for all nonzero integers $q$. This counters the inhomogeneous version. The classical question fixes $\\eta_1=\\eta_2=0$.',
        },
        source: { title: 'N. Moshchevitin · arXiv:2612.15829', url: 'https://arxiv.org/abs/2612.15829' },
      },
    ],
  },
  {
    id: 'multiple-zeta',
    title: { zh: '多重 ζ 值：周期、权与维数', en: 'Multiple zeta values: periods, weights and dimensions' },
    introduction: {
      zh: '权是指标之和，例如 $\\zeta(2,3)$ 和 $\\zeta(5)$ 同属权 5。把动机值映为实数时，同一权的基会不会变得线性相关？不同权的数值能否相互抵消？逐权维数公式与跨权直和性同时成立，就能反推周期映射单射。',
      en: 'Weight is the sum of the indices: $\\zeta(2,3)$ and $\\zeta(5)$ both have weight 5. On taking real periods, can a basis within a weight become dependent? Can values of different weights cancel? The dimension formula and directness together give injectivity of the period map.',
    },
    sections: [
      { title: { zh: '从动机值到实数', en: 'From motivic values to real numbers' }, problems: problems('mzv-periods') },
      {
        title: { zh: '同权关系与跨权关系', en: 'Relations within and across weights' },
        problems: problems('mzv-dimension', 'mzv-grading'),
      },
      {
        title: { zh: '权 5 和 6 的具体比值', en: 'Explicit ratios in weights 5 and 6' },
        problems: problems('mzv-weight-five', 'mzv-weight-six'),
      },
    ],
  },
  {
    id: 'dirichlet-beta',
    title: { zh: '狄利克雷 β 函数与 Catalan 常数', en: 'The Dirichlet beta function and Catalan’s constant' },
    introduction: {
      zh: '记 $G=\\beta(2)$。若 $G$ 是 $\\pi^2$ 的非零有理数倍，它仍然超越，但 $G/\\pi^2$ 却是有理数。这解释了为何单独研究 $G$ 与研究归一化比值需要不同的估计。',
      en: 'Write $G=\\beta(2)$. If $G$ were a nonzero rational multiple of $\\pi^2$, it would be transcendental yet $G/\\pi^2$ would be rational. This is why studying $G$ alone and studying the normalized ratio require different estimates.',
    },
    sections: [
      {
        title: { zh: '两个常数的多项式关系', en: 'Polynomial relations between two constants' },
        problems: problems('catalan-pi', 'catalan-transcendence'),
      },
      {
        title: { zh: '除以同次 π 幂之后', en: 'After normalization by powers of π' },
        problems: problems('even-beta-ratios', 'catalan-ratio'),
      },
      {
        title: { zh: '未经归一化的偶数点值', en: 'Unnormalized even values' },
        problems: problems('even-beta-linear', 'even-beta-irrational'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Sun 的预印本提出了 $G$ 无理性的加权尾和证明。这里不把单独的无理性列为开放条目；即使证明成立，也只排除一次有理系数关系。',
          en: 'Sun’s preprint proposes a proof of irrationality of $G$ using weighted tails. Irrationality alone is not listed as a separate open entry here. Even a valid proof would exclude only degree-one rational relations.',
        },
        source: { title: 'Z.-W. Sun · arXiv:2609.04176', url: 'https://arxiv.org/abs/2609.04176' },
      },
      {
        text: {
          zh: 'Wachs 对该论证中分母增长的估计提出质疑，特别讨论了素数 2 的贡献。质疑针对这一具体推导，不能据此判定 $G$ 有理，也不涵盖其他证明方法。',
          en: 'Wachs questions the denominator-growth estimate in that argument, in particular the contribution of the prime 2. This concerns one derivation, not the rationality of $G$ or the validity of other approaches.',
        },
        source: { title: 'D. Wachs · arXiv:2609.22339', url: 'https://arxiv.org/abs/2609.22339' },
      },
    ],
  },
  {
    id: 'odd-zeta',
    title: {
      zh: '奇数点 ζ 值：从代数独立性到无理值计数',
      en: 'Odd zeta values: from algebraic independence to irrationality counts',
    },
    introduction: {
      zh: '在 $1,\\zeta(3),\\ldots,\\zeta(s)$ 中，能选出多少个有理线性无关的数？其中有多少个无理数？前者的最大值 $D_s$ 与后者的个数 $N_s$ 满足 $D_s\\le N_s+1$，因为所有有理数都在 1 张成的空间里。计数下界不能直接反推维数下界。',
      en: 'Among $1,\\zeta(3),\\ldots,\\zeta(s)$, how many entries can we choose to be rationally independent? How many are irrational? The maximum independent size $D_s$ and the irrationality count $N_s$ satisfy $D_s\\le N_s+1$ since all rationals lie in the span of 1. A lower bound for the count does not directly give one for the dimension.',
    },
    sections: [
      {
        title: { zh: '多项式关系与单个常数', en: 'Polynomial relations and a single constant' },
        problems: problems('odd-zeta-algebraic', 'apery-transcendence'),
      },
      {
        title: { zh: '满维与逐项无理性', en: 'Full dimension and individual irrationality' },
        problems: problems('odd-zeta-linear', 'odd-zeta-irrational'),
      },
      {
        title: { zh: '无理值所占的比例', en: 'The proportion of irrational values' },
        problems: problems('odd-zeta-density'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Brown 在 2014 年将 $\\zeta(5)$ 无理性列为开放问题。Davidson 在 2026 年的预印本中给出另一种证明。这里将其列为逐项无理性问题的特例进展，不再单列为开放问题。正下密度是从文献的计数界出发选取的研究目标。',
          en: 'Brown listed irrationality of $\\zeta(5)$ as open in 2014. Davidson’s 2026 preprint gives another proof. It is included as progress on a special case, not as a separate open problem. Positive lower density is an editorial target motivated by counting bounds.',
        },
        source: { title: 'M. Davidson · arXiv:2612.06858', url: 'https://arxiv.org/abs/2612.06858' },
      },
    ],
  },
  {
    id: 'transcendence',
    title: {
      zh: '超越数论：Schanuel 猜想与代数独立性',
      en: 'Transcendence theory: Schanuel’s conjecture and algebraic independence',
    },
    introduction: {
      zh: '若输入在有理数域上线性无关且指数值都是代数数，Schanuel 猜想预言这些输入之间没有非平凡的有理系数多项式关系，由此可推出四指数猜想。换成输入 $1,i\\pi$，同一个下界则要求 $e$ 与 $\\pi$ 代数独立。',
      en: 'For rationally independent inputs with algebraic exponentials, Schanuel’s conjecture predicts algebraic independence of the logarithms, implying the four exponentials conjecture. For the inputs $1,i\\pi$, the same bound instead requires algebraic independence of $e$ and $\\pi$.',
    },
    sections: [
      {
        title: { zh: '输入与指数值生成的域', en: 'The field of inputs and exponentials' },
        problems: problems('schanuel'),
      },
      {
        title: { zh: '从对数到矩阵的秩', en: 'From logarithms to matrix rank' },
        problems: problems('logarithm-independence', 'four-exponentials'),
      },
      {
        title: { zh: '两个常数及其和', en: 'Two constants and their sum' },
        problems: problems('e-pi-independence', 'e-pi-sum'),
      },
    ],
  },
  {
    id: 'mandelbrot',
    title: { zh: '复动力系统：Mandelbrot 集与参数射线', en: 'Complex dynamics: the Mandelbrot set and parameter rays' },
    introduction: {
      zh: '对 $f_c(z)=z^2+c$，临界轨道是否有界决定了参数 $c$ 是否属于 Mandelbrot 集。局部连通性会给出连续的边界参数化。它的两个推论从不同位置出发：给定角度，射线是否着陆？给定边界点，是否有射线在那里着陆？',
      en: 'For $f_c(z)=z^2+c$, boundedness of the critical orbit determines membership in the Mandelbrot set. Local connectivity would give a continuous boundary parametrization. Two consequences start at opposite ends: given an angle, does its ray land? Given a boundary point, does some ray land there?',
    },
    sections: [
      {
        title: { zh: '参数空间的局部结构', en: 'Local structure of parameter space' },
        problems: problems('mandelbrot-mlc'),
      },
      {
        title: { zh: '从角度出发与从边界点出发', en: 'Starting from an angle or a boundary point' },
        problems: problems('mandelbrot-ray-landing', 'mandelbrot-accessibility'),
      },
      {
        title: { zh: '临界轨道与稳定性', en: 'Critical orbits and stability' },
        problems: problems('quadratic-hyperbolicity'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Wang 的预印本研究由参数与初值组成的点对 $(c,z)$。即使参数空间和对应的充满 Julia 集在各自的点处都局部连通，点对空间仍可能不局部连通。这个现象不是 MLC 的反例。',
          en: 'Wang studies pairs $(c,z)$ of parameters and initial points. The space of pairs can fail to be locally connected even where parameter space and the individual filled Julia set are both locally connected. This does not disprove MLC.',
        },
        source: {
          title: 'Y. Wang · Local Connectivity of the Filled Julia Set Bundle over the Mandelbrot Set',
          url: 'https://arxiv.org/abs/2610.11793',
        },
      },
    ],
  },
  {
    id: 'first-passage',
    title: {
      zh: '二维首次通过渗流：时间波动与路径偏移',
      en: 'Planar first-passage percolation: fluctuations and wandering',
    },
    introduction: {
      zh: '正方格上每条无向边的通行时间独立且均匀分布于 $[1,2]$。从原点到 $(n,0)$，走得最快需要多久，最快的路线会偏离横轴多远？KPZ 理论预测时间的标准差约为 $n^{1/3}$，横向偏移约为 $n^{2/3}$。两组问题中的 $2/3$ 分别描述时间的方差和路径的几何尺度。',
      en: 'Give each undirected square-lattice edge an independent uniform time in $[1,2]$. How long is the fastest trip from the origin to $(n,0)$, and how far does it stray from the axis? KPZ predicts standard deviation on scale $n^{1/3}$ and wandering on scale $n^{2/3}$. The two appearances of $2/3$ refer to time variance and geometric distance, respectively.',
    },
    sections: [
      {
        title: { zh: '固定端点的通行时间方差', en: 'Passage-time variance at fixed endpoints' },
        problems: problems('fpp-variance', 'fpp-variance-upper', 'fpp-variance-lower'),
      },
      {
        title: { zh: '最短路的横向偏移', en: 'Transversal wandering of the geodesic' },
        problems: problems('fpp-wandering', 'fpp-strip'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Armstrong 与 Bou-Rabee 的预印本在满足旋转不变性等条件的连续空间模型上给出方差的次线性幂次上界。正方格上的边权模型不具有任意角度的旋转不变性。',
          en: 'Armstrong and Bou-Rabee report a power saving for variance in a continuum model under hypotheses including rotational invariance. The square-lattice model is not invariant under arbitrary rotations.',
        },
        source: { title: 'Armstrong & Bou-Rabee · arXiv:2610.42124', url: 'https://arxiv.org/abs/2610.42124' },
      },
    ],
  },
  {
    id: 'self-avoiding-walks',
    title: { zh: '概率论：正方格上的自避游走', en: 'Probability theory: self-avoiding walks on the square lattice' },
    introduction: {
      zh: '固定步数 $n$，从原点出发，每步沿正方格的一条边行走，不重复访问任何顶点。第一组问题问有多少条这样的路径；第二组对这些路径等权取样，研究终点距离的二阶矩。标度理论给出两个指数预测，这里分别列出它们的较弱推论。',
      en: 'Fix a length $n$. Start at the origin and traverse edges of the square lattice without revisiting a vertex. The first questions count these walks. The second set assigns equal weight to each walk and studies the second moment of endpoint distance. Each predicted exponent is paired with weaker consequences.',
    },
    sections: [
      {
        title: { zh: '扣除指数增长后的路径数', en: 'Counting beyond exponential growth' },
        problems: problems('saw-count-exponent', 'saw-polynomial'),
      },
      {
        title: { zh: '终点的均方位移', en: 'Mean-square displacement of the endpoint' },
        problems: problems('saw-displacement', 'saw-superdiffusion', 'saw-power-saving'),
      },
    ],
  },
  {
    id: 'least-primes',
    title: { zh: '等差数列中的最小素数', en: 'Least primes in arithmetic progressions' },
    introduction: {
      zh: '按从小到大的顺序列出素数，模 $q$ 的最后一个既约剩余类何时首次出现？Wagstaff 研究典型模数下的等待时间。这里把 Fiori 的显式猜想、允许未知常数的统一界与更弱的幂次目标分开讨论。后两项是据此选取的研究问题。',
      en: 'List the primes in increasing order. When does the last reduced class modulo $q$ first appear? Wagstaff studied the typical waiting time. We distinguish Fiori’s explicit conjecture from two related research targets: a uniform bound with an unspecified constant and a weaker exponent bound.',
    },
    sections: [
      {
        title: { zh: '从显式常数到统一尺度', en: 'From an explicit constant to a uniform scale' },
        problems: problems('least-prime-fiori', 'least-prime-uniform'),
      },
      {
        title: { zh: '可取的 Linnik 指数', en: 'Admissible Linnik exponents' },
        problems: problems('least-prime-exponent'),
      },
    ],
  },
  {
    id: 'geometric-groups',
    title: { zh: '几何群论：双曲群与曲面子群', en: 'Geometric group theory: hyperbolic groups and surface subgroups' },
    introduction: {
      zh: '从闭曲面到分类空间 $K(G,1)$ 的映射可以表示同调类，但基本群上的诱导映射可能有核。怎样找到一个单射？如果还要求像子群拟凸，曲面上的内在距离与环境群中的距离就必须在粗尺度上可比。',
      en: 'A map from a closed surface to $K(G,1)$ can represent a homology class while having a kernel on fundamental groups. How can one find an injection? Quasiconvexity asks in addition that intrinsic and ambient distances be comparable at large scales.',
    },
    sections: [
      {
        title: { zh: '单端条件与子群畸变', en: 'One end and subgroup distortion' },
        problems: problems('surface-subgroup', 'quasiconvex-surface'),
      },
      {
        title: { zh: '从同调类到基本群单射', en: 'From homology classes to injections' },
        problems: problems('surface-nonzero-homology'),
      },
    ],
    notes: [
      {
        text: {
          zh: 'Cannon 猜想：2026 年 10 月的预印本提出了证明，讨论的是边界同胚于 $S^2$ 的双曲群。此处不判定证明，也不将该情形推广到任意单端双曲群。',
          en: 'Cannon’s conjecture: an October 2026 preprint proposes a proof for hyperbolic groups with boundary homeomorphic to $S^2$. We do not assess the proof or extrapolate to arbitrary one-ended hyperbolic groups.',
        },
        source: { title: 'OpenAI · A Modulus Proof of Cannon’s Conjecture', url: 'https://doi.org/10.83295/tn77-jcgb' },
      },
      {
        text: {
          zh: '剩余有限性：Lee 与 Miasnikov 的预印本报告了非剩余有限的无挠双曲群。此处不独立核定构造。Agol、Groves 与 Manning 关于拟凸子群可分性的条件定理假设所有双曲群都剩余有限，而非仅假设给定群剩余有限。',
          en: 'Residual finiteness: Lee and Miasnikov report torsion-free hyperbolic groups that are not residually finite. We do not independently verify the construction. The conditional separability theorem of Agol, Groves and Manning assumes residual finiteness of all hyperbolic groups, not just the group at hand.',
        },
        source: { title: 'Lee & Miasnikov · arXiv:2612.02155', url: 'https://arxiv.org/abs/2612.02155' },
      },
    ],
  },
  {
    id: 'topology',
    title: { zh: '低维拓扑：四维流形与切片结', en: 'Low-dimensional topology: four-manifolds and slice knots' },
    introduction: {
      zh: '沿嵌入的三维球面切开标准 $S^4$，得到的两个拓扑球是否也是光滑标准球？在标准 $B^4$ 中，若一个结已是光滑圆盘的边界，能否另选一张没有内部极大值的圆盘？两问分别约束环境的光滑结构与圆盘的嵌入方式。',
      en: 'Cut the standard $S^4$ along an embedded three-sphere. Are the resulting topological balls smoothly standard? In the standard $B^4$, if a knot bounds a smooth disc, can one choose a disc with no interior maxima? These questions concern the ambient smoothing and the embedding of the disc, respectively.',
    },
    notes: [
      {
        text: {
          zh: '光滑四维 Poincaré 猜想讨论所有光滑同伦四维球面。Verjovsky 在 2026 年 12 月的预印本中以新提出的反例成立为假设。这里暂不判定该反例，亦不据此推断标准 $S^4$ 中的 Schoenflies 猜想。',
          en: 'Smooth four-dimensional Poincaré concerns all smooth homotopy four-spheres. Verjovsky’s December 2026 preprint assumes the proposed counterexamples for its conclusions. Their validity is not assessed here, and no conclusion about Schoenflies in the standard $S^4$ is inferred.',
        },
        source: { title: 'A. Verjovsky · arXiv:2612.09805', url: 'https://arxiv.org/abs/2612.09805' },
      },
    ],
    sections: [
      {
        title: { zh: '标准四维球面中的嵌入', en: 'Embeddings in the standard four-sphere' },
        problems: problems('smooth-schoenflies'),
      },
      {
        title: { zh: '自旋结构与交叉型', en: 'Spin structures and intersection forms' },
        problems: problems('spin-eleven-eighths'),
      },
      {
        title: { zh: '切片圆盘与结群', en: 'Slice discs and knot groups' },
        problems: problems('slice-ribbon', 'fibered-slice-ribbon', 'homotopy-ribbon'),
      },
    ],
  },
  {
    id: 'diophantine',
    title: { zh: '丢番图猜想与有理点', en: 'Diophantine conjectures and rational points' },
    introduction: {
      zh: '取射影直线上的 $0,1,\\infty$ 为边界，Vojta 的截断计数只记录哪些素数整除 $abc$。取空边界，问题转向一般型簇上有理点的分布。固定数域后，亏格至少为二的每条光滑射影曲线都只有有限多个有理点。再固定亏格，能否给出统一上界？',
      en: 'With $0,1,\\infty$ as boundary on the projective line, Vojta’s truncated count records which primes divide $abc$. With empty boundary the question shifts to points on varieties of general type. Over a fixed number field, each smooth projective curve of genus at least two has finitely many rational points. At fixed genus, is there a uniform bound?',
    },
    sections: [
      {
        title: { zh: '高度与截断计数', en: 'Heights and truncated counting' },
        problems: problems('vojta-truncated', 'abc'),
      },
      {
        title: { zh: '一般型簇的有理点', en: 'Points on varieties of general type' },
        problems: problems('bombieri-lang'),
      },
      {
        title: { zh: '从逐条有限到统一有界', en: 'From finiteness to uniformity' },
        problems: problems('curve-uniformity', 'genus-two-uniformity'),
      },
    ],
  },
  {
    id: 'mmp',
    title: { zh: '双有理几何与极小模型纲领（MMP）', en: 'Birational geometry and the minimal model program (MMP)' },
    introduction: {
      zh: '对复射影 klt 对，翻转终止问的是每一种负射线选择能否在有限步内结束。若已得到 $K_X+\\Delta$ 为 nef 的模型，非消失要找出一个非零截面，丰沛性要让同一倍数的截面在每一点生成线丛。Kawamata 的问题另给一个 Cartier 除子，要求不取倍数就有截面。',
      en: 'For complex projective klt pairs, termination concerns every choice of negative rays. Once $K_X+\\Delta$ is nef, nonvanishing asks for a section of some multiple, while abundance asks for one multiple generated everywhere by its sections. Kawamata asks for a section of a separately specified Cartier divisor without taking a multiple.',
    },
    sections: [
      { title: { zh: '翻转序列', en: 'Sequences of flips' }, problems: problems('klt-flip-termination') },
      {
        title: { zh: '从数值条件到线性系', en: 'From numerical conditions to linear systems' },
        problems: problems('log-nonvanishing', 'log-abundance', 'nef-nonvanishing'),
      },
      {
        title: { zh: '指定除子的截面', en: 'Sections of a specified divisor' },
        problems: problems('kawamata-effective-nonvanishing'),
      },
    ],
  },
  {
    id: 'cycles',
    title: { zh: '代数循环与动机', en: 'Algebraic cycles and motives' },
    introduction: {
      zh: '一个循环的上同调类保留了哪些信息？Hodge 与 Tate 猜想分别在复数域与有限域上追问循环类映射的像。标准猜想把问题转向 $X\\times X$ 上的对应，试图用代数循环分解上同调。Bloch–Beilinson 滤过则预言了核的结构：即使两个点的上同调类相同，它们在 Chow 群中也未必相等。',
      en: 'What does the cohomology class of a cycle remember? Hodge and Tate ask about the image of the cycle class map over the complex numbers and finite fields. The standard conjectures seek correspondences on $X\\times X$ that split cohomology. The Bloch–Beilinson filtration predicts structure in the kernel: two points with the same cohomology class may still differ in the Chow group.',
    },
    sections: [
      {
        title: { zh: '循环类映射的像', en: 'The image of the cycle class map' },
        problems: problems('hodge', 'tate-finite-fields'),
      },
      {
        title: { zh: '代数对应与标准猜想', en: 'Correspondences and standard conjectures' },
        problems: problems('lefschetz-standard', 'kunneth-standard', 'numerical-standard'),
      },
      {
        title: { zh: '零循环与 Albanese 核', en: 'Zero-cycles and the Albanese kernel' },
        problems: problems('bloch-correspondences', 'bloch-regular-surfaces'),
      },
    ],
  },
  {
    id: 'langlands',
    title: { zh: 'Langlands 纲领：自守性与函子性', en: 'Langlands: automorphy and functoriality' },
    introduction: {
      zh: '有限像的 Galois 表示已能在零次上同调中找到，为什么它的自守性仍是问题？从几何来源到 $\\mathrm{GL}_n$ 的尖点表示，需要解释几乎所有素数处的 Frobenius 数据。函子性则从已有的自守表示出发，问变换后的局部参数能否再次来自一个整体表示。',
      en: 'Finite-image Galois representations already occur in degree-zero cohomology. Why is their automorphy still open? A cuspidal representation of $\\mathrm{GL}_n$ must account for Frobenius data at almost every prime. Functoriality starts with an automorphic representation and asks whether transformed local parameters come from another global representation.',
    },
    sections: [
      {
        title: { zh: '从局部条件到几何来源', en: 'From local conditions to geometry' },
        problems: problems('fontaine-mazur'),
      },
      {
        title: { zh: '原域上的自守性', en: 'Automorphy over the original field' },
        problems: problems('galois-automorphy', 'artin-automorphy'),
      },
      {
        title: { zh: '对称幂与无穷处参数', en: 'Symmetric powers and the place at infinity' },
        problems: problems('symmetric-power-functoriality', 'maass-symmetric-powers'),
      },
    ],
  },
  {
    id: 'bsd',
    title: { zh: '椭圆曲线：BSD 与 Selmer 群', en: 'Elliptic curves: BSD and Selmer groups' },
    introduction: {
      zh: '对 $E/\\mathbb Q$，中心消失阶、有理点的秩和 Selmer 余秩是三个不同的量。BSD 秩等式比较前两个；Kummer 正合列把后两个的差归结到 Tate–Shafarevich 群。精细 BSD 公式还预测这个群的阶如何进入中心首项。',
      en: 'For $E/\\mathbb Q$, the central order of vanishing, rational rank and Selmer corank are distinct invariants. BSD compares the first two. A Kummer sequence relates the last two through the Tate–Shafarevich group, whose order also enters the refined leading term.',
    },
    sections: [
      { title: { zh: '中心首项', en: 'The leading term' }, problems: problems('bsd-refined') },
      {
        title: { zh: '消失阶与独立有理点', en: 'Vanishing order and independent points' },
        problems: problems('bsd-rank', 'bsd-rank-two'),
      },
      {
        title: { zh: '局部可解性与下降', en: 'Local solubility and descent' },
        problems: problems('sha-finite', 'selmer-two-corank'),
      },
    ],
  },
  {
    id: 'zeta',
    title: { zh: '黎曼 ζ 函数：零点与矩', en: 'Riemann zeta: zeros and moments' },
    introduction: {
      zh: '黎曼假设约束零点的位置，Lindelöf 猜想约束临界线上的峰值。连接二者的是每个固定阶数的矩估计。即便得到 $T(\\log T)^{k^2}$ 量级的上界，也还需要额外论证才能确定渐近首项常数。',
      en: 'RH constrains the location of zeros, while Lindelöf constrains peaks on the critical line. Bounds for moments of every fixed order connect them. Even an upper bound of order $T(\\log T)^{k^2}$ does not by itself identify the leading constant.',
    },
    sections: [
      { title: { zh: '零点的位置', en: 'Location of zeros' }, problems: problems('riemann-hypothesis') },
      {
        title: { zh: '平均增长与首项常数', en: 'Mean values and leading constants' },
        problems: problems('zeta-moment-upper', 'zeta-moment-asymptotic'),
      },
      { title: { zh: '逐点界', en: 'Pointwise bounds' }, problems: problems('lindelof') },
    ],
  },
  {
    id: 'derived-categories',
    title: { zh: '导出范畴与动机', en: 'Derived categories and motives' },
    introduction: {
      zh: '两个问题以导出等价为连接点。Kawamata 从典范除子在共同解消上的拉回出发，问能否得到导出等价。Orlov 则从导出等价出发，问能否恢复有理 Chow 动机。这里仅讨论 DK 猜想的 $K$ 等价方向。',
      en: 'Derived equivalence is the conclusion in Kawamata’s question and the hypothesis in Orlov’s. The former starts with pullbacks of canonical divisors, the latter asks what survives in rational Chow motives. Only the $K$-equivalence part of the DK conjecture is considered.',
    },
    sections: [
      {
        title: { zh: '从双有理几何到范畴', en: 'From birational geometry to categories' },
        problems: problems('dk-equivalence'),
      },
      {
        title: { zh: '从范畴到代数对应', en: 'From categories to algebraic correspondences' },
        problems: problems('orlov-chow'),
      },
    ],
  },
  {
    id: 'arithmetic-dynamics',
    title: { zh: '二次算术动力系统', en: 'Quadratic arithmetic dynamics' },
    introduction: {
      zh: '对 $f_c(z)=z^2+c$，每个有限轨道最终进入一个周期。周期长度的精确上界和所有有理预周期点总数的一致上界是不同问题，后者还涉及进入周期前的前像树。',
      en: 'Every finite orbit of $f_c(z)=z^2+c$ eventually enters a cycle. A sharp bound on period length and a uniform bound on the number of rational preperiodic points ask different questions: the latter also concerns trees of preimages.',
    },
    sections: [
      {
        title: { zh: '周期与前像树', en: 'Cycles and preimage trees' },
        problems: problems('quadratic-periods', 'quadratic-uniformity'),
      },
    ],
  },
  {
    id: 'plethysm',
    title: { zh: '对称幂与重数', en: 'Symmetric powers and multiplicities' },
    introduction: {
      zh: '在 $ab$ 个元素的等块划分中交换块数和块大小，得到两个置换表示。Foulkes 猜想比较其不可约分量的重数，Zhu 则提出在保留分次的商环之间构造满射。',
      en: 'Swapping the number and size of blocks in partitions of $ab$ elements gives two permutation representations. Foulkes compares irreducible multiplicities. Zhu proposes a surjection between graded quotient rings.',
    },
    sections: [
      {
        title: { zh: '从重数比较到分次结构', en: 'From multiplicities to graded structure' },
        problems: problems('foulkes', 'foulkes-ideals'),
      },
    ],
  },
  {
    id: 'minimal-hypersurfaces',
    title: { zh: '极小超曲面', en: 'Minimal hypersurfaces' },
    introduction: {
      zh: '在单位球面的闭极小超曲面上，常标量曲率等价于 $S=|A|^2$ 恒定。第二间隙问题只要求排除一段数值，强陈省身猜想则要求整个主曲率谱恒定。两者均限于余维一。',
      en: 'For closed minimal hypersurfaces in the unit sphere, constant scalar curvature means $S=|A|^2$ is constant. The second gap excludes one interval; the strong Chern conjecture asks for a constant principal curvature spectrum. Both questions concern codimension one.',
    },
    sections: [
      {
        title: { zh: '等参性与第二间隙', en: 'Isoparametricity and the second gap' },
        problems: problems('chern-isoparametric', 'chern-second-gap'),
      },
    ],
  },
  {
    id: 'prime-gaps',
    title: { zh: '素数间距与元组', en: 'Prime gaps and tuples' },
    introduction: {
      zh: '已知有无穷多对相邻素数的间距不超过 $246$，但筛法没有指定是哪一个间距。固定平移模式以后，还要区分两件事：这个模式能否反复出现，以及它出现得有多频繁。',
      en: 'Infinitely many consecutive prime pairs have gap at most $246$, but the sieve does not tell us which gap recurs. For a fixed pattern, distinguish whether it occurs infinitely often from how frequently it occurs.',
    },
    sections: [
      {
        title: { zh: '固定模式的存在性', en: 'Existence for a fixed pattern' },
        problems: problems('prime-tuples', 'twin-primes'),
      },
      {
        title: { zh: '局部密度与渐近计数', en: 'Local densities and asymptotic counts' },
        problems: problems('prime-tuples-asymptotic', 'twin-primes-asymptotic'),
      },
      {
        title: { zh: '换一个尺度：平均间距归一化', en: 'Changing scale: gaps relative to the mean' },
        problems: problems('erdos-5'),
      },
    ],
  },
  {
    id: 'planar-distances',
    title: { zh: '平面距离集', en: 'Planar distance sets' },
    introduction: {
      zh: '有限点集问有多少个不同距离，分形集合则问距离集有多大。对 $\\dim_H E>1$ 的平面紧集，固定一个中心就得到正长度比允许所有点对更强；满维则是比正长度更弱的目标。',
      en: 'For finite sets one counts distinct distances. For compact planar sets with $\\dim_H E>1$, positive length from a single pin implies positive length for all pairs taken together, which in turn implies full dimension.',
    },
    sections: [
      {
        title: { zh: '有限点集：距离的个数', en: 'Finite sets: counting distances' },
        problems: problems('erdos-89', 'erdos-98'),
      },
      {
        title: {
          zh: '紧集：从满维到固定中心的正测度',
          en: 'Compact sets: from full dimension to a positive-length pinned set',
        },
        problems: problems('falconer-dimension', 'falconer-plane', 'falconer-pinned'),
      },
    ],
  },
  {
    id: 'four-cycles',
    title: { zh: '图中的四圈', en: 'Four-cycles in graphs' },
    introduction: {
      zh: '两点有两个不同的公共邻点就出现四圈 $C_4$。在一般图中，可以考察边数或最小度达到什么条件时四圈被迫出现。限制宿主图为超立方体，或同时限制补图中的团数，会怎样改变这一问题？',
      en: 'Two vertices with two distinct common neighbors give a four-cycle $C_4$. Edge count and minimum degree offer different ways of forcing it. What changes for a hypercube host, or if one also bounds the clique number of the complement?',
    },
    sections: [
      {
        title: { zh: '一般图：边数与最小度', en: 'General graphs: size and minimum degree' },
        problems: problems('erdos-60', 'erdos-85'),
      },
      {
        title: { zh: '宿主图与补图的限制', en: 'Constraints on the host and the complement' },
        problems: problems('erdos-86', 'erdos-159'),
      },
    ],
  },
];

export function topicsFor(problem: OpenProblem) {
  return researchTopics.filter(topic => topic.sections.some(section => section.problems.includes(problem)));
}

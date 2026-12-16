import type { OpenProblem } from './openProblems';
import { primeTupleTimeline, twinPrimeTimeline } from './researchTimeline';

const maynard = {
  title: 'J. Maynard · Small gaps between primes, p. 1, Prime k-tuples conjecture',
  url: 'https://arxiv.org/pdf/1311.4600#page=1',
};
const polymath = {
  title: 'D. H. J. Polymath · Variants of the Selberg sieve, and bounded intervals containing many primes, Theorem 1.4',
  url: 'https://arxiv.org/pdf/1407.4897#page=2',
};
const hardyLittlewood = {
  title: 'G. H. Hardy & J. E. Littlewood · Some problems of “Partitio numerorum”; III (1923)',
  url: 'https://doi.org/10.1007/BF02403921',
};
const tupleFormula = {
  title: 'MathWorld · k-Tuple Conjecture, equations (1)–(4)',
  url: 'https://mathworld.wolfram.com/k-TupleConjecture.html',
};
const twins = {
  title: 'MathWorld · Twin Prime Conjecture',
  url: 'https://mathworld.wolfram.com/TwinPrimeConjecture.html',
};

export const primeTupleProblems: OpenProblem[] = [
  {
    id: 'prime-tuples',
    timeline: primeTupleTimeline,
    field: 'primes',
    checked: '2026-12-14',
    title: { zh: '可容许素数元组的无穷性', en: 'Infinitely many translates of an admissible prime tuple' },
    statement: {
      zh: '固定 $k\\ge 2$ 个互异整数构成的集合 $H$。若对每个素数 $q$ 都有 $|H\\bmod q|<q$，称 $H$ 可容许。对每个这样的 $H$，是否有无穷多个正整数 $n$ 使所有 $n+h$（$h\\in H$）同时为素数？',
      en: 'Fix a set $H$ of $k\\ge 2$ distinct integers. Call it admissible if $|H\\bmod q|<q$ for every prime $q$. For every admissible $H$, are there infinitely many positive integers $n$ for which all $n+h$, $h\\in H$, are prime?',
    },
    known: {
      zh: '若某个模数 $q$ 的剩余类被占满，则每次平移都有一项被 $q$ 整除，至多有限次能全部为素数。反过来，Maynard 的筛法对任意固定 $m$，能在充分大的可容许元组中让至少 $m$ 项同时为素数，且有无穷多次这样的平移。',
      en: 'Covering all residues modulo a prime forces a multiple of it in every translate, leaving at most finitely many exceptions. For fixed $m$, Maynard’s sieve gives infinitely many translates with at least $m$ primes in every sufficiently large admissible tuple.',
    },
    gap: {
      zh: '可容许性是否已经充分？让某些位置同时为素数，仍未保证给定的全部 $k$ 个位置都为素数。',
      en: 'Is admissibility sufficient? Producing primes in some positions does not force primality in all $k$ prescribed positions.',
    },
    direction: {
      zh: '比较筛权下素数项个数的一阶矩与高阶阶乘矩，找出检测所有位置同时为素数时需要额外控制的相关项。',
      en: 'Compare the first and higher factorial moments of the number of prime entries under sieve weights. Isolate the correlations needed to detect simultaneous primality in all positions.',
    },
    source: maynard,
    references: [polymath, tupleFormula],
  },
  {
    id: 'twin-primes',
    timeline: twinPrimeTimeline,
    field: 'primes',
    checked: '2026-12-14',
    parent: {
      id: 'prime-tuples',
      kind: 'special',
      explanation: {
        zh: '取 $H=\\{0,2\\}$。模 $2$ 只占一个剩余类，模每个奇素数至多占两个，故这个二元组可容许。',
        en: 'Take $H=\\{0,2\\}$. It occupies one residue modulo $2$ and at most two modulo each odd prime, so this pair is admissible.',
      },
    },
    title: { zh: '孪生素数猜想：固定间距为二', en: 'Twin primes: a prescribed gap of two' },
    statement: {
      zh: '是否有无穷多个素数 $p$ 使 $p+2$ 也是素数？等价地，若 $p_n$ 是第 $n$ 个素数，是否有 $\\liminf_{n\\to\\infty}(p_{n+1}-p_n)=2$？',
      en: 'Are there infinitely many primes $p$ such that $p+2$ is also prime? Equivalently, writing $p_n$ for the $n$th prime, is $\\liminf_{n\\to\\infty}(p_{n+1}-p_n)=2$?',
    },
    known: {
      zh: 'Polymath 的定理 1.4 无条件给出上述下极限至多为 $246$。因此至少有一个不超过 $246$ 的正偶数间距出现无穷多次。',
      en: 'Theorem 1.4 of Polymath bounds this lower limit by $246$ unconditionally. Thus some positive even gap at most $246$ recurs infinitely often.',
    },
    gap: {
      zh: '怎样从存在某个反复出现的有界间距，推进到指定间距 $2$ 反复出现？',
      en: 'How can one force the particular gap $2$ rather than some recurring bounded gap?',
    },
    direction: {
      zh: '对固定二元组分析筛法的奇偶障碍，区分能排除小素因子的估计和能区分素数与两个大素数之积的估计。',
      en: 'Analyze the sieve parity obstruction for this fixed pair. Separate estimates excluding small factors from those distinguishing primes from products of two large primes.',
    },
    source: polymath,
    references: [twins, maynard],
  },
  {
    id: 'prime-tuples-asymptotic',
    field: 'primes',
    checked: '2026-12-14',
    parent: {
      id: 'prime-tuples',
      kind: 'stronger',
      explanation: {
        zh: '可容许时奇异级数严格为正，所预测的主项趋于无穷。无穷性本身不确定增长率或首项常数。',
        en: 'For admissible tuples the singular series is positive, so the predicted main term diverges. Infinitude alone specifies neither the growth rate nor the leading constant.',
      },
    },
    title: { zh: 'Hardy–Littlewood 素数元组渐近公式', en: 'The Hardy–Littlewood prime tuple asymptotic' },
    statement: {
      zh: '固定含 $k\\ge 2$ 个互异整数的集合 $H$，对每个素数 $q$ 设 $\\nu_q=|H\\bmod q|<q$。记 $N_H(x)$ 为使 $n+H$ 全为素数的正整数 $n\\le x$ 的个数。是否有\n$$N_H(x)\\sim\\mathfrak S(H)\\frac{x}{(\\log x)^k},\\qquad \\mathfrak S(H)=\\prod_{q\\ {\\rm prime}}\\frac{1-\\nu_q/q}{(1-1/q)^k}\\,?$$',
      en: 'Fix a set $H$ of $k\\ge 2$ distinct integers with $\\nu_q=|H\\bmod q|<q$ for every prime $q$. Let $N_H(x)$ count positive integers $n\\le x$ for which all elements of $n+H$ are prime. Is it true that\n$$N_H(x)\\sim\\mathfrak S(H)\\frac{x}{(\\log x)^k},\\qquad \\mathfrak S(H)=\\prod_{q\\ {\\rm prime}}\\frac{1-\\nu_q/q}{(1-1/q)^k}\\,?$$',
    },
    known: {
      zh: '对充分大的 $q$，有 $\\nu_q=k$，局部因子为 $1+O_H(q^{-2})$。可容许性保证其余有限个因子均为正，因此乘积收敛到正数。',
      en: 'For sufficiently large $q$, one has $\\nu_q=k$, so the local factor is $1+O_H(q^{-2})$. Admissibility keeps all remaining factors positive. The product therefore converges to a positive number.',
    },
    gap: {
      zh: '有限个素数上的局部密度可以精确计算。对单个固定的 $H$，怎样证明它们给出的主项正确？',
      en: 'Local densities at finitely many primes are explicit. How can one prove the predicted main term for an individual fixed $H$?',
    },
    direction: {
      zh: '先考察 $\\sum_{n\\le x}\\prod_{h\\in H}\\Lambda(n+h)$，其中 $\\Lambda$ 为 von Mangoldt 函数。分离素数幂的贡献，记录从对平移模式取平均转向固定模式所缺的误差估计。',
      en: 'Study $\\sum_{n\\le x}\\prod_{h\\in H}\\Lambda(n+h)$ with the von Mangoldt function $\\Lambda$. Separate prime powers and identify the missing error control when passing from averaged patterns to a fixed one.',
    },
    source: hardyLittlewood,
    references: [tupleFormula, maynard],
  },
  {
    id: 'twin-primes-asymptotic',
    field: 'primes',
    checked: '2026-12-14',
    parent: {
      id: 'twin-primes',
      kind: 'stronger',
      explanation: {
        zh: '主项随 $x$ 趋于无穷，故渐近公式推出孪生素数无穷多。这也是一般计数猜想在 $H=\\{0,2\\}$ 的特例。',
        en: 'The main term diverges with $x$, implying infinitely many twin primes. This is also the case $H=\\{0,2\\}$ of the general counting conjecture.',
      },
    },
    title: { zh: '孪生素数计数的首项常数', en: 'The leading constant for counting twin primes' },
    statement: {
      zh: '令 $\\pi_2(x)$ 计数较小素数 $p\\le x$ 的孪生素数对 $(p,p+2)$。定义 $C_2=\\prod_{q>2}(1-1/(q-1)^2)$，乘积遍历奇素数。是否有 $\\pi_2(x)\\sim 2C_2 x/(\\log x)^2$？',
      en: 'Let $\\pi_2(x)$ count twin prime pairs $(p,p+2)$ with smaller prime $p\\le x$. Define $C_2=\\prod_{q>2}(1-1/(q-1)^2)$ over odd primes. Is $\\pi_2(x)\\sim 2C_2 x/(\\log x)^2$?',
    },
    known: {
      zh: '模 $2$ 的局部修正因子为 $2$，对奇素数 $q$ 则为 $q(q-2)/(q-1)^2$。这给出预测常数的分解，并非计数定理。',
      en: 'The local correction is $2$ at the prime $2$ and $q(q-2)/(q-1)^2$ at odd primes $q$. This factors the predicted constant; it is not a counting theorem.',
    },
    gap: {
      zh: '能否在间距固定为 $2$ 时得到正确量级的下界，进而确定常数 $2C_2$？',
      en: 'Can one establish a lower bound of the right order for gap $2$ and ultimately recover the constant $2C_2$?',
    },
    direction: {
      zh: '把目标写成固定移位 $2$ 的 von Mangoldt 相关和，比较主弧上的局部因子与尚需控制的次弧积分。',
      en: 'Recast the target as a von Mangoldt correlation at shift $2$. Compare local factors on the major arcs with the minor-arc integral still to be controlled.',
    },
    source: hardyLittlewood,
    references: [tupleFormula, twins],
  },
];

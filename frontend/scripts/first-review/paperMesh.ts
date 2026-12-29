import { unread, type Finding, type Span, type Words, type FunctionScope } from './paperTex';

// This short example is written for the reader. Importing a manuscript keeps its own spelling.
export const meshSample = String.raw`$a<b$, $N\in\mathbb{N}$, $N\ge1$, $h=(b-a)/N$, $M>0$, $\varepsilon>0$.
For $f\in C^2([a,b])$, assume $|f''(x)|\le M$ for all $x\in[a,b]$ (one-sided at endpoints).
\[
T_N(f)=h\left(\frac{f(a)+f(b)}{2}+\sum_{k=1}^{N-1}f(a+kh)\right),
\qquad E_N(f)=T_N(f)-\int_a^b f(x)\,dx.
\]
\[
|E_N(f)|\le\frac{(b-a)M h^2}{12},\qquad
h\le\sqrt{\frac{12\varepsilon}{(b-a)M}}\Longrightarrow |E_N(f)|\le\varepsilon.
\]
For $q(x)=x^2$ on $[0,1]$, put $h=1/N$.
\[
E_N(q)=\frac{h^2}{6},\qquad
|E_N(q)|\le\varepsilon\Longleftrightarrow h\le\sqrt{6\varepsilon}.
\]`;

const call = 'E_N(q)=\\mathtt{trapezoidal\\_error}';
const ordered = call + '(q,N,0,1)';
const transposed = call + '(q,0,1,N)';
export const orderSample = meshSample.replace('E_N(q)=', transposed + ',\\qquad\nE_N(q)=');

const quadrature = 'T_N(f)=h(\\frac{f(a)+f(b)}{2}+\\sum_{k=1}^{N-1}f(a+kh))';
const signed = 'E_N(f)=T_N(f)-\\int_a^bf(x)dx';
const panels = ['N\\in\\mathbb{N}', 'N≥1'];
const general = ['a<b', 'h=(b-a)/N', 'M>0', 'f\\inC^2([a,b])', "|f''(x)|≤M", 'x\\in[a,b]'];
const special = ['q(x)=x^2', '[0,1]', 'h=1/N'];
const threshold = 'h≤\\sqrt{\\frac{12ε}{(b-a)M}}';
const tolerance = '|E_N(f)|≤ε';
const exact = 'E_N(q)=\\frac{h^2}{6}';
const estimate = '|E_N(f)|≤\\frac{(b-a)Mh^2}{12}';
const squareMesh = 'h≤\\sqrt{6ε}';
const squareError = '|E_N(q)|≤ε';
export const meshLimits = {
  general: { step: threshold, error: tolerance },
  square: { step: squareMesh, error: squareError },
};

export const fixedConverse: Words = [
  '取 f ≡ 0，区间 [0,1]，N = M = 1，ε = 1/48。误差为 0，步长为 1，阈值为 1/2。从误差达标推不出步长限制。',
  'Take f ≡ 0 on [0,1], N = M = 1 and ε = 1/48. The error is zero, yet the step 1 exceeds the threshold 1/2. The converse fails.',
];

const hypothesis = [...panels, ...general, ...special, quadrature, 'ε>0'];

export function meshReview(spans: Span[], functionScope: FunctionScope = 'fixed') {
  const findings: Finding[] = [];
  const conditions: Span[] = [];
  const facts = new Map<string, Span>();
  const failed = new Map<string, Span[]>();
  const unresolved = new Map<string, string[]>();
  let mapped = false;
  function claim(
    at: Span,
    title: Words,
    reason: Words,
    lemma: string,
    needs: string[],
    counter?: Words,
    replacement?: string,
    details: Pick<Finding, 'arguments' | 'direction'> = {},
  ) {
    const uses = needs.flatMap(k => facts.get(k) ?? []);
    const absent = needs.filter(k => !facts.has(k));
    const missing = [...new Set(absent.flatMap(k => [k, ...(unresolved.get(k) ?? [])]))];
    const blockedBy = [...new Set(missing.flatMap(k => failed.get(k) ?? []))];
    const claimKey = at.formula.startsWith(call) ? ordered : lemma === 'trapezoidal_error' ? signed : at.formula;
    const common = { at, title, uses, ...details };
    if (missing.length) {
      const names = missing.join(', ');
      findings.push({
        ...common,
        missing,
        blockedBy,
        status: 'gap',
        reason: ['前文缺少或尚未识别 ' + names, 'Missing or unrecognized earlier condition · ' + names],
      });
    } else if (details.direction === 'unknown' && lemma !== 'sufficient') {
      findings.push({
        ...common,
        status: 'gap',
        reason: [
          '请先选定保证对象。同一个箭头在两种量词下可能得到不同结论。',
          'Choose the scope of the guarantee. The same arrow can have different meanings.',
        ],
      });
    } else if (counter) {
      findings.push({ ...common, status: 'counterexample', reason: counter, lemma, replacement });
    } else {
      findings.push({ ...common, status: 'supported', reason, lemma });
      facts.set(claimKey, at);
      failed.delete(claimKey);
      unresolved.delete(claimKey);
      return;
    }
    facts.delete(claimKey);
    failed.set(claimKey, [at, ...blockedBy]);
    unresolved.set(claimKey, missing);
  }
  for (const at of spans) {
    const f = at.formula;
    if (hypothesis.includes(f)) {
      facts.set(f, at);
      conditions.push(at);
      continue;
    }
    if (f === signed || f === 'E_N(f)=\\int_a^bf(x)dx-T_N(f)') {
      for (const key of [signed, ordered, exact, estimate]) {
        facts.delete(key);
        failed.delete(key);
        unresolved.delete(key);
      }
      const reversed = f !== signed;
      claim(
        at,
        ['有符号误差', 'Signed error'],
        [
          '与 Mathlib 的定义一致。参数依次是函数、分段数、左端点、右端点。',
          'Mathlib uses quadrature minus integral. The arguments are the function, panel count, left endpoint and right endpoint.',
        ],
        'trapezoidal_error',
        [quadrature],
        reversed
          ? [
              '与库函数的符号相反。对 x²、[0,1]、N = 1，按此定义得 −1/6，库函数给出 1/6。',
              'Opposite sign to the library convention. For x² on [0,1] at N = 1 this gives −1/6. Mathlib gives 1/6.',
            ]
          : undefined,
        'E_N(f)=T_N(f)-\\int_a^b f(x)\\,dx',
      );
    } else if (f === estimate) {
      claim(
        at,
        ['全局误差上界', 'Global error bound'],
        [
          '在闭区间上按单侧导数理解端点。代入 h = (b−a)/N，得到 (b−a)Mh²/12。',
          'Use one-sided derivatives at the endpoints. Substitution of h = (b−a)/N yields (b−a)Mh²/12.',
        ],
        'estimate',
        [...panels, ...general, signed],
      );
    } else if (f.startsWith(call)) {
      mapped = true;
      facts.delete(ordered);
      facts.delete(exact);
      failed.delete(exact);
      unresolved.delete(exact);
      unresolved.delete(ordered);
      failed.set(ordered, [at]);
      if (f !== ordered && f !== transposed) {
        const tuple = /^\(q,([N01]),([N01]),([N01])\)$/u.exec(f.slice(call.length));
        if (tuple && new Set(tuple.slice(1)).size === 3) {
          findings.push({
            at,
            status: 'gap',
            direct: true,
            uses: [...panels, ...special].flatMap(key => facts.get(key) ?? []),
            title: ['分段数与端点的对应', 'Panels and endpoints'],
            reason: [
              '调用顺序与 q、N、0、1 不符。请逐项对照分段数和两个端点。',
              'The call differs from q, N, 0, 1. Check the panel count and both endpoints.',
            ],
            arguments: ['q', ...tuple.slice(1)],
            replacement: ordered,
          });
        } else findings.push(unread(at));
        continue;
      }
      claim(
        at,
        ['分段数与端点的对应', 'Panels and endpoints'],
        [
          '库函数依次接收 q、N、0、1。N 对应分段数，0 和 1 对应端点。',
          'Mathlib takes q, N, 0, 1 in that order. N counts panels, then come the endpoints.',
        ],
        'parameter_order',
        [...panels, ...special, signed],
        f === transposed
          ? [
              '这里把分段数传成了 0，区间传成了 [1,N]。取 N = 1，调用给出 0，原题的误差为 1/6。',
              'This passes 0 panels and the interval [1,N]. At N = 1 this call gives zero, while the requested error is 1/6.',
            ]
          : undefined,
        ordered,
        { arguments: f.slice(call.length + 1, -1).split(',') },
      );
    } else if (f === exact) {
      claim(
        at,
        ['二次函数的精确误差', 'Exact quadratic error'],
        [
          '每段梯形面积多出 h³/6，N 段合计 h²/6。',
          'The trapezoid on each panel exceeds the integral by h³/6. Summing gives h²/6.',
        ],
        'quadratic_iff',
        [...panels, ...special, signed, ...(mapped ? [ordered] : [])],
      );
    } else {
      const [lhs, rhs, ...rest] = f.split(/[←→↔]/u);
      const arrow = f.match(/[←→↔]/u)?.[0];
      if (!arrow || rest.length) {
        findings.push(unread(at));
        continue;
      }
      if ((lhs === threshold && rhs === tolerance) || (lhs === tolerance && rhs === threshold)) {
        const forward = lhs === threshold ? '→' : '←';
        const reverse = arrow !== forward;
        // Only the converse depends on whether one function or the whole class is meant.
        if (!reverse && functionScope === 'unknown') {
          claim(
            at,
            ['步长限制足以保证误差达标', 'The step bound suffices'],
            [
              '由步长限制可得 (b−a)Mh²/12 ≤ ε。结合所引的误差上界，此方向对每个满足条件的函数都成立。',
              'The step bound gives (b−a)Mh²/12 ≤ ε. The cited error estimate proves this direction for every admissible function.',
            ],
            'sufficient',
            [estimate, 'ε>0'],
            undefined,
            undefined,
            { direction: functionScope },
          );
          continue;
        }
        if (functionScope === 'uniform') {
          claim(
            at,
            ['全体函数共用网格', 'Uniform mesh for the class'],
            [
              '该条件充分且必要。上界保证充分性。取 f(x)=Mx²/2 恰好达到上界，同一网格要对全体函数达标就必须满足步长条件。',
              'Both directions hold. The estimate suffices, and f(x)=Mx²/2 attains it, forcing the step bound for a common mesh.',
            ],
            'uniform_iff',
            [estimate, 'ε>0'],
            undefined,
            undefined,
            { direction: functionScope },
          );
          continue;
        }
        const correction = at.text.replace(
          /\\(?:Longleftrightarrow|Leftrightarrow|iff|Longrightarrow|Rightarrow|implies|Longleftarrow|Leftarrow|impliedby)|[↔→←⇔⇒⇐]/u,
          (token, offset: number) =>
            (forward === '→' ? '\\Longrightarrow' : '\\Longleftarrow') +
            (/[A-Za-z]/u.test(at.text[offset + token.length] ?? '') ? ' ' : ''),
        );
        claim(
          at,
          functionScope === 'unknown'
            ? ['步长条件的量词', 'Quantifier for the step bound']
            : ['给定函数的步长条件', 'Mesh size for a fixed function'],
          [
            '(b−a)M 为正。把步长条件平方并代入全局上界，即得误差达标。',
            'The factor (b−a)M is positive. Square the mesh inequality and substitute into the global estimate.',
          ],
          reverse ? 'fixed_counterexample' : 'threshold',
          [estimate, 'ε>0'],
          reverse ? fixedConverse : undefined,
          correction,
          { direction: functionScope },
        );
      } else if ((lhs === squareError && rhs === squareMesh) || (lhs === squareMesh && rhs === squareError)) {
        claim(
          at,
          ['二次函数的步长条件', 'Step size for the quadratic'],
          [
            '误差恰为 h²/6，且 h ≥ 0。两边都能推出另一边。',
            'The exact error is h²/6 and h ≥ 0. Both directions follow.',
          ],
          'quadratic_iff',
          [exact, 'ε>0'],
        );
      } else findings.push(unread(at));
    }
  }
  return { conditions, findings, functionScope };
}

import { indexManuscript } from './readingSource';

// An original short note. Its worked example and hints are available offline.
const example = {
  zh: String.raw`\title{正交投影与贝塞尔不等式}
\begin{abstract}
在实内积空间中，把一个向量分解为正交投影与余项，可以直接估计投影系数的平方和。
\end{abstract}

\begin{lemma}[投影余项的正交性]\label{lem:orthogonal}
设 $e_1,\ldots,e_n$ 是实内积空间 $H$ 中的标准正交组。令 $p=\sum_{k=1}^{n}\langle x,e_k\rangle e_k$，则对每个 $j$ 都有 $\langle x-p,e_j\rangle=0$。
\end{lemma}
\begin{proof}
由内积的线性性，$\langle p,e_j\rangle=\sum_{k=1}^n\langle x,e_k\rangle\langle e_k,e_j\rangle$。

标准正交性使求和中只剩第 $j$ 项。于是 $\langle p,e_j\rangle=\langle x,e_j\rangle$，两端相减即可。
\end{proof}

\begin{theorem}[贝塞尔不等式]\label{thm:bessel}
设 $H$ 是实内积空间，$e_1,\ldots,e_n$ 是一组标准正交向量。对任意 $x\in H$，都有
\[\sum_{k=1}^{n}|\langle x,e_k\rangle|^2\leq \|x\|^2.\]
\end{theorem}
\begin{proof}
取正交投影 $p=\sum_{k=1}^n \langle x,e_k\rangle e_k$。由引理 1，余项 $x-p$ 与每个 $e_k$ 正交，因此也与 $p$ 正交。

将 $x=p+(x-p)$ 代入内积。交叉项为零，得到勾股恒等式
\[\|x\|^2=\|p\|^2+\|x-p\|^2.\]

展开 $\langle p,p\rangle$，利用 $\langle e_i,e_j\rangle=\delta_{ij}$ 消去非对角项，得到 $\|p\|^2=\sum_{k=1}^n|\langle x,e_k\rangle|^2$。再由 $\|x-p\|^2\geq 0$ 即得结论。
\end{proof}

\begin{corollary}[等号成立的条件]
沿用定理 2 的记号。等号成立当且仅当 $x\in\operatorname{span}\{e_1,\ldots,e_n\}$。
\end{corollary}
\begin{proof}
定理 2 的证明给出两边之差为 $\|x-p\|^2$。差为零等价于 $x=p$，此时 $x$ 属于这组向量的线性张成空间。

反之，若 $x$ 属于该空间，余项也在其中。由引理 1，余项与该空间正交，故只能为零。
\end{proof}`,
  en: String.raw`\title{Orthogonal projections and Bessel’s inequality}
\begin{abstract}
In a real inner product space, decomposing a vector into an orthogonal projection and a residual gives a bound on the sum of the squared projection coefficients.
\end{abstract}

\begin{lemma}[Orthogonality of the residual]\label{lem:orthogonal}
Let $e_1,\ldots,e_n$ be an orthonormal family in a real inner product space $H$. For $x\in H$, put $p=\sum_{k=1}^{n}\langle x,e_k\rangle e_k$. Then $\langle x-p,e_j\rangle=0$ for every $j$.
\end{lemma}
\begin{proof}
By linearity, $\langle p,e_j\rangle=\sum_{k=1}^n\langle x,e_k\rangle\langle e_k,e_j\rangle$.

By orthonormality only the $j$th term remains. Thus $\langle p,e_j\rangle=\langle x,e_j\rangle$. Subtracting gives the result.
\end{proof}

\begin{theorem}[Bessel’s inequality]\label{thm:bessel}
Let $H$ be a real inner product space and let $e_1,\ldots,e_n$ be orthonormal vectors. For every $x\in H$,
\[\sum_{k=1}^{n}|\langle x,e_k\rangle|^2\leq \|x\|^2.\]
\end{theorem}
\begin{proof}
Take the orthogonal projection $p=\sum_{k=1}^n \langle x,e_k\rangle e_k$. By Lemma 1, the residual $x-p$ is orthogonal to each $e_k$ and hence to $p$.

Substitute $x=p+(x-p)$ into the inner product. The cross terms vanish, giving the Pythagorean identity
\[\|x\|^2=\|p\|^2+\|x-p\|^2.\]

Expand $\langle p,p\rangle$. Since $\langle e_i,e_j\rangle=\delta_{ij}$, the off-diagonal terms vanish and $\|p\|^2=\sum_{k=1}^n|\langle x,e_k\rangle|^2$. The result follows from $\|x-p\|^2\geq 0$.
\end{proof}

\begin{corollary}[Equality condition]
In the notation of Theorem 2, equality holds if and only if $x\in\operatorname{span}\{e_1,\ldots,e_n\}$.
\end{corollary}
\begin{proof}
The proof of Theorem 2 shows that the difference between the two sides is $\|x-p\|^2$. This vanishes precisely when $x=p$, in which case $x$ belongs to the span.

Conversely, if $x$ belongs to the span, the residual also belongs to it. By Lemma 1, the residual is orthogonal to that span, so it must be zero.
\end{proof}`,
};

export const examplePaper = (language: 'zh' | 'en' = 'zh') => indexManuscript([example[language]], 'Bessel');

export const exampleHints = [
  [
    { zh: '内积对每一项如何分配？', en: 'How does the inner product distribute over the sum?' },
    {
      zh: '固定一个下标 $j$，考察它与投影的内积。',
      en: 'Fix $j$ and take the inner product of the projection with $e_j$.',
    },
    {
      zh: '用 $\\langle e_k,e_j\\rangle=\\delta_{kj}$ 化简求和。',
      en: 'Simplify the sum using $\\langle e_k,e_j\\rangle=\\delta_{kj}$.',
    },
  ],
  [
    { zh: '尝试使用勾股恒等式。', en: 'Try the Pythagorean identity.' },
    {
      zh: '把 $x$ 拆成它在有限维子空间上的投影与余项。',
      en: 'Write $x$ as its projection onto the finite-dimensional subspace plus a residual.',
    },
    {
      zh: '分别计算 $\\langle p,x-p\\rangle$ 和 $\\langle p,p\\rangle$，留意哪些交叉项为零。',
      en: 'Compute $\\langle p,x-p\\rangle$ and $\\langle p,p\\rangle$ separately. Which cross terms vanish?',
    },
  ],
  [
    { zh: '回到定理中唯一的不等式。', en: 'Find the only step in the proof that uses an inequality.' },
    {
      zh: '把左右两边的差写成余项的范数平方。',
      en: 'Write the difference between the two sides as the squared norm of the residual.',
    },
    {
      zh: '位于一个子空间且与它正交的向量，其自身内积是多少？',
      en: 'If a vector belongs to a subspace and is orthogonal to it, what is its inner product with itself?',
    },
  ],
];

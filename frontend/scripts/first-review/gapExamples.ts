// Internal examples. The two weight claims use the normalized transport model.
export const gapExample = String.raw`\documentclass{article}
\usepackage{amsmath,amsthm,amssymb}
\newtheorem{lemma}{Lemma}
\begin{document}

\begin{lemma}[A weighted bound]
Suppose $x,y\in\mathbb{R}$ satisfy
\begin{align}
  2x+3y &\leq 9, \label{eq:mix}\\
  y &\geq 1. \label{eq:lower}
\end{align}
Then $x\leq 3$.
\end{lemma}
\begin{proof}
By a standard argument, the result follows.
\end{proof}

\begin{lemma}[Transport weights]
If $s\geq -1$ and $s\leq 1$, then
$\frac{1+s}{2}\geq 0$ and $\frac{1-s}{2}\geq 0$.
\end{lemma}
\begin{proof}
Clearly, the result follows from the assumptions.
\end{proof}

\begin{lemma}[A missing citation]
Suppose $x,y,z\in\mathbb{R}$ satisfy
\begin{align}
  x+y &\leq 5, \label{eq:sum}\\
  y &\geq z, \label{eq:order}\\
  z &\geq 2. \label{eq:base}
\end{align}
Then $2x\leq 6$.
\end{lemma}
\begin{proof}
Clearly, by \eqref{eq:sum} and \eqref{eq:order},
\begin{equation}\label{eq:upper}
  x\leq 3.
\end{equation}
Doubling \eqref{eq:upper} gives $2x\leq 6$.
\end{proof}

\begin{lemma}[Endpoint]
If $s\geq -1$ and $s\leq 1$, then $\frac{1+s}{2}\geq 0$.
\end{lemma}
\begin{proof}
Clearly, $1+s>0$. Hence $\frac{1+s}{2}\geq 0$.
\end{proof}

\begin{lemma}[A one-sided hypothesis]
If $s\leq 1$, then
$\frac{1+s}{2}\geq 0$ and $\frac{1-s}{2}\geq 0$.
\end{lemma}
\begin{proof}
Clearly, the result follows.
\end{proof}
\end{document}
`;

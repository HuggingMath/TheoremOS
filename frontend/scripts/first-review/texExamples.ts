export const exampleTex = String.raw`\documentclass[11pt]{article}
\usepackage{amsmath,amssymb,amsthm}
\newtheorem{theorem}{Theorem}
\newtheorem{lemma}{Lemma}
\begin{document}

\begin{theorem}[Transport weights]\label{thm:weights}
Let $s\in\mathbb{R}$. Assume
\begin{align}
  s &\geq -1, \label{eq:lower}\\
  s &\leq 1.  \label{eq:upper}
\end{align}
Then
\[
  \frac{1+s}{2}\geq 0 \quad\text{and}\quad \frac{1-s}{2}\geq 0.
\]
\end{theorem}
\begin{proof}
\begin{align}
  1-s &\geq 0 &&\text{by \eqref{eq:upper}}, \label{eq:r}\\
  1+s &> 0    &&\text{by \eqref{eq:lower}}, \label{eq:l}\\
  \frac{1+s}{2} &\geq 0 &&\text{by \eqref{eq:l}}, \label{eq:a}\\
  \frac{1-s}{2} &\geq 0 &&\text{by \eqref{eq:r}}. \label{eq:b}
\end{align}
The claim follows from \eqref{eq:a} and \eqref{eq:b}.
\end{proof}

\begin{lemma}[An upper bound]\label{lem:sum}
Suppose $x,y\in\mathbb{R}$ satisfy
\begin{align}
  y &\geq 0,    \label{eq:positive}\\
  x+y &\leq 3.  \label{eq:sum}
\end{align}
Then $2x\leq 6$.
\end{lemma}
\begin{proof}
By \ref{eq:sum}, we have
\begin{equation}\label{eq:bound}
  x\leq 3.
\end{equation}
Multiplying \eqref{eq:bound} by two gives $2x\leq 6$.
\end{proof}

\begin{lemma}[Endpoint]\label{lem:endpoint}
If $x\leq 1$, then $2x\leq 2$.
\end{lemma}
\begin{proof}
\[
  \begin{aligned}
    x &< 1, \\
    2x &\leq 2.
  \end{aligned}
\]
\end{proof}
\end{document}
`;

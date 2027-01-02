# 一组固定的顶点，能用多数票复现图缠结的每次选择吗？

[English](README.md) · [阅读 Lean 反证](Submission/P066_DISPROVE.lean) · [本地核验回执](P066-verification.json) · [三页英文证明导读（PDF）](P066-note.pdf)

**有些图缠结做不到。** 2026 年 12 月 18 日，GPT-6.3 Astra 在 TheoremOS 中生成了 1,602 行 Lean 4 反证，证明了 LPBench P066 给出的否定命题。团队将首行导入路径还原为题库路径，在本地运行 QEDRank 的证明检查和比较器，两项均通过。发布时，[LPBench 公开题表](https://lp-bench.github.io/problems.html)仍将此题列为开放问题。欢迎独立复核。

## 一次选人，多次投票

把有限简单图分成两侧 A 和 B。两侧可以有重叠，去掉重叠部分后，左右之间没有边。重叠的顶点数叫作分离的阶。

对每个阶小于 k 的分离，k 阶缠结都会选定一侧。它要求任取三次分离，三块未选侧各自诱导的子图合起来都盖不住整张图。覆盖整张图需要同时覆盖顶点和边。

预先选定一组顶点 X。每次分离时，入选顶点给所在侧投一票。重叠区的顶点给两侧各投一票，恰好抵消。若缠结选 B，就必须有 **|X ∩ B| > |X ∩ A|**。平票也算失败。

难点在于所有分离都要用同一份名单。反证说明，存在一张图和一个缠结，无论名单怎么选，总有一次分离会平票或选错边。

## 动手试一道六点图小题

六个点之间，任意一支红箭头和一支蓝箭头都要能首尾相接，最多能画多少支？先挑红箭头，再用 Python 枚举所有最优画法。禁止反向箭头后，答案会变吗？实验对应 [Lean 第 34 行的 arcBound 引理](Submission/P066_DISPROVE.lean#L34)在六个点上的情形。

[查看英文笔记本](six-points.ipynb) · [在 Colab 中运行](https://colab.research.google.com/github/HuggingMath/TheoremOS/blob/main/proof-kits/p066/six-points.ipynb)

## 读证明时可以先看这三处

1. [第 15 行](Submission/P066_DISPROVE.lean#L15)写出原题的否定。接下来的 votes 把两边共有的选票消去。
2. [第 1077 行](Submission/P066_DISPROVE.lean#L1077)的 clauses 把假设转成对有限集合 Y 的一批约束。每组六对集合，Y 不能同时避开六个 A 集合又包含对应的六个 B 集合。
3. [第 1440 行](Submission/P066_DISPROVE.lean#L1440)开始应用这批约束。特殊的一组迫使 Y 选中至少一个锚点。后续计数说明，有足够多的元素落在 Y 外，能据此构造一组违反约束的集合，得到矛盾。

## 自己运行 Lean

在装有 Git 和 Elan 的 Linux 环境中，从本目录运行以下命令。首次运行会下载 Lean 4.34.1 和依赖。

~~~bash
set -e
kit="$PWD"
git clone https://github.com/lp-bench/lp-bench.git lp-bench
cd lp-bench
git checkout 936e0c03280192c57d6ece614363eb6987470efb
lake exe cache get Mathlib.Combinatorics.SimpleGraph.Basic Mathlib.Data.Fintype.Powerset Mathlib.Data.Fintype.Sum Mathlib.Data.Fintype.Pi Mathlib.Data.Fintype.BigOperators Mathlib.Data.Fintype.EquivFin Mathlib.Algebra.Order.BigOperators.Group.Finset
lake build ProofBench.Mathlib_Problems.Combinatorics.SimpleGraph.Tangle
mkdir -p Submission
cp "$kit/Submission/P066_DISPROVE.lean" Submission/
sha256sum Submission/P066_DISPROVE.lean ProofBench/PROBLEMS/P066/P066_DISPROVE.lean
lake env lean Submission/P066_DISPROVE.lean
~~~

将输出的两个哈希依次与回执中的 submission_sha256 和 statement_sha256 对照。命令重编译证明。原始比较器的版本、目标名、三项允许公理和内核输出见回执。尤其欢迎检查缠结的覆盖条件与文献表述是否一致。

[LPBench P066](https://github.com/lp-bench/lp-bench/blob/936e0c03280192c57d6ece614363eb6987470efb/ProofBench/PROBLEMS/P066/P066_DISPROVE.lean) · [Tangle.lean](https://github.com/lp-bench/lp-bench/blob/936e0c03280192c57d6ece614363eb6987470efb/ProofBench/Mathlib_Problems/Combinatorics/SimpleGraph/Tangle.lean) · [QEDRank](https://github.com/lp-bench/QEDRank/tree/94930d8d9263ef7f05959de187ce8a4e65704fd6)

## 参与下一题

在 Baker 猜想的一条构造路线中，一个标记点需要再拿到一枚筹码。能从别处挪一枚，同时保住其他目标的解吗？[查看图和现有推导](https://app.huggingmath.com/theorems.html?lang=zh&id=theorem-0743ae0151f2c44dcbe178b03a8b08ff)

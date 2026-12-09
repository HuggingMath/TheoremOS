# 证明档案索引

[English](PROOF-ARCHIVE.md) · [仓库首页](../README.zh-CN.md) · [浏览在线档案](https://theoremos.huggingmath.com/archive.html)

<a name="lean-eval-records"></a>

## Lean-Eval：10 份官方通过的证明

| 证明 | 领域 | 官方结果 |
| --- | --- | --- |
| [群环中的非平凡单位：单位猜想反例](../accepted/annals_unit_conjecture/) | 代数 | [#1246 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/1246#issuecomment-5380977645) |
| [Rademacher 型与 Enflo 型的一致性](../accepted/annals_rademacher_enflo_type/) | 泛函分析 | [#2115 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2115#issuecomment-6161355838) |
| [固定夹角的等角线](../accepted/annals_equiangular_lines_fixed_angle/) | 离散几何 | [#2135 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2135#issuecomment-6186332699) |
| [分数期望阈值](../accepted/annals_fractional_expectation_thresholds/) | 概率组合 | [#2141 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2141#issuecomment-6197783762) |
| [Dimitrov 的代数整数 house 下界](../accepted/dimitrov/) | 代数数论 | [#2143 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2143#issuecomment-6215093969) |
| [Hopf–Rinow 定理](../accepted/hopf_rinow/) | 黎曼几何 | [#2143 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2143#issuecomment-6215093969) |
| [向日葵引理的改进界](../submitted/annals_improved_bounds_sunflower_lemma/) | 组合数学 | [#2144 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |
| [Lorentzian 多项式的闭包刻画](../submitted/annals_lorentzian_polynomials/) | 代数组合 | [#2144 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |
| [纸带 Möbius 环的长宽比下界](../submitted/annals_optimal_moebius/) | 几何 | [#2144 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |
| [代数整数：λ_SSS 的上界](../submitted/annals_algebraic_integers/) | 代数数论 | [#2144 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |

模型与来源信息见 [`accepted.json`](../accepted/accepted.json) 和 [`submitted.json`](../submitted/submitted.json)。最后四项在[提交 #2144](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) 中一同通过，源码保存在 [`submitted/`](../submitted/)。

<a name="openai-math-records"></a>

## OpenAI Math：18 条本地核验记录

| 题目 | 领域 | 题面与证明 | 检查结果与研究过程 |
| --- | --- | --- | --- |
| 三状态模型在正则树与泊松树上的超临界重构 | 概率论 | [题面](../frontend/published/data/proofs/openai_three_state_supercritical/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_three_state_supercritical/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_three_state_supercritical/verification.json) · [研究过程](../frontend/published/data/proofs/openai_three_state_supercritical/process.json) |
| 三角展开下匹配多面体的面对应 | 组合优化 | [题面](../frontend/published/data/proofs/openai_triangle_face/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_triangle_face/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_triangle_face/verification.json) · [研究过程](../frontend/published/data/proofs/openai_triangle_face/process.json) |
| Koebe 映射及逆映射的端点不可积性 | 复分析 | [题面](../frontend/published/data/proofs/openai_brennan_sharp/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_brennan_sharp/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_brennan_sharp/verification.json) · [研究过程](../frontend/published/data/proofs/openai_brennan_sharp/process.json) |
| 数值域几何与有限维压缩的辅助结果 | 泛函分析 | [题面](../frontend/published/data/proofs/openai_hilbert_crouzeix/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_hilbert_crouzeix/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_hilbert_crouzeix/verification.json) · [研究过程](../frontend/published/data/proofs/openai_hilbert_crouzeix/process.json) |
| 平面 Anderson 算子的几乎必然谱 | 随机算子 | [题面](../frontend/published/data/proofs/openai_planar_anderson_spectrum/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_planar_anderson_spectrum/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_planar_anderson_spectrum/verification.json) · [研究过程](../frontend/published/data/proofs/openai_planar_anderson_spectrum/process.json) |
| Ising 感知器变分值的有限性 | 概率与统计物理 | [题面](../frontend/published/data/proofs/openai_ising_finiteness/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_ising_finiteness/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_ising_finiteness/verification.json) · [研究过程](../frontend/published/data/proofs/openai_ising_finiteness/process.json) |
| 欧拉函数伴随定理：无种子零值情形 | 数论 | [题面](../frontend/published/data/proofs/openai_totient_companion_zero/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_totient_companion_zero/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_totient_companion_zero/verification.json) · [研究过程](../frontend/published/data/proofs/openai_totient_companion_zero/process.json) |
| 归一化 Cartier 坐标回缩族的紧致性 | 代数几何与拓扑 | [题面](../frontend/published/data/proofs/openai_cartier_chart_compactness_support/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_cartier_chart_compactness_support/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_cartier_chart_compactness_support/verification.json) · [研究过程](../frontend/published/data/proofs/openai_cartier_chart_compactness_support/process.json) |
| 有限同余格的彩色图判据 | 泛代数与格论 | [题面](../frontend/published/data/proofs/openai_finite_congruence_graph/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_finite_congruence_graph/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_finite_congruence_graph/verification.json) · [研究过程](../frontend/published/data/proofs/openai_finite_congruence_graph/process.json) |
| 蜂窝格自由能极限的存在性 | 概率与统计物理 | [题面](../frontend/published/data/proofs/openai_honeycomb_free_energy/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_honeycomb_free_energy/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_honeycomb_free_energy/verification.json) · [研究过程](../frontend/published/data/proofs/openai_honeycomb_free_energy/process.json) |
| 欧氏平面的七色着色 | 离散几何 | [题面](../frontend/published/data/proofs/openai_plane_coloring/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_plane_coloring/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_plane_coloring/verification.json) · [研究过程](../frontend/published/data/proofs/openai_plane_coloring/process.json) |
| Snaky 的 35 步合法获胜策略 | 组合博弈 | [题面](../frontend/published/data/proofs/openai_snaky_conditional/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_snaky_conditional/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_snaky_conditional/verification.json) · [研究过程](../frontend/published/data/proofs/openai_snaky_conditional/process.json) |
| Snaky 证书核验 | 组合博弈 | [题面](../frontend/published/data/proofs/openai_snaky_certificate/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_snaky_certificate/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_snaky_certificate/verification.json) · [研究过程](../frontend/published/data/proofs/openai_snaky_certificate/process.json) |
| 六阶 Hadamard 行比值的立方纤维消去 | 线性代数 | [题面](../frontend/published/data/proofs/openai_hadamard_cube_fiber/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_hadamard_cube_fiber/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_hadamard_cube_fiber/verification.json) · [研究过程](../frontend/published/data/proofs/openai_hadamard_cube_fiber/process.json) |
| 三维完备诺特正规局部复代数 | 交换代数 | [题面](../frontend/published/data/proofs/openai_surface_cone_candidate_support/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_surface_cone_candidate_support/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_surface_cone_candidate_support/verification.json) · [研究过程](../frontend/published/data/proofs/openai_surface_cone_candidate_support/process.json) |
| Truffet 优化程序的有限反例 | 热带优化 | [题面](../frontend/published/data/proofs/openai_truffet_counterexample/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_truffet_counterexample/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_truffet_counterexample/verification.json) · [研究过程](../frontend/published/data/proofs/openai_truffet_counterexample/process.json) |
| 三状态树信道的超临界重构 | 概率论 | [题面](../frontend/published/data/proofs/openai_three_state_tree_clauses/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_three_state_tree_clauses/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_three_state_tree_clauses/verification.json) · [研究过程](../frontend/published/data/proofs/openai_three_state_tree_clauses/process.json) |
| 曲面全部接缝标记迹值的辅助结论 | 代数几何 | [题面](../frontend/published/data/proofs/openai_character_varieties_all_seams_support/Challenge.lean) · [证明](../frontend/published/data/proofs/openai_character_varieties_all_seams_support/Submission.lean) | [检查结果](../frontend/published/data/proofs/openai_character_varieties_all_seams_support/verification.json) · [研究过程](../frontend/published/data/proofs/openai_character_varieties_all_seams_support/process.json) |

<!-- README_SYNC: source=77aa88b; updated=2026-12-28 -->
<div align="center">
  <p>简体中文 · <a href="./README.md" lang="en">English</a></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/published/assets/readme-mark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./frontend/published/assets/readme-mark.svg">
    <img src="./frontend/published/assets/readme-mark.svg" alt="TheoremOS" width="52" height="52">
  </picture>
  <h1>TheoremOS</h1>
  <p><strong>面向研究级数学的人机协同 Lean 4 定理证明工作台。</strong></p>
  <p>
    <a href="https://theoremos.huggingmath.com/">产品官网</a> ·
    <a href="https://github.com/user-attachments/assets/57562769-aa15-474c-87ff-73265f097ec8">1 分钟演示</a> ·
    <a href="https://theoremos.huggingmath.com/archive.html">证明档案</a> ·
    <a href="https://github.com/HuggingMath/theorem-os-harness">开源源码</a> ·
    <a href="./docs/VERIFY.zh-CN.md">本地复核</a>
  </p>
  <p>在 QQ 搜索群号 <strong>1138210859</strong>，加入 TheoremOS 中文交流群，一起讨论 Lean 4 和 AI 辅助证明。</p>
  <p>
    <a href="https://github.com/HuggingMath/TheoremOS"><img alt="GitHub stars" src="https://img.shields.io/github/stars/HuggingMath/TheoremOS?style=flat&amp;labelColor=292524&amp;color=1e3a5f"></a>
    <a href="https://github.com/HuggingMath/TheoremOS/actions/workflows/repository-checks.yml"><img alt="Repository Checks CI" src="https://img.shields.io/github/actions/workflow/status/HuggingMath/TheoremOS/repository-checks.yml?branch=main&amp;style=flat&amp;labelColor=292524&amp;label=CI"></a>
    <a href="https://westlakenlp.com/"><img alt="WestlakeNLP Lab" src="https://img.shields.io/badge/Lab-WestlakeNLP-1e3a5f?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/CHANGELOG.md"><img alt="Research preview v0.1.0-preview.2" src="https://img.shields.io/badge/preview-v0.1.0--preview.2-57534e?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/VERIFY.zh-CN.md"><img alt="Lean 4.37.1" src="https://img.shields.io/badge/Lean-4.37.1-2f6f56?style=flat&amp;labelColor=292524"></a>
  </p>
</div>

<br>

**研究进展 · [一组固定的顶点，能用多数票复现图缠结的每次选择吗？](proof-kits/p066/README.zh-CN.md)** TheoremOS 与 GPT-6.3 Astra 给出了 LPBench P066 的 Lean 反证。查看源码和本地核验记录。 · [三页英文证明导读（PDF）](proof-kits/p066/P066-note.pdf)

**你把控数学直觉，Lean 内核做唯一裁判。** 提交自然语言、TeX 或未完成的 Lean 4 文件：在投入探索预算前通过盲回译确认形式化陈述，拆解验证引理路线，并仅接受通过独立 Lean 4 内核验收的证明。

> [!IMPORTANT]
> 本仓库托管 **产品官网**、**前端源码** 与 **29 条公开证明档案**。
> 如需本地运行或扩展开源 **网页工作台、CLI 与 Codex 智能体求解运行时**（含 IMO 2026 `6/6` 公开记录），请前往并 ⭐ Star **[`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness)**（`AGPL-3.0-only`）。

---

## 核心特性

- **盲回译把关陈述** — 启动大规模探索前先对照独立盲回译检查 Lean 4 陈述，避免形式化偏题浪费算力。
- **引理先行拆解** — 先检验候选辅助引理能否推出主定理，再并行补全子证明并汇编为无 `sorry` 终稿。
- **零信任内核验收** — 每份通过证明均在固定工具链与允许公理范围内对照原题面独立复检。
- **全过程可追溯与可复现** — 免登录浏览完整研究轨迹、免 API Key 本地独立复核，或在 [`theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness) 本地运行单智能体与团队证明流程。

---

## 代表性已核验成果

| 定理 | 领域 | Lean 源码 | 官方验收记录 |
| :--- | :--- | :--- | :--- |
| **单位猜想反例**（群环中的非平凡单位） | 代数 | [`Submission.lean`](./accepted/annals_unit_conjecture/Submission.lean) | [Lean-Eval #1246 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/1246#issuecomment-5380977645) |
| **Dimitrov 的代数整数 house 下界** | 代数数论 | [`Submission.lean`](./accepted/dimitrov/Submission.lean) · [复核包](./proof-kits/dimitrov/README.zh-CN.md) | [Lean-Eval #2143 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2143#issuecomment-6215093969) |
| **Hopf–Rinow 定理** | 黎曼几何 | [`Submission.lean`](./accepted/hopf_rinow/Submission.lean) | [Lean-Eval #2143 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2143#issuecomment-6215093969) |
| **向日葵引理的改进界** | 组合数学 | [`Submission.lean`](./submitted/annals_improved_bounds_sunflower_lemma/Submission.lean) | [Lean-Eval #2144 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |
| **Lorentzian 多项式的闭包刻画** | 代数组合 | [`Submission.lean`](./submitted/annals_lorentzian_polynomials/Submission.lean) | [Lean-Eval #2144 · 通过](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |

**完整公开档案（29 条）：** 10 份 Lean-Eval 官方通过证明 · 18 条本地核验的 OpenAI Math 档案（30 个形式化目标，含完整研究轨迹；无 OpenAI 官方确认）· 1 条进行中草稿 → [证明档案索引](./docs/PROOF-ARCHIVE.zh-CN.md) · [在线浏览](https://theoremos.huggingmath.com/archive.html) · [评测口径](./docs/EVALUATION.zh-CN.md)。

---

## 快速开始

30 秒在本地独立核验预设 Lean 4.37.1 示例（无需下载 Mathlib 或模型 Key）：

```bash
git clone --depth 1 https://github.com/HuggingMath/TheoremOS.git && cd TheoremOS
elan toolchain install leanprover/lean4:v4.37.1
lean +leanprover/lean4:v4.37.1 docs/examples/lean-check/Submission.lean
# 'no_surjection' does not depend on any axioms
# 'no_injection' depends on axioms: [propext, Quot.sound]
```

- **免配置直接体验** — [在线证明档案](https://theoremos.huggingmath.com/archive.html) · [平面 Anderson 算子谱案例](./docs/CASE-STUDY.zh-CN.md) · [1 分钟演示](https://github.com/user-attachments/assets/57562769-aa15-474c-87ff-73265f097ec8)
- **本地复核高难度证明** — [Lean 复核指引](./docs/VERIFY.zh-CN.md) · [Dimitrov 复核包](./proof-kits/dimitrov/README.zh-CN.md) *（免 API Key）*
- **使用云端工作台** — [申请内测](https://github.com/HuggingMath/TheoremOS/issues/new?template=early-access.yml) · [登录工作台](https://app.huggingmath.com/) · [首次使用教程](./docs/GETTING-STARTED.zh-CN.md)
- **本地部署与自定义策略** — [`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness) · [能力与开放范围](./docs/CAPABILITIES.zh-CN.md) · [引理复用指南](./docs/PROOF-REUSE.zh-CN.md)

<details>
<summary><b>展开查看工作台截图与四步 Lean 独立验收回放</b></summary>
<br>
<p><img src="./frontend/published/assets/workbench-desktop.png" alt="TheoremOS 工作台界面：题目输入、协同模式与预算设置" width="100%"></p>
<p><a href="https://theoremos.huggingmath.com/archive.html#view=quickstart">回放康托尔定理的两次候选与 Lean 验收结果</a></p>
</details>

---

## 仓库目录与文档

- [`frontend/`](./frontend/) — 工作台与官网源码、测试与[官网发布文件](./frontend/published/)（[构建与导出说明](./frontend/README.md)）。
- [`accepted/`](./accepted/) · [`submitted/`](./submitted/) · [`in-progress/`](./in-progress/) — Lean 证明包与提交来源记录。
- [`proof-kits/dimitrov/`](./proof-kits/dimitrov/README.zh-CN.md) — 无需 API Key 的 Dimitrov 独立复核包。
- [`docs/`](./docs/) — [访问说明](./docs/ACCESS.md)、[本地复核](./docs/VERIFY.zh-CN.md)、[能力与开放范围](./docs/CAPABILITIES.zh-CN.md)、[评测口径](./docs/EVALUATION.zh-CN.md)、[版本日志](./docs/CHANGELOG.md)与[公开材料说明](./docs/PUBLIC-MATERIALS.md)。

---

## 关于 WestlakeNLP

<table width="100%">
  <tr>
    <td width="112" align="center" valign="middle">
      <a href="https://westlakenlp.com/">
        <img src="./frontend/published/assets/westlakenlp-logo.png" alt="WestlakeNLP · 西湖大学自然语言处理实验室" width="80" height="80">
      </a>
    </td>
    <td valign="middle">
      由<a href="https://www.westlake.edu.cn/">西湖大学</a> <a href="https://westlakenlp.com/"><strong>WestlakeNLP 实验室</strong></a>（2018 年成立，由<a href="https://en.westlake.edu.cn/faculty/nlp/yue-zhang.html">张岳教授</a>领导）研发，围绕自然语言处理、大模型推理与 AI for Science 开展研究。
      <br><br>
      <a href="https://westlakenlp.com/">westlakenlp.com</a> ·
      <a href="https://x.com/NlpWestlake">@NlpWestlake</a> ·
      <a href="mailto:liuzhenhao@westlake.edu.cn">liuzhenhao@westlake.edu.cn</a> ·
      <a href="https://github.com/HuggingMath/TheoremOS/issues/new/choose">反馈与 Issue</a>
    </td>
  </tr>
</table>

## 许可与引用

前端源码与 [`theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness) 采用 `AGPL-3.0-only`（[前端许可](./frontend/LICENSE)）；已发布官网与文档适用[根目录许可说明](./LICENSE)，归档证明沿用原许可（[详情](./docs/PUBLIC-MATERIALS.md) · [CITATION.cff](./CITATION.cff)）。

<details>
<summary><b>引用 TheoremOS（BibTeX）</b></summary>

```bibtex
@software{liu2026theoremos,
  author  = {Liu, Zhenhao},
  title   = {TheoremOS},
  version = {0.1.0-preview.2},
  year    = {2026},
  month   = dec,
  note    = {WestlakeNLP, Westlake University},
  url     = {https://theoremos.huggingmath.com/}
}
```

</details>

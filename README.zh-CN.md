<!-- README_SYNC: source=1bf55da; updated=2026-12-28 -->
<div align="center">
  <p>简体中文 · <a href="./README.md" lang="en">English</a></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/published/assets/readme-mark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./frontend/published/assets/readme-mark.svg">
    <img src="./frontend/published/assets/readme-mark.svg" alt="TheoremOS" width="52" height="52">
  </picture>
  <h1>TheoremOS</h1>
  <p><strong>人机协同的 Lean 4 数学证明工作台 —— 形式化命题、引理探索与独立内核核验。</strong></p>
  <p>
    <a href="https://theoremos.huggingmath.com/">产品官网</a> ·
    <a href="https://theoremos.huggingmath.com/archive.html">证明档案</a> ·
    <a href="https://github.com/HuggingMath/theorem-os-harness">开源源码</a> ·
    <a href="./docs/VERIFY.zh-CN.md">本地复核</a> ·
    <a href="./docs/ACCESS.md">访问说明</a>
  </p>
  <p>
    <a href="https://github.com/HuggingMath/TheoremOS"><img alt="GitHub stars" src="https://img.shields.io/github/stars/HuggingMath/TheoremOS?style=flat&amp;labelColor=292524&amp;color=1e3a5f"></a>
    <a href="https://westlakenlp.com/"><img alt="WestlakeNLP Lab" src="https://img.shields.io/badge/Lab-WestlakeNLP-1e3a5f?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/CHANGELOG.md"><img alt="Research preview v0.1.0-preview.2" src="https://img.shields.io/badge/preview-v0.1.0--preview.2-57534e?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/VERIFY.zh-CN.md"><img alt="Lean 4.33.0" src="https://img.shields.io/badge/Lean-4.33.0-2f6f56?style=flat&amp;labelColor=292524"></a>
  </p>
</div>

<br>

TheoremOS 致力于与数学研究者协同构造严谨的形式化证明：由研究者通过独立盲回译核对 Lean 4 陈述并把控引理拆解，系统承担 Mathlib 检索、并行探索，并交由独立的 Lean 4 内核完成最终验收。

> [!IMPORTANT]
> 本仓库托管 **TheoremOS 产品官网**（[theoremos.huggingmath.com](https://theoremos.huggingmath.com/)）与 **29 条公开证明档案**。
> 寻找开源网页工作台、Rust/Bun CLI、M1–M5 可替换模块或 IMO 2026（`6/6`）公开记录？请前往并 ⭐ Star **[`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness)**（`AGPL-3.0-only`）。

---

## 快速开始

| 你想做什么 | 入口 |
| :--- | :--- |
| **免账号浏览已验证证明** | [中文证明档案](https://theoremos.huggingmath.com/archive.html) · [案例研究](./docs/CASE-STUDY.zh-CN.md) |
| **本地独立复核（免 API Key）** | [Lean 复核指引](./docs/VERIFY.zh-CN.md) · [Dimitrov 复核包](./proof-kits/dimitrov/README.zh-CN.md) |
| **使用云端工作台** | [申请内测](https://github.com/HuggingMath/TheoremOS/issues/new?template=early-access.yml) · [登录工作台](https://app.huggingmath.com/) · [首次使用教程](./docs/GETTING-STARTED.zh-CN.md) |
| **本地部署或替换 M1–M5 模块** | [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness) · [能力与开放范围](./docs/CAPABILITIES.zh-CN.md) |

三行命令本地复核预设 Lean 4.33.0 示例（无需下载 Mathlib 或模型 Key）：

```bash
git clone --depth 1 https://github.com/HuggingMath/TheoremOS.git && cd TheoremOS
elan toolchain install leanprover/lean4:v4.33.0
lean +leanprover/lean4:v4.33.0 docs/examples/lean-check/Submission.lean
```

<details>
<summary><b>展开查看工作台截图与四步 Lean 独立验收回放</b></summary>
<br>
<p><img src="./frontend/published/assets/TheoremOS-cover-v4.png" alt="TheoremOS 协同科研：五个可替换研究模块与四步 Lean 独立核验回放" width="100%"></p>
<p><img src="./frontend/published/assets/workbench-desktop.png" alt="TheoremOS 工作台界面：题目输入、协同模式与预算设置" width="100%"></p>
<p><img src="./frontend/published/assets/proof-replay-zh.gif" alt="Lean 4 四步验收回放" width="100%"></p>
</details>

---

## 公开证明档案

| 来源合集 | 条目数 | 核验依据 | 目录 |
| :--- | :---: | :--- | :--- |
| **Lean-Eval** | 10 | Lean-Eval 官方通过记录 *（含单位猜想、Hopf–Rinow、Dimitrov、向日葵引理改进界、Lorentzian 多项式等）* | [accepted/](./accepted/) · [submitted/](./submitted/) |
| **OpenAI Math** | 18 | 本地 Lean 4 与原题比较器核验通过，附完整研究轨迹 *（无 OpenAI 官方确认）* | [frontend/published/data/proofs/](./frontend/published/data/proofs/) |
| **进行中记录** | 1 | 已归档研究草稿快照 | [in-progress/](./in-progress/) |

详细清单、运行记录与引理复用方法见 [证明档案索引](./docs/PROOF-ARCHIVE.zh-CN.md)、[评测数据与口径](./docs/EVALUATION.zh-CN.md) 与 [复用归档证明指南](./docs/PROOF-REUSE.zh-CN.md)。

---

## 仓库目录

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

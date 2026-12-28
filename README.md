<!-- README_SYNC: source=1bf55da; updated=2026-12-28 -->
<div align="center">
  <p>English · <a href="./README.zh-CN.md" lang="zh-CN">简体中文</a></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/published/assets/readme-mark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./frontend/published/assets/readme-mark.svg">
    <img src="./frontend/published/assets/readme-mark.svg" alt="TheoremOS" width="52" height="52">
  </picture>
  <h1>TheoremOS</h1>
  <p><strong>Human-in-the-loop Lean 4 theorem proving — formalize, explore lemmas, and verify independently.</strong></p>
  <p>
    <a href="https://theoremos.huggingmath.com/en/">Website</a> ·
    <a href="https://theoremos.huggingmath.com/en/archive.html">Proof Archive</a> ·
    <a href="https://github.com/HuggingMath/theorem-os-harness">Open-Source Code</a> ·
    <a href="./docs/VERIFY.md">Verify Locally</a> ·
    <a href="./docs/ACCESS.md">Access</a>
  </p>
  <p>
    <a href="https://github.com/HuggingMath/TheoremOS"><img alt="GitHub stars" src="https://img.shields.io/github/stars/HuggingMath/TheoremOS?style=flat&amp;labelColor=292524&amp;color=1e3a5f"></a>
    <a href="https://westlakenlp.com/"><img alt="WestlakeNLP Lab" src="https://img.shields.io/badge/Lab-WestlakeNLP-1e3a5f?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/CHANGELOG.md"><img alt="Research preview v0.1.0-preview.2" src="https://img.shields.io/badge/preview-v0.1.0--preview.2-57534e?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/VERIFY.md"><img alt="Lean 4.33.0" src="https://img.shields.io/badge/Lean-4.33.0-2f6f56?style=flat&amp;labelColor=292524"></a>
  </p>
</div>

<br>

TheoremOS pairs mathematicians with AI research agents for formal proof construction. Researchers confirm Lean 4 statements via blind back-translation and steer lemma decomposition, while the system handles Mathlib retrieval, parallel search, and independent Lean 4 kernel verification.

> [!IMPORTANT]
> This repository hosts the **product website** ([theoremos.huggingmath.com](https://theoremos.huggingmath.com/en/)) and **29 archived proof records**.
> Looking for the open-source Web Workbench, Rust/Bun CLI, swappable M1–M5 modules, or IMO 2026 (`6/6`) runs? Visit and ⭐ Star **[`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness)** (`AGPL-3.0-only`).

---

## Quick Start

| Goal | Start here |
| :--- | :--- |
| **Browse verified proofs** | [Proof Archive](https://theoremos.huggingmath.com/en/archive.html) · [Case Study](./docs/CASE-STUDY.md) *(no account needed)* |
| **Verify locally (no API key)** | [Verification Guide](./docs/VERIFY.md) · [Dimitrov Proof Kit](./proof-kits/dimitrov/README.md) |
| **Use the cloud workbench** | [Request Access](https://github.com/HuggingMath/TheoremOS/issues/new?template=early-access.yml) · [Sign In](https://app.huggingmath.com/) · [First-Task Guide](./docs/GETTING-STARTED.md) |
| **Run or customize M1–M5 locally** | [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness) · [Capabilities](./docs/CAPABILITIES.md) |

Verify the preset Lean 4.33.0 example locally in 3 commands (no Mathlib download or API key needed):

```bash
git clone --depth 1 https://github.com/HuggingMath/TheoremOS.git && cd TheoremOS
elan toolchain install leanprover/lean4:v4.33.0
lean +leanprover/lean4:v4.33.0 docs/examples/lean-check/Submission.lean
```

<details>
<summary><b>Preview workbench screenshots &amp; 4-step Lean verification replay</b></summary>
<br>
<p><img src="./frontend/published/assets/TheoremOS-cover-v4.png" alt="TheoremOS overview: five replaceable research modules and four-step preset Lean verification replay" width="100%"></p>
<p><img src="./frontend/published/assets/workbench-desktop-en.png" alt="TheoremOS workbench input, collaborative mode, and budget controls" width="100%"></p>
<p><img src="./frontend/published/assets/proof-replay-en.gif" alt="Four-step preset Lean verification replay" width="100%"></p>
</details>

---

## Proof Archive

| Collection | Records | Verification | Directory |
| :--- | :---: | :--- | :--- |
| **Lean-Eval** | 10 | Official Lean-Eval pass records *(incl. Unit Conjecture, Hopf–Rinow, Dimitrov, Sunflower bounds, Lorentzian polynomials)* | [accepted/](./accepted/) · [submitted/](./submitted/) |
| **OpenAI Math** | 18 | Local Lean 4 + comparator with full trajectories *(no official OpenAI confirmation)* | [frontend/published/data/proofs/](./frontend/published/data/proofs/) |
| **In Progress** | 1 | Archived draft snapshot | [in-progress/](./in-progress/) |

See the [Proof Archive Index](./docs/PROOF-ARCHIVE.md), [Evaluation Notes](./docs/EVALUATION.md), and [Proof Reuse Guide](./docs/PROOF-REUSE.md) for record-level provenance and token observations.

---

## Repository Layout

- [`frontend/`](./frontend/) — Workbench and website source, tests, and [published site](./frontend/published/) ([build &amp; export guide](./frontend/README.md)).
- [`accepted/`](./accepted/) · [`submitted/`](./submitted/) · [`in-progress/`](./in-progress/) — Archived Lean proof packages and submission provenance.
- [`proof-kits/dimitrov/`](./proof-kits/dimitrov/README.md) — Standalone Dimitrov verification workspace (zero API key).
- [`docs/`](./docs/) — [Access](./docs/ACCESS.md), [Verification](./docs/VERIFY.md), [Capabilities](./docs/CAPABILITIES.md), [Evaluation](./docs/EVALUATION.md), [Changelog](./docs/CHANGELOG.md), and [Public Materials](./docs/PUBLIC-MATERIALS.md).

---

## About WestlakeNLP

<table width="100%">
  <tr>
    <td width="112" align="center" valign="middle">
      <a href="https://westlakenlp.com/">
        <img src="./frontend/published/assets/westlakenlp-logo.png" alt="WestlakeNLP · Westlake University" width="80" height="80">
      </a>
    </td>
    <td valign="middle">
      Developed at <a href="https://westlakenlp.com/"><strong>WestlakeNLP</strong></a>, the Natural Language Processing Lab at <a href="https://en.westlake.edu.cn/">Westlake University</a> (founded in 2018 and led by <a href="https://en.westlake.edu.cn/faculty/nlp/yue-zhang.html">Prof. Yue Zhang</a>), researching NLP, language-model reasoning, and AI for Science.
      <br><br>
      <a href="https://westlakenlp.com/">westlakenlp.com</a> ·
      <a href="https://x.com/NlpWestlake">@NlpWestlake</a> ·
      <a href="mailto:liuzhenhao@westlake.edu.cn">liuzhenhao@westlake.edu.cn</a> ·
      <a href="https://github.com/HuggingMath/TheoremOS/issues/new/choose">Issues &amp; Feedback</a>
    </td>
  </tr>
</table>

## License &amp; Citation

Frontend source and [`theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness) use `AGPL-3.0-only` ([frontend license](./frontend/LICENSE)); the published site and docs are covered by the [root notice](./LICENSE), and archived proofs retain their original terms ([details](./docs/PUBLIC-MATERIALS.md) · [CITATION.cff](./CITATION.cff)).

<details>
<summary><b>Cite TheoremOS (BibTeX)</b></summary>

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

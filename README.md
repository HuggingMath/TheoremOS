<!-- README_SYNC: source=8c510021334ba83093149608d444c4bde1a65349; updated=2026-12-28 -->
<div align="center">
  <p>English · <a href="./README.zh-CN.md" lang="zh-CN">简体中文</a></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/published/assets/readme-mark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./frontend/published/assets/readme-mark.svg">
    <img src="./frontend/published/assets/readme-mark.svg" alt="TheoremOS" width="60" height="60">
  </picture>
  <h1>TheoremOS</h1>
  <p><strong>Collaborative Lean 4 mathematical research — formalize statements, explore lemmas, and verify independently.</strong></p>
  <p>
    Developed at
    <a href="https://westlakenlp.com/"><img src="./frontend/published/assets/westlakenlp-logo.png" alt="WestlakeNLP" width="18" height="18"> <strong>WestlakeNLP</strong></a>
    (Natural Language Processing Lab, <a href="https://en.westlake.edu.cn/">Westlake University</a>)
  </p>
  <p>
    <a href="https://github.com/HuggingMath/TheoremOS"><strong>⭐ Star</strong></a> ·
    <a href="https://theoremos.huggingmath.com/en/">Website</a> ·
    <a href="https://theoremos.huggingmath.com/en/archive.html">Proof Archive</a> ·
    <a href="https://github.com/HuggingMath/theorem-os-harness">Workbench &amp; CLI Source</a> ·
    <a href="./docs/ACCESS.md">Access Guide</a> ·
    <a href="./docs/VERIFY.md">Verify Locally</a> ·
    <a href="./CITATION.cff">Cite</a>
  </p>
  <p>
    <a href="https://github.com/HuggingMath/TheoremOS"><img alt="GitHub stars" src="https://img.shields.io/github/stars/HuggingMath/TheoremOS?style=flat&amp;labelColor=292524&amp;color=1e3a5f"></a>
    <a href="https://westlakenlp.com/"><img alt="WestlakeNLP Lab" src="https://img.shields.io/badge/Lab-WestlakeNLP-1e3a5f?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/CHANGELOG.md"><img alt="Research preview v0.1.0-preview.2" src="https://img.shields.io/badge/preview-v0.1.0--preview.2-57534e?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/VERIFY.md"><img alt="Lean 4.33.0" src="https://img.shields.io/badge/Lean-4.33.0-2f6f56?style=flat&amp;labelColor=292524"></a>
    <a href="https://github.com/HuggingMath/theorem-os-harness"><img alt="Workbench & CLI: AGPL-3.0-only" src="https://img.shields.io/badge/workbench%20%26%20CLI-AGPL--3.0--only-c95633?style=flat&amp;labelColor=292524"></a>
    <a href="./LICENSE"><img alt="Site & Archive License" src="https://img.shields.io/badge/site%20%26%20archive-rights%20reserved-44403c?style=flat&amp;labelColor=292524"></a>
  </p>
  <br>
  <a href="https://theoremos.huggingmath.com/en/">
    <img src="./frontend/published/assets/TheoremOS-cover-v4.png" alt="TheoremOS — Working alongside mathematicians: five replaceable research modules and four-step preset Lean verification replay" width="100%">
  </a>
</div>

TheoremOS pairs mathematicians with AI research agents for formal proof construction: researchers define the problem, inspect generated Lean 4 statements, and steer lemma decomposition while the system handles Mathlib retrieval, parallel exploration, and independent Lean 4 kernel verification.

> [!IMPORTANT]
> **Looking for the open-source code, Web Workbench, CLI, 1-min overview film, or IMO 2026 (`6/6`) results?**
> This repository hosts the product website (`theoremos.huggingmath.com`) and 29 archived proof records.
> 👉 **Visit and ⭐ Star our main open-source codebase (`AGPL-3.0-only`) at [`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness)** — includes the full web workbench, prebuilt Linux Rust CLI (`rust-cli-v0.1.0`), 5-command zero-API-key local replay, swappable M1–M5 agent modules, and 1:07 1080p demo film.

### Why TheoremOS?

| Frontier Proof Archives | Human-in-the-Loop Control | Open Code &amp; Local Reproduction |
| :--- | :--- | :--- |
| **10 official Lean-Eval passes** (incl. *Unit Conjecture*, *Hopf–Rinow*, *Dimitrov*, *Sunflower bounds*, *Lorentzian polynomials*) &amp; **18 locally verified OpenAI Math** records with full research trajectories ([provenance](#proof-evidence)). | Review formal Lean 4 statements via **blind back-translation** before spending search budget, test candidate lemma routes early, and reuse verified lemmas across tasks. | Reproduce proofs locally with **zero API key** via the [Dimitrov Proof Kit](./proof-kits/dimitrov/README.md), or run and customize the full M1–M5 workbench &amp; CLI (`AGPL-3.0-only`) at [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness). |

| Repository | Scope | License |
| --- | --- | --- |
| [HuggingMath/TheoremOS](https://github.com/HuggingMath/TheoremOS) | Product site ([theoremos.huggingmath.com](https://theoremos.huggingmath.com/en/)), 29 archived proof records, Dimitrov proof kit &amp; docs | [Rights reserved](./LICENSE) |
| [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness) | Open-source web workbench, CLI runner (`bun run math`), and M1–M5 modules | [AGPL-3.0-only](https://github.com/HuggingMath/theorem-os-harness/blob/main/LICENSE) |

---

## Quick Start

| What you want to do | Where to start | What you need |
| --- | --- | --- |
| **Browse verified proofs & trajectories** | [Proof Archive (EN)](https://theoremos.huggingmath.com/en/archive.html) · [中文档案](https://theoremos.huggingmath.com/archive.html) · [Case Study](./docs/CASE-STUDY.md) | Browser only (no account required) |
| **Verify a proof locally** | [Verification Guide](./docs/VERIFY.md) · [Dimitrov Proof Kit](./proof-kits/dimitrov/README.md) | Local Lean / Python / Git (no API key) |
| **Start an online research task** | [Request Access](https://github.com/HuggingMath/TheoremOS/issues/new?template=early-access.yml) · [Workbench](https://app.huggingmath.com/) · [First-Task Guide](./docs/GETTING-STARTED.md) | Allowlisted email &amp; BYOK Responses API key |
| **Run locally or replace M1–M5 policies** | [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness) · [Capabilities](./docs/CAPABILITIES.md) | Local TypeScript / Lean runtime (`AGPL-3.0-only`) |
| **Reuse an archived lemma** | [Proof Reuse Guide](./docs/PROOF-REUSE.md) | Local Lean 4 workspace |

<details>
<summary><b>Verify the preset Lean example locally in 3 commands (no Mathlib or API key needed)</b></summary>

```bash
git clone --depth 1 https://github.com/HuggingMath/TheoremOS.git && cd TheoremOS
elan toolchain install leanprover/lean4:v4.33.0
lean +leanprover/lean4:v4.33.0 docs/examples/lean-check/Submission.lean
```

</details>

---

## Workbench & Verification Replay

<a href="./frontend/published/assets/workbench-desktop-en.png"><img src="./frontend/published/assets/workbench-desktop-en.png" alt="TheoremOS workbench showing problem input, research mode, and budget controls" width="100%"></a>
<p align="center"><sub><strong>Step 1 · Problem Input &amp; Mode</strong> — Natural language, TeX, or single-file Lean input, collaborative or parallel mode, and budget controls (<a href="./frontend/published/assets/workbench-desktop.png">中文截图</a>).</sub></p>

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="middle">
      <a href="./frontend/published/assets/guide/statement-review-en.png"><img src="./frontend/published/assets/guide/statement-review-en.png" alt="TheoremOS formalization review showing Lean statement, blind back-translation, and reviewer check" width="100%"></a>
    </td>
    <td width="50%" align="center" valign="middle">
      <a href="./frontend/published/assets/proof-replay-en.gif"><img src="./frontend/published/assets/proof-replay-en.gif" alt="Four-step preset Lean verification replay: candidate, Lean feedback, repair, and full acceptance" width="100%"></a>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <sub><strong>Step 2 · Statement Review</strong> — Compare the Lean 4 statement against blind back-translation before approving search (<a href="./frontend/published/assets/guide/statement-review-zh.png">中文截图</a>).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <sub><strong>Step 3 · Verification Replay</strong> — Four-step loop: candidate → Lean feedback → repair → independent kernel acceptance (<a href="./frontend/published/assets/proof-replay-zh.gif">中文回放</a>).</sub>
    </td>
  </tr>
</table>

---

## Collaborative Proof Workflow

1. **Statement Review** — Submit natural language, TeX, or an incomplete Lean file. Formalization generates a type-checked Lean statement alongside a semantic review comparison; the researcher confirms mathematical intent before proof search begins.
2. **Route & Lemma Decomposition** — Test whether candidate helper lemmas imply the main theorem before filling in all sub-proofs, then prove lemmas separately and assemble a `sorry`-free final proof.
3. **Trace Inspection & Lemma Reuse** — Inspect recorded proof attempts and compiler diagnostics, steer the plan interactively, and reuse verified lemmas (always re-checked in the target Lean environment).
4. **Open-Source CLI & Policy Experiments** — The workbench, CLI, and replaceable M1–M5 modules (construction, feedback, search, context, collaboration) are open source at [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness). For custom Lake toolchains or joint evaluations, see [Capabilities & Collaboration (EN)](./docs/CAPABILITIES.md) ([中文](./docs/CAPABILITIES.zh-CN.md)).

<details>
<summary><b>View architecture diagram and end-to-end illustrated workflow</b></summary>
<br>
<table width="100%">
  <tr>
    <td width="50%" align="center" valign="middle">
      <img src="./frontend/published/assets/theoremos-readme-cover-workbench.webp" alt="Illustrated TheoremOS workflow from problem formalization and Mathlib lookup to independent Lean 4 verification" width="100%">
    </td>
    <td width="50%" align="center" valign="middle">
      <img src="./frontend/published/assets/workbench-modules-desktop-en.png" alt="Five replaceable research modules and independent final acceptance loop" width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <sub>End-to-end collaborative proving &amp; local reproduction</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <sub>M1–M5 research loop separated from fixed S3 acceptance (<a href="./frontend/published/assets/workbench-modules-desktop.png">中文图</a>)</sub>
    </td>
  </tr>
</table>
</details>

---

## Proof Evidence

| Collection | Records | Verification Standard | Browse Files |
| --- | :---: | --- | --- |
| **Lean-Eval** | **10** | Official Lean-Eval pass records on frozen submission targets | [accepted/](./accepted/) · [submitted/](./submitted/) |
| **OpenAI Math** | **18** | Checked locally with Lean 4 and problem comparators *(no official OpenAI confirmation)* | [frontend/published/data/proofs/](./frontend/published/data/proofs/) |
| **In Progress** | **1** | Recorded intermediate draft snapshot | [in-progress/](./in-progress/) |

> [!NOTE]
> The [archive catalog](./frontend/published/data/catalog.json) contains 29 records in total. Some OpenAI Math entries check a supporting result or conditional statement, and the [evaluation notes (EN)](./docs/EVALUATION.md) ([中文](./docs/EVALUATION.zh-CN.md)) document the selected runs and which ones have published token observations.

### Lean-Eval: 10 Officially Accepted Proofs

[Proof packages and official results](./docs/PROOF-ARCHIVE.md#lean-eval-records)

### OpenAI Math: 18 Locally Verified Records

[Statements, Lean proof files, verification reports, and research trajectories](./docs/PROOF-ARCHIVE.md#openai-math-records)

---

## Repository Structure

| Path | Contents |
| --- | --- |
| [frontend/](./frontend/) | Workbench and website source, build tools, tests, and the [published website](./frontend/published/) |
| [accepted/](./accepted/) · [submitted/](./submitted/) | Lean-Eval proof packages and official submission provenance |
| [frontend/published/data/proofs/](./frontend/published/data/proofs/) | OpenAI Math problem statements, proof files, local checks, and saved trajectories |
| [in-progress/](./in-progress/) | Earlier drafts, some with unclosed `sorry` placeholders |
| [proof-kits/](./proof-kits/) | Standalone Dimitrov benchmark verification kit |
| [docs/](./docs/) | Access, verification, [Lean examples](./docs/examples/), evaluation, and [release notes](./docs/CHANGELOG.md) |

Use `python frontend/export-site.py ../theoremos-public` to export the reviewed website for local preview. Use a compatible harness checkout to build the workbench and regenerate an archive preview. [Frontend build instructions](./frontend/README.md)

---

## About WestlakeNLP

<table width="100%">
  <tr>
    <td width="124" align="center" valign="middle">
      <a href="https://westlakenlp.com/">
        <img src="./frontend/published/assets/westlakenlp-logo.png" alt="WestlakeNLP · Westlake University" width="88" height="88">
      </a>
    </td>
    <td valign="middle">
      TheoremOS is developed at <a href="https://westlakenlp.com/"><strong>WestlakeNLP</strong></a>, the Natural Language Processing Lab at <a href="https://en.westlake.edu.cn/">Westlake University</a> (founded in 2018 and led by <a href="https://en.westlake.edu.cn/faculty/nlp/yue-zhang.html">Prof. Yue Zhang</a>). The lab pursues fundamental and applied research in natural language processing, language-model reasoning, and AI for Science.
      <br><br>
      <strong>Website:</strong> <a href="https://westlakenlp.com/">westlakenlp.com</a> ·
      <strong>X (Twitter):</strong> <a href="https://x.com/NlpWestlake">@NlpWestlake</a> ·
      <strong>Contact:</strong> <a href="mailto:liuzhenhao@westlake.edu.cn">liuzhenhao@westlake.edu.cn</a>
    </td>
  </tr>
</table>

## License & Citation

The frontend source and the harness use `AGPL-3.0-only`. The repository's published site and documentation are covered by the root notice. Archived proofs and third-party materials retain their original terms. Please cite TheoremOS alongside the original problem and proof authors. [Frontend license](./frontend/LICENSE) · [Root notice](./LICENSE) · [Public materials, reuse, and citation](./docs/PUBLIC-MATERIALS.md) · [Citation](./CITATION.cff)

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

---

## Support &amp; Community

- **⭐ Star both repositories** — Bookmark [HuggingMath/TheoremOS](https://github.com/HuggingMath/TheoremOS) for verified proof archives and verification kits, and [HuggingMath/theorem-os-harness](https://github.com/HuggingMath/theorem-os-harness) (`AGPL-3.0-only`) for the open-source workbench, CLI, and solver updates.
- **💬 Contribute &amp; report checks** — [Open an issue](https://github.com/HuggingMath/TheoremOS/issues/new/choose) to share local verification reports, reusable Lean lemmas, or feature requests.
- **🤝 Follow &amp; collaborate** — Follow [@NlpWestlake](https://x.com/NlpWestlake) for research releases from [WestlakeNLP](https://westlakenlp.com/), or reach out at [liuzhenhao@westlake.edu.cn](mailto:liuzhenhao@westlake.edu.cn) for multi-file Lake projects and joint evaluations.

<p align="center">
  <a href="https://github.com/HuggingMath/TheoremOS"><b>⭐ Star TheoremOS</b></a> ·
  <a href="https://github.com/HuggingMath/theorem-os-harness"><b>⭐ Star theorem-os-harness</b></a> ·
  <a href="https://github.com/HuggingMath/TheoremOS/issues/new/choose"><b>Open an Issue</b></a> ·
  <a href="./docs/ACCESS.md"><b>Request Access / Collaborate</b></a>
</p>

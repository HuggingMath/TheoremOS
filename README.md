<!-- README_SYNC: source=77aa88b; updated=2026-12-28 -->
<div align="center">
  <p>English · <a href="./README.zh-CN.md" lang="zh-CN">简体中文</a></p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/published/assets/readme-mark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./frontend/published/assets/readme-mark.svg">
    <img src="./frontend/published/assets/readme-mark.svg" alt="TheoremOS" width="52" height="52">
  </picture>
  <h1>TheoremOS</h1>
  <p><strong>Human-in-the-loop Lean 4 theorem proving for research-level mathematics.</strong></p>
  <p>
    <a href="https://theoremos.huggingmath.com/en/">Website</a> ·
    <a href="https://github.com/user-attachments/assets/57562769-aa15-474c-87ff-73265f097ec8">1-Min Demo</a> ·
    <a href="https://theoremos.huggingmath.com/en/archive.html">Proof Archive</a> ·
    <a href="https://github.com/HuggingMath/theorem-os-harness">Open-Source Code</a> ·
    <a href="./docs/VERIFY.md">Verify Locally</a>
  </p>
  <p>Discuss Lean 4 and AI-assisted proofs in Chinese. Search QQ for group <strong>1138210859</strong>.</p>
  <p>
    <a href="https://github.com/HuggingMath/TheoremOS"><img alt="GitHub stars" src="https://img.shields.io/github/stars/HuggingMath/TheoremOS?style=flat&amp;labelColor=292524&amp;color=1e3a5f"></a>
    <a href="https://github.com/HuggingMath/TheoremOS/actions/workflows/repository-checks.yml"><img alt="Repository Checks CI" src="https://img.shields.io/github/actions/workflow/status/HuggingMath/TheoremOS/repository-checks.yml?branch=main&amp;style=flat&amp;labelColor=292524&amp;label=CI"></a>
    <a href="https://westlakenlp.com/"><img alt="WestlakeNLP Lab" src="https://img.shields.io/badge/Lab-WestlakeNLP-1e3a5f?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/CHANGELOG.md"><img alt="Research preview v0.1.0-preview.2" src="https://img.shields.io/badge/preview-v0.1.0--preview.2-57534e?style=flat&amp;labelColor=292524"></a>
    <a href="./docs/VERIFY.md"><img alt="Lean 4.37.1" src="https://img.shields.io/badge/Lean-4.37.1-2f6f56?style=flat&amp;labelColor=292524"></a>
  </p>
</div>

<br>

**Research update · [Can a fixed set of voters represent every graph tangle?](proof-kits/p066/README.md)** TheoremOS and GPT-6.3 Astra produced a Lean disproof of LPBench P066. Read the proof and local verification record. · [Read the three-page proof guide (PDF)](proof-kits/p066/P066-note.pdf)

**You steer the mathematics; Lean's kernel is the judge.** Submit natural language, TeX, or partial Lean 4 files — review formalized statements via blind back-translation before spending search budget, decompose into helper lemmas, and accept only independently kernel-verified proofs.

> [!IMPORTANT]
> This repository hosts the **product website**, **frontend source**, and **29 archived proof records**.
> Want to run or extend the open-source **Web Workbench, CLI, or Codex agent-team solver** (plus IMO 2026 `6/6` records)? Visit and ⭐ Star **[`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness)** (`AGPL-3.0-only`).

---

## Why TheoremOS

- **Blind back-translation** — Catch formalization drift by checking back-translated Lean statements before launching search.
- **Lemma-first decomposition** — Test whether candidate helper lemmas imply the main theorem early, then prove sub-goals in parallel.
- **Zero-trust kernel acceptance** — Every accepted proof is checked independently against the original statement, pinned toolchain, and allowed axioms.
- **Inspectable & reproducible** — Browse full proof trajectories without login, verify locally with zero API keys, or run solo and multi-agent workflows locally in [`theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness).

---

## Selected Verified Proofs

| Theorem | Area | Lean Source | Official Receipt |
| :--- | :--- | :--- | :--- |
| **Unit conjecture** (nontrivial group-ring unit) | Algebra | [`Submission.lean`](./accepted/annals_unit_conjecture/Submission.lean) | [Lean-Eval #1246 · pass](https://github.com/leanprover/lean-eval-submissions/issues/1246#issuecomment-5380977645) |
| **Dimitrov's lower bound** for algebraic integers | Number theory | [`Submission.lean`](./accepted/dimitrov/Submission.lean) · [Proof Kit](./proof-kits/dimitrov/README.md) | [Lean-Eval #2143 · pass](https://github.com/leanprover/lean-eval-submissions/issues/2143#issuecomment-6215093969) |
| **Hopf–Rinow theorem** | Riemannian geometry | [`Submission.lean`](./accepted/hopf_rinow/Submission.lean) | [Lean-Eval #2143 · pass](https://github.com/leanprover/lean-eval-submissions/issues/2143#issuecomment-6215093969) |
| **Improved bounds for the sunflower lemma** | Combinatorics | [`Submission.lean`](./submitted/annals_improved_bounds_sunflower_lemma/Submission.lean) | [Lean-Eval #2144 · pass](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |
| **Lorentzian polynomials** | Algebraic combinatorics | [`Submission.lean`](./submitted/annals_lorentzian_polynomials/Submission.lean) | [Lean-Eval #2144 · pass](https://github.com/leanprover/lean-eval-submissions/issues/2144#issuecomment-6222767100) |

**Full catalog (29 records):** 10 official Lean-Eval passes · 18 locally verified OpenAI Math archives (30 formal targets, full trajectories; no official OpenAI confirmation) · 1 in-progress snapshot → [Proof Archive Index](./docs/PROOF-ARCHIVE.md) · [Online Browser](https://theoremos.huggingmath.com/en/archive.html) · [Evaluation Notes](./docs/EVALUATION.md).

---

## Quick Start

Verify the preset Lean 4.37.1 example locally in 30 seconds (no Mathlib download or API key):

```bash
git clone --depth 1 https://github.com/HuggingMath/TheoremOS.git && cd TheoremOS
elan toolchain install leanprover/lean4:v4.37.1
lean +leanprover/lean4:v4.37.1 docs/examples/lean-check/Submission.lean
# 'no_surjection' does not depend on any axioms
# 'no_injection' depends on axioms: [propext, Quot.sound]
```

- **Explore with zero setup** — [Online Proof Archive](https://theoremos.huggingmath.com/en/archive.html) · [Planar Anderson Case Study](./docs/CASE-STUDY.md) · [1-Min Demo](https://github.com/user-attachments/assets/57562769-aa15-474c-87ff-73265f097ec8)
- **Reproduce a frontier proof** — [Verification Guide](./docs/VERIFY.md) · [Dimitrov Proof Kit](./proof-kits/dimitrov/README.md) *(zero API key)*
- **Use the Cloud Workbench** — [Request Early Access](https://github.com/HuggingMath/TheoremOS/issues/new?template=early-access.yml) · [Sign In](https://app.huggingmath.com/) · [First-Task Guide](./docs/GETTING-STARTED.md)
- **Run or extend locally** — [`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness) · [Capabilities](./docs/CAPABILITIES.md) · [Proof Reuse](./docs/PROOF-REUSE.md)

<details>
<summary><b>Preview workbench screenshot &amp; 4-step Lean verification replay</b></summary>
<br>
<p><img src="./frontend/published/assets/workbench-desktop-en.png" alt="TheoremOS workbench input, collaborative mode, and budget controls" width="100%"></p>
<p><a href="https://theoremos.huggingmath.com/en/archive.html#view=quickstart">Replay both candidates and the Lean checks for Cantor’s theorem</a></p>
</details>

---

## Repository &amp; Docs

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

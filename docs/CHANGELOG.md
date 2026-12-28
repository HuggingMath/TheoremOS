# Changelog

All notable changes to the public TheoremOS repository are documented in this file.

## [Unreleased]

## [0.1.0-preview.2] - 2026-12-28

### Added

- Downloadable [Dimitrov proof kit](../proof-kits/dimitrov/README.md) with the frozen benchmark workspace, archived proof, pinned environment, verification scripts, and reports.
- Bilingual [capability and availability tables](./CAPABILITIES.md), distinguishing browser access, CLI research collaboration, and planned work.
- Bilingual [evaluation methodology](./EVALUATION.md), reproducible archive statistics, and selected-run observations in JSON and CSV.
- Bilingual [planar Anderson spectrum case study](./CASE-STUDY.md), linked to the archived proof, research process, and verification records.
- Illustrated first-use tutorials in [English](./GETTING-STARTED.md) and [Chinese](./GETTING-STARTED.zh-CN.md), covering access, model settings, budgets, statement review, and downloads.
- Reproducible bilingual [proof reuse guides](./PROOF-REUSE.md) ([中文](./PROOF-REUSE.zh-CN.md)).
- Public archive expanded from 26 to **29 Lean proof records** (10 official Lean-Eval passes, 18 locally verified OpenAI Math records with interactive trajectories, and 1 in-progress snapshot).
- Workbench frontend source maintained under [`frontend/`](../frontend/), adding the interactive Lean proof reader, collaborative proof review & research profiles, Lean draft statement revision & counterexample inspection, and designated local workbench gateway support.
- Automated GitHub Actions checks (`.github/workflows/repository-checks.yml`) validating Markdown links, archive SHA-256 integrity, Dimitrov proof kit checksums, static site export, and the Lean 4.33.0 starter verification example.

### Changed

- Migrated canonical public site and cloud workbench URLs to [`theoremos.huggingmath.com`](https://theoremos.huggingmath.com/) and [`app.huggingmath.com`](https://app.huggingmath.com/), and aligned all open-source workbench/CLI cross-links with [`HuggingMath/theorem-os-harness`](https://github.com/HuggingMath/theorem-os-harness).
- Consolidated published site assets under [`frontend/published/`](../frontend/published/), retired unused README/site assets, and updated Quick Start & Verification clone commands to shallow `--depth 1` clones.
- Synced `proof-kits/dimitrov/README.zh-CN.md` links to `HuggingMath/TheoremOS` and refreshed `proof-kits/dimitrov/SHA256SUMS` so `--check-files` passes cleanly.

## [0.1.0-preview.1] - Research Preview

### Added
- Initial public snapshot of the TheoremOS website ([theoremos.top](https://theoremos.top/)) and bilingual product documentation.
- Public archive of 26 Lean proof records (10 with official Lean-Eval pass records; 16 OpenAI Math records checked via our project's Lean verifier and problem comparators, with official OpenAI results not yet confirmed).
- Verification guides in English ([`docs/VERIFY.md`](./VERIFY.md)) and Chinese ([`docs/VERIFY.zh-CN.md`](./VERIFY.zh-CN.md)), featuring a Mathlib-free Lean starter example and reproduction steps for the Dimitrov official frozen workspace.
- Bilingual access guide ([`docs/ACCESS.md`](./ACCESS.md)) detailing the Cloud Workbench whitelist application and sign-in flow (BYOK with Responses API) and contact information for CLI/component research collaboration.
- Preset 4-step Lean verification walkthrough assets (`assets/proof-replay-en.gif` and `assets/proof-replay-zh.gif`) and cloud workbench screenshots.
- Public materials licensing guide ([`docs/PUBLIC-MATERIALS.md`](./PUBLIC-MATERIALS.md)), repository [`LICENSE`](../LICENSE), and [`CITATION.cff`](../CITATION.cff).
- GitHub Issue forms for early access requests, bug reports, feature requests, and general inquiries.

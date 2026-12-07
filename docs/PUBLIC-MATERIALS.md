# Public materials, reuse, and citation

This repository publishes the TheoremOS website, workbench frontend source, documentation, proof sources, and research records. The harness source is maintained separately. [Root notice](../LICENSE) · [Harness](https://github.com/HuggingMath/theorem-os-harness)

| Material | Applicable terms and source information |
| --- | --- |
| [Published website](../frontend/published/), documentation, and original branding | Rights are reserved as described in [LICENSE](../LICENSE). For permission to reuse project-owned materials, email [liuzhenhao@westlake.edu.cn](mailto:liuzhenhao@westlake.edu.cn). |
| Project-authored frontend source | [AGPL-3.0-only](../frontend/LICENSE). Check the [attribution notice](../frontend/NOTICE) and any applicable third-party terms. |
| Archived proof sources and research records | Follow the file's own license, accompanying terms, and original source. This repository does not apply a new blanket license to these records. |
| Frozen Lean-Eval files in the [Dimitrov proof kit](../proof-kits/dimitrov/README.md) | Original [Apache-2.0 license](../proof-kits/dimitrov/LICENSE.lean-eval), source revisions and file hashes in [sources.json](../proof-kits/dimitrov/sources.json). The archived proof and project-authored materials retain their own terms. |
| Lucide and Feather icons | [Lucide/Feather license](../frontend/published/lucide-LICENSE.txt): ISC and, for the listed Feather-derived icons, MIT. |
| Inter font | [Inter license](../frontend/published/assets/fonts/Inter-LICENSE.txt): SIL Open Font License 1.1. |
| GSAP | [GSAP notice and license reference](../frontend/published/assets/licenses/gsap-NOTICE.txt). |

For example, [the fractional expectation threshold proof](../accepted/annals_fractional_expectation_thresholds/Submission.lean) carries David Ledvinka's copyright notice and an [Apache-2.0 license](https://www.apache.org/licenses/LICENSE-2.0) header. That header refers to the original source's license, and those terms continue to apply to the file. Other packages should be checked individually; a source link or public download does not by itself identify a reuse license.

Original source revisions, author/model attribution, and acceptance links are recorded in [accepted.json](../accepted/accepted.json), [submitted.json](../submitted/submitted.json), and the individual [OpenAI Math records](../frontend/published/data/proofs/). Retain the relevant source information when referring to a proof.

Use [CITATION.cff](../CITATION.cff) to cite TheoremOS as a research tool. When discussing a particular theorem or archived proof, also cite its original mathematical and proof sources. Instructions for checking a proof are in [VERIFY.md](VERIFY.md).

## 中文说明

本仓库公开官网、工作台前端源码、文档、证明源码和研究记录。Harness 源码在单独的仓库维护。[根目录许可说明](../LICENSE) · [Harness](https://github.com/HuggingMath/theorem-os-harness)

- 已发布的官网、文档和原创品牌素材保留权利。需要复用时，请联系 [liuzhenhao@westlake.edu.cn](mailto:liuzhenhao@westlake.edu.cn)。
- 项目自有前端源码采用 [AGPL-3.0-only](../frontend/LICENSE)，第三方材料沿用各自条款。
- 归档证明和研究记录沿用各自文件头、附带文件或原始来源中的许可。本仓库没有为这些记录统一重新授权。没有标明复用许可的材料，也不因公开下载而获得额外授权。
- 例如，[分数期望阈值证明](../accepted/annals_fractional_expectation_thresholds/Submission.lean)保留了 David Ledvinka 的版权与 [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) 文件头。该文件头指向原始来源的许可，其条款继续适用于该文件。其他证明包需分别查看。
- [Dimitrov 复核包](../proof-kits/dimitrov/README.zh-CN.md)中的固定 Lean-Eval 文件保留原 [Apache-2.0 许可](../proof-kits/dimitrov/LICENSE.lean-eval)，来源版本及文件哈希见 [sources.json](../proof-kits/dimitrov/sources.json)；归档证明与项目自有材料分别沿用原有条款。
- 图标、字体和 GSAP 分别适用上表链接的第三方许可；图标许可不代表整个仓库的许可。
- 引用 TheoremOS 可使用 [CITATION.cff](../CITATION.cff)；引用具体证明时，请同时引用归档记录中的原始数学与证明来源。复核步骤见 [中文版指引](VERIFY.zh-CN.md)。

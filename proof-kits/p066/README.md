# Can one set of voters reproduce every choice a graph tangle makes?

[中文](README.zh-CN.md) · [Read the Lean proof](Submission/P066_DISPROVE.lean) · [Inspect the local verification record](P066-verification.json) · [Read the three-page proof guide (PDF)](P066-note.pdf)

**Some tangles defeat every fixed set of voters.** On December 18, 2026, GPT-6.3 Astra running in TheoremOS generated a 1,602-line Lean 4 proof of the negation supplied with LPBench P066, the Tangle-Decider Conjecture. We restored the benchmark import path on line one. Both the QEDRank proof check and the pinned comparator passed locally. The [LPBench catalogue](https://lp-bench.github.io/problems.html) still lists P066 as open at the time of writing. We welcome independent review.

## Choose the voters once

A separation splits a finite simple graph into two possibly overlapping sides A and B. No edge joins vertices exclusive to opposite sides. The size of the overlap is the order of the separation.

A tangle of order k chooses one side of every separation of order below k. The choices must satisfy a consistency rule. For any three separations, the subgraphs induced by their unchosen sides must collectively miss at least one vertex or edge of the graph.

Pick a set X of vertices once. Each selected vertex votes for every side it belongs to, so votes in the overlap cancel. Whenever the tangle chooses B, we need **|X ∩ B| > |X ∩ A|**. A tie fails.

The proof establishes that there is a finite graph with a tangle for which every possible list of voters ties or picks the wrong side on at least one separation.

## Try a six-point puzzle

How many arrows can you draw if every red arrow has to join every blue arrow end to end? [Open the Python notebook](six-points.ipynb) or [run it in Colab](https://colab.research.google.com/github/HuggingMath/TheoremOS/blob/main/proof-kits/p066/six-points.ipynb). Choose the red arrows, enumerate the best drawings, then forbid reverse arrows and see what breaks. This experiment explores the six-point case of [arcBound](Submission/P066_DISPROVE.lean#L34). The full proof uses Lean.

## Three places to start reading

1. [Line 15](Submission/P066_DISPROVE.lean#L15) states the negated conjecture. The votes argument cancels the overlap.
2. [Line 1077](Submission/P066_DISPROVE.lean#L1077) derives constraints on a finite set Y under the universal decider assumption. In each group of six pairs, Y cannot avoid all six A sets and simultaneously contain all six B sets.
3. [Line 1440](Submission/P066_DISPROVE.lean#L1440) applies the constraints. A special group forces Y to include an anchor. Counting then gives enough elements outside Y to build a forbidden group, yielding a contradiction.

## Recompile the proof

From this directory on Linux with Git and Elan installed, run the commands below. The first run downloads Lean 4.34.1 and dependencies.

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

Compare the two hashes with submission_sha256 and statement_sha256 in the record. The commands recompile the proof. The record documents the separate comparator run, tool versions, three permitted axioms and kernel output. We especially welcome checks of the induced-subgraph cover condition against the literature.

[LPBench P066](https://github.com/lp-bench/lp-bench/blob/936e0c03280192c57d6ece614363eb6987470efb/ProofBench/PROBLEMS/P066/P066_DISPROVE.lean) · [Tangle.lean](https://github.com/lp-bench/lp-bench/blob/936e0c03280192c57d6ece614363eb6987470efb/ProofBench/Mathlib_Problems/Combinatorics/SimpleGraph/Tangle.lean) · [QEDRank](https://github.com/lp-bench/QEDRank/tree/94930d8d9263ef7f05959de187ce8a4e65704fd6)

## Join the next investigation

One construction for Baker's graph gonality conjecture goes one chip over budget. Can you move a chip to the marked vertex while preserving a solution for every other target? [Explore the graph and the argument](https://app.huggingmath.com/theorems.html?lang=en&id=theorem-0743ae0151f2c44dcbe178b03a8b08ff)

# Why merging two search lists reverses the winner

Zero-dependency reproduction script for the `when-rank-fusion-flips` report. It compares four fusion rules—Reciprocal Rank Fusion (RRF), Min-Max sum, Z-score sum, and raw score sum—using exact rational tie checks and bounded exhaustive sweeps on synthetic fixtures.

## Prerequisites

- Node.js 22+ (tested on Node.js `v24.16.0`)
- No external packages required

## Run it

From the repository root:

```sh
node examples/when-rank-fusion-flips/run.mjs
node examples/when-rank-fusion-flips/run.mjs --json
node examples/when-rank-fusion-flips/run.mjs --check
node examples/when-rank-fusion-flips/run.mjs --fault
```

| Command | Behavior | Exit code |
| --- | --- | --- |
| `run.mjs` | Runs assertions, prints human-readable tables, counts, and prediction verdicts | `0` |
| `run.mjs --json` | Prints deterministic JSON with exact counts, denominators, and example scores | `0` |
| `run.mjs --check` | Asserts all invariants, BigInt-vs-float agreement, negative tests, and exact counts | `0` |
| `run.mjs --fault` | Demonstrates naive top-10 zero-fill reversing the pairwise order of a `#1`-only document vs `#10/#10` | `1` |

## Expected summary outputs

- **Experiment A (`N=5`, `5! = 120` permutations):** `k=1 -> k=60` produces `4/120` strict unique-winner flips, `6/120` tie-to-winner transitions, `1/120` different-tie transition, and `37/120` tie-broken full-order mismatches (`43/120` tie-group-aware). `k=10 -> k=60` and `k=60 -> k=1000` produce `0/120` differences. On `N=4` `[A,B,C,D]` vs `[B,C,D,A]`, `B` wins strictly for every `k`. Floating-point RRF matches exact `BigInt` rational RRF on `600/600` evaluations.
- **Experiment B (top-`M` truncation, `k=60, M=10`):** With missing scores set to `0`, `(1, absent)` (`0.016393`) loses to `(10, 10)` (`0.028571`) and to `90/90` `(rA, rB)` pairs in `2..10 × 1..10`. With padded missing scores `1/(k+M+1)` (`1/71`), `(1, absent)` (`0.030478`) beats `(10, 10)` and flips `45/90` pairs (exact symmetric crossover `r* = 5`).
- **Experiment C (BM25-like lexical spike on `d0`):** A `10×` spike expands the lexical span `13.8571×` (`7 -> 97`), compresses the normalized `#2 -> #3` gap from `0.2143` to `0.0155`, flips Min-Max full order on `8/8` grid profiles (`5/8` strict `#1` flips), and leaves RRF (`k=60`) unchanged (`0/8`).
- **Experiment D (score-margin blindness):** On `100` assumed-comparable 2-document profiles, RRF, Min-Max, and Z-score tie `100/100` while raw sum picks `X` on `93/100` (`Y=5`, ties=`2`). On `225` assumed-comparable 3-document profiles (`A: X >> Y > Z`, `B: Y > Z > X`), RRF (`k=60`) Min-Max and Z-score all pick `Y` on `225/225` while raw sum picks `X` on `225/225`.
- **Negative tests:** Identical lists yield `0/13` mismatches across all methods and `k` values; single-document, `std === 0`, duplicate-ID, and invalid-parameter checks all pass.

## Files

| File | Purpose |
| --- | --- |
| `fusion.mjs` | Zero-dependency exports for `rrfScores`, `rrfExactRationals`, `minMaxSum`, `zScoreSum`, `rawScoreSum`, `rankWithTies`, `rankExactRationals`, `compareTopOutcomes`, `ordersEqual`, and `permutations` |
| `run.mjs` | Reproducible CLI runner covering Experiments A–D, negative tests, prediction verdicts, `--json`, `--check`, and `--fault` |
| `README.md` | Usage, commands, expected summary outputs, and boundaries |

## Boundaries

- Synthetic fixtures only; no live search index or relevance judgments are benchmarked.
- Exact ties are tracked separately from strict unique-winner flips using `BigInt` rationals for RRF.
- When all scores in a retriever are identical, `minMaxSum` and `zScoreSum` assign `0` to every present document (`span === 0` / `std === 0`).

The rank-pair grid excludes rank 1 in list A because it is occupied by the solo document. Results compare two candidates, not the global top result; padding is a modeling choice, not a relevance guarantee. Score comparability is assumed, not empirically calibrated.

## Why

Quality work on powermoves is currently ad hoc: sessions re-derive measurements, try parameter changes without a fixed baseline, and can quietly relax a cap to turn a benchmark green. With no ground-truth 3D powermove mocap, the quality ceiling is measured self-consistency — seam, geometry, joint step, support force and friction demand — so the only honest way to climb is an autoresearch loop: a fixed harness that can fail, one editable surface, a keep/revert ledger, a bounded run budget, and every result written to disk so the next session reads instead of re-deriving.

## What Changes

- Formalize the **autoresearch loop** around the existing `scripts/benchmark_powermoves.py` and `data/mechanisms/benchmark-baseline.json`: a fixed harness (scorer, thresholds, metric definitions, baseline) and one declared editable surface per run (generator/retarget/support module or mechanism JSON), recorded in the run header.
- Make the benchmark **able to fail**: every metric has a numeric threshold and a trip case; a regression in any of the seven mechanisms, or a `NaN`/infinite value, exits non-zero and names the mechanism, metric and frame. Thresholds are frozen per harness version and may only change by a recorded baseline revision with justification — never to make a red run green.
- Add an **append-only run ledger** (`data/mechanisms/results.tsv` or equivalent) recording date, candidate description, per-mechanism metrics, verdict (`keep`/`revert`), and failure signature. Baseline JSON updates only on a `keep`.
- Add the **program file / run rules** in the repo (`z-docs` or change-local `program.md` style) stating the keep/revert rule, the fixed run command, the run budget, the no-gate-loosening rule, and the findings obligation: every run appends its measured numbers to `JOURNAL.md` and `LEARNING.md` (append-only; own lines only when other sessions share the file).
- **Seed the loop with the open questions already measured**: windmill support defects (fz min −943.8 at frame 134, mu 57.5 on 7.1 N at frame 106), 16 keys/rev cadence (32 keys blew seam 680 → 2504), TAU smoothing (25 vs 6, 40 overshoot), and the reference-retarget/signature path — each becomes a benchmarked candidate class with a trip case.

## Capabilities

### New Capabilities

- `autoresearch-loop`: fixed harness and frozen thresholds, failing scorer with named trips, one editable surface, keep/revert ledger, bounded deterministic run, and mandatory findings-on-disk.

### Modified Capabilities

(none)

## Impact

- **Scripts & data**: `scripts/benchmark_powermoves.py` (exit codes, named failure output, trip cases), `data/mechanisms/benchmark-baseline.json` (harness version, frozen thresholds), new append-only run ledger under `data/mechanisms/`.
- **Docs**: run rules (`program.md` or `z-docs/autoresearch.md`), `JOURNAL.md`, `LEARNING.md` entries with the measured numbers; every run cites the harness version and editable surface.
- **Tests**: `packages/bf/tests/test_benchmark.py` proving the scorer fails on an injected seam/friction/NaN regression and passes on the baseline; test that a threshold change without a baseline revision is refused.
- **Workflow**: each future quality change runs one bounded benchmarked candidate, keeps or reverts, and leaves the ledger entry — replacing ad-hoc parameter sweeps.

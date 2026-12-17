## Context

Karpathy's autoresearch pattern is a constrained hill climb: an immutable harness (`prepare.py`), one editable file (`train.py`), a `program.md` of rules, a `results.tsv` ledger, a keep/revert rule and a fixed per-run budget. Mapped to this repo:

| Role | This repo |
|---|---|
| Fixed harness | `scripts/benchmark_powermoves.py`, metric definitions and thresholds, `data/mechanisms/benchmark-baseline.json` |
| Editable surface | one declared module or mechanism JSON per run (e.g. `packages/bf/src/bf/rig.py`, `powermove.py`, `data/mechanisms/windmill.json`) |
| Program rules | `z-docs/autoresearch.md` (or change-local `program.md`) |
| Results ledger | append-only `data/mechanisms/results.tsv` |
| Run command | `PYTHONPATH=packages/bf/src python3 scripts/benchmark_powermoves.py` |

Measured baseline (harness state at sprint close, seam mm/s / joint_step mm per frame):

- airflare `144.78 / 86.58`, backspin `84.11 / 91.13`, flare `193.07 / 92.86`, halo `18.47 / 105.98`, headspin `120.17 / 89.20`, swipe `763.17 / 118.47`, windmill `680.16 / 97.67`; all surface `>= 0`, bone `0`, reach `0`.
- Seam budgets: default `500`, windmill `700`, swipe `800` mm/s; joint step `<= 120 mm/frame` at 1750 mm.

Known open defects that seed candidate runs: windmill `fz min -943.8 N` at frame 134 and `mu 57.5` on `7.1 N` at frame 106 (support dynamics change), 16 keys/rev cadence (32 keys/rev: seam `680 -> 2504`), `TAU` smoothing (`6` improved to `25`; `40` overshoots), and the reference-retarget/signature path.

```mermaid
flowchart TD
    A[Declare editable surface + harness version] --> B[Candidate change on that surface only]
    B --> C[Run fixed benchmark over 7 mechanisms]
    C --> D{All pass, no regression, finite?}
    D -->|No| E[revert + append ledger row + journal]
    D -->|Yes| F{Improves scored metric?}
    F -->|No| E
    F -->|Yes| G[keep + update baseline JSON + ledger + journal]
```

## Goals / Non-Goals

**Goals:**
- One command, one editable surface, a scorer that fails with named reasons, a keep/revert ledger.
- Thresholds frozen per harness version; a loosened cap without a baseline revision is refused.
- Every run writes numbers to disk (journal + learning log).
- Deterministic and bounded: same candidate → same verdict.

**Non-Goals:**
- No ML training loop and no GPUs: "training" is one candidate motion/tooling change scored by the existing benchmark.
- No new physics or gate semantics; support dynamics and reference retarget have their own changes.
- No automatic push or PR; publishing remains an owner gate.

## Decisions

1. **Harness version is a hash/version string in the baseline JSON.** It covers the scorer code, metric definitions and threshold table. A run records the harness version and the declared editable surface; the scorer checks that only files inside the surface changed (`git diff --name-only` against the run start), and that the baseline JSON was not hand-edited. Violation → fail with files named.
2. **Exit code is the verdict gate.** `0` = all mechanisms within thresholds and tolerances; `1` = any gate failed or refusal; output lists `mechanism metric measured threshold frame` lines. Add explicit trip tests (inject seam regression, friction regression, `NaN`) so the scorer's ability to fail is itself tested.
3. **No-regression is global.** A candidate is kept only if all seven mechanisms pass and none regresses beyond its recorded tolerance from baseline; otherwise the change is reverted in the same run. The ledger (`results.tsv`) is append-only with columns: date, harness_version, editable_surface, verdict, per-mechanism seam/step/surface/bone/reach/mu/fz, failure_signature.
4. **Run budget.** One run = one fixed benchmark invocation with a declared per-mechanism run cap (existing full suite ≈ 4 min) and no unbounded retries. An exhausted run records `incomplete` and no `keep`.
5. **Findings are part of the run.** `JOURNAL.md` append with numbers; `LEARNING.md` append-only block (topic/date/status, holes, evidence, foundations). Shared append-only files: inspect `git status` first, stage only own lines via `git add -p`, verify with `git show HEAD -- <file>`.

## Risks / Trade-offs

- [Self-consistency benchmark can be optimized into a degenerate motion] -> Keep human-visible checks in the loop (Studio screenshots / owner visual gate) and keep thresholds frozen; never optimize only a scalar without inspecting the motion.
- [Threshold loosening disguised as a "fix"] -> Versioned baseline + refusal of unrevisioned threshold changes; any revision carries a written justification and re-recorded measurements.
- [Candidate scope creep] -> One editable surface per run enforced by diff check; multi-file change is two runs.
- [Concurrent sessions editing shared docs] -> Own-lines-only staging and read-back; never `git add` an entire shared append-only file.
- [Benchmark runtime ~4 min per run] -> Accept as the per-run budget; candidates batched by editable surface, not by ad-hoc separate scripts.

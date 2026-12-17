## 1. Harness contract and baseline

- [ ] 1.1 Add `harness_version` to `data/mechanisms/benchmark-baseline.json` covering scorer code, metric definitions and thresholds; document what bumps it
- [ ] 1.2 Freeze threshold table in the baseline (seam default 500, windmill 700, swipe 800 mm/s; joint step 120 mm/frame at 1750 mm; bone 2 mm; surface −5 mm; reach 0; friction budget) with a refusal when a candidate weakens a threshold without a new version + justification
- [ ] 1.3 Accept a run header: declared editable surface; check `git diff --name-only` for edits outside the surface and fail naming the files
- [ ] 1.4 Refuse a hand-edited baseline without recorded ledger evidence

## 2. A scorer that can fail

- [ ] 2.1 Make `scripts/benchmark_powermoves.py` exit non-zero on any threshold breach, generation refusal, `NaN`/infinite metric, with lines `mechanism metric measured threshold frame`
- [ ] 2.2 Add tolerance check against baseline per mechanism; any regression beyond tolerance fails the run
- [ ] 2.3 Write `packages/bf/tests/test_benchmark.py`: baseline passes; injected seam regression fails with mechanism/frame named; injected friction regression fails; `NaN` metric fails; threshold weakening without revision fails
- [ ] 2.4 Verify exit codes on the real suite: baseline run exits 0 and reports all seven mechanisms

## 3. Keep/revert ledger and program rules

- [ ] 3.1 Create append-only `data/mechanisms/results.tsv` with header `date harness_version editable_surface verdict seam_mm_s step_mm surface_mm bone_mm reach mu_req fz_min failure_signature` (or per-mechanism rows)
- [ ] 3.2 Record `keep` only when all seven pass with no regression; update baseline JSON only on `keep`; `revert` leaves baseline unchanged
- [ ] 3.3 Write the run rules document (`z-docs/autoresearch.md` or change-local `program.md`): fixed command, budget, keep/revert, no gate loosening, findings obligation
- [ ] 3.4 Implement or script the run wrapper: capture git diff, harness version, surface, run benchmark, record ledger row, revert on failure

## 4. Bounded, deterministic runs

- [ ] 4.1 Fixed run command and seed; repeated run on the same candidate produces identical metrics and verdict
- [ ] 4.2 Declared per-run budget (~4 min full suite); budget exhaustion records `incomplete`, no `keep`
- [ ] 4.3 Test determinism: two runs of baseline produce identical metric rows

## 5. Findings on disk and seeding

- [ ] 5.1 Every run appends a `JOURNAL.md` entry citing harness version, editable surface, per-mechanism numbers and verdict
- [ ] 5.2 Every open question / settled fact goes to `LEARNING.md` (append-only block: date, topic, holes, evidence, foundations)
- [ ] 5.3 Store the measured baseline table (airflare 144.78/86.58, backspin 84.11/91.13, flare 193.07/92.86, halo 18.47/105.98, headspin 120.17/89.20, swipe 763.17/118.47, windmill 680.16/97.67; surface ≥ 0, bone 0, reach 0) in the rules doc
- [ ] 5.4 Seed candidate queue: windmill support defects (`fz -943.8` frame 134, `mu 57.5` on `7.1 N` frame 106), 16 keys/rev cadence, `TAU` smoothing, reference retarget/signature path
- [ ] 5.5 Shared append-only file handling: `git status` first, stage only own lines with `git add -p`, verify with `git show HEAD -- JOURNAL.md`

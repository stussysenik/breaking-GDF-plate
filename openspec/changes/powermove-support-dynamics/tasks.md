## 1. Baseline and contract

- [x] 1.1 Capture the pre-repair numbers for Windmill (frame 134 `fz min -943.8`, frame 106 `mu 57.5` on `fz 7.1`, pelvis `a_z` `-23 -> +43`, seam `680.16 / 97.67`) into the finding record before touching code
- [x] 1.2 Extend the solve record / contract types with `pulled_frames`, `repair_delta`, `mu_req_joint`, `mu_req_load_n`, `load_floor`, `excluded_load_contacts`
  - `rec["meta"]` carries `mu_req_joint`, `mu_req_load_n`, `load_floor_n`, `excluded_load_contacts`, `repair_delta_mm`, `repair_frames`, `repair_refusals` (2026-12-17)
- [x] 1.3 Add `load_floor` (default `1.0 N`) as a named constant with the reason it exists

## 2. Support repair inside contact windows

- [x] 2.1 Extend `rig.ballistic_repair` (or extract a supported-window path beside it at `rig.py:283`) to project frames with `sum(fz) < 0` inside active `pin`/`slip` intervals onto the zero-pull boundary (`a_z = -g`) with a bounded per-frame correction
  - landed as the sibling path `rig.project_support` (active-set QP on the solver's own Savgol rows), not as an extension of `ballistic_repair`
- [ ] 2.2 Re-run IK and contact resolution for repaired frames; leave free-flight frames untouched
  - implemented (`moves._build_move(pelvis_dz=...)` replays IK with planted targets; `_move_solution` re-resolves contacts), but unexercised: windmill refuses by cap before the replay runs, and no other mechanism has pulled frames
- [x] 2.3 Report per-frame repair delta and corrected frame count; refuse with a named reason if correction exceeds the cap
- [x] 2.4 Re-evaluate seam pose and seam velocity after repair; verify Windmill seam stays within the `700 mm/s` cap and all seven mechanisms keep their caps
  - after refusal windmill seam is unchanged (680.16 mm/s, step 97.67) and the harness reports no regression across all seven; the accepted-replay seam check is implemented in `_move_solution` but unexercised (see 2.2)
- [x] 2.5 Unit test: a synthetic profile with one negative-`fz` supported frame is repaired, the resulting `sum(fz)` is `>= 0`, and a contact-free frame is unchanged

## 3. Load-weighted friction demand

- [x] 3.1 Update `rig.tangential_friction` / `solve.py` aggregation: `mu_req = max_{load_i >= load_floor} |tangent_i| / load_i`, report `mu_req_frame`, `mu_req_joint`, `mu_req_load_n`, `excluded_load_contacts`
- [x] 3.2 Keep `total load <= 1e-9 -> mu = 0`; a sub-floor contact never contributes an unbounded ratio
- [x] 3.3 Unit test: a contact with `fz = 0.2 N` and another with `fz = 300 N` gives the 300 N contact's demand as `mu_req` and counts the 0.2 N contact as excluded
- [x] 3.4 Confirm the Gate 1 friction rule (`max_friction_req > friction` -> `slip`) and Gate 1 thresholds are unchanged

## 4. Declared contacts reach the solver

- [x] 4.1 Pass expanded mechanism `contact_intervals` and `extra_contacts` through `powermove.mechanism_to_move` into solve metadata
- [x] 4.2 Resolve declared intervals into `rig.contact_sets` by joint name and phase range (`pin`/`slip`); use them for supported-frame count and repair eligibility
- [x] 4.3 Report contradictions by joint and frame range when a declared interval never brings the joint within its radius
- [x] 4.4 Test: a declared chest/shoulder interval counts as support when the joint is within radius and is reported as absent otherwise

## 5. Windmill re-solve and re-derived tests

- [ ] 5.1 Re-solve Windmill (and the other six mechanisms) at 1750 mm, 70 kg; record `pulled_frames`, `fz min`, `mu_req` with load, `repair_delta`, seam
- [ ] 5.2 Re-derive `test_the_floor_decides_the_verdict_not_the_forces` and the `test_bf.py` slip assertion against measured motion: pass only when no pull and no `slip` reason survives; keep red if the motion does not earn it
- [ ] 5.3 If any mechanism cannot be repaired inside contact windows, name it, keep its failure visible, and record it in the journal rather than widening a gate

## 6. Benchmark, record, close-out

- [ ] 6.1 Re-baseline `data/mechanisms/benchmark-baseline.json` from measured repair results; new rows carry `mu_req`, `mu_req_load_n`, `pulled_frames`, `repair_delta`
- [ ] 6.2 Run full Python tests and studio checks; report the single known remaining red if any
- [ ] 6.3 Append the finding (numbers, rejected paths, remaining gap) to `JOURNAL.md` and `LEARNING.md`, staging only own lines of shared append-only files
- [ ] 6.4 Tick or mark the `mu/CoP` item in `openspec/changes/powermove-mechanism-modeler/tasks.md` as fixed or recorded known defect with evidence

## Why

Generated mechanisms currently ask the deck to pull the body down and to resist impossible friction: the four-revolution Windmill measures total vertical force down to `-943.8 N` at frame 134 (`a_z = -23 -> +43 m/s^2` at the four handoffs), and friction demand peaks at `mu = 57.5` on frame 106 — a `410 N` horizontal demand on a `7.1 N` normal load. Both are motion defects exposed by a correct solver: `tangential_friction` and the Gate 1 friction row are honest, and the red test `test_the_floor_decides_the_verdict_not_the_forces` is kept red on purpose. Threshold loosening is not a fix. Separately, `extra_contacts` in the mechanism JSON never reaches the solver because the contact set is geometric only (`rig.contact_sets`).

## What Changes

- Add **support repair** inside the solver: when a supported frame's required vertical acceleration is below `-g` (whole-body `sum(fz) < 0`), project the motion onto the ballistic support boundary inside the active contact window instead of letting the deck pull, re-solve IK and contacts, and report the per-frame repair delta. Covered frames only; free-flight frames stay untouched.
- Make the **zero-pull invariant** explicit: no supported frame may have `sum(fz) < 0`; `pulled_frames` must be `0` on every generated mechanism, and the solver reports the exact frame, active joints and required `a_z` when it is not.
- Make **friction demand load-weighted and legible**: `mu_req` is the maximum `|tangent_i| / load_i` over contacts that carry load above a declared floor (`load_floor`), the record carries `mu_req`, the frame, the joint, and `fz` at that frame together, and a near-zero normal share never produces an unbounded ratio. The Gate 1 friction row keeps its existing `max_friction_req > friction` rule; only the demand measurement changes.
- Resolve **declared mechanism contacts into the solver contact set**: `extra_contacts` and authored contact intervals reach `rig.contact_sets` with the same joint names, phases and modes, and unsupported-frame counting is measured against that resolved set. No silent metadata-only path.
- **Honest gates stay honest**: no Gate 1 threshold is widened; the target is motion that earns PASS. The re-derived tests (`test_the_floor_decides_the_verdict_not_the_forces`, `test_bf.py` slip assertion) pass only when the generated windmill shows neither pull nor slip; otherwise the failure stays visible and recorded with numbers.

## Capabilities

### New Capabilities

- `support-dynamics`: support repair inside contact windows, zero-pull invariant, load-weighted friction demand, declared contact resolution into the solver.

### Modified Capabilities

(none — `move-solver` and `gate-verdicts` rules stay as written; this change alters motion and demand measurement, not gate thresholds)

## Impact

- **Python core**: `packages/bf/src/bf/rig.py` (`ballistic_repair` extended to supported contact windows, `tangential_friction` gain load floor and companion load), `packages/bf/src/bf/solve.py` (`mu_req` aggregation, repair loop before gate numbers), `packages/bf/src/bf/powermove.py` (pass `extra_contacts` and contact schedule through the mechanism expansion), `packages/bf/src/bf/moves.py` (repair call sites inside contact intervals).
- **Mechanisms**: `data/mechanisms/windmill.json` and the six other mechanisms regenerate under the repaired solver; `extra_contacts` gains solver reach.
- **Benchmark**: `scripts/benchmark_powermoves.py` and `data/mechanisms/benchmark-baseline.json` re-baseline after repair with measured `mu_req`, `fz` min, `pulled_frames`, seam.
- **Tests**: `packages/bf/tests/test_bf.py` (`test_the_floor_decides_the_verdict_not_the_forces`, slip assertion, contact schedule tests), new support-dynamics unit tests.
- **Records & docs**: `JOURNAL.md`, `LEARNING.md` with the before/after numbers (fz min, mu peak, seam, pull count).

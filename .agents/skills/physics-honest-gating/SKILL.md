---
name: physics-honest-gating
description: Use when editing solver, contact forces, dynamic CoP, MuJoCo cross-checks, Gate 1 verdicts, or biomechanical ROM and clearance checks in breakfloor
---

# Physics-Honest Gating

## Overview

Never accept a tautological PASS or particle-only cross-check. Every Gate 1 verdict must test full rigid-body balance (`Σ F = m(a + g)` and `Σ r × F_3D = dH/dt`) on an articulated body.

## Hard Rules

| Area | Trap / Failure Mode | Mandatory Rule |
|---|---|---|
| CoP Gate | `cop_err_mm` in `solve.py` checks `distribute()`'s convex average of contacts (`≤ 0.15 mm` by construction), falsely passing `Six-step` (`340 mm`) and `Chair freeze` (`210 mm`). | Gate on `dcop_err_mm` (`rig.dynamic_cop`) over sustained loaded frames (`fz > 0.2 * BW`). Never substitute contact-mean `cop_err` for Newtonian moment balance. |
| MuJoCo Check | `mujoco_check.py` models one floating 50 mm sphere, checking `m(a + g) == m(a + g)` (`0%` residual). | Evaluate `mj_inverse` on the articulated 22-capsule MJCF (`qpos`, `qvel`, `qacc`) with segment inertia tensors and joint stops, reporting root residual and per-frame force agreement. |
| Hip ROM | `HINGES["hip"]` (`spine`, `hip`, `knee`) confuses wide straddle flares (`150–167°`) with hyperflexion and violates `move-solver` spec. | Measure hip flexion and abduction in the **pelvis coordinate frame**, never as an unsigned 3-point spine chord. |
| Trunk Clearance | `rig.trunk_clearance()` currently omits `l_hip`/`r_hip` from the excluded trunk set (`rig.py:978`), failing BRACE on `r_hip passes 2 mm from spine`. | Exclude pelvic joints (`l_hip`, `r_hip`) from limb-to-spine intrusion checks. Only test elbows, wrists, hands, knees, ankles, heels, toes. |
| Flight & Assist | Smoothing impulse edges or leaving `assist_pct > 0` hides non-physical forces. | Report takeoff/landing impulses explicitly (`unsupported_frames`, `pulled_frames`). Any `assist_pct > 0` MUST force Gate 1 `FAIL`. |
| Authored Moves | Hand-tuning `moves.py` splines to chase `PASS`. | Treat `moves.py` as synthetic fixtures; validate solver physics on real 3D breaking motion (`bf vision`). |

## Verification Gate

Run after any edit to `rig.py`, `solve.py`, `gates.py`, or `mujoco_check.py`:

```sh
python3 -m pytest packages/bf/tests -q
```

Also inspect per-move `dcop_err` and Gate 1 failure reasons via `bf solve` — verify zero false greens when `dcop_err > 10 mm`.

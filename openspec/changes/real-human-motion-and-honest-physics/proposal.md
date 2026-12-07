## Why

The workbench currently solves hand-typed splines (`bf/moves.py`) that fail physics, lifts real 2D breaking data (`bf/lift.py` on BRACE) at a benchmark score of `J = 18.91` (`95–98%` airborne frames, `684–1235 mm` snaps, `178°` elbows), cross-checks MuJoCo with a single floating sphere (`bf/mujoco_check.py`), and lets `Six-step` (`dcop_err = 340.1 mm`) and `Chair freeze` (`209.7 mm`) falsely pass Gate 1 by checking a convex average of contact positions instead of Newtonian dynamic CoP balance. Meanwhile, the prior OpenSpec change `real-powermove-physics-and-body` (`2026-11-29`, `0/23` tasks) ignores `bf.brace`/`bf.lift`/`bf.bench` and assumes uninstalled libraries (`mink`, `viser`, `dearpygui`, `opensim`, `smplx`).

## What Changes

- **Honest Newtonian gating (`bf/gates.py`, `bf/solve.py`, `bf/rig.py`)**: Enforce `dcop_err_mm` (`rig.dynamic_cop`) on loaded contact frames instead of the tautological `cop_err_mm`; exclude `l_hip`/`r_hip` from `trunk_clearance()` spine intrusion checks; replace the broken `spine-hip-knee` chord with pelvis-frame hip range reporting; reconcile `Makefile`/`scripts/*.sh` away from stale `/home/senik/` paths.
- **Articulated 22-capsule MuJoCo inverse & QP IK (`bf/mjcf.py`, `bf/physics_solve.py`, `bf/mujoco_check.py`)**: Replace the single floating sphere with an articulated 22-capsule humanoid on the 9-tile deck using already-installed `mujoco 4.0.1` + `scipy.optimize.lsq_linear` (no `mink`), computing segment inertia tensors, bounded `mj_jacSite` IK, full `mj_inverse` residuals, and 3D `(Fx, Fy, Fz)` contact wrenches closing `dH/dt = Σ r × F_3D`.
- **Real 3D human motion ingestion & two-stage 2D→3D lifting (`bf/vision.py`, `bf/lift.py`)**:
  - Support real 3D human breaking sequences (`AIST++` Break `.npz` / `CMU-85` `.bvh` and multi-view triangulated `motion-1`) as the primary physics validation baseline, with strict non-commercial licensing tags.
  - Replace stateless orthographic per-bone lifting in `bf/lift.py` with a two-stage pipeline for 2D `BRACE` keypoints: temporal 3D pose prior (`COCO-17 → H36M-17` via `torch` `MotionAGFormer`/`MotionBERT` adapter) followed by contact-constrained MuJoCo trajectory optimization for camera pitch, root translation, and stance pinning, measured on `bf bench`.
- **Legible single web workbench (`apps/web/index.html`, `bf/webexport.py`, `bf/record.py`)**: Fix the near-black `#17181a` mannequin albedo and add chest/facing orientation cues, render 3D tilted `(Fx, Fy, Fz)` reaction arrows when `shear` is present, and establish `apps/web` + `bf serve` as the single interactive workbench (superseding duplicate UI features in `bf/studio` and `real-powermove-physics-and-body`).

## Capabilities

### New Capabilities

- None — extends and repairs existing capabilities in `openspec/specs/` rather than creating overlapping specs.

### Modified Capabilities

- `gate-verdicts`: Require `dcop_err_mm <= threshold` on sustained loaded frames, keep `assist_pct > 0` disqualified, and enforce structural checks without `l_hip`/`r_hip` false positives in `trunk_clearance`.
- `move-solver`: Replace the single-sphere MuJoCo check with articulated 22-capsule `mj_inverse`, bounded `mj_jacSite` QP IK (no `mink`), 3D contact shear `(Fx, Fy, Fz)` closing `dH/dt`, and pelvis-frame hip cone reporting.
- `trial-record`: Add optional `shear (T, 9, 4, 2)`, `qpos (T, NQ)`, and `meta["physics"]` solver metadata while keeping v1 backward compatibility and license provenance intact.
- `vision-import`: Add real 3D mocap adapters (`.bvh` / `AIST++` joint trajectories), multi-view triangulated 3D capture path, and two-stage temporal + physics-constrained 2D→3D lifting for `bf brace` / `bf lift`.
- `web-viewer`: Render mid-graphite lit mannequin geometry with chest/facing indicator, tilted 3D `(Fx, Fy, Fz)` contact arrows, and `dcop_err` failure visibility.

## Impact

- **Python core (`packages/bf/src/bf/`)**: New `mjcf.py` and `physics_solve.py`; updates to `gates.py`, `rig.py`, `solve.py`, `mujoco_check.py`, `lift.py`, `vision.py`, `record.py`, `webexport.py`, `cli.py`.
- **Web workbench & build (`apps/web/index.html`, `Makefile`, `scripts/*.sh`)**: Mannequin shader/orientation fix, 3D reaction vectors, portable Python path resolution.
- **Specs & deprecation**: Supersedes unstarted `openspec/changes/real-powermove-physics-and-body/` (`2026-11-29`).
- **Dependencies**: Uses installed `mujoco 4.0.1`, `numpy 2.2.6`, `scipy 1.13.0`, `torch 2.7.1`, and dev-only `pandas`/`pyarrow`; zero mandatory `mink`, `opensim`, `viser`, `dearpygui`, or `smplx`.

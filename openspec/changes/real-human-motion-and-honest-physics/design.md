## Context

BREAKING (`packages/bf`, `apps/web`, `openspec/`) currently runs a kinematic-only 25-joint solver over hand-authored `Pose` splines (`bf/moves.py`) and a stateless orthographic 2D→3D keypoint lifter (`bf/lift.py`) evaluated on BRACE (`334,020` frames of COCO-17 broadcast keypoints). Empirical measurements on `HEAD` (`7d6d05a`) show five structural bottlenecks:

1. **Gate 1 CoP tautology (`bf/solve.py:279-285`, `bf/gates.py:80-81`)**: `cop_err_mm` validates the convex average of contact points returned by `distribute()` (`0.00–0.15 mm` by construction), while ignoring `dcop_err_mm` (`rig.dynamic_cop()`, where `M_xy = dH_xy/dt` requires the floor force to act). As a result, `Six-step` (`dcop_err = 340.1 mm`) and `Chair freeze` (`209.7 mm`) falsely report `PASS`.
2. **Single-sphere MuJoCo check (`bf/mujoco_check.py`)**: Cross-checks only a free 50 mm particle (`m(a + g) == m(a + g)`, `0.0000%` residual), validating zero joint limits, segment inertia tensors, or contact wrenches.
3. **Broken ROM / clearance guards (`bf/rig.py:867, 979`)**: `HINGES["hip"]` gates a rigid `("spine", "{s}_hip", "{s}_knee")` chord (`0–150°`), contradicting `move-solver` spec and failing straddle flares (`150.7–166.5°`). `trunk_clearance()` fails to exclude `l_hip`/`r_hip`, causing BRACE segments to fail on `"r_hip passes 2 mm from the spine"`.
4. **Stateless orthographic 2D→3D lifting (`bf/lift.py`)**: Scores `J = 18.908` on `bf brace bench brace_2013.parquet --spike 5` (`502/527`, `994/1012`, `703/725` unsupported frames; `684–1235 mm` snaps; `177.6–178.2°` elbow/knee flips) because it ignores broadcast camera pitch/zoom, subtracts `pelvis.y`, picks `±dy` greedily per bone, and sets `z = 0` at global `min(z)`.
5. **Unlit silhouette & stale tooling**: `apps/web/index.html:318-319` renders the mannequin in `#17181a` ink albedo, hiding chest/back orientation; `Makefile`/`scripts/*.sh` point at `/home/senik/...`; `openspec/changes/real-powermove-physics-and-body/` (`2026-11-29`, `0/23` done) assumes uninstalled packages (`mink`, `viser`, `dearpygui`, `opensim`, `smplx`).

## Goals / Non-Goals

**Goals:**
- Gate 1 honesty: enforce `dcop_err_mm` on loaded contact frames, exclude `l_hip`/`r_hip` from `trunk_clearance()`, and report pelvis-frame hip cones instead of the `spine-hip-knee` chord.
- Articulated MuJoCo core: build `bf/mjcf.py` (22-capsule humanoid + 9-tile deck) and `bf/physics_solve.py` (bounded `mj_jacSite` + `scipy.optimize.lsq_linear` QP IK, articulated `mj_inverse`, and 3D `(Fx, Fy, Fz)` contact wrench split closing `dH/dt = Σ r × F_3D`) using installed `mujoco 4.0.1` and `scipy 1.13.0`.
- Real human motion pipeline:
  - Ingest calibrated 3D human breaking data (`AIST++` Break `.npz`, `CMU-85` `.bvh`, or 3-camera `motion-1`) via `bf vision` for zero-ambiguity physics validation.
  - Replace `bf/lift.py`'s orthographic trigonometry with a two-stage 2D→3D pipeline for BRACE (`MotionAGFormer`/`MotionBERT` temporal 3D prior via `torch 2.7.1` → contact-constrained MuJoCo trajectory optimizer), measured on `bf bench`.
- Single legible UI (`apps/web` + `bf serve`): fix `#17181a` mannequin albedo and add chest/facing cues + 3D reaction arrows, and fix stale macOS dev scripts.

**Non-Goals:**
- Hand-tuning synthetic `bf/moves.py` splines to fake passing powermoves.
- Installing `mink`, `viser`, `dearpygui`, `opensim`, `casadi`, `smplx`, or `mujoco_mjx` RL (`PULSE`/`MaskedMimic`).
- Duplicating new web authoring/visualization features inside `bf/studio` (`imgui-bundle`/`moderngl`).
- Claiming Gate 2 (muscle optimization) or Gate 3 (normative breaking force cohort) — both remain `UNRUN`.

## Decisions

### 1. Gate 1 Dynamic CoP Enforcement & Anatomical Guards
- **Decision:** Add `MAX_DCOP_ERR_MM` check in `bf/gates.py` across sustained loaded contact frames (`fz > 0.2 * BW`, excluding brief `< 2`-frame impact spikes where contact set changes), while keeping `cop_err_mm` solely as a discretization diagnostic. Exclude `("l_hip", "r_hip")` from `trunk_clearance()` spine distance checks. Move hip measurement to pelvis-local spherical coordinates (reported in `meta["rom"]`, not gated by `spine-hip-knee` chord).
- **Rationale:** Stops false Gate 1 `PASS` on tipping trials (`Six-step 340.1 mm`, `Chair freeze 209.7 mm`) and false BRACE trunk-intrusion failures (`r_hip 2 mm`).
- *Alternative rejected:* Tuning `distribute()` weights to match `dcop` — impossible whenever `dcop` lies outside the contact convex hull.

### 2. Articulated 22-Capsule MJCF + Native `mj_jacSite` QP IK (No `mink`)
- **Decision:** Build `bf/mjcf.py` parameterized by `(height_mm, mass_kg, friction)` with exact capsule contact radii (`hand 22`, `elbow 34`, `shoulder 55`, `thorax_back 95`, `head 95`, `foot_sole 25 mm`) and segment inertia tensors. Solve bounded IK via ~80 LOC damped Gauss-Newton (`mujoco.mj_jacSite` + `scipy.optimize.lsq_linear` with joint limits and floor/trunk constraints) and evaluate `mj_inverse` on the full `qpos(t)` trajectory in `bf/mujoco_check.py`.
- **Rationale:** Matches MuJoCo's exact geometry, contacts, and inertia on Apple M1 Max (`mujoco 4.0.1`) with zero external dependencies (`mink` rejected).

### 3. Data Ladder & Two-Stage 2D → 3D Lifting (`bf/vision.py`, `bf/lift.py`)
- **Decision:** Separate real 3D ground truth (`AIST++` / `CMU-85` / 3-view `motion-1`) from monocular 2D lifting (`BRACE` COCO-17):
  - `bf vision`: accept `.npz`/`.bvh` 3D skeletons, align floor plane, scale stature, and project onto the 22-capsule MJCF via bounded `mj_jacSite` IK + 3D wrench solve, carrying provenance and non-commercial license tags.
  - `bf lift`: Stage 1 (`torch 2.7.1` MPS/CPU temporal `COCO-17 → H36M-17` 3D lifter such as `MotionAGFormer`/`MotionBERT` adapter with clean deterministic fallback if weights are absent) removes depth-sign flips; Stage 2 solves per-sequence camera pitch/scale + global `pelvis(t)` + stance contact pinning (`v_contact ≈ 0`, `z_surface = 0`) + ballistic flight (`z'' = -g`) against MuJoCo constraints.
- **Rationale:** Stateless per-bone trigonometry cannot invert moving broadcast cameras (`J = 18.91`). Real 3D mocap validates physics independently while the two-stage lifter steadily reduces `bf bench` `J`.

### 4. Single Workbench Surface (`apps/web`)
- **Decision:** Upgrade `apps/web/index.html` `skinMat` from `#17181a` to shaded mid-graphite (`#4c5056`) with a sternum front marker and 3D `(Fx, Fy, Fz)` reaction vectors (`shear`). Freeze `bf/studio` (`imgui-bundle`/`moderngl`) as inspect-only.
- **Rationale:** One UI eliminates two-renderer drift (`real-powermove-physics-and-body` duplicated every feature across Three.js and ModernGL).

## Risks / Trade-offs

- **External model weights (`MotionAGFormer` / `MotionBERT`) not yet downloaded** → Keep the temporal lifter interface modular behind an explicit checkpoint path check (same honest refusal/fallback pattern as `GVHMR` in `bf/vision.py`) and benchmark Stage 2 physics trajectory optimization immediately on `AIST++` / synthetic projections.
- **Non-commercial licenses on `BRACE` (`S-Lab 1.0`) and `AIST++` / `SMPL`** → Enforce strict quarantine: dev-only inspection and research benchmarks; `apps/web/records.json` ships only project-owned or cleared records (`docs/LICENSING.md`).
- **Breaking existing Gate 1 `PASS` on `Six-step` and `Chair freeze`** → Expected and required: truthful `FAIL` with `dcop_err` reason is better than a silent `340 mm` tautology.

## Migration Plan

1. Fix `gates.py`, `rig.py`, `Makefile`, and `scripts/*.sh` (Phase 0) and update unit tests so false greens turn honestly red.
2. Add `bf/mjcf.py`, `bf/physics_solve.py`, and upgrade `bf/mujoco_check.py` + `bf/vision.py` `.npz`/`.bvh` 3D ingestion (Phases 1–2).
3. Upgrade `bf/lift.py` to two-stage temporal + contact-constrained trajectory optimization and measure `J` reduction on `bf bench` (Phase 3).
4. Fix `apps/web/index.html` mannequin shading/orientation + 3D force arrows (Phase 4), archive/retire stale `real-powermove-physics-and-body`, and validate `openspec validate --all --strict`.

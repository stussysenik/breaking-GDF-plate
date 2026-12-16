# Ruling Principles — BREAKFLOOR

Architectural and scientific laws for turning real human breaking motion into Newtonian floor physics. Supersedes exploratory notes in `IDEA*.md` and stale dependency lists in `z-docs/ONBOARDING.md`.

## 1. Real Human Motion Over Hand-Typed Keyframes

- **The data hierarchy is strict:**
  1. **Calibrated 3D optical/multi-view mocap** (`AIST++` Break at `60 fps`, `CMU Subject 85` at `120 Hz`, `BioCV` 2024) — ground-truth 3D validation set for solver physics without monocular depth error.
  2. **3-camera calibrated RGB-D** (`docs/blueprint/DESIGN.md`, 3× iPhones with known `K, R, t` + optical LED cue) — hardware capture path; multi-view triangulation removes single-camera depth ambiguity geometrically.
  3. **Monocular RGB video via Gravity-View HMR** (`GVHMR`, SIGGRAPH Asia 2024) — valid only when raw video frames exist; gravity-view coordinates prevent autoregressive drift during inversions.
  4. **2D keypoint lifting (`BRACE` COCO-17)** — development prior only; NEVER treated as ground-truth 3D until passed through a learned temporal 3D lifter plus physics-constrained trajectory optimization.
  5. **Hand-authored `Pose` splines (`bf/moves.py`)** — synthetic test fixtures only. Do NOT spend engineering cycles hand-tuning spline tables to mimic real powermoves.

## 2. The 2D → 3D Lifting Laws

Monocular 2D pixel keypoints (`BRACE`: `334,020` frames across `1,352` segments of COCO-17 at `25–30 fps`, no raw video or camera `K/R/t`) cannot be solved with stateless bone trigonometry (`bf/lift.py`).

- **Ban orthographic per-bone depth lifting (`dy = ±sqrt(L² - d²)`):**
  - Moving/zooming broadcast cameras turn depth travel into fake vertical drift (`~400 mm` in `JOURNAL.md:324`).
  - Independent `±dy` sign flips cause `178°` joint inversions and `684–1235 mm` single-frame snaps.
  - Subtracting `pelvis.y` every frame destroys horizontal momentum (`a_xy`) and angular momentum (`dH/dt`).
  - Setting floor height to `min(z)` over the whole clip turns perspective drift into `95–98%` airborne unsupported frames.
- **Mandate a two-stage 2D → 3D pipeline when only 2D keypoints exist:**
  1. **Learned temporal pose prior (`torch` MPS/CPU):** Convert `COCO-17 → H36M-17` over sliding temporal windows (`81–243` frames) using a spatio-temporal transformer/GCN lifter (`MotionAGFormer` or `MotionBERT`) to resolve root-relative 3D joint geometry and eliminate `±dy` flips.
  2. **Contact-constrained MuJoCo trajectory optimization:** Jointly estimate floor plane tilt, global pelvis trajectory `(x, y, z)(t)`, and binary contact intervals (`v_contact < threshold`, `z_surface < tol`) against the 22-capsule MuJoCo body, enforcing zero-slip contact pinning and ballistic gravity (`z'' = -9.81 m/s²`) in flight.
- **Refuse unidentifiable geometry:** Single-view scale is unidentifiable without known stature or deck markers; always state priors explicitly and never guess yaw from a line of contacts (`bf/vision.py`).

## 3. Honest Newtonian Physics & Gating

- **Ban tautological Gate 1 checks:** `cop_err_mm` currently measures a convex average of contact positions (`distribute()`), which is inside the hull by construction (`0.00–0.15 mm`). Gate 1 MUST enforce `dcop_err_mm <= threshold` (`rig.dynamic_cop` from `Σ r × F = dH/dt`) on loaded frames so tipping trajectories (`Six-step 340.1 mm`, `Chair freeze 209.7 mm`) cannot falsely `PASS`.
- **Ban particle-check theater:** `bf/mujoco_check.py` simulates one floating 50 mm sphere, verifying only `m(a + g) == m(a + g)`. Replace it with an articulated **22-capsule MJCF** running `mj_inverse` and bounded `mj_jacSite` QP IK so segment inertia (`I_seg · ω_seg`), joint torques, and 3D contact wrenches `(Fx, Fy, Fz)` are genuinely tested.
- **Measure anatomy in anatomical frames:**
  - Never gate hips with a 3-point chord `("spine", "{s}_hip", "{s}_knee")` that fails straddle flares (`150.7–166.5°`). Measure hip flexion/abduction in the **pelvis frame** (matching `openspec/specs/move-solver/spec.md` or explicit pelvis-cone limits).
  - Never test `l_hip`/`r_hip` against the pelvis-to-neck chord in `trunk_clearance()` (`bf/rig.py:979` currently flags `r_hip` `2 mm` from spine on BRACE).
- **Never mask physics errors with cosmetic post-hoc shifts:** Do not smooth away takeoff/landing impulses or add silent `assist_pct > 0` stabilizing forces without marking Gate 1 `FAIL`.
- **Gate 2 & Gate 3 stay `UNRUN`:** No muscle solver (`OpenSim Moco`) and no normative breaking force-plate dataset exist in the repo. Never promote simulation to human validation.

## 4. Opinionated Stack & Dependency Discipline (Apple M1 Max, 32 GB)

Verified runtime ground truth on this machine (`arm64`, Python `3.12.1`):

| Tool / Library | Status | Verdict | Opinionated Rule |
|---|---|---|---|
| `numpy 2.2.6`, `scipy 1.13.0` | Installed | **KEEP** | Core array math, Savitzky-Golay differentiation, `lsq_linear` bounded QP IK / wrench split |
| `mujoco 4.0.1` | Installed | **KEEP (Core)** | Single source of truth for articulated 22-capsule kinematics (`mj_jacSite`), `mj_inverse`, and `500 Hz` `mj_step` |
| `torch 2.7.1` | Installed | **KEEP (2D→3D)** | Use for `MotionAGFormer`/`MotionBERT` inference on `mps`/CPU (`2D→3D` prior) and later `BreakForceNet` |
| `jax 0.7.0` | Installed | **DEFER** | Keep optional; do not require `mujoco_mjx` until kinematic retargeting + trajectory optimization pass Gate 1 |
| `cv2 4.12`, `mediapipe 0.10.14` | Installed | **CAMERA ONLY** | Use for checkerboard/LED calibration and upright 2D cues; NEVER trust MediaPipe 3D on inverted breaking |
| `pandas 2.3`, `pyarrow 26` | Installed | **DEV ONLY** | Quarantined to `bf brace` (`S-Lab 1.0` non-commercial dev oracle) |
| `apps/web` + `bf serve` | Active | **SINGLE UI** | One interactive Three.js workbench. Upgrade mannequin albedo + directional contrast (fix `#17181a` ink silhouette) |
| `imgui_bundle`, `moderngl` | Installed | **FREEZE** | Do not duplicate web editor features in `bf/studio`; keep headless/inspect-only or retire after web parity |
| `mink` | Not installed | **BAN** | Unnecessary wrapper; `mujoco.mj_jacSite` + `scipy.optimize.lsq_linear` solves bounded IK in ~80 LOC |
| `viser`, `dearpygui` | Not installed | **BAN** | Redundant UI frameworks; `apps/web` already owns the 3D DAW workbench |
| `opensim`, `casadi` | Not installed | **BAN FOR NOW** | Gate 2 stays `UNRUN` until real 3D force+mocap cohorts exist; avoid heavy C++ build coupling prematurely |
| `smplx`, `pyrender`, `trimesh` | Not installed | **OPTIONAL ADAPTER** | Weights are licence-gated; physics and rendering run on the 22-capsule MJCF with zero external `.pkl` dependency |
| `PULSE` / `MaskedMimic` RL | Not installed | **BAN FOR NOW** | Premature until data, retargeting, and inverse contact mechanics are closed-loop verified |

## 5. Licensing, Provenance & Repo Hygiene

- **Strict non-commercial quarantine:** `BRACE` (`S-Lab 1.0`) and `AIST++` / `SMPL` (academic/non-commercial without separate commercial agreements) MUST NEVER be baked into `apps/web/records.json` or distributed binaries (`z-docs/LICENSING.md`).
- **One path convention:** Remove stale Linux paths (`/home/senik/.local/aider-venv/...`) from `Makefile`, `scripts/*.sh`, and `README.md`; resolve dynamically via `python3` / `uv` / active `VIRTUAL_ENV`.
- **No speculative OpenSpec drift:** Keep a single active OpenSpec change matching actual work; do not patch solver rules in code without updating specs and tests together.

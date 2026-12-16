# Directions & Bottleneck Audit — Steering Toward Real Human Motion

Evidence-grounded diagnosis of why BREAKFLOOR currently fails on real breaking motion (`BRACE`, `bf vision`) and authored powermoves (`Flare`, `Windmill`, `Airflare`), and the 4-phase engineering direction to fix it.

## 1. Empirical Diagnosis: What Is Broken Right Now

Audited `2026-12-07` against repository `HEAD` (`7d6d05a`), uncommitted `bf/moves.py`, `apps/web/index.html`, and local BRACE `brace_2013.parquet` (`334,020` total frames across 6 shards in `/Users/s3nik/Desktop/breaking-lab/data/keypoints/`).

### A. BRACE 2D → 3D Lifting (`bf bench`, `J = 18.908310`)

Running `python3 -m bf brace bench brace_2013.parquet --spike 5` fails every segment on Gate 1:

| Segment | Frames | Bone err | Worst snap | Unsupported | `mu_req` | `dcop_err` | Trunk min |
|---|---:|---:|---:|---:|---:|---:|---:|
| `toprock` (`U98V5ky0RBk_98-624`) | 527 | 11.0 mm | 684 mm | 502 / 527 | 1.43 | 531.6 mm | 2.0 mm (`r_hip`) |
| `footwork` (`U98V5ky0RBk_632-1643`) | 1012 | 10.1 mm | 1235 mm | 994 / 1012 | 0.21 | 938.4 mm | 4.8 mm (`r_hip`) |
| `powermove` (`J81VYjZvg80_5674-6398`) | 725 | 10.9 mm | 1030 mm | 703 / 725 | 0.33 | 432.8 mm | 7.8 mm (`l_shoulder`) |

**Five coupled causes:**
1. **Broadcast camera perspective treated as orthographic wall (`bf/lift.py:288-291`):** Camera zoom, pitch, and panning turn depth travel into ~400 mm vertical drift, causing `min(z)` floor alignment (`lift.py:330`) to leave `95–98%` of frames airborne.
2. **Root depth collapsed (`lift.py:309`):** Subtracting `pelvis.y` every frame erases forward/backward translation and inertial momentum.
3. **Combinatorial depth-sign ambiguity (`lift.py:213`):** Greedy per-bone `±dy` sign choice flips limbs near `dy ≈ 0`, creating `177.6–178.2°` elbow/knee snaps (`684–1235 mm/frame`).
4. **COCO-17 skeletal mismatch (`bf/brace.py`):** Missing pelvis, spine, chest, neck, heels, and toes force a 25-joint projection to hallucinate missing anatomy.
5. **Bug in `trunk_clearance()` (`bf/rig.py:979`):** `l_hip` and `r_hip` are NOT excluded from the pelvis-to-neck limb test, falsely flagging `r_hip passes 2 mm from the spine` on BRACE segments.

### B. Authored Powermoves & Gate 1 Tautology (`bf.solve` on `HEAD`)

| Move | Status | Peak BW | `mu_req` | `dcop_err` | Real fault / discrepancy |
|---|---|---:|---:|---:|---|
| `Toprock` | `PASS` | 0.14 | 0.14 | 9.6 mm | Upright baseline only |
| `Drop` | `FAIL` | 0.21 | 0.99 | 1206.4 mm | `3` pulled frames (dives > `g`); extreme `dcop_err` |
| `Six-step` | **`PASS` (FALSE)** | 0.38 | 0.71 | **340.1 mm** | Gate 1 ignores `dcop_err`; tipping moment un balanced |
| `Chair freeze` | **`PASS` (FALSE)** | 0.22 | 0.25 | **209.7 mm** | Gate 1 ignores `dcop_err` |
| `Windmill` | `FAIL` | 0.51 | 0.72 | 270.8 mm | `roll=0.0` everywhere (no back roll); `l_hip 166.5° > 150°` |
| `Flare` | `FAIL` | 0.52 | 0.40 | 243.0 mm | `2.0 s` slow tempo; fixed pelvis `(0,0,400)`; `l_heel` 14 mm from spine; `l_hip 150.7°` |
| `Airflare` | `FAIL` | 1.26 | 0.23 | 247.1 mm | `20` unsupported takeoff/landing frames; `l_hip 151.2°`; `r_elbow 10 mm` |
| `Combo` | `FAIL` | 1.25 | 1.07 | 441.2 mm | `snap 131.8 mm`; `40` unsupported; `l_knee 160.1°`; `r_elbow 10 mm` |

**Why Gate 1 falsely passes `Six-step` and `Chair freeze`:**
`solve.py:279-285` computes `cop_req` as a convex weighted mean of contact positions (`distribute()`), so `cop_err_mm` (`<= 0.15 mm`) is true by convexity. Meanwhile `dcop_err_mm` (from `rig.dynamic_cop()`, where `M_xy = dH_xy/dt` requires the force to act) is `209.7–441.2 mm` outside the support polygon and is **never checked in `gates.py`**.

### C. Why the Workbench Screenshot Looks Wrong (`Flare`, Frame 42)

- **Flat black silhouette (`apps/web/index.html:318-319`):** `skinMat` sets `color: color('--ink')` (`#17181a`), absorbing ~91% of light even under `HemisphereLight` + `DirectionalLight`, hiding chest vs. dorsal orientation and shoulder/hip twist.
- **Extreme `Trial peak 40.55 m/s` & `base outside 262 mm`:** Earlier `two_bone_ik` pole-flip discontinuities produced `40+ m/s` knee snaps, while `Flare`'s static pelvis `(0, 0, 400)` leaves the dynamic CoP `243–262 mm` outside the planted hand.

### D. Spec, Build, and Toolchain Drift

- **OpenSpec drift:** `openspec/changes/real-powermove-physics-and-body/` (`2026-11-29`, `0/23` done) ignores `bf.brace`, `bf.lift`, `bf.bench`, `dcop_err`, and `AIST++` 3D ingestion while coupling 23 tasks across two separate renderers (`Three.js` + `ModernGL`).
- **Stale Linux paths:** `Makefile` and `scripts/*.sh` prepend `/home/senik/.local/aider-venv/...` on macOS.
- **Uninstalled wishlist dependencies:** `mink`, `viser`, `dearpygui`, `opensim`, `casadi`, `smplx`, `mujoco_mjx` are absent; `mujoco 4.0.1`, `torch 2.7.1`, `numpy`, `scipy`, `cv2`, `mediapipe` are present.

---

## 2. Research-Driven Directions (4 Ordered Phases)

### Phase 0 — Truth & Hygiene (Fix False Greens First)
1. **Enforce `dcop_err_mm` in `gates.py`** on sustained loaded contact frames (`Fz > 0.2 BW`), eliminating false Gate 1 passes on tipping motions (`Six-step`, `Chair freeze`).
2. **Fix `rig.py` structural bugs:** Exclude `l_hip`/`r_hip` from `trunk_clearance()`, and reconcile hip ROM (`openspec/specs/move-solver/spec.md`: pelvis-frame cone instead of `spine-hip-knee` chord).
3. **Fix macOS tooling:** Remove `/home/senik/...` from `Makefile` and `scripts/*.sh`; supersede stale `real-powermove-physics-and-body` OpenSpec change.

### Phase 1 — Real 3D Human Motion Baseline (`AIST++` Break & `CMU-85`)
Before fighting monocular 2D→3D ambiguity, verify the solver on **real human 3D breaking kinematics**:
1. Add a lightweight `.npz`/`.bvh` adapter in `bf/vision.py` (no `smplx` package required if joint positions are extracted or mapped via standard 24-joint SMPL/BVH bone topology) for `AIST++` Break (`60 fps` multi-view triangulated 3D) and `CMU Subject 85` (`120 Hz` optical mocap).
2. Enforce strict non-commercial provenance tags in `motion-1` metadata (`AIST++` / `BRACE` quarantined from `apps/web/records.json`).

### Phase 2 — Articulated 22-Capsule MJCF & 3D Wrench Solver
Replace the `bf/mujoco_check.py` single-sphere theater with real rigid-body mechanics using **already-installed `mujoco 4.0.1` + `scipy`**:
1. **`bf/mjcf.py`:** Parametric 22-capsule humanoid with surface radii (`hand 22`, `elbow 34`, `shoulder 55`, `thorax_back 95`, `head 95`, `foot_sole 25 mm`), segment inertia tensors, and 9-tile deck (`904×904 mm`).
2. **`bf/physics_solve.py`:** Bounded damped QP Jacobian IK (`mujoco.mj_jacSite` + `scipy.optimize.lsq_linear` — no `mink`) plus per-frame 3D wrench split `(Fx, Fy, Fz)` closing `Σ F = m(a + g)` AND `dH/dt = Σ r × F_3D` across all 36 deck cells.
3. **Ballistic flight + contact verification:** Solve `mj_inverse` on the full articulated `qpos(t)` rather than a floating particle.

### Phase 3 — Accurate 2D → 3D Real-World Data Pipeline
Two distinct paths, never conflated:
1. **BRACE 2D Keypoints (`COCO-17 → 3D`):**
   - Stage 1: Temporal 3D lifting (`MotionAGFormer` / `MotionBERT` via `torch 2.7.1` on M1 `mps`/CPU, mapping `COCO-17 → H36M-17` over 81–243 frames) to eliminate `±dy` flips and `178°` snaps.
   - Stage 2: Contact-constrained MuJoCo trajectory optimization (`z_surface` pinning, camera pitch + floor alignment, root `pelvis(t)` + ballistic parabola optimization), measured by driving `bf bench` score `J` down from `18.91`.
2. **BREAKFLOOR Hardware Capture (3× Calibrated iPhones):**
   - Calibrated multi-view RGB triangulation using known `(K, R, t)` + LED cue sync (`docs/blueprint/DESIGN.md`) → direct 3D points into `bf/physics_solve.py` (bypassing monocular depth ambiguity entirely).
   - Single-phone video fallback: `GVHMR` offline on capture machine → `motion-1` JSON into `bf vision`.

### Phase 4 — Single Legible Workbench (`apps/web`)
1. **Fix silhouette legibility in `apps/web/index.html`:** Replace `#17181a` ink albedo on `skinMat` with mid-graphite (`#4c5056`) + subtle chest sternum/facing cue so body roll and orientation read clearly at a glance.
2. **Display 3D wrenches & `dcop` honesty:** Draw tilted `(Fx, Fy, Fz)` contact arrows and clearly separate `dynamic CoP` failure vs contact polygon.
3. **Retire duplicate editing UI:** Keep `apps/web` + `bf serve` as the single interactive workbench; freeze `bf/studio` to diagnostic inspection or deprecate it.

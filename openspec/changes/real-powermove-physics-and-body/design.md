## Context

### Observed State in `packages/bf/` and `apps/web/`
Today, `bf` solves authored moves (`Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, `Airflare`) through a kinematic-only 25-joint pipeline:
1. `bf/moves.py` samples 21 channels (`pelvis xyz`, `tilt`, `yaw`, and four `(x, y, z, blend)` targets) via C1 Catmull-Rom / Fritsch-Carlson splines.
2. `bf/rig.py` places a completely rigid 5-joint trunk (`pelvis → spine → chest → neck → head`) rotated by only two Euler angles `Rz(yaw) @ Rx(-tilt)`, then solves elbows and knees independently with analytic `two_bone_ik` and parallel-transport poles.
3. `bf/mujoco_check.py` builds a single floating 50 mm sphere with `contype="0"` and calls `mj_inverse` on the COM alone — no humanoid skeleton, no joints, no floor contact.
4. `bf/solve.py` checks only six end-effector points (`l_hand`, `r_hand`, `l_heel`, `l_toe`, `r_heel`, `r_toe`) at `z < 12 mm`, splits vertical `Fz = m(a_z + 9.81)` across tiles, and estimates minimal tangential friction (`mu_req`) without feeding horizontal reaction back into `dH/dt = Σ r × F`.
5. `apps/web/index.html` and `bf/studio/viewport.py` draw thin `LineSegments` bones and `14 px` points.

### Why Current Powermoves Look Broken (Measured Baseline)
Running `bf.solve` on the current working tree reveals five coupled root causes:
- **No roll or spinal articulation**: `Windmill` cannot roll onto a shoulder or across the upper back because `rig.rotation` has no `roll`, `spine_pitch`, or `spine_twist`. The trunk stays hovering face-down at `pelvis z = 296–300 mm` for `2.4 s`.
- **Wrong tempo & zero ballistic dynamics**: Real powermoves execute in `~0.75–0.90 s` per revolution (`65–80 RPM`), generating centrifugal inertia and true ballistic air time. At `2.0–2.4 s`, `Windmill` (69 unsupported frames), `Flare` (59 unsupported frames), and `Airflare` (45 unsupported frames) levitate with `a_z ≈ 0` while both hands leave the floor.
- **World-space leg authoring + hanging-arm bug**: `Flare` and `Windmill` author leg XYZ in fixed world space while `yaw` turns `0→360°`, folding `l_hip` to `155.2–163.2°`. Unplanted arms fall back to `[±0.10, 0, -(upper+forearm)]` inside body frame, dragging elbows through the ribcage (`trunk_min_mm = 4.3 mm` in `Flare`, `14.0 mm` in `Airflare`, `23.5 mm` in `Windmill`).
- **Point-only contact model**: Shoulders, upper back, forearms/elbows, and head are omitted from `CONTACTS`, and zero capsule thickness is modeled (`z = 0` vs skin surface offset).
- **Spec vs working-tree drift**: Uncommitted edits in `rig.py`, `gates.py`, `solve.py`, `record.py`, and `test_bf.py` added `hip` (`0–150°` gated), `bone_lengths`, `trunk_clearance`, and `mu_req`, contradicting `openspec/specs/move-solver/spec.md` ("Hips MUST NOT be gated").

## Goals / Non-Goals

**Goals:**
- Make `Windmill`, `Flare`, and `Airflare` look unmistakably like real breaking powermoves (real roll/straddle/whip silhouettes, realistic `0.75–0.90 s` revolution cadence, smooth weight transfer, true parabolic flight in `Airflare`) AND pass Gate 1 honestly at `assist = 0%`, `μ = 1.2`, `1750 mm / 70 kg`.
- Build an articulated 22-capsule MuJoCo MJCF mannequin (`bf/mjcf.py`) on the 9-tile Coulomb-friction deck (`904×904 mm`, `300 mm` pitch), driven by bounded MuJoCo Jacobian IK + physics projection (`bf/physics_solve.py`), using only packages already installed (`mujoco 4.0.1`, `numpy`, `scipy`).
- Provide both **Projected Inverse-Dynamics** (`projected`, fast deterministic default `< 0.6 s` per move) and **Forward MuJoCo PD Simulation** (`mujoco_sim`, `500 Hz` `mj_step` with tunable floor `μ`, muscle stiffness `kp`, and optional `0–100%` assist where `assist > 0` disqualifies Gate 1).
- Record optional 3D horizontal shear `shear (T, 9, 4, 2)` and generalized coordinates `qpos (T, NQ)` so `dH/dt = Σ r × (Fx, Fy, Fz)` closes honestly for rotational moves.
- Render the dancer as a lit volumetric capsule-and-torso mannequin in both Three.js (`apps/web/index.html`) and ModernGL (`bf/studio/viewport.py`), with 3D tilted contact force arrows, surface contact rings, velocity ribbons, and live sandbox controls.
- Route `bf vision` (and BVH/NPZ mocap imports) through the same bounded MuJoCo Jacobian IK + contact projection pipeline.

**Non-Goals:**
- Training MJX reinforcement learning / diffusion motor policies (`PULSE` / `MaskedMimic` — `IDEA5.md` Phase 4). The architecture leaves clean `qpos` / `.npz` seams for future RL policies without requiring GPU training now.
- Mandatory SMPL-X `.pkl` or GVHMR weights (licence-gated, absent on disk). The volumetric capsule mannequin renders cleanly with zero external model files; optional SMPL-X skinning plugs into `qpos` later.
- Gate 2 (OpenSim Moco muscle solve) or Gate 3 (real human breaking cohort). Both remain `UNRUN`.

## Decisions

### 1. Articulated 22-Capsule MJCF + Direct `mujoco.mj_jac` QP IK (No External `mink` Dependency)
Build `bf/mjcf.py` generating a parametric MuJoCo XML scaled by `(height_mm, mass_kg)`:
- **Bodies & Joints**: `pelvis` (`freejoint`, ellipsoid `130×95×70 mm`), `lumbar` + `thorax` (`3-DOF` ball/hinge cascade: pitch `[-45°, +75°]`, roll `[-45°, +45°]`, twist `[-55°, +55°]`), `neck`/`head` (`radius 95 mm`), `l/r_clavicle` (protraction/elevation `±20°`), `l/r_shoulder` (`3-DOF` anatomical cone), `l/r_elbow` (`hinge 0–150°`), `l/r_wrist` (`2-DOF`), `l/r_hip` (`3-DOF` ball with wide straddle cone: flexion `[-35°, +145°]`, abduction `[0°, +115°]`, rotation `±55°`), `l/r_knee` (`hinge 0–160°`), `l/r_ankle` (`2-DOF [-20°, +50°]`) + capsule foot sole (`heel` + `toe` pads).
- **Surface Radii**: `hand = 22 mm`, `forearm = 34 mm`, `upper_arm = 42 mm`, `shoulder = 55 mm`, `thorax_back = 95 mm`, `head = 95 mm`, `foot_sole = 25 mm`. Contact detection uses `z_surface = center_z - contact_radius`, so rolling across the upper back or shoulder in a Windmill registers genuine floor contact at `z_surface <= 12 mm`.
- **QP / Damped Jacobian IK inside `bf/physics_solve.py`**: Rather than adding an external `mink` dependency, implement a ~100-line Gauss-Newton / damped least-squares solver (`scipy.optimize.lsq_linear` or projected Newton step on `J = [J_pos; J_rot]`) using MuJoCo's native `mj_jacBody` / `mj_jacSite` directly on `MjModel`/`MjData`, enforcing exact `<joint range>` box bounds and capsule-to-trunk minimum-distance repulsion (`>= 50 mm`).
- **Rationale**: Exact kinematic equivalence between IK, `mj_inverse`, `mj_step`, and the 3D mannequin, with zero extra installs and sub-millisecond per-frame solves on Apple Silicon.
- *Alternative rejected*: Continuing with analytic `two_bone_ik` on a 2-angle rigid spine — mathematically incapable of shoulder/back rolls, thoracic counter-twist, or collision-free multi-DOF flare whips.

### 2. Dual-Mode Physics Solver: `projected` (Default) vs `mujoco_sim` (Forward Sandbox)
Expose `SolverConfig.mode: Literal["projected", "mujoco_sim"] = "projected"`:
- **Mode A — `projected` (Fast, Deterministic Default for `bf solve` / `bf web` / Gate 1):**
  1. **Reference Choreography → Bounded Jacobian IK**: Evaluate phase-smooth target trajectories (pelvis/chest orientation + sweep-plane leg/arm targets + explicit contact schedule) into bounded `qpos(t)`, keeping every planted surface pinned (`z_surface = 0`, `(x, y)` locked during stance unless sliding phase).
  2. **Ballistic Free-Flight Projection**: Whenever `contact_mask(t)` has zero active contacts for contiguous interval `[t0, t1]` (`Airflare` aerial phase), solve/blend the vertical pelvis offset `Δz(t)` so `z_COM(t)` obeys exact parabola `z_COM(t0) + v_z0 (t - t0) - 0.5 g (t - t0)^2` with C1 matching at push-off (`t0`) and catch (`t1`), while conserving horizontal momentum (`a_COM_xy = 0`) and angular momentum (`H = const`).
  3. **Articulated `mj_inverse` + Constrained 3D Contact Wrench Split**: Run MuJoCo `mj_inverse` on the full 22-capsule trajectory `(qpos, qvel, qacc)` to verify whole-body dynamic wrench (`τ_root` + joint torques). Distribute `(Fx, Fy, Fz)` over active deck contacts using a quadratic program (`scipy.optimize.lsq_linear` / regularized least squares) minimizing per-contact friction ratio `||F_xy|| / Fz` subject to exact `Σ Fz = m(a_z + g)`, `Σ F_xy = m a_xy`, `Σ (r × F)_z = dH_z/dt`, `Σ (r × F)_xy = dH_xy/dt` (CoP inside contact hull), and unilateral `Fz >= 0`, then project onto the 36 deck cells (`force [T, 9, 4]` and `shear [T, 9, 4, 2]`).
- **Mode B — `mujoco_sim` (Closed-Loop `500 Hz` Forward Simulation Sandbox):**
  1. Step the 22-capsule MJCF on the 9-tile deck (`8` substeps per `60 Hz` frame ≈ `480–500 Hz`) with `mj_step`, Coulomb friction `geom_friction = [mu, 0.005, 0.001]`, and joint PD torque actuators `τ = kp (q_ref - q) - kd q̇`.
  2. Support optional `"training wheels"` (`assist_pct` `0..100%`) applying bounded stabilizing/spin assist wrench to the pelvis (`data.xfrc_applied[pelvis_id]`), **default `0%`**.
  3. Extract true simulated `keypoints` from MuJoCo sites and real `mj_contactForce` 3D wrenches into `(force, shear)`!
  4. **Honesty Gate**: Whenever `assist_pct > 0`, Gate 1 MUST report `FAIL` (`reason: "physics assist active (XX%): set assist to 0% for valid Gate 1"`), ensuring training wheels are purely for exploratory design and can never produce a false green verdict.
- *Alternative rejected*: Forward-only RL tracking without `projected` fallback — fragile across arbitrary subject heights (`150–205 cm`) and unsuited for instant interactive slider drags (`< 1 s` budget).

### 3. Real Powermove Authoring in Sweep Coordinates (`bf/moves.py`)
Author `Windmill`, `Flare`, and `Airflare` using **pelvis/sweep-frame parametric generators** (still producing deterministic keyframed/sampled `q_ref` targets and 25-joint compatibility, with closed C1 periodic seams):
- **Windmill (`0.84 s` / `50` frames @ 60 fps, or 2-turn loop `1.68 s`)**:
  - `u ∈ [0.00, 0.25]`: Stab entry on left hand (`l_hand` near hip/navel `z_surf=0`) + right-hand push couple (`τ_z`), torso banked `roll ≈ +65°`, legs wide V-straddle (`±58°` abduction, trailing knee `35°` whip).
  - `u ∈ [0.25, 0.62]`: Continuous dorsal roll: `l_shoulder` (`z_surf=0`) → `thorax_back` (`roll → 180°`, chest up, pelvis `z ≈ 260 mm` lifted) → `r_shoulder` (`z_surf=0`). Legs stay in elevated `~120°` conical straddle (`z = 420–780 mm`), sweeping continuously without touching the floor (`0` unsupported frames!).
  - `u ∈ [0.62, 1.00]`: Catch onto `r_hand` + `l_hand` stab push (`dH_z/dt > 0` restores rotational energy), closing C1 seam (`pose_gap <= 1 mm`, `vel_gap <= 500 mm/s`).
- **Flare (`0.85 s` / `51` frames @ 60 fps)**:
  - Pelvis counter-orbits horizontally (`r_pelvis ≈ 150 mm` opposite leg COM) so whole-body CoP stays inside the planted hand(s) (`CoP err < 10 mm`).
  - Double-support hand passes at front (`0.00–0.15`) and back (`0.45–0.60`), single-hand transitions (`l_hand` / `r_hand`) in between (`>= 1` hand planted on 100% of frames → `0` unsupported frames!).
  - Pelvis rises steeply on back swing (`z: 290 → 560 mm`), trunk pitches/rolls dynamically (`tilt 55°→115°`, `roll ±35°`), legs trace a clean elliptical V-straddle (`~115°` split, straight knees `5°–15°`) sweeping clear of arms (`trunk_min_mm >= 85 mm`, `elbow/knee` inside limits).
- **Airflare (`0.85 s` / `51` frames @ 60 fps)**:
  - `u ∈ [0.00, 0.34]`: Inverted single-arm support (`l_hand` planted, trunk `tilt ≈ 135°`, `roll ≈ -25°`), explosive upward drive (`v_z_COM ≈ +1.35 m/s`, `F_z` peak `~2.4 BW`) + whip torque (`H_z ≈ 14 kg·m²/s`).
  - `u ∈ [0.34, 0.64]` (`~0.25 s` / `15` frames): True airborne ballistic flight (`z_surf > 15 mm`, `a_COM = (0, 0, -9.81) m/s²`, `F = 0 N`) while torso rotates `130°` in yaw/roll and legs scissor-whip overhead (`z = 950–1380 mm`).
  - `u ∈ [0.64, 1.00]`: Opposite-hand (`r_hand`) catch (`~2.7 BW` < `5 BW`), smooth horizontal CoP deceleration, and symmetric transfer back to `l_hand` seam.

### 4. Reconciling Hip ROM & Structural Guards Across Code and Specs
- **Hip ROM**: Replace the working-tree `("spine", "{s}_hip", "{s}_knee")` `150°` check with **pelvis-frame anatomical hip range**: flexion/extension `[-35°, +150°]` against pelvis vertical/sagittal plane and abduction `[0°, +115°]` (checked natively by the MJCF ball-joint cone limits and reported in `meta["rom"]`). Keep elbow `0–150°`, knee `0–160°` (passive), `bone_dev_mm <= 2.0 mm`, and `trunk_min_mm >= 45.0 mm` as hard Gate 1 checks.
- **25-Joint Contract Preservation**: Even though MuJoCo runs on a 22-capsule MJCF, every solved frame projects cleanly onto the exact 25 `JOINTS` array (`keypoints (T, 25, 3)`) + optional `qpos` + `shear (T, 9, 4, 2)` so existing `.npz` readers and `web-2` remain compatible.

### 5. Volumetric Capsule Mannequin & 3D Physics Visualization
- In `apps/web/index.html` and `bf/studio/viewport.py`, derive capsule segments directly from `(keypoints, SEG)` (matching MuJoCo capsule radii) with:
  - Tapered capsules for limbs, oriented torso ribcage shell with sternum/front marker (visually distinguishes chest-up vs back-down during Windmill!), pelvic block, head sphere with nose/facing notch, and oriented palm/sneaker blocks.
  - Lighting (`DirectionalLight` + `HemisphereLight` in Three.js; Lambertian normal shading in ModernGL) obeying the monochrome aesthetic (matte paper/graphite surfaces; oxide red `#a6402c` strictly for active contacts, >5 BW overload, slip warning, and FAIL; emerald `#0a7f5a` for CoP and `H` vector).
  - Toggleable `Body` (`Mannequin` vs `Wireframe` vs `Both`), 3D tilted `(Fx, Fy, Fz)` ground reaction arrows per loaded contact/tile, active surface contact rings, velocity ribbons on `l_hand`, `r_hand`, `l_toe`, `r_toe`, and `head`, and an `AIRBORNE · BALLISTIC` indicator when `F_z == 0`.

## Risks / Trade-offs

- **Solve latency in `bf serve` (`< 1.5 s` target)** → Bounded MuJoCo Jacobian IK over `~50–150` frames takes ~50–150 ms in C/NumPy; `500 Hz` `mj_step` takes ~80–200 ms; the constrained per-frame wrench QP (`6×12` max) takes ~15–30 ms. Keep per-parameter solve caching (`serve.Cache`) and run `projected` as default while `mujoco_sim` runs on-demand when selected.
- **Height scaling (`150–205 cm`) breaking Flare/Windmill clearance or tempo** → Scale pelvis orbit radius and leg whip clearances proportionally with `height_mm / 1750` while pinning deck contact surfaces in deck millimetres (`z_surface = 0`), and verify all three powermoves pass Gate 1 across `150`, `175`, and `205 cm`.
- **Single-hand `mujoco_sim` stability under `assist = 0%`** → Pure PD tracking without torque-limit tuning or torso COM feedback can tip on a single hand over multiple cycles. Calibrate PD gains (`kp`, `kd`) and incorporate a subtle CoP-to-wrist feedback term on the planted wrist/shoulder (real human ankle/wrist balance strategy, zero external world force!) and validate open-loop vs closed-loop sensitivity at `μ = 0.1` vs `1.2`.
- **Backwards compatibility of `.npz` and `web-2`** → Keep `shear`, `mu_req`, and `qpos` optional in `record.py` and `index.html`; older records without `shear` continue displaying vertical stalks and `vertical_torque_nm = 0.0`.

## Migration Plan

1. Reconcile working-tree uncommitted changes (`rig.py`, `gates.py`, `solve.py`, `record.py`, `test_bf.py`) into the clean spec-backed implementation.
2. Implement `bf/mjcf.py` and `bf/physics_solve.py` first with headless unit tests (`pytest`).
3. Upgrade `bf/rig.py`, `bf/moves.py`, `bf/solve.py`, `bf/gates.py`, `bf/record.py`, `bf/mujoco_check.py`, `bf/vision.py` and verify all six moves pass Gate 1 honestly (`assist = 0`, `μ = 1.2`) and `Windmill`/`Flare` slip visibly at `μ = 0.1` in `mujoco_sim`.
4. Upgrade `bf/webexport.py`, `bf/serve.py`, `apps/web/index.html`, and `bf/studio/` to render the volumetric mannequin, 3D force arrows, velocity ribbons, and sandbox controls.
5. Regenerate `data/records/*.npz` and `apps/web/records.json`, verify visually in Chrome at `1440×900` and `bf studio --shot`, and archive the OpenSpec change.

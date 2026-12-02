## Context

Stage 3 completes the intelligence stack on top of Stage 1's `.breakfloor.json` authoring/export shell and Stage 2's 3D force-sensing plate math. Because `mujoco` and `imgui-bundle` are heavy optional dependencies (and currently absent from the workspace's default `aider-venv`), isolating them in Stage 3 prevents blocking the Stage 1 pure-animation product or Stage 2 plate solver.

## Pre-Made Decisions (Carried Forward & Validated)

| ID | Decision | Chosen Contract | Traceable Source |
|---|---|---|---|
| **S3-D1** | Direct `mujoco.mj_jac` QP IK (no external `mink`) | ~100-line damped Gauss-Newton / `scipy.optimize.lsq_linear` QP IK using `mj_jacBody`/`mj_jacSite` directly on `MjModel`/`MjData` | `real-powermove-physics-and-body` Design §1 |
| **S3-D2** | Dual solver mode (`projected` vs `mujoco_sim`) | `projected` = Stage 2/3 fast deterministic default (`< 0.6 s`); `mujoco_sim` = `>= 480 Hz` `mj_step` Coulomb-friction forward sandbox | `real-powermove-physics-and-body` Design §2 |
| **S3-D3** | `assist_pct` honesty lock | Any `assist_pct > 0` sets Gate 1 `FAIL` (`reason: "assist X% active: set assist to 0% for Gate 1"`) — training wheels never fake a pass | `real-powermove-physics-and-body` Design §2 |
| **S3-D4** | Ballistic free-flight law | Zero-contact contiguous intervals (`contact_mask == 0`) enforce `z_COM(t) = z0 + vz0 dt - 0.5 g dt^2`, `total_fz <= 0.05 BW`, `|a_xy| <= 0.5 m/s²` | `real-powermove-physics-and-body` Design §2 |
| **S3-D5** | Vision emits editable `dance-doc-v1` + `.npz` | `bf vision` aligns floor, scales stature, retargets via bounded IK, and can write both `.breakfloor.json` (editable in Stage 1 shell!) and `.npz` | Connects `bf vision` to Stage 1's Figma file system |
| **S3-D6** | `mujoco` isolated via `uv` extras | `packages/bf/pyproject.toml` `[project.optional-dependencies] physics = ["mujoco>=3.2"]`; Stage 1+2 tests stay green without it | Environment audit (2026-12-02) |

## Architectural Notes (From Superseded Draft)

- **22-Capsule MJCF (`bf/mjcf.py`)**: `pelvis` (`freejoint`), `lumbar` + `thorax` (pitch `[-45°, +75°]`, roll `[-45°, +45°]`, twist `[-55°, +55°]`), `neck`/`head` (`r = 95 mm`), `l/r_clavicle`, `l/r_shoulder` 3-DOF cone, `l/r_elbow` `[0°, 150°]`, `l/r_wrist`, `l/r_hip` (flexion `[-35°, +155°]`, abduction `[0°, +120°]`), `l/r_knee` `[0°, 160°]`, `l/r_ankle` `[-20°, +50°]`, plus `<site>` markers mapped 1:1 to all 25 `rig.JOINTS` so `keypoints (T, 25, 3)` remains invariant.
- **Powermove Sweep Cadence**:
  - `Windmill` (`0.84 s`, `50` frames @ 60 fps): stab entry → `l_shoulder` → `thorax_back` (`roll → 180°`) → `r_shoulder` → catch (`0` unsupported frames).
  - `Flare` (`0.85 s`, `51` frames): counter-orbiting pelvis over single/double hand passes (`>= 1` hand planted 100% of frames).
  - `Airflare` (`0.85 s`, `51` frames): `l_hand` push-off (`~2.4 BW`) → `~0.25 s` parabolic flight (`F = 0`, `|a_xy| <= 0.5 m/s²`) → `r_hand` catch (`~2.7 BW < 5 BW`).

## Risks / Trade-offs

- **Single-hand `mujoco_sim` balance at `assist = 0%`** → Pair joint PD (`kp`, `kd`) with subtle CoP-to-wrist feedback inside the planted hand/shoulder actuator (internal anatomical balance, zero external world wrench) and verify collapse occurs when `μ = 0.1` vs holds at `μ = 1.2`.
- **Stage-1 JS IK vs Stage-3 QP IK** → Stage 3 `bf serve` returns solved `keypoints` + `qpos`; Stage 1 viewer plays back `compiled` frames directly whenever `compiled` is fresh, reserving client-side `rig25.js` for interactive unscored sculpting.

## Why

Stages 1 and 2 establish the portable `.breakfloor.json` file format, nested web authoring shell, pure hand-animation + sequence export, and deterministic 3D force-plate physics (`Fz`, `shear`, `CoP`, Gate 1). However, purely kinematic two-bone IK cannot enforce whole-body collision clearance during fast floor rolls, cannot test whether a powermove slips on low friction under closed-loop dynamics, and leaves the three seeded powermoves (`Windmill`, `Flare`, `Airflare`) slow (`2.0–2.4 s`), hovering, and failing Gate 1.

Stage 3 attributes **full rigid-body simulation and vision/mocap retargeting intelligence** onto that clean Stage 1+2 foundation: an articulated 22-capsule MuJoCo humanoid (`bf/mjcf.py`), bounded `mj_jac` QP IK + parabolic ballistic projection (`bf/physics_solve.py`), `500 Hz` `mj_step` forward PD simulation with tunable `assist_pct` (`assist > 0` disqualifies Gate 1), real-tempo powermoves passing Gate 1 honestly at `assist = 0`, `bf vision` mocap retargeting into `.breakfloor.json` + `.npz`, and optional `bf studio` desktop parity.

## What Changes

- **22-Capsule MJCF & Bounded Jacobian IK (`bf/mjcf.py`, `bf/physics_solve.py`, `bf/mujoco_check.py`)**: Replace the single-sphere `mujoco_check` proxy with an articulated 22-capsule humanoid on the 9-tile Coulomb-friction deck (`[project.optional-dependencies] physics = ["mujoco>=3.2"]`), solve joint trajectories via bounded `mj_jac` QP IK (`scipy.optimize.lsq_linear` enforcing joint limits and `>= 50 mm` capsule-to-trunk clearance), and enforce parabolic free-flight (`a_COM = (0, 0, -g)` when `contact_mask == 0`).
- **Forward `500 Hz` PD Sandbox & Assist Honesty Lock (`bf/physics_solve.py`, `bf/solve.py`, `bf/gates.py`)**: Add `SolveConfig.mode = "mujoco_sim"` stepping `mj_step` at `>= 480 Hz` with floor friction `μ`, joint stiffness `stiffness_scale`, and exploratory pelvis assist `assist_pct` (`0–100%`). Any `assist_pct > 0` forces Gate 1 `FAIL` (`assist X% active: set assist to 0% for Gate 1`).
- **Real-Tempo Powermoves (`bf/moves.py`)**: Re-author `Windmill` (`~0.84 s`), `Flare` (`~0.85 s`), and `Airflare` (`~0.85 s`) in sweep coordinates with continuous shoulder-to-back rolling, pelvis counter-orbit, and ballistic air phase so all six library moves pass Gate 1 honestly at `1750 mm / 70 kg / μ = 1.2 / assist = 0` (and across `1500 / 2050 mm`).
- **Vision / Mocap Retargeting into `dance-doc-v1` (`bf/vision.py`)**: Add `.bvh` and `.npz` mocap loaders alongside posed-joint `.json`, route through bounded `solve_ik_sequence`, and emit both editable `.breakfloor.json` (`dance-doc-v1`) and compiled `.npz`.
- **Sandbox Controls & Desktop `bf studio` Sync (`apps/web/src/`, `packages/bf/src/bf/studio/`)**: Add `Solver mode`, `Assist %`, and `Stiffness kp` controls inside the Stage 2 `Plate` tab (plus `AIRBORNE · BALLISTIC` HUD badge), and sync volumetric capsule rendering + 3D shear arrows into `bf studio`.

## Capabilities

### New Capabilities
- None — extends existing capabilities cleanly after Stages 1 and 2.

### Modified Capabilities
- `move-solver`: Upgrade to 22-capsule MJCF + bounded `mj_jac` QP IK + ballistic flight projection + `500 Hz` `mujoco_sim` PD sandbox + real-tempo `Windmill`/`Flare`/`Airflare`.
- `trial-record`: Add optional `qpos (T, NQ)` and `meta["physics"]` (`mode`, `assist_pct`, `stiffness_scale`).
- `gate-verdicts`: Add automatic Gate 1 `FAIL` whenever `assist_pct > 0` and zero horizontal acceleration check (`|a_xy| <= 0.5 m/s²`) during zero-contact ballistic flight.
- `vision-import`: Route `.json`/`.bvh`/`.npz` mocap through bounded Jacobian IK and emit `dance-doc-v1` alongside `.npz`.
- `web-viewer`: Expose `Solver mode` (`projected` / `mujoco_sim`), `Assist %`, `Stiffness kp`, and `AIRBORNE · BALLISTIC` indicator inside the `Plate` tab.
- `workbench-editor`: Sync volumetric mannequin, tilted 3D shear arrows, and sandbox controls in native `bf studio`.

## Impact

- **Optional Heavy Physics Stack (`uv sync --extra physics --extra studio`)**: `mujoco>=3.2` becomes required only for `mujoco_sim` / Stage 3 tests; Stage 1 pure animation & Stage 2 analytical plate physics continue functioning without MuJoCo.
- **Records & Starter Library**: Regenerates all 7 `.npz` records, `apps/web/records.json`, and Stage 1 starter `.breakfloor.json` documents with passing real-tempo powermoves.

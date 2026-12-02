## Why

Once Stage 1 (`stage1-dance-file-and-authoring-shell`) delivers an operable pure-animation workbench, `.breakfloor.json` file format, and clean nested shell, the next priority is attributing real force-sensing plate physics to those authored trajectories. Today, `bf/solve.py` distributes only vertical `Fz` across the 9-tile deck (`vertical_torque_nm = 0.0` by construction) and estimates `mu_req` without feeding tangential shear `(Fx, Fy)` back into `dH/dt = Σ r × F_3D`, while uncommitted working-tree additions (`bone_lengths`, `trunk_clearance`, `hip` angle cap, `mu_req`) sit outside the specs.

Stage 2 compiles any `.breakfloor.json` (`dance-doc-v1`) into a physically solved `.npz` trial record (`trial-record`), replaces vertical-only splitting with a constrained 3D contact wrench solver `(Fx, Fy, Fz)` over all breaking support surfaces (`SURFACE_RADIUS_MM`), codifies the biomechanical Gate 1 guards cleanly, and populates the `Plate` tab and 3D reaction arrows in the Stage 1 shell.

## What Changes

- **`.breakfloor.json` → `.npz` Compilation Pipeline (`bf/solve.py`, `bf/serve.py`, `bf/cli.py`)**: Teach `bf solve` and `POST /solve` to accept `dance-doc-v1` directly (honoring `pins` as explicit floor contacts alongside `z_surface` detection) and return both the compiled `.npz` / `web-2` payload and an updated `compiled` telemetry block for `.breakfloor.json`.
- **3D Plate Wrench & Shear Distribution (`bf/solve.py`, `bf/rig.py`)**: Solve constrained per-contact `(Fx, Fy, Fz)` wrenches (`scipy.optimize.lsq_linear`) enforcing `Σ Fz = m(a_z + g)`, `Σ F_xy = m a_xy`, `Σ (r × F) = dH/dt`, and unilateral `Fz >= 0`; map onto 36 deck cells (`force [T, 9, 4]` and `shear [T, 9, 4, 2]`) and report `shear_torque_nm` + `unmet_spin_torque_nm` honestly (e.g., when only 1 contact point touches the deck).
- **Reconciled Biomechanical Guards & Gate 1 (`bf/rig.py`, `bf/gates.py`, `bf/record.py`)**: Reconcile pelvis-frame hip ROM (`[-35°, 155°]` flexion, `[0°, 120°]` abduction) with `move-solver` spec, codify `bone_dev_mm <= 2.0`, `trunk_min_mm >= 45.0`, `surface_min_mm >= -5.0`, `mu_req (T,)`, and `shear (T, 9, 4, 2)` in `record.py` and `gates.py`.
- **Web Shell `Plate` Tab & 3D Shear Vectors (`apps/web/src/`)**: Wire live `Solve Plate` action inside the Stage 1 `InspectorRail` `Plate` tab (via `bf serve`), render tilted 3D `(Fx, Fy, Fz)` reaction arrows, 36-cell heatmap, `H_z` / `μ_req` sparks, and concise Gate 1/2/3 badges inside the `Plate` drawer without cluttering `Pose` or `Camera`.

## Capabilities

### New Capabilities
- None — builds directly onto Stage 1's `dance-document` and refines existing solver/record/gate/viewer specs.

### Modified Capabilities
- `trial-record`: Accept `dance-doc-v1` compilation provenance and codify optional `mu_req (T,)`, optional `shear (T, 9, 4, 2)`, and `meta["angular"]["shear_torque_nm"]` / `unmet_spin_torque_nm`.
- `move-solver`: Add breaking surface radii contact detection (`SURFACE_RADIUS_MM`), pelvis-frame hip ROM reconciliation, and constrained 3D contact wrench `(Fx, Fy, Fz)` splitting closing `dH/dt = Σ r × F_3D`.
- `gate-verdicts`: Codify `bone_dev_mm <= 2.0`, `trunk_min_mm >= 45.0`, `surface_min_mm >= -5.0`, friction slip/hold check, and pelvis-frame ROM in Gate 1.
- `web-viewer`: Hydrate the nested `Plate` inspector tab, 36-cell deck heatmap, tilted 3D shear arrows, and `H_z`/`μ_req` traces when a compiled record or live `bf serve` solve is present.

## Impact

- **Python (`packages/bf/src/bf/`)**: Updates `solve.py`, `rig.py`, `gates.py`, `record.py`, `serve.py`, `webexport.py`, `cli.py`; zero mandatory MuJoCo runtime dependency yet (`mujoco_check` remains optional/cross-check in Stage 2 until Stage 3 builds the 22-capsule MJCF).
- **Frontend (`apps/web/src/`)**: Populates `PlateTab` inside `InspectorRail` and adds `force_vectors.js` layer to `StageViewport`.
- **Stage Isolation**: Forward `500 Hz` MuJoCo PD simulation, QP Jacobian IK, powermove re-authoring at `0.84 s`, and `bf vision` mocap retargeting stay strictly isolated in Stage 3 (`stage3-articulated-mujoco-and-vision`).

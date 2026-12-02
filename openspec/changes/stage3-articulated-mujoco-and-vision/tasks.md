> **Execution order:** Stage 3 of 3 (requires `stage1-dance-file-and-authoring-shell` and `stage2-force-plate-physics-and-gates` completed). Every design decision is locked in `design.md` (`S3-D1..S3-D6`).

## 1. 22-Capsule MJCF & Bounded QP Jacobian IK (`bf/mjcf.py`, `bf/physics_solve.py`, `bf/mujoco_check.py`)

- [ ] 1.1 Add `packages/bf/src/bf/mjcf.py` building parametric 22-capsule humanoid + 9-tile Coulomb-friction MJCF XML scaled by `(height_mm, mass_kg, friction)` with `<site>` markers mapped 1:1 to `rig.JOINTS` and exact `MASS_FRACTION` inertias.
  - *Verify*: `uv sync --extra physics` then `pytest` checks XML compilation, site count = 25, total mass = `mass_kg`, and bone lengths at `1500 / 1750 / 2050 mm`.
- [ ] 1.2 Create `packages/bf/src/bf/physics_solve.py`: implement `solve_ik_sequence` (bounded `mj_jac` Gauss-Newton / `lsq_linear` enforcing `<joint range>`, `z_surface >= 0`, and `>= 50 mm` capsule-to-trunk clearance) and `project_ballistic_flight` (exact parabolic gravity `a_COM = (0,0,-9.81)` during `contact_mask == 0`).
  - *Verify*: Unit test proves `solve_ik_sequence` eliminates elbow-through-floor and ribcage clipping on fast Windmill keyframes, and `project_ballistic_flight` achieves `|a_xy| <= 0.5 m/s²` and `Fz <= 0.05 BW` during flight.
- [ ] 1.3 Upgrade `bf/mujoco_check.py` to evaluate articulated `mj_inverse` over `(qpos, qvel, qacc)` on the 22-capsule MJCF instead of the floating sphere.
  - *Verify*: `pytest` verifies articulated `mj_inverse` root residual and force agreement on `Toprock` and `Chair freeze`.

## 2. `500 Hz` Forward PD Sandbox & Real-Tempo Powermoves (`bf/physics_solve.py`, `bf/moves.py`, `bf/gates.py`, `bf/record.py`)

- [ ] 2.1 Implement `simulate_mujoco_pd(model, qpos_ref, fps, speed, friction, kp_scale, assist_pct)` stepping `mujoco.mj_step` at `>= 480 Hz` and extracting simulated `keypoints`, `qpos`, `force`, and `shear` via `mj_contactForce`.
  - *Verify*: Test verifies `Windmill` and `Flare` collapse/fail on `slip` in `mujoco_sim` at `μ = 0.1` vs hold at `μ = 1.2`.
- [ ] 2.2 Re-author `Windmill` (`0.84 s`), `Flare` (`0.85 s`), and `Airflare` (`0.85 s`) in `bf/moves.py` using sweep-plane coordinates and Stage-3 bounded IK; update `bf/solve.py`, `bf/gates.py`, and `bf/record.py` for `mode`, `assist_pct` (`> 0` forces Gate 1 `FAIL`), optional `qpos (T, NQ)`, and ballistic `|a_xy|` validation.
  - *Verify*: All 6 library moves (`Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, `Airflare`) PASS Gate 1 at `1750 mm / 70 kg / μ = 1.2 / assist = 0` AND at `1500 mm` and `2050 mm`; `assist_pct = 35` forces Gate 1 `FAIL`.

## 3. Mocap / Vision Retargeting into `.breakfloor.json` & `.npz` (`bf/vision.py`, `bf/cli.py`, `bf/serve.py`)

- [x] 3.1 Add `.bvh` / `.npz` mocap loaders alongside `.json` in `bf/vision.py`, route imported sequences through `solve_ik_sequence` + Stage 2 plate solver, and add `--export-doc <.breakfloor.json>` output so imported clips become directly editable in Stage 1's Figma workbench.
  - *Verify*: Sample mocap fixture retargets with `bone_dev_mm <= 2.0`, `surface_min_mm >= -5.0`, valid `.breakfloor.json`, and conforming `.npz`.
- [x] 3.2 Expose `--mode`, `--assist`, and `--stiffness` on `bf solve` / `bf web` / `bf serve` (`/solve`).
  - *Verify*: `curl` to `/solve?mode=mujoco_sim&assist=25` returns Gate 1 `FAIL` naming `assist 25%`.

## 4. Web Sandbox Controls, `bf studio` Parity & Final Release Verification

- [x] 4.1 Add `Solver mode` (`Projected` / `MuJoCo Sim`), `Assist %` (`0–100`), `Stiffness kp`, and `AIRBORNE · BALLISTIC` badge inside the `Plate` tab of `apps/web/src/components/PlateTab.js`, and mirror volumetric capsule mannequin + tilted 3D shear arrows + sandbox sliders in `bf/studio/{viewport,panels,app}.py`.
  - *Verify*: Chrome (`1440×900`, 0 console errors) and `bf studio --shot` across `Windmill`, `Flare`, and `Airflare`.
- [ ] 4.2 Regenerate `data/records/*.npz`, `apps/web/records.json`, and Stage 1 starter `.breakfloor.json` docs; run full `make test`, `openspec validate --all --strict`, and update `JOURNAL.md` + `DOCS.md`.

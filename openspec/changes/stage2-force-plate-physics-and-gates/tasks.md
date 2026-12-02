> **Execution order:** Stage 2 of 3 (requires `stage1-dance-file-and-authoring-shell` completed). Every design decision is locked in `design.md` (`S2-D1..S2-D5`).

## 1. `dance-doc-v1` → `.npz` Compiler & Contact Pins (`bf/dance_doc.py`, `bf/solve.py`, `bf/serve.py`)

- [x] 1.1 Extend `bf.solve` (`solve_dance_doc(doc, cfg)`) to compile a `dance-doc-v1` document directly into `(rec, report)` using its `subject` (`height_mm`, `mass_kg`), `tracks.body`, `tracks.camera`, and `pins` (merging explicit `pins` with geometric `z_surface <= CONTACT_Z_MM` contact detection).
  - *Verify*: Unit test compiles a `dance-doc-v1` `Chair freeze` with `hand_l` pinned and verifies `force` loads only the pinned hand cells; `make test` passes.
- [x] 1.2 Extend `POST /solve` in `bf/serve.py` and `bf solve <file.breakfloor.json>` in `bf/cli.py` to accept `dance-doc-v1` payloads, returning the `web-2` bundle plus `compiled` telemetry summary (`gates`, `peak_bw`, `mu_req_max`, `cop_err_mm`, `residual_pct`).
  - *Verify*: `curl -X POST http://127.0.0.1:8765/solve` with a valid `.breakfloor.json` returns HTTP 200 with `gates`, `force`, and `shear`.

## 2. 3D Contact Wrench & Shear Solver (`bf/solve.py`, `bf/record.py`, `bf/webexport.py`)

- [x] 2.1 Implement `solve_contact_wrenches(contacts_xy, com, F_net, M_net)` in `bf/solve.py` using `scipy.optimize.lsq_linear` to distribute `(Fx, Fy, Fz)` over active deck contacts, emitting `force (T, 9, 4)`, `shear (T, 9, 4, 2)`, `mu_req (T,)`, `meta["angular"]["shear_torque_nm"]`, and `meta["angular"]["unmet_spin_torque_nm"]`.
  - *Verify*: Unit tests verify: (a) two planted contacts close `dH_z/dt` within `5%` (`unmet_spin_torque_nm <= 1.0`), (b) single contact preserves honest `unmet_spin_torque_nm > 0`, and (c) `vertical_torque_nm == 0.0` remains exact.
- [x] 2.2 Update `bf/record.py` (`validate_record`) and `bf/webexport.py` (`_frames`) to validate and export optional `shear (T, 9, 4, 2)` and `mu_req (T,)` while preserving contract v1 compatibility for records without them.
  - *Verify*: `bf validate` passes on both v1 records (no `shear`) and v1.1 records (with `shear`), and fails with a clear message on wrong `shear` shape `(T, 8, 4, 2)`.

## 3. Reconcile Hip ROM & Biomechanical Gate 1 (`bf/rig.py`, `bf/gates.py`)

- [x] 3.1 Replace the rigid-spine hip check in `bf/rig.py` with pelvis-frame anatomical hip flexion (`[-35°, 155°]`) and abduction (`[0°, 120°]`), retaining `elbow 0–150°`, `knee 0–160°`, `bone_dev_mm <= 2.0`, `trunk_min_mm >= 45.0`, and `surface_min_mm >= -5.0` in `bf/gates.py`.
  - *Verify*: Unit test confirms a deep split/kick inside pelvis ROM passes while an impossible `174°` elbow or `10 mm` ribcage clip fails Gate 1 with exact joint/frame numbers.

## 4. `Plate` Inspector Drawer & 3D Shear Vectors (`apps/web/src/`)

- [x] 4.1 Create `apps/web/src/scene/force_vectors.js` and `apps/web/src/components/PlateTab.js` inside `InspectorRail`: render tilted 3D `(Fx, Fy, Fz)` contact arrows, 36-cell deck pads + tile bars, `H_z` & `μ_req` SVG sparks, `Solve Plate` trigger (calling `POST /solve`), and compact Gate 1/2/3 verdict cards (keeping `Pose` and `Camera` tabs clean).
  - *Verify*: Chrome at `1440×900` under `make dev` shows `Solve Plate` updating `Toprock` (`PASS`), `Chair freeze` (`PASS`), and tilted 3D shear arrows with zero console errors; under `make web` (static), `Plate` tab gracefully displays derived/baked state without errors.
- [ ] 4.2 Regenerate `data/records/*.npz` and `apps/web/records.json`, run `make test`, run `openspec validate --all --strict`, and append dated entry to `JOURNAL.md`.

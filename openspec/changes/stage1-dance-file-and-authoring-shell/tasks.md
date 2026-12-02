> **Execution order:** Stage 1 of 3 (`stage1-dance-file-and-authoring-shell` → `stage2-force-plate-physics-and-gates` → `stage3-articulated-mujoco-and-vision`). Every design decision is locked in `design.md` (`R1-Q1..Q6`, `R2-Q1..Q6`). Work strictly phase-by-phase with binary verification at every checkpoint.

## 1. Idempotent Localhost Environment & `dance-doc-v1` Python Contract

- [x] 1.1 Update `packages/bf/pyproject.toml` to declare `[project.optional-dependencies] dev = ["pytest>=8.0"]` and add `Makefile` + `scripts/{setup,dev,test,solve,web}.sh` using `uv` to create/sync a repo-local `.venv` idempotently (`make setup`, `make dev`, `make test`).
  - *Verify*: Run `make setup && make test` twice in sequence; both exit `0` without manual `PYTHONPATH` hacks.
- [x] 1.2 Create `packages/bf/src/bf/dance_doc.py` implementing `DANCE_DOC_SCHEMA = "dance-doc-v1"`, `validate_dance_doc(doc) -> list[str]`, `move_to_dance_doc(move, subject) -> dict`, `dance_doc_to_move(doc) -> Move`, and `bf export-doc <move>` / `bf validate-doc <file>` subcommands in `packages/bf/src/bf/cli.py`.
  - *Verify*: Add unit tests in `packages/bf/tests/test_dance_doc.py` proving round-trip parity (`Move -> dance-doc-v1 -> Move -> keypoints` identical within `1e-6 mm`) for all 6 moves (`Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, `Airflare`); `make test` passes.
- [x] 1.3 Export starter `.breakfloor.json` library files (or `apps/web/library/starter.bundle.json`) alongside `apps/web/records.json` via `bf web` so the static web shell boots offline with all 6 starter moves plus a `Blank` canvas preset.
  - *Verify*: `make solve` writes valid `dance-doc-v1` starter docs and `apps/web/records.json`; `bf validate-doc` exits `0` on every starter doc.

## 2. Browser State, `dance-doc-v1` Store & Pure Kinematic IK Engine (`apps/web/src/`)

- [x] 2.1 Create `apps/web/src/state/doc.js` and `apps/web/src/state/store.js`: implement `createBlankDoc()`, `validateDoc()`, `coerceToDanceDoc(anyJson)` (upgrading `web-2` bundles, `.record.json`, and `.move.json` seamlessly), `dirty` flag clearing stale `compiled` when edits happen, and immutable undo/redo command history (`undo()`, `redo()`).
  - *Verify*: Node ES-module unit check (`node --test apps/web/tests/doc.test.mjs`) verifies round-trip serialization, `web-2` coercion, and undo/redo restoration.
- [ ] 2.2 Create `apps/web/src/ik/hermite.js` and `apps/web/src/ik/rig25.js`: port C1 Catmull-Rom + Fritsch-Carlson monotone limiting, `SEG` constants, `rotation(yaw, tilt, roll)` + `spine_pitch`/`spine_twist`, parallel-transport `two_bone_ik`, `SURFACE_RADIUS_MM`, and floor-pin resolution (`z_surface = 0` lock + `z_surface >= 0` clamp).
  - *Verify*: Parity test (`node --test apps/web/tests/rig25.test.mjs` comparing against Python `bf.rig` fixture for `Toprock` and `Chair freeze`) asserts max joint difference `< 0.5 mm`.

## 3. Nested Parent-Component Shell & Volumetric 3D Stage (`apps/web/src/`)

- [x] 3.1 Replace the monolithic `apps/web/index.html` and extract `apps/web/styles/tokens.css`, `apps/web/src/main.js`, and `apps/web/src/components/AppShell.js` implementing the `60/30/10` grid (`TopBar` / `StageViewport` / `InspectorRail` / `TimelineDock` / `ExportDialog`), keyboard shortcuts (`Space` play/pause, `K` keyframe, `P` floor pin, `Cmd/Ctrl+Z` undo), and drag-and-drop file loading.
  - *Verify*: `apps/web/index.html` is `< 80` lines; opening via `make web` or `make dev` renders `AppShell` at `1440×900` with zero console errors.
- [ ] 3.2 Implement `apps/web/src/scene/stage.js` and `apps/web/src/scene/mannequin.js`: Three.js Z-up `904×904 mm` 9-tile deck, hemisphere + directional lighting, articulated volumetric capsule mannequin (`22` limb/trunk segments + sternum/chest facing bar + head facing notch), `Body: Mannequin / Wireframe / Both` toggle, and active floor-pin deck rings (`#a6402c`).
  - *Verify*: Visual check in Chrome confirms capsule limbs, chest facing direction, and deck grid paint cleanly in both light and dark themes.
- [ ] 3.3 Implement `apps/web/src/scene/gizmos.js` and `apps/web/src/scene/camera_rig.js`: interactive 3D joint selection (`pelvis`, `chest`, `l_hand`, `r_hand`, `l_foot`, `r_foot`), XY-floor / Z-vertical drag gizmo (suspending orbit during drag), `Track`/`Front`/`Side`/`Plan`/`Force`/`Tripod` presets, and Camera Track `(pos, target, fov)` interpolation.
  - *Verify*: Playwright/Chrome scripted drag moves `l_hand` in 3D, pins it to `z = 0`, adds two camera keyframes, and scrubs `0.0 → 0.5 → 1.0` showing smooth rig & camera interpolation.

## 4. Parent Inspector Tabs, Dual-Lane Timeline & Sequence Export

- [x] 4.1 Implement `apps/web/src/components/TopBar.js`, `apps/web/src/components/InspectorRail.js` (`Pose` | `Camera` | `Plate` single-tab layout; `Plate` honestly shows `Uncompiled · Stage 2` with zero prose clutter), and `apps/web/src/components/TimelineDock.js` (dual lanes: `Body` keys + `Camera` keys + active `Pin` bars + BPM beat ticks + playhead scrub).
  - *Verify*: Verify zero duplicate element IDs, zero 21-row `Method` prose wall on boot, and smooth switching between `Pose`, `Camera`, and `Plate` tabs.
- [ ] 4.2 Implement `apps/web/src/export/video.js`, `apps/web/src/export/png_zip.js`, and `apps/web/src/components/ExportDialog.js`: deterministic frame-by-frame capture through the active/keyframed camera perspective exporting `.breakfloor.json`, `.webm`, and PNG frame-sequence `.zip`, plus read-only JSON inspection modal.
  - *Verify*: Export a `30`-frame test sequence in headless Chrome; verify `.breakfloor.json` re-imports identically and the PNG `.zip` contains exactly `30` valid PNG images.

## 5. End-to-End Verification, Static Deploy Smoke Test & Journal

- [ ] 5.1 Run full static-only (`make web`) and live-server (`make dev`) smoke checks in Chrome (`1440×900`, zero console errors, zero 404s), capture before/after screenshots under `docs/mocks/`, run `make test`, run `openspec validate --all --strict`, and append dated entry to `JOURNAL.md` before archiving Stage 1.

## 1. Scaffold & Shared Contracts

- [x] 1.1 pnpm workspaces + Turborepo with `apps/studio`, `apps/api-gateway`, `packages/contracts`, `packages/ui-tokens`
  - evidence: `pnpm-workspace.yaml`, `turbo.json`, `packages/contracts/src/index.ts`, `packages/ui-tokens/src/tokens.json`
- [x] 1.2 Vite + Vue studio with Vue DevTools (`/__devtools__/`, Option+Shift+D) and Storybook on the generated tokens
  - evidence: `apps/studio/vite.config.ts`; token + Timeline/ForceGrid/CopCanvas/FrameMarkers/MuReqChart stories
- [x] 1.3 Hono/Bun gateway on `8788` proxying `bf serve` (`/health`, `/api/records/*`, `/api/solve`, `/records.json`)
  - evidence: `curl :8788/health` → `{"ok":true,"service":"breakfloor-api-gateway","bf":"http://127.0.0.1:8765"}`; `/api/solve` returns the real bf error listing known moves
- [x] 1.4 Joint contract from the solver: bf `/rig` serves `rig.JOINTS`/`BONES`/`MASS_FRACTION`, gateway proxies `/api/rig`, and the studio renders the full 25-joint skeleton instead of a local 16-joint copy
  - evidence: commit `1e934da`; `curl :8765/rig` → 25 joints; studio `loadRig` headless run → `joints 25 bones 24 mass 25`; `buildSkeleton` on the live payload → `bones 24 of 24 bad 0`

## 2. Dancer Keyframe Authoring & Playback

- [x] 2.1 Stage engine: tapered-limb mannequin, onion-skin ghost, play/pause/scrub with rAF loop, keyframe store, joint nudge
  - evidence: `apps/studio/src/engine/stage.ts`; commit `2d02f53`
- [x] 2.2 Keyframe editing: tween between keys, mirror across X with L/R relabel, copy/paste, reset pose
  - evidence: commits `ecc6598`, `d932b55`; `pnpm --filter @breakfloor/studio typecheck` passes
- [x] 2.3 Sketch round-trip: export `breakfloor.sketch` JSON and re-import with validation
  - evidence: commits `c29ec9d`, `4974624`; `parseSketch` case run: 1 valid envelope accepted, 5 malformed inputs rejected with named errors
- [x] 2.4 Keyboard shortcuts (Space play, ←/→ step, K key) and timeline seeking via click
  - evidence: commit `3e2bc3f`
- [x] 2.5 Drag-scrub on the timeline and loop-range authoring
  - evidence: pointer capture on the Timeline seeks continuously while dragging (`ee08fd6`); loop over the key range with live re-clamp on key edits (`b6a15f1`)
- [x] 2.6 Inline joint editing in the 3D canvas (grab a joint directly instead of the nudge buttons)
  - evidence: raycast pick + pointer-captured drag in `stage.ts` (commit `9750b8f`), per-axis sliders with live mm readout (`1e2d33a`)
- [x] 2.8 Keyframe list: active-key highlight, per-key delete (`stage.deleteKey(frame)`) and clear-all, with loop range re-clamped after each removal
  - evidence: commit `aa06b03`; `pnpm --filter @breakfloor/studio typecheck`, `build` and `build-storybook` pass
- [x] 2.7 Session autosave: the authored keys autosave to `localStorage` (`breakfloor.sketch.autosave`, same validated envelope) and a pending autosave offers Restore/Discard instead of overwriting
  - evidence: `autosaveTick` in `App.vue` keyed on `stage.exportKeys()`; headless case run `7/7 passed` (round-trip, corrupt JSON, wrong kind, negative frame, clear, no store, quota error)

## 3. Honest Feedback Layer

- [x] 3.1 Evaluate calls the real `bf /solve` through the gateway, summarizes record/frames/Gate 1, loads the bundle into the stage, drives XState `evaluatingPhysics`
  - evidence: commit `8be1740`; headless run `solveRecord("Toprock", 70, 175)` → `Toprock · 120 frames · Gate 1 PASS`
- [x] 3.2 Timeline issue ticks derived from real `mu_req`/`force` series (no invented per-frame support flags)
  - evidence: commit `549e46e`; Toprock 120 frames → 0 mu ticks, 0 zero-support ticks (honest empty)
- [x] 3.3 Deck/diagnostics data views: real CoP canvas, 3×3 tile grid, μ_req/dcop chart, derived frame markers, Gate 1/2/3 numbers
  - evidence: `apps/studio/src/components/*.vue`; Gate 1 PASS for Toprock via `/api/records/Toprock/gate1`
- [x] 3.4 Import view with honest 2D-lift / 3D-source labels (no fake lift)
  - evidence: `apps/studio/src/App.vue` import view
- [x] 3.3b Per-frame inspector readout tied to scrub in the deck view (dcop, μ_req/μ, 9 tile loads at the current frame; commit `91c6b58`)
- [ ] 3.5 World-force vector rendering once a channel-to-world mapping is declared in the record

## 4. Human-Proportioned Figure

- [x] 4.1 Clavicle/shoulder-girdle structure and tapered, rounded human-proportioned meshes over the physics rig
  - evidence: `apps/studio/src/engine/stage.ts` `buildFigure` (exported, pure, WebGL-free); headless bun check 10/10 (52 children, lathe taper 22→18 mm, rounded caps, girdle spans the shoulders, ribcage/pelvis sized from the real spans); `pnpm --filter @breakfloor/studio typecheck` + `build` pass
- [x] 4.2 Clean keyframe ghosts and minimal, Tufte-clean force/status indicators
  - evidence: `ghostKeys` (neighbour keys only) + `frameIndicators` (load/BW, mu vs limit, CoP, gate) headless 7/7 and 11/11; `StatusStrip.vue` in the Deck view; `ForceGrid` frame mode; typecheck + build + build-storybook pass

## 5. Verification & Migration

- [x] 5.1 Headless verification each slice: `pnpm --filter @breakfloor/studio typecheck`, `pnpm --filter @breakfloor/api-gateway typecheck`, Storybook smoke test, `curl` against bf/gateway
- [ ] 5.2 Owner visual verdict on the mannequin/GUI (owner gate; screenshots live in `docs/reports/2026-12-07-status/`)
- [ ] 5.3 Port remaining legacy parity from `apps/web/index.html` (full pose-edit/IK workflow, live 3D deck canvas, force-vector/marker visuals, richer Import/Rig flows)
- [x] 5.4 Pose shelf parity: save the current pose by name, insert it at the frame as one grouped undoable edit, delete entries
  - evidence: `apps/studio/src/engine/poses.ts` (`loadPoses`/`savePoses`/`poseDeltas`, injectable storage), `stage.applyPose` (single checkpoint), `PoseShelf.vue` + story; headless 8/8 (round-trip, garbage JSON, invalid entries filtered, deltas only for moved joints, rig mismatch refused); typecheck + build + build-storybook pass
- [x] 5.5 Deck-frame force vectors on the studio stage (legacy parity): per-tile reaction arrows at one fixed 0.15 mm/N scale, normal load always, horizontal shear only when the record carries it
  - evidence: `tileCentre` + `deckVectors` in `apps/studio/src/engine/stage.ts` (pure, exported; same row-major tile order as the web deck), drawn in `show()` from `force[frame]`/`shear[frame]`; headless 12/12 (tile mapping, 4-cell Fz sum, shear sums, no-shear → vertical only, <5 N skipped, >9 tiles ignored, NaN cell 0); typecheck + build + build-storybook pass
  - note: no record on disk carries `shear`, so the tilted case is proven synthetically only; it stays visibly absent until the physics solve stores shear
- [x] 5.6 Floor markers on the studio stage (legacy parity): static CoP cross from the frame's contact forces, dynamic CoP diamond from the record's `dcop`, tie line to the COM shadow
  - evidence: `cellCentre` + `copPoint` in `apps/studio/src/engine/stage.ts` (pure, exported; cell order is bf's own `QUADRANTS`, defaults 300/85 match `record.py`'s constants), drawn with the legacy colours (run green / accent rust); headless 12/12 (quadrant order, tile offset, parameterised pitch/offset, single cell → its centre, force-weighted mean, no-load and ≤1 N → null, >9 tiles ignored); typecheck + build + build-storybook pass
  - note: the static CoP is the convex mean legacy drew and is a diagnostic only, never a balance claim; the dynamic CoP is the record's own field, absent on records without `dcop`
- [x] 5.7 Per-record edit persistence (legacy parity with `bf.edits:<id>`): switching records keeps the keys authored on the one you left and restores them on return, refused by name when the stored rig differs
  - evidence: `apps/studio/src/engine/edits.ts` (`loadEdits`/`saveEdits`/`editsMatchJoints`, injectable storage), wired in `App.vue` around every `stage.load` (openRecord, applyBundle, evaluatePhysics); fresh imports win over a colliding id (`restore=false`); clearing a record's keys removes its entry so it cannot resurrect; headless 14/14 (round-trip, id isolation, garbage JSON, per-entry filtering incl. wrong pose length, empty removes, rig name/count mismatch, no storage); typecheck + build + build-storybook pass
- [x] 5.8 Joint locks and multi-select (legacy parity with `S.selSet` + `S.locks`): shift-click extends the selection, a locked joint refuses drag/nudge/slider, and the lock button toggles every selected joint at once
  - evidence: `apps/studio/src/engine/selection.ts` (pure `pick`/`toggleLocks`/`editable`/`isLocked`), wired into `stage.ts` (pointer selection, highlight, lock gates on `nudgeJoint`/`setJoint`) and `App.vue` (inspector select drives the stage selection, Lock button with note, locked list in the poll); headless 13/13 (replace, extend, toggle-off, no-op, all-lock, unlock-all, non-target preserved, mixed, editable per joint, empty unchanged); typecheck + build + build-storybook pass
- [x] 5.9 Undo history survives a reload per record: the undo steps are stored keys-only under `breakfloor.history:<id>`, capped by count (10) and bytes (100 KB), and restored after the record's keys
  - evidence: `history.ts` gained `snapshot`/`hydrate` (hydrate drops redo, since redo points at states never saved); `edits.ts` gained `loadHistory`/`saveHistory` with per-entry validation against the stored joint count; `stage.ts` exposes `exportHistory`/`importHistory` (`HistorySnapshot`, working pose re-derived on restore); `App.vue` saves both stores in `keepEdits` and restores both rig-checked in `restoreEdits`; headless 6/6 (snapshot order/labels, hydrate undo order, empty clears, redo dropped) + 15/15 (round-trip, id isolation, garbage, wrong pose length, count cap keeps newest, byte cap drops oldest, empty removes, rig names/counts, no storage); typecheck + build + build-storybook pass
- [x] 5.10 Workspace backup and restore (legacy parity with `backupAll`/`restoreAll`): one JSON envelope over every record's edits, undo history, the pose shelf and the autosaved sketch, validated whole before anything is written
  - evidence: `apps/studio/src/engine/workspace.ts` (`collectWorkspace`/`exportWorkspace`/`parseWorkspace`/`restoreWorkspace`, injectable storage); ids are discovered from storage keys and each entry is re-parsed by its own store's parser (`parseStoredEdit`/`parseStoredHistory` are now exported from `edits.ts`), so a backup never writes something a reload would reject; restore overwrites only the keys named in the backup and leaves unrelated keys alone; `App.vue` Backup/Restore backup buttons re-read the pose shelf and the current record after restore; `poses.ts` `savePoses` now honestly reports false without storage; headless 21/21 (collect all four stores, round-trip, rejection of not-JSON/wrong app/version/bad edits/poses/sketch, invalid entries dropped, restore counts, unrelated keys kept, no storage); typecheck + build + build-storybook pass
- [x] 5.11 Timeline editing (legacy parity with `insertFrame`/`cutFrame`/`repeatSpan`/`retime`): insert/cut shift the keys after the frame, Repeat copies the loop region (or the key range) right after itself, Retime rescales keys and stage length by the factor
  - evidence: `apps/studio/src/engine/frames.ts` (pure `insertFrame`/`cutFrame`/`repeatSpan`/`retimeKeys`, poses copied not aliased, entries rebuilt sorted so first/last key assumptions hold); `stage.ts` gained a `totalOverride` so the read-only record's length can change, the four actions checkpoint the history once and return a note, and `load()` resets the override; `App.vue` buttons Insert frame / Cut frame / Repeat / Retime with a factor input, each re-syncing the transport; headless 13/13 (shift at frame, shift at 0, clone not alias, cut drops and shifts, cut absent shifts later only, repeat keeps and copies, empty span no-op, retime halves, 1× identity, collision keeps later, clamps to last frame, clamps factor, never below 2); typecheck + build + build-storybook pass
- [x] 5.12 Stage length (legacy parity with `resizeFrames`): Set frames extends or trims the stage between 2 and 600; a trim below the highest key is refused naming that frame
  - evidence: `frames.ts` `trimCheck` (pure; empty map trims freely), `stage.ts` `setLength` (checkpoint once, clamps, moves the playhead inside the new length, resets with `load()`), `App.vue` Frames input + Set frames button kept in sync by `syncTransport`; headless 16/16 including the three trim cases (allowed above the last key, refused at a key with the frame named, empty map allowed); typecheck + build + build-storybook pass
  - [x] support-polygon half of the marker visuals: contact hull + mass-weighted COM projected to the deck, margin readout, on the live record keypoints (`48b1d2b`, wired in `50426f2`)
  - [x] richer Import flow: drag-and-drop plus content-first intake (`intake.ts`) that loads real bundles/records into the stage, imports validated sketches, and labels BVH/2D/NPZ honestly with no fake lift; imported bundles are reversible via Restore session library
  - [x] undoable pose editing: snapshot history in `history.ts` (`createHistory`: capped stack, same-label coalescing so one slider drag is one step, redo cleared on a new edit) used by the stage for joint drags, nudges, key add/delete/clear, mirror, paste and sketch import; Undo/Redo buttons and Cmd/Ctrl+Z / Shift+Z / Y
  - evidence: headless case run 15/15 (hull, segment clamp, mass-weighted COM, inside/outside margin, airborne, degenerate hulls)
  - [x] bone-preserving joint drag: `pose.ts` keeps the authored bone length while the drag sets direction (`keepBoneLength`), wired in the stage's pointer drag; 6/6 headless cases
  - [x] live 3D deck canvas: Deck view mounts the shared stage (one WebGL context moved between containers, keyframes survive navigation) with play/step controls
  - [x] Smooth over the key range: clicking a joint selects it (highlighted), and `smooth.ts` runs the legacy Savitzky–Golay (7, 3) window over the key poses with bone-length re-placement of the target subtree in depth order; one undoable gesture, 13/13 headless cases
  - [x] Plant: `plant.ts` detects contact runs (joint z ≤ 12 mm) that skate (> 2 mm xy drift per frame) and snaps each run to its mean position; keys inside the run take the delta as one undoable gesture (10/10 headless cases)
  - [x] richer Rig flow: the Rig view audits the served contract against declared constants — per-joint table (index, name, served mass fraction, declared render radius with the 16 mm fallback named), Σ mass, and explicit warnings for joints without a radius or radii for joints the rig no longer serves; verified against a live `bf /rig` (25/25 joints, no drift, Σ mass 1.0000)
- [x] 5.13 Mirror move (legacy parity with `mirrorMove`): mirror every authored key at once, joints paired by name (`l_` ↔ `r_`) and x negated, as one undoable gesture
  - evidence: `apps/studio/src/engine/mirror.ts` (pure `mirrorPose`/`mirrorKeys`, unpaired joints keep their row and still flip x, input never mutated); `stage.ts` `mirrorPose` now delegates to it and a new `mirrorAll` checkpoints once and re-derives the working pose; `App.vue` Mirror all keys button; headless 7/7 (pair swap by name, unpaired x flip, no mutation, twice is identity, unknown name, every key mirrored in order, no aliasing); typecheck + build + build-storybook pass
- [x] 5.14 Camera presets (legacy parity with `preset()`): Track / Front / Side / Plan / Force views as spherical yaw/pitch/distance around a target, ported with the legacy numbers
  - evidence: `apps/studio/src/engine/views.ts` (pure `cameraFor` plus `VIEW_PRESETS` with the workbench's own degrees), `stage.ts` `setView` applies position/up/lookAt to the live camera and re-renders, `App.vue` renders one button per preset in the Deck views block; headless 9/9 (front along −y at the legacy target, target kept, side from +x, plan from +z near the origin, track off-axis, +z up everywhere, distance preserved, target copied not aliased); typecheck + build + build-storybook pass
- [x] 5.15 Export record (legacy parity with `Export record`): the served record with the authored keys baked into its keypoints, as an Import-compatible `{ records: [...] }` JSON
  - evidence: `apps/studio/src/engine/bake.ts` (pure `bakeKeys`: validates the record's keypoints before touching them, skips keys outside the record or authored on a different rig by frame number, copies poses so the source record is never mutated); `App.vue` Export record button downloads it and notes what was baked or skipped; headless 11/11 (import-shaped envelope, key replaced, other frames untouched, counts, no source mutation, out-of-range/wrong-rig skipped, record without keypoints exported as-is, malformed keypoints never baked, empty keys is a plain export, joint order kept); typecheck + build + build-storybook pass
- [x] 5.16 Sketch import is rig-checked: a sketch authored on another rig is refused by name before any key is applied
  - evidence: `sketch.ts` `sketchRigError` (pure; checks the file's joint list when present and every key's row count against the live rig, with nothing checked when no rig is loaded); `App.vue` `onSketchFile` refuses with the reason instead of importing; headless 8/8 (matching passes, no/empty rig unchecked, wrong count names both, wrong order refused, missing joint list ok when rows match, short row names the key, every key checked); typecheck + build + build-storybook pass
- [x] 5.17 Export honesty (hardens 5.15): once authored keys are baked, the record's physics-derived fields are dropped and its gate says why, so no number computed for a different motion ships
  - evidence: `bake.ts` `bakeKeys` deletes `force`/`dcop`/`mu_req` and sets `gates.gate1` to `MOTION · authored keys baked; physics not re-run` only when at least one key was baked (legacy's `duplicateMove` marks an unsolved move the same way); an unbaked or all-skipped export keeps the source physics untouched; headless 14/14 including the three new cases (baked drops stale physics, unbaked keeps them, all-skipped keeps them); typecheck + build + build-storybook pass
- [x] 5.18 Eased tween (legacy parity with `EASES`): the in-between pose is smoothstep, not linear
  - evidence: `apps/studio/src/engine/easing.ts` ports the workbench's four easing functions (smooth default, linear, in, out) plus `hermiteAt` and `slope` as pure exports; `stage.ts` `poseAt` now applies `EASES.smooth(t)` between keys, matching legacy's per-joint default; headless 16/16 (endpoints pinned, midpoint 0.5, symmetry, monotonicity over 101 samples, identities, in/out mirroring, range 0..1, default and named lookup, junk fallback, hermite key hits, zero-tangent smoothstep lerp, tangent pull, per-axis slope); typecheck + build + build-storybook pass

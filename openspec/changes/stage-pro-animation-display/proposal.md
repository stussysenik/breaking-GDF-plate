## Why

The 3D stage in `apps/studio` (`apps/studio/src/engine/stage.ts`, `rigify.ts`, `analytics.ts`, `App.vue`) renders overlapping mismatched skeletons (`figure` 25-joint pick spheres colliding with `rigify.skelG` 23-bone lines, leaf stubs, and a translucent blue `skull` sphere), flattens `Figurine shadow` (`shadowG`) into an unlit `depthTest: false` pancake of overlapping grey bars at `z = 2`, draws `Ghost · start` / `Ghost · end` without depth occlusion or joint landmarks, and opens `#modeler` with neon-green `Laser lattice` (`#39ff14`), RGB `XYZ gimbal` sticks, flashing red `Leading limb` overlays, and an accidental `stage.grid` (CCTV 4-up) toggle (`App.vue:2507`). An animator sees debug telemetry soup instead of a crisp, legible animation viewport.

## What Changes

- **Single canonical rig and points display (`stage.ts`, `rigify.ts`, `body.ts`, `App.vue`)**: Eliminate cross-rig double drawing between `figure` (25 solver joints) and `rigify.skelG` (23 metarig bones + translucent `skull` orb + hanging hand/toe stubs). Each `BodyRigId` (`points`, `skeleton`, `rigify`, `smplx-*`, `mixamo-*`) renders one consistent visual layer, shares `Skeleton color` / `Body color` uniformly, aligns `#studio-3d` (`Skeleton`) and `#modeler` (`Limb bones`) naming, and isolates `Figurine points` (`figurineG`) cleanly from animated pose points.
- **Studio ground shadow replacing pancake `shadowG` (`stage.ts`)**: Enable soft shadow mapping (`PCFSoftShadowMap`) with a `ShadowMaterial` deck receiver at `z = 0.5` and clean shadow-casting meshes/capsules plus subtle contact shadow cues under grounded joints — removing the flat `z = 2` `depthTest: false` stick-skeleton projection.
- **Depth-tested, legible keyframe ghosts and onion peels (`stage.ts`, `App.vue`)**: Clarify `Ghost · start` / `Ghost · end` labels to reflect previous/next keyframe poses, render ghosts and onion peels with `depthTest: true, depthWrite: false`, progressive opacity falloff, distinct directional tints, and clean non-zero joint landmarks (no zero-scale dead sphere allocations).
- **Professional 3-point studio lighting and clean analytics defaults (`stage.ts`, `analytics.ts`, `palette.ts`, `App.vue`)**: Replace harsh flat ambient lighting (`AmbientLight(0.95)`) with a 3-point studio rig (`HemisphereLight` + shadow key + rim + tone mapping), default `DEFAULT_LAYERS` telemetry (`com`, `lead`, `flow`, `grid`, `gimbal`) to clean opt-in off, refine `Laser lattice` away from `#39ff14` neon glare, and fix `App.vue:2507` so opening `#modeler` never toggles `stage.grid` (CCTV grid) on.

## Capabilities

### New Capabilities

- `stage-display`: Canonical single-rig rendering (`points`, `skeleton`, `rigify`, `smplx`, `mixamo`), soft studio lighting and shadow-mapped ground shadow, depth-tested directional keyframe ghosts/peels, clean default inspection layers, and isolated figurine proportion overlay.

### Modified Capabilities

- `workbench-editor`: Align `/modeler` and Stage display controls (`Skeleton` naming, `Ghost · prev key` / `Ghost · next key`, `Ground shadow`, decoupled `CCTV grid`), clean first-paint defaults, and visual mock + before/after screenshot verification.

## Impact

- **Studio stage & engine**: `apps/studio/src/engine/stage.ts`, `apps/studio/src/engine/rigify.ts`, `apps/studio/src/engine/body.ts`, `apps/studio/src/engine/analytics.ts`, `apps/studio/src/engine/palette.ts`.
- **Studio UI & registry**: `apps/studio/src/App.vue` (Stage display controls, Modeler stage strip, `UI_ELEMENTS` labels, `#modeler` entry watcher).
- **Tests & visual proof**: Stage rendering/material/layer unit checks in `apps/studio/test/` plus throwaway HTML mock (`docs/mocks/`) and before/after browser screenshots in light and dark themes.
- **Dependencies**: Uses existing `three` renderer only; no new runtime dependency and no change to `packages/bf` physics or `packages/contracts`.

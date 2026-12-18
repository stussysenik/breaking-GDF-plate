## Why

The two-view pipeline now has trustworthy camera geometry: `T_AB(t)` is measured sub-pixel on the room from static features (`z-docs/RESEARCH-MULTIVIEW.md` §9). What it lacks is an instrument to see it. The cross-view dancer gate - 82 px median against a ~25 px target - is judged from scripts and terminal tables, and the Studio renders 3D (three.js 0.183) but has no loader for multiview bundles or motion-1 records. Every future capture decision should be judged against live numbers, not a spreadsheet.

## What Changes

- Add an `mv-bundle-1` contract: take ids, paired fps, declared units (meters, pixels), per-instant `t` and sync `d`, relative pose `T_AB(t)`, intrinsics `K_A`/`K_B`, room points, per-view 2D joints, and the measured room/joint residuals.
- Add `bf multiview bundle` to write that bundle from the paired frames, the refined `T_AB` and the 2D pose output, so today's data becomes loadable.
- Add the Studio multiview stage: two camera frusta at the measured relative pose, the room cloud, 2D joints as view rays, epipolar lines across views, and a per-joint residual table with the 25 px gate.
- Add a motion-1 loader so a validated `bf` record plays as animated 3D joints in the same widget, with trajectory traces and speed/acceleration readouts.
- Fixture-first proof: a fixture `mv-bundle-1` and a fixture motion-1 render headlessly; a malformed bundle is refused with a named error.

## Capabilities

### New Capabilities

- `multiview-viewer`: the `mv-bundle-1` contract and loader, the Studio multiview stage and residual gate readout, and the motion-1 playback path in the same widget.

### Modified Capabilities

(none)

## Impact

- **Contracts**: `packages/contracts/src/index.ts` gains `MvBundle`; motion-1 stays the existing record contract.
- **Python**: `packages/bf/src/bf/multiview/bundle.py` plus a `bf multiview bundle` CLI command; tests round-trip a bundle and recompute every residual from the stored pose.
- **Studio**: new `apps/studio/src/components/MultiviewStage.vue`, `apps/studio/src/engine/multiview.ts`, panel wiring in `App.vue`, and a headless `scripts/multiview.check.ts`.
- **Data**: fixtures under `data/fixtures/` (small, synthetic where needed); no capture footage is committed.
- **Docs**: `z-docs/RESEARCH-MULTIVIEW.md` §9 points at the bundle schema.

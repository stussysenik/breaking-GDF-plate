## Why

Slice 1 can remix one measured 3D revolution, but quality still depends on hand-keying joint poses. The generator exposes only revolutions, tempo, plant side and key step, so the powermove's mechanism — pivot, pelvis orbit, yaw, trunk, leg phase, contact schedule — is frozen inside the source. The stage also spends attention on anatomical decoration (ribs, skull detail, muscle volumes) that does not improve motion and reads as a medical model rather than a dancer.

## What Changes

- Add a **mechanism record** as the modeler's primary authoring state: template, plant pivot, pelvis orbit (radius, height, plane tilt), yaw (revolutions, direction, tempo curve), trunk (tilt, roll, twist), legs (tuck/extend phase, straddle), contact schedule, plant side, BPM and key step.
- Add a Python generator, `bf/powermove.py`, that expands a mechanism into Pose keys and IK joint keys with the closed seam by construction. Expose it as `POST /generate` on `bf serve` and `bf powermove generate` on the CLI, so one implementation owns the numbers.
- Replace joint-slider-first authoring with **stage handles**: orbit ring, plant pivot, yaw ring, trunk arc, hand and foot targets, mm/degree readouts, deck snapping and onion skin. Joint sliders remain as fine trim.
- Add a **timeline** carrying the beat grid, phase bands, key diamonds, loop-seam marker and per-frame gate failures. A failed frame is one click away.
- Add a **curve panel** for pelvis XYZ, yaw, tilt, roll and contact targets, with C1 tangents and a kink warning before solving.
- Add a **contacts panel**: per-joint intervals, an auto schedule from the template, pin/slip, and load share.
- Add a **gate panel** that evaluates baked keys through the existing `/solve` and Gate 1, names every failure by joint/frame/limit, and never shows a fake green.
- **Demote anatomy.** The default stage becomes a neutral movement mannequin with human proportions. The skeleton overlay becomes a debug view of joint centres and bone axes. Ribcage, skull detail and muscle volumes leave the default and survive only behind a debug toggle.
- Persist mechanism, panel layout and undo/redo through the guarded storage boundary; export keys JSON and `motion-1`.

## Capabilities

### New Capabilities

- `powermove-modeler`: the mechanism record, its generator, stage handles, timeline, curve/contact/gate panels, body presentation, persistence and export.

### Modified Capabilities

<!-- none: the desktop `workbench-editor` and web `web-viewer` specs describe other surfaces -->

## Impact

- **Python core**: new `packages/bf/src/bf/powermove.py`; `cli.py` and `serve.py` gain the generate path; `packages/bf/tests/test_bf.py` gains mechanism and seam tests.
- **Contracts**: `packages/contracts/src/index.ts` gains the mechanism and generated-keys types.
- **Studio**: `apps/studio/src/App.vue`, `stage.ts`, `rigify.ts`/`humanoid.ts`, `style.css`, plus new engine modules for mechanism, timeline, curves, contacts and gates; headless `scripts/*.check.ts`.
- **Docs**: `docs/modeler.md` slices 2–4 become the implementation contract; `JOURNAL.md` and `DOCS.md` record the measured result.
- **No record-contract break**: generated keys use the existing `motion-1` and Pose-key shapes.

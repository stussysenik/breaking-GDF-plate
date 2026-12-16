## Why

BRACE is the largest openly usable breaking dataset — 334,020 COCO-17 frames, 119,927 labelled powermove — but its single view cannot supply depth. This repo measured the lift at 14.94 % of stature MPJPE, depth-sign agreement 0.41–0.77, and 95 % unsupported frames on BRACE 2013. BRACE can still supply what the modeler lacks: real tempo, phase, joint-angle trajectories, contact-switch timing and silhouette. Today that value is unused; the generator's timing comes from one 3D reference.

## What Changes

- Add `bf brace basis`: for a move family, torso-normalize and gate each segment, extract 2D joint-angle trajectories, a phase signal, contact runs and tempo, align cycles by DTW, then emit a `basis-1` JSON with the mean cycle, PCA components, variance explained, coverage, contact-switch phase and a silhouette envelope.
- Add a documented **labelling step**: inventory the BRACE `move` values; if they are coarse (toprock / footwork / powermove), label a seed set of powermove segments per move family and record the protocol. Clustering is a fallback, never a silent guess.
- Add `basis-1` to the shared contracts and a Studio loader.
- Add a **basis panel**: coefficient sliders for the K components, phase offset, tempo scale, coverage and reconstruction error. The mechanism generator consumes the basis to set phase curves and style.
- Add a **BRACE 2D ghost pane**: camera-matched, scrub-synced, with phase error, joint-angle RMSE and silhouette IoU readouts. The ghost is a reference, never a source; no depth is lifted.
- **Licence quarantine**: every basis file carries S-Lab 1.0 non-commercial, stays out of `apps/web/records.json`, and a guard test asserts it.
- Acceptance: a held-out cycle reconstructs at ≤ 8° mean joint-angle error at 95 % variance (or a named, measured target if the data does not reach it), coverage is reported next to every number, and no 3D quantity is emitted.

## Capabilities

### New Capabilities

- `motion-basis`: BRACE 2D phase/angle basis extraction, the `basis-1` contract, the Studio basis panel and ghost, and the licence guard.

### Modified Capabilities

<!-- none: `motion-2d` stays the record/analysis contract; this change adds a derived basis artifact -->

## Impact

- **Python core**: new `packages/bf/src/bf/basis.py`; reuses `analyze2d.py` normalization, gate and contact runs; `cli.py` gains `bf brace basis`; tests cover cycle alignment, reconstruction and the licence tag.
- **Contracts**: `packages/contracts/src/index.ts` gains the `Basis` type.
- **Studio**: new `apps/studio/src/engine/basis.ts`, a basis panel in `App.vue`, a 2D ghost in `stage.ts`, and `scripts/basis.check.ts`.
- **Data**: `data/basis/*.json` is derived from BRACE and therefore development-only; it is gitignored and never shipped.
- **Docs**: `docs/modeler.md` slice 5 becomes the implementation contract; `docs/RESEARCH-2D3D.md` stays the evidence for why this is a basis, not a lift.

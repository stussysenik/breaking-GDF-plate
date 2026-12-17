## Why

Generated powermove motion has no real reference foundation: its timing and limb paths are authored phase programs, which is why "the motion is really bad" was the owner verdict. The repo now has the three pieces a foundation needs — BRACE as a labelled 2D index (334,020 COCO-17 frames, 119,927 labelled powermove, single view only), a working MediaPipe 1.4.0 harness in `pose-venv` with a sample extraction (`wm57.npz`), and the fiber depth module (`bf/depth.py`: `z = ±√(L² − d²)`, branch chosen by continuity/prior) — but no pipeline joins them into a reference record. AIST++ gBR is unusable as a loop source (pelvis ~1800 mm, hands never below ~1500 mm, 0 % inverted frames), no local 3D powermove mocap exists (BRACE is 2D-only, GVHMR is licence-gated), so the working foundation is 2D reference plus constrained depth until real 3D data exists.

## What Changes

- Add a **reference pipeline**: `bf reference build` takes a BRACE-indexed segment (move family, dancer id, shot bounds, contact labels) → re-extracts 2D pose with MediaPipe on the source video → normalises the camera on the pelvis (scale and rotation) → solves depth per bone with the fiber formula and branch continuity → writes a `reference-1` JSON record.
- **Depth is negative space, not coordinates**: every bone's depth magnitude is `fiber_depth(bone_length, in_plane)` = `sqrt(L² - d²)`; the sign comes from `choose_branch(magnitudes, prior)` using continuity, contacts and symmetry; an impossible in-plane projection longer than the bone clamps depth to zero and increments a measurement-error count.
- **Constraint family intersects the fiber**: first hand/foot deck support, hip levels, shoulder levels, head tracking, body form/structure, bilateral symmetry and seam periodicity act as set intersection `S = F ∩ contact ∩ symmetry ∩ ROM ∩ seam-periodic`, choosing the point nearest the previous frame. The solver records which constraints were active and the acceptance residual per frame.
- Add the **reference-1 contract** and a Studio loader so a reference cycle can be previewed next to generated mechanisms; provenance records source id, BRACE segment, MediaPipe version, and per-frame residual/confidence.
- **Honesty rules**: no single-view 3D ground-truth claim; BRACE is research-use only and never redistributed; the record states depth-sign confidence and impossible-projection counts, and a frame that cannot be solved is named rather than guessed.
- Keep the retargeting / signature-match side in `powermove-retarget-mechanism-match`; this change ends where a validated `reference-1` record exists.

## Capabilities

### New Capabilities

- `reference-foundation`: BRACE-indexed MediaPipe 2D extraction, pelvis camera normalisation, fiber depth solve, constraint intersection, and the `reference-1` record with honest provenance.

### Modified Capabilities

(none)

## Impact

- **Python core**: new `packages/bf/src/bf/reference.py` orchestrating `bf/brace.py` index lookup, the MediaPipe pose-venv runner (subprocess boundary, since the global MediaPipe install is broken), `bf/depth.py` (`fiber_depth`, `choose_branch`), new constraint intersections over the depth fiber, and record export; `bf reference build|show` CLI in `cli.py`.
- **Data**: `data/references/<move>.json` (`reference-1`), corpus pointer to BRACE source videos (no BRACE video/annotation redistribution), `pose-venv` harness scripts documented under `scripts/`.
- **Contracts**: `packages/contracts/src/index.ts` gains `ReferenceRecord`.
- **Tests**: new `packages/bf/tests/test_reference.py` plus extending `test_depth.py` for constraint intersection, impossible-projection clamping, and branch continuity; fixture records for one short cycle.
- **Docs**: `JOURNAL.md`, `LEARNING.md`, and `z-docs/RESEARCH-2D3D.md` updated with measured residuals and pipeline limits.

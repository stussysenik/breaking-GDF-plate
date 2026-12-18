## Context

`T_AB(t)` is sub-pixel on the room, but the dancer correspondence gate (82 px vs 25 px) lives in terminal tables only. The Studio already renders 3D with three.js 0.183 and has viewer-split mocks (`docs/mocks/2026-12-11-viewer-split/`); it has no multiview data path at all.

## Goals / Non-Goals

**Goals:**

- See today's multiview data: cameras, room, 2D joints and the live 82 px -> 25 px gate.
- One widget for 2D+camera bundles and validated 3D motion-1 records.
- Prove the widget with fixtures and the real Take 2 bundle; no fake success.

**Non-Goals:**

- No new pose estimator (that is `multiview-pose-upgrade`).
- No triangulated 3D claim from unvalidated correspondence.
- No second viewer: this extends the Studio's existing three.js stage.
- No capture control or recording in this change.

## Decisions

1. **One widget, two sources.** The same stage renders `mv-bundle-1` (cameras + 2D) and `motion-1` (3D joints); the loader decides, the stage does not branch.
2. **The residual is the product.** Every joint shows its cross-view epipolar residual against the 25 px gate; colour marks pass/fail only, the surface stays monochrome.
3. **Fixtures test code, the Take 2 bundle tests truth.** Synthetic fixtures pin the loaders; the real bundle is the honest readout.
4. **Units are in the file.** Meters and pixels are declared in the header; a unit-less bundle is refused.
5. **No new dependency.** three.js 0.183 is already the Studio renderer.

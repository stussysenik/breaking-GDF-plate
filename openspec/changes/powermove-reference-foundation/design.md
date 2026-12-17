## Context

The sprint verdict on generated motion is that it lacks a real reference foundation. Research already settled what is available on this machine:

- **BRACE**: 334,020 COCO-17 frames, 119,927 labelled powermove, single view, no depth. It is the largest openly usable breaking dataset and is the seed for labels, phases, contact timing, tempo and shot bounds — not a 3D driver.
- **AIST++ gBR**: rejected as a powermove loop source (pelvis ~1800 mm, hands never below ~1500 mm, 0 % inverted frames). Do not re-scan.
- **No 3D mocap**: local powermove 3D data absent; GVHMR is licence-gated; CMU #85/#90 exist as a cross-check lead only.
- **MediaPipe harness**: `pose-venv` has mediapipe 1.4.0; `wm57.npz` extraction exists. The global install is broken so the pipeline must call the venv python through a subprocess boundary.
- **Fiber depth**: `bf/depth.py` implements `fiber_depth(length, in_plane)` and `choose_branch(magnitudes, prior)`; `test_depth.py` covers the 3D → 2D → 3D round trip and mirrored-branch rejection.
- **Formulation endorsed by owner**: 2D gives segments/projection; depth is the negative space `z = ±√(L² − d²)`, never random coordinates plus math. Constraints intersect on the fiber.

```mermaid
flowchart LR
    A[BRACE index segment] --> B[MediaPipe 2D extraction]
    B --> C[Pelvis camera normalisation]
    C --> D[fiber_depth: sqrt L2 - d2]
    D --> E[choose_branch by continuity]
    E --> F[Constraint intersection: contact, levels, symmetry, ROM, seam]
    F --> G[reference-1 record with residuals]
```

## Goals / Non-Goals

**Goals:**
- One command builds a `reference-1` record from a BRACE-indexed segment: MediaPipe 2D → pelvis normalisation → constrained fiber depth.
- Constraint intersection (contact, hip/shoulder levels, head tracking, body form, symmetry, seam) selects the fiber point; residuals recorded.
- Honest provenance and uncertainty on every record.
- Studio can preview a reference cycle without changing current keys.

**Non-Goals:**
- No learned 3D lifter (GVHMR or similar) and no AIST++ gBR loop source.
- Not the retargeting step: converting a `reference-1` cycle to `key_poses` and matching a mechanism signature belongs to `powermove-retarget-mechanism-match`.
- No redistribution of BRACE videos or annotations; corpus stays local/external, records carry only derived keypoints and provenance.

## Decisions

1. **BRACE is an index, not a record.** `bf/brace.py` already exposes labels/segments; the reference pipeline reads segment metadata (move family, dancer, source video id, frame range) and runs MediaPipe on the local source clip. It never copies BRACE annotations into `reference-1`.
2. **Camera normalisation on the pelvis.** Per frame, translate the root to the pelvis and scale by the in-plane hip width or torso projection relative to the rig proportion; the camera convention stays the repo's image-plane world (X/Z screen axes, depth as the third axis consistent with `lift.py`). Record the normalisation scale per frame.
3. **Fiber solve with branch continuity.** For each bone with known length `L` and in-plane displacement `d`, magnitude is `sqrt(max(L² − d², 0))`. Sign chosen by minimizing change from the previous frame's depth vector under active constraints — contact fixes the deck joint's depth exactly (`z_ground = 0` for hands), symmetry mirrors the branch, seam ties frame end to frame start. `choose_branch` already encodes the continuity/prior rule; it is extended to take constraint masks.
4. **Constraint intersection ordering.** Contact and deck pin first (hard), then bilateral symmetry, then level constraints (hips/shoulders/head), then ROM and structure soft residuals. The point minimizing weighted residual against the prior is selected; if hard constraints yield an empty set, the frame is marked unsolved and named — never dropped silently.
5. **Measurement error is data.** `d > L` clamps depth to 0 and counts `impossible_projection`; per-frame residual arrays and confidence margins travel in the record. A reviewer can see how much of the depth came from geometry versus branch choice.
6. **Subprocess MediaPipe boundary.** `reference.py` shells out to `pose-venv/bin/python` with a request JSON and reads keypoints back; the main `bf` environment does not import MediaPipe. This keeps the broken global install out of the dependency graph and makes the extraction step reproducible.

## Risks / Trade-offs

- [Single-view branch ambiguity remains near 50 % for some limbs] -> State it in the record (confidence/margin), use constraints and continuity, and treat reference depth as a prior for motion, not as truth; never report a mocap-grade label.
- [BRACE fold/depth leaks or mirrored labels] -> Camera normalisation on pelvis plus hip-width sign; flag records whose torso normal flips abruptly.
- [MediaPipe jitter on fast spins] -> Resample on the 60 fps grid, smooth only within bounds (monotone limiter), record raw vs smoothed residual.
- [Corpus licensing] -> Local extraction only; records store derived keypoints and source references; no video or BRACE annotation redistributed.
- [Constraint contradictions across frames] -> Name unsolved frames and fall back only to continuity with an explicit `unsolved` flag; downstream retarget must see it.

## Context

The Studio plays 3D motion only (`motion-1`: 25 joints in millimetres), while the largest openly usable breaking dataset is 2D: BRACE, 334,020 COCO-17 frames, 119,927 labelled powermove, S-Lab 1.0 non-commercial. The repo's own measurement of BRACE powermove keypoints sets the constraints for this design: the keypoint score is exactly `1.0` everywhere (no NaNs), the within-segment shoulder width varies 6.6x at the median (10.9x p90, 56x max), and rigid-bone 2D length CV is 0.34-0.46. Two consequences follow: the confidence channel is uninformative, and pixels cannot be treated as a metric space. The 3D lift is not the bridge here; it already fails structurally on this data (`JOURNAL.md:1002`).

## Goals / Non-Goals

**Goals:**
- Play 2D and 3D records through one viewer and one transport.
- Make 2D analysis honest: torso-normalized, geometrically gated, coverage reported.
- Keep 2D records from ever reaching the physics gates.

**Non-Goals:**
- Lifting BRACE to 3D (measured as unsound; see `JOURNAL.md:1002`).
- Calibrating camera intrinsics or extrinsics.
- Force, centre of pressure, or spin analysis for 2D records.
- Shipping BRACE-derived data in the product (licence).

## Decisions

1. **One record schema with a `space` discriminant, not two schemas.**
   `space: "3d"` keeps `motion-1` untouched; `space: "2d"` adds pixel keypoints, per-frame torso scale, box, and gate flags. Alternative: a separate `motion-2d` schema. Rejected because every consumer (loader, transport, viewer, library) would fork in two, and the 2D record is a projection of the same joint set.

2. **2D intake is direct from the parquet, never lifted.**
   `bf brace motion --space 2d` preserves COCO-17 `x, y`, the box, the segment identity and the licence. Alternative: lift and drop z. Rejected because it invents a depth the data does not carry and then hides it.

3. **Normalize by the torso diagonal (shoulder midpoint to hip midpoint).**
   Every distance metric divides by it per frame. Alternative: shoulder width. Rejected as the primary because shoulder width is itself a projection that collapses when the torso faces the camera; the diagonal mixes both trunk axes. This is a proxy for scale, not a calibration, and the design says so in the record.

4. **Gate on geometry, never on confidence.**
   A frame fails when a normalized bone leaves the rig's plausible ratio band or the torso collapses below a floor. Justification is measured: BRACE scores are constant `1.0`, so a confidence gate is a no-op that would certify occluded frames.

5. **Coverage is part of every metric.**
   Each metric carries the fraction of gated frames it was computed over. A number without coverage is not allowed in a panel.

6. **Split metric implementations by need, keep them honest with golden vectors.**
   Frame-local metrics (normalization, gate, symmetry, contact runs) live in the Studio TypeScript engine so panels update live. Batch metrics (tempo summary, DTW to a reference) live in `packages/bf/src/bf/analyze2d.py` and are written as a sidecar JSON. Risk of divergence is handled by a shared golden-vector fixture that both read in tests.

7. **Render 2D in the existing stage with a locked orthographic camera.**
   Alternative: a second canvas. Rejected: the transport, selection and panel plumbing are shared, and the camera lock is one mode on the existing stage.

8. **`space` is optional on read, default `"3d"`.**
   No existing record breaks; the writer always emits it.

## Risks / Trade-offs

- [Torso normalization is meaningless when the torso itself is occluded] -> the gate flags those frames and the coverage number exposes the loss; no metric is silently computed over them.
- [A camera cut inside a segment passes the gate but changes the viewpoint] -> normalization absorbs zoom but not rotation; the record reports the within-segment scale range as a drift indicator, and the analysis treats it as a quality label rather than auto-splitting (splitting is an open question).
- [Two implementations of the same metric drift apart] -> golden-vector fixture shared by the Python and TypeScript tests.
- [2D numbers get read as 3D numbers] -> `2D (unverified)` label, space labels in the library, and 3D-only panels disabled with a reason.
- [BRACE licence leaks into shipped data] -> the Studio never writes 2D BRACE records into `apps/web/records.json`; a test asserts it.

## Migration Plan

- Contracts: add the optional `space` field and the 2D variant; existing consumers read 3D unchanged.
- Python: add `--space 2d` to `bf brace motion` and `analyze2d.py`; no change to the lift path.
- Studio: add the 2D adapter, flat view mode, panels and disabled reasons; no change to 3D playback.
- Rollback: 2D records are additive files; removing the adapter leaves 3D untouched.

## Open Questions

- What fps do BRACE segments carry? Until known, tempo is reported in frames, not beats per minute.
- Should a segment be split at detected camera cuts, or only labelled?
- Does the reference-dancer DTW run per joint or on the torso-normalized full pose?

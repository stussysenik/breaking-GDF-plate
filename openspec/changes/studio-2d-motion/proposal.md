## Why

The openly available breaking data is mostly 2D (BRACE: 334,020 COCO-17 frames, 119,927 labelled powermove), while the Studio only plays 3D motion and the analysis only speaks millimetres. Supporting both spaces lets the Studio show every legally usable source and lets the analysis say honestly what a single 2D view can and cannot measure. Measured on BRACE powermove: the keypoint score is exactly `1.0` on every joint of every frame (no NaNs, 4,077,518 finite xy values), within-segment shoulder width varies 6.6× at the median (10.9× p90, 56× max), and rigid-bone 2D length CV is 0.34–0.46. Pixels are not a metric space and occlusion is unflagged, so 2D support is a first-class contract, not a z-flattened 3D record.

## What Changes

- **One motion record, two spaces**: the record contract gains a `space` discriminant. `"3d"` keeps the current `motion-1` shape (25 joints in mm). `"2d"` carries per-joint `x, y` in pixels, per-frame torso scale, an optional floor/box line, a per-frame plausibility flag, and its source/ licence.
- **2D intake from BRACE**: `bf brace motion --space 2d` writes the 2D record directly from the parquet shards, no lift. The parquet reader stays development-only (S-Lab 1.0 non-commercial); nothing derived from BRACE ships.
- **Torso-normalized, geometrically gated**: every 2D frame is normalized by the torso (shoulder/hip midpoint distance) and gated by geometric plausibility (bone-length ratio against the normalized rig, torso collapse). Confidence is kept in the schema but MUST NOT gate anything, because BRACE proves it is constant.
- **Scale-free 2D analytics**: joint angles, left/right symmetry about the hip midpoint, contact timing against the box bottom, tempo from frame counts, DTW against a reference dancer. Every metric reports the fraction of frames that passed the gate.
- **Studio renders both spaces**: 2D records play in an orthographic flat view beside the 3D sources; 2D-only analysis panels appear for them; 3D-only panels (CoP, spin, hinge ROM) are disabled with their reason instead of faked.
- **2D never reaches the physics gates**: 2D records stay labelled `2D (unverified)` and are never promoted to human validation.

## Capabilities

### New Capabilities

- `motion-2d`: the 2D motion record variant, BRACE intake, torso normalization, geometric plausibility gating, coverage reporting, and the scale-free analysis metrics.

### Modified Capabilities

- `workbench-editor`: the Studio workbench gains a flat 2D view, 2D analysis panels, and the rule that 3D-only panels are disabled with a reason for 2D records.

## Impact

- **Contracts**: `packages/contracts/src/index.ts` (record variant with `space`, 2D keypoint shape, gate flag).
- **Python core**: `packages/bf/src/bf/brace.py` (2D emission), `motion.py` (schema `motion-2` or `motion-1` with `space: "2d"`), `cli.py` (`bf brace motion --space 2d`), a new `packages/bf/src/bf/analyze2d.py` (normalize, gate, metrics).
- **Studio**: `apps/studio/src/engine/mocap.ts` (2D adapter), `analytics.ts` (space-aware analytics), `App.vue` (flat view, panels, disabled reasons).
- **Data**: `/Users/s3nik/Desktop/breaking-lab/data/keypoints/*.parquet` (BRACE, development-only, outside the repo).
- **Licences**: BRACE is S-Lab 1.0 non-commercial; AIST++ research-only. Nothing derived from either ships in `apps/web/records.json`.

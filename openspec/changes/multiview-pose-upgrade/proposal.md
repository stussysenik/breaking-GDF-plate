## Why

Cross-view joint correspondence is the open gate: under a sub-pixel room pose the dancer's joints still disagree by 82 px median. Sharpness selection and pose-shape offset searches do not move it, so the cause is landmark quality (MediaPipe's viewpoint-dependent output) or identity (the most prominent dancer in A is often a different person in B) - `z-docs/RESEARCH-MULTIVIEW.md` §9. No 3D output is allowed until this gate passes.

## What Changes

- Add a baseline harness: current MediaPipe over paired instants whose room residual is < 5 px, per-joint epipolar agreement under `T_AB`, written as JSON.
- Repair the RTMPose path (mmcv chain) inside the throwaway `/tmp/rf/venv`, or bring Sapiens; score every estimator on the same instants with the same measure.
- Reuse the assignment machinery (`assign.py`): per-person pose per view, Hungarian on epipolar cost with a margin, temporal continuity as the tie-breaker; report identity flips separately from landmark error.
- Gate: median cross-view agreement < 25 px on accepted instants. Below the gate no 3D claim; triangulation runs only as a labelled diagnostic.
- Record every number in `z-docs/RESEARCH-MULTIVIEW.md` §9 and the settled facts in `LEARNING.md`.

## Capabilities

### New Capabilities

- `multiview-pose`: the same-measure estimator harness, cross-view identity assignment, and the 25 px correspondence gate.

### Modified Capabilities

(none)

## Impact

- **Scripts**: a baseline harness in the repo; estimator experiments stay in `/tmp/rf/venv`; no new runtime dependency for the product.
- **Docs**: `RESEARCH-MULTIVIEW.md` §9 gets the estimator table; `LEARNING.md` gets the settled facts.
- **Contracts**: none - this change produces a measurement, not a shipped format.
- **Widget**: the residual table from `multiview-motion-widget` is the live instrument for the gate.

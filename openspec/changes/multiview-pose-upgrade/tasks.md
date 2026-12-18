## 1. Baseline

- [x] 1.1 `scripts/pose_baseline.py`: MediaPipe on N paired instants with room residual < 5 px, per-joint epipolar agreement, JSON out - 60 instants, 1557 joints, median 85.0 px
- [x] 1.2 Record baseline medians and the exact instants in RESEARCH-MULTIVIEW §9 - estimator table + CI95 recorded; per-instant rows in `data/multiview/baseline-*.json`

## 2. Better landmarks

- [x] 2.1 Repair the RTMPose mmcv chain in /tmp/rf/venv with pinned versions, documented - mmcv-lite 2.0.1, meta-path stub for `mmcv.ops.*`, `setuptools==75.8.0`, `torch.load(weights_only=False)`; documented in §9
- [x] 2.2 If RTMPose stays broken, install Sapiens in /tmp/rf/venv and record the choice - not needed: RTMPose runs; Sapiens never installed
- [x] 2.3 Score each estimator on the same instants with the same measure; one table - MediaPipe-33 85.0, MediaPipe-COCO17 76.8, RTMPose 66.4 px; CI95 overlap, RTMPose better point estimate only

## 3. Identity

- [x] 3.1 Per-person pose per view; Hungarian on epipolar cost with margin (assign.py) - `assign2.py`: 90 instants, margin > 50 px at 89/90
- [x] 3.2 Temporal continuity as tie-breaker; count identity flips - 30 px continuity bonus on nearest-centre tracks; flips 0
- [x] 3.3 Report identity flips separately from landmark error - flips 0 vs cost median 100 px: identity is not the error

## 4. Gate

- [x] 4.1 Gate: median cross-view agreement < 25 px on accepted instants - else iterate or record why not - FAIL recorded: 66.4 px (RTMPose) / 85.0 px (MediaPipe) vs 25 px. Not pairing (flat full-lag scan), not identity (0 flips), not landmarks (4.9 px estimator agreement), not resolution (2x equivariant). Causes: unverified time pairing (content does not confirm -5 s), planar-degenerate T_AB off-plane, unknown per-camera K. §9 + LEARNING.md. Update: K since validated by Manhattan vanishing points (T2A 715.8 px, T2B plausible frames 711.7, prior 720) - pairing and the planar T remain.
- [ ] 4.2 After the gate only: triangulate as a diagnostic and load in the widget - not reached (gate failed); the widget already loads today's data as a labeled diagnostic from multiview-motion-widget. Error budget §9: the two unresolved rows (time pairing, T_AB translation direction) need capture-side information (a clap marker, a second visible plane); software levers (BA, RTMPose, ReID) act on minor rows only
- [x] 4.3 Update RESEARCH-MULTIVIEW §9 and LEARNING with the numbers - 2026-12-18 block in both

## 5. Owner-directed diagnostic

- [x] 5.1 (2026-12-18) Show the triangulated 3D result on the 25-joint bf rig in the widget, above-gate included, labeled `above gate - not a measurement` - `apps/studio/src/engine/mvrig.ts` + `test/mvrig.test.ts` (12 tests, rig tables pinned against `rig.py`), stage toggle in `MultiviewStage.vue`; unit-baseline scale, shape only

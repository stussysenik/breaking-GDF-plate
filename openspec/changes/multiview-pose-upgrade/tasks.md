## 1. Baseline

- [ ] 1.1 `scripts/pose_baseline.py`: MediaPipe on N paired instants with room residual < 5 px, per-joint epipolar agreement, JSON out
- [ ] 1.2 Record baseline medians and the exact instants in RESEARCH-MULTIVIEW §9

## 2. Better landmarks

- [ ] 2.1 Repair the RTMPose mmcv chain in /tmp/rf/venv with pinned versions, documented
- [ ] 2.2 If RTMPose stays broken, install Sapiens in /tmp/rf/venv and record the choice
- [ ] 2.3 Score each estimator on the same instants with the same measure; one table

## 3. Identity

- [ ] 3.1 Per-person pose per view; Hungarian on epipolar cost with margin (assign.py)
- [ ] 3.2 Temporal continuity as tie-breaker; count identity flips
- [ ] 3.3 Report identity flips separately from landmark error

## 4. Gate

- [ ] 4.1 Gate: median cross-view agreement < 25 px on accepted instants - else iterate or record why not
- [ ] 4.2 After the gate only: triangulate as a diagnostic and load in the widget
- [ ] 4.3 Update RESEARCH-MULTIVIEW §9 and LEARNING with the numbers

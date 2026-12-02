## ADDED Requirements

### Requirement: Optional generalized coordinates and physics sandbox metadata
A solved record MAY carry `qpos`, shape `(T, NQ)` matching the 22-capsule MJCF generalized coordinates, and `meta["physics"]` recording `solver_mode` (`"projected" | "mujoco_sim"`), `assist_pct`, and `stiffness_scale`. `bf validate` SHALL check `qpos` frame count against `keypoints` when present while remaining compatible with v1 records without `qpos`.

#### Scenario: qpos frame mismatch rejected
- **WHEN** `qpos` has `90` rows and `keypoints` has `120`
- **THEN** `bf validate` exits non-zero and reports both frame counts

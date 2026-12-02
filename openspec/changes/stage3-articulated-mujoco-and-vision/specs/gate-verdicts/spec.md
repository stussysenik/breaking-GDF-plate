## ADDED Requirements

### Requirement: Exploratory physics assist disqualifies Gate 1
Whenever `SolveConfig.assist_pct > 0`, Gate 1 SHALL report `FAIL` naming the active assist percentage (`assist X% active: set assist to 0% for Gate 1`), ensuring exploratory training wheels can never emit a false `PASS`.

#### Scenario: Assisted simulation fails Gate 1 honestly
- **WHEN** any move is solved with `mode = "mujoco_sim"` and `assist_pct = 35`
- **THEN** Gate 1 status is `FAIL` and its reason states `assist 35%`

### Requirement: Ballistic zero-contact intervals require zero horizontal acceleration
During any zero-contact interval (`contact count == 0`), Gate 1 SHALL permit `total_fz <= 0.05 BW` AND horizontal COM acceleration `|a_xy| <= 0.5 m/s²`, failing on `unsupported_frames` whenever non-ballistic thrust appears mid-air.

#### Scenario: Non-ballistic mid-air horizontal thrust fails
- **WHEN** a frame has zero active contacts and horizontal acceleration `|a_xy| = 3.0 m/s²`
- **THEN** Gate 1 counts that frame in `unsupported_frames` and fails

## MODIFIED Requirements

### Requirement: The manifest states the angular accounting
`meta["angular"]` SHALL hold `h_peak_kg_m2_s`, `hz_peak_kg_m2_s`, `spin_torque_nm`, `tipping_torque_nm`, `vertical_torque_nm`, `grip_torque_nm`, `shear_torque_nm`, `unmet_torque_nm`, and the law, so both vertical-only force bounds and 3D shear spin coupling are self-contained in the record.

#### Scenario: Present on every solved record
- **WHEN** any move is solved
- **THEN** `meta["angular"]` exists, `vertical_torque_nm` is `0.0`, and `shear_torque_nm` states the z-couple supplied by horizontal contact shear

## ADDED Requirements

### Requirement: Optional 3D wrench and generalized coordinate arrays preserve v1 compatibility
A record MAY include `mu_req` `(T,)` float32, `shear` `(T, 9, 4, 2)` float32, and `qpos` `(T, NQ)` float32 alongside `meta["physics"]` (`mode`, `assist_pct`, `stiffness_scale`, `contact_surfaces`). `bf validate` SHALL check shape alignment with `keypoints.shape[0]` and finiteness whenever present while accepting v1 records that omit them.

#### Scenario: Valid optional physics arrays
- **WHEN** a record carries `shear (T, 9, 4, 2)` and `qpos (T, NQ)` matching `T` frames
- **THEN** `bf validate` exits `0`; mismatched frame counts or non-finite entries fail validation naming the array

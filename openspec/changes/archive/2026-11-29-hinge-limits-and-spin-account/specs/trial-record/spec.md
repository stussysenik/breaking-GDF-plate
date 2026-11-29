## ADDED Requirements

### Requirement: `spin` is an optional, frame-aligned array
A record MAY carry `spin`, shape `(T, 3)`, in `kg m^2/s`, holding the angular momentum about the centre of mass. When present it SHALL have one row per keypoint frame and `bf validate` SHALL reject a wrong rank or a frame count that disagrees with `keypoints`.

A reader that does not need `spin` MUST accept a record without it, because contract v1 predates the field.

#### Scenario: Frame mismatch
- **WHEN** `spin` has 100 rows and `keypoints` has 120
- **THEN** validation fails and reports both counts

#### Scenario: Backwards compatible
- **WHEN** a record has no `spin`
- **THEN** validation passes and the viewer shows no spin display

### Requirement: The manifest states the angular accounting
`meta["angular"]` SHALL hold `h_peak_kg_m2_s`, `hz_peak_kg_m2_s`, `spin_torque_nm`, `tipping_torque_nm`, `vertical_torque_nm` and the law, so a reader can check the numbers without re-deriving them.

#### Scenario: Present on every solved record
- **WHEN** any move is solved
- **THEN** `meta["angular"]` exists and `vertical_torque_nm` is `0.0`

# trial-record Specification

## Purpose
The one file every part of the system reads and writes: shapes, units, channel order, provenance, and the measured evidence behind the loop-seam decision.
## Requirements
### Requirement: Record is one file with named arrays
The system SHALL persist a trial as a single `.npz` containing `force`, `keypoints`, `K`, `R`, `t`, `cue`, `fps`, `subject_mass_kg`, `subject_height_mm`, `gates`, and `meta`. No field may live in a sidecar file.

#### Scenario: Round trip
- **WHEN** a solved record is written and read back
- **THEN** every array is present, `force.shape == (T, 9, 4)`, and `keypoints.shape == (T, 25, 3)`

#### Scenario: Missing field
- **WHEN** a record omits `force`
- **THEN** validation fails and names `force` as the missing field

### Requirement: Units and axes are fixed
The record SHALL use millimetres for length, newtons for force, seconds for time, and kilograms for mass. Axes SHALL be right-handed with `+Z` up, `+X` to the dancer's right, `+Y` forward, and the deck surface at `z = 0`.

#### Scenario: Axis check
- **WHEN** a keypoint lies on the deck
- **THEN** its `z` coordinate is `0` within `0.5 mm`

### Requirement: Cell channel order is fixed
The four channels of a tile SHALL be the four vertical load cells in quadrant order `Q0=(+x,+y)`, `Q1=(-x,+y)`, `Q2=(-x,-y)`, `Q3=(+x,-y)`, each offset `85 mm` from the tile centre. Channel values SHALL be vertical force in newtons, positive in compression.

#### Scenario: Channel identity
- **WHEN** a record is validated
- **THEN** the manifest declares `channel_order = ["Q0","Q1","Q2","Q3"]` and validation rejects any other order

### Requirement: Validation names the failure
The `bf validate <file>` command SHALL exit `0` on a conforming record and non-zero on any violation, printing one line per violation with the field and the observed value.

#### Scenario: Negative force
- **WHEN** a channel holds a force below `-1 N`
- **THEN** validation fails and reports the frame, tile and channel

#### Scenario: Non-monotonic time
- **WHEN** `fps` is not positive
- **THEN** validation fails and reports the observed `fps`

### Requirement: The loop seam is measured, not assumed
The manifest SHALL record whether the trajectory is treated as a loop and the two numbers that decision came from: `loop`, `seam_pose_mm`, `seam_vel_mm_s`, plus the tolerances `seam_tol_pose_mm` and `seam_tol_vel_mm_s`.

A record MUST NOT claim a closed loop unless both measured gaps are within tolerance, because the loop decision changes how the ends are differentiated — and therefore changes the force at the seam.

#### Scenario: Closed record
- **WHEN** a cyclic move is solved
- **THEN** `meta["loop"]` is `true` and both measured gaps are within the recorded tolerances

#### Scenario: Open record
- **WHEN** the measured pose gap exceeds `1.0 mm` or the velocity gap exceeds `500 mm/s`
- **THEN** `meta["loop"]` is `false` and the open (non-wrapping) differentiation is used

### Requirement: Provenance is recorded
The record SHALL carry a manifest naming the source of the motion (`authored`, `mocap:<dataset>`, or `solved`), the solver version, and the date produced.

#### Scenario: Authored source
- **WHEN** a move is generated from the authored library
- **THEN** `meta["source"] == "authored"` and `meta["solver"]` names the version

### Requirement: The camera block describes a camera a viewer can stand in
`K`, `R` and `t` SHALL describe a pinhole camera, not a placeholder. `K` SHALL be pixels for a `1920x1080` frame, `t` the camera centre in deck millimetres, and `R` the world→camera rotation whose rows are the camera's right, down and back axes. `R` MUST be orthonormal with determinant `+1`.

Each rig camera SHALL aim at a point on the vertical through the deck centre and hold the whole `904 mm` deck and a `2050 mm` dancer inside the frame.

#### Scenario: Projection of the aim point
- **WHEN** `CAMERA_TARGET_MM` is projected through any rig camera
- **THEN** it lands on the principal point `(960, 540)` within `1e-6 px` at positive depth

#### Scenario: Orientation
- **WHEN** the camera axes are checked
- **THEN** `right x down == back` (right-handed) and a point above the aim point projects above `v = 540`

#### Scenario: Framing
- **WHEN** the deck corners, the floor and a `2050 mm` head are projected
- **THEN** all of them land inside `1920x1080` with positive depth

### Requirement: Imported motion is a first-class source
A record produced by `bf vision` SHALL carry `meta["source"] == "vision"` and, in its manifest, the capture's stature, the measured floor tilt, the yaw gauge left unapplied, the plane residual and the number of contact points used. The `.npz` contract, `fps` and camera fields SHALL be identical to an authored record's.

#### Scenario: Vision record validates
- **WHEN** a posed-joint file is solved with `bf vision`
- **THEN** `bf validate` reports it conforming, `meta["source"] == "vision"`, and `fps` equals the input frame rate

#### Scenario: Force history survives the alignment
- **WHEN** the same motion is solved from its authored keys and from a gravity-aligned capture with a different origin and floor height
- **THEN** the total ground reaction per frame agrees within `2 N`, because only `z` acceleration produces force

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


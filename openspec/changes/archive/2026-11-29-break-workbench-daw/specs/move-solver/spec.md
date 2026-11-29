## ADDED Requirements

### Requirement: Authored move resolves to a rig
The solver SHALL turn a move definition — pelvis position, body tilt, yaw, hand targets, foot targets over time — into `25` keypoints per frame, solving elbows and knees with two-bone IK rather than storing joint angles.

#### Scenario: Hand target honoured
- **WHEN** a move sets the left hand target to `(x, y, 0)`
- **THEN** the solved left-hand keypoint is within `2 mm` of that target

#### Scenario: Fixed frame count
- **WHEN** a move is solved at `60 fps` for `2 s`
- **THEN** the record holds `T = 120` frames

### Requirement: COM acceleration drives the ground reaction
The solver SHALL compute the whole-body centre of mass from segment masses, differentiate twice for `a_COM`, and require `sum(F) = m (a_COM + g)` with `g = (0, 0, -9.81) m/s^2`.

#### Scenario: Standing still
- **WHEN** the rig is static and fully supported
- **THEN** the total vertical force equals `m * 9.81` within `2 %`

#### Scenario: Free flight
- **WHEN** no contact is active
- **THEN** the total force is zero and the reported Newton residual is zero

### Requirement: Contact force distributes over planted cells
The solver SHALL split the total ground reaction over the cells under the planted contacts, weighting each cell by inverse squared distance to the contact, and SHALL report the resulting centre of pressure.

#### Scenario: Two hands planted
- **WHEN** both hands are down and the feet are airborne
- **THEN** only the cells under the hands carry non-zero force

#### Scenario: CoP follows load
- **WHEN** one planted cell carries all the load
- **THEN** the reported CoP equals that cell's position within `1 mm`

### Requirement: MuJoCo cross-checks the force
The solver SHALL build the deck and body in MuJoCo, run `mj_inverse` on the solved trajectory, read contact wrenches with `mj_contactForce`, and report the difference against the analytic force.

#### Scenario: Inverse dynamics agrees
- **WHEN** the MuJoCo model is stepped on a solved trajectory
- **THEN** the per-frame force difference is reported and any frame over `10 %` is listed by frame number

### Requirement: Solve is headless and deterministic
`bf solve <move>` SHALL run without a display, write one record, and produce byte-identical arrays for the same inputs and seed.

#### Scenario: Repeat solve
- **WHEN** the same move is solved twice
- **THEN** `force` and `keypoints` are equal element-wise

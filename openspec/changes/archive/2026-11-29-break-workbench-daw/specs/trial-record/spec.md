## ADDED Requirements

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

### Requirement: Provenance is recorded
The record SHALL carry a manifest naming the source of the motion (`authored`, `mocap:<dataset>`, or `solved`), the solver version, and the date produced.

#### Scenario: Authored source
- **WHEN** a move is generated from the authored library
- **THEN** `meta["source"] == "authored"` and `meta["solver"]` names the version

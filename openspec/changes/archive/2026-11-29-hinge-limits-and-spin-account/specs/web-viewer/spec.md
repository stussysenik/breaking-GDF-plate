## ADDED Requirements

### Requirement: Rotation is visible, not just reported
The viewer SHALL draw the record's angular momentum as a vector at the centre of mass, scaled against that trial's peak, and SHALL draw `H_z` across the whole move with a playhead at the current frame, so the building and spending of spin is visible rather than inferred.

The Gates panel SHALL show hinge maxima against their limits, peak `|H|` with `H_z`, the spin torque required with the amount the record supplies, and the tipping moment.

The Method panel SHALL state the law the numbers come from.

#### Scenario: Selecting a powermove
- **WHEN** Windmill is selected
- **THEN** the panel reads `120.1°/150 · 143.5°/160`, `11.0 · H₂ 11.0`, `40 N·m · supplies 0.00`, `155 N·m`, and an arrow of length proportional to `|H|` stands at the COM

#### Scenario: Scrubbing
- **WHEN** the frame changes
- **THEN** the playhead moves along the `H_z` trace and the arrow length follows that frame's `|H|`

#### Scenario: No spin data
- **WHEN** the loaded record has no `spin`
- **THEN** the arrow and the trace are absent and nothing throws

## MODIFIED Requirements

### Requirement: Rotation is visible, not just reported
The viewer SHALL draw the record's angular momentum as a vector at the centre of mass, scaled against that trial's peak, and SHALL draw `H_z` across the whole move with a playhead at the current frame, so the building and spending of spin is visible rather than inferred.

The `Plate` inspector tab SHALL show hinge maxima against their limits, peak `|H|` with `H_z`, the spin torque required versus shear-supplied spin torque (`shear_torque_nm`) and vertical-only moment (`0.00`), and the tipping moment.

#### Scenario: Selecting a powermove
- **WHEN** Windmill is selected in the `Plate` tab
- **THEN** the panel reads `120.1°/150 · 143.5°/160`, `11.0 · H₂ 11.0`, `40 N·m · supplies 0.00` (vertical) alongside `shear_torque_nm`, `155 N·m`, and an arrow of length proportional to `|H|` stands at the COM

#### Scenario: Scrubbing
- **WHEN** the frame changes
- **THEN** the playhead moves along the `H_z` trace and the arrow length follows that frame's `|H|`

#### Scenario: No spin data
- **WHEN** the loaded record has no `spin`
- **THEN** the arrow and the trace are absent and nothing throws

## ADDED Requirements

### Requirement: Plate telemetry tab and 3D shear arrows activate on compiled records
Inside `InspectorRail`, the `Plate` tab SHALL host the `Subject` physical controls (`Height`, `Mass`, `Floor μ`, `Speed`), `Solve Plate` trigger (via `POST /solve`), 36-cell tile load bars, `H_z` and `μ_req` sparks, and Gate 1/2/3 verdicts without leaking physics clutter into `Pose` or `Camera`. When `shear` is present, `StageViewport` SHALL tilt 3D contact force arrows along `(Fx, Fy, Fz)`.

#### Scenario: Solving a Stage-1 dance document on the plate
- **WHEN** the user switches to the `Plate` tab under `bf serve` and clicks `Solve Plate` on a hand-animated `dance-doc-v1`
- **THEN** `bf serve` compiles the document, updates the 36-cell heatmap and tilted 3D `(Fx, Fy, Fz)` reaction arrows, and displays the computed Gate 1 verdict

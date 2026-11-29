## ADDED Requirements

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

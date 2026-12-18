## ADDED Requirements

### Requirement: The bundle is self-describing and unit-declared

`mv-bundle-1` SHALL declare take ids, paired fps, units (meters, pixels), and for every instant its `t`, sync `d`, `T_AB`, `K_A`, `K_B`, room points, per-view joints and measured residuals. A loader MUST refuse a file missing the format, units, or with a joint-count mismatch, and MUST name the missing or mismatched field.

#### Scenario: Unit-less bundle refused

- **WHEN** a bundle without a `units` header is loaded
- **THEN** the loader refuses it and names `units`

#### Scenario: Joint-count mismatch refused

- **WHEN** instant 7 has 32 joints in view A and 25 in view B
- **THEN** the loader refuses it and names instant 7 and both counts

### Requirement: The residual gate is visible per joint

The stage SHALL show every dancer joint's cross-view epipolar residual against the 25 px gate, and colour SHALL mark only pass/fail - the surface stays monochrome.

#### Scenario: Failing joint is named

- **WHEN** a joint's residual is 82 px
- **THEN** the table shows 82 px in the fail state and the joint is highlighted in both views

### Requirement: motion-1 records play in the same widget

The stage SHALL load a validated motion-1 record and animate its 25 joints with trajectory traces and speed/acceleration readouts, without a second viewer or a new renderer.

#### Scenario: Fixture motion plays

- **WHEN** the fixture motion-1 record is loaded
- **THEN** the joints animate over the timeline and the speed readout changes per frame

### Requirement: No 3D claim from an unvalidated bundle

The widget MUST NOT triangulate or display 3D dancer joints from a bundle whose cross-view correspondence is above the gate; it displays 2D joints, rays and residuals only.

#### Scenario: Above the gate

- **WHEN** the bundle's median joint residual is 82 px
- **THEN** no 3D joint geometry is drawn; only rays, epipolar lines and the residual table

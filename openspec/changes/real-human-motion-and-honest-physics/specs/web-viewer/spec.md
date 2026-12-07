## MODIFIED Requirements

### Requirement: Rotation is visible, not just reported
The viewer SHALL draw the record's angular momentum vector at the centre of mass, draw the `H_z` trace with a playhead, display hinge maxima, `|H|`/`H_z`, required spin torque versus `shear_torque_nm` and vertical-only moment (`0.00`), tipping moment, and `dcop_err` Gate 1 failures explicitly.

#### Scenario: Dynamic CoP failure is unmistakable
- **WHEN** a record fails Gate 1 due to `dcop_err` exceeding `10 mm`
- **THEN** the Gates panel displays `FAIL` naming `dcop` and the worst error, and the stage shows the dynamic CoP vector relative to the active support polygon

## ADDED Requirements

### Requirement: Mannequin shading and 3D reaction vectors read clearly against the stage
The Three.js stage in `apps/web/index.html` SHALL render the mannequin with mid-tone monochrome albedo (not `#17181a` ink-black) and a visible chest/sternum front indicator so dorsal vs. ventral orientation reads immediately at any roll angle, and SHALL render tilted 3D `(Fx, Fy, Fz)` contact arrows whenever `shear` is present.

#### Scenario: Dorsal roll and front orientation remain legible
- **WHEN** an inverted or rolling move plays in light or dark theme
- **THEN** limb shading contrast and the front sternum indicator clearly distinguish chest-up from chest-down without breaking monochrome discipline

## ADDED Requirements

### Requirement: 2D records render flat with the same transport

The Studio viewport SHALL render a `space: "2d"` record in an orthographic flat view using the same timeline, play/pause, scrub and fps transport as 3D records. The flat view MUST draw the keypoints, the per-frame box, and the floor line when present, and MUST group 2D records beside the 3D source families in the library.

#### Scenario: Scrub a 2D record
- **WHEN** a BRACE 2D record is loaded and the playhead is dragged
- **THEN** the flat view shows that exact frame and the transport reports the record's fps

#### Scenario: Mixed library
- **WHEN** both 2D and 3D records are available
- **THEN** both families are listed and each shows its space label next to its name

### Requirement: Analysis panels declare their space

Every analysis panel SHALL declare whether it reads 2D, 3D, or both, and a 2D panel SHALL show the gate coverage next to each metric.

#### Scenario: Coverage shown
- **WHEN** the symmetry panel reads a 2D record
- **THEN** it shows the symmetry value and the percentage of gated frames it was computed over

### Requirement: 3D-only panels are disabled with a reason on 2D records

Panels that need depth (centre of pressure, spin about the vertical axis, 3D hinge range of motion, force heatmap) SHALL be disabled for a 2D record and MUST show the reason instead of an empty or fabricated value.

#### Scenario: Disabled panel on 2D
- **WHEN** a 2D record is selected
- **THEN** the force heatmap is disabled and reads that 2D keypoints carry no depth or force

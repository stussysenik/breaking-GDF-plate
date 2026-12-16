## ADDED Requirements

### Requirement: Basis extraction never emits depth

`bf brace basis` SHALL extract a phase and joint-angle basis from BRACE 2D segments without producing any 3D quantity. Every distance MUST be torso-normalized, every frame MUST pass the existing geometric gate, and every metric MUST report the coverage it was computed over. The command MUST NOT call `bf.lift` or write a `motion-1` record.

#### Scenario: No depth in the output

- **WHEN** the basis command runs on a windmill segment
- **THEN** the emitted JSON contains joint angles, phase, tempo, contacts and a silhouette envelope, and no pelvis height, depth, yaw or force field

#### Scenario: Gate and coverage reported

- **WHEN** a segment has 62 % of frames passing the geometric gate
- **THEN** every basis field reports that coverage and the file names the rejected fraction

### Requirement: The basis-1 artifact is self-describing

The basis file SHALL declare `format: "basis-1"`, the move family, the source (`BRACE`), the licence (`S-Lab-1.0-noncommercial`), the labelling mode (`manual` or `cluster`), the segment and frame counts, the mean cycle, up to six PCA components with variance explained, the contact-switch phase, tempo statistics and the silhouette envelope. A consumer MUST refuse a file whose format or licence is missing.

#### Scenario: Missing licence is refused

- **WHEN** a basis file without a licence tag is loaded
- **THEN** the loader refuses it and names the missing field

#### Scenario: Cluster labelling is visible

- **WHEN** a family was labelled by clustering rather than by hand
- **THEN** the file records `labelled: "cluster"` and the panel shows that provenance

### Requirement: Labelling is an explicit recorded step

The extractor SHALL inventory the BRACE `move` values before fitting. When the values are coarser than the move families, a seed set of powermove segments per family MUST be labelled and the protocol, counts and uncertainty recorded in the basis file. Clustering MAY be used only as a fallback and MUST be marked as such.

#### Scenario: Coarse labels are named

- **WHEN** the inventory shows only toprock, footwork and powermove
- **THEN** the basis file names the seed-label protocol and the number of segments per family, and does not claim automatic recognition

### Requirement: Cycles align in angle space

Cycle alignment SHALL use DTW over torso-normalized joint-angle trajectories. Pixel coordinates MUST NOT enter the alignment or the components. A held-out cycle per family MUST be excluded from fitting and used only for reconstruction scoring.

#### Scenario: Held-out reconstruction

- **WHEN** a family is fitted on its seed cycles
- **THEN** the held-out cycle reconstructs at ≤ 8° mean joint-angle error at 95 % variance, or the measured target and its value are recorded in the file

#### Scenario: Weak component is flagged

- **WHEN** a component is computed over less than 50 % of frames
- **THEN** it is emitted with `weak: true` and the panel shows the flag

### Requirement: Studio basis panel edits coefficients, not geometry

The Studio SHALL provide a basis panel with coefficient sliders for the exposed components, a phase offset, a tempo scale, and readouts for coverage and reconstruction error. A coefficient edit MUST change phase curves, contact-switch timing or tempo only. The panel MUST NOT offer a control that sets a 3D position, depth or yaw from the basis.

#### Scenario: Tempo scale

- **WHEN** the user sets the tempo scale to 0.9
- **THEN** the mechanism’s seconds per revolution scale by 0.9 and the geometry is unchanged

#### Scenario: No geometry control

- **WHEN** the basis panel is open
- **THEN** no control maps a basis coefficient to a joint position, pelvis height or yaw

### Requirement: BRACE ghost is a camera-matched 2D reference

The Studio SHALL draw the BRACE 2D keypoints as a ghost pane, camera-matched and scrub-synced to the timeline, with phase error, joint-angle RMSE and silhouette IoU readouts. The ghost MUST be labelled as a 2D reference with its licence, MUST draw no depth, and MUST NOT feed the solver.

#### Scenario: Scrub sync

- **WHEN** the playhead moves to frame 120
- **THEN** the ghost shows the aligned BRACE frame and updates the phase error and joint-angle RMSE

#### Scenario: Ghost is not solved

- **WHEN** Evaluate runs with the ghost visible
- **THEN** the solve request contains only the 3D keys and the ghost contributes nothing

### Requirement: Licence quarantine is enforced by a test

Every basis file MUST carry the S-Lab 1.0 non-commercial licence and BRACE source. `data/basis/` MUST be gitignored. A guard test MUST assert that no served record (`apps/web/records.json` or any record path) references a basis file or BRACE-derived artifact.

#### Scenario: Guard fails on a leak

- **WHEN** a served record references a basis file
- **THEN** the guard test fails and names the record and the basis path

#### Scenario: Basis stays local

- **WHEN** the repository is scanned for shipped records
- **THEN** no file under `data/basis/` is tracked or referenced by a served record

### Requirement: Mechanism consumes basis timing only

The generator SHALL accept an optional basis reference and use it only to set phase curves, contact-switch phase and tempo scale. Geometry (pivot, orbit, trunk, joint targets) MUST continue to come from the template and the 3D reference. The mechanism MUST record which fields a basis set.

#### Scenario: Basis changes timing

- **WHEN** a mechanism is generated with a windmill basis
- **THEN** the phase curves and contact-switch phase follow the basis and the pivot, orbit and trunk values are unchanged

#### Scenario: Basis does not move the body

- **WHEN** the same mechanism is generated with and without a basis
- **THEN** the orbit radius, pelvis height and plant pivot are identical in both key sets

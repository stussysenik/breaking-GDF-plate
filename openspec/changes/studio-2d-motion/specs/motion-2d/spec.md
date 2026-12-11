## ADDED Requirements

### Requirement: One motion record carries its space

The motion record contract SHALL declare a `space` field, either `"3d"` (25 named joints in millimetres) or `"2d"` (per-joint `x, y` in pixels, a per-frame torso scale, an optional floor line, and a per-frame plausibility flag). A consumer MUST branch on `space` and MUST NOT assume millimetres.

#### Scenario: 2D record is self-describing
- **WHEN** a 2D record is loaded by the Studio
- **THEN** it reports `space: "2d"`, its pixel units, its torso scale per frame, and its source and licence

#### Scenario: 3D record is unchanged
- **WHEN** a `motion-1` record without `space` is loaded
- **THEN** it is read as `space: "3d"` and plays exactly as before

### Requirement: 2D intake from BRACE without lifting

`bf brace motion --space 2d` SHALL write a 2D record directly from a BRACE parquet shard, preserving the COCO-17 order, the per-frame box, and the source video and segment identity. It MUST NOT run the 3D lift. BRACE is S-Lab 1.0 non-commercial, so the emitted record MUST carry that licence and MUST NOT be written into `apps/web/records.json`.

#### Scenario: Direct 2D emission
- **WHEN** the command runs on a powermove segment
- **THEN** the record's keypoints are the parquet `x, y` values in pixels, no depth is invented, and the licence reads S-Lab 1.0 non-commercial

### Requirement: Confidence never gates 2D analysis

The 2D record SHALL keep the keypoint confidence field, but no analysis MUST use it to accept or reject a frame. On BRACE the score is exactly `1.0` on every joint of every frame, so a confidence gate would accept every frame, including occluded ones.

#### Scenario: Constant confidence is not evidence
- **WHEN** every confidence value in a record is identical
- **THEN** the analysis reports the confidence channel as uninformative and gates on geometry instead

### Requirement: Torso normalization and geometric plausibility gate

Every 2D frame SHALL be normalized by its torso scale (the shoulder-midpoint to hip-midpoint distance) before any distance or symmetry metric. A frame SHALL be marked failed when a normalized bone exceeds the rig's plausible ratio range, or when the torso itself collapses below a stated floor. Occlusion MUST be inferred from geometry, not from the detector score.

#### Scenario: Camera zoom does not change the metric
- **WHEN** the same pose is rendered at two different apparent scales
- **THEN** the normalized metrics agree within tolerance

#### Scenario: Collapsed torso fails the gate
- **WHEN** a frame's torso distance falls below the floor
- **THEN** the frame is flagged failed and excluded from metrics, and the exclusion is counted

### Requirement: Every 2D metric reports coverage

Each 2D analysis metric SHALL report the fraction of frames that passed the gate, alongside its value. A metric MUST NOT be presented as valid over the whole segment when some frames failed.

#### Scenario: Contact timing with gaps
- **WHEN** 84% of frames pass the gate
- **THEN** contact timing reads e.g. `84% of frames` next to the number

### Requirement: 2D analysis is scale-free

The 2D analysis SHALL provide only measures that survive a single uncalibrated view: joint angles, left/right symmetry about the hip midpoint, contact timing against the per-frame box bottom, tempo from frame counts, and DTW distance to a reference dancer. It MUST NOT output absolute millimetres, centre of pressure, spin about the vertical axis, or 3D hinge range of motion.

#### Scenario: 3D-only quantity requested
- **WHEN** a caller asks for centre of pressure on a 2D record
- **THEN** the request is refused with a reason naming the missing depth

### Requirement: 2D never reaches the physics gates

A 2D record MUST stay labelled `2D (unverified)` and MUST NOT be promoted to Gate 2 or Gate 3 validation, because those gates need 3D forces and contacts.

#### Scenario: Gate promotion refused
- **WHEN** a 2D record is selected for physics validation
- **THEN** the gates remain UNRUN with the reason that 3D powermove data is required

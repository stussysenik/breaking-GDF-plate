# vision-import Specification

## Purpose
Deterministic alignment, floor-plane fitting, and stature scaling of external posed-joint and mocap motion into the BREAKFLOOR rig and trial record contract.
## Requirements
### Requirement: Imported camera motion reaches the record contract deterministically
`bf vision <motion.json>` SHALL turn posed joints into a trial record through three stated steps: fit the floor the contacts lie on and align it to the deck plane, scale the body from the capture's stature to the subject's, and solve forces with the same solver authored motion uses. It MUST write a `.npz` that `bf validate` accepts.

The motion file SHALL declare `fps`, `subject_height_mm` and `frames` of 25 rig joints, may declare `joints` order, `floor_points` and `camera`, and MUST be gravity-aligned about `+Z`.

#### Scenario: Record produced
- **WHEN** a valid motion file is solved
- **THEN** a conforming record is written, its `fps` matches the input, and its meta names the capture stature, the floor tilt, the plane residual and the contact count

### Requirement: Alignment reports its own quality
The floor fit SHALL be robust to a few raised contact points (iterative clipping) and SHALL report the tilt, the worst inlier residual and the yaw it deliberately did not apply. With no deck corners in the clip, yaw is a gauge freedom and MUST NOT be guessed.

#### Scenario: Planar cloud
- **WHEN** a contact cloud lies exactly on a plane tilted `7°` from horizontal
- **THEN** the reported tilt is `7.000°`, the residual is below `1e-9 mm`, and the aligned cloud has `z = 0` to machine precision

#### Scenario: Real cloud
- **WHEN** the cloud comes from authored motion with sparse, slightly raised plants
- **THEN** the reported residual is below `20 mm` and the aligned contacts sit within `20 mm` of the deck plane

### Requirement: A floor that cannot be fitted is refused, not guessed
The system SHALL refuse rather than fabricate when the contacts scatter too far from any plane, or when they lie on a line, because a wrong deck tilt silently rotates the direction of horizontal force.

#### Scenario: Line of contacts
- **WHEN** the contact points are collinear
- **THEN** the command fails with a message saying a line cannot fix a plane and suggesting `floor_points`

#### Scenario: No extractor
- **WHEN** `bf vision` is given a video file
- **THEN** it fails saying it cannot pose the clip here, naming the missing extractor, and it does not emit a record


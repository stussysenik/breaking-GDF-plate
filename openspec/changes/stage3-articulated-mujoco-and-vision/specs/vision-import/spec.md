## MODIFIED Requirements

### Requirement: Imported camera motion reaches the record contract deterministically
`bf vision <motion>` SHALL turn posed-joint `.json` or mocap (`.bvh` / `.npz`) trajectories into both an editable `dance-doc-v1` (`.breakfloor.json`) document and a conforming `.npz` trial record through four stated steps: fit and align the floor plane to `+Z`, scale stature to the subject, retarget through bounded MuJoCo Jacobian IK (`solve_ik_sequence`), and solve plate forces with the shared solver.

The motion file SHALL declare `fps`, `subject_height_mm` (or dataset skeleton scale) and frames of joints, and MUST still refuse video files when no pose extractor is installed.

#### Scenario: Record produced
- **WHEN** a valid motion file is solved
- **THEN** a conforming record is written, its `fps` matches the input, and its meta names the capture stature, the floor tilt, the plane residual and the contact count

#### Scenario: Imported mocap respects bone invariance and exports editable document
- **WHEN** `bf vision clip.bvh --export-doc clip.breakfloor.json` is run
- **THEN** `clip.breakfloor.json` passes `bf validate-doc`, `bone_dev_mm <= 2.0`, and `surface_min_mm >= -5.0`

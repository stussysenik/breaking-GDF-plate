## MODIFIED Requirements

### Requirement: Imported camera motion reaches the record contract deterministically
`bf vision <motion>` SHALL accept posed 3D joint sequences (`.json` 25-joint capture files, and standard `.bvh` / `.npz` joint trajectories mapped to the 25-joint rig) and turn them into a trial record through four deterministic steps:
1. fit the floor plane the contacts lie on and align it to the deck plane `z = 0`;
2. scale the body from the capture's stature to the subject's;
3. project the aligned trajectory through the bounded MuJoCo Jacobian IK and contact-projection solver so bone lengths remain exact, hinge limits hold, and floor contacts do not penetrate `z < 0` or slide spuriously;
4. solve 3D contact forces and Gate 1 verdicts with the same solver authored motion uses.

It MUST write a `.npz` that `bf validate` accepts. Video files (`.mp4`, `.mov`, etc.) SHALL still be refused with a clear message naming the missing GVHMR/SMPL-X extractor when weights are unavailable.

#### Scenario: Record produced and retargeted cleanly
- **WHEN** a valid motion file is solved with `bf vision`
- **THEN** a conforming record is written with `bone_dev_mm <= 2.0 mm`, `rom_violations == 0`, `meta["source"] == "vision"`, and alignment quality metrics (`aligned_tilt_deg`, `floor_residual_mm`) intact

#### Scenario: Video still refused without extractor
- **WHEN** `bf vision` is passed an `.mp4` clip on a machine without GVHMR/SMPL-X weights
- **THEN** it exits non-zero naming the missing extractor and writes no record

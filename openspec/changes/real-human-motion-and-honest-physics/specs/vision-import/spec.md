## MODIFIED Requirements

### Requirement: Imported camera motion reaches the record contract deterministically
`bf vision <motion>` SHALL accept posed 3D joint sequences (`.json` `motion-1` captures, `.bvh` optical mocap such as CMU Subject 85, and `.npz` 3D joint sequences such as AIST++ Break) and produce a conforming `.npz` record through four deterministic steps:
1. fit the floor plane from contact points and align it to `z = 0` (refusing collinear or scattered airborne clouds);
2. scale the body from capture stature to target stature;
3. retarget through bounded 22-capsule `mj_jacSite` QP IK so bone lengths (`<= 2.0 mm`), anatomical joint limits, and surface non-penetration (`z_surface >= 0`) hold;
4. solve 3D contact wrenches and Gate 1 verdicts using the shared solver while preserving provenance and non-commercial licensing metadata (`S-Lab-1.0` / `AIST-research`).

Video files (`.mp4`, `.mov`, etc.) SHALL still be refused cleanly when external `GVHMR`/SMPL-X weights are unavailable.

#### Scenario: Real 3D mocap sequence imports and validates
- **WHEN** `bf vision` runs on an AIST++ Break `.npz` or CMU-85 `.bvh` motion sequence
- **THEN** a conforming record is written with `bone_dev_mm <= 2.0`, `rom_violations == 0`, `meta["source"] == "vision"`, and explicit dataset provenance/license

#### Scenario: Video refused without extractor
- **WHEN** `bf vision` receives an `.mp4` clip without GVHMR/SMPL-X weights installed
- **THEN** it exits non-zero naming the missing extractor and writes no record

## ADDED Requirements

### Requirement: Monocular 2D keypoints lift via temporal 3D prior plus physics trajectory optimization
`bf lift` and `bf brace` SHALL NOT rely solely on stateless per-bone orthographic `±dy` trigonometry with zeroed root depth (`pelvis.y = 0`). Lifting 2D keypoints (`COCO-17`) SHALL separate into:
1. a temporal 3D root-relative lifter stage (`COCO-17 → H36M-17` over multi-frame windows via `torch`, falling back cleanly only when weights are explicitly absent);
2. a contact-constrained MuJoCo trajectory optimization pass solving camera pitch, global `pelvis(t)`, zero-slip contact pinning, and ballistic flight (`z'' = -g`), benchmarked on `bf bench`.

#### Scenario: Bench score tracks 2D-to-3D lifting progress without distorting proportions
- **WHEN** `bf brace bench` runs on the fixed `brace_2013.parquet` benchmark set
- **THEN** body stature stays bounded (`body >= 0.5x`) and solver improvements reduce `J` measurably below the `18.91` orthographic baseline

## MODIFIED Requirements

### Requirement: MuJoCo cross-checks the force
The solver SHALL build the 9-tile deck and an articulated 22-capsule humanoid body in MuJoCo (`bf/mjcf.py`), solve bounded `mj_jacSite` + `scipy.optimize.lsq_linear` Jacobian IK over `qpos(t)`, run `mj_inverse` across `(qpos, qvel, qacc)` with full segment inertia tensors, and report per-frame root wrench residuals and 3D contact agreement against the distributed deck reaction.

#### Scenario: Inverse dynamics agrees on articulated body
- **WHEN** the 22-capsule MuJoCo model evaluates a solved trajectory
- **THEN** root wrench residual and per-frame force differences are reported and any frame over `10 %` is listed by frame number

### Requirement: Hinge range is an anatomical fact, measured every frame
The rig SHALL compute flexion at both elbows and both knees as the supplement of the interior angle (`elbow 0–150°`, `knee 0–160°` passive stop), measure hip flexion/extension and abduction inside the **pelvis coordinate frame** (`[-35°, 155°]` flexion, `[0°, 120°]` abduction) rather than a rigid `("spine", "{s}_hip", "{s}_knee")` chord, and enforce `bone_lengths <= 2.0 mm` and `trunk_clearance >= 45.0 mm` over limb joints excluding `l_hip` and `r_hip`.

#### Scenario: Wide straddle flare does not false-fail hip chord
- **WHEN** a dancer holds a `110°` straddle abduction within anatomical pelvis-frame cone limits
- **THEN** `range_of_motion` reports zero hip violations and records the measured pelvis-frame angles

#### Scenario: Pelvic hips do not trigger spine intrusion
- **WHEN** `trunk_clearance` evaluates any BRACE or authored pose
- **THEN** `l_hip` and `r_hip` are excluded from limb-to-spine intrusion and only arms, shins, and feet are tested

### Requirement: The gap between the spin needed and the spin supplied is stated
The manifest SHALL report `dH_z/dt`, the zero vertical-only spin moment (`vertical_torque_nm = 0.0`), the tipping moment `(M_x, M_y)`, and the vertical spin couple `shear_torque_nm` supplied by the solved 3D horizontal contact shear `(Fx, Fy)` alongside any `unmet_torque_nm` when contact geometry cannot produce a couple.

#### Scenario: Multi-contact horizontal shear accounts for spin
- **WHEN** a spinning motion has two or more loaded contacts on the deck
- **THEN** `vertical_torque_nm` remains `0.0000 N·m` and `shear_torque_nm` closes the achievable portion of `dH_z/dt` with unmet residual reported explicitly

## ADDED Requirements

### Requirement: Surface contacts cover breaking support anatomy
Contact detection SHALL evaluate `z_surface = joint_z - contact_radius` across palms, elbows, shoulders, dorsal upper back (`chest`), head, heels, and toes matching the 22-capsule MJCF geometry so floor-rolling moves register real support without sinking joint centerlines into `z < 0`.

#### Scenario: Shoulder and upper-back contacts register support
- **WHEN** a rolling move places the shoulder (`r = 55 mm`) or dorsal chest (`r = 95 mm`) within `12 mm` of the deck surface
- **THEN** `contact_sets` includes that surface in active support while keeping the centerline above `z = 0`

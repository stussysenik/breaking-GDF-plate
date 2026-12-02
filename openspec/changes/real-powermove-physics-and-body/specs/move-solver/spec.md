## MODIFIED Requirements

### Requirement: Authored move resolves to a rig
The solver SHALL turn a move definition — pelvis position, 3D trunk orientation (`tilt`, `roll`, `yaw`), spinal articulation (`spine_pitch`, `spine_twist`), and body-frame, sweep-frame, or deck-frame limb targets over time — into `25` keypoints per frame, solving body configurations via bounded MuJoCo Jacobian IK on the articulated mannequin (or two-bone IK with anatomical pole planes for lightweight previews) rather than storing raw unconstrained joint angles.

#### Scenario: Hand target honoured
- **WHEN** a move sets the left hand surface target to `(x, y, 0)`
- **THEN** the solved left-hand surface sits within `2 mm` of that target without penetrating `z < 0`

#### Scenario: Fixed frame count
- **WHEN** a move is solved at `60 fps` for `2 s`
- **THEN** the record holds `T = 120` frames

#### Scenario: Trunk roll and twist articulate cleanly
- **WHEN** a move sets trunk `roll = 180°` (supine back contact) and `spine_twist = 35°`
- **THEN** the shoulder-to-shoulder axis rolls inverted and the chest twists relative to the pelvis while keeping every bone length within `0.5 mm`

### Requirement: MuJoCo cross-checks the force
The solver SHALL build the 9-tile deck and the articulated 22-capsule humanoid body in MuJoCo, run `mj_inverse` across the solved generalized-coordinate trajectory `(qpos, qvel, qacc)`, recover 3D contact wrenches `(Fx, Fy, Fz)` and root residuals, and report the difference against the distributed deck reaction per frame.

#### Scenario: Inverse dynamics agrees
- **WHEN** the articulated MuJoCo model is evaluated on a solved trajectory
- **THEN** the per-frame force difference is reported and any frame over `10 %` is listed by frame number

### Requirement: Frame choice changes no threshold
Moving contacts into the deck frame MUST NOT be compensated for by relaxing a gate. The reach, snap, support, anatomical ROM, trunk clearance, and grip limits SHALL keep their physical values; when `Windmill`, `Flare`, and `Airflare` are solved with real breaking mechanics and `assist = 0`, they SHALL pass Gate 1 on those unmodified thresholds rather than failing on broken kinematics.

#### Scenario: Verdicts at the reference body are honest and physical
- **WHEN** the six library moves are solved at `1750 mm / 70 kg / μ = 1.2` with `assist = 0`
- **THEN** `Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, and `Airflare` all PASS Gate 1 with `0` unsupported frames, valid anatomical ROM, and trunk clearance `>= 45 mm`

#### Scenario: Lowering floor friction still fails grip
- **WHEN** `Windmill` or `Flare` is solved on a low-friction deck (`μ = 0.15`)
- **THEN** Gate 1 reports `FAIL` naming `slip` without relaxing any threshold

### Requirement: Hinge range is an anatomical fact, measured every frame
The rig SHALL compute flexion at both elbows and both knees as the supplement of the interior angle (a straight limb is `0`), hip angles in the **pelvis coordinate frame** (flexion/extension and abduction relative to pelvis axes rather than a rigid spine chord), and ankle plantar/dorsiflexion (reported, not gated). Anatomical stops SHALL be: elbow `0–150°`, knee `0–160°` (passive stop), and pelvis-frame hip flexion `[-35°, 155°]` / abduction `[0°, 120°]`.

The solver SHALL also check `bone_lengths` invariance (`<= 2.0 mm`) and `trunk_clearance` (`>= 45.0 mm` from limb joints to the pelvis-neck axis). Any violation SHALL fail Gate 1 and SHALL name the joint or bone, the frame, the measured value, and the limit.

#### Scenario: The authored library is inside the stops and clear of the trunk
- **WHEN** every authored move (including `Windmill`, `Flare`, and `Airflare`) is solved
- **THEN** `rom_violations == 0`, `bone_dev_mm <= 2.0`, `trunk_min_mm >= 45.0`, and no elbow or knee hyperextends

#### Scenario: A fold past the stop or limb inside trunk is refused and named
- **WHEN** a pose folds the left elbow to `174°` or places a wrist `10 mm` from the spine axis
- **THEN** Gate 1 fails with `hinge out of range: l_elbow …` or `inside the trunk: l_hand …`

### Requirement: The gap between the spin needed and the spin supplied is stated
The manifest SHALL report the vertical torque the motion requires (`dH_z/dt`), the moment supplied by vertical cell forces alone (`vertical_torque_nm = 0.0` by construction), the tipping moment `(M_x, M_y)`, and the vertical spin couple `grip_torque_nm` / `shear_torque_nm` supplied by the solved horizontal contact shear `(Fx, Fy)` together with any `unmet_torque_nm` when contact geometry cannot produce a couple (e.g., a single contact point).

#### Scenario: Two-contact spin closes through horizontal shear
- **WHEN** a move spins while two or more deck contacts carry load
- **THEN** `vertical_torque_nm` remains `0.0000 N·m`, `shear_torque_nm` matches the required `dH_z/dt` within `5 %`, and `unmet_torque_nm` is `<= 1.0 N·m`

#### Scenario: Single-contact spin limitation stays explicit
- **WHEN** only one contact point touches the deck during a frame with non-zero `dH_z/dt`
- **THEN** the minimal contact shear records the geometric impossibility as `unmet_torque_nm > 0` rather than hiding it

## ADDED Requirements

### Requirement: Surface contacts cover breaking support anatomy
Contact detection SHALL evaluate the deck surface clearance `z_surface = joint_z - contact_radius` across all breaking support surfaces (`l_hand`, `r_hand`, `l_elbow`, `r_elbow`, `l_shoulder`, `r_shoulder`, `chest` dorsal surface, `head`, `l_heel`, `l_toe`, `r_heel`, `r_toe`), using the capsule radii of the 22-capsule MuJoCo mannequin, so rolling across shoulders and upper back registers real floor support while preventing centerlines from sinking to `z = 0`.

#### Scenario: Windmill back roll registers support without clipping
- **WHEN** `Windmill` rolls across the left shoulder, upper back, and right shoulder
- **THEN** active surface contacts remain present throughout the roll (`z_surface <= 12 mm`), `chest` centerline stays above `60 mm`, and `unsupported_frames == 0`

### Requirement: Powermoves run at realistic tempo, weight transfer, and ballistic dynamics
Authored powermoves SHALL execute at realistic breaking cadence (`0.70–0.95 s` per cycle at `60 fps`), using closed periodic seams (`seam_pose_mm <= 1.0`, `seam_vel_mm_s <= 500`):
- `Windmill` SHALL transition continuously through stab/hand push → shoulder → upper back → opposite shoulder → hand re-catch in an elevated straddle;
- `Flare` SHALL orbit the pelvis horizontally in counter-phase to the leg sweep while keeping at least one hand planted across every frame;
- `Airflare` SHALL separate into single-hand push-off, true parabolic ballistic flight (`a_COM = (0, 0, -9.81) m/s²`, zero ground reaction), and opposite-hand catch.

#### Scenario: Airflare flight phase obeys parabolic gravity
- **WHEN** `Airflare` enters its zero-contact flight interval (`contact count == 0`)
- **THEN** `total_fz <= 0.05 BW`, horizontal COM acceleration `|a_xy| <= 0.5 m/s²`, and `unsupported_frames == 0`

### Requirement: Forward MuJoCo PD simulation tests friction and stiffness interactively
When `SolveConfig.mode == "mujoco_sim"`, the solver SHALL step the 22-capsule MJCF on the 9-tile Coulomb-friction deck at `>= 480 Hz` (`mujoco.mj_step`) using PD joint actuators (`kp`, `kd`), floor friction `μ`, and optional stabilizing pelvis `assist_pct` (`0–100%`), emitting the resulting simulated `keypoints`, 3D `mj_contactForce` deck forces (`force`, `shear`), and `qpos`.

#### Scenario: Low friction causes visible slip in forward simulation
- **WHEN** `Windmill` or `Flare` is run in `mujoco_sim` with `assist_pct = 0` at `μ = 0.1` versus `μ = 1.2`
- **THEN** the `μ = 0.1` simulation slides/loses height compared to the `μ = 1.2` simulation and produces a distinct simulated trajectory and Gate 1 failure

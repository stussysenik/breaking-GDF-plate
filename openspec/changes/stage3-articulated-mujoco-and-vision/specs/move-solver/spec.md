## MODIFIED Requirements

### Requirement: Authored move resolves to a rig
The solver SHALL turn a move definition — pelvis position, 3D trunk orientation (`tilt`, `roll`, `yaw`), spinal articulation (`spine_pitch`, `spine_twist`), and body-frame, sweep-frame, or deck-frame limb targets over time — into `25` keypoints per frame, solving body configurations via bounded MuJoCo Jacobian IK on the articulated 22-capsule mannequin (enforcing joint limits and `>= 50 mm` trunk clearance) rather than unconstrained analytic angles.

#### Scenario: Hand target honoured
- **WHEN** a move sets the left hand target to `(x, y, 0)`
- **THEN** the solved left-hand keypoint is within `2 mm` of that target without penetrating `z < 0`

#### Scenario: Fixed frame count
- **WHEN** a move is solved at `60 fps` for `2 s`
- **THEN** the record holds `T = 120` frames

#### Scenario: Trunk roll and twist articulate cleanly
- **WHEN** a move sets trunk `roll = 180°` and `spine_twist = 35°`
- **THEN** the chest twists relative to the pelvis while keeping every bone length within `0.5 mm`

### Requirement: MuJoCo cross-checks the force
The solver SHALL build the 9-tile deck and the articulated 22-capsule humanoid body in MuJoCo, run `mj_inverse` across the solved generalized-coordinate trajectory `(qpos, qvel, qacc)`, read contact wrenches with `mj_contactForce`, and report the difference against the distributed deck reaction per frame.

#### Scenario: Inverse dynamics agrees
- **WHEN** the MuJoCo model is stepped on a solved trajectory
- **THEN** the per-frame force difference is reported and any frame over `10 %` is listed by frame number

### Requirement: Frame choice changes no threshold
Moving contacts into the deck frame MUST NOT be compensated for by relaxing a gate. The reach, snap, support, anatomical ROM, trunk clearance, and grip limits SHALL keep their physical values; when `Windmill`, `Flare`, and `Airflare` are solved with real breaking mechanics and `assist_pct = 0`, they SHALL pass Gate 1 on those unmodified thresholds.

#### Scenario: Verdicts at the reference body are unchanged
- **WHEN** the six library moves are solved at `1750 mm / 70 kg / μ = 1.2` with `assist_pct = 0`
- **THEN** `Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, and `Airflare` all PASS Gate 1 with `0` unsupported frames, valid anatomical ROM, and trunk clearance `>= 45 mm`

## ADDED Requirements

### Requirement: Powermoves run at realistic tempo, weight transfer, and ballistic dynamics
Re-authored powermoves SHALL execute at realistic breaking cadence (`0.70–0.95 s` per cycle at `60 fps`) with closed periodic seams (`seam_pose_mm <= 1.0`, `seam_vel_mm_s <= 500`): `Windmill` rolling continuously shoulder → upper back → opposite shoulder, `Flare` counter-orbiting pelvis with `>= 1` hand planted on 100% of frames, and `Airflare` executing parabolic ballistic flight (`a_COM = (0, 0, -9.81) m/s²`, `total_fz <= 0.05 BW`) between single-hand push-off and opposite-hand catch.

#### Scenario: Airflare flight phase obeys parabolic gravity
- **WHEN** `Airflare` enters its zero-contact aerial phase
- **THEN** `total_fz <= 0.05 BW`, horizontal acceleration `|a_xy| <= 0.5 m/s²`, and `unsupported_frames == 0`

### Requirement: Forward MuJoCo PD simulation tests friction and stiffness interactively
When `SolveConfig.mode == "mujoco_sim"`, the solver SHALL step the 22-capsule MJCF on the 9-tile Coulomb-friction deck at `>= 480 Hz` (`mujoco.mj_step`) using PD joint actuators (`kp`, `kd`), floor friction `μ`, and optional stabilizing pelvis `assist_pct` (`0–100%`), emitting simulated `keypoints`, `qpos`, `force`, and `shear`.

#### Scenario: Low friction causes visible slip in forward simulation
- **WHEN** `Windmill` or `Flare` runs in `mujoco_sim` with `assist_pct = 0` at `μ = 0.1` versus `μ = 1.2`
- **THEN** the `μ = 0.1` simulation slides/loses height compared to `μ = 1.2` and fails Gate 1 on `slip`

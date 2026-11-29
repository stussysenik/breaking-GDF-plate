# move-solver Specification

## Purpose
Turn an authored move into a solved trajectory and the ground reaction it demands: rig IK, COM dynamics, per-cell force split, a MuJoCo cross-check, and a measured, closed loop seam.
## Requirements
### Requirement: Authored move resolves to a rig
The solver SHALL turn a move definition — pelvis position, body tilt, yaw, hand targets, foot targets over time — into `25` keypoints per frame, solving elbows and knees with two-bone IK rather than storing joint angles.

#### Scenario: Hand target honoured
- **WHEN** a move sets the left hand target to `(x, y, 0)`
- **THEN** the solved left-hand keypoint is within `2 mm` of that target

#### Scenario: Fixed frame count
- **WHEN** a move is solved at `60 fps` for `2 s`
- **THEN** the record holds `T = 120` frames

### Requirement: COM acceleration drives the ground reaction
The solver SHALL compute the whole-body centre of mass from segment masses, differentiate twice for `a_COM`, and require `sum(F) = m (a_COM + g)` with `g = (0, 0, -9.81) m/s^2`.

#### Scenario: Standing still
- **WHEN** the rig is static and fully supported
- **THEN** the total vertical force equals `m * 9.81` within `2 %`

#### Scenario: Free flight
- **WHEN** no contact is active
- **THEN** the total force is zero and the reported Newton residual is zero

### Requirement: Contact force distributes over planted cells
The solver SHALL split the total ground reaction over the cells under the planted contacts, weighting each cell by inverse squared distance to the contact, and SHALL report the resulting centre of pressure.

#### Scenario: Two hands planted
- **WHEN** both hands are down and the feet are airborne
- **THEN** only the cells under the hands carry non-zero force

#### Scenario: CoP follows load
- **WHEN** one planted cell carries all the load
- **THEN** the reported CoP equals that cell's position within `1 mm`

### Requirement: MuJoCo cross-checks the force
The solver SHALL build the deck and body in MuJoCo, run `mj_inverse` on the solved trajectory, read contact wrenches with `mj_contactForce`, and report the difference against the analytic force.

#### Scenario: Inverse dynamics agrees
- **WHEN** the MuJoCo model is stepped on a solved trajectory
- **THEN** the per-frame force difference is reported and any frame over `10 %` is listed by frame number

### Requirement: A cyclic move closes its loop seam
A move whose authored keys return to their starting pose SHALL be built so that its last frame matches its first frame in **both** pose and velocity, and the record SHALL report the measured gap rather than an assumption.

The pose gap SHALL be at most `1.0 mm` per joint. The velocity gap — the difference between the step into the seam and the step out of it — SHALL be at most `500 mm/s` at `60 fps`, which is `30 m/s^2` of seam acceleration. A move that exceeds either stays open, is differentiated with open ends, and reports `meta["loop"] = false`.

Closure is achieved, not assumed: the IK bend direction is carried across frames by parallel transport, which returns rotated after a full cycle, so the measured residual rotation is spread across the move instead of being discarded. Bounded channels (target blend, floor height) are interpolated with a monotone limiter so no clamp creates a corner at the seam.

#### Scenario: Measured closure
- **WHEN** an authored cyclic move is solved
- **THEN** `meta["loop"]` is `true`, `meta["seam_pose_mm"] <= 1.0`, and `meta["seam_vel_mm_s"] <= 500`

#### Scenario: Genuinely open move
- **WHEN** a move's last key differs from its first
- **THEN** `meta["loop"]` is `false`, the trajectory is differentiated without wrapping, and the measured gap is still recorded

#### Scenario: A combo is not a loop
- **WHEN** several moves are stitched into a combo
- **THEN** the combo reports `loop = false` and its seam gap is the real distance between the last pose of the last move and the first pose of the first

### Requirement: Solve is headless and deterministic
`bf solve <move>` SHALL run without a display, write one record, and produce byte-identical arrays for the same inputs and seed.

#### Scenario: Repeat solve
- **WHEN** the same move is solved twice
- **THEN** `force` and `keypoints` are equal element-wise

### Requirement: A subject is mass and height, not a mass scale
The solver SHALL take `mass_kg` and `height_mm` for the whole body and treat both as physical inputs. Mass scales every force exactly; height scales segment lengths and therefore changes the keypoint trajectory itself. A caller MUST NOT be offered a way to derive one body from another by scaling.

#### Scenario: Mass scales the reaction exactly
- **WHEN** the same move is solved at `70 kg` and at `95 kg`
- **THEN** every force component is larger by `95/70` within `1 %`, and the bodyweight-normalised peak is unchanged

#### Scenario: Height changes the motion
- **WHEN** the same move is solved at `1750 mm` and at `2050 mm`
- **THEN** the pelvis sits higher by the height ratio and at least one joint tip travels further per frame, so the trajectory is not a scaled copy

### Requirement: The snap guard is a speed and scales with the body
The joint-step limit SHALL scale linearly with subject height, anchored at `120 mm` per frame for a `1750 mm` body, because the same joint rotation moves a longer limb further in the same frame. The failure text SHALL name the limit actually used.

#### Scenario: Same motion, same verdict
- **WHEN** one authored move is solved at `1500 mm`, `1750 mm` and `2050 mm`
- **THEN** no solve reports a snap, at every height, even though the absolute millimetres grow with the body

#### Scenario: Limit reported
- **WHEN** a move does exceed the guard
- **THEN** the reason states the measured millimetres, the limit, and the subject height it was scaled for

### Requirement: A target is resolved in the frame that owns it
The rig SHALL resolve a hand or foot target in one of two frames, decided by what the target means and not by the subject's size:

- a **deck contact** — an authored `z` equal to that joint's ground height (`0 mm` for a hand, `90 mm` for an ankle, i.e. sole on the deck) — SHALL keep its authored `x` and `y` in deck millimetres, unscaled, and a NaN component SHALL follow the anchor computed at reference height;
- every **body-relative** target (a limb reach, a foot overhead, a blended hang) SHALL scale every axis from the pelvis with `height / 1750`.

The pelvis SHALL be authored as a deck position: `x` and `y` unscaled, `z` scaled.

#### Scenario: The plant path is height-invariant
- **WHEN** Windmill is solved at `1750 mm` and at `2050 mm`
- **THEN** the planted hand's x range is identical at both heights (`-381.6 … 180.0 mm`), while the pelvis is `17.1 %` higher

#### Scenario: The centre of pressure does not drift with the body
- **WHEN** Windmill is solved at `1750`, `1920` and `2050 mm`
- **THEN** the maximum CoP error is `0.15 mm` at each height, where resolving contacts in the body frame gave `0.15 / 33.65 / 62.00 mm`

#### Scenario: Nobody touches the deck off the deck
- **WHEN** any move is solved, at any height
- **THEN** every joint within the contact threshold of the floor lies within the deck footprint plus `1 mm`

### Requirement: Frame choice changes no threshold
Moving contacts into the deck frame MUST NOT be compensated for by relaxing a gate. The reach, snap, support and grip limits SHALL keep their values, and a powermove that failed before SHALL still fail, for its own reason.

#### Scenario: Verdicts at the reference body are unchanged
- **WHEN** the seven records are re-solved at `1750 mm` / `70 kg`
- **THEN** Toprock, Six-step and Chair freeze PASS; Windmill, Flare, Airflare and the combo FAIL, and each FAIL names support or grip — no failure is about reach

### Requirement: Hinge range is an anatomical fact, measured every frame
The rig SHALL compute flexion at both elbows and both knees as the supplement of the interior angle (a straight limb is `0`) and compare it with anatomical stops: elbow `0–150°`, knee `0–160°`. The knee stop SHALL be the passive one, because a calf can be pressed closer to a thigh than a knee can lift the shank.

Hips MUST NOT be gated: they are ball joints and breaking uses extension past straight, so a numeric limit there would be a judgement about an athlete rather than a constraint of the body.

A violation SHALL fail Gate 1 and SHALL name the joint, the frame, the measured angle and the limit.

#### Scenario: The authored library is inside the stops
- **WHEN** every authored move is solved
- **THEN** no hinge violates its limit, the worst elbow is `120.1°` and the worst knee is `151.7°` (a passive tuck), and no hinge hyperextends

#### Scenario: A fold past the stop is refused and named
- **WHEN** a pose folds the left elbow to `174°`
- **THEN** `range_of_motion` reports a violation for `l_elbow` with that angle, and Gate 1 fails with `hinge out of range: l_elbow …`

### Requirement: Angular momentum is derived, not declared
The record SHALL carry `spin`, the whole-body angular momentum about the centre of mass in `kg m^2/s`, computed as `H = Σ m_i (r_i − com) × v_i` from the same keypoints and the same wrap decision the forces use.

#### Scenario: A spin matches its inertia
- **WHEN** a body yaws at one turn per second and `H` is computed from its keypoints
- **THEN** `H_z` equals `I_zz · ω` for the same point masses within `2 %`

#### Scenario: A still body has none
- **WHEN** the keypoints do not move
- **THEN** `H` is zero to machine precision

#### Scenario: Mass scales it exactly
- **WHEN** the same motion is evaluated at twice the mass
- **THEN** `H` doubles

### Requirement: The gap between the spin needed and the spin supplied is stated
The manifest SHALL report the vertical torque the motion requires (`dH_z/dt`), the moment the recorded floor force supplies about the vertical, and the tipping moment it does supply.

Because every recorded force is vertical, the supplied vertical moment is `0` and MUST be reported as such rather than omitted: it is the honest boundary of the force model.

#### Scenario: Powermove accounting
- **WHEN** Windmill is solved at 70 kg
- **THEN** peak `|H|` is `11.04` and `H_z` `10.98 kg m^2/s`, the motion requires `40.3 N·m` about the vertical, the record supplies `0.0000 N·m`, and the tipping moment is `155.3 N·m`

#### Scenario: A vertical load cannot spin a body
- **WHEN** a vertical force is applied at any horizontal offset from the centre of mass
- **THEN** the moment about the vertical is zero and the tipping moment is not


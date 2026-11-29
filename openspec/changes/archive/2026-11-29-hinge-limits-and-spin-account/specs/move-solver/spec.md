## ADDED Requirements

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

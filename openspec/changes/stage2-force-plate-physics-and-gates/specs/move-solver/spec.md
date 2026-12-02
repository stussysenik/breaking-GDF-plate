## MODIFIED Requirements

### Requirement: Hinge range is an anatomical fact, measured every frame
The rig SHALL compute flexion at both elbows and both knees as the supplement of the interior angle (a straight limb is `0`), hip flexion and abduction in the **pelvis coordinate frame** (rather than a rigid spine chord), and ankle plantar/dorsiflexion (reported, not gated). Anatomical stops SHALL be: elbow `0–150°`, knee `0–160°` (passive stop), and pelvis-frame hip flexion `[-35°, 155°]` / abduction `[0°, 120°]`.

The solver SHALL also enforce `bone_lengths` invariance (`<= 2.0 mm`) and `trunk_clearance` (`>= 45.0 mm` from limb joints to the pelvis–neck axis). Any violation SHALL fail Gate 1 and SHALL name the joint or bone, the frame, the measured angle/distance, and the limit.

#### Scenario: The authored library is inside the stops
- **WHEN** every authored move is solved
- **THEN** no hinge violates its limit, the worst elbow is `120.1°` and the worst knee is `151.7°` (a passive tuck), and no hinge hyperextends

#### Scenario: A fold past the stop is refused and named
- **WHEN** a pose folds the left elbow to `174°`
- **THEN** `range_of_motion` reports a violation for `l_elbow` with that angle, and Gate 1 fails with `hinge out of range: l_elbow …`

#### Scenario: Limb inside trunk is refused and named
- **WHEN** a wrist or elbow passes `10 mm` from the pelvis–neck axis
- **THEN** Gate 1 fails with `inside the trunk: …`

### Requirement: The gap between the spin needed and the spin supplied is stated
The manifest SHALL report the vertical torque the motion requires (`dH_z/dt`), the moment supplied by vertical cell forces alone (`vertical_torque_nm = 0.0` by construction), the tipping moment `(M_x, M_y)`, the vertical spin couple `shear_torque_nm` supplied by the solved horizontal contact shear `(Fx, Fy)`, and `unmet_spin_torque_nm` when contact geometry cannot produce a couple (e.g., a single contact point).

#### Scenario: Powermove accounting
- **WHEN** Windmill is solved at 70 kg
- **THEN** peak `|H|` is `11.04` and `H_z` `10.98 kg m^2/s`, the motion requires `40.3 N·m` about the vertical, `vertical_torque_nm` is `0.0000 N·m`, and the tipping moment is `155.3 N·m`

#### Scenario: A vertical load cannot spin a body
- **WHEN** a vertical force is applied at any horizontal offset from the centre of mass
- **THEN** the moment about the vertical is zero and the tipping moment is not

#### Scenario: Two-contact spin closes through horizontal shear
- **WHEN** a move spins while two or more deck contacts carry load
- **THEN** `vertical_torque_nm` remains `0.0000 N·m`, `shear_torque_nm` matches the required `dH_z/dt` within `5 %`, and `unmet_spin_torque_nm` is `<= 1.0 N·m`

#### Scenario: Single-contact spin limitation stays explicit
- **WHEN** only one contact point touches the deck during a frame with non-zero `dH_z/dt`
- **THEN** the minimal contact shear records the geometric impossibility as `unmet_spin_torque_nm > 0` rather than inventing an unphysical couple

## ADDED Requirements

### Requirement: Surface contacts cover breaking support anatomy
Contact detection SHALL evaluate deck surface clearance `z_surface = joint_z - contact_radius` across `l_hand`, `r_hand`, `l_elbow`, `r_elbow`, `l_shoulder`, `r_shoulder`, `chest`, `l_heel`, `l_toe`, `r_heel`, `r_toe` merged with any active Stage-1 `pins` spans, so rolling across shoulders and upper back registers real support while keeping body surfaces above the rigid floor (`z_surface >= -5.0 mm`).

#### Scenario: Shoulder roll registers surface contact
- **WHEN** the shoulder joint sits at `z = 48 mm` (`surface radius = 55 mm`)
- **THEN** `contact_sets` includes that shoulder as an active deck contact

### Requirement: Constrained 3D contact wrench solver distributes shear
The solver SHALL distribute `(Fx, Fy, Fz)` over active deck contact points via bounded linear least squares (`scipy.optimize.lsq_linear`) enforcing `Σ F = m(a_COM + g)`, `Σ (r − com) × F = dH/dt`, and unilateral `Fz >= 0`, mapping vertical loads onto `force (T, 9, 4)`, horizontal loads onto `shear (T, 9, 4, 2)`, and required friction ratio onto `mu_req (T,)`.

#### Scenario: Shear vector closes horizontal impulse
- **WHEN** a move accelerates horizontally across planted feet or hands
- **THEN** `Σ shear` equals `m * a_xy` within residual tolerance and `mu_req` equals the peak `hypot(Fx, Fy) / Fz` across loaded contacts

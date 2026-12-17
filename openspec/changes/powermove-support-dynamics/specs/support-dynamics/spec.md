## ADDED Requirements

### Requirement: A supported frame never asks the deck to pull
For every frame with at least one active deck contact, the total vertical ground reaction SHALL satisfy `sum(fz) >= 0` and each individual contact normal SHALL satisfy `fz_i >= 0`. The solver SHALL count frames violating `sum(fz) < -1e-6 N` as pulled frames and report the frame number, active contact joints, and the required vertical acceleration. A generated mechanism SHALL report `pulled_frames = 0` before it may be labelled clean.

#### Scenario: Gravity is the floor while supported
- **WHEN** a generated Windmill is solved on the 1750 mm, 70 kg subject
- **THEN** every supported frame has `sum(fz) >= 0` and `pulled_frames` is `0`

#### Scenario: A pull is named, not clamped
- **WHEN** a supported frame would require `a_z < -9.81 m/s^2`
- **THEN** the solver names that frame, its active contacts and the required acceleration, and does not silently clamp the force to zero

### Requirement: Support repair projects the motion, never the gates
When a supported frame's required total vertical force is negative, the solver SHALL repair the trajectory inside the active contact window by projecting the pelvis trajectory onto the zero-pull boundary (the ballistic condition `a_z = -g` at the limit), re-solving IK for the reprojected frames and re-resolving contacts, rather than clamping forces or loosening any gate threshold. The repair SHALL be bounded to frames inside `pin` or `slip` contact intervals, shall leave free-flight frames (no active contact) untouched, and SHALL report the per-frame correction magnitude and count. After repair the solver SHALL re-evaluate seam pose and seam velocity so a loop seam stays closed.

#### Scenario: Trough pull is repaired inside the plant window
- **WHEN** the Windmill's rising-lobe handoff frames around frame 134 would require negative total vertical force
- **THEN** those supported frames are reprojected inside their contact window, the per-frame repair delta is reported, and the loop seam still closes within the seam budget

#### Scenario: Free flight is not repaired
- **WHEN** a frame has no active contact
- **THEN** support repair does not modify that frame

#### Scenario: No gate threshold changes
- **WHEN** the repaired trajectory is gated
- **THEN** Gate 1 compares against the same Newton, CoP, cell, friction and ROM thresholds as before the change

### Requirement: Friction demand is load-weighted and read beside its load
The solver SHALL compute friction demand per contact as `|tangent_i| / load_i` where `load_i` is the normal load carried by that contact, and SHALL aggregate `mu_req` as the maximum over contacts whose `load_i` is at least a declared `load_floor`. The record SHALL carry `mu_req`, the frame at which it occurs, the contact joint, the normal load at that frame (`fz`), and the number of contacts excluded by the floor. A contact below the floor SHALL NOT produce an unbounded ratio; its own demand MAY be reported separately. The Gate 1 friction row SHALL keep its existing rule: `max_friction_req > friction` fails with `slip`.

#### Scenario: Demand is legible next to the load
- **WHEN** a frame reaches the maximum friction demand
- **THEN** the record reports `mu_req`, frame, joint and that contact's normal load together, so a demand of `57.5` on a `7.1 N` normal load cannot be mistaken for a full-body friction reading

#### Scenario: Near-zero normal share does not explode
- **WHEN** a contact carries normal load below `load_floor` while another contact carries the body
- **THEN** the near-zero contact is excluded from `mu_req`, counted as excluded, and no unbounded demand value enters Gate 1

### Requirement: Declared mechanism contacts reach the solver
The solver SHALL resolve the mechanism's authored contact schedule and `extra_contacts` into its contact set with the same joint names, phase intervals and `pin`/`slip` modes. Contact intervals declared in `data/mechanisms/<move>.json` SHALL affect which frames count as supported, which frames are eligible for support repair, and the unsupported-frame count. A declared interval that the geometric contact set contradicts SHALL be reported by joint and frame, and the solver SHALL NOT silently treat authored contacts as metadata.

#### Scenario: Authored extra contact supports the body
- **WHEN** a mechanism declares a shoulder or chest contact interval and that joint reaches the deck within its radius
- **THEN** the solver contact set carries that joint and the unsupported-frame count uses it

#### Scenario: Declared but geometrically absent
- **WHEN** a mechanism declares a contact interval in which the joint never reaches the deck
- **THEN** the discrepancy is reported with joint and frame range rather than counted as support

### Requirement: Support failure stays visible and measured
A mechanism that still fails support, friction, or loop closure after repair SHALL report `FAIL` with measured numbers, and the benchmark / acceptance record SHALL keep that failure visible. Passing tests for windmill support SHALL be earned by generating motion with `pulled_frames = 0` and `mu_req` at or below the friction budget; no assertion may be satisfied by relaxing a gate limit, and no `slip`/`pulled` reason may be hidden.

#### Scenario: Landed by motion, not by threshold
- **WHEN** `test_the_floor_decides_the_verdict_not_the_forces` runs against the generated Windmill at friction `1.2`
- **THEN** it passes because the solved motion carries no `slip` reason and no pull, with the measured `mu_req` and `fz` recorded

#### Scenario: Still failing is still reported
- **WHEN** a mechanism cannot be repaired within contact windows and still requires a pull or exceeds friction
- **THEN** the gate reports `FAIL`, the benchmark reports the failed metric and frame, and the journal entry states the gap

## ADDED Requirements

### Requirement: A reference cycle retargets to rig key poses at 16 keys per revolution
The system SHALL retarget a `reference-1` cycle onto the rig and emit a `key_poses` mechanism draft: fit bone lengths to the rig, map keypoints to the 25-joint rig, normalise phase, resample to **16 keys per revolution**, and write authored key poses with `u`, pelvis, yaw/tilt/roll, and hand/foot targets (with blend). The draft SHALL obey the `key_poses` contract: at least two keys, first key `u = 0`, strictly increasing `u`, and a closed seam by construction where the final key repeats the first pose with only the winding channels advanced by full turns.

#### Scenario: Windmill reference becomes a 16-key cycle
- **WHEN** a solver-backed windmill reference cycle is retargeted with four revolutions
- **THEN** the draft carries 16 authored keys per revolution, expands to `16 × 4 + 1 = 65` keys, and the first and last pose values match on pelvis, tilt, hands and feet

#### Scenario: First key not at zero is refused
- **WHEN** a retargeted draft's first key is not at `u = 0`
- **THEN** generation refuses with a reason naming the first key requirement and produces no keys

#### Scenario: Mirror keeps the seam
- **WHEN** a retargeted key-pose draft is mirrored (swap left/right, flip x, yaw and roll)
- **THEN** the mirrored draft still closes on its own first pose and the winding channels remain consistent

### Requirement: Winding belongs to the channel that winds
Expansion SHALL add a full turn of `360°` per revolution only to the channel whose authored cycle completes a rotation across the `[0, 1)` phase. A channel that is constant over the cycle (for example windmill yaw at constant `0`) SHALL NOT be wound; a channel that advances through a revolution (for example roll `0 -> 337.5°` per revolution) SHALL reach `1440°` at the seam for four revolutions. The seam key SHALL be the first key plus exactly those full turns.

#### Scenario: Windmill winds roll and not yaw
- **WHEN** the windmill mechanism with four revolutions is expanded
- **THEN** the seam differs from key 0 by `+1440°` roll and `0°` yaw

#### Scenario: Constant channel does not spin
- **WHEN** an authored cycle has a constant yaw and a turning roll
- **THEN** the seam yaw equals the first yaw and no artificial `360°` jump is introduced

### Requirement: Mechanism signature is a deterministic identity descriptor
The system SHALL compute a mechanism signature from any motion: contact schedule and support sequence, pelvis orbit (radius and height profile, including the number of vertical lobes per revolution), trunk attitude channels (tilt, roll, twist), winding channels (which channels advance and by how much per revolution), limb phase programs, plant side and tempo range. The signature of a mechanism SHALL be computed from its expanded keys and compared to the declared/other mechanism signatures with declared tolerances. A match SHALL name the mechanism; an ambiguous match between two mechanisms, or no match, SHALL be reported by name and SHALL NOT be resolved by silently picking the nearest.

#### Scenario: Expanded windmill matches its own signature
- **WHEN** the windmill mechanism is expanded and its signature is computed
- **THEN** it matches the windmill signature within tolerance and reports the matching channels and residual

#### Scenario: Ambiguous signature is named
- **WHEN** a retargeted cycle lies within tolerance of two mechanism signatures
- **THEN** the match reports both candidates as ambiguous and does not generate keys for either without an explicit choice

### Requirement: Generation validates the expanded motion against geometry, seam and contacts
`generate_mechanism` SHALL evaluate the expanded keys and refuse with a named reason when geometry, seam, step or contact checks fail: bone length residual `<= 2 mm`, surface penetration `>= -5 mm`, reach violations `0`, seam pose `<= 1 mm` and seam velocity within the per-move budget (default `500 mm/s`, windmill `700`, swipe `800`), joint step `<= 120 mm/frame` at 1750 mm, and declared contact intervals consistent with the geometric contact set. Each refusal SHALL name the failing frame and channel (or joint), and no partial key set SHALL replace the current keys.

#### Scenario: Seam blowout names frame and channel
- **WHEN** a candidate cycle exceeds the seam velocity budget
- **THEN** generation refuses, naming the seam channel, measured mm/s, the budget and the frame at the seam

#### Scenario: Contact mismatch names joint and frame
- **WHEN** a declared contact interval has no geometric contact at a frame
- **THEN** generation reports the joint and frame range instead of treating the interval as supported

### Requirement: Failed gates loop back to the depth solve within a bounded budget
When generation validation fails on a mechanism built from a reference solve, the solver SHALL feed the named failing frames and channels back to the depth solve as tightened constraints or priors on exactly those frames, re-solve depth, re-retarget and re-gate. The loop SHALL be deterministic, bounded to at most three iterations, and SHALL return either a cycle that passes with its measured numbers or a named refusal carrying the best record and which constraint was tightened. No silent fallback, no relaxed gate threshold.

#### Scenario: A seam failure tightens the seam constraint
- **WHEN** the first retarget fails the seam velocity budget on the roll channel
- **THEN** the depth solve re-runs with the seam constraint tightened on that channel, the cycle is re-gated, and the iteration count and change are reported

#### Scenario: Budget exhausted is a named refusal
- **WHEN** three loop-back iterations still fail the same gate
- **THEN** generation refuses with the gate, frame, channel and best measured values, and keeps the previous good keys

### Requirement: Extra key density is not the default
The system SHALL keep 16 keys per revolution as the retarget cadence. Changing the cadence SHALL require a recorded benchmark showing no regression across the mechanism suite; the known trade-off stands: 32 keys/rev lowered peak friction demand (`mu` max `57.5 -> 5.13`) but raised the seam from `680` to `2504 mm/s` because the plant ramp starts at the seam, and an extra midpoint key at the trough changed nothing.

#### Scenario: Cadence change is benchmarked
- **WHEN** a candidate changes the key count per revolution
- **THEN** the benchmark runs across all seven mechanisms and reports seam, step and friction demand before the cadence is accepted or reverted

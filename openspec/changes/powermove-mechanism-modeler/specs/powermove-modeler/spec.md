## ADDED Requirements

### Requirement: Mechanism record is the authoring source of truth
The modeler SHALL represent a powermove as a `PowermoveMechanism` record containing move name, summary, optional reference motion, closed flag, plant side (`left` or `right`), revolutions, seconds per rev (with declared `tempo_range`), BPM, key step, samples per rev, plant pivot, pelvis orbit (radius, height, vertical pump, plane tilt), yaw (direction, harmonic swing), trunk attitude (tilt, roll, twist and cyclic amplitudes), per-limb phase programs (`hand_l`, `hand_r`, `foot_l`, `foot_r`), and contact schedule. The mechanism MUST be serializable, restorable, and validated before generation. Joint keys MUST be derived from it; a hand-edited key set is a working copy, not a second source of truth.

#### Scenario: Generate from a mechanism
- **WHEN** the user loads the windmill mechanism source, sets a left-hand pivot, four revolutions and 0.84 s/rev
- **THEN** the modeler stores those values in one mechanism record and generates keys from it

#### Scenario: Invalid mechanism is refused by name
- **WHEN** a mechanism omits the move name or carries a non-finite orbit radius
- **THEN** generation is refused with the missing field named, and no keys are replaced

### Requirement: General powermoves catalog is selectable and playable in Viewer and Modeler
The system SHALL ship a data-driven catalog of general powermoves in `data/mechanisms/*.json` (`windmill`, `flare`, `airflare`, `backspin`, `swipe`, `halo`, `headspin`) and include their solved multi-revolution trajectories in `apps/web/records.json` and `GET /mechanisms`. Both the `3D` viewer and the `Modeler` MUST provide an immediate selector over this powermoves list so a user can pick any general powermove, play it, inspect its physics, and use it as a generator source without hunting through raw mocap archives.

#### Scenario: Viewer selects and plays a general powermove
- **WHEN** the user opens the `3D` viewer and picks `Flare` or `Windmill` from the move selector
- **THEN** the multi-revolution trajectory loads on the digital twin and plays with its real Gate 1 verdict and force/momentum channels

#### Scenario: Modeler lists all general mechanisms as sources
- **WHEN** the user opens the `Modeler` generator panel
- **THEN** every mechanism in `data/mechanisms/*.json` appears in the Source selector alongside loaded 3D captures

### Requirement: Generator derives closed keys from a mechanism
The system SHALL expand a mechanism into Pose keys (pelvis, yaw/tilt/roll, hand and foot targets) and then into IK joint keys. A closed representation MUST place the first pose again as the final key; an open representation MUST repeat whole and name the repeat. The generator MUST refuse a request above the 600-frame stage cap, a tempo outside the representation's declared range, a contact schedule leaving invalid intervals or empty support when required, or an orbit that puts a target out of IK reach, and MUST name the frame or joint that caused the refusal.

#### Scenario: Closed seam by construction
- **WHEN** a windmill mechanism with four revolutions is generated
- **THEN** the final key equals the first pose exactly and the result reports the frame count

#### Scenario: Over-cap request
- **WHEN** the requested revolutions and tempo exceed 600 frames
- **THEN** the generator returns a named refusal with the computed frame count and no partial key set

#### Scenario: Plant mirror keeps the seam
- **WHEN** the plant side is mirrored
- **THEN** the mirrored keys still close on their own first pose and the pivot and yaw direction move to the opposite side

### Requirement: One generator implementation
The generator SHALL live in the Python core and be reachable as both `bf powermove generate` and `POST /generate` on `bf serve` (with `GET /mechanisms` listing available sources). For the same mechanism and the same body, both entry points MUST return identical keys. The Studio MUST call the endpoint rather than reimplementing IK or the mechanism math in TypeScript.

#### Scenario: CLI and HTTP agree
- **WHEN** the same mechanism is generated through the CLI and through the HTTP endpoint
- **THEN** the two key sets are byte-identical after JSON normalization

#### Scenario: Studio uses the core
- **WHEN** the user presses Generate or adjusts a mechanism parameter in the modeler
- **THEN** the request goes to `/api/generate` -> Python core and the returned keys populate the stage

### Requirement: The generator carries no per-move code
`bf/powermove.py` SHALL expand every move through one code path. Move-specific knowledge (contacts, pivot, axis, orbit, limb phase, tempo, symmetry) MUST live in `data/mechanisms/<move>.json`, and adding a move MUST NOT require editing Python. A test SHALL assert that no move name appears as a branch in the generator source.

#### Scenario: New move, no code change
- **WHEN** a new `data/mechanisms/<move>.json` is added and `bf powermove generate` runs with its name
- **THEN** keys are generated without any Python edit

#### Scenario: No per-move branches
- **WHEN** the generator source is scanned for move names or per-move conditionals
- **THEN** the scan finds none

### Requirement: Stage handles edit mechanism parameters
The stage SHALL provide direct handles for the pelvis orbit ring, plant pivot, yaw ring, trunk tilt/roll arc, and hand/foot targets. Dragging a handle MUST update the corresponding mechanism parameter, show a millimetre or degree readout, and refresh the preview. A handle MUST snap to deck contacts where the representation allows it; a refused edit MUST leave the previous parameter visible with the reason.

#### Scenario: Orbit radius drag
- **WHEN** the user drags the orbit ring outward
- **THEN** the mechanism’s orbit radius increases in millimetres and the preview updates from the regenerated keys

#### Scenario: Unreachable pivot
- **WHEN** the user drags the plant pivot beyond arm reach
- **THEN** the edit is refused with the joint and frame named, and the previous pivot remains

### Requirement: Timeline carries keys, phases, contacts, seam and failures
The timeline SHALL show a beat grid at the configured BPM, key diamonds, phase bands, contact intervals, the loop-seam marker, and per-frame gate failures on one time axis. Dragging the playhead MUST pause playback and show the exact frame. Clicking a failure marker MUST jump the playhead to that frame.

#### Scenario: Beat grid
- **WHEN** BPM is 120 at 60 fps
- **THEN** a beat tick appears every 30 frames

#### Scenario: Failure jump
- **WHEN** a gate failure is marked at frame 137
- **THEN** clicking it pauses playback and shows frame 137

### Requirement: Curve panel edits C1 channels and warns on kinks
The modeler SHALL expose pelvis XYZ, yaw, tilt, roll and contact-target channels in a curve panel with C1 tangent handles. It MUST detect a kink (a tangent discontinuity above the solver’s step tolerance) and name the channel and frame before solving. It MUST NOT auto-smooth a curve to hide the warning.

#### Scenario: Kink named before solve
- **WHEN** a yaw tangent is discontinuous at frame 88
- **THEN** the panel names the yaw channel and frame 88 and does not alter the curve

#### Scenario: Tangent edit reaches the keys
- **WHEN** the user applies a tangent edit
- **THEN** the generated keys reflect the new tangent and the next Evaluate uses them

### Requirement: Contacts panel owns the contact schedule
The modeler SHALL list each contact interval with joint, start phase, end phase, mode (`pin` or `slip`) and load share. The mechanism source MUST supply the default schedule; the user MUST be able to add, remove and retime intervals on the timeline. A pinned interval MUST report zero horizontal slip or name the slipping frame; a slipping interval MUST report its measured displacement.

#### Scenario: Add a contact interval
- **WHEN** the user adds a right-hand interval from phase 0.10 to 0.45
- **THEN** the timeline, the stage marker and the next gate evaluation all use that interval

#### Scenario: Pin versus slip
- **WHEN** an interval is set to `pin`
- **THEN** the gate reports zero horizontal slip for that joint, or names the frame where slip occurred

### Requirement: Gate panel evaluates through the one solver path
Evaluate SHALL bake the current keys and call the existing `/solve` endpoint. The gate panel MUST render the returned Gate 1 rows (bone length, floor penetration, joint limits, trunk clearance, loop seam, joint step, support, friction, spin) and MUST name every failure by joint, frame and limit. It MUST NOT compute or display a PASS that the solver did not return. If the solver is unavailable, the gate MUST read UNRUN with the reason.

#### Scenario: Failure is named
- **WHEN** a generated move puts a knee past its passive stop at frame 204
- **THEN** the gate reads FAIL and names the knee, frame 204 and the 160° limit

#### Scenario: Solver unavailable
- **WHEN** `/solve` cannot be reached
- **THEN** the gate reads UNRUN with the connection reason and no row is shown as PASS

### Requirement: Body defaults to a human-resembling digital twin
The default stage SHALL render a clean, opaque skinned human digital twin (`smplx-neutral`, with `smplx-male`, `smplx-female`, `mixamo-*`, and `rigify` selectable) driven by the solver's 25-joint kinematics so segment proportions agree with `rig.SEG_FRACTION` within 5 % at 1500, 1750 and 2050 mm. The default MUST NOT draw an anatomical skull with eye sockets, ribcage, vertebrae, iliac wings, or muscle-bulge clutter, and the ground shadow MUST render clean skeletal line projections and COM contact cue without flattened anatomical meshes.

#### Scenario: Default first paint
- **WHEN** the viewer or modeler opens with default settings
- **THEN** the stage renders the human-proportioned skinned digital twin cleanly without anatomical ribs, skull sockets, or X-ray skeleton clutter

#### Scenario: Proportions are checked
- **WHEN** the proportion check runs at 1500, 1750 and 2050 mm
- **THEN** every segment ratio is within 5 % of the Python rig’s fractions

### Requirement: Skeleton is a minimal debug overlay
The skeleton SHALL be an off-by-default debug overlay of minimal joint centres and L/R-tinted bone lines only. Toggling it MUST NOT change the pose, the keys, the contacts or the verdict. Anatomical ribcage/skull detail MUST stay disabled on the default stage.

#### Scenario: Toggle does not move the body
- **WHEN** the skeleton overlay is switched on and off
- **THEN** the digital twin pose and the gate numbers are unchanged

### Requirement: Powermove biomechanical analysis accounts for flow, symmetry, central points, and momentum roles
For every powermove (generated, modeled, or imported 3D), the system SHALL compute and expose in Python and in the Studio UI:
- **Limb flows**: path length, peak and mean speed, kinetic energy share, and phase lead sequence per limb (`arm.L`, `arm.R`, `leg.L`, `leg.R`, `torso`, `head`).
- **Symmetries**: bilateral left/right pose symmetry score, L/R phase lag in degrees, and support load share balance.
- **Central points**: COM orbit radius and height, static vs dynamic CoP (`dcop_err_mm`), support pivot & stability margin, and spin axis (`H / |H|`).
- **Torque & initiating vs offsetting angular momentum**: exact segment decomposition $H = \sum_\ell H_\ell$ and rate $\tau_\ell = dH_\ell / dt$ projected onto the dominant spin axis $\hat{H}_{\text{dom}}$, naming which limbs **initiate** spin angular momentum (positive spin contribution & drive torque impulse), which limbs **offset / counter-balance** (opposing axial spin or cancelling transverse tipping moment), principal inertia modulation ($I_{\max}/I_{\min}$), and the ground torque vs grip budget.

#### Scenario: Momentum role decomposition sums to total spin
- **WHEN** Windmill or Flare is analysed across a full revolution
- **THEN** the sum of limb angular momentum vectors equals whole-body `H` at every frame within numerical precision, and the analysis identifies the initiating limb(s) and offsetting limb(s) with numeric shares and torques

### Requirement: Persistence and undo
The modeler SHALL persist the mechanism, panel layout, folds and panel order through the guarded storage boundary. A blocked or full store MUST surface a note and MUST NOT throw from a watcher. Generate and every committed handle or curve edit MUST take exactly one undo checkpoint.

#### Scenario: Reload restores the mechanism
- **WHEN** the page reloads after a mechanism edit
- **THEN** the same mechanism and generated keys return

#### Scenario: Undo one generate
- **WHEN** the user presses Undo after a generate
- **THEN** the previous key set and mechanism return in one step

### Requirement: Export round-trips
The modeler SHALL export the current keys as keys JSON and as a `motion-1` file. Re-importing either file MUST reproduce the same keys and body. The mechanism MAY travel as optional `meta.modeler.mechanism`; a reader that does not know the field MUST ignore it.

#### Scenario: Keys round-trip
- **WHEN** keys are exported and re-imported
- **THEN** the key frames, joint order and values are identical

#### Scenario: Unknown metadata is ignored
- **WHEN** a `motion-1` file carries `meta.modeler.mechanism` and is read by an older consumer
- **THEN** the motion plays unchanged and the unknown field is ignored

### Requirement: Acceptance is measured, not claimed
A generated Windmill at the 1750 mm, 70 kg subject SHALL be accepted only when the measured rows hold: bone length ≤ 2 mm, floor penetration ≥ −5 mm, loop seam ≤ 1.0 mm pose and ≤ 500 mm/s velocity, joint step ≤ 120 mm/frame. Gate 1 status MUST be reported as computed, including FAIL. The acceptance run MUST leave a screenshot and a journal entry with the numbers.

#### Scenario: Windmill acceptance
- **WHEN** a four-revolution Windmill is generated at 0.84 s/rev and evaluated
- **THEN** the geometry rows are reported with their measured values and the Gate 1 status is shown as returned

#### Scenario: A failing move is not hidden
- **WHEN** the generated move fails Gate 1 on support or friction
- **THEN** the failure stays visible on the timeline and in the journal, and the move is not labelled PASS

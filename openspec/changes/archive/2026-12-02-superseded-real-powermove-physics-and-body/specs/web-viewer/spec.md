## MODIFIED Requirements

### Requirement: The viewer states whether it is solving or deriving
The workbench SHALL offer height, mass, floor friction, speed, solver mode (`projected` vs `mujoco_sim`), physics `assist %`, and muscle stiffness (`kp`) as controls. When `bf serve` answers, changing subject, solver mode, assist, or stiffness SHALL re-solve and display numbers from that solve. When served statically, the viewer SHALL disable server-required controls (`height`, `solver mode`, `assist`, `stiffness`), keep deriving mass and speed from the baked record, and say which mode it is in.

#### Scenario: Live mode
- **WHEN** the page is served by `bf serve` and the height slider moves to `192 cm` or mode switches to `mujoco_sim`
- **THEN** the panel reads `live solve`, a solve request is made with those parameters, and the method panel updates from the returned record

#### Scenario: Static mode
- **WHEN** the same page is opened from a plain static server
- **THEN** `height`, `solver mode`, `assist`, and `stiffness` controls are disabled and the mode label states the static limitation

### Requirement: Rotation is visible, not just reported
The viewer SHALL draw the record's angular momentum as a vector at the centre of mass, scaled against that trial's peak, and SHALL draw `H_z` across the whole move with a playhead at the current frame, so the building and spending of spin is visible rather than inferred.

The Gates panel SHALL show hinge maxima against their limits, peak `|H|` with `H_z`, the spin torque required versus shear-supplied spin torque (`shear_torque_nm`) and vertical-only moment (`0.00`), and the tipping moment.

The Method panel SHALL state the law and solver mode the numbers come from.

#### Scenario: Selecting a re-authored powermove
- **WHEN** `Windmill` is selected
- **THEN** the Gates panel shows `PASS`, hinge maxima inside stops, `|H|` and `H_z`, required vs supplied shear torque, and an arrow proportional to `|H|` stands at the COM

#### Scenario: Scrubbing
- **WHEN** the frame changes
- **THEN** the playhead moves along the `H_z` trace and the arrow length follows that frame's `|H|`

#### Scenario: No spin data
- **WHEN** the loaded record has no `spin`
- **THEN** the arrow and the trace are absent and nothing throws

## ADDED Requirements

### Requirement: Body renders as an articulated volumetric mannequin with 3D reaction arrows
The Three.js stage SHALL render a lit volumetric mannequin (capsule limbs, oriented chest/ribcage shell with sternum/front marker, pelvic wedge, head sphere with facing indicator, and hand/foot blocks) matching the 22-capsule collision dimensions, plus a toggle to overlay or switch to the 25-joint wireframe skeleton.

When `shear` is present, cell/contact force vectors SHALL tilt along `(Fx, Fy, Fz)`, active surface contacts (including shoulders, upper back, elbows, hands, and feet) SHALL show pressure rings on the deck, end-effectors (`l_hand`, `r_hand`, `l_toe`, `r_toe`, `head`) SHALL render velocity ribbons, and zero-contact parabolic intervals SHALL display an `AIRBORNE · BALLISTIC` status indicator.

#### Scenario: Volumetric body and 3D shear arrows paint cleanly
- **WHEN** `Windmill` or `Airflare` plays in `apps/web/index.html`
- **THEN** capsule limb meshes, chest orientation marker, active floor contact rings, velocity ribbons, and tilted 3D reaction arrows render with zero console errors

### Requirement: Sandbox physics controls expose assist and friction testing
When connected to `bf serve`, changing `Solver mode` to `mujoco_sim`, dragging `Assist %` (`0–100%`) or `Stiffness`, or dragging `Floor μ` (`0.05–1.80`) SHALL let the user observe how friction and stiffness alter physical stability, and any `assist > 0` solve SHALL visibly show Gate 1 failing/unvalidating due to assist.

#### Scenario: Assisted solve shows honest Gate 1 lock
- **WHEN** `Assist %` is set to `35 %` in `mujoco_sim`
- **THEN** Gate 1 never renders `PASS` and displays the active assist percentage

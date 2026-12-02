## MODIFIED Requirements

### Requirement: Viewport is a 3D stage
The viewport SHALL render the deck, the 3x3 tile grid, the volumetric 22-capsule mannequin (with wireframe toggle), active surface contact rings, velocity ribbons, and tilted 3D `(Fx, Fy, Fz)` force vectors per planted contact. Orbit SHALL be middle-drag, pan SHALL be shift+middle-drag, and zoom SHALL be the scroll wheel.

#### Scenario: Orbit does not change the record
- **WHEN** the camera is orbited
- **THEN** the pose and force numbers are unchanged and only the view matrix differs

#### Scenario: Force vector length
- **WHEN** a contact carries more force
- **THEN** its vector is drawn longer, scaled to bodyweight, and tilted along `(Fx, Fy, Fz)`

### Requirement: Inspector changes re-solve live
Mass, speed, friction, `Solver mode`, `Assist %`, and `Stiffness kp` SHALL be editable sliders. A change SHALL trigger a re-solve, reload the record, and update the heatmap and gates without restarting the app.

#### Scenario: Mass change
- **WHEN** mass moves from `70` to `90 kg`
- **THEN** the peak cell load in BW stays comparable while absolute newtons rise, and the gates re-evaluate

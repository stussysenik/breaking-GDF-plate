## MODIFIED Requirements

### Requirement: Viewport is a 3D stage
The viewport SHALL render the deck, the 3x3 tile grid, a toggleable volumetric capsule mannequin (plus 25-joint wireframe overlay), end-effector velocity ribbons, active contact surface rings (hands, elbows, shoulders, upper back, feet), and 3D tilted force vectors `(Fx, Fy, Fz)` per active contact. Orbit SHALL be middle-drag, pan SHALL be shift+middle-drag, and zoom SHALL be the scroll wheel.

#### Scenario: Orbit does not change the record
- **WHEN** the camera is orbited
- **THEN** the pose and force numbers are unchanged and only the view matrix differs

#### Scenario: 3D force vector tilts with horizontal shear
- **WHEN** a contact carries both normal `Fz` and horizontal shear `(Fx, Fy)`
- **THEN** its arrow tilts in 3D along `(Fx, Fy, Fz)` with length scaled to bodyweight

### Requirement: Inspector changes re-solve live
Mass, speed, friction, solver mode (`projected` vs `mujoco_sim`), physics `assist %`, and stiffness (`kp`) SHALL be editable controls. Any change SHALL trigger a background re-solve (debounced, latest-wins), reload the record, and update the heatmap, 3D mannequin, and gates without blocking the UI thread.

#### Scenario: Mode or assist change updates stage and gate honesty
- **WHEN** solver mode is switched to `mujoco_sim` with `assist = 25 %`
- **THEN** the viewport updates off the UI thread and Gate 1 refuses `PASS` while naming the active assist

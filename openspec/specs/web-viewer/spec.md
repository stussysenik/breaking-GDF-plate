# web-viewer Specification

## Purpose
Browser-based BREAKFLOOR workbench for interactive 3D move playback, camera perspective inspection, live solving, and visual verification.
## Requirements
### Requirement: Static player reads a record
The web app SHALL load a `.npz` record and render the deck, the rig, the force heatmap, and the gates without a server-side component.

#### Scenario: Open a record
- **WHEN** a record is dropped on the page or named in the URL
- **THEN** the deck and rig appear and the transport can scrub the full duration

### Requirement: No physics in the browser
The web app SHALL only read precomputed arrays and SHALL NOT run MuJoCo, IK, or inverse dynamics.

#### Scenario: Mass slider
- **WHEN** the mass slider is moved in the browser
- **THEN** the app selects a precomputed record for that mass, or states that it must be re-solved on the desktop

### Requirement: Gates render their true state
The web app SHALL render PASS, FAIL, and UNRUN distinctly, and SHALL NOT show a gate as passing when the record carries no result.

#### Scenario: Unrun gate
- **WHEN** the record has no Gate 2 result
- **THEN** Gate 2 renders as UNRUN with the recorded reason

### Requirement: Deploy is static
The build SHALL produce static files deployable to any static host, with no API keys and no database.

#### Scenario: Build output
- **WHEN** the web app is built
- **THEN** the output directory contains only HTML, JS, CSS and the sample record

### Requirement: The viewer states whether it is solving or deriving
The workbench SHALL offer height, mass, floor friction and speed as subject controls. When a solve endpoint answers, a control change SHALL re-solve and the displayed numbers SHALL come from that solve. When it does not, the viewer SHALL disable the controls it cannot honour (height, floor), keep deriving mass and speed from the baked record, and say which mode it is in.

#### Scenario: Live mode
- **WHEN** the page is served by `bf serve` and the height slider moves to `192 cm`
- **THEN** the panel reads `live solve`, a solve request is made with that height, and the method panel reports a record solved for that body

#### Scenario: Static mode
- **WHEN** the same page is opened from a plain static server
- **THEN** the height and floor controls are disabled, the panel says the record is baked at 175 cm / 70 kg, and mass and speed remain exact derivations

#### Scenario: One record, one body
- **WHEN** a record was solved for a different subject than the controls describe
- **THEN** selecting it re-solves it for the current subject instead of animating another body's physics, and the frame position survives the swap

### Requirement: A combo can be built and solved
The viewer SHALL let a move be appended to a combo, removed again, and solved for the current subject as one record.

#### Scenario: Build and animate
- **WHEN** two powermoves are appended and the combo is solved
- **THEN** one record appears containing both moves, it animates frame by frame, and its own Gate 1 verdict is shown

#### Scenario: Combo needs a solver
- **WHEN** a combo is requested on a static page
- **THEN** the viewer refuses with a message naming `bf serve`, rather than faking a record

### Requirement: The viewer can stand where the camera stood
The workbench SHALL offer a Camera view that places the scene camera at the record's `t`, looks along `-R[2]`, uses `-R[1]` as up, and derives its field of view from `K[0][0]`. It SHALL preserve the phone's horizontal field of view when the panel aspect is not `16:9`, cropping rather than stretching, and it SHALL restore the orbiting camera's own field of view when another view is chosen.

#### Scenario: Choosing the view
- **WHEN** Camera is pressed on a loaded record
- **THEN** the renderer's camera position equals `t[0]`, its up equals `-R[0][1]`, and the force bars and cell pads are visible from that angle

#### Scenario: Resizing the panel
- **WHEN** the stage is resized while the Camera view is active
- **THEN** the vertical field of view is recomputed from the fixed horizontal one, so the framing changes by cropping only

#### Scenario: Leaving the view
- **WHEN** Track, Front, Side, Plan or Force is chosen after Camera
- **THEN** the camera returns to `40°` vertical and `+Z` up

### Requirement: Each control appears once
The sidebar SHALL contain exactly one control per input. No element id may be duplicated, because `getElementById` returns the first and silently ignores the rest.

#### Scenario: One mass slider
- **WHEN** the sidebar is parsed
- **THEN** `mass`, `massv`, `tempo`, `tempov` and `derived` each appear exactly once

### Requirement: Rotation is visible, not just reported
The viewer SHALL draw the record's angular momentum as a vector at the centre of mass, scaled against that trial's peak, and SHALL draw `H_z` across the whole move with a playhead at the current frame, so the building and spending of spin is visible rather than inferred.

The Gates panel SHALL show hinge maxima against their limits, peak `|H|` with `H_z`, the spin torque required with the amount the record supplies, and the tipping moment.

The Method panel SHALL state the law the numbers come from.

#### Scenario: Selecting a powermove
- **WHEN** Windmill is selected
- **THEN** the panel reads `120.1°/150 · 143.5°/160`, `11.0 · H₂ 11.0`, `40 N·m · supplies 0.00`, `155 N·m`, and an arrow of length proportional to `|H|` stands at the COM

#### Scenario: Scrubbing
- **WHEN** the frame changes
- **THEN** the playhead moves along the `H_z` trace and the arrow length follows that frame's `|H|`

#### Scenario: No spin data
- **WHEN** the loaded record has no `spin`
- **THEN** the arrow and the trace are absent and nothing throws


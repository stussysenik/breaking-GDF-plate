## ADDED Requirements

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

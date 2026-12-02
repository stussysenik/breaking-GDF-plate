# workbench-editor Specification

## Purpose
Native desktop GLFW/ImGui/ModernGL workbench for editing breaking moves, inspecting deck loads, and viewing gate verdicts.
## Requirements
### Requirement: Editor opens on a playable state
`bf studio` SHALL open a window showing a solved move already playing, a visible 3D figure, and a glowing deck, with no dialog, wizard, or empty state on first paint.

#### Scenario: First paint
- **WHEN** the editor starts with no arguments
- **THEN** the Chair freeze move is loaded, the transport is playing, and the viewport shows the rig above the deck

### Requirement: Viewport is a 3D stage
The viewport SHALL render the deck, the 3x3 tile grid, the 25-joint rig, a ghost trail, and a force vector per planted contact. Orbit SHALL be middle-drag, pan SHALL be shift+middle-drag, and zoom SHALL be the scroll wheel.

#### Scenario: Orbit does not change the record
- **WHEN** the camera is orbited
- **THEN** the pose and force numbers are unchanged and only the view matrix differs

#### Scenario: Force vector length
- **WHEN** a contact carries more force
- **THEN** its vector is drawn longer, scaled to bodyweight

### Requirement: Timeline is a DAW scrubber
The timeline SHALL show a beat grid at a configurable BPM, a playhead, move-boundary diamonds, and contact markers. It SHALL support play, pause, step one frame, loop, and drag-to-scrub.

#### Scenario: Scrub pauses
- **WHEN** the playhead is dragged
- **THEN** playback pauses and the viewport shows that exact frame

#### Scenario: Beat grid
- **WHEN** BPM is `120` at `60 fps`
- **THEN** a beat tick appears every `30` frames

### Requirement: Combo stack edits the sequence
The editor SHALL hold an ordered list of moves, allow appending from the library, removing by click, and reordering, and SHALL rebuild the record on every change.

#### Scenario: Append
- **WHEN** a move is appended
- **THEN** total duration grows by that move's duration and the timeline extends

### Requirement: Inspector changes re-solve live
Mass, speed, and friction SHALL be editable sliders. A change SHALL trigger a re-solve, reload the record, and update the heatmap and gates without restarting the app.

#### Scenario: Mass change
- **WHEN** mass moves from `70` to `90 kg`
- **THEN** the peak cell load in BW stays comparable while absolute newtons rise, and the gates re-evaluate

### Requirement: Tile heatmap is readable
The deck SHALL colour each tile by its peak cell load — safe, near limit, over limit — and SHALL print the numeric value under the colour. Selecting a tile SHALL highlight it.

#### Scenario: Over limit
- **WHEN** a tile exceeds `5 BW` on any cell
- **THEN** that tile is drawn in the danger colour and its value is shown

### Requirement: Editor stays responsive
The UI SHALL render at display refresh rate and SHALL NOT block on the solver; a re-solve runs off the UI thread and swaps in when ready.

#### Scenario: Re-solve in flight
- **WHEN** a slider is dragged continuously
- **THEN** the viewport keeps drawing and only the last requested solve is applied


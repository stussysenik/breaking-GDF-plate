## MODIFIED Requirements

### Requirement: Static player reads a record
The web app SHALL load either a `.breakfloor.json` (`dance-doc-v1`) dance document, a `.record.json` (`web-2`) record, or a bundled `records.json` without a server-side component and render the deck, the rig, and the timeline transport.

#### Scenario: Open a record
- **WHEN** a record is dropped on the page or named in the URL
- **THEN** the deck and rig appear and the transport can scrub the full duration

#### Scenario: Open a dance document
- **WHEN** a `.breakfloor.json` (`dance-doc-v1`) file is dropped on the stage or opened from the top bar
- **THEN** the document's subject, body keyframes, floor pins, and camera track load cleanly and animate offline

### Requirement: The viewer states whether it is solving or deriving
The workbench SHALL distinguish between pure client-side animation (`Pure animation · local`) and server-backed plate solving (`live solve` via `bf serve`), and SHALL offer height, mass, floor friction and speed controls when plate physics is active. When a solve endpoint answers, a control change SHALL re-solve and the displayed numbers SHALL come from that solve. When it does not, the viewer SHALL disable server-only controls (`height`, `floor`), keep pure animation/camera/export active, and say which mode it is in.

#### Scenario: Live mode
- **WHEN** the page is served by `bf serve` and the height slider moves to `192 cm`
- **THEN** the panel reads `live solve`, a solve request is made with that height, and the method panel reports a record solved for that body

#### Scenario: Static mode
- **WHEN** the same page is opened from a plain static server
- **THEN** the height and floor controls are disabled, the panel says the record is baked at 175 cm / 70 kg, and mass and speed remain exact derivations

#### Scenario: One record, one body
- **WHEN** a record was solved for a different subject than the controls describe
- **THEN** selecting it re-solves it for the current subject instead of animating another body's physics, and the frame position survives the swap

#### Scenario: Uncompiled pure animation state
- **WHEN** a user creates or edits a `.breakfloor.json` choreography locally in Stage 1
- **THEN** the `Plate` tab displays `Uncompiled · Stage 2` without showing fabricated forces or a failing Gate 1 prose wall

## ADDED Requirements

### Requirement: Nested parent-component shell replaces flat prose sidebar
The web workbench SHALL organize its DOM and JS modules into five explicit parent components under `AppShell`: `TopBar`, `StageViewport` (~60% stage area), `InspectorRail` (~30% with single active tab `Pose` | `Camera` | `Plate`), `TimelineDock` (~10% dual-lane scrubber), and `ExportDialog`. The default authoring screen SHALL follow the neutral monochrome/oxide/emerald palette and ≤2-word chrome voice, and SHALL NOT display raw JSON textareas or the 21-row `Method` prose list in the main sidebar.

#### Scenario: Boot layout is clean and nested
- **WHEN** `apps/web/index.html` loads at `1440×900`
- **THEN** only `TopBar`, `StageViewport`, one active `InspectorRail` tab, and `TimelineDock` are visible with zero duplicated element IDs and zero console errors

### Requirement: Direct viewport hand-animation and floor-work pinning
The `StageViewport` and `Pose` inspector tab SHALL allow the user to hand-animate any dance movement directly in 3D by dragging joint handles (`pelvis`, `chest`, `l_hand`, `r_hand`, `l_foot`, `r_foot`), adjusting trunk orientation (`tilt`, `yaw`, `roll`, `spine_pitch`, `spine_twist`), toggling `Pin to Floor (z = 0)` on any contact surface (`l_hand`, `r_hand`, `l_elbow`, `r_elbow`, `l_shoulder`, `r_shoulder`, `chest`, `head`, `l_heel`, `l_toe`, `r_heel`, `r_toe`), and scrubbing/inserting C1 Hermite body keyframes on `TimelineDock`. The dancer SHALL render as an articulated volumetric capsule mannequin (with sternum/facing markers and wireframe toggle), preventing contact surfaces from sinking below `z = 0` during floor work.

#### Scenario: Dragging a hand and pinning floor work
- **WHEN** a user drags `l_hand` in the viewport, toggles `Pin to Floor`, and inserts a keyframe
- **THEN** `l_hand` locks to `z = 0` across its pin span, the capsule arm solves locally via two-bone IK at interactive frame rate, and playback interpolates smoothly across keys

### Requirement: Keyframeable camera perspective track
The workbench SHALL provide both instant camera presets (`Track`, `Front`, `Side`, `Plan`, `Force`, `Tripod`) and a `Camera` timeline lane holding camera keyframes (`u`, `pos`, `target`, `fov`, `easing`). When camera playback is enabled, playback and exports SHALL interpolate camera position, look-at target, and FOV smoothly across keyframes.

#### Scenario: Animating a camera sweep
- **WHEN** a user sets a `Front` camera keyframe at `u = 0.0` and a `Side` camera keyframe at `u = 1.0` and scrubs to `u = 0.5`
- **THEN** the viewport camera smoothly interpolates position, target, and FOV halfway between `Front` and `Side`

### Requirement: Client-side sequence and document export
`ExportDialog` SHALL let the user export (1) the editable `.breakfloor.json` document, and (2) an animated sequence rendered deterministically frame-by-frame through the active/keyframed camera perspective as a `.webm` clip (when supported by `MediaRecorder`) and as a PNG frame-sequence `.zip` archive without needing a backend server.

#### Scenario: Export deterministic animated sequence
- **WHEN** the user opens `ExportDialog` and exports a PNG frame-sequence `.zip` (or `.webm`) for a `60 fps`, `1.5 s` move
- **THEN** `90` rendered frames are captured sequentially through the active/keyframed camera perspective and downloaded cleanly

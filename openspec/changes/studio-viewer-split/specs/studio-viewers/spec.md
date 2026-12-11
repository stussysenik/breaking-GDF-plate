## ADDED Requirements

### Requirement: One route table owns every viewer

The Studio SHALL declare `#studio-2d`, `#studio-3d`, `#ground-force` and `#modeler` as entries in the single view table (`engine/views.ts`), and the rail, the hash route and the palette MUST all be derived from that table. A route MUST NOT exist in one surface and be missing from another.

#### Scenario: Unknown hash falls back with a note
- **WHEN** the hash is `#not-a-view`
- **THEN** the shell opens the first view and shows a note naming the unknown hash

#### Scenario: Rail lists every registered route
- **WHEN** the rail renders
- **THEN** each route whose UI element is registered appears as a button with its label and icon

### Requirement: Each viewer matches its space

The 2D viewer (`#studio-2d`) SHALL open in the flat orthographic projection. The 3D viewer (`#studio-3d`) and the ground-force viewer (`#ground-force`) SHALL open in orbit. A 2D record MUST NOT be drawn with depth: on an orbit route it is refused with a card that names the reason and offers the 2D route. The projection switch MAY remain available afterwards.

#### Scenario: 2D record on the 3D route
- **WHEN** a record with `space: "2d"` is open on `#studio-3d` in orbit
- **THEN** the stage shows a refusal card, draws nothing from the record, and links `#studio-2d`

#### Scenario: Route sets the honest default
- **WHEN** `#studio-2d` is entered from any other route
- **THEN** the viewport is flat, and entering `#studio-3d` returns it to orbit

#### Scenario: 3D record stays readable in 2D
- **WHEN** a 3D record is opened on `#studio-2d`
- **THEN** it is drawn flat as a projection and the shell says it is a projection, not measured 2D

### Requirement: Ground-force is the sensor's home

`#ground-force` SHALL open the force camera with the floor plate visible and the tile-load panel reachable. It SHALL state which force channel it reads. With no force channel it SHALL show an empty state and MUST NOT draw a zero plate or an invented CoP.

#### Scenario: Record with a force channel
- **WHEN** a 3D record with a force grid opens on `#ground-force`
- **THEN** the plate and the per-tile loads are shown against the force camera

#### Scenario: Record without a force channel
- **WHEN** the record has no force channel
- **THEN** the route says so and draws no plate and no CoP

### Requirement: Source footage beside every route

Every viewer route and the modeler SHALL show the original source footage beside the analysis when a video is loaded, synchronized to the same playhead. The footage MUST stay session-only (an object URL over a local file) and MUST NOT appear in a share link. With no footage loaded, the pane SHALL say so.

#### Scenario: One clock, several panes
- **WHEN** a source video is loaded and the playhead moves
- **THEN** every mounted footage element seeks to the same time

#### Scenario: Footage is not shared
- **WHEN** a share link is copied
- **THEN** it contains no footage URL or file name

### Requirement: Viewers read, the modeler writes

Viewer routes SHALL keep transport, timeline and scrubbing. Creation commands (Add key, Copy key, Paste key, Evaluate) MUST NOT appear on viewer routes; the modeler is the only surface where a move changes.

#### Scenario: Viewer transport
- **WHEN** `#studio-3d` is open
- **THEN** Play / step / timeline are present and Add key / Copy key / Paste key / Evaluate are not

#### Scenario: Modeler creation
- **WHEN** `#modeler` is open
- **THEN** Add key, pose editing, structure edits and export are available

### Requirement: Share links name the record and the frame

A Studio URL SHALL accept `?record=<id>` and `?frame=<n>`. The record id selects the record when it resolves; the frame selects the playhead, clamped to the record length. A value that does not resolve MUST fall back to the route default and MUST be reported in the shell note rather than failing silently.

#### Scenario: Frame out of range
- **WHEN** the link says `frame=99999` and the record has 400 frames
- **THEN** the playhead lands at the last frame and a note says it was clamped

#### Scenario: Unknown record
- **WHEN** the link names a record that is not in the bundle
- **THEN** the first record opens and the note names the miss

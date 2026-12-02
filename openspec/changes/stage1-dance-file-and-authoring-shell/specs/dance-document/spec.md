# dance-document Specification

## Purpose
Portable, versioned `.breakfloor.json` (`dance-doc-v1`) file system for authoring, sharing, and compiling breaking choreography, floor-contact pins, and camera perspective tracks.

## ADDED Requirements

### Requirement: Portable dance document schema (`dance-doc-v1`)
The system SHALL persist an editable choreography project as a single JSON document with `schema = "dance-doc-v1"`, carrying `id`, `name`, `bpm`, `fps`, `duration_s`, `subject` (`height_mm`, `mass_kg`), `tracks.body` (normalized-phase keyframes of pelvis, trunk orientation `tilt`/`yaw`/`roll`/`spine_pitch`/`spine_twist`, and limb targets), `tracks.camera` (perspective keyframes of `pos`, `target`, `fov`, `preset`, `easing`), `pins` (floor-contact pin spans), `compiled` (`null` until Stage 2 physics solves it), and `meta`.

#### Scenario: Round-trip document load and export
- **WHEN** a user authors body keyframes, floor pins, and camera keyframes in the web workbench, exports `.breakfloor.json`, and re-opens that file
- **THEN** the loaded document restores identical `schema`, `subject`, `tracks.body`, `tracks.camera`, and `pins` with zero data loss

#### Scenario: Invalid document rejected with named field
- **WHEN** a JSON file missing `schema` or `tracks.body` is opened or validated
- **THEN** validation fails and names the missing or malformed field rather than crashing the workbench

### Requirement: Bidirectional adapter with `bf.moves.Move` and `web-2`
The Python package (`bf.dance_doc`) and browser document module (`apps/web/src/state/doc.js`) SHALL convert any existing `bf.moves.Move` or `web-2` record containing `meta.move` into a valid `dance-doc-v1` document, and convert a `dance-doc-v1` document back into a `bf.moves.Move` for deterministic solving.

#### Scenario: Seeded library converts cleanly
- **WHEN** `Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, and `Airflare` are exported to `dance-doc-v1`
- **THEN** every converted document passes schema validation and preserves its keyframe phase count, duration, and BPM

### Requirement: Document carries uncompiled plate honesty
A newly created or locally edited `dance-doc-v1` document whose `compiled` field is `null` SHALL remain valid for pure animation and media export while explicitly declaring its physics state as uncompiled rather than fabricating gate verdicts or forces.

#### Scenario: Locally edited move clears stale physics
- **WHEN** a user edits a body keyframe or floor pin on a previously compiled document in Stage 1
- **THEN** `compiled` is cleared or marked stale (`dirty: true`) so the UI never displays old force verdicts for new motion

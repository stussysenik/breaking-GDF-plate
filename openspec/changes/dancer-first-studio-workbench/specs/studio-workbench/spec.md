## ADDED Requirements

### Requirement: Keyframe sketching without a physics solve

The studio SHALL let a dancer create, edit, scrub, play and loop keyframes on a human figure without requiring a MuJoCo solve.

#### Scenario: Add a keyframe while scrubbing

- **WHEN** the dancer nudges a joint and adds a key at frame 12
- **THEN** the keyframe is stored with that pose
- **AND** playback interpolates between stored keys when tween is on
- **AND** no solver process is started

#### Scenario: Mirror a pose

- **WHEN** the dancer mirrors the pose across X
- **THEN** left/right limb joints swap labels
- **AND** the X coordinate of every joint is negated

### Requirement: Sketch file round-trip

The studio SHALL export authored keys as a `breakfloor.sketch` JSON document and SHALL reject malformed sketches on import with a named error.

#### Scenario: Export then import

- **WHEN** the dancer exports a sketch with 2 keys and imports it again
- **THEN** both keys are restored at their frames
- **AND** the stage reports the key count

#### Scenario: Malformed sketch

- **WHEN** the imported JSON is not a sketch envelope, has no keys, a negative frame, or a non-numeric pose row
- **THEN** the import is refused
- **AND** the reason names the failed field

### Requirement: Honest provenance and physics readout

Any solver, force or gate number shown in the studio SHALL come from the Python core through the API gateway, be labelled with its provenance, and never be invented.

#### Scenario: Evaluate a record

- **WHEN** the dancer presses Evaluate on `Toprock`
- **THEN** the studio calls `/api/solve` through the gateway
- **AND** it reports record id, frame count and Gate 1 status from the response
- **AND** the returned bundle is loaded into the stage

#### Scenario: Timeline issue ticks

- **WHEN** the loaded record has frames where `mu_req > μ` or total support force is 0 N
- **THEN** the timeline marks exactly those frames
- **AND** no other frame is marked

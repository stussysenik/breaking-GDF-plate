## ADDED Requirements

### Requirement: Muscles respond to attributed reaction load
When the Rigify surface is shown, each muscle volume's thickness SHALL scale
with the reaction load attributed to its limb from the record's force grid. The
attribution SHALL be derived by assigning each force tile to the nearest
contacting limb of the same frame, and the UI MUST label the result as
attributed, never as measured per-muscle force. Frames without forces or
contacts MUST leave the muscles at rest scale.

#### Scenario: A loaded limb thickens
- **WHEN** a frame's tiles sit under one hand
- **THEN** that arm's muscle volumes are thicker than their rest scale and the
  leg volumes stay at rest

#### Scenario: No data means rest
- **WHEN** the record has no force grid, or the frame has no contacts
- **THEN** every muscle volume is drawn at its rest scale

#### Scenario: Attribution is stated
- **WHEN** activation is shown
- **THEN** the readout says the load is attributed by tile proximity

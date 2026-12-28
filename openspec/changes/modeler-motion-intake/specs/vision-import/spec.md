## ADDED Requirements

### Requirement: Clip intake reuses bf provenance and refuses fabricated conversions
Clip intake in `/modeler` SHALL preserve provenance and licensing from bf-produced sources: served records/motion files from CMU/BVH, AIST++, LAFAN1 and BRACE 2D keep their existing `source`, `license` and provenance labels (`CMU Mocap`, `AIST++`, `LAFAN1`, `BRACE` 2D). It SHALL NOT upgrade a 2D source to 3D, label a kinematic clip `Physics-Solved`, or run a hidden conversion in the browser. Sources needing conversion SHALL be refused with the exact `bf` CLI command to produce an importable artifact; BRACE 2D SHALL retain the `NO_LIFT` refusal message.

#### Scenario: Served AIST++ clip keeps research licence
- **WHEN** a served AIST++ motion record is loaded into clip intake
- **THEN** the resulting clip keeps `AIST++` provenance and its `AIST-research` licence tag

#### Scenario: BRACE 2D keeps no-lift refusal
- **WHEN** a BRACE 2D record is loaded into clip intake
- **THEN** the clip stays `space: "2d"` and displays `No 3D lift executed. A 2D source stays unverified until a bf lift/vision run records a 3D result.`

#### Scenario: Undecoded PS2 .SET is refused with the decoder command
- **WHEN** a raw `.set` file is dropped into clip intake
- **THEN** intake refuses and names `bf ps2set decode <file.set>` as the required conversion before import

#### Scenario: Kinematic clip never becomes physics-solved
- **WHEN** a decoded or served clip replays successfully without a physics solve
- **THEN** its provenance stays the source label and no record or clip field is rewritten to `Physics-Solved`

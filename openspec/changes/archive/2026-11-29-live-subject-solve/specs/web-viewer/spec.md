## ADDED Requirements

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

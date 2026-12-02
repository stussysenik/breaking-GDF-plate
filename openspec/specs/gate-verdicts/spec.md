# gate-verdicts Specification

## Purpose
Honest three-state physical validation (`PASS`, `FAIL`, `UNRUN`) travelling inside every trial record across CLI, desktop, and web surfaces.
## Requirements
### Requirement: Exactly three verdict states
A gate SHALL report `PASS`, `FAIL`, or `UNRUN`. No gate may report a pass without a computed result.

#### Scenario: No result
- **WHEN** a gate has not been evaluated
- **THEN** it reports `UNRUN` and carries a reason string

#### Scenario: No optimistic default
- **WHEN** a record is loaded without gate data
- **THEN** every gate renders `UNRUN`, never `PASS`

### Requirement: Gate 1 checks Newton, CoP and cell limit
Gate 1 SHALL pass only when the Newton residual is at most `5 %`, the CoP lies inside the convex hull of loaded cells within `10 mm`, and no cell exceeds `5 BW`.

#### Scenario: All three hold
- **WHEN** residual is `1.8 %`, CoP error is `3 mm`, peak is `3.4 BW`
- **THEN** Gate 1 reports `PASS` and shows those three numbers

#### Scenario: Cell over limit
- **WHEN** one cell reaches `5.6 BW`
- **THEN** Gate 1 reports `FAIL` and names the tile and channel

### Requirement: Gate 2 and Gate 3 stay unrun until they can run
Gate 2 SHALL require a Moco muscle solve and Gate 3 SHALL require a real breaking cohort. While either input is absent the gate SHALL report `UNRUN` with the missing input named.

#### Scenario: Gate 2 without Moco
- **WHEN** no Moco solve exists for the record
- **THEN** Gate 2 reports `UNRUN` and the reason names the muscle solver

#### Scenario: Gate 3 without cohort
- **WHEN** no real breaking force cohort is loaded
- **THEN** Gate 3 reports `UNRUN` and the reason states that simulation cannot satisfy it

### Requirement: Verdicts travel with the record
Gate results SHALL be written into the `.npz` `gates` field so the editor, the web player and any report read the same verdict.

#### Scenario: Record carries verdict
- **WHEN** a record is solved
- **THEN** `gates` holds a status and the numbers behind it for Gate 1


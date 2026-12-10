## ADDED Requirements

### Requirement: The combo queue is reorderable and editable
Each combo pick SHALL be movable one position earlier or later, and SHALL be
duplicable in place. Reordering MUST preserve every pick's identity and MUST
keep the first pick first and the last pick last when moved against an end.
The queue remains session state; no new persistence is added.

#### Scenario: Move a pick up
- **WHEN** the second pick is moved up
- **THEN** it becomes first and the former first becomes second

#### Scenario: Move against an end
- **WHEN** the first pick is moved up
- **THEN** the order is unchanged

#### Scenario: Duplicate a pick
- **WHEN** a pick is duplicated
- **THEN** an identical pick is inserted directly after it

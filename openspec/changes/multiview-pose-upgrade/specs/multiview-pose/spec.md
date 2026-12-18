## ADDED Requirements

### Requirement: Every estimator is scored on the same instants with the same measure

The harness SHALL score each 2D pose estimator on identical paired instants (room residual < 5 px) with one residual function - epipolar distance under the stored `T_AB` - so a table difference is attributable to the estimator alone.

#### Scenario: Same pairs for every estimator

- **WHEN** MediaPipe, RTMPose and Sapiens are compared
- **THEN** all three are scored on the same instant list and the JSON records that list

### Requirement: Identity is assigned before landmark error is judged

Per view the harness SHALL pick one dancer per person with a Hungarian assignment on epipolar cost plus a margin, and temporal continuity SHALL break ties. Identity flips MUST be reported separately from landmark error.

#### Scenario: Wrong person is named as identity, not landmarks

- **WHEN** the matched dancer in B is a different person than in A
- **THEN** the report names an identity flip for that instant and excludes it from the landmark median

### Requirement: The correspondence gate can fail

The gate is median cross-view joint agreement < 25 px on accepted instants. Above the gate the pipeline MUST NOT produce 3D dancer output; triangulation MAY run only as a diagnostic labelled as such.

#### Scenario: 82 px fails

- **WHEN** the median is 82 px
- **THEN** the gate reports FAIL with the number and no 3D motion file is written

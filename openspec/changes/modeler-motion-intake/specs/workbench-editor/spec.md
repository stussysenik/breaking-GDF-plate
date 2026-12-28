## ADDED Requirements

### Requirement: Modeler edit surface removes dead and duplicate controls
`/modeler` SHALL present Stage, Timeline, Keys and one consolidated Transport & Pose strip as its primary surfaces. The hidden registered panels `reference`, `generator` and `structure` (`v-if="false"` in `apps/studio/src/App.vue`) SHALL be removed from both the DOM and the `panels.ts` registry, and duplicate keyframe Add/Copy/Paste controls SHALL be reduced to one working control per action. Every remaining registered panel or strip widget SHALL be visibly rendered and bound to a working handler; no registered panel may be hidden by a constant-false condition.

#### Scenario: Modeler open mounts only owned surfaces
- **WHEN** `/modeler` is opened in the studio
- **THEN** the stage, timeline, keys list and consolidated Transport & Pose strip are mounted, and no `reference`, `generator` or `structure` panel exists in the DOM or registry

#### Scenario: Each key action exists once
- **WHEN** the author inspects the keys area on `/modeler`
- **THEN** Add key, Copy keys and Paste keys each appear once and invoke their single handler

#### Scenario: Registry matches what is operable
- **WHEN** the panels registry is enumerated on `/modeler`
- **THEN** every entry has a mounted, visible widget with a handler, and no entry is guarded by `v-if="false"`

### Requirement: Modeler clip replay shows provenance, timing data and measured fidelity
`/modeler`'s consolidated strip SHALL provide clip loading and replay controls that display `source` provenance (game/file, reference and short `sha256`), character/category, frame count/fps, decoded markers/events/transition windows, and the reverse-fidelity badge with its numeric metrics and thresholds. Invalid clips SHALL be refused with the validation path and reason and SHALL NOT partially load. The fidelity badge SHALL be labelled as a replay/retarget measurement and never as Gate 1/2/3 physics.

#### Scenario: Valid decoded clip loads with provenance and fidelity
- **WHEN** the author loads a valid decoded PS2 clip on `/modeler`
- **THEN** the strip shows its source game/file, shortened `sha256`, frame count, decoded event/marker positions on the timeline, and a fidelity report with `framesCompared`, max/mean joint error, bone deviation and status

#### Scenario: Invalid clip shows the exact failing path
- **WHEN** the author loads a clip whose transition targets an unknown clip id
- **THEN** the strip shows the validation failure path and reason, and the previous clip/motion remains unchanged

#### Scenario: Fidelity is not shown as physics
- **WHEN** a clip replay reports `PASS` fidelity on a kinematic clip with no physics solve
- **THEN** the UI labels it as replay fidelity and Gate 1 remains `UNRUN`

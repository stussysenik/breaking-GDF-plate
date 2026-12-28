## ADDED Requirements

### Requirement: Authoring edits invalidate gate verdicts until a matching solve returns
Any `/modeler` edit that changes keyframes, contact annotations, mass, stature, friction or speed SHALL immediately set the displayed gate verdicts to `UNRUN` with the reason `edits pending solve`. A verdict returned by `/solve` SHALL be displayed only when its `input_hash` equals the current editor state hash; responses whose hash no longer matches SHALL be discarded. A failed solve SHALL leave `UNRUN` and show the solver error rather than restoring an earlier verdict.

#### Scenario: Pose edit clears a previous pass
- **WHEN** a record displays `Gate 1: PASS` and the author moves a joint keyframe
- **THEN** the gate badge changes to `UNRUN` before the solve response arrives, and the previous `PASS` is not displayed for the edited state

#### Scenario: Matching solve restores verdict
- **WHEN** the debounced `/api/solve` returns for the current `input_hash`
- **THEN** the displayed Gate 1 status and numbers come from that response, with the solve's own `reason` and numbers intact

#### Scenario: Superseded response is discarded
- **WHEN** solve `A` is in flight and the author edits again so the current hash is `B`, then `A` returns after the edit
- **THEN** `A`'s verdict is ignored and the editor remains `UNRUN` until `B`'s response arrives

#### Scenario: Solver failure does not resurrect an old green
- **WHEN** `/api/solve` fails with a network or solver error after an edit
- **THEN** gate status stays `UNRUN` and the failure reason is shown

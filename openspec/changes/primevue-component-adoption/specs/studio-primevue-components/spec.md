## ADDED Requirements

### Requirement: Studio form controls use PrimeVue
The Studio SHALL render interactive form controls with PrimeVue components when an equivalent exists.

#### Scenario: Range control
- **WHEN** a user adjusts a numeric range (frame scrub, joint offset, peel count, timeline zoom)
- **THEN** the control is a PrimeVue `Slider` bound to the same state and emits the same update behavior

#### Scenario: Boolean control
- **WHEN** a user toggles a boolean setting (overlay, tween, loop, grid, deck, shadow, video options, pose/snap)
- **THEN** the control is a PrimeVue `Checkbox` or `ToggleSwitch` with the same label and persisted/runtime effect

#### Scenario: Selection control
- **WHEN** a user selects an option (speed, aspect, joint, mechanism/view selects)
- **THEN** the control is a PrimeVue `Select` (or `SelectButton` where compact choice fits) with the same options and value

#### Scenario: Text/number entry
- **WHEN** a user edits text/number values (clip name, joint targets, brush falloff)
- **THEN** the control uses PrimeVue `InputText`/`InputNumber`/`Inplace` as appropriate with same validation/range

### Requirement: Async/status feedback uses PrimeVue
The Studio SHALL use PrimeVue feedback components for async and status states.

#### Scenario: Background job loading
- **WHEN** a job state is `loading`
- **THEN** a PrimeVue `ProgressSpinner` is shown with the job label/note

#### Scenario: Metric/status display
- **WHEN** gate/friction/load status is available
- **THEN** PrimeVue `Tag`/`MeterGroup` display the state without changing meaning

### Requirement: Component naming conflicts are explicit
The system SHALL avoid ambiguous component resolution between local primitives and PrimeVue.

#### Scenario: Slider/Panel name collision
- **WHEN** PrimeVue `Slider`/`Panel` is used in a file that also has local primitives with same names
- **THEN** imports/aliases are explicit (or local primitives renamed) so the intended component renders

### Requirement: Visual/behavior parity
Replacing controls SHALL NOT change domain behavior.

#### Scenario: Existing Studio workflows
- **WHEN** user plays, scrubs, edits keyframes, toggles overlays, changes mechanism, or edits clip names
- **THEN** the same state mutations and side effects occur as before replacement

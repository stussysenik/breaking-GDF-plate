## ADDED Requirements

### Requirement: Registry owns every UI element
The Studio SHALL render only elements declared in the central UI registry. Each entry MUST declare an id, a region (stage, rail, sidebar, HUD, timeline, console, overlay), an owner (view or panel), a default visibility, a priority and an accessible label. Views, panels, rails, HUD labels and sidebars MUST be entries; an element that is not registered MUST NOT render.

#### Scenario: Unregistered element does not render
- **WHEN** a template tries to place a control that has no registry entry
- **THEN** the control is absent from the DOM and the registry reports the unknown id

#### Scenario: Views are stacks of registered primitives
- **WHEN** a view is composed
- **THEN** it is assembled from the registered primitives (`surface`, `panel`, `rail`, `segmented`, `row`, `value`, `slider`, `tile`, `key`, `playhead`, `pill`, `command`) and every child element resolves through the registry

### Requirement: Settings log records every UI change
The registry SHALL append every mutation (visibility, placement, size, focus, view change) to a bounded, timestamped log. The log MUST be exportable and importable as JSON, and replaying an imported log MUST reproduce the same element states.

#### Scenario: Toggle is logged
- **WHEN** the user hides the Forces panel from the console or palette
- **THEN** the log gains a timestamped entry naming the element, the old state and the new state

#### Scenario: Layout round-trips
- **WHEN** the user exports the log, resets the UI, and imports the file back
- **THEN** the visible elements and their placement match the state at export time

### Requirement: Admin console lists and toggles elements live
The Studio SHALL provide an admin console that lists every registered element grouped by region with a checkbox per element, and toggling a checkbox MUST take effect immediately on the live stage (WYSIWYG). The console MUST show which elements are currently visible, MUST be searchable, and MUST NOT itself hide the feedback of a toggle.

#### Scenario: Checkbox toggles the stage
- **WHEN** the user unticks the "Force tiles" entry in the console
- **THEN** the force tiles disappear from the stage in the same frame and the console row shows them hidden

#### Scenario: Search narrows the list
- **WHEN** the user types "trail" in the console search
- **THEN** only registry entries whose id or label matches "trail" remain listed

### Requirement: Command palette reaches everything
The Studio SHALL open a command palette with `Cmd/Ctrl+Shift+P` that fuzzy-finds every registered element, view and command. Running an entry MUST perform its action (show, hide, focus, or jump); the palette MUST be fully keyboard operable (arrows move, Enter runs, Esc closes) and MUST restore focus to where it was when it closes.

#### Scenario: Palette opens and runs
- **WHEN** the user presses Cmd+Shift+P, types "ghost" and presses Enter on "Toggle Ghost overlay"
- **THEN** the ghost overlay toggles and the palette closes with focus restored to the prior element

#### Scenario: Palette is keyboard-only
- **WHEN** the user never touches the pointer
- **THEN** every palette entry can be reached and run with arrows and Enter

### Requirement: One view table drives navigation
The Studio SHALL derive the rail, the hash route and the palette from a single view table. Selecting a view MUST swap exactly one panel, mark it active in the rail, and update the hash; loading a hash URL MUST open the matching view.

#### Scenario: Rail and hash agree
- **WHEN** the user selects "Library" in the rail
- **THEN** exactly one panel (Library) is shown, the rail marks Library active, and the URL hash becomes `#library`

#### Scenario: Deep link wins
- **WHEN** the Studio loads with `#forces` in the URL
- **THEN** the Forces view opens selected, and the rail shows it active

### Requirement: Accessibility is part of the contract
Every registered control SHALL expose an accessible name, remain reachable and visible under keyboard focus, and report state (`aria-checked` for toggles, `aria-current` for the active view). The console and palette MUST announce toggles to assistive technology and MUST respect `prefers-reduced-motion`.

#### Scenario: Toggle state is announced
- **WHEN** a screen reader user toggles a console checkbox
- **THEN** the element's state change is announced and `aria-checked` reflects the new value

#### Scenario: Reduced motion
- **WHEN** the OS requests reduced motion
- **THEN** panel swaps and console transitions run without animation

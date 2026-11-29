## ADDED Requirements

### Requirement: Static player reads a record
The web app SHALL load a `.npz` record and render the deck, the rig, the force heatmap, and the gates without a server-side component.

#### Scenario: Open a record
- **WHEN** a record is dropped on the page or named in the URL
- **THEN** the deck and rig appear and the transport can scrub the full duration

### Requirement: No physics in the browser
The web app SHALL only read precomputed arrays and SHALL NOT run MuJoCo, IK, or inverse dynamics.

#### Scenario: Mass slider
- **WHEN** the mass slider is moved in the browser
- **THEN** the app selects a precomputed record for that mass, or states that it must be re-solved on the desktop

### Requirement: Gates render their true state
The web app SHALL render PASS, FAIL, and UNRUN distinctly, and SHALL NOT show a gate as passing when the record carries no result.

#### Scenario: Unrun gate
- **WHEN** the record has no Gate 2 result
- **THEN** Gate 2 renders as UNRUN with the recorded reason

### Requirement: Deploy is static
The build SHALL produce static files deployable to any static host, with no API keys and no database.

#### Scenario: Build output
- **WHEN** the web app is built
- **THEN** the output directory contains only HTML, JS, CSS and the sample record

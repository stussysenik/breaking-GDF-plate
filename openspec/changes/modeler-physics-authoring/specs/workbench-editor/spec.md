## ADDED Requirements

### Requirement: Modeler physics strip exposes physical inputs and fresh per-frame readout
The `/modeler` editor SHALL expose a single physics strip with author-time inputs for body mass, stature, floor friction `μ` and playback speed, and SHALL render per-frame centre of mass, support polygon or pivot, body-weight share, required versus available friction, airborne/ballistic state, and driving/assistive/neutral limb roles from the matching `bf` solve whose input hash equals the current editor state.

The strip SHALL show every value with its unit and source frame, SHALL display `UNRUN` plus a reason while a solve for the current hash is pending or failed, and SHALL show `motion-only — Gate 1 needs a 3D pose` with physics inputs hidden for 2D records.

#### Scenario: Friction edit re-solves and updates the readout
- **WHEN** an author changes floor friction from `1.2` to `0.6` on a 3D move in `/modeler`
- **THEN** the prior readout and gate are replaced by `UNRUN`, a `/api/solve?floor=0.6` request carrying the current record completes, and the strip displays `mu_req / 0.6` from the response whose `input_hash` matches the edited state

#### Scenario: Airborne frame reports no support load
- **WHEN** the selected frame has no loaded contact and the COM residual is consistent with ballistic flight
- **THEN** the strip shows `airborne` with the residual and weight share `null`, and does not claim a support pivot

#### Scenario: Two-dimensional record stays motion-only
- **WHEN** the active record has `space: "2d"`
- **THEN** the physics inputs are not editable, the strip reads `motion-only — Gate 1 needs a 3D pose`, and no `/api/solve` request is sent

#### Scenario: Pending solve never shows a stale number
- **WHEN** an edit changes a keyframe and the debounced solve has not yet returned
- **THEN** the readout marks values `UNRUN`, and a late response for the previous `input_hash` is discarded rather than painted over the new state

## Why

`/modeler` in `apps/studio` can place keyframes, scrub and call `evaluatePhysics()` (`apps/studio/src/App.vue:936`), but the physics the author is editing against stays opaque: floor friction, body weight, airborne flight, friction demand (`mu_req`), COM/support/pivot and the driving-versus-assistive limb split are neither author-time inputs nor per-frame readout. `packages/bf/src/bf/analyze_pm.py` already measures limb momentum roles (`LIMB_ORDER`, `initiating_limbs`, `offsetting_limbs`, `LimbMomentumRole`), and `SolveConfig` already takes `mass_kg`, `height_mm`, `friction` and `speed`, but `/modeler` does not expose those facts or make them govern the pose. A stale Gate 1 verdict can also outlive the edit that changed the pose or friction.

## What Changes

- **Physical authoring inputs**: expose mass, stature, floor friction `μ`, playback speed and contact mode in `/modeler`, mapping 1:1 to the existing `bf serve` `/solve` query (`mass`, `height`, `floor`, `speed`) without inventing a second solver.
- **Per-frame physical readout**: return and render COM, support polygon/pivot, body-weight share (`Fz / (m g)`), required versus available friction (`mu_req / μ`), airborne/ballistic state, and driving/assistive/neutral limb attribution measured from `bf/analyze_pm.py` metrics and contact forces.
- **Fresh live solve**: debounce edits, cancel superseded `/api/solve` requests, tag responses with an input hash, and show `UNRUN` while the pose/parameter state has no matching verdict.
- **No guessed physics**: any limb role or gate number is either backed by a solver value for the current input hash or marked `UNAVAILABLE`/`UNRUN` with the reason; 2D records stay motion-only and never reach the physics strip.

## Capabilities

### New Capabilities

- None — this repairs and extends existing workbench, solver and gate contracts.

### Modified Capabilities

- `workbench-editor`: add the `/modeler` physics authoring strip and live per-frame readout.
- `move-solver`: require `/solve` to expose the authoring readout and measured limb attribution alongside the existing record.
- `gate-verdicts`: require edits and parameter changes to invalidate verdicts until a fresh, matching solve returns.

## Impact

- **Python solver/serve**: `packages/bf/src/bf/serve.py`, `solve.py`, `analyze_pm.py`, `gates.py`, and `packages/bf/tests/`.
- **Studio/gateway**: `apps/studio/src/engine/evaluate.ts`, `api.ts`, `analytics.ts`, `contacts.ts`, `body.ts`, `App.vue`; optional shared types in `packages/contracts/src/index.ts`. `apps/api-gateway` already proxies `/api/*` to `bf serve`.
- **Dependencies**: existing `mujoco 4.0.1`, `numpy 2.2.6`, `scipy 1.13.0` only; no new package and no record-schema break.

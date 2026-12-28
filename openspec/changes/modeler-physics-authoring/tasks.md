## 1. Solver Readout and Input Identity

- [ ] 1.1 In `packages/bf/src/bf/solve.py`, compute and return the additive `authoring` block (input hash, params, per-frame COM, support geometry, weight share, airborne residual, `mu_req`/limit/ratio) from existing solve arrays without changing v1 record fields.
- [ ] 1.2 Reuse `bf/analyze_pm.py` (`analyze_powermove`, `LIMB_ORDER`, `LimbMomentumRole`) inside `/solve` to fill `limb_roles` and `thresholds`, and set `limb_roles: null` with `attribution_unavailable` for records too short to analyze.
- [ ] 1.3 Update `packages/bf/src/bf/serve.py` `/solve` handling and `solve_request()` to include the block on all JSON solve responses; keep `/analyze` unchanged.
- [ ] 1.4 Add Python tests for driving/assistive/neutral attribution, airborne null support, insufficient-frame unavailability, and stable `input_hash` under reordered keys.

## 2. Studio Engine and Freshness State

- [ ] 2.1 Extend `apps/studio/src/engine/evaluate.ts` (with types in `packages/contracts/src/index.ts` or local exports) to parse the `authoring` block and compute a canonical input hash shared with Python's contract.
- [ ] 2.2 Add pure invalidation/freshness logic in the studio engine so edits set gate status `UNRUN` and responses render only when `input_hash` equals the current hash; add `node --test` cases for stale response discard and solver failure.
- [ ] 2.3 Wire `App.vue`'s edit/keyframe/transport paths to schedule debounced `/api/solve` with abort of superseded requests, and keep 2D records off `/api/solve`.

## 3. Modeler Physics Strip

- [ ] 3.1 Add one compact physics strip to `/modeler` (existing header/timeline region) with mass, height, friction `μ` and speed inputs bound to the solve query parameters.
- [ ] 3.2 Render current-frame COM, support polygon/pivot, weight share, `mu_req / μ`, airborne/ballistic state and limb roles with units and measured basis; show pending/error/`UNRUN` states and the 2D motion-only message.
- [ ] 3.3 Verify the widget against live `bf serve` through the gateway: edit friction `1.2 → 0.6`, confirm parameter reaches `/api/solve`, stale response is discarded, and capture before/after screenshots of `/modeler`.

## 4. Verification

- [ ] 4.1 Run `pytest packages/bf/tests`, `npm --prefix apps/studio run test`, `npm --prefix apps/studio run typecheck`, and `npm --prefix apps/studio run build`; record results.
- [ ] 4.2 Run `openspec validate --all --strict` and confirm the change status reports all four artifacts complete.

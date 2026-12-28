## Context

`/modeler` (`apps/studio/src/App.vue`, active view `modeler`) authors keyframes and replays them in a 3D stage. `evaluatePhysics()` posts the current record to `/api/solve`; the gateway forwards to `bf serve /solve`, where `solve_request()` clamps `mass`, `height`, `floor` and `speed` into `SolveConfig` and `solve()` returns per-frame `force`, `mu_req`, `dcop`, `gates` and `keypoints`. A separate `/analyze` endpoint runs `bf.analyze_pm.analyze_powermove` to produce limb momentum roles (`arm.L`, `arm.R`, `leg.L`, `leg.R`, `torso`, `head`; `initiating_limbs`; `offsetting_limbs`; `LimbMomentumRole`). Today the modeler shows a subset of gate numbers and never links a displayed verdict to the exact inputs that produced it.

```mermaid
flowchart LR
    UI[Modeler physics strip] -->|edit params or keys| Engine[evaluate.ts input hash]
    Engine -->|debounced request + AbortController| GW[api-gateway /api/*]
    GW --> Serve[bf serve /solve]
    Serve --> Solve[solve.py solve_keypoints]
    Solve --> Readout[force / mu_req / COM / support / gate1]
    Solve --> Analyze[analyze_pm.py limb roles]
    Readout --> Resp[solve response + authoring block + input_hash]
    Analyze --> Resp
    Resp -->|hash matches, not aborted| UI
    Edit[Edits while pending] -->|hash mismatch| Stale[discard stale response, keep UNRUN]
```

## Goals / Non-Goals

**Goals:**
- Make friction, air/ballistic state, weight, driving/assistive limbs, COM and support visible and editable from `/modeler`.
- Keep one physics authority: every displayed number comes from the current `bf` solve whose input hash matches the editor state.
- Ground limb attribution in measured impulse/spin/contact contributions from `bf/analyze_pm.py` and `solve.py`, never in UI heuristics.

**Non-Goals:**
- A second physics engine in TypeScript or a client-side reimplementation of Newtonian thresholds.
- New record schema fields required for v1 consumers; the authoring block is an additive solve response.
- Changing Gate 2/3 (still `UNRUN`) or claiming physics for 2D records.

## Decisions

### 1. Additive `authoring` block on `/solve`
- **Decision:** Keep the existing record fields and append `authoring: { input_hash, params: { mass_kg, height_mm, friction, speed, fps, g }, frames: { com_mm, support: { active_joints, polygon_mm, pivot_mm }, weight_share, airborne, mu_req, mu_limit, friction_ratio, residual_n }, limb_roles: [...] | null, attribution_unavailable: string | null, thresholds: {...} }` (names refined in `solve.py`). `limb_roles` is populated by `analyze_powermove()` when `frames >= 3`; otherwise it is `null` with a reason.
- **Rationale:** One solver call serves the stage, gate panel and physics strip; avoids a second round trip and keeps thresholds in Python where `gates.py` owns them.
- *Alternative rejected:* client-side derivation from `force`/`mu_req` — duplicates formulas and lets the UI drift from `gates.py`.

### 2. Explicit physical quantities
- **Decision:** Define each readout from solver outputs: `weight_share = Fz_contact / (m g)`; `airborne` when the frame has no loaded contact and the COM acceleration residual is within ballistic tolerance (`a_COM ≈ -g`), with the actual residual reported; `friction_ratio = mu_req / μ` with the vertical and horizontal force split; support polygon from loaded contact points; pivot from loaded contact geometry when present. Every value carries its unit and the frame index; missing contact reports `null`, never `0` as if balanced.
- **Rationale:** Friction of the floor and air/ballistic flight become inspectable instead of implied by a red/green badge.

### 3. Measured limb attribution (driving / assistive / neutral)
- **Decision:** Map measured limb metrics to authoring roles without inventing intent: a limb is `driving` when its positive `drive_impulse_n_m_s` or `spin_share_pct` is the leading contribution and exceeds the published threshold; a limb is `assistive` when it carries measurable contact force share or cancels momentum (`offset_share_pct` / `transverse_cancel_pct`) without leading drive; otherwise `neutral`. Thresholds ship in the response (`thresholds`) and are also echoed in the readout's legend. When analysis is unavailable, every role is omitted with the reason.
- **Rationale:** Separates the limb that supplies the driving force from limbs assisting balance/contact, using the existing `LimbMomentumRole` numbers. The word "assistive" is a display label over measured support/offset contribution, not a claim about intent.

### 4. Input hash, cancellation and honest pending state
- **Decision:** Build a deterministic hash from canonicalized `{keypoints, contacts, fps, mass_kg, height_mm, friction, speed, macros}`. Each solve response carries the hash; the studio stores `{hash, response}` and renders only when `response.input_hash === currentHash`. Edits set the gate status to `UNRUN` immediately and schedule a debounced solve (e.g. 150–250 ms), cancelling the prior request. Request failure leaves `UNRUN` with the error text.
- **Rationale:** The biggest honesty failure is showing an old green gate next to an edited pose. The hash makes freshness mechanical instead of trust-based.

### 5. Minimal UI placement
- **Decision:** Add one compact physics strip to the existing `/modeler` header/timeline area: parameter controls (mass, height, μ, speed), current-frame readouts (weight share, friction ratio, airborne/ballistic, COM/pivot) and a limb-role list. No new top-level panel and no duplicated keyframe controls; 2D mode hides the strip and shows `motion-only — Gate 1 needs a 3D pose`.
- **Rationale:** Honors "less is more, own each widget": existing controls gain truthful values; no hidden/dead panel is added.

## Risks / Trade-offs

- **Solve latency on drag** → Debounce plus "solving" state; drag updates local values immediately and the strip shows `UNRUN` until the matching response arrives. If latency exceeds a set budget, sample at pointer-up rather than dropping honesty.
- **Limb attribution can be misread as intent** → Label roles with their measured basis (`drive impulse`, `contact share`, `offset share`) and keep neutral/unavailable explicit; add golden cases in tests where no limb meets threshold.
- **Response growth on long clips** → Send per-frame arrays as compact numeric arrays (same style as `force`); the strip reads only the current frame, the full arrays stay available for future charts.
- **Threshold coupling** → Thresholds travel in the response and are asserted equal to `gates.py`/`analyze_pm.py` constants in tests.

## Migration Plan

1. Extend `bf/solve.py` solve output and `/solve` handler with the `authoring` block + hash; add Python tests for friction/air/weight/attribution cases and unavailable analysis.
2. Add typed response parsing and hash/freshness state in `apps/studio/src/engine/evaluate.ts` (+ pure helper) with unit tests; wire edit invalidation to `UNRUN`.
3. Render the compact physics strip in `App.vue` using existing stage/transport selection state; prove live solve via gateway and screenshot on desktop and narrow viewport.
4. Run `pytest packages/bf/tests`, studio tests/typecheck/build, `openspec validate --all --strict`, and capture before/after screenshots of `/modeler` with changed friction.

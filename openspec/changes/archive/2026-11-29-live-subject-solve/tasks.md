## 1. Solver
- [x] 1.1 Split `bundle_payload()` out of `export_bundle()` so the static export
      and the live endpoint return one shape.
- [x] 1.2 Add `bf serve`: static files plus `/solve` and `/health`, loopback by
      default, an in-memory cache keyed by the solve inputs, and a 400 naming the
      unknown move instead of a traceback.
- [x] 1.3 Scale the snap guard with body height (`joint_step_limit`), so the same
      motion is judged the same at 150, 175 and 205 cm.
- [x] 1.4 Report the scaled limit in the failure reason.

## 2. Workbench
- [x] 2.1 Subject panel: height, mass, floor μ, speed, presets, and derived BMI,
      bodyweight and segment scale.
- [x] 2.2 Live mode on `/health`; disabled height and floor in static mode with a
      line saying which control needs the server.
- [x] 2.3 Debounced, sequence-guarded re-solve on any subject change; the visible
      record is re-pointed without losing the frame.
- [x] 2.4 Combo builder: `+` per move, removable chips, solved for the current
      body; the baked `Combo — all six` is preserved.

## 3. Verification
- [x] 3.1 `test_snap_limit_scales_with_the_body` — same verdict at 150/175/205 cm.
- [x] 3.2 Full suite green (22 tests); every record still validates.
- [x] 3.3 Browser: live mode detected, 192 cm / 95 kg re-solve, Windmill at
      μ 0.28, combo `Flare → Airflare` solved and animated, console clean.
- [x] 3.4 `openspec validate --all --strict`.

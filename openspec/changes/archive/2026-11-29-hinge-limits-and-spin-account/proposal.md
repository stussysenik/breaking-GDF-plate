## Why

The workbench could say what force a move puts into the deck, but not what the move is *about*: a breaker generates angular momentum, spends it in the air, and buys it back with friction. Nothing in the record accounted for rotation. Two related gaps:

- **No anatomical stops.** The IK could fold an elbow or a knee past any angle the solver liked. There was no statement of what a hinge can do, so an implausible pose was indistinguishable from a hard one.
- **No angular account.** Forces were reported; H was not. Worse, the record's floor forces are vertical, and a vertical force at an offset produces `(dy Fz, -dx Fz, 0)` about the COM — it can tip the body and can never spin it about the vertical. The spin a powermove needs was silently absent from every record.

## What Changes

- **Hinge limits, measured every frame.** Elbow and knee flexion (supplement of the interior angle, so straight = 0) is checked against anatomical stops: elbow `0–150°`, knee `0–160°` — the passive stop, because a calf presses further to a thigh than a knee lifts the shank, and the chair freeze's `151.7°` tuck is a real tuck. A violation fails Gate 1 and names the joint, frame, angle and limit. Hips are deliberately not gated: ball joints, and breaking uses extension past straight.
- **Angular momentum in the record.** `spin` — `H = Σ m (r − com) × v` about the centre of mass, kg·m²/s — is computed with the same wrap decision as the forces and stored per frame (optional in contract v1, frame-aligned when present).
- **The spin account.** The manifest reports peak `|H|`, peak `H_z`, the vertical torque the motion *requires* (`dH_z/dt`), the moment the recorded force *supplies* about z, and the tipping moment it does supply — so the gap between what spins the body and what the record contains is stated in newtons, not glossed.
- **A see-through display.** The viewer draws the H vector at the COM, scaled to the trial's peak, and an H_z trace across the whole move with a playhead. The Gates panel shows hinge maxima, `|H|`/`H_z`, spin needed vs supplied, and the tipping moment; the Method panel states the law.

## Impact

- Affected specs: `move-solver` (hinge range), `trial-record` (spin array), `web-viewer` (spin display).
- Affected code: `bf/rig.py` (`JOINT_LIMITS`, `joint_flexion`, `range_of_motion`, `angular_momentum`, `moment_of_force`), `bf/gates.py`, `bf/solve.py`, `bf/record.py` (optional field), `bf/webexport.py`, `apps/web/index.html`.
- Measured, 70 kg: peak `|H|` 0.58 / 4.28 / 7.81 / 11.04 / 11.97 / 12.42 kg·m²/s for Toprock, Six-step, Chair freeze, Windmill, Flare, Airflare; `H_z` 0.52 / 3.05 / 0.00 / 10.98 / 11.50 / 12.37. Spin torque required: 2.7 / 15.1 / 0.0 / 40.3 / 44.9 / 57.0 N·m. Supplied about z by the record: **0.0000 N·m** on all seven.
- Verdicts are unchanged: Toprock, Six-step and Chair freeze PASS; Windmill, Flare, Airflare and the combo FAIL for support and grip. No existing threshold moved.
- `H_z = I_zz·ω` is pinned by a test at 1 rev/s (within 2 %), and mass scales it exactly.

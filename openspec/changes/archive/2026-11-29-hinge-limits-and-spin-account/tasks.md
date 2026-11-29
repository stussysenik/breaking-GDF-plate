## 1. Biomechanical stops
- [x] 1.1 `rig.JOINT_LIMITS` for elbow (0–150°) and knee (0–160°, passive stop);
      hips left ungated on purpose, documented.
- [x] 1.2 `rig.joint_flexion` — supplement of the interior angle, both sides.
- [x] 1.3 `rig.range_of_motion` — worst angle per hinge plus named violations.
- [x] 1.4 Gate 1 fails on a violation and names joint, frame, angle and limit.
- [x] 1.5 Enter the numbers in the record and the bundle.

## 2. Angular momentum
- [x] 2.1 `rig.angular_momentum` — `H = Σ m (r − com) × v`, wrapped like the forces.
- [x] 2.2 `rig.moment_of_force` — the moment of the recorded (vertical) force,
      which is `0` about z by construction and non-zero for tipping.
- [x] 2.3 `spin` stored per frame in the `.npz` (optional v1 field, frame-aligned
      when present), carried into the web bundle.
- [x] 2.4 Manifest `angular` block with `|H|` peak, `H_z` peak, required spin
      torque, supplied z-moment, tipping moment and the law as a sentence.

## 3. See it
- [x] 3.1 H vector at the COM in the 3D view, scaled to the trial peak.
- [x] 3.2 H_z trace for the whole move with a playhead, under the Gates panel.
- [x] 3.3 Gates rows: hinges, angular momentum, spin needed vs supplied, tipping.

## 4. Verification
- [x] 4.1 32 tests green; new: hinge limits and enforcement, `H_z = I_zz ω`,
      vertical loads cannot spin the body.
- [x] 4.2 Seven records regenerated, all conforming; bundle rewritten.
- [x] 4.3 Verdicts unchanged at 1750 mm / 70 kg.
- [x] 4.4 Browser: Windmill, hinge/spin rows, H arrow, H_z trace, console empty.
- [x] 4.5 `openspec validate --all --strict`.
- [x] 4.6 Screenshot `docs/mocks/2026-11-29-break-workbench/web-spin.png`.

## Out of scope
- The friction reaction that actually supplies the spin is still not in the
  record. It is now *measured as missing* (0.0000 N·m about z) rather than
  unmentioned; adding a horizontal reaction field is the next change.

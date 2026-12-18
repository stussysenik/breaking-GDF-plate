# LEARNING.md

The learning log - the not-yet-settled. Append-only: one block per topic, never rewritten;
an answered question keeps its line and gains `[explained]`.
The five layer logs in `z-docs/` hold settled system facts; this file holds what is still open.

## 2026-12-17 - Powermove pinned-test geometry - open

Status: open - the owner decides the new expected geometry before the pins move.

### Holes in understanding (live)
- `test_windmill_spin_matches_the_measured_orbit` imports `_WINDMILL_SPIN`, which no longer exists in `bf.moves` (the orbit now lives in `data/mechanisms/windmill.json`) - the test needs retargeting to the data source. Tried: nothing yet.
- `test_the_powermoves_spread_a_hip_past_its_stop` reads Airflare hip abduction 164.0° against the pinned 149.8° from the old authored geometry - is 164.0° the honest number? Tried: nothing; rewriting the pin to match current output would chase the gate, not test the physics.

### Evidence / sources
- JOURNAL.md, "Powermove mechanism work pushed, two tests red": clean HEAD worktree 148 passed 0 failed; pushed tree 146 passed 2 failed.

### Foundations reference
- A failing pre-existing test is a spec for the branch, not an obstacle to delete.
- [explained] 2026-12-17 — `test_windmill_spin_matches_the_measured_orbit` no longer imports `_WINDMILL_SPIN`: it zeroes the mechanism orbit from `data/mechanisms/windmill.json` and compares the built pelvis path with `-0.5 * COM(t)` (22 mm circular-approximation bound); passes.
- [explained] 2026-12-17 — `test_the_powermoves_spread_a_hip_past_its_stop` re-derived to measured body-frame geometry: Windmill 154.5, Flare 162.4, Airflare 164.0 deg (±2.0, hinge stop 120); 164.0 is the honest number, not a stale pin.

## 2026-12-17 - Powermove self-consistency benchmark - measured

Status: settled baseline for the autoresearch loop (geometric metrics only; Gate 1 still fails).

### Holes in understanding (live)
- Does the benchmark cover support metrics (`pulled_frames`, `mu_req`) yet? Not in `benchmark-baseline.json` as of the sprint checkpoint; only seam/seam_vel/joint_step/bone/surface/trunk/reach are scored. Gate 1 fails on all 7 mechanisms (CoP error, unsupported frames, hinge ROM; windmill pull+slip; flare/swipe slip).

### Evidence / sources
- `python3 scripts/benchmark_powermoves.py` exit 0 in 24.3 s, 7 mechanisms (table in JOURNAL 2026-12-17 entry).
- `solve.solve(..., SolveConfig(cross_check=False))` scan: windmill `pulled 112`, `unsupported 24`, `mu 57.52 @ frame 106`; airflare/halo/headspin/swipe have 37/60/80/52 unsupported frames; flare `mu 1.36`, swipe `mu 1.70` over floor 1.2.

### Foundations reference
- Seam budgets: default 500, windmill 700, swipe 800 mm/s; joint step <= 120 mm/frame at 1750 mm; bone <= 2 mm; surface >= -5 mm; reach <= 0.5 mm.

## 2026-12-17 - Powermove support dynamics - open

Status: open — `test_the_floor_decides_the_verdict_not_the_forces` is red by design until the motion earns it.

### Holes in understanding (live)
- Windmill pelvis z is two-lobed per rev (103.5 at u=0/0.5, 597.8 at u=0.25/0.75); `az` swings -23 -> +43 m/s^2 at four handoffs. Frame 134 `fz -943.8 N` is on the rising lobe (u=0.6667); worst friction frame 106 is one shoulder carrying 7.1 N.
- Fix direction (recorded in `openspec/changes/powermove-support-dynamics/`): repair inside contact windows (ballistic projection at `a_z = -g`), load-weighted friction demand with `load_floor = 1.0 N`, declared `extra_contacts` resolved into the solver, Gate 1 thresholds unchanged.

### Evidence / sources
- Red test: `packages/bf/tests/test_bf.py:1315` — `'slip' is contained here: needs mu 57.52 at frame 106 > floor 1.20; hinge out of range: r_hip at 156.3 deg on frame 25; r_knee passes 17 mm from the spine on frame 137`.
- `openspec/changes/powermove-support-dynamics/specs/support-dynamics/spec.md`.

### Foundations reference
- A pull is the deck needing to pull the body down when `sum(fz) < 0` on a supported frame; never clamp the force to zero, repair the trajectory instead.

## 2026-12-17 - Friction demand under a load floor - measured

Status: settled for the aggregation; the windmill slip verdict is still open.

### Holes in understanding (live)
- Can the windmill slip/pull family be repaired at the keypoint level at all? Settling each frame onto the deck did not help (pulled 114 vs 112, mu 50.1 vs 57.5); a candidate that raises the normal inside the contact window needs pose-level IK to keep the planted contact on the deck.
- `excluded_load_contacts` was 0 on windmill's worst frame, so the floor changes no verdict today; it only bounds the ratio where a real contact exists.

### Evidence / sources
- `rig.friction_report`: `mu = max_{load >= 1.0 N} |t|/N`; unit tests `test_load_floor_excludes_a_featherweight_contact` and `test_no_loaded_contact_means_no_friction_claim` in `packages/bf/tests/test_bf.py`.
- Harness bare check after the change: seven mechanisms identical to `data/mechanisms/benchmark-baseline.json`; windmill `mu 57.521 @ frame 106` on `7.13 N` at `l_shoulder`.

### Foundations reference
- `max_i |t_i|/N_i` is a lower bound on the friction the whole contact set needs: the load-weighted mean ratio equals `|sum t| / sum N`, so a single loaded point cannot hide a large total horizontal demand.
- A coefficient stated on a near-zero normal is an artifact of how the tangential field was split, not a property of the move; the load behind every coefficient is part of the claim.

## 2026-12-17 - Declared contact schedule vs keyed cycle

Status: the contradiction is measured; the re-authoring is open.

### Holes in understanding (live)
- Which is the spec: the authored contact intervals or the keyed poses? They disagree on every windmill window, so task 5 has to pick one and make the other follow.

### Evidence / sources
- `rig.declared_contact_gaps` on windmill: 24 windows declared, 8 support frames resolved; the `r_hand` pin [11, 23] has the hand surface 558 -> 60 mm above the deck.
- `moves.contact_windows_by_frame` refuses a layout mismatch against the solved frame count, so the phase mapping cannot drift silently.

### Foundations reference
- A declared contact is a claim, not support: it joins the set only through the same radius test as geometry, and a contradicted claim is reported by joint and frame range.

## 2026-12-17 - Support projection

Status: projection landed; windmill refuses by cap; re-authoring open.

### Holes in understanding (live)
- Why the windmill pull concentrates at support-run entry: the planted hand meets the ballistic parabola while the arm is at reach limit, so the correction a projection wants is exactly what IK cannot absorb. Re-authoring the key path/timing is the untested fix.

### Evidence / sources
- `rig._savgol_acc_rows` built from unit impulses matches `com_derivatives` on a sine profile to 1e-8 mm/s2 (`test_support_projection_uses_the_solver_estimator`).
- Windmill: `max|d| 108.7 mm` needed, cap 50 -> refusal; the other six mechanisms have `pulled_frames 0`.

### Foundations reference
- A projection pins free-flight frames by restricting the unknowns to supported columns; their offset is exactly zero, so no soft penalty is needed.
- An active-set projection lands exactly on `a_z = -g`; compare with a tolerance (1 mm/s2), or the solution flags itself as a pull.

## 2026-12-18 - Take-2 correspondence: planar room, unverified sync - open

Status: open - the cross-view gate fails at 66-100 px against 25 px; the causes are entangled.

### Holes in understanding (live)
- Time pairing is unverified by content. Audio envelope and EXIF say -5 s, but no lag shows matching body configurations (tie sheets at +5 and +260 s). Tried: full-lag epipolar scan (broad 27 px minima at -124 / +160 / +254 s, none sharp), gravity-anchored head-ankle NCC (-205 s at 0.43 with 63 s overlap), motion energy (-6 s at 0.25), mel-spectrogram NCC (+259.7 s at 0.605, visually spurious). B follows multiple subjects or repeats routines. Second round, all negative: joint lag x T scan with fresh pooled E per lag (minima every ~60-70 s from the periodic routine; the provisional +5 s reads 121.5 px, worse than its neighbours), two-plane H decomposition (no pair agrees: dR >= 71 deg, |n1.n2| 0.33-0.58 vs 0 expected, dancer 86.7-90.0 px), onset-level audio coincidence (0.142 at -5 s, best window 0.390 at +257 s, chance ~0.22).
- Per-camera K is unknown: the two phones are different models (iPhone 17e vs 15 Pro) and neither clip carries a focal length in EXIF. The room cannot identify f (planar). Tried: F from the dancer's own labeled joints, even instants fit / odd held out - 50-74 px, 2-4 % inliers, so correspondence or simultaneity, not calibration alone, is at fault. [explained 2026-12-18] Manhattan vanishing points do identify f: T2A 715.8 px median (triple-consistent frames 736.1), T2B plausible frames 711.7, against the 720 prior - both views agree, so K is not the lever; a plane cannot fix t but it can fix f.
- Whether the person MediaPipe tracks in B is the A dancer at most instants is still open.

### Evidence / sources
- `z-docs/RESEARCH-MULTIVIEW.md` §9 (2026-12-18 block): estimator table 85.0 / 76.8 / 66.4 px with overlapping CI95; 2x scale-equivariance at 1080p; within-view estimator agreement 4.9 px.
- Pooled 3648 room matches: H 44.6 % inliers at 0.38 px vs E 51.1 % at 0.22 px; `decomposeHomographyMat` solutions all leave the dancer above 84 px.
- `assign2.py`: identity flips 0, margin > 50 px at 89/90 instants - identity is not the failure.

### Foundations reference
- A planar scene makes the 8-point E translation unidentifiable: a homography explains the same matches as well, so only off-plane points constrain t - and they are exactly what a wrong t moves most.
- Epipolar px residual is scale-equivariant: double the resolution doubles the number, so gate numbers are only comparable at equal width and f.
- Continuous music cannot uniquely align two recordings; a sync claim needs content agreement, not just an audio peak.

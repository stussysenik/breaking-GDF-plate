## Context

Windmill's generated motion exposes two measurable support defects and one plumbing gap.

- **Pull:** total vertical force `sum(fz)` reaches `-943.8 N` at frame 134 (`u = 0.6667`, the rising lobe around a handoff), with pelvis `a_z` swinging `-23 -> +43 m/s^2` at the four handoffs. The authored key path (`moves._tangents` Catmull-Rom over 16 keys/rev, `TAU = 25`) accelerates the pelvis downward faster than gravity while a hand is planted, so the deck would have to pull.
- **Friction demand blowup:** `rig.tangential_friction` computes `mu = max_i |tangent_i| / load_i`. Top frames: frame 106 `mu = 57.5` at `fz = 7.1 N` (a `410 N` horizontal demand on `7.1 N` normal), frame 95 `34.6` at `fz = 16.2 N`, then frames 45 `3.05`, 131 `2.96`, 156 `2.36`, 70 `2.21`. The ratio explodes where the load share of one contact passes through zero, and a hard `mu > 1` test (`test_the_floor_decides_the_verdict_not_the_forces`, `test_bf.py:1329`) stays red by design.
- **Contacts metadata gap:** `extra_contacts` intervals exist in `data/mechanisms/*.json` but reach the record only as metadata; the solver's contact set is geometric (`rig.contact_sets`).

What was tried and rejected: loosening friction/gate thresholds, 32 keys/rev (`mu max 57.5 -> 5.13` but seam `680 -> 2504 mm/s` because the plant ramp starts exactly at the seam), an extra midpoint key at the trough (no effect: `fz min -943.6`, `mu 57.40`). Equalization smoothing (`TAU` 6 -> 25) helped seam `753.6 -> 680.6` with steps unchanged; `TAU=40` overshoots and smoothstep was reverted.

```mermaid
flowchart TD
    A[Expanded keys] --> B[Resolve declared + geometric contacts]
    B --> C{sum fz < 0 on supported frame?}
    C -->|Yes| D[Project pelvis inside contact window]
    D --> E[Re-run IK, contacts, seam check]
    E --> C
    C -->|No| F[Load-weighted friction demand]
    F --> G[Gate 1 unchanged thresholds]
    G -->|FAIL| H[Named refusal, failure visible]
    G -->|PASS| I[Record measured numbers]
```

## Goals / Non-Goals

**Goals:**
- Zero-pull invariant on every supported frame; report pull by frame/joint/required acceleration.
- Support repair projects the pelvis trajectory inside contact windows, bounded, deterministic, seam-preserving.
- Load-weighted friction demand with explicit `load_floor`, reported next to normal load.
- Authored contact intervals drive solver support and repair eligibility.
- Keep Gate 1 thresholds and verdict semantics unchanged.

**Non-Goals:**
- No new physics engine, no MuJoCo forward dynamics retraining, no change to gate limits.
- No re-authoring of all seven mechanisms beyond what the repaired solver requires.
- No mass/inertia model change (Rig mass fractions stay as they are).

## Decisions

1. **Repair belongs in the solver, after key expansion, before gating.** Extend `rig.ballistic_repair` (currently only for contact-free runs, `rig.py:283`) to supported windows: where `sum(fz) < 0`, compute the minimal vertical correction to bring `a_z` to `-g` at the contact boundary, reproject the pelvis path only within the active contact interval, re-run IK, and iterate contacts once. Record per-frame `repair_delta_mm` and total corrected frame count. This mirrors the existing ballistic projection logic instead of adding a second mechanism.
2. **Projection, not clamping.** Clamping negative `fz` to zero would hide the defect and break Newton residual (`sum F = m(a+g)`). Projecting the path changes the motion so Newton holds with non-negative contacts. Deterministic and bounded: maximum correction capped at a fraction of limb length (e.g. `50 mm/frame` vertical velocity change) with a named refusal if the authored motion cannot be repaired inside the window.
3. **Friction demand with `load_floor`.** `load_floor = 1.0 N` default (matching the existing "unloaded" skip threshold where `floor_load <= 1.0 N` is already treated as unloaded in tests). Compute `mu_i = |tangent_i| / load_i` only for `load_i >= load_floor`; report excluded count and the raw `mu = 0` when total load ≤ 1e-9. Record fields: `max_friction_req`, `mu_req_frame`, `mu_req_joint`, `mu_req_load_n` (`fz` at that contact/frame). The gate rule `max_friction_req > friction` is untouched; the point is that motion repair should reduce the horizontal demand and the normal share should not manufacture an artificial blowup.
4. **Mechanism contacts resolve into the solver.** `powermove.mechanism_to_move` passes expanded `contact_intervals` + `extra_contacts` into the move keys metadata; `moves` / `solve` maps them to `rig.contact_sets` entries by joint name and phase range (mode `pin` or `slip`). Geometric contacts still test per-joint radius; disagreement (declared interval where joint never touches deck) is reported by joint and frame range.
5. **Test truth order.** a) repair unit test on a synthetic negative-`fz` profile; b) windmill full solve: `pulled_frames = 0`, `mu_req` printed with `fz`, seam within budget; c) gate test passes only when the solved motion has no pull/slip. If windmill cannot reach friction 1.2 without regression, the test stays red and the journal records the remaining physical gap.

## Risks / Trade-offs

- [Support repair moves contact geometry and can reopen the loop seam] -> Re-evaluate seam after repair; keep correction inside contact windows; if seam exceeds budget, refuse repair and report; test `test_every_mechanism_generates_closed_and_clean` guards seam caps `500/700/800`.
- [Repair could mask poor authored timing] -> Report repair deltas in the benchmark baseline; a large total correction is visible as a quality signal, not hidden.
- [`load_floor` choice is a judgement] -> Declare it in the record and name it in the fidelity print; exclusions counted so a low-load contact cannot silently disappear.
- [Authored contact intervals may contradict geometry for some mechanisms] -> Report contradiction by joint/frame; do not force support where the joint is not within radius.
- [Shared append-only docs] -> `JOURNAL.md` and `LEARNING.md` are edited by other sessions; stage only own lines (`git add -p`) and verify with `git show HEAD -- <file>`.

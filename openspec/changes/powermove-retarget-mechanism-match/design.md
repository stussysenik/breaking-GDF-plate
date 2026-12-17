## Context

The pieces exist in isolation:

- **Reference foundation** (see `powermove-reference-foundation`): a `reference-1` cycle of 3D keypoints with provenance, constraints and residuals.
- **`key_poses` contract** (implemented, `powermove.py:407` mirror, expansion in `mechanism_to_move`): parse/serialize/mirror/validate, at least 2 keys, first key `u = 0`, expanded keys = authored keys × revolutions + 1 seam, seam pose equals the first pose with only winding channels advanced. Windmill currently expands 16 × 4 + 1 = 65 keys; yaw stays 0, roll runs 0 → 1440.
- **Mechanism JSONs** (`data/mechanisms/*.json`, 7 moves) and `generate_mechanism` gates; `benchmark_powermoves.py` and baseline (seam caps 500/700/800, joint step 120, bone 2 mm, surface −5 mm, reach 0).
- **Measured cadence facts**: 32 keys/rev → `mu` max 57.5 → 5.13 but seam 680 → 2504 (the hand plant ramp starts at the seam; periodic tangent sees motion on one side only), fz min still −939; midpoint key at the trough changed nothing (fz min −943.6, mu 57.40). Reverted to 16 keys/rev with "no regression across 7 mechanisms".

What is missing: turning a reference cycle into `key_poses`, identifying which mechanism a motion is from its signature, and closing the loop from a gate refusal back into the depth solve.

```mermaid
flowchart LR
    A[reference-1 cycle] --> B[Retarget to rig, 16 keys per rev]
    B --> C[key_poses draft]
    C --> D[Expand keys and seam]
    D --> E[Mechanism signature match]
    E -->|Ambiguous or none| F[Named refusal]
    E -->|Match| G[generate_mechanism gates]
    G -->|FAIL: named frames and channels| H[Tighten depth constraints, max 3 iterations]
    H --> A
    G -->|PASS| I[Accepted keys with measured numbers]
```

## Goals / Non-Goals

**Goals:**
- `reference-1` → rig-compatible `key_poses` at 16 keys/rev, seam closed, winding honest.
- Deterministic mechanism signature computed from motion; match/ambiguity/refusal by name.
- Generation gates the motion and loops back to the depth solve with named frames/channels, bounded at 3 iterations.
- Tests pin the `key_poses` contract and the 16-key cadence.

**Non-Goals:**
- No new gate thresholds and no per-move Python branches.
- No learned motion model and no change to the 2D extraction pipeline.
- No claim of mocap-grade accuracy from a single-view reference.

## Decisions

1. **Retarget is geometric, not learned.** Map reference keypoints to rig joints, solve bone-length fit per segment (least squares with rig `SEG_FRACTION` locked), take pelvis root position and trunk attitude from the reference frame, and phase-align to the move cycle. Output `key_poses` JSON consumed by the existing parser — retarget does not add a second motion format.
2. **16 keys/rev is the floor of the measured trade-off.** Enough to express the orbit and plant ramp; 32 keys/rev moved friction demand down but blew the seam because the plant ramp's start sits on the seam. No default increase; any change is benchmark-gated (requirement "Extra key density is not the default").
3. **Winding is per channel.** During expansion, a channel gets `+360° × revolutions` only if its authored path completes a turn across the cycle (roll `0 -> 337.5°` per rev → `+1440°` at four revs); a constant channel (windmill yaw `0`) gets none. Demand is a property of the channel's authored cycle, not of the move name. The seam key is key 0 plus those advances.
4. **Signature descriptor.** Fixed-length vector/object per move: support sequence (joints + phase intervals), pelvis orbit radius/height profile with lobe count, trunk channel ranges, winding advances per channel, limb phase lead/lag, plant side, tempo range. Computed from expanded keys (`mechanism_to_move` output), so the declared JSON block and the generated motion cannot drift apart silently. Matching uses declared per-field tolerances; ambiguous matches return candidates and require explicit selection.
5. **Validation and loop-back shape.** `generate_mechanism` produces a list of failures `{gate, frame, channel|joint, measured, limit}`. A reference-backed generation passes those failures to the depth solver as per-frame priors/constraint weight multipliers (constraint tightening, never gate change), re-solves depth → retarget → validate, up to 3 iterations. Determinism: fixed ordering (worst residual first), fixed seed, no random restart.
6. **key_poses contract pinned by tests first.** `test_key_poses.py` currently has 5 tests (one key per pose per rev plus seam, seam repeats first pose with only winding, first-u refusal, single-key refusal, mirror). Extend to cover retarget output and signature.

## Risks / Trade-offs

- [Single-view reference depth errors leak into retargeted keys] -> The loop-back and gates catch geometry/seam failures; reference residuals stay attached so a retargeted key set is never presented as ground truth.
- [Signature tolerance too loose matches wrong moves] -> Ambiguity is returned explicitly; tight declared tolerances per channel; test windmill vs backspin (both spinning, different support/winding).
- [Loop-back oscillates between depth solve and seam] -> Fixed 3-iteration cap, worst-residual-first ordering, keep best record; cap is testable.
- [16 keys/rev may under-fit fast limb passages] -> Measured trade-off stands; a denser cadence requires a benchmark win across all seven mechanisms, not a local win.
- [Shared append-only docs] -> `JOURNAL.md` / `LEARNING.md` writes stage only own lines and verify against `git show HEAD -- <file>`.

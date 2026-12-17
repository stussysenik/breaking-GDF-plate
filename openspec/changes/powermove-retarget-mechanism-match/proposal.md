## Why

Mechanisms are currently authored as hand-tuned phase programs, disconnected from any real dancer and from the mechanism identities in `data/mechanisms/*.json`. The sprint needs a bridge from a solved reference cycle (`reference-1`, see `powermove-reference-foundation`) to rig keys, then to a mechanism: retarget reference 3D motion onto the rig at 16 keys/rev as `key_poses`, match the result against the mechanism signature, and run `generate_mechanism` gates — looping back to the depth solve with the named failing frames/channels when a gate refuses. The `key_poses` authoring format already exists (expansion 16×rev+1 key, winding per rev, mirror, refusals; `test_key_poses.py` 5 pass), and the serviced motion pipeline has measured the reusable key count: 32 keys/rev raised `mu` to 5.13 but blew the seam from 680 to 2504 mm/s, and an extra midpoint key changed nothing, so 16 keys/rev is the working cadence.

## What Changes

- Add **reference retarget**: convert a `reference-1` cycle (3D keypoints, fps, constraints) onto the rig by fitting bone lengths, mapping to the 25-joint rig, resampling to **16 keys/rev**, and writing a `key_poses` mechanism draft with closed seam and correct winding. Multi-revolution expansion writes the seam key as the first key advanced by the full set of turns.
- Add **mechanism signature**: a deterministic descriptor computed from a motion — contact schedule and support sequence, pelvis orbit (radius and height profile, including the two-lobe vertical pump), trunk attitude channels (tilt/roll/twist), winding channels (yaw vs roll advances per rev), limb phase programs, plant side and tempo range. Match a retargeted cycle or generated motion against `data/mechanisms/<move>.json`; an exact/within-tolerance match identifies the move, an ambiguous or absent match is named and never silently guessed.
- Add **generation-side validation**: `generate_mechanism` computes the signature of its expanded keys and evaluates geometry gates (bone length ≤ 2 mm, surface ≥ −5 mm, reach violations 0), seam (pose ≤ 1 mm, velocity within the per-move budget `500/700/800 mm/s`), joint step, contact schedule consistency and spinning-winding agreement. Refusals name the frame and channel.
- Add **loop-back**: when a gate fails on a retargeted or reference-backed mechanism, the solver feeds the named failing frames/channels back to the depth solve as tightened constraints/priors on those frames, re-solves within a bounded iteration budget (≤ 3), and returns either a passing cycle or a named refusal with the best measured record — never a silent fallback.
- Keep `key_poses` as the single authoring format: `u=0` first key required, ≥2 keys, mirror symmetry, winding only on the channel that actually turns. Do not add extra key density by default.

## Capabilities

### New Capabilities

- `mechanism-matching`: reference-to-rig retarget at 16 keys/rev `key_poses`, mechanism signature descriptor and matching, generation validation, and bounded loop-back to the depth solve on gate failure.

### Modified Capabilities

(none — `key_poses` format rules are restated in this capability's delta and pinned by tests; `move-solver` gate thresholds stay unchanged)

## Impact

- **Python core**: new `packages/bf/src/bf/retarget.py` (reference → rig → `key_poses`) and `packages/bf/src/bf/signature.py` (descriptor + match), wired into `powermove.py` (`generate_mechanism` signature check + loop-back), `solve.py` failure feedback schema, `cli.py` (`bf retarget`, `bf signature match`).
- **Mechanism data**: `data/mechanisms/*.json` gain an explicit signature block (derived or declared, with a test that declared matches computed); windmill stays the worked example (4 revs, 16 `key_poses`, 65 expanded keys).
- **Deep solve coupling**: loop-back consumes the existing `reference.py` constraint solver from the reference-foundation change; bounded by iteration count and deterministic ordering.
- **Tests**: new `packages/bf/tests/test_retarget.py`, `test_signature.py`; extend `test_key_poses.py` (expansion count, seam winding, first-u refusal, mirror).
- **Studio**: optional retarget action and signature readout in the modeler panel; refusal shows the named frame/channel.
- **Docs**: `JOURNAL.md`, `LEARNING.md`, modeler docs record the 16-key decision and its measured trade-off.

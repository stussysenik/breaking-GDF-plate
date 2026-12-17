## 1. key_poses contract pinned

- [ ] 1.1 Keep `packages/bf/tests/test_key_poses.py` green: expansion `16 × rev + 1` for windmill (65 at 4 revs), strictly increasing `u`, seam pose equal on pelvis/tilt/hands/feet
- [ ] 1.2 Assert winding: seam roll − first roll = `360 × revolutions` (`1440°`), seam yaw − first yaw = `0`
- [ ] 1.3 Refusals: first key `u != 0` names the rule; one key is refused; mirror swaps sides and flips x/yaw/roll and is self-inverse
- [ ] 1.4 Add a test that a constant winding channel receives no full turn while a turning channel does, independent of move name

## 2. Retarget reference to rig key poses

- [ ] 2.1 New `packages/bf/src/bf/retarget.py`: read `reference-1`, fit rig bone lengths (locked to rig proportions), map to 25-joint rig, phase-align to the move cycle
- [ ] 2.2 Resample to 16 keys per revolution and emit a `key_poses` mechanism draft (`u = 0` first key, pelvis, yaw/tilt/roll, hand/foot targets with blend)
- [ ] 2.3 Ensure the seam key is key 0 with only the winding channels advanced; mirror support
- [ ] 2.4 CLI `bf retarget --reference <path> --move <move> --revs <n> --out <path>` and tests for the windmill reference cycle and mirror seam
- [ ] 2.5 Refuse with named reason if the reference lacks keypoints, has fewer frames than a cycle, or first key cannot sit at `u = 0`

## 3. Mechanism signature and match

- [ ] 3.1 New `packages/bf/src/bf/signature.py`: compute signature from expanded keys — contact schedule/support sequence, pelvis orbit profile and lobe count, trunk channels, winding advances per channel, limb phase programs, plant side, tempo range
- [ ] 3.2 Add a signature block to `data/mechanisms/*.json` or compute-and-compare; test that declared matches computed for all seven mechanisms
- [ ] 3.3 Match with declared per-field tolerances; return matched move with residuals, `ambiguous` with candidate list, or `no_match` with closest field differences — never a silent nearest
- [ ] 3.4 Test windmill matches windmill; windmill vs backspin is separated by support/winding; a perturbed cycle returns `no_match` or `ambiguous` by name

## 4. Generation validation and loop-back

- [ ] 4.1 `generate_mechanism` validates geometry (`bone <= 2 mm`, `surface >= -5 mm`, `reach 0`), seam (pose `<= 1 mm`, velocity cap `500/700/800`), joint step `<= 120 mm/frame` at 1750 mm, and contact schedule consistency, naming frame and channel/joint
- [ ] 4.2 Failure list schema `{gate, frame, channel|joint, measured, limit}`; refused generation keeps previous keys
- [ ] 4.3 Loop-back: on a reference-backed failure, tighten constraints/priors for the failing frames/channels in the depth solve (from `reference.py`), re-solve, re-retarget, re-gate
- [ ] 4.4 Bounded to 3 deterministic iterations (worst residual first); return passing cycle with measured numbers or named refusal with best record and tightened constraint
- [ ] 4.5 Tests: seam failure triggers one loop-back with reported iteration; budget exhaustion refuses with gate/frame/channel and preserves keys; no gate threshold changed

## 5. Cadence guard, Studio and close-out

- [ ] 5.1 Test / benchmark guard that any key-count change runs the seven-mechanism benchmark and reports seam, step, friction demand before acceptance
- [ ] 5.2 Studio: optional Retarget action and signature readout; refusal shows frame/channel; no silent stage change
- [ ] 5.3 Run benchmark, record 16-key cadence numbers and the 32-key/midpoint rejections in `JOURNAL.md` / `LEARNING.md` (stage only own lines)

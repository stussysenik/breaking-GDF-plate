## 1. Targets in the frame that owns them
- [x] 1.1 Add `ground_height(joint)`, `is_ground_target()` and
      `planted_point()`; deck contacts keep authored x and y, a NaN component
      follows the anchor at reference height.
- [x] 1.2 Resolve the pelvis as deck x/y plus a scaled z, in both
      `build_keypoints` and `anchor_for`.
- [x] 1.3 Delete the dead `_blend_target` / `_resolve_target` duplicates so one
      function resolves a target.
- [x] 1.4 Measure: Windmill at 1750 / 1920 / 2050 mm goes from 0.15 / 33.65 /
      62.00 mm CoP error to 0.15 mm at all three; plant path identical.
- [x] 1.5 `test_planted_contacts_stay_in_the_deck_frame` (CoP < 2 mm, contacts on
      the deck, plant path equal, pelvis genuinely taller).

## 2. Camera
- [x] 2.1 `look_at()` + `camera_block()`: three real pinholes aimed at 950 mm.
- [x] 2.2 `project()` and `test_record_camera_is_a_real_pinhole` (right-handed,
      y down, aims at the principal point, 2050 mm head and deck in frame).
- [x] 2.3 Camera view in the viewer: position from `t`, direction from `-R[2]`,
      up from `-R[1]`, fov from `K[0][0]` and the panel aspect.
- [x] 2.4 Remove the duplicated Subject block from the sidebar.

## 3. Vision
- [x] 3.1 `bf/vision.py`: `contact_cloud`, robust `fit_plane`, `align_to_floor`,
      `scale_to_height`, `load_motion`, `retarget`.
- [x] 3.2 Split `solve_keypoints()` out of `solve()` so imported motion uses the
      same forces and gates; `meta.source == "vision"`.
- [x] 3.3 `bf vision <motion.json>` writes a contract record, passes `bf validate`.
- [x] 3.4 Refuse a video, and refuse a contact cloud that is a line, with the
      reason instead of a guess.
- [x] 3.5 Tests: exact planar recovery, real-cloud tolerance, line refusal,
      video refusal, end-to-end CLI force conservation.

## 4. Verification
- [x] 4.1 Full suite green (29 tests).
- [x] 4.2 All seven `.npz` records regenerated and `bf validate` conforming; web
      bundle rewritten (7 records).
- [x] 4.3 Verdicts at 1750 mm unchanged; Newton residual 0.000 % (mujoco).
- [x] 4.4 Browser: live solve, Camera view, console clean.
- [x] 4.5 `openspec validate --all --strict`.

## Out of scope
- GVHMR / SMPL-X extraction is not vendored and was not run here: the model
  files are a licence-gated download and the job belongs to the capture machine.
  `bf vision` reports `extract_available()` and refuses a video it cannot pose.

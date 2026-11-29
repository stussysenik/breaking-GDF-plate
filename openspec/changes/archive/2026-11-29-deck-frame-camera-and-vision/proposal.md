## Why

The checkpoint's one real bottleneck was dimensional: a 2050 mm body failed the
CoP test with 62 mm of error while a 1750 mm body had 0.15 mm. The cause was not
physics but a frame. Ground-contact targets were resolved in the *body* frame, so
a taller subject's windmill plant orbited out to `x = -447 mm` — past the
outermost load cell at `-385 mm` — and the deck's lever rule could not place the
resultant there. A 2050 mm dancer plants a hand on the same 904 mm deck as a
1750 mm dancer; the deck owns that position, not the body.

At the same time the record's camera block was decorative: `R` was the identity
for all three tripods, which in a Z-up world means every phone points at the
floor beside the deck. No viewer could stand in it, so "compare the clip with the
physics" was not possible even though `K`, `R` and `t` were in the contract.

## What Changes

- **Targets carry a frame.** A target whose authored `z` equals its joint's
  ground height is a deck contact: its `x` and `y` are deck millimetres and do
  not scale with the body; a NaN component follows the anchor at *reference*
  height. Every other target — limb reach, pelvis height, a foot overhead —
  scales from the pelvis as before. The pelvis keeps its authored x/y over the
  deck and scales only in `z`.
- **The camera block becomes a real pinhole.** Each tripod gets a world→camera
  rotation (right-handed, y down) aimed at `z = 950 mm` from about 3.9 m, which
  holds the whole deck and a 2050 mm dancer inside 1920×1080. `bf.solve.project`
  is the inverse helper that proves it.
- **The viewer gets a Camera view.** It stands exactly where the record's camera
  stands, with the phone's horizontal field of view preserved (cropped, not
  stretched) and the force bars and cell pads drawn from that angle.
- **`bf vision`**: a posed-joint file is aligned to the deck (robust plane fit,
  normal onto +Z, contact centroid over the deck), scaled to the subject's
  stature about `z = 0`, and solved by the same force solver as authored motion.
  GVHMR / SMPL-X extraction is not vendored — it is a licence-gated model
  download — and `bf vision` refuses a video rather than pretending to pose it.
- The duplicated Subject block in the sidebar (two `id="mass"` inputs) is gone.

## Impact

- Affected specs: `move-solver` (target frames), `trial-record` (camera block,
  vision provenance), `web-viewer` (camera view), `vision-import` (new).
- Affected code: `bf/rig.py` (frame resolution, dead resolvers removed),
  `bf/solve.py` (`camera_block`, `project`, `look_at`, `solve_keypoints` split),
  `bf/vision.py` (new), `bf/cli.py` (`bf vision`), `apps/web/index.html`.
- Measured effect, Windmill, mass 80 kg: CoP error `0.15 / 33.65 / 62.00 mm` at
  `1750 / 1920 / 2050 mm` before, `0.15 / 0.15 / 0.15 mm` after, with the planted
  hand's x range identical (`-381.6 … 180.0 mm`) at 1750 and 2050 mm.
- Gate verdicts are unchanged at 1750 mm: Toprock, Six-step and Chair freeze PASS;
  Windmill, Flare, Airflare and the combo FAIL for their own reasons (support and
  grip), not because of the ruler. No threshold was touched.

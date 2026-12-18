# Multiview reconstruction guide

Practical directions for turning two or more phone videos of one dancer into agreed 3D joints.
The measurements behind every rule are in `z-docs/RESEARCH-MULTIVIEW.md` (§9 is the audit,
§10 is the numeric capture spec); this file is the recipe, so it repeats a number only where
that number changes a decision.

## The one equation

Depth error per joint is roughly `z^2 * sigma_px / (f * b)`:

- `z` - distance from the camera. Costs quadratically: 10 m is 4x worse than 5 m.
- `sigma_px` - how far the two views disagree in pixels. Halving it halves depth error.
- `f` - focal length in pixels.
- `b` - baseline, the distance between cameras. Doubling it halves depth error.

Every direction below serves one of those four factors, in that order of leverage:
baseline first, distance second, pixel agreement third, focal length last.

## Capture checklist

Before the shoot:

- [ ] Cameras at least 2 m apart, at genuinely different angles - not two phones side by side facing the same wall. Baseline is the single biggest lever.
- [ ] Same lens on every phone (main camera, not the zoom), same frame rate, same resolution.
- [ ] Lock exposure, focus and white balance. Blur is lost pixels and nothing downstream recovers it.
- [ ] Bright, even light. Fast shutter beats high ISO.
- [ ] A second plane visible in frame - a room corner, a checkerboard, a taped floor grid. One flat wall cannot tell you where the camera moved.
- [ ] Dancer within ~5 m of at least two cameras.
- [ ] One known-size reference in frame (tape measure, printed board) - two views never give you scale.
- [ ] Empty-room shots before and after the take, for calibration.
- [ ] Three cameras if you have them; every joint wants two views and one view is often blocked.

During the shoot:

- [ ] One clap at the start and one at the end of every take, visible in frame and audible on every phone. This is the sync truth. Do it even if you think the phones are already aligned.
- [ ] Record audio on every camera.
- [ ] Keep the whole body in frame for the full take.
- [ ] Walk around the space during setup so both planes are seen by every camera.

The clap is not optional. Content-based sync fails on real footage: in Take 2 every signal
preferred a different lag (audio envelope -5 s, mel spectrogram +259.7, motion energy -6.5,
gravity -205, onsets +257), and a dancer repeating a routine makes any content signal ambiguous.

## Pipeline, in order

Each step ends with a check. Do not move on while the check is red.

1. **Extract frames** at 1 fps for diagnostics, full rate for the final pass.
2. **Estimate pose per view** (RTMPose is the measured pick; MediaPipe is the cross-check).
   Check: two different estimators agree within ~5 px on the same view. If not, it is blur or
   a bad pose model, not geometry.
3. **Calibrate intrinsics** - EXIF focal, or vanishing points of the room's straight lines.
   Check: both views land near each other (~720 px at 960 wide for typical phones).
4. **Estimate the relative pose `T_AB`** from static room features (pooled essential matrix,
   then a robust per-instant refinement). Check: room-feature epipolar residual under ~5 px.
5. **Pair the views in time** using the clap. Check: the clap falls at the same pair index in
   both views; if you have no clap, stop and say the pairing is unverified.
6. **Match the dancer across views** (Hungarian on position + continuity).
   Check: zero identity flips across the take, and a healthy margin between best and second match.
7. **Measure the gate** - the median cross-view joint agreement over accepted instants.
8. **Only after the gate passes**: triangulate, rig-fit with the subject's known segment lengths,
   and render.

## Data rates

The analysis runs on every frame; what ships is curated by size. A widget bundle costs
~6.4 KB per instant, so Take 2 at full rate is 51.7 MB of JSON, while the same 8053
instants are 5.8 MB as a compressed take npz:

- `data/multiview/t2-1fps.json` - the widget's 1 fps view (134 instants).
- `data/multiview/t2-full.take.npz` - every frame (8053 instants), compressed; the math
  record, not directly loadable by the widget.
- Any rate is regenerated from the take - subsample the take's arrays first, then write:
  `PYTHONPATH=packages/bf/src python -c "import sys; from bf.cli import main; sys.exit(main(['multiview','bundle','<take.npz>','--out','<bundle.json>']))"`
  The writer recomputes every residual from the pose stored beside it; nothing is copied.
  Round-trip proof: the shipped 1 fps JSON is reproduced byte-identical from its take.

## The gate

- Gate: median cross-view joint agreement **< 25 px** on room-verified instants.
- Never claim 3D above the gate. The widget may show the triangulated rig as a diagnostic only
  when it is labeled `above gate - not a measurement` (unit baseline, shape only); an unlabeled
  3D dancer above the gate is a lie even when it looks nice.
- Report identity flips separately from landmark error. They fail differently and fix differently.

## Reading the widget

The stage is one picture with four steps below it, in pipeline order: `1 · view A`,
`2 · view B`, `3 · pairs` (B's joints brought into A's camera through `T_AB`, one line per
joint, coloured by the gate), `4 · 3D rig` (the 25-joint rig as an isometric sketch, torso
included). The main stage draws the same roles: both frusta, the joint rays, the epipolar
lines of failing joints, the rig bones, and a translucent torso between the shoulder and
hip lines.

Every colour is a role, never decoration: view A, view B, 3D rig, within gate, above gate,
room, picked joint. The legend under the strip is also the customizer - click a well to
recolour; the choice persists in `localStorage("mv-colors")` and every surface that means
that role follows.

Notes are yours: type a label and a note at the current moment, `add` pins it to that
time. Notes are per take (`localStorage("mv-notes:<take_A>/<take_B>")`), listed in time
order; a click on a note's time jumps the timeline there, and ticks under the scrubber
mark them. `export` writes the JSON, `import` merges a file back by id (the file wins on
shared ids, local-only notes stay). An unreadable stored payload is shown as an error and
never overwritten.

### Dancers, gauges and checkpoints

The bundle carries one tracked skeleton per view and no identity channel, so the split
is derived, never stored: contiguous tracked instants group into runs, short dropouts
merge, and the three longest runs are labelled `a`, `b`, `c` in order of appearance.
Fewer runs stay fewer - the split cannot invent a dancer - and the labels are positions
inside one take, not identities. Each dancer is marked by colour, shape and outline
together (all three differ), so the order survives a colour-blind read. The take's
segments also band the timeline.

The gauge is a shape measurement: stature is the sum of trunk and leg bone lengths, so
it scales with the figure, not with the pose. It stays in baseline units until the
camera baseline is given in metres; then it reads centimetres and a weight band from a
BMI prior (19-26). The band is a prior, not a measurement - the bundle has no scale
reference.

`symmetrize` re-reads the drawn rig as the mirrored average of each left/right pair;
the record is untouched. The support readout is the physical check: the lowest joint,
the contacts within 120 mm of it, the centroid and a plumb line to the floor, drawn as a
ring at the plumb foot.

Checkpoints save the controls at one moment - time, baseline, colours, the split - per
take in `localStorage("mv-checkpoints:<take_A>/<take_B>")`. Saving under an existing
name replaces it; restore jumps the timeline and re-applies the controls; a stored
payload is validated on read and refused with the field named.

## Reading a failure

| Symptom | Most likely cause | Fix |
|---|---|---|
| High median, identity stable | time pairing | clap marker, re-pair |
| High median, room residual already low | pairing or `T` direction | check clap; check a second plane |
| Identity flips | dancer correspondence | better tracks, ReID |
| Estimators disagree within a view | blur, exposure, pose model | shutter, light, RTMPose |
| Room features do not fit one `E` | single flat plane | capture a corner or use a known baseline |
| Everything high, even room error | calibration or pairing first | fix those before touching the dancer math |

Rank them in that order: pairing, then `T`, then correspondence, then landmarks. In Take 2 the
landmarks agreed within 5 px, identity never flipped, and `f` was ~720 in both views - every
cheap suspect was already innocent, and the median still read 82.3 px.

## Traps (each one cost a day)

- **Do not trust one audio envelope.** It said -5 s; the mel spectrogram said +260 s.
- **Do not pair by content on repeating routines.** Periodic motion gives a minimum every ~60-70 s.
- **Do not expect 8-point `E` translation from a single plane.** The homography explained the room
  as well as `E` did, and every decomposition scored 84-93 px on the dancer. A second plane is
  the only in-capture fix.
- **Do not chase `K` once vanishing points agree.** It was not the error source.
- **Do not raise resolution to reduce the error.** The epipolar residual is scale-equivariant:
  exactly 2x at 1080p.
- **Do not tune the dancer math to chase a green number.** Fixtures test code; real footage tests
  truth.

## Worked example - Take 2 (2026-12-18)

Right: the room reconstructed, identity was stable (0 flips in 90 instants), the estimators
agreed within ~5 px, `K` matched across views.

Missing: a sync event (pairing unverified), a second plane (translation unobservable), and a
baseline of only ~0.5 m with blurred handheld footage on one phone.

Result: 66.4 px median with the best estimator, against a 25 px gate - FAIL, recorded honestly.
A 2-minute re-capture with one clap, both phones on the main lens, a corner in frame and the
phones farther apart reopens the 3D path without any software change.

## Regenerating the screenshots

Stage captures are scratch, not source: `apps/studio/.shots/` is gitignored, so a clone
regenerates what it needs instead of carrying pixels. On any machine with the repo:

1. `pnpm install && pnpm --filter @breakfloor/studio dev` - Vite serves the studio
   (`http://127.0.0.1:5173/`).
2. Open `#multiview`, press `Take 2 bundle` (data ships in `data/multiview/`), scrub to
   the moment you want.
3. Capture the viewport at 1:1 (no device scaling) to
   `apps/studio/.shots/<YYYY-MM-DD>-<slug>.png`.

Any browser's full-size screenshot works; the saved ones were taken through the
chrome-devtools MCP (`take_screenshot` with `filePath`), which keeps the page state and
writes the file directly. A grid of stills is `ffmpeg -i <clip> -vf "select='not(mod(n\\,N))',tile=4x4" -frames:v 1 grid.jpg`,
and every diagnostic (`diag-*`, `sync-*`) is the same recipe pointed at its step.

## Where the pieces live

- `z-docs/RESEARCH-MULTIVIEW.md` - the measured record: §9 error budget, §10 capture spec, §11 direction.
- `scripts/pose_baseline.py` - the shared estimator harness (Sampson px, bootstrap CI, JSON out).
- `packages/bf/src/bf/multiview/` - bundle format, geometry (epipolar residual, triangulation, Sim(3) fit), sync.
- `apps/studio/src/engine/multiview.ts` - the widget's loader and stage math (`MV_GATE_PX`).
- `apps/studio/src/engine/mvrig.ts` - the rig stage: MediaPipe-33 mapped onto the bf 25-joint rig, two-view triangulation.
- `apps/studio/src/engine/annotations.ts` - the per-take note store (a payload is parsed or refused with the field named).
- `apps/studio/src/engine/dancers.ts` - the dancer split, gauge, symmetry, support and checkpoint store.
- `apps/studio/test/multiview.test.ts`, `test/mvrig.test.ts` and `test/dancers.test.ts` - the pinned widget tests.
- `data/multiview/` - the Take 2 bundle and the estimator baselines.
- `openspec/changes/multiview-motion-widget/` and `multiview-pose-upgrade/` - the instrument and the gate.

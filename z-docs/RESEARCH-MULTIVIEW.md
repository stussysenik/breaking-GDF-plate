# Two-view 3D from uncalibrated handheld footage

Research note, 2026-12-17 (updated 2026-12-18). Input: `/Users/s3nik/Downloads/research-footage`
(2 takes x 2 handheld iPhones, no calibration target, no mocap). Method source:
Shree Nayar, *First Principles of Computer Vision* (Structure from Motion, Uncalibrated Stereo),
lecture https://www.youtube.com/watch?v=JlOzyyhk1v0.

## 0. The short answer

Two views turn depth into a measurement instead of a prior - once three unknowns are fixed:
which frames are simultaneous (sync), each camera's intrinsics `K`, and the relative pose
`R, t` at each paired instant. Measured state on this footage:

- **Sync** is recoverable from audio only; take 2 lands at `d = -5.0 s` (EXIF agrees, profile
  best on the low percentile), take 1 stays ambiguous (weak correlation) and needs the owner's ear.
- **Intrinsics**: the room gives hundreds of usable correspondences per pair, but the
  fundamental matrix alone does not identify the focal length here (near-planar, small
  parallax, flat essential-gap curve, cheirality 13-63 %). `K` starts from the EXIF prior
  (27 mm-eq ~ 1440 px at 1920 wide) and is refined jointly with poses by bundle adjustment
  on the room, validated on reprojection error only.
- **Relative pose**: both cameras reconstruct the same static room; register the two room
  clouds (Umeyama) and read `R_AB` per paired frame. The dancer is then triangulated
  joint-by-joint with epipolar gating, and depth uncertainty is reported per joint
  (it grows as `z^2 / (f * b)`).

## 1. Terminology lock

FoCV term -> definition -> the instance in this footage.

| FoCV term | Definition (one line) | Instance here |
|---|---|---|
| feature / keypoint | a locally distinctive image point (`x`) | SIFT on room corners, window frames, ceiling lights |
| correspondence | the same scene point matched in two or more images | SIFT ratio test + RANSAC inliers, 98-499 per frame pair |
| observation matrix `W` | `2F x P` matrix of tracked point coordinates over `F` frames | room tracks per camera, dancer masked out |
| rank of `W` | 3 for a rigid scene under orthographic projection | the room is rigid; the dancer breaks it, so she is excluded from `W` |
| Tomasi-Kanade factorization | SVD of `W`, keep 3, split into motion `M` and shape `S` | the modern equivalent we run: incremental SfM + bundle adjustment |
| metric upgrade | the 4x4 `H` that turns a projective result into a metric one | room registration + `K` prior fix it |
| projective / similarity ambiguity | reconstruction defined up to a homography / up to scale | two cameras' clouds have separate scale until Umeyama; final scale comes from `subject_height_mm` |
| epipolar plane | plane through `X` and both camera centers `O1, O2` | contains the dancer joint and both phones |
| epipolar line | intersection of the epipolar plane with an image plane | where a joint seen in A must lie in B |
| epipole | image of the other camera's center | moves every frame: both cameras translate |
| fundamental matrix `F` | `x2^T F x1 = 0`, rank 2, 7 dof; `F = K2^-T E K1^-1` | estimated per frame pair and between cameras at paired instants |
| essential matrix `E` | `E = [t]x R`, 5 dof | what the `K` prior lets us recover from `F` |
| intrinsic matrix `K` | focal length, principal point, skew, distortion | EXIF prior + BA refinement; distortion unmodeled (named limit) |
| extrinsics `R, t` / camera center | the pose relating two cameras | time-varying: both phones are handheld |
| baseline | distance between the two camera centers | 0.3-2 m, changing every frame |
| triangulation | back-projecting two rays to a 3D point | each dancer joint from the paired views |
| disparity and depth | rectified case `z = f b / d` | why a small baseline hurts: depth error grows as `z^2/(f b)` |
| reprojection error | distance between a 3D point's projection and its observation | the only honest calibration metric here |
| structure from motion | joint recovery of cameras and 3D structure from correspondences | per-camera room reconstruction |
| bundle adjustment | nonlinear refinement of all cameras and points minimizing reprojection | `scipy.optimize.least_squares` over room points, `K` shared per camera |

## 2. What the footage is (measured)

| Clip | Camera | Codec | FPS | Duration | Frames | Content |
|---|---|---|---|---|---|---|
| `TAKE 1/TAKE-1-A.mov` | iPhone 15 Pro | HEVC | ~240 | 86.32 s | 20715 | low close-up, dancers |
| `TAKE 1/TAKE=1-B.MOV` | iPhone 17e | H.264 | 30 | 248.37 s | 7451 | wide room shot |
| `TAKE 2/TAKE-2-A.MOV` | iPhone 17e | H.264 | 30 | 268.43 s | 8053 | medium dancer shot |
| `TAKE 2/TAKE-2-B.mov` | iPhone 15 Pro | HEVC | 30 | 527.67 s | 15830 | handheld pan of the room |

All 1920x1080, all with audio, all of the same dance room ("Opatow Flavours" wall logo).
EXIF creation times (+0100): T1A 19:41:01, T1B 19:41:04, T2B 19:42:34, T2A 19:42:39;
T1A lens 6.765 mm f/1.78, 27 mm-equivalent. The 240 fps clip plays as slow motion but its
stored frame time is 1/240 s of real time and its audio is real time - the two agree (§3).

## 3. Sync: measured state

Only audio is shared between the two cameras. Method: log-mel (40 bands, 100-6000 Hz,
100 fps), per-15 s-window median NCC, lag scan restricted to >= 60 s overlap, 5 s peak
suppression. Convention: `d > 0` means B started `d` seconds after A; pairing `A[t] <-> B[t-d]`.

- **Take 2, near the EXIF prior**: `d = -5.0 s` gives median 0.693, p10 0.512, min -0.261;
  `d = +5.0 s` gives 0.662 / 0.440 / -0.604. EXIF says B started 5 s before A, i.e. `d = -5`.
  Accepted: `d = -5.0 s`, pending the owner's ear.
- **Take 2, unconstrained**: a family of peaks 0.725-0.734 at `+59.6, -27.1, -87.8, -14.6,
  +132.9, -34.8 s` - the music is self-similar, so audio alone cannot break the family.
- **Take 1**: best `-0.89 s` (0.123) and `+2.64 s` (0.081), both weak; EXIF suggests ~`+3`.
  Unresolved - needs a shared non-periodic event or the owner's ear.

**Decision (2026-12-18, owner): audio is the sync truth; match it first.** The order is
audio lag -> owner's ear on the stereo mix -> only then the video timeline. Never infer a
retime from how a player shows a clip: `TAKE-1-A.mov` plays as slow motion in Photos but its
stored PTS are 1/240 s real time (20715 frames = 86.32 s, audio 86.32 s), proven by the
room's 100 Hz mains flicker reading exactly 100 Hz in the file timeline (an 8x slowdown
would read 12.5 Hz), with ~0 px camera shift between frames. A 240 fps file is 8x temporal
samples: decimate for review, never upsample.
- **Boundary peaks are artifacts**: a lag whose overlap is a few seconds can score 0.76
  (this is how `+264.3 s` looked good for take 2 before the overlap constraint). Always
  gate a lag by its overlap length.
- Listening mixes (L = A, R = shifted B): `/tmp/rf/mix_t1_p2.64s.wav`,
  `/tmp/rf/mix_t1_m0.89s.wav`, `/tmp/rf/mix_t1_p3.00s.wav`, `/tmp/rf/mix_t2_m5.00s.wav`,
  `/tmp/rf/mix_t2_p5.00s.wav`, `/tmp/rf/mix_t2_p59.62s.wav`.

**Update (2026-12-18, stronger audio features - still no content lock).**

- **The +259.7 mel / +257 onset peaks for Take 2 are one artifact, not two votes**: B's audio is
  527.67 s and A's 268.42 s, difference 259.25 s - those peaks align A's start with B's end.
  What remains for Take 2: envelope `-5` and EXIF `-5` agree; motion said `-6.5`, gravity `-205`.
- **Chroma CENS NCC adds no power** (`/tmp/rf/audio_chroma.py`, overlap-normalized cosine over the
  full range): Take 2's best is 0.877 vs median 0.850 (z 3.0, 911 lags within 1 %), Take 1's best
  sits at 22 s overlap. Flat.
- **GCC-PHAT per 8 s chunk** (`/tmp/rf/sync_consistency.py`): at a true lag every chunk would
  report the same fine lag. Take 2 at `-5`: tau sd 100.6 ms, peak 0.060; at `-6.5`: sd 109.9 ms;
  Take 1 at `-0.89` / `+2.64` / `+3.00`: peaks 0.008-0.010, tau sd 138-344 ms. No candidate locks
  at waveform level - the audio has no power to confirm or reject, so the ear stays the gate.
- **Take 1 A's audio is not slow-mo-stretched** (`/tmp/rf/t1_audio_rate.py`): beat period 1.090 s
  in both T1A and T1B (an 8x stretch would read ~8.7 s). The T1 audio comparison is on a common
  time base; the disagreement is the music's, not a time-base artifact.

## 4. Intrinsics: measured state

SIFT + RANSAC `F` on consecutive frames, 960x540, 2 fps, 40 s of `TAKE-2-B.mov` and
`TAKE=1-B.MOV`:

- 79/79 usable pairs per clip; inliers median 157 (min 98) for take 2 B, 499 (min 375) for take 1 B.
- Focal search by `K^T F K` essential-gap, aggregated over all pairs: minimum at the 200 px
  search boundary at 960 wide (400 px at 1920), gap 0.003; gap at the EXIF prior is 0.005.
  No interior minimum -> `f` is not identifiable from `F` alone in this near-planar, low-parallax
  scene (the classic critical configuration).
- `recoverPose` cheirality at that `f` on the three best pairs: 13 %, 60 %, 63 % of points in
  front, median depths 27-1144 baseline units. Per-pair pose is not trustworthy.
- Decision: `K` = EXIF prior, refined only inside bundle adjustment with room points and
  Manhattan constraints (vanishing points of the orthogonal room directions). Validate by
  reprojection RMS (< 2 px target), never by the essential-gap minimum.

## 5. Pipeline

```
 A.mov ─► ingest/retime ─► sync gate ─► paired instants
 B.mov ─►               (audio + owner ear)
                              │
   static-feature matches between paired frames (SIFT, walls/windows)
                              │
   pooled E (one pose per take) ─► per-instant robust refinement ─► R_AB(t), t_AB(t), gated
                              │
   dancer 2D per view (MediaPipe/RTMPose) + cross-view identity ─► joint correspondences
                              │
   triangulation with epipolar / cheirality / angle / reprojection gates ─► 3D joints + covariance
                              │
   rig fit (25-joint, bone-length priors, temporal smoothing, flagged IK fill)
                              │
   motion-1 JSON ─► bf vision ─► trial record
```

The per-camera room SfM + Umeyama registration was the original plan for the `T_AB(t)` stage; the
2026-12-18 measurements (§9) showed the room model is not cross-camera-consistent and the direct
per-instant essential matrix is, so `T_AB(t)` now comes from static-feature matches directly.

| Stage | Tool on this machine | Output | Gate |
|---|---|---|---|
| S0 ingest | `ffmpeg`, `ffprobe` | frames + real-time timestamps (240 fps clip retimed) | frame counts match durations |
| S1 sync | `/tmp/rf/sync7.py` | `d` per take | audio profile + owner ear; refuse if ambiguous |
| S2 static geometry | OpenCV 4.12 SIFT + RANSAC `E`, `scipy.optimize.least_squares` | pooled `T_AB` + per-instant `T_AB(t)` | room-feature median residual < 5 px per instant |
| S3 relative pose | `recoverPose`, robust refinement in the tangent space of `t` | `R_AB(t), t_AB(t)` | > 90 instants kept; no instant flips > 15 deg from pooled |
| S4 dancer 2D | `mediapipe` 0.10.14 (installed), `mmpose` 1.3.2, `ultralytics` for person masks | 2D joints per view | >= 1 dancer co-visible and identified in both views |
| S5 triangulate | `cv2.triangulatePoints` | 3D joints + per-joint covariance | epipolar < 5 px, angle > 2 deg, both depths > 0, reprojection < 5 px |
| S6 rig fit | 25-joint rig, bone-length priors, savgol temporal smoothing | joint angles per frame | bone-length CV < 5 %; temporal accel within human bounds |
| S7 export | motion-1 JSON (`fps`, `subject_height_mm`, `frames` of 25 joints, `floor_points`, `camera`) | file for `bf vision` | `bf validate` accepts; alignment meta within the vision-import spec |

Scale is set by `subject_height_mm` in the rig fit (the vision-import contract), not by the
room; the room only provides relative pose.

## 6. What will not work, and why

- **Sync is the hard gate.** A 30 fps pairing error of one frame moves a dancer joint ~3 cm;
  a music-loop alias moves it meters. No 3D output while sync is ambiguous.
- **Small baseline, far room.** Depth std `~ z^2 * sigma_d / (f * b)`: at `z = 5 m`,
  `f = 1440 px`, `b = 0.5 m`, `sigma_d = 1 px` that is ~35 mm per joint - acceptable;
  at the back wall (`z = 10 m`) it is ~140 mm - the room cloud is still fine for pose
  because BA averages many points.
- **Rolling shutter and OIS** are unmodeled: per-frame pose estimation absorbs most of it,
  but a fast-moving dancer will smear by a few cm. Named limit, not silently fixed.
- **No calibration target**: radial distortion is unmodeled; the dancer near the frame edge in
  B's pan carries systematic error. First refinement if reprojection RMS > 2 px: estimate
  distortion on room lines (straight walls must stay straight).
- **Multiple dancers, no shared clock**: cross-view identity association is unsolved in
  general. Only a dancer visible and identified in both views at the paired instant is
  triangulated; the rest of the frame is IK fill and is flagged as such.
- **Take 1's close-up** may not contain the same dancer as the wide shot at all - then take 1
  yields no triangulated joints, which is the correct answer, not a failure to hide.

## 7. Commands

```bash
# footage audit
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -of compact "TAKE 2/TAKE-2-B.mov"
exiftool "TAKE 1/TAKE-1-A.mov" | grep -E 'Lens|Date'
# audio sync (16 kHz mono wavs in /tmp/rf/audio)
python3 /tmp/rf/sync7.py
# self-calibration feasibility
python3 /tmp/rf/selfcal2.py "TAKE 2/TAKE-2-B.mov" 20 60
```

## 8. The entire process, retraceable (2026-12-18)

Every step from the raw footage to a `bf vision` record, in execution order. Each step names the
tool, the command where one exists, and the gate that must pass before the next step starts.
Sections 1-7 hold the concepts; this section is the runbook. Steps marked **built** exist in the
repo today, **next** are the remaining ones in `packages/bf/src/bf/multiview/`.

**Step 0 - the FPCV corpus (knowledge, not code).**
```bash
mkdir -p /tmp/rf/fpcv && cd /tmp/rf/fpcv
curl -s https://fpcv.cs.columbia.edu/Monographs | grep -oE 'href="[^"]+\.pdf"' | sed 's/href="//;s/"//' | sort -u
# download each; then: pdftotext -layout <name>.pdf <name>.txt
```
Gate: 24 monographs as text; consult narrowly with grep, never load the corpus wholesale.

**Step 1 - footage audit.** `ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -of compact "<clip>"` and `exiftool "<clip>"`.
Baselines: the table in §2. T1A is 240 fps slow motion; its frame time is 1/240 s while its audio is real time.
Gate: frame counts match durations; a clip is retimed to real time only on evidence (PTS plus the mains-flicker
frequency), never because a player shows it slowed.

**Step 2 - audio extraction.** `ffmpeg -i "<clip>" -vn -ac 1 -ar 16000 /tmp/rf/audio/<tag>.wav`.
Gate: sample rate 16 kHz, duration matches the video.

**Step 3 - sync (built).** `packages/bf/src/bf/multiview/sync.py`: `load_wav` -> `logmel` (40 bands, 100-6000 Hz, 100 fps) -> `lag_scan` (`windowed_ncc` behind the >= 60 s overlap gate, 5 s peak suppression) -> `profile` per candidate -> `write_mix` for the owner's ear.
Convention: `d = tB0 - tA0`, pairing `A[t] <-> B[t-d]`, `d > 0` means B started later (pinned by `packages/bf/tests/test_multiview_sync.py`).
Baselines: T2 `d = -5.0 s` (median 0.693, p10 0.512, min -0.261); T1 unresolved (best 0.123).
Gate: one lag whose windows hold (high p10, no negative tail) AND the owner's ear on the stereo mix. While ambiguous: no 3D output.

**Step 4 - relative pose from static features (built as an experiment, `/tmp/rf/pooled_pose.py`, `/tmp/rf/refine_T.py`).**
Match SIFT between paired frames (walls, windows, radiator: identity guaranteed), pool every instant's matches, fit one RANSAC `E` at the EXIF prior, then refine each instant's `(R, t)` with robust least squares in the tangent space of `t` (never `[a, b, 1]`: that cannot reach a `t` with negative z, measured 2026-12-18).
Gate: room-feature median residual < 5 px per instant, no instant flipping > 15 deg from the pooled rotation. Measured: pooled `R` = 31.5 deg, `t` = [0.994, 0.016, -0.109]; 92-95 of 134 instants kept, per-instant median residual 2.75 px.

**Step 5 - room SfM as an optional refinement (was the primary route; demoted 2026-12-18).**
Per-camera SfM + cross-camera Umeyama was tried first and failed as a cross-camera source (§9). Keep it only as an optional densifier of `T_AB(t)` between paired instants; never as the source of truth.

**Step 6 - dancers: detect, track, associate (next).** `ultralytics` person boxes+masks per view per frame; track per view; 2D joints (MediaPipe baseline, RTMPose/Sapiens as upgrades); associate the same dancer across views at the paired instant (position + appearance). Multi-dancer room: association is many-to-many, never assumed one.
Gate: >= 1 dancer identified in both views; every other joint is flagged, never invented.

**Step 7 - triangulation (next).** `cv2.triangulatePoints` per joint from the two camera matrices, midpoint of the two rays, per-joint covariance `sigma_z ~ z^2 sigma_d / (f b)`.
Gate: epipolar < 5 px, triangulation angle > 2 deg, both depths > 0, reprojection < 5 px.

**Step 8 - rig transfer (next).** `packages/bf/src/bf/multiview/retarget.py` maps the 3D joints onto `packages/bf/src/bf/rig.py`'s `JOINTS`, fits `two_bone_ik`/`floor_bounded_ik`, fills occlusions with IK and flags each fill.
Gate: bone-length CV < 5 %, no unflagged fill, per-frame joint step within `bf.gates.joint_step_limit`.

**Step 9 - export and `bf vision` (next).** `motion.write` (to add; `motion.py` reads and validates only) emits motion-1 JSON (`fps`, `subject_height_mm`, `frames` of 25 joints, `floor_points`, `camera`), then `bf vision <file>.json` retargets and solves, `bf validate` checks the record.
Gate: `bf validate` accepts; the meta names capture stature, floor tilt, residual and contact count.

**Step 10 - the autoresearch loop (last, not now).** Only after Step 7's numbers exist: one scalar per stage (`sync median/p10`, `reprojection RMS`, `epipolar residual`, `cheirality %`, `bone-length CV`, `triangulated %`), one mutable surface per loop, keep/discard against the best score, and the owner gate on anything irreversible. The loop optimizes a stage; it never decides the sync by itself.

**Retrace protocol.** Every experiment appends to `JOURNAL.md` (decisions, dated) and keeps its script; a script is promoted into `packages/bf/src/bf/multiview/` only once its convention is pinned by a test in `packages/bf/tests/`. A measurement is retraced by re-running its command, never by re-deriving it from memory.

## 9. Relative pose and dancer correspondence: measured (2026-12-18)

Take 2, 1 fps frames at 960 wide, `K` = EXIF prior (f = 720 px at 960 wide), `d = -5.0 s` provisional.
Scripts in `/tmp/rf/`: `room_sfm.py`, `focal_sweep.py`, `lowtri.py`, `joint_sfm.py`, `room_epipolar_check.py`,
`instant_pose.py`, `pooled_pose.py`, `refine_T.py`, `pose_all.py`, `pose_offset.py`, `assign.py`, `sharp_check.py`,
`planarity.py`, `h_decompose.py`, `paired_T.py`, `dancer_F.py`, `full_lag_scan.py`, `gravity_sync.py`,
`pose_sync.py`, `audio_sync_full.py`, `sync_tie.py`, `assign2.py`, `manhattan_f.py`, `manhattan_f2.py`, `two_plane.py`, `lag_scan.py`, `lag_scan_fine.py`, `onset_sync.py`, plus the promoted `scripts/pose_baseline.py`.

- **Per-camera room SfM is degenerate.** 983/1045 neighbouring pairs on T2A classify
  `PLANAR_OR_PANORAMIC` (tri_angle = -1); incremental mapping at the prior gives 5 imgs / 11 pts at
  fixed f; GLOMAP at 1 fps gives 266 imgs / 398 pts (track median 3); at 5 fps 1336 imgs / 4790 pts but
  f drifts 720 -> 1106 and a few images land 1e5 out.
- **Joint SfM across both clips also fails cross-camera.** Both clips in one GLOMAP run with cross
  pairs at paired instants: 791/797 images in one model, 0.99 px rms, and a near-constant relative
  pose (52.8 deg, 8.56 units, 264 instants) - but SIFT matches between paired frames have median
  residual 419-6881 px under that pose. The 0.99 px rms was within-camera self-consistency.
- **Direct per-instant E is sound on the same matches.** 27/27 sampled instants, 9-15 RANSAC inliers,
  median residual 0.0-0.7 px, recovered rotation 20.7 / 21.0 / 38.6 / 25.0 deg at t = 30/100/170/240.
- **Pooled + refined T_AB.** Pooled E over 3648 matches: 51 % inliers, R = 31.5 deg,
  t = [0.994, 0.016, -0.109]. Per-instant robust refinement keeps 92-95 of 134 instants
  (median residual 2.75 px). Per-instant raw solutions are bimodal (~30 deg vs ~160 deg: the
  near-pure-rotation flips), which is why the pooled start matters.
- **f is still not identified.** Sweeping f = 600-1440 on per-instant poses moves the median rotation
  33.5 -> 12.8 deg smoothly with no minimum; K stays the EXIF prior per §4.
- **Dancer joints do not yet correspond across views.** Under the refined T_AB the median joint
  residual is 82 px (was 7012 under the room model). It is not the room: instants whose room residual
  is < 5 px still show ~100 px dancer cost. It is not sharpness: picking the sharpest frame within
  +-0.6 s at 5 fps moves 97.4 -> 93.6 px. Pose-shape offset search over all d finds no consistent
  alignment (flat histogram), so the most-prominent dancer in A is often a different person than in B,
  or MediaPipe's viewpoint-dependent landmarks disagree. This is the Sapiens/ReID upgrade path.
- **Assignment machinery works** (`assign.py`: per-person pose in each view, cost = median epipolar
  residual, Hungarian + margin): one person per view at 90 paired instants, cost median 100 px,
  10 under 25 px, neighbouring-instant cost correlation 0.63.
- **Estimator table, same instants, same Sampson measure, same anatomical 17 joints** (harness
  `scripts/pose_baseline.py`, bootstrap CI95 over instants, JSONs in `data/multiview/`):
  MediaPipe-33 85.0 px [66.6, 96.1] on 1557 joints; MediaPipe on the COCO-17 subset 76.8 px
  [57.6, 88.3] on 841; RTMPose 66.4 px [49.1, 82.0] on 710. The intervals overlap: RTMPose is the
  better point estimate, not a proven winner. RTMPose needed mmcv-lite 2.0.1, a meta-path stub for
  `mmcv.ops.*`, `setuptools==75.8.0` and `torch.load(weights_only=False)`; Sapiens was not needed.
- **K at 720 is validated by the room's Manhattan geometry; per-camera K is not the lever.**
  LSD lines on sampled frames, per-frame 3-family VP RANSAC, f from orthogonal pairs
  (f^2 = -(v-c).(v'-c), c = (480, 270)): T2A 715.8 px median over 26 frames (23/26 in 300-2000;
  the 8 frames whose triple passes the equal-dots test give 736.1), T2B noisy at ~60 lines/frame -
  15/38 frames give 711.7 px median while the rest lock spurious families (~260 px, rejected by the
  triple-consistency dot test). Both views read ~720 at 960 wide, matching the EXIF prior
  (`manhattan_f.py`, `manhattan_f2.py`).
- **The residual is scale-equivariant.** At 1920x1080 (f = 1440) MediaPipe reads 171.4 px and RTMPose
  129.1 px - exactly 2x the 960-wide numbers (85.0, 66.4). Resolution is not the bottleneck, and
  every number above is only comparable at the same width and f.
- **Landmark precision is not the bottleneck either.** MediaPipe vs RTMPose within one view agree
  at 4.9 px (T2A) / 5.0 px (T2B) median, so neither estimator's landmarks can explain a 66-85 px
  cross-view residual.
- **The room is planar, so the 8-point E translation is degenerate.** Pooled 3648 room matches:
  H 44.6 % inliers at 0.38 px median transfer, E 51.1 % at 0.22 px Sampson - one plane explains the
  room as well as the essential matrix. `decomposeHomographyMat` yields 4 solutions; the two
  26.9-deg ones are 5.8 deg from the E rotation, but no solution brings the dancer under 84 px
  (even instants fit, odd held out).
- **Content does not confirm the -5 s pairing.** Full-lag search: mel-spectrogram NCC peaks at
  +259.7 s (0.605) but shows no matching bodies there; the gravity-anchored head-ankle signature
  peaks at -205 s (0.43) with only 63 s overlap; motion energy peaks at -6/-7 s (0.25). Epipolar
  scan over all lags has broad 27 px minima at -124 / +160 / +254 s, none sharp. Tie sheets
  (A[t] | B[t+5] | B[t+260]) show no matching body configuration at any of them. The -5 s rests on
  the audio envelope and EXIF only; B follows multiple subjects or repeats routines, so content
  pairing stays unverified.
- **Identity is stable, so it is not the error source.** `assign2.py` (Hungarian with a 30 px
  continuity bonus, per-view nearest-centre tracks): 90 instants, cost median 100 px, margin
  > 50 px at 89/90, identity flips 0, matched-pair changes 0. The failure is landmark geometry,
  not who is who.
- **Two-plane decomposition does not break the planar degeneracy.** Plane 1: 1627 matches (44.6 %)
  at 0.38 px transfer; plane 2 on the outliers: only 188 (5.2 %) at 0.46 px. No pair of the 4x4
  homography decompositions agrees - dR >= 71 deg, dt >= 34 deg, |n1.n2| 0.33-0.58 where a
  Manhattan room demands 0. Dancer even/odd score 86.7-90.0 px for every pair (`two_plane.py`):
  the second plane is not identifiable from these matches.
- **Joint lag x T scan: no sharp unique dip.** ORB features cached over all frames; 61 lags
  -300..+300 step 10; fresh pooled E per lag (the room is static, so T is valid at any lag and the
  dancer is the discriminator). Dancer median minima at +60 (24.2 px), +50 (35.2), +140 (40.8),
  +200 (44.1), +260 (47.3), -50 (46.8) - spaced ~60-70 s, the periodic routine, not one alignment.
  E-inlier fraction oscillates 0.2-88 % with no peak (RANSAC instability). Fine scan 0..10 s: the
  provisional +5 pairing reads 121.5 px, worse than its neighbours (best +8 at 59.2)
  (`lag_scan.py`, `lag_scan_fine.py`).
- **Onset-level audio alignment is not decisive either.** 365/367 onsets; strength-weighted
  coincidence within +-80 ms: 0.142 at -5 s, 0.163 at +260 s, best +-5 s window value 0.390 at
  +257 s; chance is ~0.22 (`onset_sync.py`). Every content signal now prefers a different lag -
  envelope -5, mel +259.7, motion energy -6.5, gravity -205, onsets +257, epipolar dips every
  ~60-70 s. Pairing cannot be certified from this footage's content; it needs a capture-side
  marker.
- **Freeze positions cannot break the tie either (2026-12-18, `freeze_sync.py`).** Held poses are
  viewpoint-independent timing landmarks, so freeze runs were matched by duration between A and B:
  the best lag moves with the threshold (-77 at q5, -287 at q10, -213 at q20) because B holds far
  more often than A (q20: 19 vs 9 freezes) - the routine repeats, so held poses do too. At the
  three epipolar aliases the per-joint distribution is: -132 s 28.7 px median (45.0 % of joints
  < 25 px), +60 s 29.9 (44.9 %), +258 s 31.3 (43.2 %) - tied within noise, ~195 s apart = 3 x the
  ~65 s loop - while the provisional -5 s reads 74.0 px (20.7 %). So the content rejects -5 s and
  narrows the truth to the alias set, but only a non-repeating signal can pick the alias; the
  music is the one candidate, and mel + onsets agree there at ~+258, which is also an epipolar
  alias. Take lengths at 1 fps: A 269 s (4:29), B 528 s (8:48).
- **Correction (same day): the mel peak is not robust either.** Re-running the repo's own
  `windowed_ncc` over every 1 s lag gives a flat landscape - top -140 s at 0.709, +0 s at 0.707,
  -132 at 0.702, +258 at 0.676, +60 at 0.684 - all within 0.03. The earlier +259.7 (0.605) figure
  did not survive this normalization, so the music loops like the routine does and no content
  signal picks the alias. Sync from this footage's content is not certifiable, full stop; the
  capture-side marker is the only fix.

### Error budget (2026-12-18, all numbers at 960 wide, f = 720)

What each source costs, whether it is the bottleneck, and what would fix it. The gate is a single
number, so the table is ranked by what the evidence already rules in or out.

| Source | Measured | Verdict | Fixed by |
|---|---|---|---|
| Time pairing | unknown lag; content signals span -205..+260 s; the provisional +5 s reads 121.5 px | unresolved, can move the median by tens of px | a capture-side marker (clap) |
| T_AB translation direction | planar room: H explains it as well as E; 4 decompositions all 84-93 px on the dancer; second plane not identifiable | unresolved geometry | a second visible plane, or a known baseline |
| Dancer correspondence | 82 px median even where room residual < 5 px; identity stable | dominant measured error | better pairing first; ReID (Sapiens) after |
| Landmark precision | 4.9 / 5.0 px within view (MediaPipe vs RTMPose); estimator table 66.4-85.0 px | minor | RTMPose + bundle adjustment |
| Identity | 0 flips, margin > 50 px at 89/90 instants | not an error source | - |
| K | ~720 px in both views (Manhattan VPs) | not an error source | - |
| Resolution | scale-equivariant: exactly 2x at 1080p | not a lever | - |

The two unresolved rows share one cause: without a known pairing, the dancer is compared at
the wrong instant, and without a second plane, the relative translation is unobservable. Software
improvements (bundle adjustment, RTMPose, ReID) act on the minor rows and cannot clear the gate
until a capture supplies the two missing observables.

### Identifiability summary (first principles, 2026-12-18)

Two views of one point give 4 equations for 3 unknowns - overdetermined only if both rays come
from the same 3D point at the same instant. The four unknowns of this experiment and their state:

| Unknown | State | Evidence |
|---|---|---|
| `K` | pinned | ~720 px in both views (Manhattan VPs) |
| Spatial correspondence (who is who) | pinned | 0 identity flips, margin > 50 px at 89/90 |
| Relative pose `T_AB` | half: `R` pinned, `t` direction not | one plane fits `H` as well as `E`; 4 decompositions all 84-93 px |
| Temporal correspondence | not pinned | every content signal prefers a different lag |

Triangulation sits one step after all four. With pairing unverified, more views or better math
feed mismatched equations into a well-posed solver; with one plane, the translation direction
stays unobservable. Both are capture-side observables (a clap, a second plane), not processing
levers. Long form: `docs/reports/2026-12-18-multiview/multiview-reconstruction.tex`.

### Full rate (30 fps) does not make the lag identifiable (2026-12-18)

The 1 fps surface, above, was repeated on every frame. Take 2 full-rate take: 8053 instants, one per
A frame (100 %). Script `/tmp/rf/lag_full.py`; the full-rate take builder is `/tmp/rf/full_rate.py`.

- **Gate vs lag (Sampson median of paired dancer joints, T_AB per instant):** the curve bottoms at
  ~27.7-29.3 px only at boundary lags (s ~ 15355-15370, where few instants overlap); the coarse
  interior best is s = -7303 at 26.2 px; the provisional s = 150 (d = -5.0 s) sits at 76.9 px.
  No lag anywhere clears the 25 px gate.
- **Motion-speed correlation** peaks at s = -7898 (0.534) with a comb of 0.36-0.46 within +/-30
  frames (the music's beat period). It disagrees with the gate curve's interior best.
- **Convention control at 1 fps:** Sampson at the known s = 5 pairing is 114.0 px with neighbours
  115.4 / 113.2 px - inside the recorded 66-121 px estimator band, so the convention is right and
  the flatness is the data's, not a sign error's.
- **Verdict: 30 fps did not disambiguate the pairing.** Two independent scores prefer different
  lags, boundary minima have no support, and the alias family (~195 s apart) is the music's
  self-similarity. The lag stays a capture-side unknown - a clap or a sync slate.

### Take 1: room pose measured, pairing unresolved (2026-12-18)

Take 1, 1 fps frames (86 A / 248 B), same method as Take 2's `T_AB(t)`. Scripts `/tmp/rf/t1_room.py`,
`/tmp/rf/t1_pose_1fps.py`, `/tmp/rf/t1_lag.py`, `/tmp/rf/build_t1_bundle.py`.

- **Room `T_AB(t)` is solid:** pooled 2671 matches / 1963 inliers, rotation 70.6 deg,
  t = [-0.722, 0.195, 0.664]; per-instant refinement keeps 37/43 instants, room residual median
  1.70 px (p90 5.38). The wall geometry needs no time sync - walls do not move.
- **Dancer pairing: no credible lag.** 1 fps scan over s in [-80, 240]: best 25.2 px at the
  boundary s = +230 (190 joints), 26.5 px at s = -80 (33 joints); the interior is 100+ px.
- **Full rate, retimed, does not change that.** T1A is ~240 fps, so A was resampled to 30 fps real
  time (every 8th frame; 2590 frames vs B's 7451) before the same two-score scan
  (`/tmp/rf/t1_lag_full.py`). The gate bottoms at 24.0 px at s = 6894 (d = -229.8 s) - but that
  lag has only 557 overlapping frames, and a constant-overlap control (500 frames per lag,
  `/tmp/rf/t1_boundary_check.py`) erases the dip: a monotone 46 -> 27 px slope, best 27.4 px, no
  minimum. The 1 fps boundary best (d = -230 s) and the 30 fps best agree only because both sit
  in the shrinking-overlap region. Motion-speed correlation peaks at s = 7293 (d = -243.1 s,
  0.628) on a 5.3 s window and disagrees by ~13 s. Same honest negative as Take 2.
- **Shipped as the honest view:** `data/multiview/t1-1fps.json` - see JOURNAL 2026-12-18 "Take 1
  reaches the widget" - with `d = -0.89 s` labelled PROVISIONAL (audio NCC 0.123; +2.64 s audio
  and ~+3 s EXIF disagree).


## 10. Capture standards (2026-12-18)

One rule governs every spec below: depth error per joint is `~ z^2 * sigma_px / (f * b)` - distance
squared times pixel disagreement, divided by focal length and baseline. Every standard serves one
of those four factors.

Practical recipe for a new shoot: `z-docs/GUIDE-MULTIVIEW.md`.

| Setup | Expected per-joint error at 5 m |
|---|---|
| 0.5 m baseline, 82 px (today) | ~3 m - only "roughly where is the body" |
| 0.5 m baseline, 25 px | ~87 cm raw; ~15-30 cm after rig fit + smoothing |
| 2 m baseline, 25 px | ~22 cm raw |
| 2 m baseline, 5 px | ~4 cm raw - powermove territory |

**For future shoots**

- Cameras on opposite sides: baseline >= 2 m. The single biggest lever - error shrinks in exact
  proportion to baseline.
- Keep the dancer within ~5 m of at least two cameras - distance costs quadratically (10 m is 4x
  worse than 5 m).
- Same frame rate on every camera: 60 fps minimum, 120+ when powermoves are the target; one lone
  high-fps camera helps only itself.
- Sync every take with a clap or flash, and record audio on every camera - audio is the sync truth
  (§3).
- Bright light, fast shutter, locked focus/exposure/white balance - blur is lost pixels, and B's
  blur cost us today.
- At least 3 cameras so every joint is seen by two views even when one is blocked.
- One known-size reference in frame (tape on the floor, calibration board) and empty-room shots
  before and after, for scale and calibration.

**Event mode - Red Bull BC One or any cypher**

The cypher cannot be controlled, so only the rig is: placement, sync, settings, calibration.

- Cameras high in the stands at opposite corners of the stage, zoomed to the circle - you never
  move the dancer, you just cover the whole stage with overlapping views and wide baseline.
- 4-6 cameras instead of 3: the crowd is the occlusion source, and redundant views are the answer.
- Lock manual exposure early; event lighting is bright but changes between rounds.
- Record a calibration pass on the stage floor (grid or known stage dimensions) before and after,
  and keep the floor-plane outline - the stage is flat and its size is known.
- Powermove rounds want 120 fps on all cameras; standard rounds survive 60.
- Everything else - who dances where, when, in what light - is the environment's job, and the
  pipeline treats the dancer's position per frame, so a moving dancer in a fixed rig is fine.

**Vs BRACE-style motion**

BRACE-style 3D is a single camera and a model guessing depth, so it inherits monocular ambiguity.
Two views 2 m apart at 120 fps measure depth directly; with the specs above the plan is to beat it.
Today's footage does not - 0.5 m baseline, 30 fps paired, blur on B - which is exactly what §9's
82 px records.

**Event experience constraints - talking points (2026-12-18, owner)**

Events want everyone to have a good time; capture is a guest, never the host. Every point below is
a constraint on the rig, with the honest technical answer.

- **Dim / club lighting.** Never change the room's light for the camera. Options, in order: use what
  the stage already puts on the dancer (usually enough at the floor); near-IR illumination plus
  IR-capable cameras (invisible to the crowd); large-aperture, big-pixel sensors at 60 fps. In dim
  rounds, drop frame rate before dropping sharpness - a crisp 60 fps beats a smeared 120.
- **LED walls, strobes, flicker.** Expect banding and 100 Hz-style flicker (§3's discovery); fix it in
  post with per-frame exposure normalization, never by asking the show to change its lights.
- **Nothing strapped to dancers.** Markerless only, no suits, no markers, no phones on the body. This
  is exactly why multiview plus pose models is the path - a mocap suit is the gold standard but it
  is a costume change, and that is not acceptable on stage.
- **The show runs first.** No rig that slows a battle, blocks sightlines, or needs the cypher to pause.
  Cameras in the stands, long lenses, sync from the existing audio feed where possible.
- **Honest fidelity at events.** Event-tier 3D will always be rougher than studio-tier. The VAR must
  show uncertainty, not hide it, and the studio tier exists to give the event tier better priors.
- **The replay is part of the fun.** A fast, clear VAR display for the crowd (hawkeye-style) can add
  to the event - but only if it is instant; a slow VAR kills the vibe.

## 11. Toward a technical VAR (2026-12-18, owner direction)

- The paradigm change is a measurement layer, not another highlight reel: floor contacts per limb, support and balance, freeze/entry/exit timing, spin counts, height/amplitude, center-of-mass path, footwork tempo - objective evidence for judges and the audience.
- The VAR is advisory. Style, musicality and originality stay the judges' authority; the system surfaces numbers and their uncertainty.
- Three capture tiers, one pipeline: Tier A studio/lab (ground truth and the dataset), Tier B event rig (deployment under crowd and light), Tier C single phone (community, approximate and labelled).
- Controlled rooms make the truth; events consume it; the phone democratizes it.
- Event constraints are §10: dim light, no wearables, the show runs first, the replay must be instant.
- Tracking: `openspec/changes/multiview-motion-widget` (the instrument) and `openspec/changes/multiview-pose-upgrade` (the correspondence gate).

### The quality / latency frontier (2026-12-18)

Motion quality and real-time only fight while the capture is unconstrained. The expensive
offline steps (SfM, lag search, assignment, bundle adjustment) exist to repair missing capture
information; a calibrated, synced rig deletes them, and the per-frame cost reduces to 2D pose +
triangulation + smoothing. Measured on this machine (M1 Max, 32 GB, `torch.backends.mps` available,
CUDA absent by platform): MediaPipe pose 18.9 ms per view on real 960-wide frames (CPU),
triangulation of 17 joints 0.28 ms, smoothing 0.001 ms - 2 views sequential is 38.0 ms/frame
(26.3 fps against a 33.3 ms budget), and pose dominates and is per-view independent, so running
views in parallel over the 10 cores is the lever. Real-time needs no GPU.
Reproduce with `scripts/realtime_budget.py <frames_dir>`.

- **One instrument, two tiers.** The real-time tier is the measured pipeline's degenerate case
  (fixed `T`, known lag, tracked identity), not a different system; the same gate judges both,
  and the live tier labels itself approximate until the gate certifies it.
- **Pursue quality first, compress second.** Quality is bounded by physics and capture, not
  compute; real-time is then achieved by deleting what calibration makes unnecessary, never by
  degrading the measurement.
- **AIST++ is on disk** (`assets/datasets/AIST++/keypoints3d.zip`, 836M, 2818 files): COCO-17 3D
  dance keypoints without videos or camera parameters - it validates rig fitting, smoothing and
  joint limits against real dance motion; triangulation validation would need the AIST++ cameras
  and videos, which this zip does not contain.
- **Colab T4 stays optional.** A 16 GB T4 is for batched inference or small fine-tunes, not the
  loop; after the VM experience it is a batch tool only.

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
T1A lens 6.765 mm f/1.78, 27 mm-equivalent. The 240 fps clip is a slow-motion capture:
its frame time is 1/240 s of real time, while the audio is real time.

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
- **Boundary peaks are artifacts**: a lag whose overlap is a few seconds can score 0.76
  (this is how `+264.3 s` looked good for take 2 before the overlap constraint). Always
  gate a lag by its overlap length.
- Listening mixes (L = A, R = shifted B): `/tmp/rf/mix_t1_p2.64s.wav`,
  `/tmp/rf/mix_t1_m0.89s.wav`, `/tmp/rf/mix_t2_m5.00s.wav`, `/tmp/rf/mix_t2_p5.00s.wav`,
  `/tmp/rf/mix_t2_p59.62s.wav`.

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
   per-camera room SfM (SIFT, dancer masked, PnP + BA) ─► pose_A(t), pose_B(t), K_A, K_B
                              │
   cross-camera room registration (Umeyama) ─► relative pose R_AB(t), t_AB(t)
                              │
   dancer 2D per view (MediaPipe/RTMPose) + cross-view identity ─► joint correspondences
                              │
   triangulation with epipolar / cheirality / angle / reprojection gates ─► 3D joints + covariance
                              │
   rig fit (25-joint, bone-length priors, temporal smoothing, flagged IK fill)
                              │
   motion-1 JSON ─► bf vision ─► trial record
```

| Stage | Tool on this machine | Output | Gate |
|---|---|---|---|
| S0 ingest | `ffmpeg`, `ffprobe` | frames + real-time timestamps (240 fps clip retimed) | frame counts match durations |
| S1 sync | `/tmp/rf/sync7.py` | `d` per take | audio profile + owner ear; refuse if ambiguous |
| S2 room SfM | OpenCV 4.12 SIFT/PnP/`recoverPose`, `scipy.optimize.least_squares` | per-camera poses, sparse room cloud, `K` | median reprojection < 2 px; >= 200 points; tracks >= 20 frames |
| S3 cross-camera | Umeyama + RANSAC on room points | `R_AB, t_AB` per instant | inlier ratio >= 0.8; epipolar median < 2 px |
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

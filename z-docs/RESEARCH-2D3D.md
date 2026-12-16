# Realism, measured — the 2D → 3D pipeline

Research note, 2026-12-07. Supersedes the inference in `z-docs/DIRECTIONS.md` §1A
about *why* lifted breaking poses look wrong. Every number below was produced on
this machine in this session; the commands are at the end.

---

## 0. The answer, in one page

The poses look wrong because **the body being fitted is not human-shaped, and
its depth is invented**. Those are two separate faults and they compound:

1. **The rig's torso is 27 % short, its shoulders 21 % narrow, its hips 43 %
   narrow, its feet 32 % short** relative to standard anthropometry. BRACE's 2D
   keypoints, measured scale-free across 55 segments, are anthropometric
   (torso/thigh median **1.24** vs the human **1.18**; the rig says **0.86**).
   The data is right and the model is wrong. A rigid 370 mm spine cannot project
   a 504 mm human torso except at **42.8° of pitch**, so the fit must either
   shrink the dancer by ~27 % or manufacture that pitch as depth.
2. **The lifter assigns depth per bone with a greedy sign rule and no temporal
   prior.** With perfect pixels, a perfect level camera and a scale correct to
   1 %, the depth's front/back order survives only **41–77 %** of the time —
   near a coin flip — and root-aligned 3D error is **5–21 % of stature**.

Two things that were assumed to be the main cause are measurable and are **not**:

- The orthographic "camera wall" (pitch ignored) costs **+6 %** MPJPE going from
  0° to 30° elevation at a 4 m camera, and **+8 mm** for 10 % pan+zoom. Real, but
  second-order next to items 1–2.
- Scale estimation is **within 1 %** on synthetic data. It is not the problem on
  clean pixels; on BRACE it is unidentifiable and prior-pinned, which is a
  different (and smaller) problem.

The third fault is downstream: the lift has no contact or ballistic model, so
its floor is `min(z)` over the clip and 95–98 % of BRACE frames come out
airborne. That is why the *force* panel is nonsense even where the *pose* is not.

---

## 1. What “looks wrong” decomposes into

A rendered trial can be wrong in five independent places. Each has its own
instrument; conflating them is how a project spends a month tuning the camera
when the skeleton is the bug.

| # | Question | Instrument | Status |
|---|---|---|---|
| Q1 | Is the model body the right shape? | bone-length ratios vs anthropometry, and scale-free ratios in the data | **fails** (§2.2) |
| Q2 | Is the depth right? | exact-GT reprojection bench (`bf liftbench`) | **fails, ~coin flip** (§2.1, §2.3) |
| Q3 | Is the camera/scale right? | admissible-scale bound, synthetic camera sweep | scale ok on clean data, wrong model on BRACE (§2.4) |
| Q4 | Are the dynamics physical? | contacts, flight, Gate 1, `dcop_err` | known-bad, already gated (§2.6) |
| Q5 | Does it read as a body? | perceptual A/B, not a metric | unmeasured (§5, Tier 3) |

---

## 2. Measurements

### 2.1 Exact-ground-truth bench (new)

`packages/bf/src/bf/liftbench.py` and `bf liftbench`:

- take a body whose 3D pose is known (authored move or a `motion-1` file),
- project it through a stated pinhole (`bf.solve`'s own `K, R, t` convention),
- hide the 11 joints a COCO-17 detector cannot report (heels, toes, spine,
  chest, neck, clavicles),
- run `bf.lift`, then compare **3D** root-aligned.

Setup: Windmill / Flare / Airflare / Six-step / Chair / Toprock; 9.0 m camera,
f = 1400 px, 1920×1080, **elevation 0°**, **perfect pixels**, scale estimated by
the lift itself.

| Move | MPJPE | % stature | worst joint | depth MAE | depth sign | jitter | bone |
|---|---:|---:|---:|---:|---:|---:|---:|
| Toprock | 209.0 mm | 11.9 % | 561 mm | 80 mm | 0.65 | 1.41× | 0.8 mm |
| Six-step | 392.8 mm | 22.4 % | 867 mm | 176 mm | 0.59 | 25.2× | 14.3 mm |
| Chair freeze | 314.4 mm | 18.0 % | 714 mm | 175 mm | 0.58 | 6.30× | 6.5 mm |
| Windmill | 480.0 mm | 27.4 % | 1127 mm | 229 mm | 0.50 | 2.51× | 9.6 mm |
| Flare | 507.6 mm | 29.0 % | 1024 mm | 227 mm | 0.53 | 4.85× | 9.5 mm |
| Airflare | 495.0 mm | 28.3 % | 1149 mm | 190 mm | 0.57 | 5.74× | 9.5 mm |

Control experiments on the same pixels:

| Change | Toprock MPJPE | Windmill MPJPE | Windmill depth sign |
|---|---:|---:|---:|
| estimate scale (1.005× / 1.008× truth) | 209.0 | 480.0 | 0.50 |
| **force the true scale** | 210.6 | 479.6 | 0.50 |
| camera 0° → 30° at 4 m | — | 477.2 → 507.5 (+6.3 %) | 0.53 → 0.44 |
| 10 % pan + zoom, static camera assumed | — | 488.2 (+8 mm) | 0.53 |

So: forcing the right scale does not help; the camera model costs single-digit
percent; the depth assignment is the whole error. The `jitter` column (worst
one-frame step of the prediction ÷ that of the truth) reaching **25×** is the
same defect seen from the time axis: the `±dy` branch flips and the limb snaps.

**The metric that matters for “realistic” is not reprojection.** The lift's
reprojection error is ~0 by construction (it pins observed joints and enforces
bone lengths). That is exactly why the existing test suite passes 3D-wrong
poses.

### 2.2 The model body is not human-shaped

Model (`packages/bf/src/bf/rig.py`, `SEG`, at `height_mm = 1750`) against
Drillis & Contini / Winter standard fractions of stature:

| Segment | Rig | Anthropometric | Error |
|---|---:|---:|---:|
| pelvis → shoulder | 370 mm (0.211 H) | 504 mm (0.288 H) | **−26.6 %** |
| pelvis → head centre | 520 mm (0.297 H) | 709 mm (0.405 H) | **−26.6 %** |
| biacromial (shoulder width) | 360 mm | 453 mm | **−20.6 %** |
| bitrochanteric (hip width) | 190 mm | 334 mm | **−43.2 %** |
| thigh | 430 mm | 429 mm | +0.2 % |
| shank | 410 mm | 430 mm | −4.7 % |
| upper arm | 300 mm | 326 mm | −7.9 % |
| forearm | 260 mm | 256 mm | +1.7 % |
| foot length (heel→toe) | 180 mm | 266 mm | **−32.3 %** |
| head centre height, standing | 1520 mm | ≈1636 mm | **−7.1 %** |

The legs are right; the trunk, shoulders, pelvis and feet are not. Note also that
`height_mm = 1750` puts the neutral head centre at 1520 mm, so the parameter
named “stature” is ~7 % larger than the body it produces.

This is not a taste question, because the data disagrees with the rig at the same
time. Using only ratios — which are invariant to zoom, distance and a single
unknown scale — over **55 BRACE segments** (≥ 400 frames, `brace_2013`):

| Ratio | Observed 2D (range / median) | Human | Rig |
|---|---|---:|---:|
| pelvis→shoulder ÷ hip→knee | 1.10 – 1.43 / **1.24** | 1.18 | **0.86** |
| pelvis→head ÷ hip→knee | 1.23 – 1.82 / **1.55** | 1.65 | **1.21** |

The dancers are anthropometric. The rig is not. No lifter can satisfy both, so
the residual is spent on scale and depth: the geometric upper bound on scale for
BRACE puts the resulting body at **0.22–0.63×** the assumed stature, and
`estimate_scale`'s 0.5× stature floor is what stops it shrinking further. The
stumpy silhouette in the workbench screenshot is the same fact, seen directly.

Required pitch to fit a 504 mm torso into a 370 mm bone: `acos(370/504) = 42.8°`.
That is the “weird” crouch/lean the poses show even when the dancer is upright.

### 2.3 The depth is a coin flip, by construction

For a parent at `p`, observed child direction `(dx, dz)` in the image plane and
bone length `L`, the only depth that keeps the bone exact is

```
d² = L² − (dx² + dz²)
```

Two roots, `±d`, mirror images about the plane through the parent parallel to the
image plane. `lift._place_tree` chooses the sign by comparing the previous
frame's *signed* depth offset, which has three consequences:

- Near `dx² + dz² ≈ L²` (a limb pointing at the camera) `∂d/∂r → ∞`, so one
  pixel of noise becomes hundreds of millimetres. That is the 684–1235 mm
  single-frame snaps.
- A limb legitimately crossing the image plane must change sign; the continuity
  rule forbids it, so the body cannot rotate through the camera plane. Measured
  sign agreement 0.50 on Windmill is the limit of this scheme, not a tuning
  problem.
- Once `_project` pins `x, z` and enforces lengths, nothing constrains `y` except
  the tree pass. There is no prior, no smoothness, no contact. Depth is whatever
  the branch choice produced.

A per-bone stateless rule cannot be repaired with a better heuristic; the sign is
a *global* choice over the trajectory, decided by a cost that includes motion
plausibility, contact and camera consistency.

### 2.4 Scale and silent clamping

`estimate_scale` uses a 0.9 quantile of pixel-bone ratios, which can return a
scale **above** the rigid-body bound. On the two BRACE bench segments the lift
chose **1.81 mm/px** (bound ≤ 0.65) and **1.38 mm/px** (bound ≤ 0.35), and
`_place_tree` then pulled **336** and **352** bone-frames in toward the parent,
discarding the observation without reporting it in the score. `LiftResult.clamped`
exists but `bf.bench` never prints or penalizes it.

Across 55 segments the admissible scale ranges **0.35–1.02 mm/px** — roughly 3×
within one shard. Some of that is 2D inconsistency, some is real broadcast zoom.
Either way a **single global scale per segment is the wrong model**; scale is a
function of time.

### 2.5 The test that should have caught this

`test_lift_recovers_a_projected_pose` builds pixels as

```python
pixels = np.stack([true[:, :, 0] / s + 500.0, -(true[:, :, 2] / s) + 400.0], axis=2)
```

That is the `x` and `z` of the ground truth and **none of its `y`**. The test then
asserts reprojection < 1e-6 and bone error < 2 mm — both tautologies of the
algorithm — and never compares the recovered 3D to `true`. It is a 2D test
wearing a 3D name. `bf liftbench` now supplies the missing assertion.

### 2.6 What is already honest (keep it)

96 tests pass; Gate 1 uses the dynamic CoP; the articulated MJCF, bounded IK and
the 3D shear split exist; `motion-1` carries provenance and licence; `bf vision`
refuses instead of inventing. None of that is invalidated by this note — it is
the *input* to that machinery that is wrong.

---

## 3. The correct formulation

Replace “resolve depth per bone” with a single trajectory optimization.

**Observation model.** For camera `c` with intrinsics `K_c`, rotation `R_c` and
centre `t_c`, joint `j` at frame `t`:

```
π(X_j(t)) = K_c [ (R_c (X_j(t) − t_c))_xy / −(R_c (X_j(t) − t_c))_z ]    (pixels)
```

For a moving broadcast camera the extrinsics are per-frame: `R_c(t), t_c(t)`, and
zoom is `f(t)`. Pitch/roll are what the current code silently assumes away.

**Unknowns.** `X(t) ∈ R^{25×3}` per frame; camera `f(t)`, `R_c(t)`, `t_c(t)`
(smooth, low-dimensional); optionally per-subject `L` (bone lengths).

**Residuals.**

```
r_reproj  = ρ( ||π(X_j(t)) − x_j(t)|| / σ_px )            observed joints only
r_bone    = ( ||X_b(t) − X_a(t)|| − L_ab ) / σ_bone       exact anatomy
r_accel   = || X_j(t+1) − 2X_j(t) + X_j(t−1) || / σ_a     second difference
r_contact = ( z_surface(X_j,t) ) / σ_z ,  and ||v_xy|| / σ_slip   during contact
r_floor   = max(0, −z_surface(X_j,t)) / σ_z               no penetration
r_limits  = hinge / hip-cone violations as hinge penalties
```

Notes that matter:

- **Second** difference, not first: a first-difference prior is minimized by a
  body that does not move, and will quietly freeze the dance to lower its cost.
- Contacts are half the information. A hand on the deck is a 3D point with
  `z = 0` and zero horizontal velocity; that is worth more than 20 bones.
- The floor must be fitted **jointly** with camera pitch, not after, or a tilted
  floor rotates every horizontal force.
- Solve with a robust loss (Huber/soft-L1) and initialize from a learned prior.
  Damped Gauss–Newton on the residual stack is enough; the MJCF already provides
  `mj_jacSite` if the state is `qpos` instead of joint positions.
- **Identifiability is the honest headline.** One view cannot recover absolute
  depth; it can recover a body *consistent* with the pixels and a prior. Any
  claim of “correct 3D from one camera” is a claim about the prior. State that on
  every screen that shows `source: vision`.

**Two stages, never conflated.**

1. **Prior (learned).** `MotionAGFormer` / `MotionBERT` on COCO-17 → H36M-17 over
   81–243-frame windows gives root-relative 3D and resolves the branch. Weights
   are licence-gated; interface behind an explicit checkpoint check, and refuse
   cleanly when absent (the `GVHMR` pattern already in `bf vision`).
2. **Projection (physical).** The optimization above, with the camera, the floor,
   the contacts and the articulated body. This is where “looks realistic” is won:
   a pose that violates the floor, snaps at a plant or floats in flight reads as
   wrong regardless of its reprojection.

**Skeleton.** Do not keep the 25-joint rigid-trunk rig as the fitting target.
`bf/mjcf.py` already builds a 22-capsule humanoid with joint stops; give it
anthropometric segment lengths and fit `qpos`. Rendering that body *is* the
volumetric mannequin the workbench wants, so this removes a duplicate model
rather than adding one.

---

## 4. Benchmark hierarchy

A benchmark is only worth its name if it can fail. Tiers, in order of evidential
strength for the question “is the 3D right?”:

### Tier 0 — synthetic reprojection (exact GT, no licence, runs in seconds)

`bf liftbench`. Known 3D → stated camera → pixels → lift → MPJPE.

Acceptance (root-aligned, per move, 4 px noise, 20 % dropout, cameras 0–30°):

| Metric | Target | Current |
|---|---:|---:|
| MPJPE | ≤ 3 % stature (≤ 52 mm) | 5.3–20.5 % |
| worst joint | ≤ 10 % stature | 28–82 % |
| depth sign agreement | ≥ 0.95 | 0.41–0.77 |
| jitter ratio | ≤ 1.5× | up to 45× |
| bone error | ≤ 2 mm | up to 14 mm |
| reprojection | ≤ 2 px | ~0 (tautology, not evidence) |

Limit: authored moves are not real dance. Tier 0 proves the *geometry*, nothing
about humans.

### Tier 1 — real 3D ground truth (the only real accuracy test)

`AIST++` break clips (multi-view triangulated, 60 fps) and `CMU-85` BVH, through
`motion-1`. Licence-tagged, never baked into `apps/web`.

| Metric | Target |
|---|---:|
| MPJPE, root-relative | ≤ 5 % stature |
| MPJPE, world after floor align | ≤ 8 % stature |
| per-limb error | no limb > 12 % |
| bone-length drift after retarget | ≤ 2 mm |
| contact-frame foot/hand slip | ≤ 10 mm/frame |
| physics residual (ΣF, ΣM) | ≤ 2 % |

Limit: not breaking-specific in the way BRACE is; AIST++ break is the closest
public set.

### Tier 2 — BRACE (no 3D, ever)

BRACE can *never* validate depth. It can validate everything downstream:

- reprojection within detector noise (not 0 — the lift should not be able to pin
  an outlier),
- bone-length deviation ≤ 2 mm,
- admissible-scale bound vs the scale used; `clamped` must be 0 and reported,
- jerk/acceleration percentiles vs the observed 2D (motion energy preserved),
- contact intervals: zero-slip during contact, no penetration, ≤ 2 % unsupported,
- ballistic residual in flight, `dcop_err` and Gate 1.

The current `J = 21.908` is not this. It is a weighted sum whose largest terms
(`snap`, `unsupported`) are minimized by freezing and smoothing the motion, and
whose first term (`bone`) is 11 mm — the lift is already outside its own 2 mm
gate before the solver starts.

### Tier 3 — perceptual A/B (the actual objective)

“Looks realistic” is a human judgement; a metric is a proxy. Protocol: 2AFC, 30
clips, ≥ 10 experienced breakers, real vs reconstructed at matched camera, forced
choice, report proportion correct with a binomial CI. Target: reconstructions are
identified as synthetic ≤ 60 % of the time (i.e. near chance). If a panel cannot
be run, say the claim is unverified rather than substituting a score.

---

## 5. The autoresearch loop

Karpathy's `autoresearch` is a constrained hill climb: a fixed harness
(`prepare.py`) the agent may not touch, one editable file (`train.py`), a
`program.md` of rules, a `results.tsv` ledger, a keep/revert rule, and a fixed
per-run budget. Applied here:

| Role | This repo |
|---|---|
| `prepare.py` (immutable) | `bf/liftbench.py`, `bf/bench.py`, the split files, the metric code |
| `train.py` (editable) | `bf/lift.py` (or a replacement module) — the agent's sandbox |
| `program.md` | `z-docs/RESEARCH-2D3D.md` §5 + the acceptance table |
| `results.tsv` | `data/liftbench/results.tsv` (append-only) |
| run command | `python3.12 -m bf liftbench --motion <dev clip> …` + `bf brace bench` |

**Rules that make it honest.**

1. **Split by video id, never by segment.** Segments of one BRACE video share
   camera, dancer, lighting and background. A segment-level split leaks; the
   agent will memorize the video. Dev = 3 videos, test = the rest, test opened
   only for promotion.
2. **Three seeds, paired comparison.** Noise and dropout change the score by
   percent. Promote only when a paired bootstrap 95 % CI of the improvement
   excludes zero on the dev set. A 0.3 % win is not a win.
3. **Primary metric, hard guardrails.** Primary: MPJPE on Tier 0. Guardrails that
   may not regress: depth sign, jitter ratio *lower bound* (motion must not be
   smoothed away), clamped count, bone error, contact slip. This is how you stop
   the loop from winning by freezing the dancer.
4. **Fixed budget.** One run ≤ 10 min wall clock; crash or timeout = failure row,
   no retry loop. The harness owns the budget, like `prepare.py` owns 5 minutes.
5. **Ledger every run.** `commit, dev_mpjpe, dev_pct, depth_sign, jitter, bone,
   clamped, seed, config_hash, wall_s, status, note`. Revert on no-improvement;
   the git history is the memory of what was tried.
6. **Test only at promotion.** Any use of the test set to choose a change turns
   it into a dev set. Report the final number once.
7. **Anti-gaming list** (each of these raises the current `J` without making the
   motion more real): shrinking the body (scale floor), freezing the motion
   (jitter guardrail), smoothing the spikes (jitter *lower* bound), dropping
   observed joints (reprojection on observed set + joint coverage), predicting
   the prior mean (per-limb error), and tuning to the synthetic camera (Tier 1).
8. **The loop changes the lifter, not the question.** The agent may not edit the
   bench, the split, the metric or the acceptance table. If the metric is wrong,
   a human edits it and re-baselines everything.

**What to let the agent search.** Camera parameterization (static vs per-frame
`f(t)`, pitch), residual weights, the depth-initialization scheme (learned prior
vs multi-hypothesis), the optimizer (Gauss–Newton vs `mj_jacSite` QP), contact
detection thresholds. **What not to search:** the skeleton's segment lengths —
those are a measurement, fixed once from anthropometry (§2.2), not a knob.

---

## 6. Phased plan and acceptance

**P0 — Make the body human. DONE 2026-12-07, one acceptance failed.**
`rig.SEG` is now `SEG_FRACTION` × `BASE_HEIGHT_MM`: Drillis & Contini /
Winter fractions, `height_mm` = stature top-of-head. Measured at 1750 mm:
pelvis→shoulder 504 (was 370), pelvis→head 708.8 (was 520), biacromial 453.2
(was 360), bitrochanteric 334.2 (was 190), foot 266 (was 180), shank 430.5
(was 410), upper arm 325.5 (was 300). Every ratio in §2.2 is exact by
construction and scales linearly at 150/205 cm. The authored fixtures moved
with it: `_WINDMILL_SPIN` re-baked, Drop's last-but-one pelvis lowered 30 mm to
keep its hand plant reachable, all deck-foot targets read `SEG["foot_height"]`
instead of a copied 90.

Measured acceptance:

| Claim | Verdict |
|---|---|
| ratios within 5 % at 150/175/205 cm | PASS — exact at 1750, linear in height |
| all tests pass | PASS — 101 passed |
| Tier 0 MPJPE drops ≥ 8 points | **FAIL — 12.23 → 14.94 %** (+2.7, same bench, 1200 sweeps each) |
| neutral pose reads as a person | UNVERIFIED — owner's eye, not self-graded |

The prediction was wrong, and the reason is structural: a longer trunk and
limbs give the per-bone `±dy` rule more depth to lose, so the same broken sign
choice costs more millimetres. Depth-sign agreement spans 0.41–0.77, `clamped`
is 5,706 of 76,224 bone-frames (7.5 %), bone error reaches 13.5 mm and
reprojection up to 161.6 mm on perfect pixels — the Huber pin drops a joint
instead of pinning it. P1 is now the only path to a better number; the skeleton
fix cannot buy one.

**P1 — Replace the lift.** Pinhole rays, per-frame camera and zoom, second-
difference prior, robust reprojection, joint solve; branch resolved by the
trajectory cost, not per bone. Acceptance: Tier 0 targets in §4 at 4 px noise and
20 % dropout; `clamped = 0` everywhere; no frame with a > 150 mm single-joint
step on a 30 fps clip.

**P2 — Contacts and flight.** Contact intervals from the optimization (not
`min(z)`), zero-slip, non-penetration, ballistic flight; floor and camera pitch
fitted jointly. Acceptance: Tier 2 unsupported ≤ 2 % on real clips; `dcop_err`
inside the support polygon on loaded frames; Gate 1 truthful.

**P3 — Learned prior.** Add the temporal lifter behind a checkpoint check.
Acceptance: Tier 1 targets; refusal path still clean when weights are absent;
licence tags travel.

**P4 — Perception and legibility.** Mid-graphite mannequin with a chest/facing
marker, 3D reaction arrows, and the Tier 3 panel. Acceptance: ≤ 60 % synthetic
identification; no claim of realism before the panel runs.

**Stop doing.** Hand-tuning `moves.py` splines to chase a PASS; reporting
`cop_err` (convex mean) as evidence of balance; treating reprojection error as
evidence of 3D accuracy; adding a renderer before the skeleton is right.

---

## 7. Decisions needed

1. **Fit target: 25-joint rig or MJCF `qpos`?** Recommendation: `qpos` — it is
   already built, has stops, and is the body the renderer wants. The 25-joint
   array stays as the export contract.
2. **Where do anthropometric lengths come from?** Fixed table (reproducible) or
   per-subject fit (accurate, needs stature + a clean clip)? Recommendation:
   fixed table first, per-subject as P1.5.
3. **Do we have AIST++ / CMU-85 locally, and under what licence?** Tier 1 cannot
   run without them; without Tier 1 the loop can only optimize synthetic geometry.
4. **Is a breaker panel available for Tier 3?** If not, realism stays a stated
   unknown.
5. **What does `height_mm` mean?** RESOLVED 2026-12-07: top of head, and the rig
   is built from stature fractions, so `height_mm = 1750` puts the head centre at
   708.75 mm above the pelvis (1636 mm above the deck when standing).

---

## 8. Reproduce

```sh
PYTHONPATH=packages/bf/src python3.12 -m pytest packages/bf/tests -q          # 101 tests
PYTHONPATH=packages/bf/src python3.12 -m bf brace bench \
  /Users/s3nik/Desktop/breaking-lab/data/keypoints/brace_2013.parquet --spike 5

# exact-GT geometry: same moves, four cameras
PYTHONPATH=packages/bf/src python3.12 -m bf liftbench \
  --moves Toprock,Six-step,Chair-freeze,Windmill,Flare,Airflare \
  --elevation 0,10,20,30 --json
```

The BRACE path is a development oracle under `S-Lab 1.0`; nothing derived from it
ships in `apps/web`.

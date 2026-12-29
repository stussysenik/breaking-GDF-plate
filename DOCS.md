# DOCS — developer's board

## Active
- **Modeler stage, timeline precision & sequential clip-gap specs** (2026-12-29, `openspec/changes/{stage-pro-animation-display,timeline-precision-ui,sequential-clip-append-and-gaps}/`): three spec-driven changes written against visual and workflow defects in `apps/studio`: unified single-rig stage display + soft shadow-mapped ground shadow + depth-tested ghosts + clean telemetry defaults; pixel-aligned inset timeline rail + separated Clip/Gap Motion track vs Keyframes dope sheet + viewer scrubber cleanup; first-class clip instances (`SequenceClip`), clean frame-0 append on blank starters, continuous multi-clip playback, and selectable/resizable/closable transition gaps (`SequenceGap`).
- **Modeler motion + PS2 REA resources** (2026-12-28): `/modeler` now loads and plays motion-1/clip-1 files (Load motion/clip, Open record, Load track, beat snap from local `beatmap-1`), `clip-1` validates/converts to playable records (`clips.ts`), and `bf ps2set` walks real `.SET` chunks (BENNYB 400 clips/durations/offsets, evidence strings, honest empty tracks). OpenSpecs remain open where noted below (no `.SET` key decode yet; UI cleanup and sidecar persistence partial).
- **Modeler future specs** (2026-12-28, `openspec/changes/modeler-{physics-authoring,beat-sync-dsp,motion-intake}/`): three spec-driven changes written: `/solve` authoring readout + `/modeler` physics strip + gate invalidation; local beat-map DSP + quantize/time-warp + beat-anchored pose markers + sidecar; `clip-1` + `bf ps2set` + reverse-fidelity replay + dead/duplicate control cleanup.
- **B-Boy PS2 full RE foundation** (2026-12-28, `openspec/changes/ps2-bboy-full-re-foundation/`): ISO verified (`assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip` sha256 `0337…b41a`, ISO 3,155,427,328 bytes, `SLUS_217.61` 3,657,712 bytes). Notebook `docs/re/bboy-ps2/` created (inventory, 7 subsystem notes, animation-first deep dive, modeler mapping, handoff). REA MCP opened SLUS (MIPS ELF) but Ghidra/Hopper/IDA could not analyze PS2 MIPS variant; evidence is strings/xxd/hdiutil. Next: `modeler-keyframe-authoring` spec, then `ps2-bboy-animation-deep-dive`.
- **Multiview side view + legible skeleton** (2026-12-18): the 3D rig reads as scattered dots because bones paint in `#e6e6e6` on a white canvas; the stage has no side elevation to read depth from. Owner: "put a sideview next to it! and also for the 3D rig give us like a skeleton to connect the dots and limbs"
  - [x] dark rig default + thicker bones + head ring in the 3D canvas (`MultiviewStage.vue`)
  - [x] side elevation figure beside the isometric sketch (shared projector in `mvrig.ts`)
  - [x] tests for the projector (`apps/studio/test/mvrig.test.ts`)
  - [x] gates + screenshots
  - [x] record: tick boxes, `JOURNAL.md` entry
- **Multiview full-rate playback** (2026-12-18): the stage only played the 1 fps bundle, so a 268 s take is 134 poses and playback skips. Wiring the shipped 30 fps take (`data/multiview/t2-full.take.npz`, 8053 frames) into the same stage, with the difference shown as a density readout and two screenshots
  - [x] npz reader (`apps/studio/src/engine/npz.ts`)
  - [x] take → bundle, Sampson residuals (`apps/studio/src/engine/take.ts`)
  - [x] stage source button + density readout (`MultiviewStage.vue`)
  - [x] tests (`apps/studio/test/take.test.ts`)
  - [x] gates + 1 fps vs 30 fps screenshots
- The rig is **anthropometric** (P0, 2026-12-07): `rig.SEG` is `SEG_FRACTION` × `BASE_HEIGHT_MM` from Drillis & Contini / Winter, `height_mm` is stature top-of-head. At 1750 mm: pelvis→shoulder 504 (was 370), pelvis→head 708.8 (was 520), biacromial 453.2 (was 360), bitrochanteric 334.2 (was 190), foot 266 (was 180), shank 430.5 (was 410), upper arm 325.5 (was 300). The old rig was not a body: its torso/thigh ratio was 0.86 against 1.18 for a human and 1.24 measured on BRACE
- P0's price, measured on the same bench and the same 1200 sweeps: Tier 0 MPJPE **12.23 → 14.94 %** of stature, so a correct skeleton costs **+2.7 points** and the plan's predicted ≥ 8-point drop did not happen. Depth-sign agreement **0.41–0.77**, `clamped` **5,706 / 76,224** bone-frames (7.5 %), bone error **13.5 mm**, reprojection up to **161.6 mm** on perfect pixels (Windmill, Flare: the Huber pin drops joints rather than pinning them). The skeleton is now right and the lifter is now the whole error: P1 is the only lever
- On BRACE 2013 the lift now scores **J 23.293** (21.908 before P0, 18.908 before the honest hip gate), all three segments FAIL: **95 %** unsupported frames (502/527, 990/1012, 698/725) and **851–1362 mm** snaps are the depth-and-floor fault, not the body. The scale the lifter picks is above the strict rigid-body bound on **212/212** segments (median 1.88×, powermove 2.15×, max 17.81×), so bone clamping on BRACE is structural
- `bf.lift`'s position-based pass needs 1200 sweeps on this skeleton (400 left 186 mm of unpinned observation on Six-step; 1200 leaves 9.5 mm; the tier-0 MPJPE is unchanged by it, so this is convergence, not accuracy)
- Fixtures that encode the body moved in the same change: `_WINDMILL_SPIN` re-baked from the built motion (mu 0.91), Drop's 0.75 key pelvis 410 → 380 to keep its hand plant inside arm reach, every deck-foot target now `SEG["foot_height"]` instead of a copied 90. The Windmill hand now lands at y = −445 mm: inside the 904 mm deck, 60 mm outside the outermost load cell (385 mm), so `cop_err` reads the deck's edge inset instead of 0.15 mm — a deck-model limit, reported in the test
- `apps/web/records.json` is rebaked for the new body (8 records): Toprock PASS; Drop 0.20, Six-step 0.35, Chair 0.30, Windmill 0.60, Flare 0.68, Airflare 1.34, combo 1.34 BW peak, all FAIL. Airflare's peak doubled from 0.53 BW because the longer trunk swings the COM further per frame
- The lift now has an exact-ground-truth bench (`bf liftbench`, `bf/liftbench.py`): known 3D → stated pinhole → pixels → `bf.lift` → 3D error. First results are the diagnosis: with perfect pixels and a level camera the lift is **5.3–20.5 % of stature wrong**, depth-sign agreement is **0.41–0.77**, and one-frame jitter reaches **45×** the truth (an earlier run read 12–29 % and 0.50–0.65: the bench was rendering a left-right mirrored body, fixed in `liftbench.render`). Forcing the true scale changes nothing, and camera pitch costs only **+6 %** (0→30° at 4 m), so depth assignment — not scale or the camera model — is the dominant fault
- Root cause found above that: the rig is **not human-shaped**. Against Drillis & Contini at 1750 mm, pelvis→shoulder is 370 mm vs 504 (**−27 %**), biacromial 360 vs 453 (**−21 %**), bitrochanteric 190 vs 334 (**−43 %**), foot length 180 vs 266 (**−32 %**), while thigh/shank/arm are within 8 %. Scale-free ratios over 55 BRACE segments give torso/thigh **1.24** and head/thigh **1.55** — anthropometric (1.18 / 1.65) and far from the rig (0.86 / 1.21). A rigid 370 mm spine would need **42.8°** of pitch to project a 504 mm torso, which is the invented depth and the stumpy silhouette
- `estimate_scale` can return a scale above the rigid-body bound (1.81 vs ≤ 0.65 mm/px on one bench segment) and `_place_tree` then clamps **336–352** bone-frames silently; `bf.bench` neither prints nor penalizes `clamped`. `test_lift_recovers_a_projected_pose` is a 2D test wearing a 3D name: it projects `x` and `z` but never `y`, so it cannot fail on depth
- `z-docs/RESEARCH-2D3D.md` records the full diagnosis, the corrected trajectory-optimization formulation, the four-tier benchmark contract (synthetic GT / real 3D GT / BRACE physics-only / perceptual A/B) and the autoresearch loop protocol (immutable harness, split by video id, 3 seeds, paired CI, anti-gaming guardrails)
- The motion file is now a schema, not an accident: `motion-1` (`bf.motion`) carries 25 rig joints in millimetres, fps, stature, the rig (joints, bones, mass fractions), an optional camera and floor points, and provenance (`source`, `frame` deck vs capture, `license`). `bf motion export` writes one from a solved record, `bf motion inspect` reads it back, and `bf brace motion` lifts a BRACE segment into one tagged `S-Lab-1.0 (non-commercial)`. The web player coerces a dropped motion file into a playable bundle with an empty force channel, so it animates any move without pretending to have physics for it; **Export motion** writes the loaded move back out in the same shape, carrying its camera when the file has one
- The body has volume. Contact surfaces carry radii (`rig.SURFACE_RADIUS_MM`: shoulder 55 mm, elbow 34, chest 95; hands and feet are target points and take none, because the authored pose already puts those joints on the deck). A trunk pitched past horizontal rests its **shoulder surface** on the deck while the joint centre is 55 mm up — support that a point-contact model could not see
- The trunk has a third axis. `Pose.roll` rolls about the body's own spine (`rotation(yaw, tilt, roll)`), so a body can lie on its back; a windmill's shoulder-to-back roll is not expressible with yaw and tilt alone
- Three more human-possibility checks, all reported with a number and a frame: **bone length** (≤ 2 mm from nominal — authored motion is exact, so any value here means imported motion was retargeted onto a body it does not fit), **trunk clearance** (≥ 45 mm from the pelvis–neck line, hips excluded because they are the pelvis; Windmill 78, Flare 14, Airflare 10 mm — an elbow through the ribcage), and **floor** (no contact surface more than 5 mm inside the deck)
- Hips are a cone in the pelvis frame, not a chord: flexion −35–155° (passive stop) and abduction 0–120°, split by the thigh's azimuth. The old torso-only chord could not tell a pike from a straddle — a 130° straddle read 159° and false-failed the flexion stop. This found Windmill 163.0°, Airflare 142.7°, Flare 129.1° abduction, a second independent reason those three fail
- Combo joins no longer make rubber limbs. Blending **joint positions** shortened a shank to 213 mm of its 410 at a seam; the seam now blends the authored track (pelvis, tilt, yaw, roll, hand and foot targets) and re-solves IK, so bones keep their length. Yaw blends the short way round, and a single move still keeps its seam-closing twist
- Powermoves re-authored at real tempo: the **Windmill** spins in 0.84 s about a planted hand (12 keys, yaw 0→360° with a −6° ease near the seam so the loop closes at 328 mm/s). The pelvis orbit is baked from the built motion as **half** the COM-cancelling orbit: full cancellation is a rigid spin with no couple left for grip (14 of the 36 N·m spin), half keeps µ at 0.72 and the grip account closes (97.1 > 0.5 × 32.1 N·m). Measured: µ 0.72, hip 169.7°, trunk clearance 78 mm, 115.3 mm step at 1750, CoP 0.0 mm, 0 unsupported frames; `test_windmill_spin_matches_the_measured_orbit` re-derives the orbit
- Not implemented from `real-powermove-physics-and-body`: the MJCF 22-capsule mannequin, `mj_jac` QP IK, 500 Hz PD simulation, 3D shear wrenches and the volumetric renderer. Tasks 1.1, 2.x, 4.x, 5.x and 6.x remain open
- Rotation is now accounted for. `spin` = `H = Σ m (r − com) × v` about the COM, kg·m²/s, is derived per frame with the same wrap decision as the forces and stored in the record (optional v1 field, frame-aligned) and the bundle
- Hinge limits are anatomical and measured every frame: elbow 0–150°, knee 0–160° (passive stop — a calf presses closer to a thigh than a knee lifts the shank), hips as a pelvis-frame cone (flex −35–155°, abd 0–120°). The library sits inside the elbow and knee stops (worst 120.1°, 151.7°, no hyperextension); a fold past a stop fails Gate 1 and names joint, frame, angle and limit
- The spin account is explicit: peak `|H|` 0.58 / 4.28 / 7.81 / 11.04 / 11.97 / 12.42 and `H_z` 0.52 / 3.05 / 0.00 / 10.98 / 11.50 / 12.37 kg·m²/s for the six moves. Windmill needs 32.1 N·m about the vertical; the record's vertical loads supply **0.0000 N·m** and 162.3 N·m of tipping, and the minimum-friction grip carries 97.1 N·m of the couple. The gap is reported, not smoothed over
- See-through display: H vector at the COM scaled to the trial peak, `H_z` trace with playhead, and panel rows for hinges / angular momentum / spin needed vs supplied / tipping. Screenshot `docs/mocks/2026-11-29-break-workbench/web-spin.png`
- Ground contacts are resolved in the **deck** frame, everything else in the body frame. A target whose authored z is its joint's ground height keeps its x and y unscaled; a 205 cm dancer plants on the same 904 mm deck. Measured, Windmill: CoP error 0.15 / 33.65 / 62.00 mm at 175 / 192 / 205 cm before, **0.15 mm at all three** after, with the planted hand's x range identical (−381.6 … 180.0 mm) at 175 and 205
- The pelvis is authored in deck coordinates too: x and y fixed, only z scales. `_blend_target` / `_resolve_target` (dead duplicates) are gone, so one function resolves a target in one frame
- The record camera is a real pinhole: three tripods ~3.9 m out aimed at 950 mm, right-handed with y down, holding the deck and a 205 cm head inside 1920 × 1080 (`bf.solve.project` proves it). `R = I` — the old block — points at the floor beside the deck
- Workbench has a **Camera** view: it stands at `t`, looks along `−R[2]`, uses `−R[1]` as up and derives fov from `K[0][0]`, preserving the phone's horizontal framing (cropped, not stretched) and restoring 40° on any other view
- `bf vision <motion.json>`: robust floor-plane fit → normal onto +Z → contact centroid over the deck → scale to stature about z = 0 → same solver, `meta.source = "vision"`. Refuses a video (no extractor here) and refuses a line of contacts. Measured alignment: exact (<1e-9) on a planar cloud, 0.15 mm CoP preserved end-to-end
- A stale `records.json` from the HTTP cache rendered the old camera and a blank stage; the page now fetches it `no-store`
- The sidebar's duplicated Subject block (two `id="mass"`) is gone; `__bf` is exposed as a read/debug handle for the preview tools
- Loop seam closed by measurement: every authored move reports `loop: true` with a 0.0000 mm pose gap and 19.7 / 80.9 / 176.5 / 104.5 / 171.1 / 372.3 mm/s velocity gaps, against stated tolerances of 1.0 mm and 500 mm/s. The combo stays open at 1061.0 mm and 1612 mm/s — the real gap between Airflare's end and Toprock's start
- Verdicts after the corrected motion, unchanged in status: Toprock 0.140 BW / μ 0.12 PASS, Six-step 0.242 / 0.11 PASS, Chair freeze 0.291 / 0.71 PASS, Windmill 0.507 / 0.72 FAIL, Flare 0.490 / 0.27 FAIL, Airflare 0.533 / 0.38 FAIL, combo 0.779 / 3.01 FAIL (worst seam joint step 164.9 mm; window sweeps 20–60 frames move the μ spike between seams without a robust win, so the uniform 24-frame blend stands). MuJoCo residual 0.0000 % on all seven
- Four seam defects fixed: carried IK pole holonomy (now measured and spread across the move), per-channel wrap for winding yaw, Catmull-Rom overshoot tripping the blend/height clamp at the wrap (now Fritsch-Carlson limited), and a degenerate foot frame that snapped the toe 152 mm in one frame (now 100 mm worst case)
- Workbench runs end to end: `bf web` solves six moves plus the combo into `apps/web/records.json` (7 records, 1.2 MB); `bf serve` (loopback, port 8765) also answers `/solve`, so the page animates them with force bars, CoP cross, ghost trails and the gate/method panels *for any body*
- Subject panel: height, mass, floor μ, speed, five presets, live BMI / bodyweight / segment scale. Changing any of them re-solves the visible move (~1.1 s cold, cached after) instead of rescaling it
- Combo builder: `+` appends any move, chips remove it, `Solve combo` returns one record — so a sequence nobody authored still gets physics
- Same Windmill, three bodies: 175/70 → 0.507 BW, μ 0.719, CoP 0.00 mm; 192/95 → 0.508 BW, μ 0.849, CoP 0.00 mm; 205/80 → 0.508 BW, μ 0.948, CoP 0.00 mm. Taller still demands more grip — that is the body, not the ruler — and all three keep the COM over the plant with 0 unsupported frames
- Snap guard is a speed: 120 mm/frame at 1750 mm, scaled by height (140 mm at 2050 mm), so one motion gets one verdict at 150/175/205 cm
- Motion is C1: cubic Hermite (Catmull-Rom tangents) through the authored keys replaced per-segment smoothstep, so velocity crosses a key instead of stalling on it; a test pins the speed at Toprock's interior keys
- Combo ends are no longer wrapped: `rig.closes()` decides periodicity and the MuJoCo cross-check takes the same flag. The seam fell from 51 BW of invented force to a plausible peak, pinned by a regression test
- Verified in Chrome at 1440×900: `docs/mocks/2026-11-29-break-workbench/web-track.png` and `web-force.png`, zero console messages, no failed requests; three.js vendored in `apps/web/vendor/`, no CDN
- Studio brought to life: four stacked defects fixed — ImGui framebuffer scale reset by the GLFW backend constructor, a 3-byte-per-pixel framebuffer read written as RGBA, bone names used as joint indices, and a transposed perspective divide that drew the stage at 1/13 scale. `studio-shot.png` now shows deck, 36 cells, rig, verdicts and per-tile loads
- Gate 1 is a real computed verdict per move: Toprock PASSes; Six-step and Chair freeze now FAIL on the dynamic CoP (340.1 / 209.7 mm outside the support, previously a false PASS because the gate checked the convex-average `cop_err`), with one-frame impacts excluded from the stance judgement; Windmill FAILs on the hip past its passive stop (169.7° vs 150°), Flare and Airflare on unsupported flight frames and grip demand, and all are shown as FAIL everywhere. Gate 2 and Gate 3 stay UNRUN
- OpenSpec change `break-workbench-daw` archived as `2026-11-29-break-workbench-daw`; five capability specs now live in `openspec/specs/`
- 32 tests green, seven `.npz` records validate against contract v1, `bf solve` deterministic, `openspec validate --all --strict` 6/6
- Workbench mock at `docs/mocks/2026-11-29-break-workbench/`: five perspectives driven by one authored move and one 36-cell load model; the production surface now implements that layout
- Six CAD models and eight A1 TechDraw pages, each clean and commented; model gate 35/35, page gate 36/36
- FEM, modal, ASTM E74 and reference-plate gates remain unrun and are stated as such on the sheet
- Open forks: direct shear vs ML-inferred shear (Rev B); photo card images are manufacturer photos, not to scale
- Seam handoff: a pole carried across a combo seam never returned to the next move's own field (parallel transport preserves the angle, 97° off for the whole Chair block), so each block's standalone pole field is now slerped in over the same 24-frame window. Toes follow the knee pole directly (the body-axis blend is kept for a straight knee, where the pole carries no heading): Flare 99.2 → 80.2 and combo 226.3 → 144.8 mm improved; Six-step 20.7 → 22.4 and Chair 75.6 → 81.5 paid a few mm. Combo reordered by the re-measured pair matrix (Toprock > Drop > Six-step > Airflare > Flare > Chair > Windmill): µ 1.025 @ f 661 (under the 1.2 floor), worst joint step 135.3 mm (gate 120), dynamic CoP 441 mm; the remaining gate reasons are the knee at 160.1°, an elbow 3 mm from the spine at seams, and airborne frames
- Flight is gravity, not the authored float: a contact-free run's COM now follows the parabola through its first and last frames (constant horizontal velocity, vertical acceleration −g), whole-body translated so poses, bone lengths and joint angles are untouched; takeoff and landing frames are pinned, and a run cut by a closed record's seam is skipped rather than repaired against two pins. Unsupported flight frames: Flare 59 → 20, Airflare 45 → 20, Combo 126 → 50. What stays at each run's edges is the takeoff/landing impulse the authored keys cannot pay (their takeoff speed is about half what the air time needs); spreading it over 6/10/14 frames lowered the peak (5.00 → 4.28 → 1.85 BW) but raised the flagged frames (20 → 24 → 32), so the hard parabola stands. The Drop is unchanged (0 unsupported, 3 pulled): it dives too fast while its feet have contact, which is a pose fault, not a flight one. Combo µ 1.025 → 1.072 (still under 1.2), worst step 135.3 → 134.1 mm
- Ruling principles, bottleneck audit, OpenSpec change `real-human-motion-and-honest-physics` (`4/4` artifacts, `openspec validate --all --strict` `8/8`), and three verified project skills (`.agents/skills/{physics-honest-gating,lifting-2d-to-3d-motion,stack-discipline}/SKILL.md`) added in `z-docs/PRINCIPLES.md` and `z-docs/DIRECTIONS.md`, steering the solver away from synthetic splines and particle checks toward real 3D human motion (`AIST++`/`CMU-85`), articulated 22-capsule MuJoCo inverse/IK, two-stage temporal + physics 2D→3D lifting, and honest `dcop_err` Gate 1 checks

## Tasks
- [x] 2026-12-29 — Wrote and validated `stage-pro-animation-display`, `timeline-precision-ui`, `sequential-clip-append-and-gaps` OpenSpec changes (`openspec validate --all --strict` 32 passed, 0 failed; 4/4 artifacts each).
- [ ] 2026-12-29 — Implement `stage-pro-animation-display` (single-rig stage display, `PCFSoftShadowMap` ground shadow, depth-tested ghosts, clean analytics defaults, visual mock + screenshots).
- [ ] 2026-12-29 — Implement `timeline-precision-ui` (shared inset frame rail, separated Clips/Gaps vs Keyframes lanes, adaptive dense-key ticks, `Timeline.vue` clipping fix + dummy `timeline.clips` removal, mock + screenshots).
- [x] 2026-12-29 — Implemented core `sequential-clip-append-and-gaps` (`apps/studio/src/engine/sequence.ts`, stage/history/edits/keysfile persistence, append-at-frame-0 + XY seam, clips/gaps UI + automation commands). Visual browser verification still pending.
- [x] 2026-12-28 — Wrote and validated `modeler-physics-authoring`, `modeler-beat-sync-dsp`, `modeler-motion-intake` OpenSpec changes (`openspec validate --all --strict` 29 passed, 0 failed; 4/4 artifacts each).
- [x] 2026-12-28 — Modeler motion playback + beat grid + PS2 `.SET` chunk walker: fixed Vite 500 (missing `</template>` in `App.vue`), fixed `clips.ts`/`beatmap.ts`/`mocap.ts` compile errors, added `Load motion/clip` + `Open` + `Load track` to `/modeler`, wired `analyzeBeatMap` into local track load; `pytest packages/bf/tests/test_ps2set.py` 6 passed; studio test/typecheck/build pass; `openspec validate --all --strict` 29/29.
- [ ] 2026-12-28 — Implement `modeler-physics-authoring` (solver authoring block, freshness/invalidation, `/modeler` physics strip).
- [ ] 2026-12-28 — Implement `modeler-beat-sync-dsp` (pure beatmap DSP, quantize/time-warp, beat-anchored pose markers, local sidecar).
- [ ] 2026-12-28 — Implement `modeler-motion-intake` (`clip-1`, `bf ps2set`, reverse-fidelity replay, remove hidden/duplicate modeler controls).
- [x] 2026-12-28 — B-Boy PS2 RE foundation: verified ISO (`assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip`, sha256 `033732360e5c1f8e556f97f13768bd072a1133e20cc6cdc4fb854590ac45b41a`), extracted/inventoried locally (gitignored), created `docs/re/bboy-ps2/` notebook + 7 subsystem notes + `modeler-mapping.md` + handoff; REA MCP MIPS limitation recorded; next OpenSpec `modeler-keyframe-authoring`.
- [x] 2026-12-18 — Studio multiview dancer split: continuity segments a/b/c, shape gauge (metric only with the baseline), symmetry read + symmetrize, support/plumb, per-take checkpoints; 61 studio tests pass, typecheck clean, screenshot in `apps/studio/.shots/` (gitignored)
- [ ] 2026-12-07 — Owner check: the workbench neutral pose reads as a person at a glance (P0's only unverified acceptance; `make solve PYTHON=python3.12`, then `make dev`)
- [x] 2026-12-07 — P0: rig anthropometric (`SEG_FRACTION` × stature, top-of-head), 101 tests pass; ratios PASS, Tier 0 MPJPE FAIL 12.23 → 14.94 % (fair comparison after the bench mirror fix) — recorded in `z-docs/RESEARCH-2D3D.md` §6
- [ ] 2026-12-07 — P1: replace per-bone `±dy` with a pinhole-ray trajectory solve (per-frame camera/zoom, second-difference prior, contacts); Tier 0 targets: MPJPE ≤ 3 % stature, depth sign ≥ 0.95, `clamped = 0`
- [ ] 2026-12-07 — Tier 1: ingest AIST++ break / CMU-85 and measure MPJPE against real 3D; without it the loop can only optimize synthetic geometry
- [x] 2026-12-07 — Add `bf liftbench` and the 2D feasibility bound; measure the lift against known 3D and the rig against anthropometry
- [x] 2026-11-29 — Put ground contacts in the deck frame: CoP 62.0 → 0.15 mm at 205 cm, plant path identical at 175 and 205
- [x] 2026-11-29 — Make the record camera a real pinhole and add the Camera view to the workbench
- [x] 2026-11-29 — `bf vision`: floor alignment, stature scaling and the shared solver, plus a contract record
- [ ] 2026-11-29 — Wire GVHMR / SMPL-X extraction to `bf vision` (licence-gated models, not on this machine)
- [ ] 2026-11-29 — Feed `bf vision` a real clip and check the fitted floor against the visible deck
- [x] 2026-11-29 — Hinge range as an anatomical fact (elbow 0–150°, knee 0–160° passive), enforced in Gate 1 with a named joint and frame
- [x] 2026-11-29 — Angular momentum in the record and on screen: H vector, H_z trace, spin needed vs supplied
- [x] 2026-11-29 — Add a horizontal (friction) reaction to the record so the spin torque it needs can be accounted for instead of reported as 0
  - done 2026-12-07: `grip` per contact joint in the record and on the stage; the balance test closes sum(grip) = m*a_xy
- [ ] 2026-11-29 — Drive the plant position from the required CoP instead of the shoulder (measured: the dynamic CoP leaves the support polygon on 75/75 contact frames, worst 292 mm)
  - 2026-12-07: the dynamic CoP is now in the record (`dcop`, `dcop_err_mm`); worst frames outside the support polygon: Six-step 340.1, Windmill 270.8, Flare 255.6, Airflare 205.1, Chair 209.7, Toprock 9.6 mm. The plant still comes from the shoulder
- [ ] 2026-11-29 — Run Gate 2: OpenSim Moco muscle solve on the passing moves
- [x] 2026-11-29 — Author a combo whose blend seams keep mu under the floor's 1.2 (currently 1.69)
  - done 2026-12-07: the final order measures µ 1.025 at frame 661 (worst pair in the 49-pair matrix 1.03)
  - 2026-12-07: after the ballistic flight repair µ is 1.072 @ f 661, still under 1.2
- [ ] 2026-12-07 — Make each move's takeoff speed consistent with its air time: the ballistic repair pins the flight to gravity and leaves the takeoff/landing impulse at the run edges (authored takeoff ~0.5 m/s against ~1.0+ needed), so Flare/Airflare still show 20 unsupported frames each and the combo 50 — either keep a hand in contact through the flight or shorten it
- [ ] 2026-12-07 — The Drop dives faster than gravity while its feet have contact (3 `pulled` frames, from the one-sided Hermite tangent at its start); its keys are left as authored
- [x] 2026-11-29 — Decide whether the browser player gains a real re-solve or keeps the derived mass/speed transform (`bf serve` `/solve`, and the panel says which mode it is in)
- [ ] 2026-11-29 — Author moves whose plants sit further apart so the CoP stays inside the loaded cells at every height (it does; keep it that way when authoring new moves)
- [ ] 2026-11-29 — Author a longer combo that keeps the blend seam under the grip limit
- [ ] 2026-11-26 — Confirm deck envelope and cell count from the mock screenshot
- [ ] 2026-11-26 — Confirm load-cell topology and whether shear is direct or inferred
- [ ] 2026-11-26 — Confirm camera positions, heights and distances
- [ ] 2026-11-26 — Approve drawing set scope
- [x] 2026-11-29 — Build `packages/bf`: record contract, rig, moves, solver, gates, MuJoCo cross-check
- [x] 2026-11-29 — Build the desktop studio and the static web workbench on one record contract
- [x] 2026-11-29 — Replace smoothstep keyframes with a C1 Hermite fit; prove it with a test
- [x] 2026-11-29 — Stop wrapping non-looping combos into a fake loop
- [x] 2026-11-29 — Add `bf web` bundle export and vendor three.js
- [x] 2026-11-29 — Fix the Retina studio capture
- [x] 2026-11-29 — `bf serve`: loopback `/solve` endpoint, so height/mass/floor/speed are a real solve
- [x] 2026-11-29 — Subject panel, presets and the combo builder in the workbench
- [x] 2026-11-29 — Snap limit scales with the subject's height (with a scale-invariance test)
- [x] 2026-11-29 — Close the loop seam in pose and velocity, with measured tolerances and a regression test
- [x] 2026-11-29 — Regenerate every record and the web bundle on the corrected motion
- [x] 2026-11-29 — Archive the OpenSpec change and update the root README
- [x] 2026-11-26 — Install FreeCAD 1.1.4 and build the parametric B-rep; baseline GREEN
- [x] 2026-11-26 — Export TechDraw A1 views and compose BF-A-01 with GD&T, BOM and real parts
- [x] 2026-11-26 — Compose six named perspectives on one A1 sheet; verify 2400 px and 16:9 renders
- [x] 2026-11-26 — Nested R&D folders, dated READMEs, descriptive raster names; render scripts repointed and verified
- [x] 2026-11-26 — Commit ea0f2ae: docs(rnd): nest dated folders
- [x] 2026-11-26 — Commit the Story v2 generation and 13-frame re-export
- [x] 2026-11-26 — Commit 5d1fe3b: draw(story): explode eight layers
- [x] 2026-11-26 — Commit the ASSEMBLY hologram frame and 2× hero export
- [x] 2026-11-26 — Commit the blueprint alternative of ASSEMBLED at 1× and 2×
- [x] 2026-11-26 — Commit the IKB section: fifteen blue Story frames, contact proof and standalone pair
- [x] 2026-11-26 — Commit the legibility pass: clamped line weights and frame 13 reflow across all three sets
- [x] 2026-11-26 — Balance Story line weights at a 1.2 px floor across all three sets and both proofs
- [ ] 2026-11-26 — Wire freecad-mcp addon and server into opencode
- [ ] 2026-11-26 — Run FreeCAD FEM: 2500 N point load, four cell seats fixed, modal check
- [ ] 2026-11-26 — Validate against a reference 3D force plate before any clinical claim

## Plan — more pages and models (2026-11-26, owner "do all that")

Four A1 sheets become native FreeCAD TechDraw pages; the two sheet domains that
were BOM-only become real B-rep models. Every model and every page ships in a
clean variant (geometry only) and a commented variant (one-line role notes on
each solid / annotation notes on each page). No claim is promoted: FEM, modal,
ASTM E74 and reference-plate stay UNRUN.

- [x] P1 — `build_vision.py`: model three cameras, tripods, floor proxy; clean `BF-VisionRig.FCStd` + STEP
- [x] P2 — `build_signal.py`: model ADC/MCU/host/power envelopes; clean `BF-SignalChain.FCStd` + STEP
- [x] P3 — `build_comments.py`: commented variants of all three clean models, one `Comment` per solid
- [x] P4 — `check_models.py`: 35/35 counts, bbox and comment coverage on all six models
- [x] P5 — `build_pages.py`: four clean A1 TechDraw pages from the three models
- [x] P6 — `build_pages.py`: four commented pages = same views + `DrawViewAnnotation` notes
- [x] P7 — `check_pages.py` 36/36; all eight pages reopen with template, views and notes
- [x] P8 — update `cad/README.md`, `JOURNAL.md`, root `DOCS.md` in the same change

Dependency order P1→P2→P3→P4→P5→P6→P7→P8. Checkpoint after P4 and P7.

## 2026-12-12 — Viewer split (OpenSpec `studio-viewer-split`)

- [x] `#studio-2d`, `#studio-3d`, `#ground-force` routes; rail and palette from the same `VIEWS` table
- [x] Route entry sets the honest projection; a 2D record on an orbit route refuses with a named card
- [x] Ground-force states its channel: pill + deck only when `force` exists; no zero plate without one
- [x] Every footage pane syncs through `video[data-footage]`; modeler has one; share links carry `record` + `frame` only
- [x] Viewer rail is read-only: `panelsFor` keeps Body/Ghost/Stage, drops Key/Music, hides pose-edit controls and the autosave prompt
- [ ] Live check of the four routes in Chrome with a 2D and a 3D record
- Evidence: typecheck exit 0; views 7/7, routing 17/17, panels 10/10, uiRegistry 13, frames 9/9, library 46/46

## 2026-12-12 — Archive views except 3D and Library

- [x] `NAV_VIEWS` drops `studio`, `studio-2d`, `ground-force`, `deck`, `diagnostics`, `import`, `rig`, `modeler`; rail and palette render it; hash routes stay live
- [x] Home route follows the nav (`NAV_VIEWS[0]` = `#studio-3d`)
- Evidence: typecheck exit 0; views 11/11, routing 18/18, panels 10/10

## 2026-12-16 — Modeler powermove vision locked

- Vision contract in `z-docs/modeler.md`: template-first 3D (remix a measured 3D reference), BRACE 2D as timing/silhouette reference only, layout 60/30/10, five slices
- [x] Slice 1 — powermove generator (revolutions, seconds/rev, plant mirror, key step) in `engine/powermove.ts` + stage + modeler panel; Evaluate solves baked authored keys (`f141271`)
- Evidence: typecheck exit 0; node tests 10/10; live `#modeler` Windmill 404f/136k and Flare 2×1.2s mirror 289f/97k, screenshots in `docs/mocks/2026-12-16-modeler-powermove/`
- [ ] Slice 2 — pelvis/plant handles primary, joint sliders fine trim
- [ ] Slice 3 — contacts panel + gate FAIL markers, click-to-frame
- [ ] Slice 4 — curve panel for pelvis/yaw/tilt/roll channels
- [ ] Slice 5 — BRACE 2D ghost pane, camera-matched, scrub-synced

## 2026-12-18 — Constraint-resolved 2D→3D reference

- [x] `bf.depth.solve_bone` + `bf.reference` module added (fiber depth, constraint masks, `reference-1` record)
- [x] docs updated (README, ARCHITECTURE, z-docs/core, DOCS)

## 2026-12-20 — Modeler blank authoring desk + tooling study

- [x] `#modeler` starts blank (authored record, torso locked, laser grid on); viewing widgets archived; stage + analytics + export remain
- [x] 6-side camera presets auto-fit the skeleton (`front/back/left/right/top/bottom` + `Fit`)
- [x] Snap: lattice step + X/Y/Z axis toggles (`bf.modeler.snapAxes`)
- [x] Prior-art study `z-docs/animation-tooling-research.md`: five now-items (auto-key, breakdown slider, pose library, onion depth, per-key easing)
- Evidence: typecheck exit 0 (`vue-tsc --noEmit`)
- [ ] Live check in Chrome: blank modeler record, drag-snap on axes, 6-side fit, lock torso

## 2026-12-20 — Widget topology build scope (constrain-build)

Total: 4 things

Build list (now)
1. Model timeline widget — authoring transport scoped to the working file, only write path
   - edit: `apps/studio/src/components/Timeline.vue` — scope mode: working-file keys only
   - edit: `apps/studio/src/App.vue` — `#modeler` mounts it, owns transport state
2. View transport widget — read-only scrub/play of any past motion, reusable
   - create: `apps/studio/src/components/ViewTransport.vue` — no keys, no edit controls
   - edit: `apps/studio/src/App.vue` — `#library` and `#studio-3d` mount it
3. Derive panel — N motions in, new working file out (copy-on-write)
   - edit: `apps/studio/src/App.vue` — modeler inputs are library picks
   - edit: `apps/studio/src/engine/authored.ts` — builds on `keyMotion`/`duplicateMove`
4. Route widget manifest — route declares its widget hosts, no view pollution
   - edit: `apps/studio/src/engine/views.ts` — widget hosts per view (sibling of `panelsFor`)
   - edit: `apps/studio/src/engine/panels.ts` — panels gated by the manifest

Extra (not now)
- Deleting/archiving any route (owner: don't delete; each route keeps its purpose)
- auto-key, breakdown slider, pose library, onion depth, per-key easing (`z-docs/animation-tooling-research.md`; `PoseShelf.vue` is the pose seam)
- NLA layering, key reducer, state-machine export, retargeting, physics assist
- Modeler slices 2-5 (contacts, curve panel, BRACE ghost)

Evidence: constrain-build skill; live routes are `NAV_VIEWS` = `#studio-3d`, `#library`, `#modeler`; `Timeline.vue` is the shared widget to split

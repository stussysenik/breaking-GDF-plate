# DESIGN — BREAKFLOOR-3×3 / Rev A

Mechatronic + electrical + industrial design of a 3×3 ground-force floor with three LiDAR iPhones, built to generate the first normative dataset for breaking (bboy/bgirl) extreme movement.

## 1. What the machine is

- **Deck:** 9 independent force cells, 300×300 mm each, 2 mm gap, 904×904 mm overall.
- **Per cell:** 4 shear-beam load cells at (±125, ±85) mm → vertical GRF Fz and centre of pressure (CoP x,y).
- **Acquisition:** ADS131M04 4-channel simultaneous 24-bit ADC per cell; 36 channels at 1 kHz, common clock, hardware sync pulse.
- **Vision:** 3 matched iPhone Pros, ARKit `sceneDepth` at 60 Hz (depth stream effectively 30 Hz, 320×240, 1–3 cm accurate to ~4 m), RGB at 60 Hz.
- **Sync:** MCU drives visible LED cue inside all three frustums; optical cue frame + keypoint-velocity cross-correlation align video to the force clock. iPhone has no hardware genlock — this is software alignment with a stated residual, not a claim of genlock.
- **Output:** per-sample Fz/CoP per cell, per-frame 3D joints, per-limb 3D GRF, contact flags, move class, and breaking-specific injury metrics.

## 2. Design constraints (the ones that actually bind)

| # | Constraint | Consequence in the drawing |
|---|---|---|
| C1 | Impact transients < 10 ms | ≥1 kHz sampling, simultaneous ADC, analog anti-alias at ~500 Hz. HX711 and ADS1256-multiplexed are rejected. |
| C2 | Load range: chair freeze ≈ 0.69 BW on one hand (247 kPa radial palm) to 3–5 BW flare landings | 500 kg cells → 19.6 kN headroom per cell; PGA 64 on 10 mV full scale; 24-bit noise floor ~0.1 N. |
| C3 | Deflection < 0.3 mm at peak load | 10 mm top plate + 8 mm base plate on a 60×40×2 mm RHS frame; four feet per tile under the cell load points. Closed form at 2500 N: 6 mm top plate gave 0.688 mm (FAIL); 10 mm gives 0.288 mm (PASS). FEM not yet run. |
| C4 | Cross-talk: single-axis beams see shear as Fz | Mechanical isolation + a calibrated 6×n cross-talk matrix + learned residual (Rev A). Rev B adds 4 mid-side cantilever beams per cell for direct Fx/Fy. |
| C5 | 2 mm inter-cell gap → hand/foot can straddle two cells | Sum Fz across loaded cells, interpolate CoP across the gap, EPDM bridge strip bonded one side only. |
| C6 | iPhone sync is not genlock | Optical cue + OpenCap-style keypoint cross-correlation; report residual ≤ 8 ms (half a 60 fps frame) as a measured field, not an assumption. |
| C7 | LiDAR depth is 30 Hz, 320×240, 1–3 cm | Use RGB keypoints for joints; depth for occlusion, scale and point-cloud checks only. Never derive finger pressure from LiDAR. |
| C8 | OpenCap upper-extremity marker error ≈ 39 mm (vs 27 mm lower) | Camera 3 elevated at 2300 mm for palm/shoulder visibility; calibration wand swept through the full volume; close-up pressure mat is an optional add-on for the radial-palm metric. |
| C9 | No normative breaking dataset exists | Protocol + CAD published openly; dataset + metric definitions are the asset. |
| C10 | Rough budget | BOM ≈ $3.1k without phones; ≈ $5.3k with three used LiDAR iPhones. No custom tri-axial cells, no lab mocap. |

## 3. Geometry and datums

- Datum A = finished walking surface, Z = 124 mm above the floor. X along deck row, Y along deck column.
- Cell centres: X,Y ∈ {−302, 0, +302} mm. Overall envelope 904×904 mm.
- Load-cell load points within a tile: (±125, ±85) mm. Fixed ends at x = ±20, so each 130 mm DYX-301 beam runs outward from the tile centre. CoP_x = Σ F_i x_i / Σ F_i with x_i = ±125 mm.
- Four levelling feet per tile at (±135, ±85) mm, directly under the cell load points.
- Stack (floor → top): 60×40 RHS frame 0–40; levelling foot 40–64; base plate 64–72; cell 72–104; load button 104–112; top plate 112–122; PU grip 122–124. Total deck height **124 mm**.
- Frame: 4 longitudinal 60×40 RHS at x = ±151, ±422, 904 mm long; 6 cross bearers 60×40 RHS at y = ±85, ±217, ±387, 824 mm long. Outer rails stay inside the 904 envelope and overlap the cross bearers by 20 mm.
- Cameras (azimuth / radius / height, aimed at (0,0,600)):
  - C1 −45° / 2200 mm / 1500 mm → pitch 22.2°
  - C2 +45° / 2200 mm / 1500 mm → pitch 22.2°
  - C3 0° / 2600 mm / 2300 mm → pitch 33.2°
- Sync LED bars: one per camera, inside frustum, outside the movement volume.

## 4. Electrical signal chain

```
4× strain bridge ── RC anti-alias fc≈500 Hz ── ADS131M04 (PGA 64, 2 kSPS)
        ×9 cells ── SPI (9 CS) ── Teensy 4.1 @ 1 kHz ── USB ── Pi 5 + NVMe
                                      │
                                      └── GPIO ── MOSFET ── 3× LED cue bar
```

- Excitation 5 V from a single regulated rail; star ground at each ADC.
- Each sample record: `uint64 tick, int32 ch[36], uint8 sync_state, uint16 crc`.
- Camera app writes `session.json` with device model, frame rate, resolution, and the detected cue-frame index per device.

## 5. Mechanical build order

1. Machine base plates and top plates; bond box tubes with structural epoxy; cure 24 h.
2. Bolt steel cell brackets to base plate; torque M12 to cell datasheet value; shim until all four cells share a static calibration load.
3. Bond PU grip sheet; keep it thin and consistent (it adds compliance, so include it in calibration).
4. Assemble 9 cells on subframe; shim all nine top surfaces coplanar within ±0.5 mm using a straightedge and feeler gauge.
5. Bond EPDM bridge strips to one plate edge only, so adjacent plates can still deflect independently.
6. Route cell cables through tray to ADC boards; label cell ID and corner ID on both ends.
7. Calibrate: known masses at 9 points per cell → solve offset, gain, cross-talk matrix; verify with a static 50 kg load at each corner.

## 6. Deep-learning design — `BreakForceNet`

Built from scratch because no breaking-specific pose or force model exists. The force floor is the supervision source, not an accessory.

### Inputs (60-frame window @ 60 Hz)
- 3× RGB crops (256×256) + 3× upsampled LiDAR depth maps (256×256).
- Known camera intrinsics/extrinsics K,R,t per view (constants from calibration).
- Force tensor `[T, 9, 4]`: Fz, CoPx, CoPy, contact flag — anti-alias-downsampled from 1 kHz.

### Architecture
1. **Shared RGB-D stem** — small ConvNeXt-T with depth as a 4th channel; weights shared across 3 views.
2. **2D heatmap head** → 25 breaking-specific keypoints (both palms, wrists, shoulders, sternum, pelvis, knees, ankles, plus 2 hand-contact points).
3. **Differentiable triangulation** using the known camera matrices → 3D joints. This keeps geometry explicit instead of hoping attention learns it.
4. **Force encoder** — 1D temporal conv over `[Fz, CoPx, CoPy, plate index, contact]`, one token per cell.
5. **Cross-attention fusion** between 3D-joint tokens and force tokens, then 4 spatio-temporal transformer blocks (d=256, 8 heads).
6. **Heads:** 3D joints (L1), 3D GRF per limb (Huber, normalised by bodyweight), contact (BCE), move class (8-way CE: toprock, footwork, freeze, windmill, flare, airflare, power, transition), and radial-load index (regression).

### Losses
- `L_joint` + `L_force` + `L_contact` + `L_action`
- **Physics consistency:** from predicted 3D joints, finite-difference the COM; require `Σ F_contact ≈ m(a_COM + g)`. Also require the net CoP to lie inside the convex hull of loaded cells. This is the novelty: the force floor supervises vision through Newton's second law.
- Temporal smoothness on force and joints; consistency across camera dropout.

### Training plan
- Self-supervised masked-view pretraining on unlabelled breaking video (no pose labels), then supervised fine-tune on rig data.
- Sim2Real pretraining: synthesize breaking-like motion from AMASS with random camera sampling; correct the sim-to-real gap with a learned residual head.
- Augmentation: camera dropout (train on 1–2 of 3), blur/gamma, horizontal flip with left/right force-channel swap, temporal jitter, subject scale.
- Protocol: 10–20 breakers × 5 moves × 5 reps ≈ 250–500 trials, subject-wise splits, report MPJPE (mm), GRF MAE (%BW), CoP error (mm), action F1, peak hand force/BW, left-right asymmetry index, cumulative wrist load (N·s/session).
- Baselines: OpenCap two-phone, HRNet+triangulation, MediaPipe 3D, force-only regression.

## 7. What this design deliberately does not claim

- It does not measure true tri-axial GRF in Rev A. Shear is inferred by the model and must be validated against a reference 3D plate before any clinical claim.
- It does not measure palm pressure distribution. The radial-palm figure comes from published thin-film work; reproducing it needs an optional instrumented glove/mat.
- It is not certified medical equipment. The output is research metrics.

## 8. Sources checked 2026-11-26

- Open-force-plate (Nova-O2): 1 kHz, ADS1256, 500 kg DYX-301, 24-bit, box-tube stiffening, ≈$820.
- Novel 3D force sensors (PMC10181757): <$300, 100 Hz, 13 subjects, X/Y/Z agreement r=0.95–0.999.
- Force Floor (UCT): 20 plates, 16-cell floor, ML estimates 3D GRF/CoP from single-axis cells; disagreement 1.23/1.08/1.11 % FS vs AMTI.
- OpenCap (PLOS CB 2023): 2+ iPhones, 4.5° joint MAE, 6.2 %BW GRF MAE, ≈215× cheaper than lab, 2 phones at ±45°, 3 m, 1.5 m.
- Chair freeze (J Dance Med Sci 2025/26): 0.69 BW vs 0.47 BW, 247.1 vs 155.8 kPa, radial palm in 14/15 breakers.
- Apple ARKit sceneDepth: 60 Hz AR-frame depth, LiDAR devices only; streamed depth 320×240 @30 Hz, range ~5 m, 1–3 cm accuracy.
- TI ADS131M04 datasheet: 4 simultaneous 24-bit channels, up to 64 kSPS, PGA 1–128, phase calibration.
- Smartphone sync literature (SynCam, SocialSync, UMD Bluetooth): NTP + fiducial LED clocks achieve sub-frame alignment; no hardware genlock.

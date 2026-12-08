## 1. Truth & Hygiene (Fix False Greens and Toolchain Drift)

- [x] 1.1 Enforce `dcop_err_mm <= 10.0` on sustained loaded frames (`fz > 0.2 * BW`) in `packages/bf/src/bf/gates.py` so tipping trajectories (`Six-step 340.1 mm`, `Chair freeze 209.7 mm`) report `FAIL` naming `dcop`.
- [x] 1.2 Fix `trunk_clearance()` in `packages/bf/src/bf/rig.py` to exclude `l_hip` and `r_hip` from limb-to-spine distance checks, and replace the broken `("spine", "{s}_hip", "{s}_knee")` chord gate with pelvis-frame hip cone reporting.
- [x] 1.3 Fix stale `/home/senik/` Linux paths in `Makefile`, `scripts/*.sh`, and `README.md` so `make test`, `make dev`, and `make solve` run cleanly via `python3` on macOS Apple Silicon.
- [ ] 1.4 Update `packages/bf/tests/test_bf.py` to verify `dcop_err` Gate 1 failures, `l_hip`/`r_hip` clearance exclusion, pelvis-frame hip reporting, and retire/archive superseded `openspec/changes/real-powermove-physics-and-body`
  - evidence (test half): `test_gate1_fails_a_tipping_trajectory`, `test_pelvic_hips_are_not_limb_intrusion` and the hip abduction/flexion tests already cover three asks; `test_the_dcop_limit_is_the_boundary_itself` added — exactly `MAX_DCOP_ERR_MM` passes, +0.1 mm fails naming the limit and the frame, constant read from `gates.py`. `python -m pytest packages/bf/tests`: 131 passed
  - open (archive half): needs the owner's yes to archive `openspec/changes/real-powermove-physics-and-body`.
  - [x] test half: already covered and green — `test_gate1_fails_a_tipping_trajectory` (Six-step/Chair freeze FAIL with `dynamic CoP` in the reason and `dcop_err_mm >= 300`), `test_pelvic_hips_are_not_limb_intrusion`, `test_the_powermoves_spread_a_hip_past_its_stop`, `test_a_powermove_arm_goes_through_the_trunk`; `4 passed in 36.72 s`
  - [ ] archive half: `openspec/changes/real-powermove-physics-and-body` validates but holds 0/23 tasks, and the current proposal names it superseded; archiving moves files, so it waits on the owner's yes (`mv openspec/changes/real-powermove-physics-and-body openspec/changes/archive/2026-12-07-real-powermove-physics-and-body`)

## 2. Articulated 22-Capsule MuJoCo Core & 3D Wrench Solver

- [x] 2.1 Create `packages/bf/src/bf/mjcf.py` building a parametric 22-capsule humanoid + 9-tile deck (`904×904 mm`, Coulomb `μ`, capsule contact radii, segment inertia tensors, `<site>` mapping 1:1 to `rig.JOINTS`).
- [x] 2.2 Create `packages/bf/src/bf/physics_solve.py` implementing bounded damped Jacobian QP IK (`mujoco.mj_jacSite` + `scipy.optimize.lsq_linear`, no `mink`) and constrained 3D contact wrench split (`(Fx, Fy, Fz)` -> `force [T,9,4]` + `shear [T,9,4,2]`) closing `dH/dt = Σ r × F_3D`.
- [x] 2.3 Replace the single floating sphere in `packages/bf/src/bf/mujoco_check.py` with full articulated `mj_inverse` verification over `qpos(t)`, and extend `record.py` + `solve.py` for optional `shear`, `qpos`, and `meta["physics"]`.

## 3. Real 3D Motion Ingestion & Two-Stage 2D → 3D Lifting

- [x] 3.1 Add `.bvh` (`CMU-85`) and `.npz` (`AIST++` Break) 3D joint adapters to `packages/bf/src/bf/vision.py`, routing aligned + stature-scaled joints through `physics_solve` bounded IK while enforcing non-commercial licensing metadata tags (`S-Lab-1.0` / `AIST-research`).
  - [x] `.bvh` half: `bf/bvh.py` parses BVH, runs FK and maps CMU joints to the 25-joint rig; `bf vision <file.bvh>` routes through `vision.load_motion`; all five downloaded clips solve end to end (`85_05` 0.41°/2.45 mm, `85_06` 0.46°/22.93, `85_08` 0.29°/20.97, `85_10` 0.48°/16.72, `85_14` 0.32°/25.90); the CMU attribution travels in the capture's `license` metadata; all five play in the workbench; `test_bvh.py` 6 green (init-frame drop, flat rest sole, joint map)
  - [x] `.npz` half: AIST++ adapter written (`bf/aist.py`: SMPL 24-joint tree, axis-angle FK on the rig's own skeleton, Y-up→Z-up, `AIST-research` licence tag), `.npz` routed through `vision.load_motion`, 14 tests green in `test_aist.py`; validated on one real Break clip from the `haiphamcse/aistpp_v2` mirror (`gBR_sBM_cAll_d04_mBR0_ch01`, 150 frames · 5.0 s · floor tilt 0.42°, residual 20.57 mm, Gate 1 FAIL honestly, Gate 2/3 UNRUN); `smpl_trans`/`smpl_scaling` semantics settled from the official AIST++ demo (`transl = smpl_trans / smpl_scaling`, metres ×1000 → mm) and the real row (raw×1000 would imply 43 m/s root speed; the official reading gives 15.5 mm/frame median and a 1.84 m root height)
- [ ] 3.2 Upgrade `packages/bf/src/bf/lift.py` from stateless orthographic `±dy` trigonometry to a two-stage pipeline for 2D `COCO-17` (`BRACE`): temporal 3D root-relative lifter (`COCO-17 → H36M-17` via `torch`) + contact-constrained MuJoCo trajectory optimization (camera pitch, global `pelvis(t)`, zero-slip stance pinning, ballistic flight).
  - trajectory half exists in `bf/lift3d.py` (pinhole camera pitch/distance, per-frame pelvis, smoothness prior, depth-branch beam) and is measured, not promoted: 21.91 % MPJPE vs the tree lift's 16.24 % on the 16-trial bench
  - a mocap pose prior (`bf/prior.py`, CMU frames via `bf.bvh`, nearest-centre density, scored in the branch sweep only) moves it 21.91 % → 20.19 % at `w_prior` 5 — right direction, still behind the tree lift; `torch` is not installed and the pretrained-lifter weights are licence-gated, so the learned half stays unbuilt

- [ ] 3.3 Benchmark `bf brace bench brace_2013.parquet --spike 5` after each 2D→3D change and verify measurable `J` reduction below `18.91` without collapsing `body < 0.5x`.
  - real BRACE bench now runs (`brace_2013.parquet`, `uv run --extra brace`): baseline J 23.293083 on the current rig
  - depth despike + re-projection: J 22.696, synthetic bench MPJPE 16.24 % → 16.14 % (both oracles improved, kept); `body` 0.98–1.31× stays above the 0.5× collapse gate
  - 2D teleport bridge (`_bridge_teleports`, steps > 600 px and > 5× local median, spread over ≤ 12 frames): J 22.696 → 20.586, worst snap 1362 → 798 mm; synthetic bench MPJPE identical 16.14 % (the gate never fires on clean input); toprock untouched 17.939, footwork 21.595, powermove 22.224
  - not ticked: 18.91 was measured before the anthropometric rig (JOURNAL entry `J 19.32 -> 18.91`), so the target is not like-for-like; the remaining gap needs a learned pose prior, the research path in `docs/RESEARCH-2D3D.md`

## 4. Single Legible Web Workbench (`apps/web`)

- [x] 4.1 Update `apps/web/index.html` `skinMat` from `#17181a` to shaded mid-graphite monochrome with a front sternum/facing cue, draw tilted 3D `(Fx, Fy, Fz)` reaction arrows when `shear` exists, and display `dcop` failures cleanly.
  - [x] Mannequin shaped joints ride the body frame (torso for chest/pelvis, neck→head for the skull) and the head takes human breadth/depth/height, so tilted poses stop morphing the torso
- [x] 4.2 Freeze `packages/bf/src/bf/studio/` to diagnostic inspection and verify `apps/web` + `bf serve` passes headless/browser checks (`node --check`, `make test`, `openspec validate --all --strict`).
  - [x] shear + dcop half: tilted 3D per-tile arrows from record `shear` (Fx, Fy) plus the tile normal Fz at one 0.15 mm/N scale in the stage; the Gates panel names the `dcop` failure in its header and renders each failure on its own line with the `dcop` line accented; verified by extracting the shipped block verbatim and checking it headlessly (5/5), on 8 real `dcop` failures in `apps/web/records.json` (the header chip is never dropped), `node --check` OK, `make test` 130 passed, live `bf serve` HTTP 200
  - studio role stated in its entry docstring (`studio/app.py:1`): diagnostic window only, the product surface is `apps/web` via `bf serve`
  - `node --check` on the extracted inline module: OK, 3835 lines
  - `make test`: 124 passed in 116.97 s
  - `openspec validate --all --strict`: 8 passed, 0 failed
  - live `bf serve`: HTTP 200 at `http://127.0.0.1:8765/`

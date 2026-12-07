## 1. Truth & Hygiene (Fix False Greens and Toolchain Drift)

- [x] 1.1 Enforce `dcop_err_mm <= 10.0` on sustained loaded frames (`fz > 0.2 * BW`) in `packages/bf/src/bf/gates.py` so tipping trajectories (`Six-step 340.1 mm`, `Chair freeze 209.7 mm`) report `FAIL` naming `dcop`.
- [x] 1.2 Fix `trunk_clearance()` in `packages/bf/src/bf/rig.py` to exclude `l_hip` and `r_hip` from limb-to-spine distance checks, and replace the broken `("spine", "{s}_hip", "{s}_knee")` chord gate with pelvis-frame hip cone reporting.
- [x] 1.3 Fix stale `/home/senik/` Linux paths in `Makefile`, `scripts/*.sh`, and `README.md` so `make test`, `make dev`, and `make solve` run cleanly via `python3` on macOS Apple Silicon.
- [ ] 1.4 Update `packages/bf/tests/test_bf.py` to verify `dcop_err` Gate 1 failures, `l_hip`/`r_hip` clearance exclusion, pelvis-frame hip reporting, and retire/archive superseded `openspec/changes/real-powermove-physics-and-body`.

## 2. Articulated 22-Capsule MuJoCo Core & 3D Wrench Solver

- [ ] 2.1 Create `packages/bf/src/bf/mjcf.py` building a parametric 22-capsule humanoid + 9-tile deck (`904×904 mm`, Coulomb `μ`, capsule contact radii, segment inertia tensors, `<site>` mapping 1:1 to `rig.JOINTS`).
- [ ] 2.2 Create `packages/bf/src/bf/physics_solve.py` implementing bounded damped Jacobian QP IK (`mujoco.mj_jacSite` + `scipy.optimize.lsq_linear`, no `mink`) and constrained 3D contact wrench split (`(Fx, Fy, Fz)` -> `force [T,9,4]` + `shear [T,9,4,2]`) closing `dH/dt = Σ r × F_3D`.
- [ ] 2.3 Replace the single floating sphere in `packages/bf/src/bf/mujoco_check.py` with full articulated `mj_inverse` verification over `qpos(t)`, and extend `record.py` + `solve.py` for optional `shear`, `qpos`, and `meta["physics"]`.

## 3. Real 3D Motion Ingestion & Two-Stage 2D → 3D Lifting

- [ ] 3.1 Add `.bvh` (`CMU-85`) and `.npz` (`AIST++` Break) 3D joint adapters to `packages/bf/src/bf/vision.py`, routing aligned + stature-scaled joints through `physics_solve` bounded IK while enforcing non-commercial licensing metadata tags (`S-Lab-1.0` / `AIST-research`).
- [ ] 3.2 Upgrade `packages/bf/src/bf/lift.py` from stateless orthographic `±dy` trigonometry to a two-stage pipeline for 2D `COCO-17` (`BRACE`): temporal 3D root-relative lifter (`COCO-17 → H36M-17` via `torch`) + contact-constrained MuJoCo trajectory optimization (camera pitch, global `pelvis(t)`, zero-slip stance pinning, ballistic flight).
- [ ] 3.3 Benchmark `bf brace bench brace_2013.parquet --spike 5` after each 2D→3D change and verify measurable `J` reduction below `18.91` without collapsing `body < 0.5x`.

## 4. Single Legible Web Workbench (`apps/web`)

- [ ] 4.1 Update `apps/web/index.html` `skinMat` from `#17181a` to shaded mid-graphite monochrome with a front sternum/facing cue, draw tilted 3D `(Fx, Fy, Fz)` reaction arrows when `shear` exists, and display `dcop` failures cleanly.
- [ ] 4.2 Freeze `packages/bf/src/bf/studio/` to diagnostic inspection and verify `apps/web` + `bf serve` passes headless/browser checks (`node --check`, `make test`, `openspec validate --all --strict`).

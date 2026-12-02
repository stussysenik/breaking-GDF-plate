# Superseded Monolith Notice

**Date:** 2026-12-02
**Status:** Superseded by a three-stage OpenSpec roadmap (0/23 tasks completed at retirement; 9 strict-validation delta errors fixed by splitting).

## Why Split
Attempting to implement volumetric rendering, 22-capsule MuJoCo MJCF, bounded QP Jacobian IK, 500 Hz forward PD simulation, 3D shear distribution, BVH/NPZ mocap retargeting, web UI, and desktop `bf studio` in a single unlayered change stalled progress and left the web frontend cluttered with prose and non-functional authoring controls.

## Where Every Capability Went
1. **Stage 1 — `stage1-dance-file-and-authoring-shell`**:
   - Portable "Figma for Dance" file contract (`dance-doc-v1` / `.breakfloor.json`).
   - Nested parent-component web shell (`AppShell` → `TopBar` / `StageViewport` / `InspectorRail` / `TimelineDock` / `ExportDialog`).
   - Pure client-side hand animation (3D gizmos, local IK, `z = 0` floor-work pinning, volumetric capsule mannequin) + keyframeable Camera perspective track + client-side `.webm` / PNG sequence export + idempotent `uv` localhost & static deploy.
2. **Stage 2 — `stage2-force-plate-physics-and-gates`**:
   - Deterministic compilation of `.breakfloor.json` → `.npz` (`trial-record`).
   - 3×3 / 36-cell plate physics (`Fz`, `CoP`, constrained horizontal shear `(Fx, Fy)`, `dH/dt = Σ r × F_3D`, `mu_req`).
   - Honesty-enforced Gate 1 checks (`bone_dev_mm <= 2.0`, `trunk_min_mm >= 45.0`, surface floor non-penetration, friction hold/slip) + collapsible **Plate Telemetry** drawer in the web shell.
3. **Stage 3 — `stage3-articulated-mujoco-and-vision`**:
   - 22-capsule MuJoCo MJCF (`bf/mjcf.py`) + bounded `mj_jac` QP IK + parabolic ballistic projection + `500 Hz` `mj_step` PD sandbox (`assist_pct` honesty lock).
   - Re-authored real-tempo `Windmill`, `Flare`, and `Airflare` passing Gate 1 at `assist = 0`.
   - `bf vision` / mocap (`.json`/`.bvh`/`.npz`) retargeting emitting `.breakfloor.json` + `.npz` + optional `bf studio` sync.

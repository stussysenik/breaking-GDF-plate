## Why

The current BREAKFLOOR web workbench (`apps/web/index.html`, 1,104 lines) mixes a dense wall of unrequested physics prose (`Method`, 21 rows; `Gates`, 16 rows) and a raw JSON `#author` textarea onto a flat 9-block sidebar, while failing to let a dancer or choreographer actually hand-animate a movement on the 3D floor, direct camera perspective over time, or export an animated sequence. Meanwhile, the unarchived `real-powermove-physics-and-body` monolith attempted to jump straight to 22-capsule MuJoCo simulation and mocap retargeting before establishing either the editable dance file system or a clear, modular frontend shell.

Stage 1 establishes the foundational product: **"Figma for Dance"** — a portable, versioned `.breakfloor.json` (`dance-doc-v1`) file system, a nested parent-component web shell (`apps/web/src/`), direct viewport hand-animation with `z = 0` floor-work pinning and a volumetric capsule mannequin, a keyframeable camera perspective track, client-side animated sequence export (`.webm` / PNG sequence + `.breakfloor.json`), and an idempotent `uv` localhost + zero-build static deployment workflow.

## What Changes

- **Portable Dance Document Contract (`dance-document` / `.breakfloor.json`)**: Define `dance-doc-v1` as the canonical editable source of truth for choreography, subject proportions (`height_mm`, `mass_kg`), pure animation tracks (`pelvis`, `tilt`, `yaw`, `roll`, `spine_pitch`, `spine_twist`, end-effectors, floor-contact pins), camera perspective keyframes (`pos`, `target`, `fov`, `preset`), and an optional compiled physics/plate payload slot (`compiled` populated in Stage 2). Provide lossless bidirectional adapters to existing `bf.moves.Move` definitions and `web-2` bundles.
- **Nested Parent-Component Web Shell (`apps/web/src/`)**: Refactor the 1,104-line `apps/web/index.html` into zero-build ES-module parent components (`AppShell`, `TopBar`, `StageViewport`, `InspectorRail`, `TimelineDock`, `ExportDialog`) with strict `60/30/10` layout, neutral UI voice, and tab-scoped `Pose` / `Camera` / `Plate` drawers so the default authoring surface is clean and legible instead of a prose wall.
- **Pure Browser Hand-Animation, Floor Work & Volumetric Mannequin (`apps/web/src/ik/`, `apps/web/src/scene/`)**: Implement client-side 3D transform gizmos (`pelvis`, `chest`, `l_hand`, `r_hand`, `l_foot`, `r_foot`, `head`), deterministic JS two-bone IK matching `bf.rig.SEG` proportions, one-click `Pin to Floor (z = 0)` floor-work constraints (hands, feet, elbows, shoulders, upper back, head with surface radii), C1 Hermite keyframe interpolation, and a lit volumetric capsule mannequin with sternum/facing indicators.
- **Keyframeable Camera Perspective Track & Sequence Export (`apps/web/src/export/`)**: Add an independent Camera Track on `TimelineDock` (supporting `Track`/`Front`/`Side`/`Plan`/`Force`/`Tripod` cuts and interpolated `(pos, target, fov)` keyframes) plus deterministic client-side sequence export (`.breakfloor.json` project file, `.webm` video via `MediaRecorder` / offscreen step capture, and PNG frame sequence ZIP).
- **Idempotent Localhost & Static Deploy (`Makefile`, `scripts/`, `packages/bf/pyproject.toml`)**: Standardize Python execution on a repo-local `uv`-managed `.venv` (`make setup`, `make dev`, `make test`) and verify `apps/web/` deploys as zero-build static assets with full offline animation/export capability.

## Capabilities

### New Capabilities
- `dance-document`: Versioned, portable `.breakfloor.json` (`dance-doc-v1`) file system for dance choreography, floor pins, camera tracks, subject metadata, and optional compiled plate telemetry.

### Modified Capabilities
- `web-viewer`: Refactor into nested ES-module parent components, add direct viewport hand-animation with `z = 0` floor pinning and volumetric mannequin rendering, add keyframeable camera perspective tracks, add `.breakfloor.json` / `.webm` / PNG sequence export, and replace boot-time prose clutter with honest Stage-1 uncompiled plate state.

## Impact

- **Frontend (`apps/web/`)**: Modularized into `apps/web/index.html` + `apps/web/src/{state,components,scene,ik,export}/` using vendored `three.module.js` (zero npm build step, static-host ready).
- **Python (`packages/bf/src/bf/`)**: Minimal Stage-1 additions for `dance_doc.py` (`.breakfloor.json` read/write/migrate from `Move` & `web-2`) and `pyproject.toml` `dev` extras (`pytest`) + idempotent `Makefile` / `scripts/*.sh` using `uv`.
- **Stage Isolation**: Force-sensing plate calculations (`Fz`, `shear`, Gate 1) are explicitly deferred to `stage2-force-plate-physics-and-gates`; 22-capsule MuJoCo simulation and `bf vision` retargeting are explicitly deferred to `stage3-articulated-mujoco-and-vision`; `bf studio` desktop UI is frozen until Stages 2–3.

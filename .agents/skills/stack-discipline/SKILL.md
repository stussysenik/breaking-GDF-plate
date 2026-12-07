---
name: stack-discipline
description: Use when choosing Python dependencies, planning IK or physics or rendering or UI tooling, authoring OpenSpec changes, or fixing build scripts in breakfloor
---

# Stack & Dependency Discipline

## Overview

`IDEA*.md` files contain contradictory historical brainstorms. Ground every dependency and architecture call in what is actually verified on the M1 Max (32 GB, Python 3.12, `arm64`) and eliminate duplicate UI/solver paths.

## Verified Dependency Contract

| Role | Use This | Do NOT Install / Use | Why |
|---|---|---|---|
| Physics & Contacts | `mujoco 4.0.1` + `numpy 2.2.6` + `scipy 1.13.0` | `opensim`, `casadi`, `mujoco_mjx` | Native ARM64 `mj_inverse` and `mj_step` already installed; Gate 2 stays `UNRUN` until real 3D force cohorts exist; RL (`PULSE`/`MaskedMimic`) premature. |
| Bounded IK | `mujoco.mj_jacSite` + `scipy.optimize.lsq_linear` | `mink` | ~80 LOC native damped QP IK avoids extra dependencies. |
| 2D → 3D Lifting | `torch 2.7.1` (`mps`/CPU) for `MotionAGFormer`/`MotionBERT` | `smplx`, `pyrender`, `trimesh` | Weights are licence-gated; physics and browser rendering run on the 22-capsule rig with zero `.pkl` files. |
| Calibration / 2D | `cv2 4.12.0`, `mediapipe 0.10.14` | MediaPipe 3D for inverted moves | MediaPipe 3D breaks on inverted/occluded breaking; limit to 2D/calibration cues. |
| Interactive UI | `apps/web/index.html` (`Three.js`) + `bf serve` | `viser`, `dearpygui`, expanding `bf/studio` | One browser DAW UI avoids dual-renderer drift; freeze `bf/studio` as inspect-only. |
| BRACE Oracle | `pandas 2.3.1`, `pyarrow 26.0.1` (`[brace]` extra) | Shipping BRACE data in `apps/web` | `S-Lab 1.0` non-commercial dev oracle only. |

## Repo & Build Rules

- **Portable Python:** Never hardcode `/home/senik/.local/aider-venv/...` in `Makefile` or `scripts/*.sh`; use `python3` / active `VIRTUAL_ENV`.
- **Single Visual Style:** Keep `apps/web` monochrome (`#fbfaf7` / `#17181a`), using mid-graphite (`~#4c5056`) + sternum marker on the mannequin so lighting/orientation read clearly, reserving `#a6402c` oxide red for state/overload/FAIL.
- **OpenSpec Hygiene:** Keep changes aligned with `openspec/changes/real-human-motion-and-honest-physics/` and run `openspec validate --all --strict` after any spec edit.

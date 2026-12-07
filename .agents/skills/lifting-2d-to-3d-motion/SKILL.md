---
name: lifting-2d-to-3d-motion
description: Use when lifting 2D keypoints (BRACE COCO-17, single-camera video) or importing external 3D mocap (AIST++, CMU-85, GVHMR) into 3D rig trajectories for bf vision or bf lift
---

# Lifting 2D-to-3D and Importing Real Human Motion

## Overview

Stateless orthographic bone trigonometry (`dy = ±sqrt(L² - d²)` in `bf/lift.py`) fails catastrophically on broadcast breaking (`J = 18.91`, `95–98%` airborne frames, `684–1235 mm` snaps, `178°` elbows). Follow the strict data hierarchy and two-stage lifting pipeline.

## Data Hierarchy (Prefer Higher Tiers)

1. **Real 3D Mocap (`AIST++` Break, `CMU-85` `.bvh`):** Zero monocular depth ambiguity. Use first to validate articulated MuJoCo physics and Gate 1.
2. **Calibrated 3-Camera RGB-D (`K, R, t` + optical cue):** Triangulate 3D keypoints across views directly into `bf vision`.
3. **Monocular RGB Video (pixels present):** Use `GVHMR` (Gravity-View coordinates) on the capture machine to export gravity-aligned 3D `motion-1` JSON; refuse `.mp4` cleanly when weights are absent.
4. **2D Keypoints Only (BRACE `COCO-17`, NO raw video):** NEVER run `GVHMR` (no RGB exists) and NEVER expect per-bone `±dy` math to pass Gate 1.

## Mandatory Two-Stage 2D → 3D Pipeline (BRACE / COCO-17)

1. **Stage 1 — Temporal 3D Pose Prior (`torch` MPS/CPU):** Map `COCO-17 → H36M-17` over temporal windows (`81–243` frames) with a learned spatio-temporal lifter (`MotionAGFormer` or `MotionBERT`) to predict root-relative 3D geometry without `±dy` mirror flips. Split clips at shot cuts before temporal smoothing/interpolation.
2. **Stage 2 — Physics-Constrained Trajectory Optimization:** Jointly fit camera pitch, global `pelvis(t)` translation (NEVER zero `pelvis.y`), floor plane (`z = 0` from stance segments, NEVER clip-wide `min(z)`), zero-slip contact pinning (`z_surface <= 12 mm`, `v_xy ≈ 0`), and ballistic flight (`z'' = -g`) against the 22-capsule MuJoCo body.

## Non-Negotiable Constraints

- **Scale Floor:** Single-view scale is unidentifiable; retain `body >= 0.5x` stature floor so optimization cannot shrink the dancer (`J` artifact).
- **License Quarantine:** Tag `BRACE` (`S-Lab-1.0`) and `AIST++` (`AIST-research`) in `motion-1` metadata; NEVER commit or bake them into `apps/web/records.json`.
- **Benchmark:** Measure every `bf/lift.py` change on `python3 -m bf brace bench /Users/s3nik/Desktop/breaking-lab/data/keypoints/brace_2013.parquet --spike 5`.

## Why

A breaking move is currently designed by trying it on a physical deck and measuring afterwards, so the first feedback arrives after the risk has already been taken. The CAD deck exists and the mock proves the surface, but no runnable software turns an authored move into forces and a verdict. This change builds that software: a Python/MuJoCo core that solves a move into one `.npz` record, a desktop editor that authors and scrubs it, and a web player that reads the same file.

## What Changes

- Add a Python monorepo under `packages/` with one installable CLI, `bf`, and no dead scaffolding — every phase ends in a command that runs.
- Add the trial record contract v1: `force [T,9,4]`, `keypoints [T,25,3]`, camera `K/R/t`, cue index, subject params, written as a single `.npz` with a manifest.
- Add move authoring: six seeded moves (Toprock, Six-step, Chair freeze, Windmill, Flare, Airflare) resolved to a 25-joint rig by two-bone IK, plus combo stitching.
- Add the solver: COM trajectory and acceleration, Newton residual, per-cell force distribution from the planted contact set, and MuJoCo inverse dynamics for the rigid-body check.
- Add the editor: a Dear ImGui "Dance DAW" — 3D ModernGL viewport with orbit camera and glowing force vectors, DAW timeline with beat grid, combo stack, inspector sliders that trigger a live re-solve, tile heatmap.
- Add the web player: a static Three.js viewer that scrubs the same `.npz`, no physics in the browser.
- Add gate verdicts with three states — PASS, FAIL, UNRUN — and never render an unrun gate as a pass.

## Capabilities

### New Capabilities
- `trial-record`: the `.npz` contract, units, channel order, manifest, validation and the `bf validate` command
- `move-solver`: authored move to solved record — rig IK, COM dynamics, per-cell force split, MuJoCo inverse dynamics, `bf solve`
- `workbench-editor`: the desktop DAW surface — viewport, timeline, combo stack, inspector, heatmap, live re-solve
- `web-viewer`: the static Three.js player reading a solved record
- `gate-verdicts`: the three gates, their pass/fail/UNRUN semantics, and the numbers each reports

### Modified Capabilities
None. No capability spec exists yet.

## Impact

- New dependencies: `mujoco`, `imgui-bundle`, `glfw` (installed this session); `moderngl`, `numpy`, `scipy` already present.
- New top-level folders: `packages/`, `apps/`, `data/` — approved by the owner's "let's build this" against IDEA3.
- Unchanged: `cad/` geometry and TechDraw pages, `docs/blueprint/`, `docs/mocks/`.
- Gates 2 and 3 stay UNRUN: Moco and a real breaking cohort are out of scope for this change.
- The record contract is load-bearing — a change to it changes every package.

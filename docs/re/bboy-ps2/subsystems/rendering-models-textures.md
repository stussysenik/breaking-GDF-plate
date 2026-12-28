# Rendering / Models / Textures

## Purpose
- Renders characters, environments, front-end, effects, and cameras.

## Status
- `partial`
- Confidence: medium for asset presence, low for formats.

## Key files / containers
- `CHARS/A_TO_M/*.DFF`, `CHARS/N_TO_Z/*.DFF` (45 char DFFs observed in listing)
- `ENVIRS/*.DFF` (28 env DFFs)
- `FRONTEND/*.DFF`, `GLOBAL/GLOBAL.DFF`, `LOGIC/*.DFF`
- `CUTSCENE/*`, `MOVIES/*`, `SPLASH/*`

## Evidence
- ISO inventory shows DFF-heavy structure for chars/env/front-end/logic.
- Executable strings: many `CCamera*` classes, `CAnimated2D/3D`, `CFXSpinLight`, Render-related names.

## Findings
- Characters and environments are packaged as DFF assets (confirmed by extension/presence).
- Camera system is rich and mode-specific (battle/fixed/facial/cutscene etc.) (name evidence).
- 2D/3D animated presentation layers exist (name evidence).

## Unknowns / blockers
- DFF variant/toolchain details not confirmed.
- Skeleton joint naming and correspondence to `.SET` animation not mapped.
- Texture/container formats not inspected.

## Next RE step
- Sample DFF headers and identify RenderWare version/signature.
- Correlate character DFF skeleton nodes with moveset/animation references.

## Apply to /modeler (or other feature)
- Import pipeline must preserve/resolve joint naming and rest pose.
- Retargeting needs a bone-map layer (B-Boy -> BREAKFLOOR rig contract).
- Preview camera presets useful for move authoring (front/side/free).

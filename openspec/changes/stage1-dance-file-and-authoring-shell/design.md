## Context

The project sits at a critical inflection point: `bf` already has a solid kinematic baseline (`25` joints, `SEG` proportions, C1 Hermite splines, `904×904 mm` 9-tile deck geometry, pinhole cameras `K/R/t`), and `apps/web/index.html` already boots Three.js in-browser. However, prior work stalled because:
1. The web UI exposed 9 flat sidebar blocks full of explanatory prose (`Method` = 21 rows, `Gates` = 16 rows) and a raw JSON `#author` textarea instead of visual parent components and direct viewport manipulation.
2. The `real-powermove-physics-and-body` change tried to solve Stage 1 (authoring/file/UI), Stage 2 (plate physics), and Stage 3 (MuJoCo sim/vision) simultaneously, leaving 0/23 tasks done and broken OpenSpec validation.

## Grill-Me Design Tree & Retraceable Decisions

All Round 1 and Round 2 design-tree forks were resolved upfront so any runtime agent can execute Stage 1 without guessing.

### Round 1 — Root Frontier Decisions
| ID | Decision Fork | Chosen Answer | Rejected Alternative(s) | Traceable Code Seam |
|---|---|---|---|---|
| **R1-Q1** | OpenSpec roadmap structure | Split monolith into 3 sequential changes: **Stage 1** (pure animation, file system, shell, export) → **Stage 2** (plate physics & Gate 1) → **Stage 3** (MuJoCo sim & vision) | Repairing `real-powermove-physics-and-body` in place | `openspec/changes/stage{1,2,3}-*` |
| **R1-Q2** | Web stack & desktop `bf studio` scope | **Zero-build ES modules** (`apps/web/src/...` + vendored `three.module.js`) + **freeze `bf studio`** during Stage 1 | Vite/Vue bundler; dual-maintaining ImGui `studio/` in Stage 1 | `apps/web/index.html`, `apps/web/src/` |
| **R1-Q3** | Canonical file & Stage 1 exports | **`.breakfloor.json` (`dance-doc-v1`)** as Figma-like editable source of truth (`.npz` remains compiled solver artifact); export `.breakfloor.json` + **`.webm` / PNG frame sequence** | `.npz` as authoring file; `.fbx`/`.glb` in Stage 1 | `apps/web/src/export/`, `bf/dance_doc.py` |
| **R1-Q4** | Pure hand-animation, floor work & camera | **Client-side 3D gizmos + local two-bone IK + one-click `z = 0` floor pins + volumetric capsule mannequin + keyframeable Camera Track** | Raw JSON textarea; server round-trip per drag; static camera presets only | `apps/web/src/ik/`, `apps/web/src/scene/` |
| **R1-Q5** | Intelligence attribution boundary | **Stage 1 = pure kinematics/pinning/camera/export only** (`Plate: uncompiled · Stage 2` when not solved); Stage 2 = 3D plate physics; Stage 3 = MuJoCo/vision | Synthetic plate physics in Stage 1; MuJoCo in Stage 1 | `InspectorRail` tabs + `bf serve` boundary |
| **R1-Q6** | Idempotent localhost & packaging | **`uv`-managed repo `.venv`** + idempotent `Makefile` (`setup`, `dev`, `test`, `solve`) + zero-Python static `apps/web/` deploy | Relying on global `/home/senik/.local/aider-venv` missing `pytest`/`mujoco` | `Makefile`, `scripts/*.sh`, `packages/bf/pyproject.toml` |

### Round 2 — Child Branch Decisions (Unlocked by Round 1)
| ID | Child Branch | Chosen Answer | Rationale & Exact Contract |
|---|---|---|---|
| **R2-Q1** | **Parent-Component Nesting Tree** | 5 strict top-level parents under `<AppShell>` | `<TopBar>` (document name, Play/Step/Reset/Loop, Camera mode + Capture, Theme, Export button) · `<StageViewport>` (60% canvas: 3D deck, volumetric mannequin, gizmos, floor-pin rings, camera frustum preview) · `<InspectorRail>` (30% single active tab: `Pose` \| `Camera` \| `Plate`) · `<TimelineDock>` (10% dual-lane scrubber: `Body` keyframes + `Camera` keyframes + beat grid + contact pills) · `<ExportDialog>` (modal triggered from TopBar). No flat 9-block scroll soup. |
| **R2-Q2** | **`.breakfloor.json` (`dance-doc-v1`) Schema** | Single self-contained JSON object | Top-level keys: `schema: "dance-doc-v1"`, `id`, `name`, `bpm`, `fps` (default `60`), `duration_s`, `subject: {height_mm, mass_kg}`, `tracks: { body: Keyframe[], camera: CamKeyframe[] }`, `pins: PinSpan[]`, `compiled: null \| CompiledSummary`, `meta: {created_at, updated_at, source}`. Every keyframe stores `u` (`0..1` normalized phase) + `pose` (`pelvis [x,y,z]`, `tilt`, `yaw`, `roll`, `spine_pitch`, `spine_twist`, `hand_l/r [x,y,z,blend,frame]`, `foot_l/r [x,y,z,blend,frame]`, `head_look [x,y,z,blend]`). |
| **R2-Q3** | **Client-Side IK & Floor-Work Pinning Model** | Port `bf.rig` math identically to ES module `apps/web/src/ik/rig25.js` | Same `25` `JOINTS`, `SEG` proportions, `rotation(yaw, tilt, roll)`, `spine_pitch`/`spine_twist`, `two_bone_ik` with parallel-transport pole + `SURFACE_RADIUS_MM` (`hand=0`, `elbow=34`, `shoulder=55`, `chest=95`, `head=95`, `heel/toe=0`). Floor pin (`Pin to Floor`) snaps target `z = radius` (so surface `z_surface = 0`), locks world `(x, y)` across the pinned span `[u0, u1]`, and clamps any body surface `z_surface >= 0` visually while editing. |
| **R2-Q4** | **3D Gizmo Interaction Model** | Minimal axis/plane drag handle without heavy Three.js external addons | Clicking a joint handle (`pelvis`, `chest`, `l_hand`, `r_hand`, `l_foot`, `r_foot`) selects it in `Pose` tab and shows a lightweight custom Three.js XY-floor / Z-height / rotation ring gizmo (pointer capture suspends orbit drag while dragging handle; `Pin` button or `P` key toggles `z = 0` deck lock; `K` inserts/updates body keyframe at playhead). |
| **R2-Q5** | **Camera Perspective Track & Export Determinism** | Frame-stepped deterministic capture, not real-time wall-clock recording | Playback uses live `requestAnimationFrame`; **Export** (`ExportDialog`) steps `frame = 0 .. N-1` deterministically at exact `fps` (`1/fps` per frame), drives the active `Camera` track (or selected preset/tripod), renders each frame cleanly to an offscreen-sized canvas, and outputs either `.webm` (via `canvas.captureStream(0)` + `requestFrame()` / frame-timed `MediaRecorder`) or PNG frame sequence ZIP (pure JS uncompressed/DEFLATE store). Zero dropped frames on slow laptops. |
| **R2-Q6** | **Relationship to Existing 6 Authored Moves** | Ship bundled starter `.breakfloor.json` presets converted from `bf.moves.MOVES` | `Toprock`, `Six-step`, `Chair freeze`, `Windmill`, `Flare`, `Airflare` load immediately into the Stage-1 workbench as editable `.breakfloor.json` documents (via `apps/web/records.json` or `apps/web/library/*.breakfloor.json`), and pressing **New / Blank** starts an idle standing figure ready to hand-animate from frame 0. |

## Goals / Non-Goals

**Goals:**
- A user runs `make dev` (idempotent `uv` setup + `bf serve`) or opens static `apps/web/`, lands immediately on a clear `60/30/10` nested-component workbench, hand-animates poses with floor pinning and camera cuts, and exports a `.breakfloor.json` file plus `.webm` / PNG animated sequence.
- Re-opening an exported `.breakfloor.json` restores the exact subject, body keyframes, floor pins, and camera track bit-for-bit (`round-trip` idempotency).
- `InspectorRail` has zero raw JSON editing on the main surface (optional `Inspect JSON` lives inside `ExportDialog` / developer drawer only) and zero broken Stage-2/3 physics knobs.

**Non-Goals:**
- Computing `Fz`, `shear`, `CoP`, or `Gate 1` verdicts inside the browser (Stage 2 computes them in Python and populates `compiled` / `.npz`).
- Running MuJoCo `mj_step`, QP Jacobian IK, or GVHMR/BVH mocap import (Stage 3).
- Modifying `packages/bf/src/bf/studio/` (frozen during Stage 1).

## Architecture: Nested Parent Components (`apps/web/src/`)

```text
apps/web/
├── index.html                  # Slim shell (< 80 lines): CSS tokens + <div id="app"> + <script type="module" src="./src/main.js">
├── styles/tokens.css           # Monochrome paper/ink/hair + oxide red (#a6402c) + emerald (#0a7f5a)
├── vendor/three.module.js      # Existing vendored Three.js
└── src/
    ├── main.js                 # Bootstraps Store, loads starter library or URL/dropped .breakfloor.json, mounts AppShell
    ├── state/
    │   ├── doc.js              # dance-doc-v1 create/validate/migrate (from Move or web-2) + undo/redo stack
    │   └── store.js            # Single reactive state container + pub/sub selectors (no DOM reads)
    ├── ik/
    │   ├── hermite.js          # C1 Catmull-Rom + Fritsch-Carlson monotone limiter (matches bf/moves.py)
    │   └── rig25.js            # 25-joint skeleton, SEG, rotation(yaw,tilt,roll), two_bone_ik, floor-pin clamp
    ├── scene/
    │   ├── stage.js            # Three.js WebGLRenderer, deck 904x904 grid, lighting, resize
    │   ├── mannequin.js        # Volumetric capsule limbs + torso block with sternum mark + head notch + wireframe toggle
    │   ├── gizmos.js           # Raycast joint handles + XY/Z/Ring drag gizmo + floor-pin contact rings
    │   └── camera_rig.js       # Orbit + Track/Front/Side/Plan/Force/Tripod + Camera Track evaluation
    ├── components/
    │   ├── AppShell.js         # 60/30/10 grid layout + file drop handler + keyboard shortcuts (Space, K, P, [, ])
    │   ├── TopBar.js           # Document title, Play/Step/Reset/Loop, Camera Preset/View, Theme, Export, Open
    │   ├── StageViewport.js    # Mounts scene/stage.js + minimal HUD badge (frame, camera mode, pin hint)
    │   ├── InspectorRail.js    # Single active tab: Pose (selected joint, XYZ/rot, Floor Pin) | Camera (keyframes/FOV) | Plate (Stage 2 status / summary)
    │   ├── TimelineDock.js     # Dual-lane scrubber: Body Keyframes + Camera Keyframes + Pin spans + BPM beat grid
    │   └── ExportDialog.js     # Download .breakfloor.json, Export .webm, Export PNG ZIP, Inspect/Copy JSON
    └── export/
        ├── video.js            # Deterministic frame-stepped WebM capture
        └── png_zip.js          # Pure-JS store-mode ZIP builder for PNG frame sequence
```

## Risks / Trade-offs

- **JS IK drift vs Python `bf.rig` (`rig25.js` vs `rig.py`)** → Port `SEG`, `rotation()`, and `two_bone_ik` formulas directly with golden-value parity tests run in Node/Python against `Toprock` and `Chair freeze` so Stage 1 JS frames match Stage 2 Python frames within `< 0.5 mm`.
- **Browser `MediaRecorder` WebM codec quirks across Linux Chrome / macOS Safari** → Probe `video/webm;codecs=vp9` → `video/webm;codecs=vp8` → `video/webm`, and always ship the pure-JS PNG-sequence `.zip` exporter alongside `.webm` as the 100%-deterministic fallback.
- **Backward compatibility with existing `?record=...` URLs and `records.json`** → `doc.js` auto-coerces `web-2` bundles and `.record.json` files into `dance-doc-v1` (wrapping `meta.move` if present or keypoints track if raw) so zero existing links break.

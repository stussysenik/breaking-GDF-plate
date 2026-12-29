## Context

Today `createStage()` (`apps/studio/src/engine/stage.ts`) routes `BodyRigId` (`"points" | "skeleton" | "rigify" | "smplx-*" | "mixamo-*"`) across three separate scene groups (`figure`, `bodyG`, `rigify.group`). When `bodyRig !== "skeleton"`, `setBodyRig()` enables `rigify.group.visible = (skeletonOn || id === "rigify") && id !== "skeleton"` and `rigify.setSkeleton(skeletonOn && id !== "skeleton")` (`stage.ts:764-766`), while `show()` keeps `figure` joint spheres visible (`bodyRig === "points" || bodyRig === "skeleton" || selected`). Because `rigify.ts` builds 23 metarig bones (7 spine segments, hanging `hand.L/R` and `toe.L/R` stubs, a `70x80x74` translucent blue `skull` sphere at `spine.006`, and `MeshStandardMaterial` `skelDots`) while `figure` builds 25 unlit solver-joint spheres (`C.body = #1b1c1e`), both skeletons draw simultaneously out of registration. Meanwhile, `shadowG` projects the 25 keypoints onto `z = 2` via `drawFigure(shadowG, flat, 0x000000, 0.16)` with `depthTest: false` (`stage.ts:1678`), `ghost` draws with `depthTest: false` and `jointScale = 0`, `analytics.ts` defaults `{ com: true, lead: true, flow: false, grid: true, gimbal: true }`, and `App.vue:2507` toggles `ui.setVisible("stage.grid", true, "modeler")` when entering `#modeler`.

```mermaid
flowchart TD
    Pose[25-joint Pose] --> Mode{BodyRigId}
    Mode -->|points| Pts[Unified 25-joint Points + optional single-rig connectors]
    Mode -->|skeleton| Skel[Clean 25-joint Tapered Skeleton + subtle torso/head orientation cue]
    Mode -->|rigify| Rig[Athletic Rigify Mannequin + optional unified skeleton overlay]
    Mode -->|smplx / mixamo| Mesh[Skinned Humanoid Mesh + optional unified skeleton overlay]
    Pts --> Shadow[Shadow Caster Capsules / Meshes]
    Skel --> Shadow
    Rig --> Shadow
    Mesh --> Shadow
    Shadow -->|PCFSoftShadowMap| Floor[ShadowMaterial Receiver at z=0.5 + grounded contact discs]
    Keys[Prev / Next Keys + Peels] -->|depthTest=true, directional tint| Ghost[Depth-Tested Ghost Layer]
```

## Goals / Non-Goals

**Goals:**
- One coherent, uncluttered animation viewport where `Points`, `Skeleton`, `Rigify`, `SMPL-X`, and `Mixamo` never double-draw conflicting bone trees or translucent debug skull bubbles.
- Studio-grade lighting (`HemisphereLight` + key shadow light + rim light + tone mapping) and a real soft ground shadow (`ShadowMaterial` + subtle grounded contact cues) replacing the flat `z = 2` wireframe pancake.
- Depth-tested keyframe ghosts (`Ghost · prev key`, `Ghost · next key`, peels, reference, orig) with legible directional contrast and non-zero joint cues.
- Clean first-paint stage defaults (`analytics` opt-in, no accidental `stage.grid` CCTV activation on `#modeler` entry).

**Non-Goals:**
- Changing the 25-joint solver contract (`packages/contracts`), physics inverse dynamics (`packages/bf`), or anthropometric segment proportions.
- Replacing `Three.js` or modifying `apps/web`.
- Authoring new SMPL-X or Mixamo `.json` mesh assets.

## Decisions

### 1. Single canonical skeleton overlay across every `BodyRigId`
- **Decision:** Retire `rigify.skelG` (`KEEP` 23-bone line segments, `skelDots`, and translucent `skull` orb) from overlaying `points`, `smplx-*`, `mixamo-*`, and `rigify`. Keep `rigify` responsible strictly for its athletic mannequin (`muscleG` with subtle L/R tint and clean sternum/head orientation cue), and drive ALL skeleton and joint-point overlays from the unified 25-joint rig (`buildFigure` in `stage.ts`) using `skeletonTint()` and crisp joint-handle sizing (`points` hides bones when `skeletonOn === false` and draws clean shaded/outlined control knobs; `skeleton` draws tapered limbs + joints + optional `SKEL_BODY` silhouette).
- **Rationale:** `figure` already owns the exact 25 solver joints, raycast pick targets (`userData.j`), selection highlighting, and `bodyScale` proportions. Driving every mode's skeleton overlay from that one source eliminates misaligned spine dots, dangling leaf sticks, and duplicate spheres by construction.
- *Alternative rejected:* Maintaining two parallel skeleton renderers (`rigify.skelG` + `figure`) and hiding individual mismatched dots — still leaves 23-bone vs 25-joint divergence and duplicate geometry.

### 2. Real soft ground shadow + grounded contact cues instead of flattened `z = 2` sticks
- **Decision:** Enable `renderer.shadowMap.enabled = true` (`THREE.PCFSoftShadowMap`) and `THREE.ACESFilmicToneMapping`, add a dedicated shadow-casting key light (`castShadow = true`, `2048x2048` frustum over the deck), place a `THREE.ShadowMaterial({ opacity: 0.22 })` ground plane at `z = 0.5` (`receiveShadow = true`), enable `castShadow` on mesh/mannequin rigs plus lightweight shadow-only limb capsules (`colorWrite: false, castShadow: true` or visible tapered limbs) in `points`/`skeleton` modes, and add subtle radial contact-shadow discs under joints within floor contact height (`z <= 25 mm`). Remove the `pose.map(p => [p[0], p[1], 2])` pancake projection from `show()`.
- **Rationale:** A real shadow map never double-darkens overlapping bone projections, respects 3D depth relative to deck tiles, and anchors planted hands/feet directly to the floor like a studio animation viewport.
- *Alternative rejected:* Offscreen stencil/render-target silhouette flattening — adds extra render pass complexity when Three.js shadow maps already handle both meshes and capsule rigs uniformly.

### 3. Depth-tested directional keyframe ghosts without dead zero-scale meshes
- **Decision:** Render `ghost` layers with `depthTest: true, depthWrite: false` and explicit `renderOrder` behind the live pose, stop instantiating zero-scale joint spheres when `jointScale === 0` (render subtle `0.45` joint dots on ghosts when needed for pose orientation, or omit sphere meshes entirely), distinguish `Ghost · prev key` (cool blue) from `Ghost · next key` (distinct cool-teal/violet or contrast-solved hue) with smooth opacity decay across `peels`, and rename UI labels from `Ghost · start` / `Ghost · end` to `Ghost · prev key` / `Ghost · next key` (keeping registry IDs `stage.ghostPrev` / `stage.ghostNext`).
- **Rationale:** `depthTest: false` made ghosts float above the deck and occlude foreground limbs; clear prev/next labels match what `ghostKeys()` actually selects.

### 4. Three-point studio lighting and clean opt-in telemetry defaults
- **Decision:** Replace `AmbientLight(0.95)` with `HemisphereLight(0xf6f8fc, 0xd8d5ce, 0.72)` + shadow-casting key `DirectionalLight` + subtle cool rim `DirectionalLight`, set `DEFAULT_LAYERS` in `analytics.ts` to `{ com: false, lead: false, flow: false, grid: false, gimbal: false }`, soften `DEFAULT_PALETTE.laser` from `#39ff14` to muted technical slate-teal (contrast-solved per theme), and remove `ui.setVisible("stage.grid", true, "modeler")` from `App.vue:2507`. Keep `Figurine points` (`figInStage`) cleanly styled as a translucent rest-proportion guide so it cannot be mistaken for active pose joints.
- **Rationale:** First paint must look like an animation studio, not a debug telemetry cage; analytics layers remain one click away when diagnosing mechanics.

## Risks / Trade-offs

- **Shadow map cost on mobile / slower GPUs** → Keep shadow camera frustum tightly fitted to the 3 m stage (`±1600 mm`), update shadow map cleanly at frame rate, and reuse cached capsule geometries (`limbGeoCache`) so zero per-frame allocations occur.
- **Saved localStorage `bf.analytics` preferences on existing browsers** → Existing users with saved `bf.analytics` keep their explicit choices; fresh sessions and resets inherit clean `DEFAULT_LAYERS` (`false`), and `#modeler` entry stops forcing `stage.grid` / `ana.grid` on.
- **Palette preset compatibility** → Any new palette roles or adjusted `laser` defaults stay backward-compatible with `parsePalette()` and `solvePalette()` contrast checks.

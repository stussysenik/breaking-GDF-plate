## 1. Visual Mock and Baseline Capture

- [ ] 1.1 Capture baseline screenshots of `#studio-3d` and `#modeler` (`Points`, `Skeleton`, `Rigify`, `SMPL-X`, `Ghost · start`, `Figurine shadow` on) and build a throwaway visual mock in `docs/mocks/` showing the target studio lighting, ground shadow, ghost tint, and single-rig points/skeleton hierarchy for owner review.

## 2. Canonical Single-Rig Display & Ghost/Shadow Renderer (`stage.ts`, `rigify.ts`)

- [ ] 2.1 Remove `rigify.skelG` overlap from `points`, `smplx-*`, `mixamo-*`, and `rigify` in `apps/studio/src/engine/stage.ts` and `rigify.ts` so every `BodyRigId` draws one unified 25-joint skeleton/points hierarchy without duplicate dots, dangling leaf sticks, or translucent skull bubbles, and `Skeleton color` tints the active skeleton uniformly.
- [ ] 2.2 Enable `PCFSoftShadowMap`, `ACESFilmicToneMapping`, and 3-point studio lighting (`HemisphereLight` + key shadow light + rim light) in `stage.ts`; replace the flat `z = 2` `depthTest: false` stick projection in `shadowG` with a `ShadowMaterial` deck receiver plus shadow-casting body/capsule geometry and grounded contact discs.
- [ ] 2.3 Update `ghost` rendering (`Ghost · prev key`, `Ghost · next key`, onion peels, reference ghost, orig) to use `depthTest: true, depthWrite: false`, distinct prev/next tints, opacity falloff, and zero dead `scale = 0` sphere meshes.

## 3. Clean Defaults & Control Alignment (`analytics.ts`, `palette.ts`, `App.vue`)

- [ ] 3.1 Set `DEFAULT_LAYERS` in `apps/studio/src/engine/analytics.ts` to all `false`, refine `DEFAULT_PALETTE.laser` in `palette.ts` away from `#39ff14`, and fix `App.vue` `#modeler` watcher so entering `#modeler` does not set `ui.setVisible("stage.grid", true)`.
- [ ] 3.2 Align control labels in `apps/studio/src/App.vue` (`Skeleton`, `Ghost · prev key`, `Ghost · next key`, `Ground shadow`) and visually differentiate `Figurine points` (`figInStage`) from live animated `Points`.

## 4. Verification

- [ ] 4.1 Add unit assertions in `apps/studio/test/` covering `DEFAULT_LAYERS`, single-rig visibility states, shadow toggle behavior, and ghost depth flags; capture before/after browser screenshots in light and dark themes (`1440x900`).
- [ ] 4.2 Run `pnpm --filter @breakfloor/studio test`, `pnpm --filter @breakfloor/studio typecheck`, `pnpm --filter @breakfloor/studio build`, and `openspec validate --all --strict`.

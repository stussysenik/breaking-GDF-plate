## 1. Inventory and safety

- [x] 1.1 Inventory raw controls in `apps/studio/src/App.vue` (range/checkbox/number/text/select/button) and map each to PrimeVue component
- [x] 1.2 Decide naming strategy for local `Panel`/`Slider` primitive conflicts (explicit alias/import or rename) — App.vue uses PrimeVue auto-import; UiKit aliases local-colliding names with `P*` imports

## 2. Range and numeric controls

- [x] 2.1 Replace range inputs with PrimeVue `Slider` (joint X/Y/Z sliders, peel count, frame scrub, timeline zoom, modeler joint sliders)
- [x] 2.2 Replace numeric inputs with PrimeVue `InputNumber` where appropriate (joint targets, brush falloff, retime, frame count, bake step, revs/sec/step)

## 3. Boolean and selection controls

- [x] 3.1 Replace boolean checkboxes with PrimeVue `Checkbox` or `ToggleSwitch` (overlay/video/ghost/deck/grid/pose/snap/tween/loop etc.)
- [x] 3.2 Replace remaining raw selects with PrimeVue `Select` (joint pick, mechanism selects, library filters, reference/plant/lattice/pane selects)

## 4. Text/action/structure components

- [x] 4.1 Replace clip name editor with PrimeVue `Inplace` + `InputText`
- [x] 4.2 Replace inspector panel rail with PrimeVue `Tabs` (or Tab components) while preserving `activePanel`/`uiRegistry` behavior
- [x] 4.3 Use PrimeVue `Button`/`Divider`/`Tag`/`MeterGroup`/`ProgressSpinner` consistently in studio flows (extend existing usage) — native action buttons converted to PrimeVue Button in App.vue/FigurineEditor/UiConsole/MultiviewStage/PoseShelf; Divider/Tag/SpeedDial/StatusStrip(MeterGroup)/JobStrip(ProgressSpinner) already present

## 5. Design system and cleanup

- [x] 5.1 Add/adjust PrimeVue token mappings in `packages/ui/src/preset.ts` and base styles in `packages/ui/src/styles/index.css` if replaced components need spacing/color fixes
- [x] 5.2 Remove dead raw-control CSS and keep style hooks minimal

## 6. Verification

- [x] 6.1 `pnpm --filter @breakfloor/studio typecheck` passes
- [x] 6.2 `pnpm --filter @breakfloor/studio build` passes
- [x] 6.3 Browser smoke: scrub/play, joint sliders, toggles, clip rename, panel/tab switch show expected behavior (dev server 127.0.0.1:4175, Play/combobox toggle/clip Inplace rename verified via chrome-devtools)

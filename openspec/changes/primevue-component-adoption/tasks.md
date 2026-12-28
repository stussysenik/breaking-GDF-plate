## 1. Inventory and safety

- [ ] 1.1 Inventory raw controls in `apps/studio/src/App.vue` (range/checkbox/number/text/select/button) and map each to PrimeVue component
- [ ] 1.2 Decide naming strategy for local `Panel`/`Slider` primitive conflicts (explicit alias/import or rename)

## 2. Range and numeric controls

- [ ] 2.1 Replace range inputs with PrimeVue `Slider` (joint X/Y/Z sliders, peel count, frame scrub, timeline zoom, modeler joint sliders)
- [ ] 2.2 Replace numeric inputs with PrimeVue `InputNumber` where appropriate (joint targets, brush falloff)

## 3. Boolean and selection controls

- [ ] 3.1 Replace boolean checkboxes with PrimeVue `Checkbox` or `ToggleSwitch` (overlay/video/ghost/deck/grid/pose/snap/tween/loop etc.)
- [ ] 3.2 Replace remaining raw selects with PrimeVue `Select` (joint pick, mechanism selects, any remaining native selects)

## 4. Text/action/structure components

- [ ] 4.1 Replace clip name editor with PrimeVue `Inplace` + `InputText`
- [ ] 4.2 Replace inspector panel rail with PrimeVue `Tabs` (or Tab components) while preserving `activePanel`/`uiRegistry` behavior
- [ ] 4.3 Use PrimeVue `Button`/`Divider`/`Tag`/`MeterGroup`/`ProgressSpinner` consistently in studio flows (extend existing usage)

## 5. Design system and cleanup

- [ ] 5.1 Add/adjust PrimeVue token mappings in `packages/ui/src/preset.ts` and base styles in `packages/ui/src/styles/index.css` if replaced components need spacing/color fixes
- [ ] 5.2 Remove dead raw-control CSS and keep style hooks minimal

## 6. Verification

- [ ] 6.1 `pnpm --filter @breakfloor/studio typecheck` passes
- [ ] 6.2 `pnpm --filter @breakfloor/studio build` passes
- [ ] 6.3 Browser smoke: scrub/play, joint sliders, toggles, clip rename, panel/tab switch show expected behavior

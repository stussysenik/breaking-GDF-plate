## Why

Studio UI mixes PrimeVue (`Select`, `Tag`, `Divider`, `SpeedDial`, `ProgressSpinner`, `MeterGroup`) with many raw HTML controls in `apps/studio/src/App.vue` (200+ input/select/button elements). The inconsistency makes styling, accessibility, and interaction states drift from the Breakfloor PrimeVue preset/tokens.

## What Changes

- Replace raw form controls in Studio with PrimeVue components where behavior matches: range inputs -> `Slider`, checkboxes/toggles -> `Checkbox` or `ToggleSwitch`, text/number inputs -> `InputText`/`InputNumber`, selects -> `Select`, clip name edit -> `Inplace` + `InputText`, action buttons/groups -> `Button`/`ButtonGroup`/`SplitButton` where useful.
- Use PrimeVue layout/data components where they clarify structure: `Tabs`/`TabPanel` for inspector sections (or keep rail but render with PrimeVue primitives), `Divider`, `Tag`, `MeterGroup`, `ProgressSpinner`, `SpeedDial` in real flows.
- Keep local primitives only when PrimeVue has no equivalent or conflicts require wrapping; resolve `Panel`/`Slider` name collisions (local primitives vs PrimeVue) with explicit aliases/wrappers.
- Preserve existing behavior, keyboard flow, and `uiRegistry` visibility wiring.

## Capabilities

### New Capabilities

- `studio-primevue-components`: Studio controls render through PrimeVue components mapped to Breakfloor tokens/preset.

### Modified Capabilities

- `studio-ui-registry`: registered UI elements may change implementation component but keep ids/labels/behavior.

## Impact

- **App code**: `apps/studio/src/App.vue` (primary), `apps/studio/src/components/StatusStrip.vue`, `apps/studio/src/components/JobStrip.vue`, `apps/studio/src/components/UiKit.vue`, possible small wrappers under `apps/studio/src/components/primitives/`.
- **Design system**: `packages/ui/src/preset.ts`, `packages/ui/src/styles/index.css`, `packages/ui-tokens/src/tokens/*` (only if missing token roles).
- **Contracts**: none (no Python/gateway/record format changes).
- **Verification**: `pnpm --filter @breakfloor/studio typecheck`, `pnpm --filter @breakfloor/studio build`, browser smoke for studio controls (sliders, toggles, keyframe edit, playback, panel switching).

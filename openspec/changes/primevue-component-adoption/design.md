## Context

`App.vue` owns most Studio controls and currently mixes raw HTML inputs with some PrimeVue components. PrimeVue is already installed globally (`apps/studio/src/main.ts`, `installBreakfloorUi`) and auto-imported (`apps/studio/vite.config.ts` PrimeVueResolver). Breakfloor tokens/preset exist (`packages/ui-tokens`, `packages/ui/src/preset.ts`).

## Goals / Non-Goals

**Goals:**
- Replace raw controls with PrimeVue equivalents in small verified batches.
- Keep state wiring (`ref`/`computed`/handlers) and `uiRegistry` IDs/behavior intact.
- Use PrimeVue variety where it improves clarity (`Slider`, `Select`, `Checkbox`, `ToggleSwitch`, `InputNumber`, `InputText`, `Inplace`, `Tabs`, `Divider`, `Tag`, `MeterGroup`, `ProgressSpinner`, `SpeedDial`, `Button`).

**Non-Goals:**
- No domain logic changes (physics, solver, record format, routing semantics).
- No full App.vue decomposition in this change.
- No new dependencies.

## Decisions

- **Batch by control family**: sliders first, then boolean toggles, then text/number/selects, then structural components (Tabs/Inplace/Divider/Button groups). Rationale: small diffs, easy verification.
- **Explicit aliases for collisions**: local `Panel.vue`/`Slider.vue` primitives conflict with PrimeVue names. Use explicit imports/aliases in mixed files; prefer renaming local primitives only if churn stays small.
- **Behavior parity over visual novelty**: keep existing handlers (`setJoint`, `scrubTo`, `setPeels`, `toggleTheme`, etc.) and only swap control components.
- **Token-driven styling**: adjust `packages/ui/src/styles/index.css` / `apps/studio/src/style.css` only where PrimeVue default spacing conflicts with studio density.

## Risks / Trade-offs

- [Large App.vue template] -> mechanical batch edits, typecheck/build after each batch.
- [Name resolution ambiguity] -> explicit imports/aliases; avoid relying on auto-resolver in collision-prone files.
- [UX regressions from component semantics] -> keep labels/titles/aria, test keyboard/mouse on changed controls.
- [PrimeVue prop differences] -> use `v-model`/`model-value` per component API; verify in browser.

## Migration Plan

1. Inventory raw controls and map to PrimeVue equivalents.
2. Replace sliders and numeric ranges.
3. Replace boolean toggles and text/number/select controls.
4. Add structural PrimeVue (`Tabs`/`Inplace`/`Divider`/button variants) in inspector/timeline areas.
5. Resolve naming conflicts and clean styles.
6. Typecheck/build and smoke test.

Rollback: revert the change commits (no data/schema migration).

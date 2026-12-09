## Why

The Studio's whole surface lives inline in `apps/studio/src/App.vue` (1391 lines): every view, rail, HUD label and panel is placed ad hoc, so nobody can say what is on screen, why, or how to get it back. The owner wants scriptability over the UI itself: one central place that knows where every element lives, lets you tick it on or off when the screen is cluttered, and logs every change so the layout is recoverable. WYSIWYG is the point: the console must show exactly what the stage shows, never leave the user guessing.

## What Changes

- **Primitives first**: `surface`, `panel`, `rail`, `segmented`, `row`, `value`, `slider`, `tile`, `key`, `playhead`, `pill`, `command` as small Vue components on the existing `packages/ui-tokens` tokens; every view is composed by stacking them.
- **Central UI registry** (`apps/studio/src/engine/uiRegistry.ts`): every element declares an id, a region (stage, rail, sidebar, HUD, timeline, console, overlay), a priority, ownership (which view/panel it belongs to), default visibility and an accessible label. Views, panels, HUD labels and sidebars are all entries; nothing renders that is not registered.
- **Settings logger**: every registry mutation (toggle, placement, size, focus) is appended to a bounded, timestamped log; the log exports and imports as JSON so a layout can be replayed, diffed and restored.
- **Admin console**: a searchable panel grouped by region listing every registered element with a checkbox; toggling takes effect immediately on the live stage (WYSIWYG), and the console highlights what is currently visible versus hidden.
- **Command palette** (`Cmd/Ctrl+Shift+P`): fuzzy-find any registered element, view or command; run, show, hide, focus, or jump to it. Keyboard-first: arrows move, Enter runs, Esc closes, and the palette never traps focus.
- **Central navigation**: one view table drives the rail, the hash route (`#studio`, `#library`, ...), and the palette; selecting a view swaps exactly one panel and the rail marks what is active. Deep links and back/forward keep working.
- **Accessibility**: every control has a name, focus stays visible, the palette and console are fully operable by keyboard and screen reader (roles, `aria-checked`, live announcements for toggles), and motion respects `prefers-reduced-motion`.
- **Incremental migration**: the Studio shell (rail + HUD + status) is rewired first, then Body/Key/Forces/Ghost/Music/Trail move onto registered panels; legacy behavior is preserved view by view and verified in the browser after each step.

## Capabilities

### New Capabilities

- `studio-ui-registry`: the central registry, settings log, admin console, command palette, view navigation and accessibility contract that compose the Studio UI from registered primitives.

### Modified Capabilities

<!-- none: no archived Studio capability exists yet -->

## Impact

- **App code**: `apps/studio/src/App.vue` (shell decomposed), new `apps/studio/src/engine/uiRegistry.ts`, `apps/studio/src/components/primitives/*.vue`, `apps/studio/src/components/UiConsole.vue`, `apps/studio/src/components/CommandPalette.vue`; `engine/views.ts` and `engine/routing.ts` extended from the same view table.
- **Contracts**: none; no Python, no record format, no gateway change.
- **Dependencies**: none added; Vue and `packages/ui-tokens` already in place.
- **Verification**: `pnpm --filter @breakfloor/studio typecheck`, browser probe (no page errors, palette opens on Cmd+Shift+P, a toggled element appears/disappears live), and an owner visual pass on the composed shell.

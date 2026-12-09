## 1. Registry core

- [x] 1.1 Add `apps/studio/src/engine/uiRegistry.ts`: typed `UiElement` (id, region, owner, label, priority, visible, defaultVisible), `register`, `setVisible`, `toggle`, `state`, `subscribe`, `log`, `exportLog`, `importLog`; headless check script covering register/toggle/replay round-trip
- [x] 1.2 Add the bounded settings log (ring buffer, `{ at, id, from, to, why }`) and prove export → reset → import reproduces element states
- [x] 1.3 Register the current Studio shell entries (rail, HUD, status, timeline, each existing panel) without changing the rendered markup

## 2. Primitives

- [x] 2.1 Add `components/primitives/` for `surface`, `panel`, `rail`, `segmented`, `row`, `value`, `slider`, `tile`, `key`, `playhead`, `pill`, `command` on `packages/ui-tokens`
- [x] 2.2 Give each primitive its accessibility contract: element role, accessible name, `aria-checked`/`aria-current` where stateful, focus-visible styling, reduced-motion guard
- [x] 2.3 Render one existing view (Body) from primitives as the proof; keep the legacy view until the owner compares them

## 3. Admin console

- [x] 3.1 Add `components/UiConsole.vue`: elements grouped by region with a checkbox, visible/hidden counts, and search over id and label
- [x] 3.2 Wire console toggles to the registry so the stage updates in the same tick; browser probe asserts the toggled element disappears/appears and the row state follows
- [x] 3.3 Announce toggle state changes for assistive technology and show the last log entries in the console footer

## 4. Command palette

- [x] 4.1 Add `components/CommandPalette.vue` opened by `Cmd/Ctrl+Shift+P`, fuzzy over registered elements, views and non-destructive commands
- [x] 4.2 Implement keyboard behavior (arrows, Enter, Esc) and focus restore to the opener; probe covers open → search → run → focus returned
- [x] 4.3 Register the palette and console themselves in the registry so they are inspectable like every other element

## 5. Navigation

- [x] 5.1 Move the view table to `engine/views.ts` as the canonical `VIEWS` list `{ id, label, hash, icon, panel }` and derive the rail from it
- [x] 5.2 Derive hash routing from the same table in `engine/routing.ts`; unknown hash falls back with a visible note
- [x] 5.3 List view jumps in the palette and prove deep links (`#forces`, `#library`) open the matching view with the rail marked active

## 6. Panels and timeline

- [ ] 6.1 Migrate Body, Key, Forces, Ghost, Music and Trail to registered panels swapped one at a time by the rail
- [ ] 6.2 Register timeline children separately (playhead, key ticks, region handles, markers, transport) and move the transport onto them
- [ ] 6.3 Make async work honest: bundle/rig/motion/solve states (`idle | loading | done | error`) visible in the status area and the log, never background-silent

## 7. Verification

- [ ] 7.1 `pnpm --filter @breakfloor/studio typecheck` and `build` pass
- [ ] 7.2 Browser probe: no page errors on load, palette opens on Cmd+Shift+P, a console toggle updates the stage live, layout export/import round-trips
- [ ] 7.3 Owner visual pass on the composed shell and the console; verdict recorded before the change is archived

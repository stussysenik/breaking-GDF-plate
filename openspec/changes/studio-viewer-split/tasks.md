# Tasks

## 1. Routes

- [ ] 1.1 Add `studio-2d`, `studio-3d` and `ground-force` to `VIEWS` in `apps/studio/src/engine/views.ts` with unique ids, hashes and panels
- [ ] 1.2 Register `view.studio-2d`, `view.studio-3d` and `view.ground-force` in `UI_ELEMENTS` so the rail shows them
- [ ] 1.3 Extend `views.check.ts` and `uiRegistry.check.ts` if a new invariant is needed; run `views.check`, `panels.check`, `uiRegistry.check`

## 2. Space matching

- [ ] 2.1 Make the studio main visible for all viewer routes (`isViewer`), keeping `#library`, `#deck`, `#diagnostics`, `#import`, `#rig`, `#modeler` unchanged
- [ ] 2.2 On route entry: `#studio-2d` → `setSpaceMode("2d")`, `#studio-3d` → `setSpaceMode("3d")`
- [ ] 2.3 Refuse a 2D record on an orbit route with a named card and a link to `#studio-2d`; draw nothing from it

## 3. Ground-force

- [ ] 3.1 On entry: force camera, floor plates on, the stage panel active
- [ ] 3.2 State the force channel being read; no channel → empty state, no zero plate and no fake CoP

## 4. Footage

- [ ] 4.1 Sync every `video[data-footage]` element to the playhead instead of one template ref
- [ ] 4.2 Add the footage pane to the modeler route beside its stage
- [ ] 4.3 Keep footage out of the share link and show a "no footage" state when none is loaded

## 5. Write boundary

- [ ] 5.1 Hide Add key / Copy key / Paste key / Evaluate on viewer routes; keep transport, timeline and scrub
- [ ] 5.2 Confirm the modeler still carries creation (keys, pose, structure, export)

## 6. Share links

- [ ] 6.1 Parse `frame` beside `record` in `routing.ts`; clamp to the record length and note an invalid value
- [ ] 6.2 Cover both in `routing.check.ts`

## 7. Verify

- [ ] 7.1 `pnpm --filter @breakfloor/studio typecheck`
- [ ] 7.2 Run the studio checks (`views`, `routing`, `panels`, `uiRegistry`, `frames`, `library`)
- [ ] 7.3 Live check in Chrome: `#studio-2d`, `#studio-3d`, `#ground-force`, `#modeler` with a 2D and a 3D record
- [ ] 7.4 Append the journal entry and update `DOCS.md`

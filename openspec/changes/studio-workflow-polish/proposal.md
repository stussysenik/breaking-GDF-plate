## Why

Four Studio workflows still stop short of the owner's asks. A record picked in
the web library cannot be handed to the Studio app. The combo queue can only be
appended to and emptied. The timeline has no named clip spans. The mannequin's
muscles are static geometry that ignores the record's real reaction forces.
Each gap is small; together they make the Studio a viewer instead of a workbench.

## What Changes

- **Record handoff**: the Studio reads `?record=<id>` from the URL and opens
  that record once the bundle loads; the web library's Studio button opens the
  Studio app with the picked record's id. The parameter is the only shared
  contract between the two apps.
- **Combo queue editing**: reorder a pick up/down (buttons and keyboard), and
  duplicate a pick in place. The queue stays in memory; no new storage.
- **Clip annotations**: named clips per record, stored in the edits envelope
  beside keys and curves, added at the playhead, renamed and deleted from the
  timeline, and drawn as labelled spans.
- **Muscle activation**: the mannequin's muscle volumes are scaled by the load
  attributed to their limb from the record's force grid, with the attribution
  labelled as derived, never presented as measured per-muscle force.

## Capabilities

### New Capabilities

- `record-handoff`: a record id travelling from the web library to the Studio
  through the URL, and the Studio opening exactly that record.
- `combo-queue`: an editable combo queue with reorder and duplicate.
- `clip-annotations`: named clip spans stored per record and drawn on the
  timeline.
- `muscle-activation`: muscle volumes driven by attributed reaction load, with
  the attribution stated.

### Modified Capabilities

<!-- none -->

## Impact

- **Studio**: `apps/studio/src/App.vue` (startup selection, combo actions, clip
  UI), `apps/studio/src/engine/combo.ts`, `apps/studio/src/engine/edits.ts`
  (clip storage), `apps/studio/src/components/Timeline.vue` (clip spans),
  `apps/studio/src/engine/rigify.ts` + `stage.ts` (activation).
- **Web**: `apps/web/index.html` (library Studio button, `studio-url` meta).
- **Contracts**: no record field changes; clips ride in the existing edits
  envelope, which is local storage, not the record contract.
- **Verification**: `combo.check.ts`, `edits.check.ts`, `rigify.check.ts`,
  `timeline.check.ts` where present, plus `vue-tsc --noEmit` and a live browser
  pass per capability.

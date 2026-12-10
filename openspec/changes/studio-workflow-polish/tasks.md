## 1. Record handoff

- [x] 1.1 Read `record` from `location.search` in `apps/studio/src/App.vue` startup and open the matching record instead of the first one; an unknown id keeps the default and sets a note
  - evidence: `?record=Toprock` selects Toprock; `?record=nope` keeps `85_05` and shows `no record "nope" · opened 85_05`
- [x] 1.2 Make the web library's Studio button open the Studio app with `?record=<id>` (`apps/web/index.html`), with the Studio base URL read from a `studio-url` meta tag
  - evidence: `apps/web/index.html` carries the `studio-url` meta and the handoff URL
- [x] 1.3 Extend `apps/studio/scripts/routing.check.ts`: a `record` param parses to an id, an unknown id is a miss, and the hash view routing is unchanged
  - evidence: `routing.check.ts` 12/12

## 2. Combo queue

- [x] 2.1 Add `moveCombo(i, delta)` and `duplicateCombo(i)` in `apps/studio/src/App.vue`; moving against an end is a no-op
  - evidence: `movePick`/`duplicatePick` live in `apps/studio/src/engine/combo.ts`; browser reorder + duplicate verified in Library
- [x] 2.2 Add up/down/duplicate controls on each combo chip with keyboard access, and keep the existing remove
  - evidence: `↑`/`↓`/`⧉`/`×` chips in `App.vue`; `Airflare, Arm wave 1` reordered then duplicated in the browser
- [x] 2.3 Add `apps/studio/scripts/combo.check.ts`: reorder preserves picks, end moves are no-ops, duplicate inserts after
  - evidence: `combo.check.ts` 12/12

## 3. Clip annotations

- [x] 3.1 Add `Clip { start: number; name: string }` to the edits envelope in `apps/studio/src/engine/edits.ts`; load/save keeps old envelopes valid with no clips
  - evidence: `edits.check.ts` 7/7; an envelope without clips reads as `[]`
- [x] 3.2 Add clip actions in `App.vue`: add at the playhead, rename, delete; clips restore with the record
  - evidence: browser added `clip 1`, renamed to `windup`; the span and chip survived a reload
- [x] 3.3 Draw labelled clip spans in `apps/studio/src/components/Timeline.vue`, each ending at the next clip's start or the last frame
  - evidence: `.timeline-clip` span rendered on the Timeline with its name
- [x] 3.4 Round-trip check: an envelope without clips reads as an empty list, one with clips restores starts and names
  - evidence: `edits.check.ts` 7/7

## 4. Muscle activation

- [x] 4.1 Attribute each frame's force tiles to the nearest contacting limb (`contacts.ts` rows) and normalize per limb
  - evidence: `apps/studio/src/engine/activation.ts`; `rigify.check.ts` 71/71 covers attribution
- [x] 4.2 Scale the Rigify mannequin's muscle volumes per limb from that activation in `rigify.ts`, rest scale when a frame has no forces or contacts
  - evidence: `setActivation` in `rigify.ts` (`ACTIVATION_GAIN = 0.5`); no load or no contacts = rest
- [x] 4.3 Label the readout as attributed by tile proximity, never as measured per-muscle force
  - evidence: readout reads `Muscle activation · l_leg 72% · r_leg 28% · attributed by tile proximity, not measured per muscle`
- [x] 4.4 Extend `apps/studio/scripts/rigify.check.ts`: a loaded limb thickens, an empty frame is rest, scales stay finite
  - evidence: `rigify.check.ts` 71/71

## 5. Verification

- [x] 5.1 Run every check script plus `vue-tsc --noEmit` and record the counts
  - evidence: typecheck 0; combo 12/12, contacts 8/8, edits 7/7, figure 47/47, footprint 13/13, jobs 14/14, library 46/46, palette 90/90, panels 7/7, rigify 71/71, routing 12/12, smplx 17/17, uiRegistry 13, views 7/7
- [x] 5.2 Browser pass on each capability: deep link, combo reorder, clip span, activation; screenshots kept
  - evidence: deep link + miss note, combo reorder/duplicate, clip add/rename/reload, activation readout `l_leg 72% · r_leg 28%` on Toprock frame 87
- [x] 5.3 Append the dated `JOURNAL.md` entry and commit each capability separately
  - evidence: `4501d40` `6ea9c84` `353bebf` `9b9c718` `8945b0c` `8a00ad1`; journal entry staged line-by-line over another agent's unstaged entry

## 1. Pure Sequence & Gap Engine (`sequence.ts`, `edits.ts`, `keysfile.ts`)

- [x] 1.1 Create `apps/studio/src/engine/sequence.ts` with `SequenceClip`, `SequenceGap`, `sequenceGaps`, `appendClipToSequence`, `resizeGapInSequence`, `closeGapInSequence`, `insertGapInSequence`, `removeClipFromSequence`, and optional pelvis XY seam alignment (`alignPoseXY`).
- [x] 1.2 Extend `apps/studio/src/engine/edits.ts` and `apps/studio/src/engine/keysfile.ts` to persist `clips` (`SequenceClip[]`), `gapEases`, and `total` safely while remaining backward-compatible with legacy `breakfloor.edits:*` and `breakfloor.keys` envelopes.
- [x] 1.3 Add `apps/studio/test/sequence.test.ts` covering duplicate clip appends (two distinct spans), blank-starter frame-0 append, gap derivation, resize/close/insert ripple shifts, XY continuity, and persistence roundtrips.

## 2. Stage & History Integration (`stage.ts`, `easing.ts`)

- [x] 2.1 Update `apps/studio/src/engine/stage.ts` (`EditState`, `history`, `poseAt`, `appendMotion`, `rekey`, `importKeys`, `exportHistory`) so `clips` and `gapEases` ride every undo/redo snapshot atomically and gap frames interpolate using the selected gap transition ease (`auto` | `smooth` | `linear` | `hold`).
- [x] 2.2 Ensure `stage.appendMotion` / sequence sync keeps `tween` and `loopRange` valid for the entire sequence (`0..total-1`) so sequential playback runs uninterrupted across Clip 1 -> Gap -> Clip 2 -> ...

## 3. Modeler Append Workflow & Gap Selection UI (`App.vue`, `ModelerTimelines.vue`, `automation.ts`)

- [x] 3.1 Update `appendRecordToMove` in `apps/studio/src/App.vue` so appending onto an unedited blank starter replaces the 120-frame neutral scaffold at frame `0`, appending onto a non-keyed active record promotes its active frames into Clip 1 keys first, and `Gap (f)` + `Continue XY` apply cleanly on each append.
- [x] 3.2 Replace label-grouped `Segments` in `App.vue` and `ModelerTimelines.vue` with instance-backed `Clips & Gaps` chips and interactive timeline clip/gap blocks, adding the contextual gap toolbar (`Frames`, `Close gap`, `Insert gap`, `Ease`, `Bridge key`, `Preview transition`).
- [x] 3.3 Add `selectClip`, `selectGap`, `resizeGap`, `closeGap`, `insertGap`, and `deleteClip` bindings + snapshot state (`clips`, `gaps`, `selectedGap`) in `apps/studio/src/engine/automation.ts` and `App.vue`; add a multi-clip + gap `ui-recipe` and update `apps/studio/test/automation.test.ts`.

## 4. Verification

- [ ] 4.1 Verify in headless Chrome against `#modeler`: open blank move -> `Append clip` -> `Append clip` -> verify frame-0 start, two distinct clip blocks, continuous playback across both clips, insert/select/resize/close gap, undo/redo, and capture before/after screenshots.
- [x] 4.2 Run `pnpm --filter @breakfloor/studio test`, `pnpm --filter @breakfloor/studio typecheck`, `pnpm --filter @breakfloor/studio build`, and `openspec validate --all --strict`.

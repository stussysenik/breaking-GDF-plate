## Why

Appending animations sequentially in `/modeler` breaks in multiple places at once: starting on a blank move (`Authored N` = `120` frames with 1 key at frame `0`) places the first appended clip at frame `120` behind a 4-second dead gap (`App.vue:1896`, `stage.ts:2238`); opening a clip with `Open as keys` unchecked and appending leaves Clip 1 unkeyed; appending the same clip twice merges both clips into one span because `ModelerTimelines.vue:42` and `keysfile.ts:28` group strictly by identical `keyLabels` strings; `edits.ts` drops `totalOverride` and clip boundaries on reload; and there is no model or UI for **selecting, resizing, bridging, or closing a gap** between clips. As a result, chaining `Append clip` -> `Append clip` -> `Append clip` produces broken gaps, merged labels, teleporting seams, and no way to edit transitions.

## What Changes

- **First-class clip sequence & gap model (`apps/studio/src/engine/sequence.ts`, `edits.ts`, `keysfile.ts`, `history.ts`)**: Store ordered clip instances (`SequenceClip`: unique `uid`, `sourceId`, `name`, `category`, `startFrame`, `endFrame`) independently of `keyLabels`, derive every non-empty interval before the first clip or between consecutive clips as an explicit selectable **`SequenceGap`** (`id`, `from`, `to`, `frames`, `prevClipUid`, `nextClipUid`, `ease`), and carry `clips[]` + `total` through `stage` undo snapshots (`history.ts`), `localStorage` (`edits.ts`), and `breakfloor.keys` (`keysfile.ts`).
- **Clean sequential `Append clip` + `Append clip` (`App.vue`, `stage.ts`)**:
  - Appending onto an unedited blank starter (`Authored N` with only frame `0` neutral key and zero clips) places Clip 1 cleanly at **frame `0`** (no phantom 120-frame empty gap).
  - Appending onto a non-keyed active record promotes its active frames into Clip 1 keys before appending Clip 2, so every clip in the sequence lives on one unified timeline.
  - Consecutive appends of the same or different clips remain separate numbered instances (`1 · Clip A`, `2 · Clip A`, `3 · Clip B`), separated by an optional configurable **Append gap** (`0` frames direct seam by default, or `N` transition frames), with optional **Continue XY** pelvis continuity so Clip 2 picks up where Clip 1 ended instead of snapping across the floor.
  - Synchronize `tween = true` across stage and UI, keep full-sequence playback range (`0 .. total - 1`) intact, and play `Clip 1 -> Gap -> Clip 2 -> ...` smoothly one after another.
- **First-class Gap Selection & Transition Editing (`App.vue`, `ModelerTimelines.vue`, `automation.ts`)**: Make every gap clickable on the `Motion` track and in the `Segments & Gaps` bar; when a gap is selected, show its frame span and bounding clips and provide one-click **Resize gap** (ripple-shifting downstream clips/keys), **Close gap** (ripple-delete to `0 f`), **Insert gap** between adjacent clips, **Transition ease** (`auto`, `smooth`, `linear`, `hold`), **Bridge midpoint key**, and **Preview transition** playback across `[prevEnd - 6 .. nextStart + 6]`.

## Capabilities

### New Capabilities

- `clip-sequencing`: Ordered clip instance sequence, explicit derived gaps, clean blank-starter replace-at-0 append, XY seam continuity, continuous multi-clip playback, gap selection/resize/ripple-close/transition blending, and undo/persistence integration.

### Modified Capabilities

- `workbench-editor`: Update `/modeler` `Append clip` workflow, replace label-grouped `Segments` with instance-backed `Clips & Gaps` selection chips, add gap/transition controls and `bfUi` automation commands, and update `ui-recipes` verification.

## Impact

- **Engine & contracts**: New pure `apps/studio/src/engine/sequence.ts`; updates to `stage.ts`, `edits.ts`, `keysfile.ts`, `easing.ts`, `automation.ts`, and `packages/contracts/src/index.ts` (optional additive `Clip` / `Gap` metadata).
- **UI**: `apps/studio/src/App.vue` (`appendRecordToMove`, `Segments & Gaps`, gap inspector strip, clip actions) and `apps/studio/src/components/ModelerTimelines.vue` (consuming explicit `clips` and `gaps` + emitting `selectclip` / `selectgap`).
- **Tests & recipes**: New unit suite `apps/studio/test/sequence.test.ts`; updated `apps/studio/test/automation.test.ts` and `ui-recipes/modeler-segments-beat.json`; headless + browser end-to-end verification of `Append clip` -> `Append clip` -> gap select/resize/close/playback.

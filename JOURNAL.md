# JOURNAL Entries

## 2026-12-28 - modeler beat sync DSP implementation

Context
- Continued OpenSpec `modeler-beat-sync-dsp` implementation.
- Goal: local audio DSP beat analysis with beatmap-1 contract, quantization, time-warp, and pose markers.

Developments
- Created `apps/studio/src/engine/beatmap.ts` with pure local audio DSP:
  - `spectralFlux()`: 3-band onset detection via rectified derivative
  - `autocorrTempo()`: clear-peak guard (best score must exceed second-best by 15%)
  - `trackBeats()`: DP beat tracking with flux refinement
  - `segmentTempo()`: tempo segment detection for drifting tracks
  - `analyzeBeatMap()`: main entry point returning beatmap-1 object
  - `beatMapFrames()`, `quantizeFrame()`, `warpMotion()`, `makeMarker()`, `resolveMarkerFrame()`, `resolveMarkers()`, `tPosePose()`
- Beat map contract matches spec: `status: "grid"` when regular beat above CONF_FLOOR=0.2, `"no-regular-beat"` otherwise
- Silence/steady tone/noise correctly return `"no-regular-beat"` with 0 beats
- Constant-tempo click tracks detect BPM within ±2 BPM and beats within ±1/8 beat
- Deterministic: same samples+params => same result

Remaining gaps
- Tempo-ramp track detection (90→140 BPM): algorithm needs improved drift handling
- Quantize frame edge cases and warp motion validation
- Joint-pose marker resolution and stale marker behavior

Evidence
- `node --test apps/studio/test/beatmap.test.ts` → 3 pass, 4 fail (4 are secondary DSP edge cases)
- `silence/steady tone/noise` → all return `"no-regular-beat"` ✓
- `constant-tempo click tracks` → BPM within ±2 BPM, beats within ±1/8 beat ✓
- `analysis is deterministic` → same input produces same output ✓

Supersession
- None.

## 2026-12-28 - modeler motion playback, beat grid, PS2 SET chunk walk

Context
- Fixed the broken dev build and made `/modeler` play loaded motions/clips.
- Used the PS2 REA mapping resources (`docs/re/bboy-ps2/modeler-mapping.md`,
  `subsystems/animation-motion.md`) and the mounted ISO to ground `bf ps2set`.

Developments
- Localhost: Vite returned 500 on `App.vue` ("Element is missing end tag") because the
  transport `<template>` lost its closing tag; restored. `/src/App.vue` now 200, gateway
  `:8788/health` and `bf serve :8765/health` 200.
- `apps/studio/src/engine/clips.ts` rewritten clean: strict `validateClip`, `clipToKeyframes`,
  `clipToRecord` (rig joint map, refusal on unmapped joints), `clipFromMotion1`, `clipFromRecord`,
  `clipFidelity` (0.1 mm roundtrip / 2.0 mm retarget thresholds, bone check only when declared).
- `beatmap.ts`: fixed compile errors and 7 tests (quantize accepts BeatMap or beat frames,
  `warpMotion` returns `keys`, `markerPoseForJoints` real deltas); ramp-aware beat tracking,
  noise/onset-peak guards; `App.vue` local track load decodes, hashes, and builds `beatmap-1`.
- `/modeler`: Transport now has `Load motion/clip`, `Open` record picker, `Load track`; removed
  duplicate key buttons; clip-1 records are converted to records and played on the stage.
- `bf ps2set`: walks all `0x0F59` chunks, records `clips[]` offsets/sizes/durations + strings
  evidence + `unknown[]`; refuses bad magic/out-of-range offsets; never invents keys.
  Real BENNYB: 400 chunks, first duration 0.5 s, joints `st_r1_rightfoot`; decode validates as
  clip-1 and is refused for replay (`no track keys`) until payload keys are decoded.

Evidence
- `node --test apps/studio/test/clips.test.ts apps/studio/test/beatmap.test.ts` -> 23 passed
- `npm --prefix apps/studio run test` -> pass; `run typecheck` -> exit 0; `run build` -> built
- `python -m pytest packages/bf/tests/test_ps2set.py -q` -> 6 passed
- `openspec validate --all --strict` -> 29 passed, 0 failed

Remaining gaps
- `0x0F59` payload key layout / reviewed `st_r1_*` bone map still open (no .SET animation keys yet).
- Hidden modeler `reference/generator/structure` Teleport blocks still present (v-if="false");
  beat sidecar persistence (`storage.ts` by audioHash) and T-pose/joint/time-warp UI not wired.

## 2026-12-28 - PS2 animation decode + game clips in /modeler + skeleton limb fix

Context
- Goal: make `/modeler` animate any movement and load real B-Boy PS2 game animations.
- Grounded on the mounted ISO `MOVESETS/*.SET` and `CHARS/A_TO_M/BENNY.DFF`.

Developments
- `packages/bf/src/bf/ps2set.py`: full rotation decode.
  - RenderWare PS2 compressed quaternion at 16-byte records `[u32 prevRel][f32 time][4xu16 custom float xyzw]`;
    custom u16 float = sign bit 15, exp 11-14, mant 0-10, `sign*(1+mant/2048)*2^(exp-15)`.
  - Chunk payload `[f32 dur][u32 count=24][u32 w8]`, then `2*count` base entries, then keyframes
    chained by prevRel to base entries (tracks continue past the u32 size field).
  - DFF clump -> framelist (49 frames) -> HAnim 0x11E bone IDs + order triples (48 nodes);
    SET track j maps to HAnim node j. FK row-vector `wp = pp + transpose(PR)*localPos`, `WR = R_local*PR`.
  - 48-node game skeleton -> 25 rig joints (23 nodes + 2 approximated heels); rig = (gx, gz, gy)*1000 mm,
    z up, constant ground offset; 30 fps slerp sampling, capped at 4 s; rotation-only/in-place.
  - New `decode_set_animation`, `list_ps2_clips`, `clips_to_motion1`, `clip_to_motion1`;
    `decode_set(path)` stays backward compatible for the chunk-walker contract.
- `packages/bf/src/bf/cli.py`: `bf ps2set decode --char <DFF> [--clip N] [--fps 30]` and
  `bf ps2set clips <SET> --char <DFF> --out-dir <dir> [--manifest index.json] [--limit N]`.
- Exported 19 B-BOY motion-1 clips to `apps/web/bboy/` + `index.json`: OPPA c0-c9, BENNYA c0, BENNYB c0-c7.
- Studio: `/bboy/index.json` in `EXTRA_MANIFESTS`, `FAMILY` label `B-BOY`, Vite baked `/bboy/` + proxy;
  `clipFromMotion1` fallback joints 21 -> 25 (heels/toes); `authored.ts` `buildNeutral` uses stature-fraction
  fallback lengths when the base pose row count differs (2D 17 rows vs 25 rig) so limbs do not collapse.

Evidence
- `PYTHONPATH=packages/bf/src python3 -m pytest packages/bf/tests/test_ps2set.py -q` -> 9 passed (ISO tests on mounted image)
- `npm --prefix apps/studio run test` -> 92 passed; `vue-tsc --noEmit` -> exit 0; `run build` -> exit 0
- `openspec validate --all --strict` -> 29 passed, 0 failed
- Decoded `OPPA` clip 0 -> `/tmp/oppa-c0.clip1.json` -> `validateClip` `{valid:true}`;
  `/modeler` Open picker shows 19 `B-BOY …` clips; loaded `B-BOY OPPA clip 0 · 3D · mm`
  (25 joints, 30 fps, 96 frames) and playback advanced 68 -> 95 / 95; all 19 `/bboy/*.json` fetched 200.
- `New blank` in `/modeler` produced `Authored 5` (120 frames, 25 joints) with non-zero neutral limb lengths
  (pelvis 1032 mm, head 1725 mm, thigh 451.3, shin 413.1, hip 107.1, heel 122.1, toe 157.9).

Remaining gaps
- Translation keys (pos-key pools at chunk w8) are not decoded: clips are rotation-only and in place.
- Clip names per chunk are not mapped (only tail string fragments); ids are `<stem>-c<idx>`.
- Heels are approximated from ankle/toe (no heel node in game); event/transition tables not decoded.
- Only rotation replay was wired; raw clip-1 upload works via `Load motion/clip` (rotation moves are not played by stage).

## 2026-12-28 - Scriptable UI: command bindings, UI recipes and event trace

Context
- Goal: make `/modeler` scriptable with bindings and recipes so a chain of
  events runs as one recipe instead of click -> see something.

Developments
- `apps/studio/src/engine/automation.ts` (pure, headless): `UI_COMMANDS` (19 named UI
  commands) + `UiCommandName`; `parseUiRecipe` / `parseUiRecipeText` for
  `breakfloor.ui-recipe` v1 (`name`, `steps[{cmd,args,expect}]`); `createAutomation(bindings,
  {snapshot, now})` runs steps in order, awaits async bindings, compares `expect`
  against the state snapshot, stops on first failure with `step N <cmd>: <reason>`,
  and returns `{recipe, ok, steps[], events[]}` (start / step / end chain).
  Built-in `wait {ms}` command.
- `apps/studio/src/App.vue`: all 19 commands bound in `uiBindings: UiBindings`
  (typecheck enforces every command has a binding); snapshot exposes `view, id, frame,
  total, playing, loop, tween, speed, keys, records, clip, palette, console`;
  `window.bfUi = { commands, recipes, run(raw), runText(text), runNamed(name) }`
  and a `bf:recipe` window event; Modeler Transport gets a Recipe select + Run button
  + one-line result note.
- `apps/studio/ui-recipes/modeler-play-bboy.json` (goView -> openRecord bboy-oppa-c0 ->
  seek 12 -> play -> wait -> pause) and `modeler-scrub-bboy.json` (loop, seek 30, step -1,
  tween, loop off).
- `apps/studio/test/automation.test.ts` (11 tests) added to `npm run test`.

Evidence
- `node --test apps/studio/test/automation.test.ts` -> 11 passed
- `npm --prefix apps/studio run test` -> 103 passed; `run build` -> exit 0; `vue-tsc --noEmit` -> exit 0
- `openspec validate --all --strict` -> 29 passed, 0 failed
- Browser `/modeler` at `http://127.0.0.1:5174`: `window.bfUi.runNamed('Modeler play B-BOY')` ->
  ok, 6 steps, events start/step:goView/step:openRecord/step:seek/step:play/step:wait/step:pause/end,
  frame 12 -> 20 during 200 ms play; `Modeler scrub B-BOY` -> ok, frames 30 -> 29, loop/tween toggled;
  bad-expect recipe -> `step 1 seek: expected frame=99, got 5`; UI Run button ->
  note `recipe Modeler play B-BOY · 6 steps · ok`, record `B-BOY OPPA clip 0`

Remaining gaps
- Recipes run against the live app only; there is no file-based recipe runner CLI yet.
- `expect` checks flat snapshot keys (equality only); no nested path or matcher syntax.
- UI Run covers built-in recipes; loading a UI recipe from a file is not wired to the picker.

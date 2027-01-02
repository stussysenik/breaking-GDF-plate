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

## 2026-12-28 - Modeler desk for everyone + full B-Boy clip library

What changed
- Full B-Boy extraction: `bf ps2set library <MOVESETS> --chars <CHARS> --out <dir>`
  (`packages/bf/src/bf/ps2set.py`) decodes every .SET with its character .DFF
  (aliases KAZHIRO->KAZUHIRO, PHYSICX->PHYSIX; OPPA/ENDTHRO/LEGS/MG2 fall back to
  BENNY) and writes one int16-mm binary per moveset plus `manifest.json`
  (format `bboy-motion-bin`, header `BFBB` + version/joints/frames, 16 B).
  Full clip duration is kept: no 4 s cap (`sample_clip_to_rig` default now full).
  Result in `apps/web/bboy/`: 30 movesets, 5074 clips, 189,947 frames, 28 MB,
  manifest 519 KB, longest clip 235 frames (7.8 s).
- `apps/studio/src/engine/bboy.ts`: manifest parser, pure `decodeBboyClip`
  (int16 mm -> 25-joint keypoints), on-demand `loadBboyManifest`/`loadBboyRecord`
  with a per-character binary cache. `mocap.ts` no longer eagerly loads
  `/bboy/index.json`; the Modeler picker lists characters/clips from the manifest
  and fetches a clip only when picked. `uiBindings.openRecord` loads a `bboy-*`
  id on demand so recipes keep working without a preloaded library.
- Modeler desk (`apps/studio/src/App.vue`, `components/ModelerTimelines.vue`):
  - Three named timelines sharing one scale and playhead: Music (beats), Motion
    (open move, frame detail), Keyframes (draggable diamonds, current key number).
    Last edit/undo/redo land on the key track as marks (`actionMarks`).
  - Simple transport: big Play/Pause, step, Add key / Key here, Undo/Redo with
    remaining-step counts and disabled state, frame pill. Copy/Paste key stay in
    the secondary row; Evaluate moved into the Physics box.
  - Physics is off by default (`bf.modeler.physicsOn`, default "0"); every solve
    path (`schedulePhysicsSolve`, `evaluatePhysics`) returns early until ticked;
    stale results clear when switched off. "Moving parts on the stage" checklist
    (COM trail, Leading limb, Limb flow, Laser lattice, XYZ gimbal) in Pose.
  - Modeler picks only its own moves (My moves + New move) or a B-Boy character
    and clip. `Copy motion → keys` samples the open motion onto the keyframe
    timeline (`stage.keyMotion`, every N frames, tween on). Export panel rewritten:
    Save move (keys JSON) + Save motion (motion-1 JSON) with a 2-step guide.
  - Guide bar (1 Pick, 2 Move + Add key, 3 Export), live status line, Haptics
    toggle (`bf.haptics`, on by default; `engine/haptics.ts` uses navigator.vibrate
    where present and is a no-op elsewhere) and vibration on play/step/key/undo/
    redo/export.
  - Mobile-first CSS: single-column Modeler under 767px, 44-52px touch targets,
    full-width pickers/transport, 48px timeline tracks, reduced-motion rule,
    visible focus outlines, slider roles and arrow-key support on each timeline.
- Automation: `UI_COMMANDS` gains `setPhysics`, `setHaptics`, `copyMotionToKeys`;
  snapshot adds `physics`, `haptics`, `historyUndo`, `historyRedo`; new recipe
  `apps/studio/ui-recipes/modeler-make-move.json` (physics off, open
  bboy-bennyb-c93, copy motion to keys step 6 -> 26 keys, seek, undo, redo,
  haptics toggle).

Evidence
- `pytest packages/bf/tests/test_ps2set.py` -> 10 passed (incl. library bundle test)
- `npm --prefix apps/studio run test` -> 103 passed; `npx vue-tsc --noEmit` -> exit 0
- Browser `/modeler` (5174): all 3 UI recipes ok (`Modeler make a move` ok after
  fixing the redo expectation); lazy clip `bboy-sonicb-c260` opened and seeked 5;
  3 timeline rows rendered (Music/Motion/Keyframes); mobile 390px: no horizontal
  overflow (docW 375), Play 200x52, Add key 337x52, Undo 166x48, track 247x48
- Screenshots: `docs/mocks/2026-12-28-modeler-simple/modeler-desktop.png`,
  `modeler-mobile.png`

Remaining gaps
- B-Boy clips stay rotation-only/in place: translation keys (pos-key pools) are
  still undecoded, and clip names/events/transition tables remain unmapped.
- B-Boy library is 28 MB of game data served from apps/web/bboy (research replay).

## 2026-12-28 - Modeler library: mocap, B-Boy, powermoves as keys

Ask
- Add powermoves and all mocap to the library and turn mocap into keyframe positions.

Did
- Modeler picker: `My moves` / `Mocap` / `B-Boy` / `Powermoves` source tabs
  (`PICK_SOURCES`, `pickSource`). Mocap tab lists CMU, BRACE, LAFAN1 and AIST++
  records loaded from manifests; Powermoves tab lists the 2 built-in recipes and
  the 7 server mechanisms (windmill, flare, airflare, headspin, halo, swipe, backspin).
- `Open as keys` checkbox (default on, `bf.modeler.openAsKeys`): opening a
  non-authored motion (mocap or B-Boy) runs `stage.keyMotion(bakeStep, "record")`
  so the open motion becomes pose keys on the Keyframes timeline; 2D BRACE stays
  motion-only with a note. Authored moves keep their own keys.
- `openPowermoveMechanism(slug)`: new authored move, generate mechanism keys, save
  them as that move's edits.
- Library view: new "B-Boy game clips" panel (30 movesets / 5074 clips, character
  and clip selects, Open in Studio / Open as keys in Modeler) and a "Powermoves"
  row with all 7 mechanisms; every motion row gets a `Modeler` button.
- Fixed the blank-move watcher: a picked motion opened into the Modeler from
  another view no longer gets replaced by a new blank move
  (`openingPickedInModeler` guard).
- Automation: `UI_COMMANDS` gains `openMotionAsKeys` and `loadPowermove`;
  snapshot adds `pickSource`, `openAsKeys`; new recipes
  `modeler-mocap-keys.json` (CMU 85_05 step 12 -> 138 keys, B-Boy sonicb-c260 ->
  15 keys, BRACE 2D motion-only) and `modeler-powermove.json` (windmill -> 68 keys,
  arm wave recipe).

Evidence
- `vue-tsc --noEmit` exit 0; `npm --prefix apps/studio run test` 103 passed; build ok
- Browser `/modeler` (5174): 5 UI recipes ok; Library -> Open as keys in Modeler
  opened B-BOY BENNYA clip 0 with 11 keys; mobile 390px no horizontal overflow,
  tabs 166x44, picker 337x44
- Not verified: dropdown option clicks in the embedded browser (overlay CSS
  transitions stay frozen with pointer-events none there); flows tested via
  recipes/bindings

Remaining gaps
- AIST++ 411 clips still load eagerly at startup; B-Boy clips stay rotation-only/in place.

## 2026-12-28 - Game powermoves: full-frame camera, limb bones toggle, append clips

Ask
- Make game powermoves and mocap easy to load, move, arrange, change and export; add a checkbox to turn off the limb directions; keep the skeleton sound.

Did
- `bf ps2set library` marks `powermove` per clip from the pose alone (head below the hips for at least half the clip): 3,173 of 5,074 game clips; `manifest.json` regenerated, clip frames and 30 `.bin` files unchanged. No game move name is invented.
- `bboy.ts` parses `powermove`; Modeler B-Boy tab and Library B-Boy panel get a "Powermoves only" filter (BENNYB 281 of 400; the filter moves to the first character with floor clips).
- Modeler stage: "Limb bones" checkbox (`skeletonOn`, `bf.skeletonOn`) hides the blue bone lines on the anatomical figure; `stage.fitMotion()` frames every frame of the opened motion, and a watcher on `[selectedId, view]` refits on open so inverted clips keep all limbs in frame.
- `stage.appendMotion(items, frames)` and `sampleRecordMotion`: "＋ Append clip" in the Mocap and B-Boy picker tabs appends the picked clip's sampled keyframes after the open move and extends the stage (keys, tween, undo history). Export stays on Save move (keys) and Save motion (motion-1).
- Skeleton check: all 5,074 clips, every frame, all 25 joints have a real point (no zero joint); pytest and studio tests assert complete 25-joint frames and the powermove flag.
- Automation: `UI_COMMANDS` gains `setBones`, `appendClip`; snapshot adds `bones`; recipe `modeler-game-moves.json` (bboy-bennyb-c210 step 6 -> 10 keys, bones off, append bboy-sonicb-c260 -> 25 keys / 134 frames, bones on).

Evidence
- `pytest packages/bf/tests/test_ps2set.py` 10 passed; `npm --prefix apps/studio run test` pass; `vue-tsc --noEmit` exit 0; build ok
- Browser `/modeler` (5174): 6 UI recipes ok; screenshot of bboy-bennyb-c210 frame 0 shows the full inverted body in frame with limb bones off; B-Boy tab reads "281 of 400 floor moves"; 390px no horizontal overflow, Append clip 337x44
- Not verified: dropdown option clicks in the embedded browser (frozen overlay transitions); flows tested via bindings/recipes; append tested with two clips only

Remaining gaps
- Game clips stay rotation-only and in place; the GLOBAL.DFF movebook names are not mapped to clip indices yet.
- AIST++ clips still load eagerly at startup.

## 2026-12-28 - B-Boy game loader inside the Transport widget

Ask
- The Transport widget must clearly let you load the motion from the B-Boy game.

Did
- Transport block: new always-visible "B-Boy game" row under the play controls: character select, move select (`◆` marks floor moves), `Load` (opens the game clip as keyframes on the timeline), `＋ Append clip`, `Powermoves only` filter and count (e.g. "281 of 400 floor moves · full length").
- The "Choose a move" picker tabs are now My moves / Mocap / Powermoves only; the old hidden B-Boy tab is gone.

Evidence
- Browser `/modeler` (5174): clicking `Load` opened B-BOY BENNYB clip 0 as 4 keys on 16 frames (Keyframes timeline 4 keys); 6 UI recipes ok; desktop row reads "B-Boy game BENNYB · 400 moves ◆ Move 0 · 16 frames · 0.5 s Load ＋ Append clip Powermoves only 281 of 400 floor moves · full length"; 390px: docW 375, controls 319x44
- `vue-tsc --noEmit` exit 0; build ok; studio tests pass
- Not verified: dropdown option clicks in the embedded browser; selection left at default clip 0

## 2026-12-29 - Creator categories, grounded game clips, powermove rig fixes

Ask
- Categorize the game clip metadata as the creators intended, make the powermove rigging connected and working, and showcase the powermoves accurately (IDEAS/BBOY-2.md).

Did
- `bf ps2set movebook` reads the creators' movebook: GLOBAL.DFF `<Moves>` XML comment sections (TopRock 16, Footwork 38, PowerMove 31, Freeze 17, Diss 4, Entrance 4, Finishing 1 = 111 moves) + per-character moves and input slots from CHARS/*.DFF `<Moves>` lists → `apps/web/bboy/movebook.json`; Library shows "Creator movebook".
- `extract_library`: each clip gets a creator category name from the pose (`category_basis: "pose"`; 5074 clips → PowerMove 3337, TopRock 806, Freeze 567, Footwork 351, Diss 11, Other 2) and is grounded (lowest joint on z=0 every frame) so inverted moves stop floating; `powermove` = PowerMove. Library re-extracted.
- Modeler Transport "B-Boy game" row and Library B-Boy panel: "Powermoves only" checkbox replaced by a Category select (All / PowerMove / Freeze / Footwork / TopRock / Diss with counts); clip labels show the category.
- Rig fixes: generated rigs now set the Tween switch in the UI (recipe `modeler-powermove` returns tween again); "Open as keys" clears restored/previous keys so a clip keys fresh; `fitMotion` frames keyed moves (generated rigs, appended clips); authored Motion row shows stage total + key count; Powermoves tab labels "generated rig / keyed recipe".
- Automation: `setBboyCategory`; snapshot adds `bboyCategory`, `bboyClips`; recipe `modeler-game-moves.json` checks BENNYB counts (PowerMove 309, Freeze 44, all 400).
- Tests: pytest test_ps2set.py 12 passed (classifier, movebook, grounding); studio tests 105 passed; `vue-tsc --noEmit` exit 0; build ok; docs/re/bboy-ps2/subsystems/animation-motion.md dated section added.

Evidence
- Browser `/modeler` (5174): all 6 UI recipes ok; screenshot of bboy-bennyb-c210 frame 0 rests on the floor; row reads "B-Boy game BENNYB · 400 clips | PowerMove · Move 210 · 51 f · 1.7 s | Load | ＋ Append clip | Category All moves · 400"; Library movebook reads "111 moves"; 390px docW 375, row controls 319x44
- Not verified: dropdown option clicks in the embedded browser; categories are pose-derived because SET chunks carry no move ids; root translation keys stay undecoded

Remaining gaps
- MOVESETS/*.SET clip → movebook name mapping is not in the data read so far.
- AIST++ clips still load eagerly at startup.

## 2026-12-29 - Modeler timeline tools: key source labels, multi-key select, copy/cut/paste, saved state

- Key source labels in `apps/studio/src/engine/stage.ts`: `labelKeys`, `keyLabels`, `importKeyLabels`; labels live in undo snapshots (`EditState.labels`, `HistorySnapshot.labels`); labels set for opened clips (`PowerMove · B-BOY BENNYB clip 210`), appended clips, generated rigs, recipes, pasted keys (`pasted · …`)
- Multi-key tools in `stage.ts`: `copyKeys`, `cutKeys`, `deleteKeys`, `pasteKeys`, `keyClipboardCount`; clipboard is offset-based, survives opening another move, pasting past the last frame extends the stage
- `ModelerTimelines.vue`: named source spans behind diamonds, selected-key dots, click = select + seek, Shift-click = range, Ctrl/Cmd-click = toggle, Shift-drag = box select, Ctrl/Cmd+A = all, Esc = clear, Delete = delete keys; info line shows key-at-playhead source and selected frames
- `App.vue` timeline tools row: Select all, Clear selection, Copy keys, Cut keys, Delete keys, Paste at frame N, New move from keys; automation commands `selectKeys`, `clearKeySelection`, `copyKeys`, `cutKeys`, `deleteKeys`, `pasteKeys`, `newMoveFromKeys`; snapshot adds `keysSelected`, `selectedKeyFrames`, `keyClipboard`, `keyLabel`, `keyLabels`
- Saved state: `engine/edits.ts` stores `labels` in the edit envelope (`saveKeyLabels`, `parseKeyLabels`) and in saved undo history; `restoreEdits`/`keepEdits` round-trip labels; `engine/sketch.ts` autosave carries `labels` and `restoreSaved` imports them
- Recipe `apps/studio/ui-recipes/modeler-timeline-tools.json` (17 steps): label, range select, copy, delete, paste, undo/redo with labels, new move from keys, cut, paste, undo, switch record and back with keys + labels restored
- Evidence: `vue-tsc -b && vite build` exit 0; `node --test test/automation.test.ts` 11/11 pass; recipe 17/17 ok in browser on 127.0.0.1:5174; DOM check showed 4 selected dots and spans; real click on key 24 selected it and showed `Paste at 24`; reload with `?record=Authored%2084#modeler` restored 6 keys and span `pasted · PowerMove · B-BOY BENNYB clip 210 · frames 0–50`; autosave JSON carried 6 labels
- Not verified: touch gestures on a phone; Shift-click / Shift-drag / Ctrl-Click with a real mouse (ranges exercised via `selectKeys` recipe command); autosave banner restore path after reload (restoreSaved code path not clicked; edit-envelope reload verified)

## 2026-12-29 - Modeler segments, beat match, clear export pipeline (JSON + video)

- Segments: `engine/keysfile.ts` `keySegments` + `buildKeysFile`/`parseKeysFile`; segment chips under the timelines (`1 · PowerMove · B-BOY BENNYB clip 210 · 0–50 · 10 keys`) select a segment's keys and seek to its start; spans in `ModelerTimelines.vue` are numbered (`Segment 1 · …`)
- Export panel (`apps/studio/src/App.vue` Export): Save move (keys JSON: keys + curves + labels + segments, no music/beat fields), Save motion (motion-1, every frame), Save record (record JSON with keys baked), Save video (WebM via `recordStage`, button restored), Load keys restores keys + curves + labels; status line shows the video note
- Beat match engine (`apps/studio/src/engine/beatmatch.ts`): `gridPoints` (1, 1/2, 1/4, 1/8 beat), `snapToleranceFrames` (80 ms), `planSnap` (moves near keys, keeps far keys, reports conflicts), `evaluateBeatMatch` (on-grid count, mean ± ms, max offset, off-beat rows), `fitKeysToBeats` (first→last key fits N beats from the nearest beat)
- Stage: `rekey(edits, label, { extend })` moves many keys in one undo step, labels follow keys, keys past the end grow the stage; used by Snap keys and Fit keys
- Beat tools UI under the timelines: music label shows bpm, beats, bars, confidence; subdivision select; Snap keys (selected keys or all); Fit [N] beats + Fit keys; readout `on/total on beat · mean ± ms · max f` + off-beat list; automation commands `setSnapSubdivision`, `snapKeysToBeat`, `fitToBeats`; snapshot adds `segments`, `snapSub`, `beatPoints`, `beatOn`, `beatTotal`, `beatNote`
- Recipe `apps/studio/ui-recipes/modeler-segments-beat.json` (8 steps): two segments after append, range select, subdivision, honest no-music refusal of Snap keys / Fit keys
- Test `apps/studio/test/beatmatch.test.ts` (6 tests): grid subdivisions, snap plan, evaluation, fit, a synthetic 92 BPM boom-bap loop detected as grid at 92.31 bpm (12 s, 20 beats, conf 0.93), keys file round-trip without music data
- Evidence: `vue-tsc -b && vite build` exit 0; `node --test test/automation.test.ts test/beatmatch.test.ts` 17 passed; browser 5174: segments chips read `1 · PowerMove · B-BOY BENNYB clip 210 · 0–50 · 10 keys` and `2 · appended · PowerMove · B-BOY SONICB clip 260 · 51–133 · 15 keys`, clicking segment 1 selected 10 keys; loading a synthesized 10 s 92 BPM boom-bap WAV into Modeler read `hiphop-92.wav · 92 bpm · 17 beats / 5 bars · conf 97%`, Snap keys moved 1 key (kept 8 off-beat), Fit 4 beats moved 9 keys to end frame 78 (total 79), undo/redo restored; exports captured in-page: keys JSON 4,669 B (10 keys, 10 labels, 1 segment, no audioHash/beatMap), motion-1 36,961 B (79 frames), record JSON 18,599 B (1 record, 51 baked frames), video WebM 1,447,182 B (`recorded 1.4 MB · f 0–78`), Load keys round-trip `10 keys imported · 10 source labels`
- Not verified: browser download to disk was verified by intercepting the created Blob + filename, not by reading the Downloads folder; real commercial hip-hop tracks (synthetic boom-bap loop used); audio track inside the WebM not decoded; phone/touch layout

## 2026-12-29 - Modeler clean pose-estimation skeleton and layer order

- `apps/studio/src/engine/stage.ts` `buildFigure`: replaced the anatomical build (skull with eye sockets and nasal cavity, jaw, ribs, spine discs, pelvis, paired forearm/shin bones, fingers, toes, muscle volumes) with a clean keypoint skeleton: one straight tapered segment per rig bone (24 bones from `buildSkeleton`) and one plain sphere dot per joint (25 joints, head is one round marker, torso dots larger than distal dots); no face, no ribs, no extra bones
- Layers: body mass is a soft silhouette (opacity `SKEL_BODY = 0.16`, depthWrite off); skeleton sits on top with `depthTest:false, depthWrite:false`, `transparent:true`, bones `renderOrder 3`, joint dots `renderOrder 4`; ghosts paint as thin lines only (no joint dots, `renderOrder 2`); floor shadow (`renderOrder 1`) is lines only
- Fixed layer bug: `setBodyOpacity` now sets `mat.needsUpdate = true` when `transparent` changes, so the translucent body no longer draws opaque over the skeleton; bone and joint materials are always in the transparent pass, so they read over the body
- Skeleton rig with the Skeleton toggle off shows the solid body plus joint knobs only; other body rigs (Points, Rigify, SMPL-X, Mixamo) keep their existing look
- Evidence: `pnpm --filter @breakfloor/studio build` exit 0; `node --test test/automation.test.ts test/beatmatch.test.ts` 17 passed; headless Chromium screenshots on 5174 `#modeler`: default neutral pose and `bboy-bennyb-c210` frame 42 (recipe `openMotionAsKeys` ok, `frame 42 of 50`) show faint body silhouette, cyan limbs with joint dots that sit on the silhouette joints, thin ghost lines, no skull eyes/ribs
- Not verified: phone/touch layout; ghost/reference/peel toggles all on at once in a live browser click-through (logic checked in code only)

## 2026-12-29 - Modeler append clip: always at the end, stage grows by clip length, undo and restore keep it

- Append stays at the end: `appendRecordToMove` (`apps/studio/src/App.vue`) starts the clip on the first frame past the open stage (`from = stage.getTotal()`) and `stage.appendMotion` grows the stage to `from + clip frames`; playhead jumps to the clip start; keys are labelled `appended · <source>`; a refused append (2D stage, empty clip, 3600-frame limit) now shows `append refused: …` with a warn buzz and no success note; the `appendClip` recipe command throws on refusal instead of reporting success
- Undo/redo of append (and insert, cut, repeat, retime) now restores the stage length too: `EditState` in `engine/stage.ts` carries `total`, `restoreHistory` sets `totalOverride`, and `HistorySnapshot`/`StoredHistoryEntry` in `engine/edits.ts` store and validate an optional `total` so saved undo steps keep the length
- Restoring edits keeps appended tails: `stage.importKeys` sets `totalOverride = last key + 1` when restored keys sit past the record's own length (so an authored move with an appended clip reopens at the extended length)
- Evidence: `pnpm --filter @breakfloor/studio build` exit 0; `node --test test/automation.test.ts test/beatmatch.test.ts` 17 passed; headless Chrome on 5174 `#modeler`: open `bboy-bennyb-c210` step 6 gives total 51, keys 10; seek frame 10 then append `bboy-sonicb-c260` step 6 gives total 134, keys 25, frame moved to 51 (the clip start); undo restores total 51 / keys 10; redo restores total 134 / keys 25; second append (`bboy-bennyb-c210` step 10) gives total 185 / keys 31 (134 + 51); `newMoveFromKeys` then switch to another clip and back restores total 134 / keys 25
- Not verified: opening an authored move after a full page reload (same-session record switch verified); phone/touch layout

## 2026-12-29 - Modeler Export panel: format + aspect choice and a live export preview

- Export panel (`apps/studio/src/App.vue`, `#modeler` Export block): one `Format` select (`Keys JSON`, `Motion JSON`, `Record JSON`, `Video WebM`; saved in `bf.modeler.exportFormat`), one `Aspect` select (`Free`, `16:9`, `9:16`, `1:1`; same state as the transport Aspect select), a preview frame, a one-line summary for the chosen format, and two buttons: `▶ Preview` and `⬇ Export <format>`
- Preview: `stage.snapshot(maxW, quality)` in `apps/studio/src/engine/stage.ts` renders the stage at the current frame, fills the `--surface` → `--bg` theme gradient, scales to 360 px wide and returns a JPEG data URL; the preview image follows the playhead, the aspect, the stage length and the open record (about 8 refreshes/s while playing)
- `▶ Preview` plays the export range (region when set, else the whole move) on the stage in the chosen aspect and reports `preview · <format> · <aspect> · frames lo–hi`; `⬇ Export` routes to `exportKeysFile`, `exportMotionFile`, `exportRecord` or `recordStage` and shows the result in the status line
- Summary line per format: keys (`10 keys · 1 segments · 51 frames · 1.70 s @ 30 fps`), motion (`51 frames × 25 joints · 1.70 s @ 30 fps · mm`), record (frames, keys baked), video (`WebM · 16:9 · frames 0–50 · 1.70 s · no music`)
- Automation commands `setExportFormat { format }` and `setExportAspect { aspect }` (`engine/automation.ts` + bindings); snapshot adds `aspect`, `exportFormat`, `exportPreview`, `exportNote`
- Evidence: `pnpm --filter @breakfloor/studio build` exit 0; `node --test test/automation.test.ts test/beatmatch.test.ts` 17 passed; headless Chrome on 5174 `#modeler` with `bboy-bennyb-c210` step 6 at frame 24: 16:9 + video gives preview JPEG 360×202, canvas ratio 1.778, summary `WebM · 16:9 · frames 0–50 · 1.70 s · no music`; 9:16 gives preview 314×558, canvas ratio 0.563, keys summary `10 keys · 1 segments · 51 frames · 1.70 s @ 30 fps`; Export click wrote `keys exported · 10 keys · 1 segments`; Preview click wrote `preview · Keys JSON · 9:16 · frames 0–50`; panel screenshot shows Format, Aspect, preview frame, summary and both buttons
- Not verified: a real WebM download from the Export button after the UI change (same `recordStage` path as before, not re-recorded); phone layout; dark theme preview fill (theme gradient read from CSS vars)

## 2026-12-29 - Modeler timeline clip spans: append after last clip, span extents, click to seek; export style choice

- Timeline clip spans (`apps/studio/src/App.vue`): new `appendSpanClip` adds a clip at the first frame past the last clip's start, so repeated clicks stack clips in sequence without scrubbing; `Add clip` still adds at the playhead; each chip shows its span extent (`start–end`, end = next clip start or the last frame) and clicking that extent seeks the playhead to the clip's start; rename and per-chip delete unchanged; spans still draw on the Timeline
- B-Boy filters (this session): clip option labels carry name, id, category and frames (`BENNYA clip 0 · bboy-bennyb-c0 · TopRock · 61 f`), the character select defaults to `All characters`, `bboyClipsAll` flattens clips across all characters, automation command `setBboyChar { char }` (default `all`) and the ui snapshot add `bboyChar`
- Export style: `exportStyle` ref (`what you see` | `computer vision`), saved in pref `bf.modeler.exportStyle`, Style select in the Export panel next to Format and Aspect; `stage.snapshot(maxW, quality, style)` in `apps/studio/src/engine/stage.ts` fills the snapshot canvas black for `computer vision` (what you see keeps the `--surface` → `--bg` gradient); `refreshExportPreview` passes the style, the preview watch list gains `exportStyle`, the preview note ends with the style label; automation command `setExportStyle { style }`, ui snapshot adds `exportStyle`
- Evidence: `pnpm --filter @breakfloor/studio build` exit 0; `cd apps/studio && pnpm test` 111 pass, 0 fail; browser 127.0.0.1:5174 (timeline.clips feature enabled via `ui.setVisible`): Add clip + two `Append clip` clicks gave chips `clip 1 · 0–1`, `clip 2 · 1–2`, `clip 3 · 2–119`, `.timeline-clip` spans rendered (left/width per span), deleting `clip 1` left `clip 2 · 1–2` and `clip 3 · 2–119`, clicking the `1–2` chip extent seeked the playhead to frame 1; `bfUi.run` `setExportStyle { style: "computer vision" }` ok, export preview corner pixel `[0,0,0,255]`; set back to `what you see`, pixel `[255,255,255]`; Style combobox read `What you see`
- Not verified: B-Boy category counts in the `modeler-game-moves.json` recipe (bboy records were missing after `localStorage.clear()`, so counts read 309 of 400); dropdown option clicks in the embedded browser; touch gestures on a phone


## 2026-12-29 - OpenSpecs for stage display, timeline UI precision, and sequential clip append + gap selection

- Diagnosed root causes behind the four uploaded studio screenshots (`apps/studio`):
  - Stage display (`src/engine/stage.ts`, `rigify.ts`, `analytics.ts`, `src/App.vue`): `rigify.skelG` (23 metarig bones, hanging `hand`/`toe` leaf stubs, `70x80x74` translucent blue `skull` sphere) draws simultaneously over `figure`'s 25 unlit black joint spheres when `bodyRig` is `points`/mesh (`stage.ts:764`); `shadowG` projects a flattened `z = 2`, `depthTest: false` stick skeleton onto the floor mat (`stage.ts:1678`); `ghost` uses `depthTest: false` and `jointScale = 0`; `DEFAULT_LAYERS` turns on neon `#39ff14` `grid` + `com` + `lead` + `gimbal` on first paint; and `App.vue:2507` accidentally toggles `ui.setVisible("stage.grid", true)` on `#modeler` entry.
  - Timeline UI (`src/components/ModelerTimelines.vue`, `Timeline.vue`, `style.css`, `App.vue`): unpadded `0%..100%` tracks clip frame-`0` and end-frame diamonds (`margin-left: -13px`); `.mt-span` labels render underneath colliding `12px` rotated diamonds inside `.mt-keys`; stray `●` `mt-mark` dots overlap the top border; `Timeline.vue` `.timeline-key-label` (`Timeline.vue:135`) is clipped by `overflow: hidden` in `style.css:193` alongside redundant `timeline.clips` annotation `Add clip` / `Append clip` buttons (`appendSpanClip`).
  - Sequential clip append & gaps (`src/App.vue`, `stage.ts`, `edits.ts`, `keysfile.ts`): appending onto an unedited `Authored N` (`120` blank frames, 1 key at `0`) uses `offset = getTotal() = 120`, leaving a 119-frame dead gap before Clip 1; `spans` and `keySegments()` merge repeated appends with matching `keyLabels`; `edits.ts` drops `totalOverride` and clip spans; and there is no gap selection, resize, ripple-close, transition ease, or XY seam continuity model.
- Authored and validated three OpenSpec changes (4/4 artifacts each): `openspec/changes/stage-pro-animation-display/`, `openspec/changes/timeline-precision-ui/`, and `openspec/changes/sequential-clip-append-and-gaps/`.
- Proof: `openspec status --change <name>` 4/4 complete on all three; `openspec validate --all --strict` -> 32 passed, 0 failed.
- Next: owner review of the three OpenSpec proposals/designs/tasks (plus HTML visual mocks before UI code edits), then apply in order (`sequential-clip-append-and-gaps` / `stage-pro-animation-display` / `timeline-precision-ui`).

## 2026-12-29 - Sequential clip append and gap model (core implementation)

- Implemented `openspec/changes/sequential-clip-append-and-gaps` core: added pure sequence engine (`apps/studio/src/engine/sequence.ts`) for clip instances, derived gaps, ripple resize/close/insert, XY alignment helpers, and legacy label fallback.
- Wired persistence and history: `apps/studio/src/engine/edits.ts`, `keysfile.ts`, and `stage.ts` now carry `clips`, `gapEases`, and `total` through undo/redo snapshots, local edit envelopes, and keys JSON; fixed stage history restore bug (`clonePose(e.state.working)`).
- Wired modeler workflow/UI: `apps/studio/src/App.vue` appends onto blank starters at frame 0, materializes non-keyed records before append, supports append gap + Continue XY, syncs clips/gaps in transport, adds Clips & Gaps chips + gap toolbar (resize/close/ease/bridge/preview), and exposes automation commands (`selectClip/selectGap/resizeGap/closeGap/insertGap/deleteClip`); `apps/studio/src/components/ModelerTimelines.vue` renders clip/gap blocks and emits selection events.
- Evidence: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio test` 118 pass / 0 fail (includes `test/sequence.test.ts` 7 pass); `pnpm --filter @breakfloor/studio build` exit 0; `openspec validate --all --strict` 32 passed / 0 failed.
- Not verified: headless Chrome visual flow/screenshots for append->append->gap select/resize/close/playback (task 4.1 left open).

## 2026-12-29 - Append clips auto-adjust timeline

- Fixed `appendRecordToMove` (`apps/studio/src/App.vue`): wraps existing stage motion as Clip 1 when no clips exist and total > 1 (no destructive re-sample), treats empty stage as blank starter (append at 0), computes append via `appendClipToSequence` (`apps/studio/src/engine/sequence.ts`) so clips stack sequentially with no empty space by default
- Fixed `appendClipToSequence` total to `end + 1` (`apps/studio/src/engine/sequence.ts:127`) so append tightens trailing empty space (auto-adjust timeline)
- Evidence: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio test` 118 pass / 0 fail (includes sequence tests)

## 2026-12-29 - Clip and gap removal clarity

- Added selected-clip toolbar with Seek and Remove clip (`apps/studio/src/App.vue`)
- Renamed gap action to "Remove gap" and added "Remove all gaps" (closes gaps sequentially via existing ripple path) (`apps/studio/src/App.vue`)
- Evidence: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio test` 118 pass / 0 fail

## 2026-12-29 - Clip edge snap navigation

- Added Start/End/Prev edge/Next edge clip navigation and timeline edge-jump buttons (`apps/studio/src/App.vue`)
- Added 1-frame snap to clip edges during scrub seek (`apps/studio/src/App.vue:scrubSeek`)
- Evidence: `pnpm --filter @breakfloor/studio typecheck` exit 0

## 2026-12-29 - Delete clip removes keys and space

- Changed `deleteClipByUid` to `closeGap: true` and `applySeqState` to drop keys belonging to removed clips (`apps/studio/src/App.vue`) so deleting a clip removes its keyframes and leaves no empty space
- Evidence: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio test` 118 pass / 0 fail

## 2026-12-29 - Limb flow sync on appended timeline

- Recomputed analytics tracks from stage `poseAt` over full `getTotal()` (not original `rec.keypoints`) and unclamped mark frame to timeline total (`apps/studio/src/engine/stage.ts:refreshAnalytics,drawAnaMarks`) so COM/lead/flow follow appended clips
- Added `refreshAnalytics()` after `appendMotion`, `setSequence`, `replaceSequence`, `retime`, `setLength` (`apps/studio/src/engine/stage.ts`) so overlays stay in sync after sequence edits
- Evidence: `pnpm --filter @breakfloor/studio typecheck` exit 0

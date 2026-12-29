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

# Animation / Motion

## Purpose
- Drives breaker moves, transitions, looping, facial animation, and movebook-visible move execution.

## Status
- `partial`
- Confidence: medium for subsystem map, low for binary format internals.

## Key files / containers
- `MOVESETS/*.SET` (30 files, 15 character pairs) - main motion container candidate.
- `CHARS/*/*.DFF` - character models (skeleton/mesh likely).
- `BBOYS/` - bboy content (appears sparse in top-level listing; needs deeper pass).
- `LOGIC/BATTLE.DFF`, `LOGIC/PRACTICE.DFF`, `LOGIC/TUTORIAL.DFF` - mode logic assets.
- `SLUS_217.61` - main executable with animation/move symbols.

## Evidence

### ISO inventory (confirmed)
- `MOVESETS/` contains 30 files: `BENNYA.SET, BENNYB.SET, CRUMBSA.SET, CRUMBSB.SET, DARKNESA.SET, DARKNESB.SET, ENDTHROA.SET, HONG10A.SET, HONG10B.SET, IVANA.SET, IVANB.SET, KAMELA.SET, KAMELB.SET, KAZHIROA.SET, KAZHIROB.SET, LEGSA.SET, LEGSB.SET, LILOUA.SET, LILOUB.SET, MG2A.SET, MG2B.SET, MOUSEA.SET, MOUSEB.SET, OPPA.SET, PHYSICXA.SET, PHYSICXB.SET, RUENA.SET, RUENB.SET, SONICA.SET, SONICB.SET`.
- Size pattern: A files small (~12KB-30KB, `ENDTHROA.SET` outlier 186KB), B files large (~4.7MB-5.8MB).
- Both A/B start with magic `SET\0` (`53 45 54 00`) (xxd header evidence).

### Executable strings (confirmed, symbol/name evidence)
- Animation/core: `CFSGMultiAnimate`, `CAnimSettings`, `CAnimated3D`, `CAnimGraph`, `CAnimatedTextureBoard`, `CFacialAnimController`, `CFXSpinLight`, `HANIMANIMATION`.
- Move events/state: `CGameEventFilterBehaviour_MoveExecuted`, `_MoveQueued`, `_MoveEntered`, `_MoveCompleted`, `_MoveLooped`.
- Bboy/move systems: `CBBoyMoveTracker`, `CBBoyManager`, `CBBoyAI`, `CBBoySettings`, `CBBoyCreator`, `CMoveLevelWatcher`.
- UI/movebook coupling: `CMoveNameStacker`, `CGraphMoveList`, `CMovebookMenu`, `CMoveBookDiamondMenu`, `CMoveListMenu`.
- Cheats/debug: `STR_CHEAT_UNLOCKALLMOVES`, `STR_CHEAT_JAM_REVEAL_ALL_MOVELIST`, `STR_CHEAT_MISC_NOBEATMARKERS`.
- Transitions: `STR_NEW_TRANSITIONS_AVAILABLE`.

### Text resources (confirmed)
- `TEXT_PS2/GAME/GAMEUS.TXT` contains: `new transitions available`, `Show Move List`, `Move List`, `Throwdown`, `Practice/Tutorial/Battle` strings.

### Public-source evidence (hypotheses, not locally verified)
- B-Boy is described publicly as a rhythm/breakdance game with motion-captured moves and a movebook; transition selection and timing matter (CGW/GameSpot-era coverage, GameFAQs guides, PCSX2 wiki). Treat move-category names not seen in local strings as hypotheses until confirmed in data.
- BRACE/BVH/FBX/MuJoCo retargeting is a BREAKFLOOR pipeline reference, not B-Boy format evidence.

## Findings

1. **Move system is evented** (confirmed by symbol names): moves have queued/entered/completed/looped/executed events - maps directly to a clip/state machine runtime.
2. **Animation graph exists** (confirmed by `CAnimGraph`): transitions are likely graph-driven, not ad-hoc.
3. **Movebook/list/graph UI is first-class** (confirmed): `CMovebookMenu`, `CGraphMoveList`, `CMoveListMenu`, `CMoveNameStacker`.
4. **Per-character moveset containers** (confirmed): A/B `.SET` split suggests index/metadata vs payload.
5. **Move taxonomy hints** (partial): `uprock` appears (`STR_UPROCK_AVAILABLE`); other categories (toprock/footwork/freeze/power) are expected from genre/public sources but not yet string-confirmed in this pass.
6. **Timing/beat coupling** (partial): `NOBEATMARKERS` cheat implies beat markers exist; music/sound subsystems likely provide timing anchors.

## Unknowns / blockers
- Internal `.SET` binary layout (tables, offsets, skeleton refs, clip chunks) not decoded.
- Exact move taxonomy list not extracted from data yet.
- Transition graph edges/conditions not recovered.
- Blend/cancel windows not recovered (need function-level RE).
- No local PS2 disassembler/ISO FS tool beyond hdiutil/strings/xxd.

## Next RE step
- Use REA MCP to open `SLUS_217.61` and analyze `CAnimGraph`/`CBBoyMoveTracker`/move-event functions.
- Hex-map `.SET` A/B structure (header fields, counts, offsets, string table).
- Extract move-name strings/tables from executables/data.
- Cross-reference `CGraphMoveList` / `CMovebookMenu` with text IDs.

## Apply to /modeler (or other feature)
- Clip contract must support: `id`, `name`, `character`, `category`, `duration`, `fps`, `keyframes/poses`, `events` (queued/entered/completed/looped), `transitions`.
- Editor needs: scrub/play, keyframe set/delete, transition edges, cancel/blend windows (later), beat marker overlay (later).
- Import target: map external BVH/BRACE/SFU clips into this contract; keep source evidence/provenance.
- Validation: event ordering, transition validity, loop points, timing window bounds.

## 2026-12-28 — `.SET` header, offset table and chunk evidence (partial decode)

### Header (all 30 `MOVESETS/*.SET` files)
- Magic `SET\0` (`53 45 54 00`) at `+0x00`; then little-endian u32 fields at `+0x04`..`+0x1c`:
  `n, 24, 4n+24, 0, 0, 12n+24, metaOff` for every one of the 30 files (checked by script).
- Examples: `BENNYA.SET` `(n=1, 24, 28, 0, 0, 36, 0)`; `BENNYB.SET` `(n=401, 24, 1628, 0, 0, 4836, 39132)`; `OPPA.SET` `(n=11, 24, 68, 0, 0, 156, 16324)`; `ENDTHROA.SET` `(n=4, 24, 40, 0, 0, 72, 74912)`.
- Count `n` and file size: `BENNYB` `n=401` / `5,789,696` bytes; `MG2B` `n=748` / `8,697,856`; `LILOUB` `n=444` / `7,038,976`; `BENNYA` `n=1` / `28,672`; `OPPA` `n=11` / `241,664`; `ENDTHROA` `n=4` / `186,368`.
- `+0x20` begins a table of `n` little-endian u32 offsets for large files: `BENNYB` first entries `104388, 112172, 120004, 150476, 177652, …` (400 positive increasing offsets, entry 400 = `0`; max `5,787,116` < file size). Each positive offset begins a chunk header `59 0f 00 00` (`0x0F59`) followed by a size and u32 version `0` (e.g. `104388: 0x0F59, 373`, `112172: 0x0F59, 376`, `120004: 0x0F59, 1759`).
- `BENNYA.SET` (n=1): first u32 at `+0x20` is `0`, then `0x0F59` chunk header at `+0x24` (size `1562`, version `0`), then payload starting with float `2.0` (`00 00 00 40`) and `24`.
- `metaOff` (`+0x1c`) points to a `0x0F59` chunk header in `BENNYB` (`39132`, size `3755`), `OPPA` (`16324`, size `2426`), `ENDTHROA` (`74912`, size `1554`), each payload beginning with float `4.4` / `3.233` / `4.0` then `24`; single-clip A files set `metaOff=0`.
- Occurrences of the 12-byte `0x0F59` pattern: `BENNYA` 2, `BENNYB` 402, `ENDTHROA` 5 (`n+1` in these samples, with extra in payload possible). Hypothesis: animation chunk tag used by a RenderWare-style chunk stream; not yet verified against a chunk reader.

### Embedded RWS / naming strings (`BENNYB.SET` tail, offsets decimal)
- At `5,787,124`..`5,787,795`: repeated `st_r1_rightfoot\0` records (each preceded by `uint64 5`, 32-byte stride); a joint/bone-name string table, not a single string.
- `5,787,892`: `fsg_game_05`, `rws_files`, `fsgdata`, `characteranims`, `benny`, `animations`, `graph`, `idle`, `ben_wo_15_to_cc_var01`, `rp2`, `to_headstand_var02`, `rp2`.
- `5,788,185`: `SET`; `5,788,252`: `fsg_game_05`, `rws_files`, `fsgdata`, `movesets`, `bennyB`, `set`, `bennyA`, `bennyB`, `bennyC` … `bennyH`, `set` (cross-references between `bennyA..H.set`).
- `5,788,567`: `pos`, `keys`, `_var01`, `frames`, `names` (animation field-name clues).
- Interpretation: `.SET` is a RenderWare-style chunked animation container carrying clip records, an `animations/graph` path (idle + named animation refs with `.rp2`), character moveset cross-references, and bone names; A/B roles remain unconfirmed (B holds the dense clip table; A files are near-empty stubs or single-record holders).

### Tool limits (this pass)
- REA `inspect_with_objdump disassemble` on `SLUS_217.61` fails (`can't find target: unable to get target for 'mipsel--'`, exit 1), matching the earlier `capability_unavailable` for MIPS.
- `capstone` Python module not installed; `llvm-objdump` absent; only Apple LLVM `objdump` 21.0.0 (no MIPS target). Ghidra/Hopper/IDA still unavailable.

### Next RE step (`.SET` decode plan)
1. Write a small Python chunk walker (`type,size,version,payload`) over `BENNYB.SET` starting at `0x24`, `+0x20[0]`, and `metaOff`, and dump a chunk tree with offsets/sizes.
2. Identify the skeleton/joint table (`st_r1_*` records) and the rotation/translation key layout inside `0x0F59` payloads; cross-check DFF bone names.
3. Map clip index/offset table entries to animation names (`idle`, `ben_wo_15_to_cc_var01`, `to_headstand_var02`) and graph transitions; only then claim any clip is decodable.

### Apply to /modeler (update after this pass)
- `.SET` is a strong source for the reverse-thinking path: extract finished clip → decode to joint keys → load as keyframes → replay and measure fidelity; until the chunk walker lands, `/modeler` must recognize `.SET` by magic and report `decode: unsupported (chunk walker pending)` rather than fabricate clips.
- Clip provenance should carry file path + byte offset/chunk id, and skeleton joint names should be mapped against the 25-joint rig explicitly (`st_r1_rightfoot` etc. need a reviewed bone map).

## 2026-12-28 — rotation keyframe + DFF skeleton decode (animation playback)

### Confirmed
- `0x0F59` payload: `[f32 duration][u32 count=24][u32 w8]`; then `2*count` 16-byte base entries
  (tag `0xff..`, time 0, compressed quat at bytes 8..16); then 16-byte keyframes
  `[u32 prevRel][f32 time][4*u16 compressed quat xyzw]` starting at `chunk+24+16*2*count`, continuing past
  the u32 `size` field to an invalid terminator. `prevRel` is relative to chunk start and chains to the
  previous key or to a base entry `24+16*j`.
- Compressed quat float u16: sign bit 15, exponent 11-14, mantissa 0-10,
  `sign*(1+mant/2048)*2^(exp-15)`.
- `BENNY.DFF`: clump `0x10` at 64032 -> framelist `0x0E` at 64068 -> `0x01` frame struct (49 frames,
  56 bytes) + `0x03` extensions with `0x11E` HAnim bone IDs; root `0x11E` at 66864 gives 48 triples
  `(boneId, index, flags)` = HAnim order. SET track j == HAnim triple j.
- FK (row-vector): `wp = pp + transpose(PR)*localPos`, `WR = R_local*PR`; T-pose height 1.72 m.
- Mapping to 25-joint rig: 66 pelvis, 44 spine, 33 chest, 22 neck, 11 head, 101..105 l arm,
  201..205 r arm, 301..304 l leg, 401..404 r leg; heels approximated from ankle/toe.
  Rig coords `(gx, gz, gy)*1000 mm` (z up), constant ground offset, sampled at 30 fps, capped at 4 s.
- Decoded in Python: OPPA clip 0 = 48 tracks / 2,217 keyframes / 3.1667 s -> 25 rig tracks × 96 frames;
  19 clips exported to `apps/web/bboy/` and loaded into `/modeler` as `B-BOY …`.

### Still unknown
- Translation keys (pos-key pools at chunk `w8`) are not decoded: replay is rotation-only and in place,
  the root stays at the bind position.
- Exact clip names per chunk (tail strings only) and transition/event tables.

## 2026-12-29 — creator movebook + pose categories + grounded replay

- `bf ps2set movebook <GLOBAL.DFF> --chars <CHARS> --out apps/web/bboy/movebook.json`: categories from the `GLOBAL.DFF` `<Moves>` XML comment sections (toprock/footwork/power/freeze/disses/Accents/special entrances/finishing) — 111 active moves: TopRock 16, Footwork 38, PowerMove 31, Freeze 17, Diss 4, Entrance 4, Finishing 1; per-character availability + input slots from `CHARS/*.DFF` `<Moves>` lists (e.g. `anim_PM_FLARE`: slot `UU_C`, 9 characters, not BRONX where it is commented out). Flips are commented out in the XML by the game, so they are not listed.
- Clip chunks still carry no move ids: `MOVESETS/*.SET` has no reference to `anim_*` names, so `manifest.json` clips get a pose-derived creator category (`category`, `category_basis: "pose"`): 5074 clips → PowerMove 3337, TopRock 806, Freeze 567, Footwork 351, Diss 11, Other 2; `powermove` stays as `category == "PowerMove"`.
- Grounding: rotation-only FK kept the root at bind height, so inverted/frozen clips floated 0.4–1 m above the floor. Each sampled frame now drops so its lowest joint touches z=0 (`sample_clip_to_rig`, `grounded: true`); root translation keys remain undecoded.
- Still unknown: per-clip move names and root translation keys.

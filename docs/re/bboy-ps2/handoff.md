# Handoff

## What is confirmed

- B-Boy (USA) PS2 ISO verified locally (zip sha256 recorded) and inventoried.
- Main executable: `SLUS_217.61` (MIPS ELF, 3.6MB), booted by `SYSTEM.CNF`.
- Subsystem containers mapped (MOVESETS/CHARS/LOGIC/FRONTEND/SOUND/TEXT_PS2/etc).
- Animation/motion evidence is strongest: `SET\0` moveset pairs, move-event symbols, anim graph, movebook/graph/list menus, transition strings.
- `/modeler` mapping drafted (`modeler-mapping.md`).

## What is confirmed (updated 2026-12-28)

- `.SET` header is regular across all 30 files: `SET\0` + u32 `n, 24, 4n+24, 0, 0, 12n+24, metaOff`.
- Large `.SET` files (`BENNYB` n=401, `LILIOUB` n=444, `MG2B` n=748, `OPPA` n=11, `ENDTHROA` n=4) carry an offset table from `+0x20`: 400 positive increasing offsets for `BENNYB`, each pointing at a `0x0F59` chunk header (`type 0x0F59, size, version 0`); `metaOff` (`+0x1c`) also points at a `0x0F59` chunk (sizes 1554–3755 on sampled files).
- `BENNYB.SET` tail embeds RenderWare-style names: `fsg_game_05`, `rws_files`, `fsgdata`, `characteranims/benny/animations/graph/idle/ben_wo_15_to_cc_var01.rp2`, `to_headstand_var02.rp2`, `movesets/bennyB.set`, cross-refs `bennyA..H.set`, `pos`, `keys`, `frames`, `names`, and a repeated `st_r1_rightfoot` joint-name record.
- `SOUND/MUSIC/PS2/{ATOG,HTOM,NTOT,UTOZ}` holds 43 `.RWS` RenderWare audio streams (`*_PS2_stream`, `Segment0/1`, `Segment0_SS`; chunk version `0x1C020037`). No beat-marker table found in headers yet.

## Manual `.SET` decode check (2026-12-28, `bf ps2set`)

- `bf ps2set inspect`/`decode` now walk every `0x0F59` chunk (offset table + `metaOff` + post-table chunk for single-clip A files) and emit partial `clip-1` with `clips[]` (offset, byte size, duration from payload float) and `unknown[]` payload heads.
- Real files on the mounted ISO: `BENNYB.SET` → 400 clips, first chunk offset 104388, first duration 0.5 s, joints evidence `['st_r1_rightfoot']`, 4 embedded `.rp2` paths; `OPPA.SET` → 10 clips, first duration 3.1667 s; `BENNYA.SET` → 1 clip, duration 2.0 s, 1 embedded path.
- `validateClip` (`apps/studio/src/engine/clips.ts`) accepts the real `BENNYB.SET` decode (`{valid: true}`); `clipToRecord` refuses it honestly (`clip has no track keys to replay`) because the `0x0F59` payload key layout is still undecoded. `pytest packages/bf/tests/test_ps2set.py` 6 passed (synthetic chunk walk, bad magic, out-of-range offset, sha256).

## Animation payload decode (2026-12-28, `bf ps2set --char`)

- Chunk payload layout: header `[f32 duration][u32 count=24][u32 w8]` at `chunk+12`, then `2*count=48`
  16-byte base entries (tag `0xff..`, time 0, custom-float quat at bytes 8..16), then 16-byte keyframe
  records `[u32 prevRelOffset][f32 time][4*u16 custom-float quat xyzw]` starting at `chunk+24+48*16`.
  `prevRel` chains each key to the previous key of the same track or to a base entry (rel = 24+16*j);
  records continue PAST the u32 `size` field until an invalid terminator (e.g. `d8 ef 19 ff`).
- Custom u16 float: sign bit 15, exponent bits 11-14, mantissa bits 0-10,
  `value = sign * (1 + mant/2048) * 2^(exp - 15)`; quats normalize to ~1.0.
- `BENNY.DFF` is an FSG container; RenderWare clump (type `0x10`, version `0x1c020065`) at offset 64032,
  framelist `0x0E` at 64068 -> frame struct `0x01` at 64080 with 49 frames (56 B each: 9 R floats, 3 pos
  floats, i32 parent, u32 flags); frame extensions `0x03` -> `0x11E` carry the 48 bone IDs; root `0x11E`
  at 66864 holds `(numBones=48, keyFrameSize=36)` + 48 triples `(boneId, index, flags)` = HAnim order.
  SET track j matches HAnim triple j (base quats close to DFF rest quats for 38/48 nodes).
- Verified counts: OPPA chunk @58092 dur 3.1667 s, 2,217 keyframes, 48 tracks, max 93 keys/track, ends 94356;
  BENNYA @36 dur 2.0, 1,514 keys; BENNYB @104388 dur 0.5, 325 keys. 10 decodable clips in OPPA, 1 in BENNYA.
- FK row-vector: `wp = pp + transpose(PR) * localPos`, `WR = R_local * PR` gives a correct T-pose
  (x -0.92..0.92, y 0..1.72 m, z -0.06..0.13). Game -> rig: `(gx, gz, gy)*1000 mm`, z up.
- 48-node game skeleton -> 25 rig joints: pelvis 66; spine 44; chest 33; neck 22; head 11;
  l_* 101..105 (clavicle..hand); r_* 201..205; l_hip 301, l_knee 302, l_ankle 303, l_toe 304;
  r_hip 401..404. No heel node: heels approximated from ankle/toe.
- Honest limit: **translation keys are not decoded** (pos-key pools at chunk `w8`, 16-byte records
  `[u32 junk][u32 offset][f32 time][u32 junk]`) -> replay is rotation-only and in place.
- Exported to `apps/web/bboy/`: 19 motion-1 clips (`oppa-c0..c9`, `bennya-c0`, `bennyb-c0..c7`) + `index.json`;
  studio loads them as `B-BOY …` in `/modeler` Open picker.

## What is unknown (blocks 100% RE)

- `.SET` translation keys (pos-key pool layout) and per-chunk clip names (only tail string fragments).
- Function-level move/transition graph and timing/cancel windows.
- `st_r1_*` joint naming vs DFF bone IDs (current map uses DFF HAnim IDs, verified by rest-pose match).
- Beat marker format and sync path (not found in `.RWS` header scan).
- Save/progression/unlock internals.

## Tool limits (this pass)

- No local `7z/isoinfo/binwalk/ghidra/capstone/llvm-objdump`. Used `hdiutil/strings/xxd/python3` plus Apple LLVM objdump 21.0.0 (no MIPS target).
- REA MCP opened SLUS but could not analyze MIPS PS2 variant with available providers; later `inspect_with_objdump disassemble` exited 1 (`can't find target: unable to get target for 'mipsel--'`).

## Written OpenSpec changes (2026-12-28)

1. `modeler-physics-authoring` - `/solve` authoring block (COM/support/weight share/airborne/`mu_req`÷μ/limb roles from `analyze_pm.py`), `/modeler` physics strip + parameter bond, input-hash invalidation of gate verdicts.
2. `modeler-beat-sync-dsp` - local pure DSP `beatmap-1` (onsets, tempo curve, bars/downbeats, confidence, honest `no-regular-beat`), thresholded quantize, monotonic time-warp, beat-anchored T-pose/joint-pose markers, local audio-hash sidecar, no music in exports.
3. `modeler-motion-intake` - strict `clip-1` contract/validator with provenance, `bf ps2set` byte-grounded decoder, reverse-fidelity replay, honest source refusals (raw BVH/NPZ/SET, BRACE 2D `NO_LIFT`), removal of hidden panels and duplicate key controls.

All three validate under `openspec validate --all --strict`.

## Still-open RE deep dives

1. `ps2-bboy-animation-deep-dive` - prove `.SET` payload layout, recover clip names/table, transition graph/timing.
2. `ps2-bboy-ui-movebook-deep-dive` - graph/list/diamond data sources and unlock rules.
3. `ps2-bboy-gameplay-input-deep-dive` - battle state machine + input/timing/cancel windows.

## Full clip library extraction (2026-12-28, `bf ps2set library`)

- `python -m bf ps2set library /Volumes/Untitled/MOVESETS --chars /Volumes/Untitled/CHARS --out apps/web/bboy`
  decoded all 30 movesets (45 DFFs parse with 48 HAnim nodes; KAZHIRO->KAZUHIRO,
  PHYSICX->PHYSIX, OPPA/ENDTHRO/LEGS/MG2 use BENNY) into 5,074 clips, 189,947
  frames at 30 fps, longest 235 frames (7.8 s). Output: `manifest.json` (519 KB)
  plus one `BFBB` int16-mm binary per moveset (28 MB total).
- `apps/studio/src/engine/bboy.ts` parses the manifest and decodes one clip from
  the character binary on demand (int16 mm -> 25-joint keypoints, 16 B header).
- Still open: translation keys (in-place replay), clip names/events/transitions.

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

## What is unknown (blocks 100% RE)

- `.SET` chunk payload layout (key values/curves, skeleton refs, exact clip names per offset, A/B role split).
- Function-level move/transition graph and timing/cancel windows.
- Joint naming / skeleton mapping between DFF chars and movesets (`st_r1_*` naming clues only).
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

# Handoff

## What is confirmed

- B-Boy (USA) PS2 ISO verified locally (zip sha256 recorded) and inventoried.
- Main executable: `SLUS_217.61` (MIPS ELF, 3.6MB), booted by `SYSTEM.CNF`.
- Subsystem containers mapped (MOVESETS/CHARS/LOGIC/FRONTEND/SOUND/TEXT_PS2/etc).
- Animation/motion evidence is strongest: `SET\0` moveset pairs, move-event symbols, anim graph, movebook/graph/list menus, transition strings.
- `/modeler` mapping drafted (`modeler-mapping.md`).

## What is unknown (blocks 100% RE)

- `.SET` internal format (A/B roles, offsets, clip tables, skeleton refs).
- Function-level move/transition graph and timing/cancel windows.
- Joint naming / skeleton mapping between DFF chars and movesets.
- Beat marker format and sync path.
- Save/progression/unlock internals.

## Tool limits (this pass)

- No local `7z/isoinfo/binwalk/ghidra`. Used `hdiutil/strings/xxd/python3`.
- REA MCP opened SLUS but could not analyze MIPS PS2 variant with available providers.

## Proposed next OpenSpec changes

1. `modeler-keyframe-authoring` - minimal clip contract + scrub/play/keyframe set/delete in `/modeler`.
2. `modeler-mocap-import` - BVH/BRACE/SFU import/retarget into same contract.
3. `ps2-bboy-animation-deep-dive` - decode `.SET`, recover move table/transition graph/timing.
4. `ps2-bboy-ui-movebook-deep-dive` - graph/list/diamond data sources and unlock rules.
5. `ps2-bboy-gameplay-input-deep-dive` - battle state machine + input/timing/cancel windows.

## Recommended order

1. `modeler-keyframe-authoring` (unblocks authoring now, uses RE contract).
2. `ps2-bboy-animation-deep-dive` (feeds real data into modeler).
3. `modeler-mocap-import` (bridges BRACE/SFU/BVH).

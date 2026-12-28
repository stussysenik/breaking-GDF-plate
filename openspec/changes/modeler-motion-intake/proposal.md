## Why

`/modeler`'s motion intake is scattered across `intake.ts`, `mocap.ts`, `motion1.ts`, `npz.ts`, `mixamo.ts`, `smplx.ts` and `library.ts`, with no single clip contract carrying skeleton mapping, frame base, events, transition windows or per-field provenance. The PS2 bboy RE notebook (`docs/re/bboy-ps2/`) has proven `.SET` container facts at byte level (`SET\0` header, offset table, `0x0F59` chunks) but no decoder or clip emits them; payload semantics and events/transitions remain partly unknown and must stay explicit rather than guessed. The reverse-fidelity method the owner affirmed — extract the finished animation, store keyframes, replay, measure fidelity — needs that contract plus a measured replay report. Separately, `/modeler` still registers dead hidden panels (`reference`, `generator`, `structure` under `v-if="false"`) and duplicate key controls, which fights "less is more — own each widget".

## What Changes

- **One `clip-1` contract (`packages/contracts` + `apps/studio/src/engine/clips.ts`)**: provenance per decoded field, `source.sha256` and byte offsets, skeleton/joint map, `fps` + frame-index time base, per-joint position/rotation tracks, events (`queued|entered|completed|looped|executed|marker`), transitions with bounded windows and resolved targets, markers, and an explicit `unknown`/`extensions` place for undecoded bytes/fields.
- **Strict clip validation**: reject unsorted/out-of-range keys, unknown joints, `completed` before `entered` in an event chain, unknown transition targets and invalid windows with a JSON-pointer path and reason; preserve the source hash.
- **PS2 `.SET` decoder (`packages/bf/src/bf/ps2set.py` + `bf ps2set` CLI)**: parse the proven header/offset table and `0x0F59` chunks, emit `clip-1` with byte-range provenance plus raw unknown payload refs, and never invent names, events or transitions that bytes do not prove.
- **Reverse-fidelity replay**: decode source → keyframes → replay through the existing stage/rig; report `PASS`/`FAIL`/`UNVERIFIED` with joint-position and bone-deviation numbers and thresholds; no fidelity claim without compared frames and a joint map.
- **Honest intake bridge (`vision-import`)**: normalize `bf`-produced motion-1/records (CMU/BVH, AIST++, LAFAN1, BRACE 2D) into `clip-1` preserving existing provenance/license, keep BRACE 2D out of physics with `NO_LIFT`, and refuse raw undecoded sources with the exact `bf` conversion command.
- **Minimal `/modeler` surface**: keep Stage, Timeline, Keys and one consolidated Transport & Pose strip (including clip load/replay + fidelity); remove the three hidden registered panels and duplicate Add/Copy/Paste key controls; every remaining widget has a working handler.

## Capabilities

### New Capabilities

- `motion-clips`: clip schema, validation, PS2 `.SET` decode, reverse-fidelity replay, events/transitions/markers and honest source intake.

### Modified Capabilities

- `workbench-editor`: remove dead/duplicate `/modeler` controls and add clip replay with provenance and fidelity readout.
- `vision-import`: require clip intake to reuse bf provenance and refuse fabricated conversions.

## Impact

- **Studio/contracts**: new pure `apps/studio/src/engine/clips.ts`; types in `packages/contracts/src/index.ts`; updates to `intake.ts`, `mocap.ts`, `motion1.ts`, `library.ts`, `panels.ts`, `App.vue`; new tests in `apps/studio/test/`.
- **Python**: new `packages/bf/src/bf/ps2set.py`; CLI wiring in `packages/bf/src/bf/cli.py`; reuse `bvh.py`, `aist.py`, `motion.py`; tests in `packages/bf/tests/`.
- **RE notebook**: `docs/re/bboy-ps2/` remains the evidence record for `.SET` chunk findings and unknowns.
- **Dependencies**: no new library; decoder is manual byte parsing over installed stdlib/numpy; no game data is committed as fixtures.

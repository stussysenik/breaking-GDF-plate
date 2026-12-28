## Context

The bboy PS2 RE notebook (`docs/re/bboy-ps2/subsystems/animation-motion.md`, `handoff.md`, `modeler-mapping.md`) records byte-verified facts: `SLUS_217.61` is a stripped MIPS ELF; all 30 `.SET` files begin with `SET\0` and header words `n, 24, 4n+24, 0, 0, 12n+24, metaOff`; `BENNYB.SET` has `n=401` (5,789,696 B) with 400 positive increasing offsets at `+0x20` and `0x0F59` chunks at each pointed offset plus metadata (`0x0F59` occurrences: BENNYB 402, BENNYA 2, ENDTHROA 5); embedded RenderWare strings include `st_r1_*` joint records and `bennyA..H.set`/`.rp2` animation names; `.RWS` audio streams contain no beat marker table. What remains unknown is the semantic layout inside `0x0F59` payloads, the full event/transition graph and timing windows, and the DFF→25-joint rig mapping beyond proven joint-name strings. `/modeler` also registers three `v-if="false"` panels (`reference`, `generator`, `structure`) and duplicates key Add/Copy/Paste controls (`apps/studio/src/App.vue`).

```mermaid
flowchart LR
    Src[PS2 .SET / bf motion-1 / served records] --> Decode[bf/ps2set.py or bf adapters]
    Decode --> Raw[clip-1 JSON + raw unknown chunk refs]
    Raw --> Validate[apps/studio clips.ts validator]
    Validate -->|invalid path + reason| Refuse[Refuse, no partial load]
    Validate -->|valid| Keys[clipToKeyframes]
    Keys --> Replay[Stage / rig replay]
    Replay --> Fid[clipFidelity: roundtrip + retarget metrics]
    Decode --> Source[Source hash + byte offsets + thread provenance]
    Fid --> Badge[PASS / FAIL / UNVERIFIED]
    Source --> Badge
    Keys -.beat/audio never mixed.-> Motion[Record / Bundle]
```

## Goals / Non-Goals

**Goals:**
- A single explicit `clip-1` interchange for decoded game clips and existing repo motion sources, with provenance for every decoded field and no silent guessing.
- A byte-grounded PS2 `.SET` decoder that emits only what the bytes prove and carries unknowns as raw references.
- Measured reverse-fidelity replay: roundtrip decode→keys→replay plus retarget bone deviation against the rig.
- An owned `/modeler` first slice: Stage, Timeline, Keys, Transport & Pose strip; no hidden registered panels or duplicate key buttons.

**Non-Goals:**
- Disassembly-level reconstruction of `CAnimGraph`, `CBBoyMoveTracker` or transition logic; disassembly is not required and MIPS tooling is unavailable.
- Decoding `.RWS` audio, beat markers or music into clips; audio stays out of motion clips.
- Creating a new solver/lifter; physics gates remain owned by `bf` and truthfully `UNRUN` for kinematic clips.
- Automatic 3D lift of 2D sources or auto-invented transition edges.

## Decisions

### 1. `clip-1` is a strict interchange contract with explicit provenance and unknowns
- **Decision:** Define `clip-1` (types in `packages/contracts`, pure validator `apps/studio/src/engine/clips.ts`): `schemaVersion`, `id`, `name`, `source: {game?, file, ref, sha256, byteOffsets?}`, `character`, `category`, `fps`, `durationFrames`, `skeleton: {id, joints}`, `tracks: [{joint, keys: [{t, pos:[x,y,z], rot:[w,x,y,z]}]}]`, `events: [{id?, t, type, label?}]`, `transitions: [{to, window:{start,end}, condition?}]`, `markers: [{t, label}]`, `provenance: [{path, source, method: "decoded"|"retargeted"|"authored"}]`, and `unknown`/`extensions`. `t` is the frame index at declared `fps` (no mixed seconds); units are declared (`mm`, quaternions normalized within tolerance).
- **Rationale:** Existing scattered intake shapes cannot express events/transitions or partial knowledge; explicit `unknown`/`extensions` lets partial `.SET` decodes ship without pretending completeness.

### 2. Validation lives on one pure function and preserves hash
- **Decision:** `validateClip(input, knownClipIds?)` checks schema version, required fields, joint existence, strictly increasing in-range key frames, finite values, event type membership and `queued <= entered <= completed` for events sharing an `id`, transition target presence in `knownClipIds` (or same bundle) and `0 <= start <= end <= durationFrames`, non-empty markers, and provenance coverage for tracks/events/transitions. Rejections carry `{path, reason}`; validation never mutates `source.sha256` or reorders keys.
- **Rationale:** One validator is used by clip load, replay tests and fixture conformance; a path makes errors actionable in the UI.

### 3. Byte-grounded PS2 `.SET` decoder with partial output
- **Decision:** Add `packages/bf/src/bf/ps2set.py` + `bf ps2set inspect <file>` / `bf ps2set decode <file> -o <clip.json>`: read `SET\0`, the seven header words, offset table and chunk headers (type, size, version); emit known container facts, each `0x0F59` chunk's byte range/size/version, and embedded strings (`st_r1_*`, `.set`/`.rp2` refs) as provenance; emit `tracks` only where a payload layout is proven by fixtures/tests, mapping joints only through an explicit table; keep all other payload bytes as `unknown` raw refs; refuse malformed/truncated files naming the failing header/offset. Events/transitions are emitted only when decoded from structure; none are inferred from names.
- **Rationale:** Follows the REA findings and avoids fabricated animation data. Each newly proven payload field moves from `unknown` to `tracks` with a test and updated RE notebook entry.

### 4. Reverse-fidelity replay measures, never asserts
- **Decision:** `clipToKeyframes(clip)` produces replay keys; `clipFidelity(sourceSamples, clip, replay, mode)` returns `{mode, framesCompared, maxJointErrorMm, meanJointErrorMm, maxBoneDeviationMm, loopSeamMm?, thresholds, status, failures}`. Roundtrip (same skeleton) compares reconstructed joints to decoded source samples at each compared frame with default `0.1 mm` threshold; retarget compares bone deviation to the rig using the existing `MAX_BONE_DEV_MM = 2.0` convention from `bf/gates.py`. `PASS` requires at least one compared frame and numeric values under thresholds; `FAIL` names the worst joint/frame; `UNVERIFIED` with a reason when source joint samples or joint map are missing.
- **Rationale:** Implements the reverse-thinking loop concretely: game output → keyframes → replay → measured delta. Silent "it looks fine" is not a result.

### 5. Reuse existing intake and adapters; refuse unsupported conversions
- **Decision:** `clipFromRecord`/`clipFromMotion1` normalize existing `RecordItem`/`motion-1` data into `clip-1` using `library.ts`/`intake.ts` provenance labels (`CMU Mocap`, `AIST++`, `BRACE 2D`, `LAFAN1`), preserving `source`, `license`, `sha256` where available. Raw `.bvh`, `.npz`, `.set` files are not converted in the browser; `intake()` returns an explicit refusal naming the bf command (`bf vision <file.bvh>`, `bf motion ...`, `bf ps2set decode <file.set>`). BRACE 2D clips keep `space: "2d"`, skip physics, and carry `NO_LIFT`.
- **Rationale:** Avoids duplicating Python parsers in TS and avoids fake 3D upgrades; the Python CLI remains the single conversion authority.

### 6. Minimal owned `/modeler` surface
- **Decision:** Remove the three hidden panels (`reference`, `generator`, `structure`) and their registry entries from `App.vue`/`panels.ts`; remove duplicate key Add/Copy/Paste controls so each action exists once; consolidate transport and pose shelf controls into one strip; place clip loading, replay and fidelity readout there. Keep Stage, Timeline, Keys as primary surfaces; any supporting readout (analytics/keys file) must be visible and wired or removed from the registry. Add a registry/mount audit test asserting every registered item is rendered and has a handler.
- **Rationale:** "Less is more — own each widget." Removing dead controls lowers surface area before adding new ones.

## Risks / Trade-offs

- **`.SET` payload semantics partially unknown** → Partial clips carry raw unknown refs and stay `UNVERIFIED`; do not block container/inventory work or claim playback from guesses. Update `docs/re/bboy-ps2/` with each proven field.
- **Proprietary game data fixtures** → Commit only synthetic fixtures matching the proven header/chunk pattern; real `.SET` checks stay local/manual and are cited in the RE notebook, not checked into the repo.
- **Cross-language schema drift** → One fixture directory with valid/invalid clip JSON run by both TS `node --test` and Python tests; spec names required fields.
- **Cleanup removes useful but hidden tools** → Audit each hidden panel first; move any still-useful action into the Transport & Pose strip with a handler, otherwise delete it. No loss of working `/modeler` capabilities.
- **Input clips are kinematic** → Reverse fidelity is a kinematic check, not a physics pass; physics Gate 1 remains `UNRUN` until solved.

## Migration Plan

1. Add `clip-1` types/validator/`clipToKeyframes` with fixture tests (valid, event order, transition target/window, unknown joint, provenance missing).
2. Add `bf/ps2set.py` inspect/decode + synthetic `.SET` fixture tests; emit container/chunk provenance and raw unknowns; document proven fields in RE notebook.
3. Add record/motion-1 → clip normalization and refusal messages in `intake.ts`; add `bf` Python tests for fixtures and CLI smoke.
4. Add fidelity calculation and `/modeler` replay panel/readout; audit/remove hidden panels and duplicate controls in `App.vue`/`panels.ts`; verify in browser with screenshots before/after.
5. Run studio tests/typecheck/build, `pytest packages/bf/tests`, `openspec validate --all --strict`.

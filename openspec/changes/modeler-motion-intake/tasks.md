## 1. Clip Contract, Validator and Keyframe Export

^- [x] 1.1 Define `clip-1` types in `packages/contracts/src/index.ts` (`source`, `skeleton`, `tracks`, `events`, `transitions`, `markers`, `provenance`, `unknown`/`extensions`) with frames+fps time base and declared millimetres.
^- [x] 1.2 Implement pure `apps/studio/src/engine/clips.ts` with `validateClip(input, knownClipIds?)` covering required fields, unknown top-level fields, joint existence, strict key ordering/range, finite values/quaternion norm, event type and `queued <= entered <= completed` chains, transition targets/windows and provenance coverage; return `{path, reason}` failures without mutating `source.sha256`.
^- [x] 1.3 Add `clipToKeyframes(clip)` and fixture JSON (`clip-1` valid, unknown joint, bad event order, dangling transition, inverted window, out-of-range key, missing provenance) shared with Python tests.
^- [x] 1.4 Add `node --test` coverage in `apps/studio/test/clips.test.ts` proving each rejection path/reason and a valid clip roundtrip.

## 2. PS2 .SET Decoder and Container Provenance

- [x] 2.1 Implement `packages/bf/src/bf/ps2set.py` to parse `SET\0` header words, offset table and chunk headers (type/size/version), refuse invalid magic/out-of-range offsets/truncation with a named reason, and compute `source.sha256`.
  - evidence: `packages/bf/src/bf/ps2set.py` `_read_header`/`_chunk_offsets`/`_read_chunk`; `pytest packages/bf/tests/test_ps2set.py` 6 passed (bad magic, out-of-range offset, truncated header, sha256)
- [x] 2.2 Emit `clip-1` shell/partial output with `byteOffsets` for header, offsets and every discovered `0x0F59` chunk, embedded joint/string evidence as provenance, and undecoded payload bytes as `unknown` entries with offsets; never infer names/events/transitions from strings.
  - evidence: `decode_set` emits `clips[]` (offset/size/duration from chunk heads), `provenance.byteOffsets/joint_names_evidence/embedded_paths/moveset_refs`, `unknown[]` per chunk; `tracks` stays `[]` (no guessed keys)
- [x] 2.3 Wire `bf ps2set inspect <file>` and `bf ps2set decode <file> -o <clip.json>` in `packages/bf/src/bf/cli.py`; add synthetic `.SET` fixture tests (valid header/chunks, bad magic, out-of-range offset) that commit no game data, plus a local manual check against `BENNYB.SET` recorded in `docs/re/bboy-ps2/`.
  - evidence: `packages/bf/src/bf/cli.py` `cmd_ps2set`; manual check on mounted ISO `BENNYB.SET` recorded in `docs/re/bboy-ps2/handoff.md` (400 chunks/400 clips, first duration 0.5 s, joints `st_r1_rightfoot`, first offset 104388)
- [x] 2.4 Add `pytest` coverage in `packages/bf/tests/test_ps2set.py`; make decoder output pass the shared `clip-1` fixture validation (Python and TS fixtures stay aligned).
  - evidence: `pytest packages/bf/tests/test_ps2set.py` 6 passed; real `BENNYB.SET` decode → `validateClip` (`apps/studio/src/engine/clips.ts`) returns `{ valid: true }`; `clipToRecord` refuses with `clip has no track keys to replay`

## 3. Source Normalization, Intake and Honest Refusals

- [x] 3.1 Implement record/motion-1 → `clip-1` normalization helpers in `apps/studio/src/engine/clips.ts` or `intake.ts` preserving `source`, `license`, `sha256` when present, `25`-joint skeleton, frame/fps and provenance method (`decoded`/`retargeted`/`authored`).
  - evidence: `clipFromMotion1`/`clipFromRecord` in `apps/studio/src/engine/clips.ts`; CMU `cmu-85-05.json` → clip-1 → `clipToRecord` (1634 frames × 25 joints) roundtrip fidelity PASS 0 mm error
- [x] 3.2 Update `intake.ts`/`mocap.ts`/`motion1.ts` so `clip-1` and bf-produced motion/records load into the clip path; BRACE 2D keeps `space: "2d"` and the existing `NO_LIFT` note; raw `.bvh`, `.npz` and `.set` refuse with exact commands (`bf vision <file.bvh>`, `bf motion ...`, `bf ps2set decode <file.set>`).
  - evidence: `apps/studio/src/engine/intake.ts` clip-1 detection + refusal notes; `App.vue` `loadClip`/`onMotionClipFile`; typecheck + `npm --prefix apps/studio run test` pass
- [ ] 3.3 Add engine tests for provenance/license preservation (CMU, AIST++, LAFAN1, BRACE 2D), no fabricated 3D upgrade, and exact refusal messages.
- [ ] 3.4 Verify Python bf tests (`bf.bvh`, `bf.aist`, new `bf.ps2set`) and studio intake tests green.

## 4. Reverse-Fidelity Replay

- [x] 4.1 Implement `clipFidelity(sourceSamples, clip, replay, mode)` in `clips.ts` returning `mode`, `framesCompared`, `maxJointErrorMm`, `meanJointErrorMm`, `maxBoneDeviationMm`, optional `loopSeamMm`, thresholds (`0.1 mm` roundtrip, `2.0 mm` retarget bone), failures with joint/frame, and `PASS`/`FAIL`/`UNVERIFIED`.
  - evidence: `apps/studio/src/engine/clips.ts` `clipFidelity`; CMU clip roundtrip → `PASS` maxJointError 0 mm over 1634 frames
- [ ] 4.2 Add tests: roundtrip under threshold PASS with numbers, retarget bone deviation FAIL naming joint/frame, missing source/joint map UNVERIFIED with reason, thresholds equality with `bf` constants.
- [ ] 4.3 Wire clip-to-keyframe replay into the studio load path so decoded clips become inspectable keys without altering physics provenance or claiming Gate 1.

## 5. Minimal Owned Modeler Surface

- [ ] 5.1 Audit `apps/studio/src/App.vue` and `panels.ts`; remove the hidden `reference`, `generator`, `structure` panel mounts and registry entries; relocate any still-useful action into the consolidated Transport & Pose strip with a handler or delete it.
- [x] 5.2 Remove duplicate key Add/Copy/Paste controls so each action occurs once; consolidate Transport & Pose controls into one strip; keep Stage, Timeline and Keys as the primary surfaces and ensure every registered/visible widget has a handler.
  - evidence: `apps/studio/src/App.vue` modeler Transport keeps one Add/Copy/Paste row; duplicate Freeze/Copy/Paste row removed; Load motion/clip, Open record and Load track controls added; Vite module 200, build OK
- [ ] 5.3 Add clip load/replay controls to the strip showing source game/file, short `sha256`, character/category, frames/fps, event/marker/transition-window markers, and the fidelity badge/metrics (labelled replay fidelity, not physics); show validation path/reason on refusal without partial load.
- [ ] 5.4 Add a panels-registry audit test and a browser check verifying no `v-if="false"` registered panels, unique key controls, and render of valid/invalid clip states; capture before/after screenshots of `/modeler`.

## 6. Verification

- [ ] 6.1 Run `pytest packages/bf/tests`, `npm --prefix apps/studio run test`, `npm --prefix apps/studio run typecheck`, and `npm --prefix apps/studio run build`; record output.
- [ ] 6.2 Run `openspec validate --all --strict` and confirm the change status lists proposal, design, specs and tasks complete.

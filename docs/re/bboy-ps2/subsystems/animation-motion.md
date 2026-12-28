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

# B-Boy PS2 RE Notebook

Learning notebook for reverse-engineering `B-Boy` (PS2, 2006, FreeStyleGames/Sony).
Goal: full-game subsystem map, animation-first, with reusable evidence for `/modeler`.

## Status

- Phase: foundation + first-pass inventory + animation-first notes (evidence-backed, partial RE).
- 100% RE: not claimed. Unknowns and tool limits recorded.
- Last updated: 2026-12-28.

## Source (local, verified)

- Zip: `assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip`
- Zip size: `1242335269` bytes
- Zip sha256: `033732360e5c1f8e556f97f13768bd072a1133e20cc6cdc4fb854590ac45b41a`
- Zip entry: `B-Boy (USA) (En,Fr,De,Es,It).iso` (`3155427328` bytes, 1996-12-24 23:32, TorrentZip A908CA58)
- Main executable (from ISO): `SLUS_217.61` (`3657712` bytes, 2008-05-20)
- SYSTEM.CNF: `BOOT2 = cdrom0:\SLUS_217.61;1` / `VER = 1.00` / `VMODE = NTSC`

## Safety / legal

- No copyrighted ISO/asset redistribution.
- Extracted ISO contents stay local under `assets/B-BOY2/extracted/` (gitignored).
- Notes keep only small evidence: paths, sizes, hashes, short strings, offsets, hypotheses.

## Layout

- `00-foundation.md` - workspace, extraction, toolchain, limits.
- `commands.md` - reproducible command log.
- `glossary.md` - terms.
- `templates/subsystem.md` - reusable subsystem template.
- `subsystems/` - per-subsystem notes.
- `modeler-mapping.md` - RE findings translated to `/modeler` contract.

## Subsystem map (first pass)

| Subsystem | Note | Status | Modeler relevance |
|---|---|---|---|
| Animation/motion | `subsystems/animation-motion.md` | first-pass evidence | high (clip/transition/timing) |
| Gameplay/state | `subsystems/gameplay-state.md` | first-pass evidence | medium (state gates/cancel) |
| Input/controls | `subsystems/input-controls.md` | first-pass evidence | medium (authoring preview controls) |
| UI/movebook | `subsystems/ui-movebook.md` | first-pass evidence | high (movebook/transition UX) |
| Audio/music | `subsystems/audio-music.md` | first-pass evidence | medium (beat/timing anchors) |
| Rendering/models/textures | `subsystems/rendering-models-textures.md` | first-pass evidence | medium (skeleton/mesh clues) |
| Save/config/data | `subsystems/save-config-data.md` | first-pass evidence | low |

## Key findings (evidence-backed)

- ISO contains gameplay-facing dirs: `MOVESETS/`, `CHARS/`, `BBOYS/`, `LOGIC/`, `TEXT_PS2/`, `SOUND/`, `FRONTEND/`, `ENVIRS/`, `CUTSCENE/`, `MOVIES/`.
- `MOVESETS/` has 30 `.SET` files (15 character pairs: `*A.SET` small, `*B.SET` large) with `SET\0` magic - strong animation/motion container clue.
- `SLUS_217.61` strings expose animation/move systems: `CAnimGraph`, `CFSGMultiAnimate`, `CBBoyMoveTracker`, move event filters (`MoveQueued/Entered/Completed/Looped/Executed`), `CMovebookMenu`, `CMoveListMenu`, `CGraphMoveList`, `STR_NEW_TRANSITIONS_AVAILABLE`.
- Text resources include `Show Move List / Move List`, `Throwdown`, `Practice/Tutorial/Battle` modes (UI/game-state evidence).

## Next OpenSpec changes (proposed)

- `modeler-keyframe-authoring` - clip schema + scrub/play/keyframe set/delete (no full editor).
- `modeler-mocap-import` - BVH/BRACE/SFU import/retarget into the same clip contract.
- `ps2-bboy-animation-deep-dive` - decode `.SET` format, move tables, transition graph.
- `ps2-bboy-gameplay-input-deep-dive` - battle state machine, input->move resolution, timing windows.
- `ps2-bboy-ui-movebook-deep-dive` - movebook graph UI rules and unlock/transition presentation.

# Audio / Music

## Purpose
- Music playback, beat/timing support, SFX/speech, and battle rhythm feel.

## Status
- `partial`
- Confidence: low-medium.

## Key files / containers
- `SOUND/BGAMB/`, `SOUND/MUSIC/`, `SOUND/SPEECH/`
- `MODULES/LIBSD.IRX`, `SDRDRV.IRX`
- `SLUS_217.61` strings

## Evidence
- ISO `SOUND/` has `BGAMB`, `MUSIC`, `SPEECH` subdirs.
- Audio-related modules: `LIBSD.IRX`, `SDRDRV.IRX`.
- Executable strings: `CMusicCollector`, `STR_CHEAT_MISC_NOBEATMARKERS` (timing/beat marker clue).

## Findings
- Music and speech are separated assets (confirmed).
- Beat markers likely exist and can be toggled/absent via cheat/debug (name evidence).

## Unknowns / blockers
- Audio container formats not inspected.
- Beat marker storage/format unknown.
- How beat markers sync to move timing/transitions unknown.

## Next RE step
- Inspect `SOUND/MUSIC` file headers/formats.
- Trace beat-marker usage in battle logic/animation timing.

## Apply to /modeler (or other feature)
- Clip schema should allow optional beat markers / BPM / bar-phase annotations.
- Timeline UI: show beat grid and snap points; do not hard-require music.

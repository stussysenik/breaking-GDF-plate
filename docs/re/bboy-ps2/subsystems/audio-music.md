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

## 2026-12-28 — `SOUND/MUSIC/PS2` container pass (partial)

### Inventory
- 43 `.RWS` files under `SOUND/MUSIC/PS2/{ATOG,HTOM,NTOT,UTOZ}`: `ATOG` 18, `HTOM` 6, `NTOT` 12, `UTOZ` 7.
- Size range `1,566,720`..`21,473,280` bytes. Examples: `ATOG/ALCOHOL.RWS` `4,524,032`, `ATOG/APACHE.RWS` `5,957,632`, `ATOG/BELMIRA.RWS` `3,196,928`, `ATOG/BLACKHEA.RWS` `5,195,776`.

### Header / chunk evidence
- First bytes of `ALCOHOL.RWS`: `0d 08 00 00 | f4 07 45 00 | 37 00 02 1c | 0e 08 00 00 | dc 07 00 00 | 37 00 02 1c …`
  - `0x080d`, size `0x004507f4` (`4,522,996` ≈ file size minus 36), version `0x1c020037` (RenderWare chunk header layout `type,size,version`; version constant `0x1C020037` recurs on every sampled file).
  - Second chunk `0x080e`, size `0x7dc` (`2012`), same version `0x1c020037`.
- All 43 files contain a `*_PS2_stream` name in the first 1 KB, e.g. `alcohol_PS2_stream`, `apache_PS2_stream`, `belmira_PS2_stream`, `blackhea_PS2_stream`, `blowhead_PS2_stream`, `bringing_PS2_stream`, `brotgree_PS2_stream`, `brotslid_PS2_stream`, `btexpres_PS2_stream`, `coldswea_PS2_stream`.
- Segment labels inside the same header region: `Segment0`, `Segment1`, `Segment0_SS` (some files also `name`, `rwawaveformat`).
- Interpretation: RenderWare audio stream container (likely PS2 ADPCM/VAG-style segments) with two stream segments (probably intro/loop) plus a single-segment (`_SS`) variant; **not WAV/RIFF**, and no readable beat-marker table found in the header so far.

### Beat markers / sync path
- Still unknown: `STR_CHEAT_MISC_NOBEATMARKERS` exists in the executable, but no beat-marker string/table was located in the `.RWS` headers scanned. Beat metadata may live in executable code, `.SET`/moveset data, or separate config — unresolved; must not be assumed present in `.RWS`.

### Next RE step
- Parse the full RenderWare chunk tree of one `.RWS` (e.g. `ALCOHOL.RWS`) to confirm audio codec/segments and any timing/chunk metadata.
- Search `.SET` and `LOGIC/` assets for beat-marker structs; disassemble beat-marker usage only if a MIPS-capable tool is available.
- For `/modeler`: implement DSP beat/onset/bar analysis on decoded PCM rather than relying on game beat metadata; treat B-Boy beat markers as a research lead, not a contract dependency.

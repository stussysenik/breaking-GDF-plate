## Context

`VIEW.md` asks for the original video beside the view. The Studio already has a
video pane beside the stage (`App.vue`: object URL over a local file, stage as
master clock, `videoFollow`), but no record knows which video it came from, so
the file is re-picked every session and nothing checks it is the right footage.
BRACE is S-Lab 1.0 non-commercial and AIST++ is research-only, so video bytes
can never ship.

## Goals / Non-Goals

**Goals:**
- A record names its original video; the Studio pairs the right local file once.
- Mismatches are visible, never guessed.
- Video bytes stay local, in every export path.

**Non-Goals:**
- Bundling, transcoding, or serving video from the app.
- Persisting file handles across sessions.
- Frame-accurate video retiming beyond the existing stage-master sync.

## Decisions

1. **A file name, not bytes or a path.**
   `video?: string` holds the original video's file name. Alternative: an
   embedded blob or a path. Rejected: bytes bloat the record and the licences
   forbid shipping; absolute paths do not survive a move. The name is enough to
   pair a picked file and to show what is expected.

2. **Pairing is exact, case-insensitive, and per record for the session.**
   The picked file pairs only when its name equals the record's `video`
   (case-insensitive). Alternative: fuzzy or first-file pairing. Rejected: a
   wrong video silently misleads the review, and the pane already shows the
   expected name, so a miss is a visible state, not a dead end.

3. **Reuse the pane and the sync.**
   The paired video plays in the existing pane under the existing
   stage-master `videoFollow`. Alternative: a second transport for video.
   Rejected: two clocks drift and the scrub already maps frames to seconds.

4. **Session-only, like the music track.**
   The pair lives in memory; it is never written to the edits envelope.
   Alternative: persist handles in the envelope. Rejected: a file handle is not
   portable and a stale handle reads as a broken record.

5. **`webexport` drops the field on write.**
   Alternative: keep the name in the shipped bundle. Rejected: a dataset
   filename is derived metadata; the export rule is that nothing derived from a
   licensed dataset ships.

## Risks

- A user picks a same-named but different video: the name check cannot catch
  it; the pane shows the name beside the picture so the comparison itself
  reveals a wrong clip.
- The 2D Studio work touches `App.vue` concurrently; the pairing helper is a
  separate engine module so the merge surface is the pane block only.

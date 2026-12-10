## Why

`VIEW.md`'s first ask: "include the original video to the side". The Studio can
already load a source video by hand (`App.vue`'s video pane), but a record does
not know its own original video: every session re-picks the file, and nothing
ties a clip to the footage it was recorded from. Comparing motion against
footage is the core review loop, so the pairing belongs to the record, not to
the user's memory.

## What Changes

- **Record contract**: an optional `video` field beside `source`, holding the
  original video's file name. Metadata only: never bytes, a path, or a URL.
  Absent means unknown and a legacy record reads exactly as before.
- **Studio video pane**: when a record names an original video, the pane shows
  the expected name and pairs a locally picked file with that record for the
  session. The existing stage-master sync drives it; manual load stays for
  records that name none. A name mismatch never pairs.
- **Licence guard**: video bytes never enter the bundle or the web export.
  `webexport` drops the field from every written record, so BRACE (S-Lab 1.0)
  and AIST++ footage stays on the machine where it was loaded.

## Capabilities

### New Capabilities

- `source-video`: a record naming its original video, the Studio pairing a
  local file to it exactly and for the session only, and the video never
  shipping.

### Modified Capabilities

<!-- none -->

## Impact

- `packages/contracts/src/index.ts`: optional `video` on `RecordItem`.
- `apps/studio/src/App.vue` and a pure pairing helper in `apps/studio/src/engine/` with a node test.
- `packages/bf/src/bf/webexport.py`: drop `video` on write, never embed bytes.
- No new dependency; no shipped video; nothing derived from a licensed dataset leaves the machine.

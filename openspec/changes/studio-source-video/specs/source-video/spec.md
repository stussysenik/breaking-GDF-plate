## ADDED Requirements

### Requirement: A record names its original video

The record contract SHALL carry an optional `video` field holding the original
video's file name. It MUST be metadata only: no video bytes, no path, no URL.
A record without it MUST read exactly as before.

#### Scenario: Legacy record
- **WHEN** a record has no `video`
- **THEN** the Studio shows no original-video hint and manual video load works as before

#### Scenario: Named original
- **WHEN** a record carries `video: "clip.mp4"`
- **THEN** the video pane shows `clip.mp4` as the expected original

### Requirement: Pairing is local, exact and session-only

The Studio SHALL pair a locally picked file with the record only when the file
name matches the record's `video` exactly (case-insensitive). A paired video
MUST stay in memory for the session and MUST NOT be written to the edits
envelope or exported. A mismatch MUST show the expected name and MUST NOT
guess.

#### Scenario: Exact match pairs
- **WHEN** the record names `clip.mp4` and the user picks `Clip.MP4`
- **THEN** the video plays beside the stage under the existing stage-master sync

#### Scenario: Mismatch does not pair
- **WHEN** the record names `clip.mp4` and the user picks `other.mp4`
- **THEN** the pane keeps expecting `clip.mp4` and shows no video

### Requirement: Original video never ships

The web export SHALL drop the `video` field from every record it writes and
MUST NOT embed video bytes. Dataset video (BRACE S-Lab 1.0, AIST++ research-only)
stays on the machine where it was loaded.

#### Scenario: Export strips the field
- **WHEN** a bundle containing a record with `video` is exported for the web
- **THEN** the written record has no `video` field and no video payload

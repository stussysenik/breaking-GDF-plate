## ADDED Requirements

### Requirement: Sequence model tracks ordered clip instances and explicit derived gaps
The modeler sequence engine SHALL maintain an ordered list of clip instances (`uid`, `sourceId`, `name`, `category`, `start`, `end`) alongside keyframes and `total` frames, and SHALL deterministically derive every uncovered frame interval (`[0 .. clips[0].start - 1]` when `clips[0].start > 0`, and `[clips[i].end + 1 .. clips[i+1].start - 1]` whenever `clips[i+1].start > clips[i].end + 1`) as an explicit `SequenceGap` (`id`, `index`, `from`, `to`, `frames`, `prevClipUid`, `nextClipUid`, `ease`). Appending the same source clip multiple times SHALL keep each append as a distinct clip instance and SHALL NOT merge adjacent clips with matching names or labels.

#### Scenario: Appending the same clip twice creates two distinct clip instances
- **WHEN** the user appends `bboy-bennya-c0` (`61` frames) and then appends `bboy-bennya-c0` a second time
- **THEN** the sequence contains two distinct clip instances (`1 · B-BOY BENNYA clip 0` and `2 · B-BOY BENNYA clip 0`) with separate frame spans and separate selection targets

#### Scenario: Uncovered span between two clips surfaces as a gap
- **WHEN** Clip 1 occupies frames `0..60` and Clip 2 occupies frames `73..133`
- **THEN** `sequenceGaps` reports one gap from frame `61` to `72` (`12` frames) linking Clip 1 and Clip 2

### Requirement: Sequential Append clip works cleanly from frame 0 and plays continuously one after another
When appending onto an unedited blank starter (`Authored N` with only frame `0` neutral key and zero clips), `appendClip` SHALL replace the empty blank scaffold and place the appended clip starting at frame `0` (`total = clip.frames`). When appending onto a non-keyed active clip (`keys <= 1` on a non-authored move), the active clip SHALL first be sampled into Clip 1 keys before Clip 2 is appended. Appending subsequent clips SHALL place Clip `k+1` at `occupiedEnd + 1 + appendGapFrames` (default `0` frames, configurable `0..60` frames), enable synchronized keyframe tweening (`tween = true`), optionally preserve pelvis `(x, y)` continuity across the seam without altering `z`, and allow continuous playback across the entire sequence from Clip 1 through every gap and subsequent clip.

#### Scenario: First append onto blank starter starts at frame 0 with no 120-frame dead gap
- **WHEN** `#modeler` opens on `Authored 1` (`120` blank frames, `1` key at `0`) and the user appends a `61`-frame clip with `appendGap = 0`
- **THEN** the clip occupies frames `0..60`, `total` is `61`, and no empty `1..119` gap exists before it

#### Scenario: Chaining three clips plays continuously end-to-end
- **WHEN** three clips are appended one after another with `tween = true` and `Play` is pressed from frame `0`
- **THEN** playback advances continuously from frame `0` through Clip 1, across any configured gaps/seams, through Clip 2, and through Clip 3 without freezing or resetting early

#### Scenario: Seam XY continuity keeps floor position connected
- **WHEN** Clip 1 ends with pelvis at `(x = 320, y = -180)` and Clip 2 (`Continue XY` enabled) starts at `(0, 0)`
- **THEN** Clip 2's appended keyframes shift by `(+320, -180, 0)` so the figure transitions smoothly without snapping back across the deck

### Requirement: Gaps are selectable, inspectable, resizable, closable, and undoable
The user SHALL be able to select any gap by clicking its gap bridge on the timeline or its chip in the `Segments & Gaps` bar. Selecting a gap SHALL display its frame range (`from–to`), duration (`frames`), bounding clip names, and transition controls: **Resize gap** (`0..120` frames, shifting downstream clips/keys), **Close gap** (ripple-delete to `0` frames), **Insert gap** between adjacent clips, **Transition ease** (`auto`, `smooth`, `linear`, `hold`), **Add bridge key** (at midpoint), and **Preview transition** (`playOnce` across `[from - 6 .. to + 6]`). Every clip/gap edit SHALL be one atomic undo step in `history.ts` and persist across reload in `edits.ts` and `keysfile.ts`.

#### Scenario: Selecting and closing a gap ripple-shifts downstream clips cleanly
- **WHEN** Clip 1 is at `0..60`, a `20`-frame gap sits at `61..80`, and Clip 2 sits at `81..141`, and the user selects the gap and triggers `Close gap`
- **THEN** Clip 2 and all its keyframes shift to `61..121`, `total` becomes `122`, the gap disappears, and `Undo` restores the `20`-frame gap and `81..141` placement in one step

#### Scenario: Resizing a gap expands transition space without overwriting keys
- **WHEN** a `10`-frame gap is resized to `24` frames
- **THEN** all downstream clips, keyframes, and clip labels shift forward by `14` frames, `total` increases by `14`, and `edits.ts` persists the updated clips and total

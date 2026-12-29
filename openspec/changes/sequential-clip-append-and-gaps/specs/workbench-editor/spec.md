## MODIFIED Requirements

### Requirement: Combo stack edits the sequence
The editor SHALL hold an ordered sequence of appended clips and derived transition gaps, allow appending clips sequentially one after another from any move source (`B-Boy game`, `Mocap`, `My moves`), allow selecting any clip or gap directly on the timeline or `Segments & Gaps` bar, allow resizing, inserting, bridging, or closing gaps and removing or reordering clips, and SHALL maintain synchronized keyframes, undo snapshots, and continuous sequence playback across every edit.

#### Scenario: Append clips one after another
- **WHEN** the user appends Clip A and then appends Clip B in `/modeler`
- **THEN** Clip A and Clip B appear sequentially as two distinct blocks (`1 · Clip A`, `2 · Clip B`) with `total` equal to their combined frames plus any transition gap, and `Play` animates smoothly through both

#### Scenario: Select and edit a gap
- **WHEN** the user selects a gap between frame `0` and Clip 1 (or between Clip 1 and Clip 2) and sets its duration or presses `Close gap`
- **THEN** the gap is highlighted on the timeline, its transition controls open, and resizing or closing the gap shifts downstream clips and keyframes atomically with one undo step

## ADDED Requirements

### Requirement: Modeler transport surfaces sequential append gap and gap actions cleanly
`/modeler` Transport and `Segments & Gaps` strip SHALL expose a compact `Gap (f)` append spacing control (`0` default), a `Continue XY` toggle, clickable clip and gap selection chips showing exact frame ranges (`0–60`, `gap · 61–72 (12 f)`), contextual gap controls when a gap is selected (`Frames`, `Close gap`, `Ease`, `Bridge key`, `Preview`), and `bfUi` automation commands (`selectClip`, `selectGap`, `resizeGap`, `closeGap`, `insertGap`, `deleteClip`) verifiable via `ui-recipes`.

#### Scenario: Gap selection highlights bounding keys and plays transition preview
- **WHEN** the user clicks a gap chip (`gap · 61–72 · 12 f`) and clicks `Preview`
- **THEN** the playhead previews the transition window spanning the end of Clip 1 through the gap into the start of Clip 2 and stops cleanly at the window end

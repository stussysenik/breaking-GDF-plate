## MODIFIED Requirements

### Requirement: Timeline is a DAW scrubber
The timeline SHALL show an aligned frame ruler, a beat grid/waveform lane when music is loaded, a motion clip/gap sequence lane, a keyframe dope-sheet lane, a continuous playhead across all rows, and contact/feedback markers where applicable. It SHALL support play, pause, step one frame, loop, drag-to-scrub, and keyboard navigation using one shared inset frame rail with no clipped edge markers.

#### Scenario: Scrub pauses
- **WHEN** the playhead is dragged along the ruler or any timeline track
- **THEN** playback pauses and the viewport shows that exact frame aligned with the vertical playhead line across all rows

#### Scenario: Beat grid
- **WHEN** BPM is `120` at `60 fps`
- **THEN** a beat tick appears every `30` frames aligned with the frame ruler and keyframe rail

## ADDED Requirements

### Requirement: Viewer timeline fixes label clipping and drops dummy Add/Append clip buttons
`Timeline.vue` SHALL render keyframe markers and frame numbers without `overflow: hidden` clipping, and the `#studio-3d` viewer transport SHALL NOT render annotation-only `Add clip` / `Append clip` (`appendSpanClip` / `timeline.clips`) controls that conflict with `/modeler`'s real clip appending workflow.

#### Scenario: Viewer transport shows clean scrubber without dummy clip buttons
- **WHEN** `#studio-3d` opens in the studio
- **THEN** the timeline scrubber shows legible frame ticks and playhead without `Add clip` / `Append clip` (`no clips`) annotation buttons underneath

### Requirement: Timeline UI redesign is mocked and verified visually before hardening
Before production template edits to `ModelerTimelines.vue` and `Timeline.vue`, a throwaway HTML mock on real studio tokens (`docs/mocks/`) SHALL verify ruler alignment, clip/gap separation, dense key ticks, and light/dark contrast, followed by before/after browser screenshots after implementation.

#### Scenario: Mock and final screenshots confirm zero overlap or edge clipping
- **WHEN** the implemented timeline renders a multi-clip sequence with a gap and dense keys
- **THEN** before/after screenshots show unclipped frame-0/end keys, legible clip and gap blocks on the Motion row, zero stray `●` border dots, and clean key ticks on the Keyframes row

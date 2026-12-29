## ADDED Requirements

### Requirement: Timeline tracks share one inset coordinate rail and aligned frame ruler
`ModelerTimelines` SHALL render an explicit frame ruler (major/minor frame ticks with `tabular-nums` labels) above the `Music`, `Motion`, and `Keyframes` rows inside the same horizontally zoomed scroll container. The ruler, all three tracks, beat ticks, clip blocks, gap bridges, keyframe markers, and the continuous vertical playhead SHALL map frames onto a shared horizontal inner rail with symmetric left/right padding (`>= 10px`) so frame `0` and frame `total - 1` markers sit completely inside track borders without edge clipping.

#### Scenario: First and last frame markers never clip outside track borders
- **WHEN** keyframes exist at frame `0` and frame `total - 1`
- **THEN** both key diamonds and the playhead at frame `0` and `total - 1` render completely within the track container bounds and align vertically with the ruler's `0` and `total - 1` ticks

#### Scenario: Pointer scrubbing maps accurately across inset rail at any zoom
- **WHEN** the user clicks or drags at the left or right inset rail edge while `zoom` is `1x` or `4x`
- **THEN** `seek` resolves to frame `0` at the left rail origin and `total - 1` at the right rail end, matching the playhead's rendered X coordinate

### Requirement: Clip blocks and gaps render on the Motion lane, never underneath key diamonds
The `Motion` lane SHALL display each clip as a distinct bounded block (`start..end`, clip index, name, category/duration) and each inter-clip empty interval as a distinct selectable gap bridge (`gap · N f`), rather than a single monolithic `100%` bar. The `Keyframes` lane SHALL render only keyframe markers, range/box selection, and the playhead, and SHALL NOT place `.mt-span` labels behind keyframe diamonds or render unlabelled `●` border dots (`mt-mark`) along the track edge.

#### Scenario: Appended clip label remains fully legible with dense keyframes
- **WHEN** a `120`-frame clip with keys every `6` frames is loaded
- **THEN** the clip's title and frame span are clearly readable in the `Motion` lane without being overlapped or obscured by keyframe diamonds in the `Keyframes` lane

### Requirement: Dense keyframes adapt visually without overlapping blobs
Keyframe markers in `Keyframes` SHALL maintain crisp separation with background halos and SHALL automatically render as compact slim ticks when pixel spacing between adjacent keys falls below `10px` at the current zoom level, restoring full diamond handles as zoom increases.

#### Scenario: High key density stays visually distinct at 1x zoom and expands on zoom-in
- **WHEN** a clip has keys every `3` frames over `300` frames at `1x` zoom
- **THEN** markers render as clean separated vertical key ticks without overlapping diamonds, and zooming in (`>= 3x`) restores diamond handles

### Requirement: Timeline chrome adheres to SPACING.md and TYPOGRAPHY.md in light and dark themes
Timeline labels, row heights, gutters, and footer status chips SHALL use studio `--s-*`, `--t-*`, and `--font-*` tokens (`11/12px` chrome, `tabular-nums`, `>= 24px` desktop / `44px` mobile hit targets, WCAG AA contrast in light and dark modes), replacing multi-sentence inline instruction walls with compact noun/value/command chips and a compact optional shortcut popover.

#### Scenario: Timeline layout passes contrast and geometry checks in both themes
- **WHEN** `#modeler` renders in light and dark themes at `1440x900` and `390x844`
- **THEN** all ruler ticks, clip labels, gap labels, key markers, and playhead remain legible at WCAG AA contrast with zero horizontal overflow outside `.mt-scroll`
